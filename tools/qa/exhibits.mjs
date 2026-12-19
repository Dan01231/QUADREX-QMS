/** Сквозная проверка 3D-ввода. Проверяем выдаваемую страницу и живые кадры,
 * без подмены тиков прибора. Изоляция узла нужна только для кликов сквозь крышку. */
import {chromium} from 'playwright';
import {launchOptions} from './lib/browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const file=new URL('../../dist/control_panel.html',import.meta.url);
const url=process.env.QUADREX_TEST_URL||file.href;
const remote=url!==file.href;
const out=new URL('../../validation/current/',import.meta.url);
const browser=await chromium.launch(launchOptions());
const result={browser:browser.version(),file:remote?'network':'standalone',checks:[],errors:[]};
const page=await browser.newPage({viewport:{width:1376,height:825}});
page.setDefaultTimeout(180000);
const check=(name,pass,data)=>{
  result.checks.push({name,pass:!!pass,data});
  console.log(pass?'OK':'FAIL',name);
};
page.on('pageerror',e=>result.errors.push(e.message));
try{
  await page.addInitScript(()=>{
    localStorage.setItem('quadrex.settings.v1',
      JSON.stringify({shadows:false,aa:false,autosaveSession:true,pixelRatio:1}));
    window.qxStored=JSON.stringify({app:'QUADREX',kind:'session',version:3,
      fields:{reactionSet:'fe_ce_redox',inletTarget:'120'}});
    localStorage.setItem('quadrex.session.v1',window.qxStored);
  });
  const response=await page.goto(url+'#inlet-A',{timeout:180000});
  result.sha256=createHash('sha256').update(await response.body()).digest('hex');
  const cases={A:'n2_ionization',B:'benzoic_desorption',C:'fe_ce_redox',D:'fe_ionization'};
  for(const [mode,key] of Object.entries(cases)){
    if(mode!=='A')await page.evaluate(m=>{location.hash='inlet-'+m;},mode);
    await page.waitForFunction(m=>window.__qxSessionRestored&&window._qx3d?.environmentState&&
      window.QXInlets?.mode===m&&_qx3d.environmentState().frames>0,mode);
    await page.waitForTimeout(650);
    check('Прежний опыт при входе '+mode,await page.evaluate(
      ()=>localStorage.getItem('quadrex.session.v1')===window.qxStored));
    const info=await page.evaluate(()=>{
      const canvas=document.querySelector('#viz3dCanvas canvas');
      const box=canvas.getBoundingClientRect();
      const e=_qx3d.environmentState();
      return {mode:QXInlets.mode,key:currentKey,visible:box.width>0&&box.height>0,
        idle:(QXInlets.mode==='A'?_qxInletAnim:QXInlets.scene.state).t<0,
        canStart:!document.getElementById('bcStart').disabled,meshes:e.meshes,triangles:e.triangles,
        lost:_qx3d.contextState().lost};
    });
    check('#inlet-'+mode,info.key===key&&info.visible&&info.idle&&info.canStart&&info.meshes>0&&info.triangles>0&&!info.lost,info);
    const slices=await page.evaluate(async()=>{
      const step=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const toggle=document.querySelector('#p_cutOn'),slider=document.querySelector('#p_cut');
      const set=v=>{toggle.checked=v;toggle.dispatchEvent(new Event('change',{bubbles:true}));};
      set(true);
      const rows=[];
      for(const mm of [Math.ceil(+slider.min/2),0,Math.floor(+slider.max/2)]){
        const before=_qx3d.environmentState().frames;
        slider.value=String(mm);
        slider.dispatchEvent(new Event('input',{bubbles:true}));
        await step();
        rows.push({mm,actual:_qx3d.cutState(),painted:_qx3d.environmentState().frames>before});
      }
      slider.value='0';slider.dispatchEvent(new Event('input',{bubbles:true}));set(false);await step();
      return {rows,off:!_qx3d.cutState().on,context:_qx3d.contextState()};
    });
    check('Сечение '+mode,slices.off&&!slices.context.lost&&slices.rows.every(s=>s.actual.on&&s.actual.mm===s.mm&&s.painted),slices);
    await page.waitForFunction(()=>_autosaveTimer===null);
    const edited=await page.evaluate(()=>{
      window.qxStored=localStorage.getItem('quadrex.session.v1');
      return JSON.parse(window.qxStored)?.fields?.reactionSet;
    });
    check('Сохранение после изменения '+mode,edited===key,edited);
  }
  check('Запуск D без кнопки запрещён',await page.evaluate(()=>QXInlets.start()===false&&QXInlets.scene.state.t<0));
  await page.evaluate(()=>{
    const canvas=document.querySelector('#viz3dCanvas canvas');
    canvas.addEventListener('pointerdown',e=>window.qxTrustedPointer=e.isTrusted,true);
  });
  for(const [feature,count] of [['loadLid',1],['captiveKnob',4],['targetCoupon',1]]){
    for(let n=0;n<count;n++){
      const click=await page.evaluate(async({feature,n})=>{
        const T=THREE,api=_qx3d;
        const target=QXInlets.scene.nodes.filter(o=>o.userData.feature===feature)[n];
        api.inspectionView([target.userData.part],null);
        const c=new T.Box3().setFromObject(target).getCenter(new T.Vector3());
        api.setCamera({rotY:-.8,rotX:feature==='targetCoupon'?.18:1.36,dist:12,
          target:c.toArray(),snap:true,noWall:true,settleMs:700});
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const p=c.clone().project(api.camera);
        const canvas=document.querySelector('#viz3dCanvas canvas'),box=canvas.getBoundingClientRect();
        const x=box.x+box.width*(1+p.x)/2,y=box.y+box.height*(1-p.y)/2;
        const ray=new T.Raycaster();ray.setFromCamera(p,api.camera);
        const pick=[];api.getAssembly().traverseVisible(o=>{if(o.isMesh)pick.push(o);});
        const first=ray.intersectObjects(pick,false)[0]?.object;
        window.qxTrustedPointer=false;
        return {x,y,feature:first?.userData.feature,hit:first===target,onCanvas:document.elementFromPoint(x,y)===canvas};
      },{feature,n});
      if(click.onCanvas)await page.mouse.click(click.x,click.y);
      const state=await page.evaluate(()=>({trusted:window.qxTrustedPointer,idle:QXInlets.scene.state.t<0}));
      check('Указатель '+feature+' '+(n+1),click.hit&&state.trusted&&state.idle,{...click,...state});
    }
  }
  await page.evaluate(()=>{
    _qx3d.inspectionView(null,null);
    QXInlets.scene.focusCell();
    window.qxOriginalCell=QXInlets.scene;
  });
  const start=page.locator('#bcStart'),pause=page.locator('#bcPause'),stop=page.locator('#bcStop');
  await start.click();
  await page.waitForFunction(()=>QXInlets.scene.state.t>.35);
  await pause.click();
  const before=await page.evaluate(()=>QXInlets.scene.state.t);
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
  const paused=await page.evaluate(()=>({t:QXInlets.scene.state.t,paused:QXInlets.paused,
    label:document.querySelector('#bcPause').getAttribute('aria-pressed')}));
  check('Пауза',paused.t===before&&paused.paused&&paused.label==='true',paused);
  await pause.click();
  await page.waitForFunction(t=>QXInlets.scene.state.t>t,before);
  check('Продолжение',await page.evaluate(()=>!QXInlets.paused));
  await stop.click();
  check('Ручная остановка',await page.evaluate(()=>QXInlets.scene.state.t===-1&&QXInlets.scene===window.qxOriginalCell));
  await page.evaluate(()=>{
    const ref=_qx3d.getCamera();
    const log=window.qxTrace={phases:[],frames:0,sameView:true,sameModel:true};
    function observe(){
      const state=QXInlets.scene.state;
      if(state.t>=0||log.phases.length){
        log.frames++;
        if(log.phases.at(-1)!==state.phase)log.phases.push(state.phase);
        const c=_qx3d.getCamera();
        const near=(v,w)=>Math.abs(v-w)<1e-5;
        log.sameView&&=near(ref.dist,c.dist)&&near(ref.rotX,c.rotX)&&near(ref.rotY,c.rotY)&&ref.target.every((v,i)=>near(v,c.target[i]));
        log.sameModel&&=QXInlets.scene===window.qxOriginalCell;
        if(state.t<0){log.done=true;return;}
      }
      requestAnimationFrame(observe);
    }
    requestAnimationFrame(observe);
  });
  await start.click();
  await page.waitForFunction(()=>window.qxTrace.done,null,{timeout:300000});
  const cycle=await page.evaluate(()=>window.qxTrace);
  check('Полный цикл D',cycle.phases.join(',')==='OPEN,LOAD,SEAL,PUMP,ABLATE,TRANSFER,IDLE'&&cycle.frames>=220,cycle);
  check('Сцена и камера сохранены',cycle.sameModel&&cycle.sameView);
  const final=await page.evaluate(()=>({canStart:!document.getElementById('bcStart').disabled,
    context:_qx3d.contextState(),idle:QXInlets.scene.state.t===-1,canvases:document.querySelectorAll('#viz3dCanvas canvas').length}));
  check('Остановка и контекст',final.idle&&final.canStart&&final.canvases===1&&!final.context.count&&!final.context.lost,final);
}catch(error){
  result.errors.push(error.message.slice(0,420)); console.error(error.message.slice(0,390));
}finally{
  await browser.close();
  await mkdir(out,{recursive:true});
  result.ok=!result.errors.length&&result.checks.length>0&&result.checks.every(x=>x.pass);
  const name='exhibits-'+(remote?'web':'standalone')+'.json';
  await writeFile(new URL(name,out),JSON.stringify(result,null,2)+'\n');
  if(!result.ok)process.exitCode=1;
}
