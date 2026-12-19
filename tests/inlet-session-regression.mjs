/* Регрессия UI-сессии: отказ проверки не равен защёлкнутой рабочей аварии.
   DOM-стаб исполняет настоящие обработчики input/change, включая автозаполнение. */
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const elements=new Map();
const defaults={inletFlow:'.01',inletTotalFlow:'1',inletPump:'80',inletVolume:'.15',inletTarget:'200',networkConductance:'80',networkLineFactor:'1',networkBackground:'.000001',inletFault:'none'};
function element(id){
  if(!elements.has(id))elements.set(id,{value:defaults[id]||'',checked:false,dataset:{},textContent:'',type:id==='inletApply3d'?'checkbox':'number',handlers:{},addEventListener(name,fn){(this.handlers[name]||=[]).push(fn);},dispatchEvent(e){for(const fn of this.handlers[e.type]||[])fn(e);},closest(){return null;},setAttribute(){},querySelectorAll(){return[];},checkValidity(){return true;}});
  return elements.get(id);
}
const c={console,Event:class{constructor(type){this.type=type;}},document:{getElementById:element},addEventListener(){},I18N:{t:s=>s},QXMeasurementEditor:{replace(){}},QXReferenceData:{analytical(){return{};},passports(){return{};}},QXPassportSession:{changed(){},draw(){}}};
c.window=c;vm.createContext(c);
for(const f of ['src/core/inlet-engineering.js','src/core/inlet-flow.js','src/core/vacuum-network.js','src/core/inlet-network-model.js','src/core/inlet-thermal.js','src/core/inlet-control.js','src/core/inlet-unified.js','src/ui/inlet-safety.js','src/ui/inlet-ux.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),c,{filename:f});
c.QXInletUX.sync=()=>{};
const S=c.QXInletSession,run=s=>vm.runInContext(s,c),rows=[];
const check=(name,fn)=>{fn();rows.push({name,pass:true});console.log('PASS',name);};
const set=(id,value)=>{const e=element(id);if(e.type==='checkbox')e.checked=value;else e.value=String(value);e.dispatchEvent(new c.Event(e.type==='checkbox'?'change':'input'));};
check('standard scenario prepares and opens',()=>{assert.equal(S.begin(),true);assert.equal(S.mode,false);assert.equal(S.model.state.valveOpen,true);S.finish();});
check('invalid forecast is reported and admission remains closed',()=>{set('inletApply3d',true);set('inletFlow',.05);set('inletPump',1);assert.equal(S.prepare(true),false);assert.equal(S.model.state.fault,'predictedGasOverload');assert.equal(S.preparationFault,true);assert.equal(S.model.state.valveOpen,false);});
check('unchanged invalid forecast still cannot start',()=>{assert.equal(S.begin(),false);assert.equal(S.model.state.fault,'predictedGasOverload');});
check('autofill after rejected forecast permits a fresh safe preparation',()=>{c.QXInletUX.autofill();assert.equal(S.begin(),true);assert.equal(S.model.state.fault,null);assert.equal(S.model.config.flowSccm,.003);assert.equal(S.model.config.pumpHeLs,58);});
check('runtime pump fault remains latched despite autofill',()=>{S.model.updateSignals({pumpReady:false});assert.equal(S.model.state.fault,'pumpReady');assert.equal(S.preparationFault,false);c.QXInletUX.autofill();assert.equal(S.begin(),false);assert.equal(S.prepare(true),false);});
const faulted=S.model;
check('disabled engineering option starts an independent standard model',()=>{set('inletApply3d',false);assert.equal(S.begin(),true);assert.notEqual(S.model,faulted);assert.equal(S.model.config.flowSccm,.01);assert.equal(S.model.state.fault,null);S.finish();});
check('returning to engineering preserves its runtime fault',()=>{set('inletApply3d',true);assert.equal(S.model,faulted);assert.equal(S.begin(),false);assert.equal(S.model.state.fault,'pumpReady');});
check('reset rejected while fault signal is still present',()=>{element('inletFault').value='pump';assert.equal(S.reset(),false);assert.equal(S.model,faulted);});
check('manual reset after restored conditions allows restart',()=>{element('inletFault').value='none';assert.equal(S.reset(),true);assert.equal(S.begin(),true);assert.equal(S.model.state.fault,null);});
check('mode switch stops active animation and closes previous valve',()=>{const prev=S.model;c._qxInletAnim={t:1,restore(){this.restored=true;}};set('inletApply3d',false);assert.equal(c._qxInletAnim.t,-1);assert.equal(c._qxInletAnim.restored,true);assert.equal(prev.state.valveOpen,false);c._qxInletAnim=null;});
check('begin synchronizes modes even if checkbox changed without event',()=>{element('inletApply3d').checked=true;assert.equal(S.begin(true),true);assert.equal(S.mode,true);assert.equal(S.model.config.flowSccm,.003);});
check('invalid edited parameters still fail closed',()=>{set('inletPump','');assert.equal(S.begin(),false);assert.equal(S.model,null);});
check('valid autofill recovers after invalid numeric input',()=>{c.QXInletUX.autofill();assert.equal(S.begin(),true);});
check('invalid engineering values do not affect standard mode',()=>{set('inletPump','');set('inletApply3d',false);assert.equal(S.begin(),true);});
check('standard runtime fault cannot contaminate engineering mode',()=>{S.model.updateSignals({powerOK:false});assert.equal(S.begin(),false);set('inletApply3d',true);c.QXInletUX.autofill();assert.equal(S.begin(),true);set('inletApply3d',false);assert.equal(S.model.state.fault,'powerOK');assert.equal(S.begin(),false);});
fs.mkdirSync(path.join(root,'validation/current/inlet-session'),{recursive:true});fs.writeFileSync(path.join(root,'validation/current/inlet-session/session-regression.json'),JSON.stringify(rows,null,2));
console.log('Inlet session checks:',rows.length,'failed: 0');
