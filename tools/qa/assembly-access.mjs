/** Протокол собираемости для научного отчёта. Полный вывод эвристик сохраняется
 * отдельно от автоматической проверки фланцев. Срабатывание при осмотре уже
 * собранного покупного блока требует анализа его конструкции и порядка сборки. */
import {launchOptions} from './lib/browser.mjs';
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const url=process.env.QUADREX_TEST_URL||new URL('../../dist/control_panel.html',import.meta.url).href;
const modes=process.env.QX_MODES||'ABCD';
const dir=path.join(root,'validation/current');
fs.mkdirSync(dir,{recursive:true});
const b=await chromium.launch(launchOptions());
try{
  for(const mode of modes){
    const p=await b.newPage({viewport:{width:1300,height:810}}),faults=[];
    p.on('pageerror',e=>faults.push(e.message));
    p.setDefaultTimeout(180000);
    await p.addInitScript(()=>localStorage.setItem('quadrex.settings.v1',JSON.stringify({
      shadows:false,aa:false,perfMode:false,perfAuto:false,pixelRatio:1
    })));
    const response=await p.goto(url+'#inlet-'+mode);
    const buildHash=createHash('sha256').update(await response.body()).digest('hex');
    await p.waitForFunction(m=>window.__qxSessionRestored&&window._qx3d?.wiringState&&
      window.QXInlets?.mode===m&&_qx3d.environmentState().frames>0,mode);
    for(const f of ['connectivity','joints','mount','wrench']){
      await p.addScriptTag({path:path.join(root,'tools/qa/lib',f+'.js')});
    }
    const data=await p.evaluate(()=>{
      const assembly=_qx3d.getAssembly();
      assembly.updateMatrixWorld(true);
      let visible=0,csg=0;
      const generated=new Set(),detail={};
      assembly.traverseVisible(o=>{
        if(!o.isMesh)return;
        visible++;
        if(o.geometry?.userData?.csg){
          csg++;
          generated.add(o.geometry);
          const key=o.userData.part||o.parent.userData.part||'assembly';
          detail[key]=(detail[key]||0)+1;
        }
      });
      // Фланцевые группы определяет штатный алгоритм по окружностям и рядам крепежа.
      const connectivity=__qxFloat({tol:.01}),mount=__qxMount({patternOnly:true,list:true});
      const joints=__qxJoints(),allFasteners=__qxMount(),wrench=__qxWrench({list:true});
      return {visible,csg,uniqueCSG:generated.size,detail,connectivity,mount,joints,allFasteners,wrench};
    });
    const {connectivity:c,mount:m,joints:j,allFasteners:w,wrench:k}=data;
    const report={mode,entry:url.startsWith('file:')?'standalone':'source',buildHash,faults,...data,
      review:{joints:j.findings.length,allFasteners:w.findings.length,wrench:k.findings.length}};
    fs.writeFileSync(path.join(dir,'assembly-access-'+mode+'.json'),JSON.stringify(report,null,1)+'\n');
    console.log(mode,'видимые CSG',data.csg,'компоненты',c.components,'фланцевые пакеты',m.stats.stacks,
      'мин. запас',m.stats.minMarginMm,'мм','ошибки хода',m.findings.length,'на разбор',report.review);
    if(faults.length||c.components!==1||!m.stats.stacks||m.findings.length||!data.csg)process.exitCode=1;
    await p.close();
  }
}finally{await b.close();}

