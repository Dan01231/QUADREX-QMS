/** Сравниваем все CSG-тела ячейки D после двух независимых запусков.
 * Во втором профиле у браузера отключена распаковка, поэтому те же детали
 * строятся заново из конструктивных примитивов. */
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {launchOptions} from './lib/browser.mjs';
import {keys,sha,inputHash} from '../solid-pack.mjs';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import assert from 'node:assert/strict';

const root=new URL('../../',import.meta.url);
const app=new URL('dist/control_panel.html#inlet-D',root).href;
const file=new URL('assets/prepared-solids.json',root);
const exists=await fs.stat(file).then(()=>true,()=>false);
const input=exists?JSON.parse(await fs.readFile(file,'utf8')):null;
const current=input?.inputHash===inputHash(fileURLToPath(root));
const report={current,browser:null,errors:[]};
const browser=await chromium.launch(launchOptions());
report.browser=browser.version();
async function inspect(usePacked){
  const page=await browser.newPage({viewport:{width:1080,height:720}});
  page.setDefaultTimeout(240000);
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.addInitScript(enabled=>{
    localStorage.setItem('quadrex.settings.v1',JSON.stringify({shadows:false,aa:false,pixelRatio:1,autosaveSession:false}));
    if(!enabled)Object.defineProperty(window,'DecompressionStream',{value:undefined,configurable:true});
    window.addEventListener('DOMContentLoaded',()=>{
      window.csgMeshes=new Map();
      const geometry=QXCSG.geometry;
      QXCSG.geometry=function(key,build){
        const mesh=geometry.call(this,key,build);
        csgMeshes.set(key,mesh);
        return mesh;
      };
    },true);
  },usePacked);
  try{
    const response=await page.goto(app);
    const html=sha(await response.body());
    await page.waitForFunction(()=>window.__qxSessionRestored&&window._qx3d?.environmentState().frames>0);
    const data=await page.evaluate(async()=>{
      const loaded=QXCSG.prepared(),meshes=[];
      const toHex=buf=>Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('');
      for(const [key,g] of csgMeshes){
        const data=await new Blob(['position','normal','uv'].map(a=>g.getAttribute(a).array)).arrayBuffer();
        const hash=toHex(await crypto.subtle.digest('SHA-256',data));
        meshes.push({key,hash,volume:g.userData.volume,vertices:g.getAttribute('position').count});
      }
      return {loaded,meshes};
    });
    console.log(usePacked?'HTML':'Вычисление',data.meshes.length,'тел, из пакета',data.loaded.length);
    return {html,...data};
  }finally{await page.close();}
}
try{
  const compiled=await inspect(true);
  const generated=await inspect(false);
  Object.assign(report,{html:compiled.html,prepared:compiled.loaded,generated:generated.loaded,meshes:compiled.meshes,
    sameGeometry:isDeepStrictEqual(compiled.meshes,generated.meshes)});
  assert.equal(report.errors.length,0);
  assert.equal(compiled.html,generated.html);
  assert.deepEqual(compiled.loaded,current?keys:[]);
  assert.deepEqual(generated.loaded,[]);
  assert.ok(compiled.meshes.length>0&&keys.every(k=>compiled.meshes.some(m=>m.key===k)));
  assert.equal(report.sameGeometry,true);
  if(current)for(const row of input.rows){
    const measured=generated.meshes.find(m=>m.key===row.key);
    assert.equal(measured.hash,row.sha256);
    assert.equal(measured.volume,row.volume);
  }
  report.ok=true;
}finally{
  await browser.close();
  await fs.mkdir(new URL('validation/current/',root),{recursive:true});
  await fs.writeFile(new URL('validation/current/prepared-solids.json',root),JSON.stringify(report,null,2)+'\n');
}
