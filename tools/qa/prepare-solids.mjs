/** Пересоздание необязательного ускорителя автономного HTML из исходного проекта.
 * Используются те же генераторы и те же размерные параметры, что и в исходной модели. */
import {chromium} from 'playwright';
import {launchOptions} from './lib/browser.mjs';
import {keys,sha,inputHash,encode,validate} from '../solid-pack.mjs';
import {fileURLToPath} from 'node:url';
import {writeFile} from 'node:fs/promises';

const root=new URL('../../',import.meta.url),folder=fileURLToPath(root);
const before=inputHash(folder),rows=[];
const browser=await chromium.launch(launchOptions());
try{
  const page=await browser.newPage({viewport:{width:960,height:640}});
  page.setDefaultTimeout(240000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(keys=>{
    localStorage.setItem('quadrex.settings.v1',JSON.stringify({aa:false,shadows:false,pixelRatio:1,autosaveSession:false}));
    window.addEventListener('DOMContentLoaded',()=>{
      const geometry=QXCSG.geometry;
      window.qxCapture=new Map();
      QXCSG.geometry=function(key,build){
        const g=geometry.call(this,key,build);
        if(keys.includes(key))window.qxCapture.set(key,g);
        return g;
      };
    },true);
  },keys);
  await page.goto(new URL('index.html#inlet-D',root).href);
  await page.waitForFunction(()=>window.__qxSessionRestored&&window._qx3d?.getAssembly);
  for(const key of keys){
    const data=await page.evaluate(key=>{
      const g=window.qxCapture.get(key);
      if(!g||g.index||!g.userData.csg)throw Error('Ожидалась неиндексированная сетка '+key);
      let binary='';
      for(const name of ['position','normal','uv']){
        const attr=g.getAttribute(name);
        if(attr.itemSize!==(name==='uv'?2:3)||attr.count!==g.getAttribute('position').count)throw Error(name);
        const bytes=new Uint8Array(attr.array.buffer,attr.array.byteOffset,attr.array.byteLength);
        for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
      }
      return {volume:g.userData.volume,raw:btoa(binary)};
    },key);
    const raw=Buffer.from(data.raw,'base64');
    const row=encode(key,data.volume,raw);
    validate(row);rows.push(row);
    console.log(key,row.vertices,sha(raw));
  }
  if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close();}
if(inputHash(folder)!==before)throw Error('Исходники изменились. Повторите подготовку.');
await writeFile(new URL('assets/prepared-solids.json',root),JSON.stringify({version:1,inputHash:before,rows})+'\n');
