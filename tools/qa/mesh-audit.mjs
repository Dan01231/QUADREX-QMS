import {launchOptions} from './lib/browser.mjs';
/** Check visible meshes in the actual assembled scene with the project's contact tolerances. */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const {chromium} = createRequire(import.meta.url)('playwright');
const url = process.env.QUADREX_TEST_URL || new URL('../../dist/control_panel.html', import.meta.url).href;
const offline = url.endsWith('/dist/control_panel.html');
const output = path.join(root,'validation/current');
const keys = {A:'n2_ionization', B:'benzoic_desorption', C:'fe_ce_redox', D:'fe_ionization'};
const modes = process.env.QX_MODES || 'ABCD';
const browser = await chromium.launch(launchOptions());
try {
  for(const mode of modes){
    const p = await browser.newPage({viewport:{width:760,height:540}});
    p.setDefaultTimeout(180000);
    const faults = [];
    p.on('pageerror',error=>faults.push(error.message));
    await p.addInitScript(()=>localStorage.setItem('quadrex.settings.v1',JSON.stringify({shadows:false,aa:false,perfMode:false,perfAuto:false,pixelRatio:1})));
    console.log('Opening',mode);
    const navigation = await p.goto(url);
    const buildHash = offline ? createHash('sha256').update(await navigation.body()).digest('hex') : undefined;
    await p.locator('[data-page="page-3d"]').evaluate(button=>button.click());
    await p.waitForFunction(()=>window._qx3d?.getAssembly);
    for(const file of ['clash-allow','clash-all','hollow-allow','hollow','zfight']){
      await p.addScriptTag({path:path.join(root,'tools/qa/lib',file+'.js')});
    }
    // Mesh coordinates are evaluated synchronously. Pause the display loop during long CPU audits.
    await p.evaluate(()=>{window.requestAnimationFrame=()=>0;});
    fs.mkdirSync(output,{recursive:true});
    console.log('Auditing',mode);
    await p.evaluate(({mode,key})=>{
      currentKey=key;document.getElementById('reactionSet').value=key;buildSidebarForSystem(key);
      if(!QXInlets.select(mode)||QXInlets.mode!==mode) throw new Error('Cannot activate '+mode);
      QXInlets.sync();_qx3d.inspectionView(null,null);
      _qx3d.getAssembly().updateMatrixWorld(true);
    },{mode,key:keys[mode]});
    const result=await p.evaluate(()=>{
      const c=__qxClashAll({});
      const h=__qxHollow();
      const z=__qxZF({eps:5e-4,minArea:2e-4,limit:Number.MAX_SAFE_INTEGER});
      const label=o=>[o.part,o.feature||o.name||o.type].join('/');
      const hit=p=>({a:label(p.A),b:label(p.B),value:p.sameArea??p.len,
        aCenter:p.A.center,bCenter:p.B.center});
      return {
        meshes:z.meshes,triangles:z.triangles,tubes:h.tubes,clashStats:c.stats,clashes:c.findings,
        // Opposite faces may be intentional mating surfaces. Review contacts separately.
        contactReview:z.plane.filter(p=>p.area-p.sameArea>2e-4).map(p=>({...hit(p),contactMm2:+((p.area-p.sameArea)*100).toFixed(3)})),
        hollow:h.findings,plane:z.plane.filter(p=>p.sameArea>2e-4).map(hit),
        coaxReview:z.coax.filter(p=>p.len>=.05).map(p=>({...hit(p),seat:p.seat})),
        coax:z.coax.filter(p=>p.len>=.05&&!p.seat).map(hit)
      };
    });
    const counts=Object.fromEntries(['clashes','hollow','plane','coax'].map(k=>[k,result[k].length]));
    console.log(mode,JSON.stringify(counts),result.meshes,'meshes');
    if(!result.meshes||!result.tubes||Object.values(counts).some(n=>n)||faults.length) process.exitCode=1;
    fs.writeFileSync(path.join(output,'mesh-audit-'+mode+'.json'),JSON.stringify({mode,entry:offline?'standalone':'source',buildHash,counts,faults,...result},null,1));
    await p.close();
  }
} finally { await browser.close(); }
