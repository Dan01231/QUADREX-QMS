import {launchOptions} from '../tools/qa/lib/browser.mjs';
import {fileURLToPath} from 'node:url';import fs from'node:fs';import{createRequire}from'node:module';const{chromium}=createRequire(import.meta.url)('playwright');const out=process.env.QX_TEST_OUT||fileURLToPath(new URL('../validation/current/sample-programs/',import.meta.url)),checks=[],errors=[],ck=(n,x,d)=>{checks.push({name:n,pass:!!x,data:d});console.log(x?'PASS':'FAIL',n,d??'')};const b=await chromium.launch(launchOptions()),p=await b.newPage({viewport:{width:1440,height:1000}});p.setDefaultTimeout(180000);p.on('pageerror',e=>errors.push(e.stack));
const url=process.env.QUADREX_TEST_URL||'http://localhost:8980/index.html';console.log('URL',url);try{await p.goto(url);await p.waitForTimeout(1000);await p.locator('[data-page="page-3d"]').click();await p.evaluate(()=>window.__qxSceneReady);
await p.waitForFunction(()=>window._qx3d?.camera);
const modelReady=async()=>{await p.evaluate(()=>window.__qxSceneReady);};
const selectMode=async mode=>{
  const canvas=await p.locator('#viz3dCanvas canvas').first().elementHandle();
  await p.locator('[data-inlet-mode="'+mode+'"]').click();
  await modelReady();
  ck(mode+' keeps renderer and connects active assembly',await p.evaluate(({canvas,mode})=>
    !qxScenePending&&QXInlets.mode===mode&&QXInlets.scene?.state!=null&&
    QXSampleUI.root===_qx3d.getAssembly()&&canvas===document.querySelector('#viz3dCanvas canvas')&&
    !document.querySelector('#viz3dCanvas .preparing'),{canvas,mode}));
  await canvas.dispose();
};
const sample=async k=>{await p.locator('[data-page="page-sim"]').click();await p.selectOption('#reactionSet',k);await p.locator('[data-page="page-3d"]').click();await modelReady();await p.waitForTimeout(150);};ck('visible start and stop buttons',await p.locator('#bcStart').isVisible()&&await p.locator('#bcStop').isVisible());
await sample('n2_ionization');ck('gas A only',await p.evaluate(()=>QXInlets.mode==='A'&&QXSampleUI.allowed('A')&&!QXSampleUI.allowed('B')&&!QXSampleUI.allowed('C')));ck('gas heater off',await p.evaluate(()=>QXInletSession.options(false).powerFurnaceW===0&&QXInletSession.options(false).targetC===25));ck('gas A front panel agrees with disabled setting',await p.evaluate(()=>_qxTempDisplay.sv==='25'&&_qxTempDisplay.pv==='25.0'));
ck('A admission after qualified hold',await p.evaluate(()=>{QXInlets.start();return _qxInletAnim.t>=0&&QXInletSession.model.sampleHoldSince!=null&&QXInletSession.model.state.timeS-QXInletSession.model.sampleHoldSince>=5}));await p.evaluate(()=>{_qxInletAnim.restore();_qxInletAnim.t=-1});
await sample('fe_ionization');ck('refractory D selected and cycle enabled',await p.evaluate(()=>QXInlets.mode==='D'&&QXSampleUI.allowed('D')&&!document.getElementById('bcStart').disabled));ck('disconnected A controller hides both readings for laser D',await p.evaluate(()=>_qxTempDisplay.sv==='---'&&_qxTempDisplay.pv==='----'));
ck('thermal and solution routes blocked',await p.evaluate(()=>['A','B','C'].every(m=>!QXSampleUI.allowed(m))));ck('blocked route cannot be forced',await p.evaluate(()=>QXInlets.select('B')===false));
const viewState=async()=>p.evaluate(()=>{
  const api=_qx3d,q=QXInlets,state={view:api.wiringState().id,camera:api.cameraState(),esi:0,apci:0,
    visible:0,targets:[],paused:q.paused,t:q.scene.state.t};
  api.getAssembly().traverseVisible(o=>{
    if(!o.isMesh)return;
    const key=o.userData.feature||'';
    if(key==='targetCoupon')state.targets.push(o.material.color.getHexString());
    if(/^apci/i.test(key))state.apci++;
    if(/^esi/i.test(key))state.esi++;
    state.visible++;
  });
  return state;
});
const inspect=id=>p.selectOption('#wiringView',id);
await inspect('cell');
const fe=await viewState();
await sample('au_ionization');
const gold=await viewState();
await inspect('');
const restored=await viewState();
ck('D shows selected metal inside and outside the isolated holder',fe.targets[0]==='9e9a92'&&gold.targets[0]==='c99a45'&&restored.targets[0]===gold.targets[0]&&gold.view==='cell'&&gold.visible===fe.visible,{fe,gold,restored});
const cycle=await p.evaluate(()=>{
  const api=_qx3d,q=QXInlets,click=id=>document.getElementById(id).click(),scene=q.scene;
  click('bcStart');
  for(let i=0;i<45;i++)scene.tick(.1);
  const first=scene.state.t;
  api.wiringView('rods');
  const isolated=api.wiringState().visible;
  scene.tick(.1);
  let leaked=false;
  api.getAssembly().traverseVisible(o=>{if(o.userData.feature==='targetCoupon')leaked=true;});
  const held=q.paused&&scene.state.t===first&&!leaked;
  api.wiringView('');scene.tick(.1);
  const resumed=!q.paused&&scene.state.t>first;
  click('bcPause');api.wiringView('cell');api.wiringView('');
  const manual=q.paused;
  api.wiringView('cell');click('bcPause');
  const buttonCloses=!q.paused&&!api.wiringState().id;
  api.wiringView('rods');click('bcStop');
  const stopped=!q.paused&&scene.state.t<0&&api.wiringState().id==='rods'&&api.wiringState().visible===isolated;
  api.wiringView('');
  return {first,held,resumed,manual,buttonCloses,stopped};
});
ck('inspection holds animation and preserves manual pause',cycle.first>4&&cycle.held&&cycle.resumed&&cycle.manual&&cycle.buttonCloses,cycle);
ck('stopping during inspection keeps other parts hidden',cycle.stopped&&(await viewState()).targets[0]===gold.targets[0],cycle);
await sample('benzoic_desorption');await p.selectOption('#sampleProgram','stable');ck('program changes A numerical options',await p.evaluate(()=>{const c=QXInletSession.options(false);return c.targetC===160&&c.rampKmin===10&&c.holdS===20&&c.maximumC===220}));const panelA=await p.evaluate(()=>{
 const set=(id,v)=>{const el=document.getElementById(id);if(typeof v==='boolean')el.checked=v;else el.value=v;for(const n of ['input','change'])el.dispatchEvent(new Event(n,{bubbles:true}));};
 set('inletApply3d',true);set('inletTarget',165);
 const manual=_qxTempDisplay.sv;
 set('inletApply3d',false);const automatic=_qxTempDisplay.sv;
 set('inletApply3d',true);
 const restored=_qxTempDisplay.sv;
 set('inletTarget',160);set('inletApply3d',false);
 return {manual,automatic,restored};
});
ck('3D idle panel follows active inlet mode',panelA.manual==='165'&&panelA.automatic==='160'&&panelA.restored==='165',panelA);
await selectMode('B');await p.evaluate(()=>_qx3d.setCamera({rotY:Math.PI/2,rotX:.08,dist:3,target:[3,0,-38],snap:true,noWall:true,settleMs:3000}));await p.waitForTimeout(500);const point=await p.evaluate(()=>{_qx3d.camera.updateMatrixWorld(true);const n=QXInlets.scene.nodes.find(n=>n.userData.inletTrigger),v=n.getWorldPosition(new THREE.Vector3());v.x+=.06;v.project(_qx3d.camera);const e=document.querySelector('.viz3d-canvas-wrap canvas'),r=e.getBoundingClientRect();const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(v.x,v.y),_qx3d.camera);return{x:r.left+(1+v.x)*r.width/2,y:r.top+(1-v.y)*r.height/2,hits:ray.intersectObject(QXSampleUI.root,true).slice(0,8).map(h=>({part:h.object.userData.part,trigger:h.object.userData.inletTrigger,visible:h.object.visible,point:[h.point.x,h.point.y,h.point.z]}))}});console.log('BCLICK',JSON.stringify(point));await p.mouse.click(point.x,point.y);ck('B real loading cap click',await p.evaluate(()=>QXInlets.scene.state.t>=0));await p.evaluate(()=>QXInlets.stop());
const run=async()=>p.evaluate(()=>{QXInlets.start();const a=QXInlets.scene,tick=a.tick.bind(a);let warming=false,analysis=false,unsafe=false;for(let i=0;i<2400;i++){tick(.05);warming||=a.state.phase==='WARMING';analysis||=a.state.phase==='ANALYZE';if(a.state.hvOn&&!a.thermal?.ready)unsafe=true;if(a.state.phase==='ANALYZE'&&!a.thermal?.ready)unsafe=true;if(a.state.probeInserted&&!a.state.gateOpen)unsafe=true;if(a.state.t<0)break;}return{warming,analysis,unsafe,phase:a.state.phase,T:a.thermal?.T,power:a.thermal?.powerW};});let r=await run();ck('B numerical heat and safe completed cycle',r.warming&&r.analysis&&!r.unsafe&&r.phase==='IDLE'&&r.T>130&&r.power===0,r);
await p.evaluate(()=>_qx3d.setCamera({rotY:1.15,rotX:.35,dist:95,target:[-15,4,-42],snap:true}));await p.waitForTimeout(200);await p.screenshot({path:out+'/B-new.png'});ck('B active tab consistent',await p.evaluate(()=>document.querySelector('[data-inlet-mode="B"]').getAttribute('aria-pressed')==='true'&&!document.querySelector('[data-inlet-mode="B"]').disabled));
await sample('fe_ce_redox');ck('aqueous ESI selected',await p.evaluate(()=>QXInlets.mode==='C'&&QXInlets.head==='ESI'&&QXSampleUI.program.targetC===120));await p.evaluate(()=>_qx3d.setCamera({rotY:2.2,rotX:.15,dist:50,target:[0,0,-62],snap:true,noWall:true,settleMs:3000}));await p.waitForTimeout(500);const cp=await p.evaluate(()=>{_qx3d.camera.updateMatrixWorld(true);const n=QXInlets.scene.nodes.find(n=>n.userData.inletTrigger),v=n.getWorldPosition(new THREE.Vector3());v.x+=.33;v.z-=.02;v.project(_qx3d.camera);const r=document.querySelector('.viz3d-canvas-wrap canvas').getBoundingClientRect();return{x:r.left+(1+v.x)*r.width/2,y:r.top+(1-v.y)*r.height/2}});await p.mouse.click(cp.x,cp.y);ck('C real liquid connector click',await p.evaluate(()=>QXInlets.scene.state.t>=0));await p.evaluate(()=>QXInlets.stop());r=await run();ck('C HV only after warmup and hold',r.warming&&r.analysis&&!r.unsafe&&r.phase==='IDLE'&&r.T>110&&r.power===0,r);
await inspect('head');
await p.evaluate(()=>_qx3d.setCamera({..._qx3d.cameraState(),rotY:.63,rotX:.1,snap:true}));
const esi=await viewState();
await sample('esterification');
const apci=await viewState();
await inspect('');
const whole=await viewState();
ck('C switches actual emitter during inspection',esi.esi&&!esi.apci&&apci.apci&&!apci.esi&&whole.apci&&!whole.esi,{esi,apci,whole});
ck('C keeps selected part and camera on sample change',apci.view==='head'&&JSON.stringify(esi.camera)===JSON.stringify(apci.camera),{esi:esi.camera,apci:apci.camera});
await selectMode('C');ck('ester selects APCI not ESI',await p.evaluate(()=>QXInlets.head==='APCI'&&!QXSamplePrograms.allowed(QXSampleUI.sample(),'C','ESI')&&QXInlets.evaluate().options.temperatureC===200));await p.evaluate(()=>_qx3d.setCamera({rotY:2.1,rotX:.35,dist:100,target:[-15,4,-45],snap:true}));await p.waitForTimeout(200);await p.screenshot({path:out+'/C-new.png'});
await sample('ag_cl_precipitation');ck('suspension blocks direct introduction',await p.evaluate(()=>['A','B','C'].every(m=>!QXSampleUI.allowed(m))));await sample('n2_ionization');await p.locator('[data-page="page-settings"]').click();await p.locator('#inletApply3d').check({force:true});await p.locator('#inletAutofill').click();ck('autofill respects sample setpoint',await p.inputValue('#inletTarget').then(s=>+s===25));ck('engineering gas preparation starts',await p.evaluate(()=>QXInletSession.begin(true)));await p.evaluate(()=>QXInletSession.finish());for(const width of[1440,390,320]){await p.setViewportSize({width,height:1000});ck('no overflow '+width,await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}ck('no page errors',errors.length===0,errors);
}catch(e){ck('completed browser test',false,e.stack)}finally{fs.writeFileSync(out+'/browser-final.json',JSON.stringify({url,checks,errors,passed:checks.filter(x=>x.pass).length,failed:checks.filter(x=>!x.pass).length},null,2));await b.close();process.exitCode=checks.some(x=>!x.pass)?1:0;}
