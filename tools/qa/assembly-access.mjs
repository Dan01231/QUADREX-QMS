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
      // Крепёж с фасками нельзя потерять при смене типа геометрии.
      // Дубликаты сеток не заменяют отсутствующий экземпляр. Сверяем
      // отдельные стержни, головки, шайбы и гайки и фактические отверстия.
      const L=window.__qxJointsLib;
      const {els}=L.elements(assembly),stacks=L.stacks(els);
      const bolts=stacks.filter(b=>b.shank?.o.userData.fastener);
      const screws=stacks.filter(b=>b.shank?.o.userData.socketScrews);
      const expected={flange:16,turbo:8,gauge:6,bcHardware:window.QXInlets.mode==='B'?8:0};
      const issues=[],parts={},missing={};
      for(const {heads,washers,shank,pattern} of bolts){
        const key=shank.part;
        parts[key]=(parts[key]||0)+1;
        const head=heads.find(e=>e.gi.role==='head'),nut=heads.find(e=>e.gi.role==='nut');
        const w=washers.find(e=>e.gi.role==='washer');
        if(!pattern||!head?.gi.hex||!nut?.gi.hex||!w||head.rIn>1e-5||
          [w,nut].some(e=>e.rIn<shank.R-1e-5||e.rIn>1.15*shank.R)||
          [head,nut,w].some(e=>e.o.parent!==shank.o.parent||e.i!==shank.i))
          issues.push('Неполный комплект крепежа '+key+' № '+shank.i);
      }
      for(const [k,n] of Object.entries(expected))if((parts[k]||0)!==n)issues.push('Количество болтов '+k);
      if(screws.length!==6||!screws.every(b=>b.pattern&&b.heads.length===1&&
        Math.abs(b.shank.h-1.6)<1e-5&&Math.abs(b.shank.R-.2)<1e-5&&Math.abs(b.heads[0].h-.28)<1e-5))
        issues.push('Головки и стержни шести винтов М4 на переходнике');
      for(const [key,feature,count,absent] of [
        ['turbo',/^turboInletFlangeCF63$/,8,1],['gauge',/^gauge(?:Port)?FlangeCF40$/,12,2]
      ]){
        const plates=els.filter(e=>e.part===key&&feature.test(e.feature));
        const voids=list=>{
          const pins=L.pinsOf(list);
          return plates.reduce((a,e)=>a+e.gi.holes.filter(h=>!L.occupied(pins,e,h)).length,0);
        };
        // В отрицательной пробе оставляем головку и гайку на месте.
        const lost=bolts.find(b=>b.shank.part===key)?.shank;
        const holes=plates.reduce((a,e)=>a+e.gi.holes.length,0);
        const used=voids(stacks),test=voids(L.stacks(els.filter(e=>e!==lost)));
        missing[key]={holes,empty:used,withoutOneShaft:test};
        if(holes!==count||used||test!==absent)issues.push('Контроль пустого отверстия '+key);
      }
      const hardware={parts,socketScrews:screws.length,missing,issues};
      const mount=__qxMount({patternOnly:true,list:true});
      // Отдельный отрицательный контроль. Пробуем поставить винты
      // уже после присоединения патрубка — все шесть должны упереться.
      const direct=__qxMount({parts:['turbo'],patternOnly:true,directOnly:true});
      const raw=direct.findings.filter(r=>r.feature==='pumpSocketScrews');
      const captive=mount.allowed.filter(r=>r.fit);
      const fitting=captive.map(r=>r.fit);
      const close=(a,b)=>Math.abs(a-b)<.01;
      if(direct.findings.length!==6||raw.length!==6||captive.length!==6||
        mount.stats.preloaded!==6||raw.some(r=>r.freeMm<=0||r.freeMm>=r.needMm||
            !captive.some(e=>e.p.every((p,i)=>close(p,r.p[i]))&&e.freeMm===r.freeMm))||
        fitting.some(f=>!close(f.plateMm,7.4)||!close(f.toReducerMm,8)||
          !close(f.engagementMm,8)||!close(f.blindMm,9.6)||!close(f.endGapMm,1.6)))
        issues.push('Сопряжение винтов фланца DN 16 с переходником');
      hardware.preload={directBlocked:raw.length,preloaded:captive.length,
        minFreeMm:Math.min(...raw.map(r=>r.freeMm)),maxFreeMm:Math.max(...raw.map(r=>r.freeMm)),
        fit:fitting[0]};
      // Негативная проба без изменения файла или исходной геометрии.
      // Сдвиг ответной детали на 0,5 мм больше зазора 0,03 мм у стержня.
      const reducer=els.find(e=>e.feature==='zeroLengthReducerCF63CF16').o;
      const savedPosition=reducer.position.clone();
      try{
        reducer.position.y+=.05;assembly.updateMatrixWorld(true);
        const test=__qxMount({parts:['turbo'],patternOnly:true,list:true});
        const blocked=test.findings.filter(r=>r.feature==='pumpSocketScrews').length;
        if(blocked!==6||test.stats.preloaded!==0)issues.push('Смещённые гнёзда не выявлены');
        hardware.offsetControl={shiftMm:.5,blocked};
      }finally{reducer.position.copy(savedPosition);assembly.updateMatrixWorld(true);}
      // Фланцевые группы определяет штатный алгоритм по окружностям и рядам крепежа.
      const connectivity=__qxFloat({tol:.01});
      const joints=__qxJoints(),allFasteners=__qxMount(),wrench=__qxWrench({list:true});
      return {hardware,visible,csg,uniqueCSG:generated.size,detail,connectivity,mount,joints,allFasteners,wrench};
    });
    const {connectivity:c,mount:m,joints:j,allFasteners:w,wrench:k}=data;
    const report={mode,entry:url.startsWith('file:')?'standalone':'source',buildHash,faults,...data,
      review:{joints:j.findings.length,allFasteners:w.findings.length,wrench:k.findings.length}};
    fs.writeFileSync(path.join(dir,'assembly-access-'+mode+'.json'),JSON.stringify(report,null,1)+'\n');
    console.log(mode,'видимые CSG',data.csg,'компоненты',c.components,'фланцевые пакеты',m.stats.stacks,
      'мин. запас',m.stats.minMarginMm,'мм','ошибки хода',m.findings.length,'на разбор',report.review);
    console.log('Профили',mode,JSON.stringify(data.hardware));
    if(data.hardware.issues.length||faults.length||c.components!==1||!m.stats.stacks||m.findings.length||!data.csg)process.exitCode=1;
    await p.close();
  }
}finally{await b.close();}

