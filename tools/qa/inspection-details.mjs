/** Проверка фаз движения и автономной сцены в новом процессе Chromium без сети. */
import {launchOptions} from './lib/browser.mjs';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const out=fileURLToPath(new URL('../../validation/current',import.meta.url));
const results=[],errors=[],requests=[];
fs.mkdirSync(out+'/animation',{recursive:true});
const browser=await chromium.launch(launchOptions());
const p=await browser.newPage({viewport:{width:1500,height:1000},offline:true});
p.setDefaultTimeout(120000);
p.on('pageerror',e=>errors.push(e.message));
p.on('requestfailed',r=>requests.push({url:r.url().split('/').pop(),error:r.failure()?.errorText}));

// Открытие вкладки отдаёт один кадр сообщению о подготовке. До первого
// рендера глобального свойства может ещё не существовать.
const waitForScene=()=>p.waitForFunction(()=>{
  const scene=window._qx3d;
  return window.__qxSessionRestored && typeof scene?.getAssembly==='function' &&
    !!scene.environmentState?.().frames && !!document.querySelector('#viz3dCanvas canvas');
});
try {
  await p.goto(new URL('../../dist/control_panel.html',import.meta.url).href);
  await p.locator('[data-page="page-3d"]').click();
  await waitForScene();
  results.push({name:'standalone file load',
    pass:await p.evaluate(()=>__QX_DONE.length===__QX_EXPECTED.length),errors});
const current=()=>p.evaluate(()=>_qx3d.environmentState());
const begin=await current();
results.push({name:'3D room loaded', pass:begin.mode==='hangar'&&begin.meshes>5&&begin.triangles>1000&&begin.deckVisible&&
  await p.locator('#viz3dCanvas img,#viz3dCanvas video,.viz3d-backdrop').count()===0,begin});
for(const id of ['night','basic','hangar']){
  const frames=(await current()).frames;
  await p.click('#bgPickBtn');
  await p.click('#bgPickMenu button[data-bg="'+id+'"]');
  await p.waitForFunction(n=>_qx3d.environmentState().frames>n,frames);
  const st=await current();
  results.push({name:'environment '+id,pass:st.mode===id&&st.grid===(id==='basic')&&(id==='basic'||st.night===(id==='night')),st});
}
await p.evaluate(()=>_qx3d.fitView({rotY:-1.15,rotX:.25,snap:true}));
await p.waitForFunction(()=>_qx3d.camera.position.distanceTo(new THREE.Vector3(..._qx3d.environmentState().eye))<.0001);
const orbit=await current();
results.push({name:'orbit tracks same camera',pass:orbit.eye.some((v,i)=>Math.abs(v-begin.eye[i])>2),orbit});
await p.evaluate(()=>_qx3d.fitView({rotX:-.5,snap:true}));
await p.waitForFunction(()=>!_qx3d.environmentState().deckVisible);
const lower=await current();
results.push({name:'underside accessible',pass:!lower.deckVisible&&lower.standAlpha>0});
const [shot]=await Promise.all([p.waitForEvent('download'),p.click('#qxSnapshot')]);
const png=fs.readFileSync(await shot.path());
const state=await p.evaluate(()=>_qx3d.qualityState());
const dim=[png.readUInt32BE(16),png.readUInt32BE(20)];
const blobOK=await p.evaluate(async data=>{
  const photo=new Image();
  photo.src='data:image/png;base64,'+data;await photo.decode();
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=36;
  const ctx=canvas.getContext('2d');ctx.drawImage(photo,0,0,64,36);
  const rgb=new Uint32Array(ctx.getImageData(0,0,64,36).data.buffer);
  return new Set(rgb).size>64&&rgb.every(x=>(x>>>24)>0);
},png.toString('base64'));
results.push({name:'rendered 3D view saved',dim,file:shot.suggestedFilename(),pass:
  blobOK && png.readUInt32BE(0)===0x89504e47 && dim[0]===state.width && dim[1]===state.height &&
  shot.suggestedFilename().endsWith('-'+dim.join('x')+'.png')});
await shot.delete();
// Точки, в которых раньше камера проходила через крышу, пол и боковую стену.
// Измеряем положение независимо от фона прибора и режима освещения.
for(const mode of ['hangar','night']){
  await p.evaluate(id=>viz3d.setSceneBg(id),mode);
  const edge=[];
  for(const [rotX,rotY] of [[1.4,0],[-1.4,-.7],[Math.PI/2,.02],[-Math.PI/2,.02],[1.72,.03],[-1.73,-.09],[0,0],[0,Math.PI/2],[.63,2.2],[-.42,3.6]]){
    const prev=await p.evaluate(({rotX,rotY})=>{
      const s=_qx3d,n=s.environmentState().frames;
      s.setCamera({rotX,rotY,dist:420,snap:true});return n;
    },{rotX,rotY});
    await p.waitForFunction(n=>_qx3d.environmentState().frames>n,prev);
    const {eye,roomEye,floorY,deckVisible,y}=await current();
    const [x,h,z]=roomEye;
    edge.push({eye,roomEye,floorY,deckVisible,pass:
      Math.hypot(x,z)<=296.001 && h>=-53.001 && h<=317.001 &&
      eye[1]>floorY+22.99 && floorY<y && floorY<=-75.999 &&
      deckVisible===(eye[1]>y+.03)});
  }
  results.push({name:'room limits '+mode,pass:edge.every(v=>v.pass),edge});
}
await p.evaluate(()=>{viz3d.setSceneBg('hangar'); _qx3d.fitView({rotY:.5,rotX:.35,snap:true});});
await p.evaluate(()=>{viz3d.setSceneBg('basic');window._qaOld=_qx3d;reinit3D()});
const atStop=await p.evaluate(()=>_qaOld.environmentState().frames);
await waitForScene();
await p.waitForFunction(()=>window._qaOld!==window._qx3d && window._qx3d.environmentState().frames>=2);
await p.waitForTimeout(500);
results.push({name:'previous renderer stopped',pass:await p.evaluate(n=>_qaOld.environmentState().disposed &&
  _qaOld.environmentState().frames===n&&_qx3d.environmentState().grid&&document.querySelectorAll('#viz3dCanvas canvas').length===1,atStop)});
await p.evaluate(()=>{currentKey='benzoic_desorption';buildSidebarForSystem(currentKey);QXInlets.select('B');});await p.addStyleTag({content:'.viz3d-canvas-wrap > :not(:has(canvas)):not(canvas){visibility:hidden!important;}'});
await p.evaluate(()=>{
  // Останавливаем ход времени только после запуска. Если сцена сохранена,
  // повторный захват обработчика до пуска подменял его заглушкой.
  const original=QXInlets.scene;
  _qx3d.inspectionView(['bLoadPort','bChamber','bGate','bRod','bDrive','bCup','bHeater','bHeaterFeed','bAdapter','bcFlange'],null);
  _qx3d.setCamera({rotY:1.05,rotX:.25,dist:45,target:[0,3,-43],snap:true,noWall:true,settleMs:60000});
  QXInlets.start();
  const scene=QXInlets.scene;
  if(!scene||scene!==original||scene.state.t<0)throw Error('Пуск B не сохранил узлы активной сцены');
  window._qaScene=scene;
  window._qaTick=scene.tick.bind(scene);
  scene.tick=()=>{};
});
for(const [label,want]of[['00a_open','OPEN_PORT'],['00b_load','LOAD_CUP'],['00c_seat','SEAT_CUP'],['00d_withdraw','REMOVE_TOOL'],['00e_cover','SEAL_PORT'],['01_rough','ROUGH'],['02_insert','INSERT'],['03_warming','WARMING'],['04_analyze','ANALYZE'],['05_retract','RETRACT'],['06_idle','IDLE']]){const state=await p.evaluate(want=>{let a=_qaScene;for(let i=0;i<6000;i++){_qaTick(.025);if(a.state.phase===want&&(want!=='INSERT'||a.state.t-a.motionOrigin>1)&&(want!=='RETRACT'||a.state.t-a.motionOrigin>6.4))break;if(a.state.t<0)break;}return JSON.parse(JSON.stringify(a.state));},want);results.push({name:'phase '+want,pass:state.phase===want,state});await p.waitForTimeout(120);const clip=await p.locator('.viz3d-canvas-wrap canvas').first().boundingBox();await p.screenshot({path:out+'/animation/'+label+'.jpg',type:'jpeg',quality:90,clip,timeout:120000});}
await p.evaluate(()=>{_qaScene.tick=_qaTick;QXInlets.stop();_qx3d.inspectionView(null,null);});results.push({name:'no runtime errors',pass:errors.length===0,errors});results.push({name:'offline requests intact',pass:requests.length===0,requests});
} catch(e) {
  results.push({name:'completed',pass:false,error:e.message,errors,requests});
} finally {
  await browser.close();
  const failed=results.filter(x=>!x.pass);
  fs.writeFileSync(out+'/inspection-details.json',JSON.stringify({results,failed:failed.length},null,2));
  console.log('OFFLINE',results.length-failed.length,'/',results.length);
  for(const x of failed) console.error(x.name,x.error||JSON.stringify(x));
  if(failed.length)process.exitCode=1;
}
