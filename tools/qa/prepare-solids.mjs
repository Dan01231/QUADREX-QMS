/** Пересоздание необязательного ускорителя автономного HTML из исходного проекта.
 * Используются те же генераторы и те же размерные параметры, что и в исходной модели. */
import {chromium} from 'playwright';
import {launchOptions} from './lib/browser.mjs';
import {modes,sha,inputHash,encode,validate} from '../solid-pack.mjs';
import {fileURLToPath} from 'node:url';
import {writeFile} from 'node:fs/promises';

const root=new URL('../../',import.meta.url),folder=fileURLToPath(root);
const before=inputHash(folder),rows=[];
const browser=await chromium.launch(launchOptions());
try{
  const collected=new Map();
  for(const mode of modes){
    const page=await browser.newPage({viewport:{width:960,height:640}});
    page.setDefaultTimeout(240000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      localStorage.setItem('quadrex.settings.v1',JSON.stringify({aa:false,shadows:false,pixelRatio:1,autosaveSession:false}));
      window.addEventListener('DOMContentLoaded',()=>{
        // Подготовке тел не нужна выгрузка сеток в видеопамять.
        const Native=THREE.WebGLRenderer;
        THREE.WebGLRenderer=class extends Native{
          constructor(...args){super(...args);this.render=()=>{};}
        };
        const geometry=QXCSG.geometry;
        window.qxCapture=new Map();
        QXCSG.geometry=function(key,build){
          const g=geometry.call(this,key,build);
          let entry=window.qxCapture.get(key);
          if(!entry){entry={g,modes:new Set()};window.qxCapture.set(key,entry);}
          entry.modes.add(QXInlets.mode);
          return g;
        };
      },true);
    });
    await page.goto(new URL('index.html#inlet-'+mode,root).href);
    await page.waitForFunction(()=>window.__qxSessionRestored&&window._qx3d?.getAssembly);
    const keys=await page.evaluate(mode=>{
      if(QXInlets.mode!==mode||!qxCapture.size)throw Error('Не собрана конфигурация '+mode);
      return [...qxCapture.keys()].sort();
    },mode);
    for(const key of keys){
      if(collected.has(key)){
        collected.get(key).modes+=mode;
        continue;
      }
      const data=await page.evaluate(key=>{
        const {g,modes}=window.qxCapture.get(key);
        if(!g||g.index||!g.userData.csg)throw Error('Ожидалась неиндексированная сетка '+key);
        let binary='';
        for(const name of ['position','normal','uv']){
          const attr=g.getAttribute(name);
          if(attr.itemSize!==(name==='uv'?2:3)||attr.count!==g.getAttribute('position').count)throw Error(name);
          const bytes=new Uint8Array(attr.array.buffer,attr.array.byteOffset,attr.array.byteLength);
          for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
        }
        return {volume:g.userData.volume,raw:btoa(binary),modes:[...modes].sort().join("")};
      },key);
      const raw=Buffer.from(data.raw,'base64');
      const row=encode(key,data.volume,raw);
      row.modes=data.modes;validate(row);collected.set(key,row);
      console.log(key,row.vertices,sha(raw));
    }
    await page.close();
    if(errors.length)throw Error(errors.join('\n'));
  }
  for(const key of [...collected.keys()].sort())rows.push(collected.get(key));
}finally{await browser.close();}
if(inputHash(folder)!==before)throw Error('Исходники изменились. Повторите подготовку.');
await writeFile(new URL('assets/prepared-solids.json',root),JSON.stringify({version:2,inputHash:before,rows})+'\n');
