/* Этап 6: редактирование параметров, отмена и повтор. Защита не откатывается. */
window.QXInletUX={
 ids:['inletApply3d','inletFlow','inletPump','inletTotalFlow','inletVolume','inletTarget','networkConductance','networkLineFactor','networkBackground'],restoring:false,
 read(){return Object.fromEntries(this.ids.map(id=>{const e=document.getElementById(id);return[id,e.type==='checkbox'?e.checked:e.value];}));},
 defaults:{inletApply3d:true,inletFlow:'0.01',inletPump:'80',inletTotalFlow:'1',inletVolume:'0.15',inletTarget:'200',networkConductance:'80',networkLineFactor:'1',networkBackground:'0.000001'},
 resetHistory(){this.history.clear(this.read());this.sync();},
 commit(){if(this.restoring||window._sessionApplying)return;this.history.commit(this.read());this.sync();},
 restore(value){if(!value)return;this.restoring=true;try{for(const id of this.ids){const e=document.getElementById(id);if(e.type==='checkbox')e.checked=!!value[id];else e.value=value[id];e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}}finally{this.restoring=false;this.sync();}},
 sync(){const on=document.getElementById('inletApply3d').checked,fieldset=document.getElementById('inletControls');fieldset.disabled=!on;fieldset.hidden=!on;const body=document.getElementById('inletSafetyPanel');body.hidden=!on;body.inert=!on;document.getElementById('inletApply3d').setAttribute('aria-expanded',String(on));const ref=document.getElementById('inletReferenceNote');
 if(ref&&!ref.hidden)ref.textContent=I18N.t(ref.dataset?.kept==='true'?'Настроены расходы и откачка. Паспортные данные и таблица измерений сохранены.':'Настроены расходы и откачка. В пустой паспорт внесены справочные характеристики. Таблица измерений сохранена.');
 const note=document.getElementById('inletModeNote');note.textContent=I18N.t(on?'Включено. Заданные параметры используются при запуске 3D.':'Выключено. Для 3D используется стандартный режим.');
 for(const id of this.ids){
   const input=document.getElementById(id),range=document.getElementById(id+'Range');
   if(range&&Number.isFinite(input.valueAsNumber))range.value=input.value;
 }
 for(const b of document.querySelectorAll('[data-step-input]')){
   const el=document.getElementById(b.dataset.stepInput),val=el.valueAsNumber;
   b.disabled=el.disabled||(Number.isFinite(val)&&(Number(b.dataset.step)>0?val>=Number(el.max):val<=Number(el.min)));
 }
 const valid=!on||Array.from(fieldset.querySelectorAll('input[type="number"]')).every(e=>e.value.trim()&&e.checkValidity());document.getElementById('inletPrepare').disabled=!valid;document.getElementById('inletEditError').textContent=valid?'':I18N.t('Значение вне диапазона. Исправьте выделенное поле.');
 const fault=!!QXInletSession.model?.state.fault;document.getElementById('inletFaultActions').hidden=!fault;document.getElementById('inletExport').disabled=!QXInletSession.model;window.QXEngineeringPlots?.sync();
 },
 autofill(){for(const[id,v]of Object.entries({...this.defaults,inletPump:'58',inletFlow:'0.003',inletTarget:window.QXSampleUI?.program?.targetC??this.defaults.inletTarget})){if(id==='inletApply3d'||(id==='inletTarget'&&window.QXInlets&&QXInlets.mode!=='A'))continue;const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}
   // Измерения и паспорта хранятся независимо от настроек ввода. Не подменяем
   // их при настройке расхода, даже если оператор заполнил только одну ячейку.
   const passports=QXPassportSession, data=passports.state;
   const empty=!data||(!Object.keys(passports.fields||{}).some(k=>String(data[k]??'').trim())
     &&!(data.curve||[]).some(row=>row.some(value=>String(value??'').trim())));
   if(empty){
     passports.state=QXReferenceData.passports();
     passports.changed();
     passports.draw();
   }
   const note=document.getElementById('inletReferenceNote');
   if(note.dataset)note.dataset.kept=String(!empty);
   note.hidden=false;
   this.sync();},
 init(){this.history=new QXParameterHistory(this.read());for(const id of this.ids){const e=document.getElementById(id);e.addEventListener('input',()=>{
   this.sync();
   if(window.QXInlets?.mode==='A'&&window.QXSampleUI?.program)window.QXSampleUI.updateAdmission();
 });e.addEventListener('change',()=>{this.commit();if(id==='inletApply3d'){QXNetworkSession.invalidate();updateInletEstimate();}});const range=document.getElementById(id+'Range');if(range){range.addEventListener('input',()=>{e.value=range.value;e.dispatchEvent(new Event('input',{bubbles:true}));});range.addEventListener('change',()=>{e.dispatchEvent(new Event('change',{bubbles:true}));});}}
 document.querySelectorAll('[data-step-input]').forEach(b=>b.addEventListener('click',()=>{const e=document.getElementById(b.dataset.stepInput);if(e.disabled)return;const previous=Number(e.value);if(!Number.isFinite(previous))return;const value=Number((previous+Number(b.dataset.step)*Number(e.step||1)).toPrecision(12));e.value=String(Math.min(Number(e.max||Infinity),Math.max(Number(e.min||-Infinity),value)));e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}));
 document.getElementById('inletAutofill').onclick=()=>this.autofill(); window.addEventListener('i18n:changed',()=>this.sync());this.sync();}
};
// I18N подключается позднее; запуск после разбора всех скриптов.
window.addEventListener('DOMContentLoaded',()=>QXInletUX.init(),{once:true});
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/inlet-ux.js");
