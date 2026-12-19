/* Стационарная диагностика и живые давления общего автомата этапа 4. */
window.QXNetworkSession={result:null,error:null,
  text(ru){return window.I18N?I18N.t(ru):ru;},
  options(){if(!document.getElementById('inletApply3d').checked)return {flowSccm:.01,totalCarrierSccm:1,pumpHeLs:80,sourceVolumeL:.15,chamberConductanceLs:80,lineFactor:1,backgroundMbarLs:1e-6};const number=id=>{const el=document.getElementById(id);if(!el.value.trim())throw new Error('Empty network parameter');return Number(el.value);};return {flowSccm:number('inletFlow'),totalCarrierSccm:number('inletTotalFlow'),pumpHeLs:number('inletPump'),sourceVolumeL:number('inletVolume'),chamberConductanceLs:number('networkConductance'),lineFactor:number('networkLineFactor'),backgroundMbarLs:number('networkBackground')};},
  check(){try{this.result=QXInletEvidence.evaluate(this.options());this.error=null;}catch(e){this.result=null;this.error=e.message;}this.render();return this.result;},
  invalidate(){this.result=null;this.error=null;this.render();},
  render(){
    const root=document.getElementById('networkResult');root.replaceChildren();const status=document.getElementById('networkStatus'),r=this.result;
    let message=this.error?'Недопустимые параметры сети':!r?'Сеть не рассчитана':!r.molecular?'Молекулярная модель неприменима':!r.pressureOK?'Превышен предел давления':'Параметры соответствуют расчётным ограничениям';status.textContent=this.text(message);status.dataset.phase=this.error||r&&!r.withinScenario?'FAULT':'OFF';
    if(!r)return;const locale=window.I18N?.lang==='en'?'en-US':'ru-RU',labels=['Линия','Источник','Анализатор','Детектор'];
    r.pressuresTorr.forEach((p,i)=>{const cell=document.createElement('div'),label=document.createElement('dt'),value=document.createElement('dd');label.textContent=this.text(labels[i]);value.textContent=p.toExponential(2)+' '+this.text('Торр');cell.append(label,value);root.append(cell);});
    for(const [label,value]of [['C линии, л/с',r.conductanceLineLs.toLocaleString(locale,{maximumSignificantDigits:4})],['Мин. Kn',Math.min(...r.regime.map(e=>e.knudsen)).toLocaleString(locale,{maximumSignificantDigits:4})],['Невязка баланса',r.transient.balance.relativeResidual.toExponential(2)]]){const cell=document.createElement('div'),l=document.createElement('dt'),v=document.createElement('dd');l.textContent=this.text(label);v.textContent=value;cell.append(l,v);root.append(cell);}
  },
  renderLive(s){if(!s?.pressuresTorr?.length)return;const root=document.getElementById('networkLive');if(!root)return;root.replaceChildren();const labels=['Линия','Источник','Анализатор','Детектор'];s.pressuresTorr.forEach((p,i)=>{const cell=document.createElement('div'),l=document.createElement('dt'),v=document.createElement('dd');l.textContent=this.text(labels[i]);v.textContent=s.pressureValid?p.toExponential(2)+' '+this.text('Торр'):'—';cell.append(l,v);root.append(cell);});},
  export(){if(!this.result)return;const data={version:window.QX_VERSION,stage:4,scope:'Inlet-A steady diagnostic and unified current cycle; not hardware',currentCycle:window.QXInletSession.model?{parameters:window.QXInletSession.model.config,state:window.QXInletSession.model.snapshot(),events:window.QXInletSession.model.events,gasBalance:window.QXInletSession.model.gasBalance}:null,result:this.result,evidence:QXInletEvidence.registry()},a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.href=url;a.download='quadrex-network-A-'+data.version+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
};
document.getElementById('networkCheck').addEventListener('click',()=>QXNetworkSession.check());
document.getElementById('networkExport').addEventListener('click',()=>QXUserTables.network());
['networkConductance','networkLineFactor','networkBackground','inletFlow','inletTotalFlow','inletPump','inletVolume'].forEach(id=>document.getElementById(id).addEventListener('input',()=>QXNetworkSession.invalidate()));
window.addEventListener('i18n:changed',()=>QXNetworkSession.render());
QXNetworkSession.render();
if(typeof updateInletEstimate==='function')updateInletEstimate();
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/inlet-network.js");
