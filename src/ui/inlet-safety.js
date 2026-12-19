/* Инженерная проверка отделена от учебной анимации. Управления оборудованием нет. */
window.QXInletSession={model:null,prepared:null,signature:null,samples:[],mode:null,preparationFault:false,modeStates:{},
  text(ru){return window.I18N?window.I18N.t(ru):ru;},
  options(engineering){
    const F=window._qxInletFurnace,profile=F?F.profiles[F.profile]:{Tboil:200,Tlimit:250};
    const c={flowSccm:.01,totalCarrierSccm:1,pumpHeLs:80,volumeL:.15,targetC:Math.min(profile.Tboil,profile.Tlimit-5),maximumC:Math.min(250,profile.Tlimit)};
    if(engineering){const n=id=>{const field=document.getElementById(id),v=field.value;if(!v.trim()||field.validity?.valid===false)throw new Error('Invalid scenario parameter');return Number(v);};Object.assign(c,{flowSccm:n('inletFlow'),totalCarrierSccm:n('inletTotalFlow'),pumpHeLs:n('inletPump'),volumeL:n('inletVolume'),targetC:n('inletTarget')});}
    c.network={chamberConductanceLs:80,lineFactor:1,backgroundMbarLs:1e-6};
    if(engineering){const n=id=>{const field=document.getElementById(id),v=field.value;if(!v.trim()||field.validity?.valid===false)throw new Error('Invalid scenario parameter');return Number(v);};c.network={chamberConductanceLs:n('networkConductance'),lineFactor:n('networkLineFactor'),backgroundMbarLs:n('networkBackground')};c.outgasMbarLs=c.network.backgroundMbarLs;}
    c.lineTargetC=c.targetC-5;c.minimumLineC=c.targetC-10;return c;
  },
  applied(){return document.getElementById('inletApply3d').checked;},
  // Стандартный сценарий не наследует аварию пользовательского, и наоборот.
  // При возврате к сценарию его рабочая авария остаётся до ручного сброса.
  selectMode(engineering){
    engineering=!!engineering;
    if(this.mode===engineering)return;
    const A=window._qxInletAnim;if(A&&A.t>=0){A.restore();A.t=-1;}
    this.finish();
    const keys=['model','prepared','signature','samples','preparationFault'];
    if(this.mode!==null)this.modeStates[String(this.mode)]=Object.fromEntries(keys.map(k=>[k,this[k]]));
    Object.assign(this,this.modeStates[String(engineering)]||{model:null,prepared:null,signature:null,samples:[],preparationFault:false});
    this.mode=engineering;
  },
  currentSignature(engineering){return JSON.stringify({mode:!!engineering,options:this.options(engineering),geometry:QXInletEvidence.geometry(),profile:window._qxInletFurnace?.profile||'stable',sample:window._qxInletFurnace?.stateOf()||'solid'});},
  signals(engineering){const kind=engineering?document.getElementById('inletFault').value:'none',s={},keys={power:'powerOK',pump:'pumpReady',pressure:'pressureSensorOK',temperature:'temperatureSensorOK',door:'doorClosed'};if(keys[kind])s[keys[kind]]=false;if(kind==='stale')s.sensorAgeS=1;return s;},
  reason(code){const map={powerOK:'Нет питания',pumpReady:'Насос не готов',pressureSensorOK:'Отказ вакуумметра',temperatureSensorOK:'Обрыв термодатчика',doorClosed:'Открытый кожух',staleSensor:'Устаревшие показания',invalidSensorValue:'Недопустимые показания',overtemperature:'Перегрев',overpressure:'Высокое давление',predictedGasOverload:'Избыточный расход',outsideMolecularRegime:'Неподходящий режим течения',parametersChanged:'Параметры изменены',solverFailure:'Ошибка расчёта',predictedMolecularRegime:'Молекулярная модель неприменима',invalidNetworkState:'Состояние сети недостоверно',channelGeometry:'Нарушено соединение каналов'};return this.text(map[code]||'Недопустимые параметры');},
  message(text,error){const el=document.getElementById('inletSafetyState');if(el)el.textContent=text;if(error&&typeof showToast==='function')showToast(text,'error');},
  prepare(engineering=true){
    this.selectMode(engineering);
    if(this.model?.state.fault&&!this.preparationFault){this.message(this.reason(this.model.state.fault)+'. '+this.text('После восстановления условий блокировка снимается вручную.'),true);return false;}
    try{this.finish();this.model=null;this.samples=[];this.prepared=null;this.preparationFault=false;const options=this.options(engineering),sig=this.signals(engineering),probe=new QXUnifiedInletController(options);this.mode=!!engineering;
      if(!probe.arm(sig)){this.model=probe;this.signature=null;this.preparationFault=true;this.render();return false;}
      const r=simulateUnifiedInletPreparation(options);this.model=r.model;this.prepared=r;this.samples=r.samples.slice();this.signature=this.currentSignature(engineering);this.model.updateSignals(sig);this.preparationFault=!!this.model.state.fault;this.render();return this.model.ready();
    }catch(e){this.invalidate();this.message(this.text('Недопустимые параметры'),true);return false;}
  },
  invalidate(){const A=window._qxInletAnim;if(A&&A.t>=0){A.restore();A.t=-1;}if(this.model&&(!this.model.state.fault||this.preparationFault)){this.model.close();this.model=null;this.samples=[];this.preparationFault=false;}this.signature=null;this.prepared=null;this.render();},
  begin(deferAdmission=false){try{
    const engineering=this.applied();this.selectMode(engineering);if(this.model?.state.fault&&!this.preparationFault){this.message(this.reason(this.model.state.fault),true);return false;}
    // Автоматическая проверка расчётного сценария, а не пропуск прогрева реального прибора.
    if(!this.model||this.preparationFault||this.signature!==this.currentSignature(engineering)){this.invalidate();if(!this.prepare(engineering))return false;}
    this.model.updateSignals(this.signals(engineering));const ok=deferAdmission?this.model.ready():this.model.open();this.render();if(!ok)this.message(this.model.state.fault?this.reason(this.model.state.fault):this.text('Прогрев не завершён'),true);return ok;
  }catch(e){this.invalidate();this.message(this.text('Недопустимые параметры'),true);return false;}},
  tick(dt){try{if(this.signature!==this.currentSignature(this.mode)){this.invalidate();return null;}const s=this.model.step(dt,this.signals(this.mode));this.samples.push(s);if(this.samples.length>20000)this.samples.splice(0,this.samples.length-20000);this.render();return s;}catch(e){this.model?.trip('solverFailure');this.render();return null;}},
  finish(){if(this.model){this.model.close();this.render();}},
  reset(){this.selectMode(this.applied());try{const probe=new QXUnifiedInletController(this.options(this.mode??true));if(this.model){probe.state.pressureMbar=this.model.state.pressureMbar;probe.state.pressuresMbar=this.model.state.pressuresMbar.slice();probe.state.pressureValid=this.model.state.pressureValid;probe.state.temperaturesK=this.model.state.temperaturesK.slice();}if(!probe.arm(this.signals(this.mode??true))){this.message(this.reason(probe.state.fault),true);return false;}}catch(e){this.message(this.text('Недопустимые параметры'),true);return false;}this.invalidate();this.model=null;this.prepared=null;this.signature=null;this.samples=[];this.preparationFault=false;this.render();return true;},
  render(){
    const s=this.model?.snapshot(),phases={OFF:'Не проверен',WARMING:'Прогрев',READY:'Готов',RUNNING:'Напуск',FAULT:'Блокировка'};
    this.message(s?this.text(phases[s.phase]||'Не проверен')+(s.fault?'. '+this.reason(s.fault):''):this.text('Не проверен'));
    const status=document.getElementById('inletSafetyState');if(status)status.dataset.phase=s?.phase||'OFF';
    const lang=window.I18N?.lang==='en'?'en-US':'ru-RU';const n=(v,d=1)=>Number(v).toLocaleString(lang,{maximumFractionDigits:d,minimumFractionDigits:d});
    const put=(id,val)=>{const el=document.getElementById(id);if(el&&el.textContent!==val)el.textContent=val;};
    put('inletTimeValue',s?n(s.timeS)+' '+this.text('с'):'—');put('inletPressureValue',s&&s.pressureValid?s.pressureTorr.toExponential(2)+' '+this.text('Торр'):'—');put('inletBlockValue',s?n(s.temperaturesC[0])+' °C':'—');put('inletLineValue',s?n(s.temperaturesC[1])+' °C':'—');put('inletValveValue',this.text(s?.valveOpen?'Открыт':'Закрыт'));
    if(window.QXInletUX?.history&&window.I18N)window.QXInletUX.sync();
    window.QXEngineeringPlots?.sync();
    const details=document.getElementById('inletEngineering');if(!this.applied()||!details?.closest('.page')?.classList.contains('active'))return;
    if(window.QXNetworkSession)window.QXNetworkSession.renderLive(s);
    if(document.getElementById('inletGraphs').open)window.QXEngineeringPlots?.drawInlet();
  },
  export(){if(!this.model)return;const data={version:window.QX_VERSION,scope:'Scenario software interlock, not hardware',engineeringAppliedTo3d:this.applied(),mode:this.mode?'engineering':'demo',parameters:this.model.config,network:this.model.networkModel,gasBalance:this.model.gasBalance,forecast:this.model.forecast,evidence:QXInletEvidence.registry(),signals:this.model.signals,samples:this.samples,events:this.model.events,energy:this.model.energy,limitations:this.prepared?.limitations||[]};const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.href=url;a.download='quadrex-inlet-A-'+data.version+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
};
document.getElementById('inletPrepare').addEventListener('click',()=>window.QXInletSession.prepare(window.QXInletSession.applied()));
document.getElementById('inletRecover').addEventListener('click',()=>{const S=window.QXInletSession;if(S.model){S.model.close();S.model.armed=false;try{S.samples.push(S.model.step(30,S.signals(S.mode)));}catch(e){S.model.trip('solverFailure');}S.render();}});
document.getElementById('inletReset').addEventListener('click',()=>window.QXInletSession.reset());
document.getElementById('inletExport').addEventListener('click',()=>window.QXUserTables.inlet());
['inletFlow','inletPump','inletTotalFlow','inletVolume','inletTarget','networkConductance','networkLineFactor','networkBackground'].forEach(id=>document.getElementById(id).addEventListener('input',()=>{const S=window.QXInletSession;if(S.model&&(S.mode||S.applied()))S.invalidate();}));
document.getElementById('inletApply3d').addEventListener('change',()=>{const S=window.QXInletSession;S.selectMode(S.applied());S.render();});
document.getElementById('inletFault').addEventListener('change',()=>{const S=window.QXInletSession;if(S.model&&S.mode){S.model.updateSignals(S.signals(true));if(S.model.state.fault){window._qxInletAnim?.restore();if(window._qxInletAnim)window._qxInletAnim.t=-1;}S.render();}});
document.getElementById('inletEngineering').addEventListener('toggle',()=>window.QXInletSession.render());
document.getElementById('inletGraphs').addEventListener('toggle',()=>window.QXInletSession.render());
window.addEventListener('resize',()=>window.QXInletSession.render());
window.addEventListener('i18n:changed',()=>{window.QXInletSession.render();if(typeof updateInletEstimate==='function')updateInletEstimate();});
document.getElementById('inletHelpBtn').addEventListener('click',e=>{e.preventDefault();e.stopPropagation();document.getElementById('inletHelp').showModal();});
document.getElementById('inletHelpClose').addEventListener('click',()=>document.getElementById('inletHelp').close());
window.QXInletSession.render();
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/inlet-safety.js");
