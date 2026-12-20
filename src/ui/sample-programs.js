/* Одна программа пробы определяет доступность ввода, режим нагрева и условия допуска. */
window.QXSampleUI={program:null,saved:new Map(),root:null,
 sample(){return typeof currentKey==='undefined'?null:REACTION_DB[currentKey]?.inletSample;},
 allowed(m,exact=false){return m==='C'&&!exact?['ESI','APCI'].some(h=>QXSamplePrograms.allowed(this.sample(),m,h)):QXSamplePrograms.allowed(this.sample(),m,QXInlets.head);},
 none(){return !['A','B','C','D'].some(m=>this.allowed(m));},   /* Пример — суспензия или проба с неизвестными свойствами. */
 reason(){return window.I18N?.lang==='en'?'Sample preparation is incompatible with this inlet, or sample properties are unknown.':this.sample()?.why||'Не заданы свойства пробы для выбора ввода.';},
 key(){return [currentKey,QXInlets.mode,QXInlets.mode==='C'?QXInlets.head:''].join('/');},
 resolve(){
   const {mode}=QXInlets;
   if(mode==='C'&&!this.allowed('C',true))QXInlets.head=this.sample()?.routes?.C?.[0]||'ESI';
   const list=QXSamplePrograms.list(this.sample(),mode,QXInlets.head);
   this.program=list.find(p=>p.id===this.saved.get(this.key()))||list[0]||null;
   return list;
 },
 sync(list=this.resolve()){
 const en=window.I18N?.lang==='en';
 const none=this.none();document.querySelector('.inlet-module-picker')?.classList.toggle('inlet-none',none);
 for(const b of document.querySelectorAll('[data-inlet-mode]')){const act=!none&&b.dataset.inletMode===QXInlets.mode;b.disabled=none;b.setAttribute('aria-disabled',String(!this.allowed(b.dataset.inletMode)));b.classList.toggle('inlet-unavailable',!this.allowed(b.dataset.inletMode));b.classList.toggle('bc-active',act);b.setAttribute('aria-pressed',String(act));b.title=!this.allowed(b.dataset.inletMode)?(b.dataset.inletMode==='D'?(en?'For inlet D, select Fe, Au, C or Cu/TiO₂ in Chemical system.':'Для ввода D выберите Fe, Au, C или пару Cu/TiO₂ в списке «Химическая система».'):this.reason()):'';}
 const ms=document.getElementById('inletModuleSelect');if(ms){let ph=ms.querySelector('option[value=""]');if(!ph){ph=document.createElement('option');ph.value='';ph.disabled=true;ph.hidden=true;ms.prepend(ph);}ph.textContent=en?'No applicable inlet':'Нет применимого ввода';if(none)ms.value='';}
 for(const o of document.querySelectorAll('#inletModuleSelect option')){if(!o.value)continue;o.disabled=false;o.dataset.unavailable=String(!this.allowed(o.value));};const h=document.getElementById('bcSourceHead');if(h){for(const o of h.options){o.disabled=false;o.dataset.unavailable=String(!QXSamplePrograms.allowed(this.sample(),'C',o.value));};h.value=QXInlets.head;}if(!window._qx3d?.wiringState?.().id)QXInlets.scene?.setHead(QXInlets.head);
 const el=document.getElementById('sampleProgram');if(el){const stamp=JSON.stringify([list,en]);if(el.dataset.stamp!==stamp){el.replaceChildren(...list.map(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.qualitative?(en?'Laser ablation':'Лазерная абляция'):(p.noHeat?(en?'No heating':'Без нагрева'):(en?'Target ':'Уставка ')+p.targetC+' °C / '+p.rampKmin+(en?' K/min':' К/мин'))+' / '+p.holdS+(en?' s':' с');return o;}));const presets=[['ambient',25],['volatile',80],['labile',60],['labile',140],['stable',160],['desolvation',120],['apci',200]];for(const [id,temp]of (QXInlets.mode==='D'?[]:presets)){if(list.some(p=>p.id===id&&p.targetC===temp))continue;const o=document.createElement('option');o.value='blocked:'+id+':'+temp;o.textContent=(en?'Target ':'Уставка ')+temp+' °C'+(en?' (unavailable for this sample)':' (недоступно для этой пробы)');el.append(o);}el.dataset.stamp=stamp;}el.disabled=!this.program;if(this.program)el.value=this.program.id;}
 const label=document.getElementById('sampleProgramLabel');if(label)label.textContent=en?'Heating program':'Программа нагрева';this.showRouting();
 /* 1.44: ввод не применим — модуль не выделен, источник, программа и пуск скрыты, причина — в подписи модуля */
 if(none){const cap=document.getElementById('bcModeCaption');if(cap)cap.textContent=(en?'No sample inlet applies to the selected reaction. ':'Для выбранной реакции ввод пробы не применим. ')+(en?'':this.sample()?.why||'Не заданы свойства пробы для выбора ввода.');
  for(const el of document.querySelectorAll('[data-only-inlet]')){el.hidden=true;if('inert'in el)el.inert=true;}}
 for(const id of ['sampleProgramLabel','sampleProgram','sampleProgramWrap','sampleRouting','sampleThermalState']){const e=document.getElementById(id);if(e)e.hidden=none||QXInlets.mode==='D';}
 this.updateAdmission();},
 updateAdmission(){
   // Пустой тракт можно просчитать, но впрыск без пробы не изображаем.
   this.admission='';
   if(QXInlets.mode==='A'&&this.program&&QXInlets.engineering()){
     const en=window.I18N?.lang==='en';
     const invalid=Array.from(document.querySelectorAll('#inletControls input[type="number"]')).find(el=>
       !el.disabled&&(!el.value.trim()||!el.validity.valid));
     if(invalid){
       const title=invalid.labels?.[0]?.textContent.trim()||invalid.id;
       this.admission=(en?'Check the setting “':'Проверьте поле «')+title+(en?'” in inlet A settings.':'» в настройках ввода A.');
     }else if(Number(document.getElementById('inletFlow').value)===0){
       this.admission=en?'Carrier gas only. Set a positive sample flow for injection.':'Идёт только газ-носитель. Для ввода пробы задайте расход выше нуля.';
     }
   }
   this.showRouting();
   this.render();
 },
 showRouting(){
   const el=document.getElementById('sampleRouting');if(!el)return;
   const en=window.I18N?.lang==='en';
   const msg=this.admission||QXInlets.blocked||(!this.program?this.reason():this.program.noHeat?
     (en?'No heating. The gas is admitted after the hold.':'Нагрев отключён. Газ поступает после выдержки.'):
     (QXInlets.mode==='C'?(en?'Heating and feed run at 60×.':'Прогрев и подача показаны с ускорением в 60 раз.'):
       (en?'Heating time is compressed. Use Start sample cycle below.':'Время нагрева сжато. Нажмите «Запустить цикл ввода».')));
   if(el.textContent!==msg)el.textContent=msg;
   el.dataset.blocked=String(!!(this.admission||QXInlets.blocked));
 },
 apply(){
   const F=window._qxInletFurnace, p=this.program;
   document.getElementById('furnacePick')?.setAttribute('hidden','');
   if(!p||p.qualitative)return;
   // Уставка принадлежит пробе. Она нужна и до первого открытия вкладки WebGL.
   // Переоткрытие 3D не сбрасывает ручную уставку. Параметры печи A
   // не должны зависеть от температуры испарителя APCI.
   const key=this.key()+'/'+p.id;
   const keep=this.appliedProgram===key;
   if(QXInlets.mode==='A')for(const id of ['inletTarget','inletTargetRange']){
     const e=document.getElementById(id);
     if(e){
        e.min=p.noHeat?25:Math.max(25,p.targetC-20);e.max=p.noHeat?25:Math.min(200,p.limitC-5);
        if(!keep)e.value=p.targetC;
        e.disabled=!!p.noHeat;
      }
   }
   if(QXInlets.mode!=='A')return;
   this.appliedProgram=key;
   window.QXInletUX?.sync();
   this.updateAdmission();
   if(!F)return;
   F.profiles=Object.fromEntries(QXSamplePrograms.list(this.sample(),QXInlets.mode,QXInlets.head).map(a=>[a.id,{label:a.id,Tboil:a.targetC,Tlimit:a.limitC}]));
   F.profile=p.id;F.state=this.sample().phase==='solution'?'liquid':this.sample().phase;
   F.setProfile=id=>this.choose(id);
   F.setState=st=>st===F.state;
   for(const e of document.querySelectorAll('[data-fx],[data-st]'))e.closest('.furnace-picker')?.setAttribute('hidden','');
 },
 choose(id){if(!QXSamplePrograms.list(this.sample(),QXInlets.mode,QXInlets.head).some(p=>p.id===id)){showToast(window.I18N?.lang==='en'?'This program is unavailable for this sample. Current program kept.':'Температурный режим недоступен: для этой пробы требуется '+(this.program?.targetC??'—')+' °C, предел '+(this.program?.limitC??'—')+' °C. Текущая программа сохранена.','error');document.getElementById('sampleProgram').value=this.program?.id||'';return false;}if(id===this.program?.id)return true;QXInlets.stop();if(window._qxInletAnim?.t>=0){_qxInletAnim.restore();_qxInletAnim.t=-1;}this.saved.set(this.key(),id);QXInlets.sync();this.apply();QXInletSession.invalidate();return true;},
 changed(interactive=false){
   const update=()=>{
     QXInlets.stop();
     QXInletSession.finish();
     if(this.none()){
       // Ввод не применим. Возвращаем базовую сборку без выбранного модуля.
       if(QXInlets.mode!=='A'&&this.selectRaw)this.selectRaw('A',interactive);
     }else if(!this.allowed(QXInlets.mode)){
       const m=['A','B','C','D'].find(m=>this.allowed(m));
       if(m&&m!==QXInlets.mode)QXInlets.select(m,interactive);
     }
     QXInlets.sync();
     this.apply();
     QXInletSession.invalidate();
   };
   if(window._qx3d?.withFullAssembly)_qx3d.withFullAssembly(update);
   else update();
 },
 render(){const running=QXInlets.mode==='A'?window._qxInletAnim?.t>=0:QXInlets.scene?.state.t>=0;const start=document.getElementById('bcStart'),stop=document.getElementById('bcStop');if(start){start.disabled=!!running||!this.allowed(QXInlets.mode,true)||!this.program||!!(this.admission||QXInlets.blocked);start.title=start.disabled&&!running?(this.admission||QXInlets.blocked||this.reason()):'';}if(stop)stop.disabled=!running;
 const pause=document.getElementById('bcPause');
 if(pause){
   pause.title=QXInlets.inspectionPaused?(window.I18N?.lang==='en'?'Close the inspection and resume the cycle':'Закрыть осмотр и продолжить цикл'):'';
   pause.disabled=!running;pause.setAttribute('aria-pressed',String(!!QXInlets.paused));const text=QXInlets.t(QXInlets.paused?'Продолжить':'Пауза');if(pause.textContent!==text)pause.textContent=text;}
 const e=document.getElementById('sampleThermalState'),p=this.program;
 if(!e)return;
 if(!p||p.qualitative){if(e.textContent)e.textContent='';return;}
 const a=QXInlets.mode==='A'?QXInletSession.model:null;
 // Не переносим последние показания ESI в новую программу APCI и наоборот.
 const b=QXInlets.mode!=='A'&&running?QXInlets.scene?.thermal:null;
 const T=a?a.state.temperaturesK[0]-273.15:b?.T;
 const hold=a&&a.sampleHoldSince!=null?a.state.timeS-a.sampleHoldSince:b?.holdElapsedS||0;
 const en=window.I18N?.lang==='en',fmt=n=>n.toFixed(1).replace('.',en?'.':',');
 const target=QXInlets.mode==='A'&&QXInlets.engineering()?document.getElementById('inletTarget').valueAsNumber:p.targetC;
 const status=[];
 if(Number.isFinite(T)){
   status.push((en?'Block ':'Блок ')+fmt(T)+' °C');
   status.push((en?'Hold ':'Выдержка ')+fmt(Math.min(hold,p.holdS))+' / '+p.holdS+(en?' s':' с'));
 }
 if(Number.isFinite(target)&&target!==p.targetC&&!this.admission)
   status.push((en?'Manual target ':'Вручную задано ')+target+' °C');
 if(!p.noHeat)status.push((en?'Limit ':'Предел ')+p.limitC+' °C');
 const message=status.join(' · ');
 if(e.textContent!==message)e.textContent=message;
 }
};
(function(){
 const U=QXSampleUI,Q=QXInlets,S=QXInletSession;
 const actions=document.querySelector('.bc-cycle-actions');if(actions){const host=document.createElement('div');host.innerHTML='<label id="sampleProgramLabel" for="sampleProgram"></label><div class="select-wrap" id="sampleProgramWrap"><select id="sampleProgram"></select></div><p class="group-desc" id="sampleRouting" role="status"></p><p class="group-desc" id="sampleThermalState" aria-live="off"></p>';actions.before(host);document.getElementById('sampleProgram').onchange=e=>U.choose(e.target.value);}
 const sync=Q.sync.bind(Q);Q.sync=function(){const list=U.resolve();sync();U.sync(list);};const select=Q.select.bind(Q);U.selectRaw=select;Q.select=function(m,interactive=false){if(!U.allowed(m)){
   const en=window.I18N?.lang==='en';
   const why=m==='D'?(en?'Select the Fe, Au, C or Cu/TiO₂ target in the system list for inlet D.':'Для ввода D выберите твёрдую мишень Fe, Au, C или Cu/TiO₂ в списке реакций.'):
     (en?'Inlet '+m+' is unavailable. ':'Ввод '+m+' недоступен для выбранной реакции. ')+U.reason();
   showToast(why,'error');
   document.getElementById('inletModuleSelect').value=U.none()?'':Q.mode;
   return false;
 }if(m==='C'&&!U.allowed('C',true))Q.head=U.sample()?.routes?.C?.[0]||'ESI';const ok=select(m,interactive);if(ok)U.apply();return ok;};
 const start=Q.start.bind(Q);Q.start=function(e){if(this.mode==='D'&&(!e||e.type!=='click'||e.currentTarget!==document.getElementById('bcStart')))return false;if(!U.allowed(this.mode,true)){showToast(U.reason(),'error');return false;}if(this.scene?.state.t>=0||window._qxInletAnim?.t>=0)return false;U.updateAdmission();if(U.admission){showToast(U.admission,'error');return false;}window._qx3d?.wiringView?.('');return start();};
 const readC=Q.readC.bind(Q);Q.readC=function(){return {...readC(),temperatureC:U.program?.targetC||200};};
 const options=S.options.bind(S);S.options=function(engineering){const c=options(engineering),p=U.program;if(Q.mode!=='A'||!p)return c;if(!U.allowed('A'))throw new Error('Incompatible sample');if(engineering&&(c.targetC>p.limitC-5||c.targetC<p.targetC-20))throw new Error('Target outside sample program');Object.assign(c,{targetC:engineering?c.targetC:p.targetC,maximumC:p.limitC,rampKmin:p.rampKmin,holdS:p.holdS});c.lineTargetC=Math.max(25,c.targetC-5);c.minimumLineC=Math.max(23,c.targetC-10);if(p.noHeat)Object.assign(c,{targetC:25,lineTargetC:25,minimumLineC:23,powerFurnaceW:0,powerLineW:0});return c;};
 const begin=S.begin.bind(S);S.begin=function(...args){if(Q.mode==='A'){U.updateAdmission();if(!U.allowed('A')||U.admission){S.message(U.admission||U.reason(),true);return false;}}return begin(...args);};const render=S.render.bind(S);S.render=function(){render();U.render();};
 const ready=QXInletController.prototype.ready;QXInletController.prototype.ready=function(){const ok=ready.call(this)&&(this.hotValveK===undefined||this.hotValveK>=this.config.minimumLineC+273.15);if(!ok){this.sampleHoldSince=null;return false;}if(this.sampleHoldSince==null)this.sampleHoldSince=this.state.timeS;return this.state.timeS-this.sampleHoldSince>=(this.config.holdS||0);};
 // И пошаговая загрузка, и смена ввода вызывают этот метод после сборки узлов.
 U.bindScene=function(ctx,api){
   U.root=ctx.root;
   U.sync();
   U.apply();
   const begin=api.start.bind(api),tick=api.tick.bind(api);
   const stop=api.stop.bind(api),trip=api.trip.bind(api);
   api.start=function(r){
     const ok=begin(r);
     this.thermal=U.program&&!U.program.qualitative?new QXSampleHeat(U.program):null;
     return ok;
   };
   api.stop=function(){
     if(this.thermal)this.thermal.powerW=0;
     return stop();
   };
   api.trip=function(reason){
     if(this.thermal){this.thermal.fault=reason;this.thermal.powerW=0;}
     return trip(reason);
   };
   function warming(){
     api.state.hvOn=false;
     api.state.phase='WARMING';
     ctx.root.traverse(o=>{if(o.userData?.visualOnly)o.visible=false;});
     api.updateCaption();
   }
   api.tick=function(dt){
     if(Q.paused)return;
     if(this.state.t<0){U.render();return tick(dt);}
     if(this.state.fault)return tick(dt);
     const h=this.thermal;
     const m=this.motionOrigin==null?-1:this.state.t-this.motionOrigin;
     if(h&&((Q.mode==='C'&&this.state.t>=1.9)||(m>=2&&m<14))){
       h.step(Math.min(60,Math.max(0,dt)*60));
       if(h.fault){this.trip(h.fault);return;}
       if(!h.ready){
         tick(0);
         warming();
         const label=document.getElementById('bcCycleState');
         if(label)label.textContent=(window.I18N?.lang==='en'?'Warming: ':'Прогрев: ')+h.T.toFixed(0)+' / '+h.program.targetC+' °C';
         U.render();
         return;
       }
     }
     tick(dt);
     if(this.state.phase==='ANALYZE'&&h&&!h.ready)warming();
     U.render();
   };
 };
 document.addEventListener('change',e=>{if(!['inletTarget','inletTargetRange'].includes(e.target.id))return;const p=U.program;if(!p||p.qualitative||Q.mode!=='A')return;const min=p.noHeat?25:Math.max(25,p.targetC-20),max=p.noHeat?25:Math.min(200,p.limitC-5),v=Number(e.target.value);if(!Number.isFinite(v)||v<min||v>max){showToast(window.I18N?.lang==='en'?'Allowed temperature '+min+'–'+max+' °C. Restored '+p.targetC+' °C.':'Температура несовместима с пробой: допустимо '+min+'–'+max+' °C. Возвращена уставка '+p.targetC+' °C.','error');for(const id of ['inletTarget','inletTargetRange'])document.getElementById(id).value=p.targetC;document.getElementById('inletTarget').dispatchEvent(new Event('input',{bubbles:true}));e.stopImmediatePropagation();}},true);
 const oldBuild=window.buildSidebarForSystem;window.buildSidebarForSystem=function(key,interactive=false){const value=oldBuild(key);U.changed(interactive);return value;};
 window.addEventListener('i18n:changed',()=>setTimeout(()=>U.sync(),0));window.addEventListener('DOMContentLoaded',()=>{U.changed();setTimeout(()=>U.sync(),100);},{once:true});
})();
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/sample-programs.js");
