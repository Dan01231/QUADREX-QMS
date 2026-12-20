/** Неизменяемые по конфигурациям A–D тела. Подготовка выполняется отдельно
 * из исходного генератора, в результате должны совпасть все 32 бита каждого числа. */
import {readFileSync,readdirSync,statSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
export const modes=['A','B','C','D'];
export const sha=buf=>createHash('sha256').update(buf).digest('hex');
export function inputHash(root){
  const hash=createHash('sha256');
  function add(name){
    const p=join(root,name);
    if(statSync(p).isDirectory()){
      for(const part of readdirSync(p).sort())add(name+'/'+part);
    }else if(name.endsWith('.js')){
      hash.update(name+'\0');
      hash.update(readFileSync(p,'utf8').replace(/\r\n/g,'\n'));
    }
  }
  add('src/model3d');add('assets/vendor/three.min.js');add('tools/solid-pack.mjs');
  return hash.digest('hex');
}
function requireValid(ok,key){
  if(!ok)throw Error('Некорректные данные предварительной сборки '+key);
}
export function encode(key,volume,raw){
  const vertices=raw.length/32;
  requireValid(Number.isInteger(vertices)&&vertices%3===0&&vertices>0&&vertices<=500000,key);
  // Сохраняем исходные двоичные значения, включая знак нуля.
  const words=new Uint32Array(raw.buffer,raw.byteOffset,vertices*8);
  const seen=new Map(),verts=[],indices=new Uint16Array(vertices);
  let previous=0;
  for(let i=0;i<vertices;i++){
    const a=i*3,b=a+vertices*3,c=i*2+vertices*6;
    const tuple=[words[a],words[a+1],words[a+2],words[b],words[b+1],words[b+2],words[c],words[c+1]];
    const hash=tuple.join(',');
    let id=seen.get(hash);
    if(id===undefined){id=verts.length;seen.set(hash,id);verts.push(tuple);}
    indices[i]=id-previous;previous=id;
  }
  const unique=verts.length;
  requireValid(unique<=65535,key);
  const dict=new Uint32Array(unique*8);
  for(let j=0;j<8;j++)for(let i=0;i<unique;i++)dict[j*unique+i]=verts[i][j];
  const packed=Buffer.concat([Buffer.from(dict.buffer),Buffer.from(indices.buffer)]);
  const blob=gzipSync(packed,{level:9}).toString('base64');
  return {key,vertices,unique,volume,sha256:sha(raw),blob};
}
export function validate(row){
  const {key,blob,vertices:n,unique:u,volume,sha256}=row;
  requireValid(typeof key==='string'&&key.length>0&&key.length<=256&&n>0&&n<=500000&&Number.isInteger(n)&&n%3===0&&u>0&&u<=65535&&
    Number.isInteger(u)&&Number.isFinite(volume)&&volume>0&&typeof blob==='string'&&/^[a-z0-9+/]+=*$/i.test(blob),key);
  const decoded=gunzipSync(Buffer.from(blob,'base64'),{maxOutputLength:32*u+2*n});
  requireValid(decoded.length===32*u+2*n,key);
  const raw=Buffer.alloc(n*32);
  let id=0;
  for(let i=0;i<n;i++){
    id=(id+decoded.readUInt16LE(u*32+i*2))&65535;
    requireValid(id<u,key);
    for(let j=0;j<8;j++){
      const dst=j<3?3*i+j:j<6?3*n+3*i+j-3:6*n+2*i+j-6;
      raw.writeUInt32LE(decoded.readUInt32LE((j*u+id)*4),dst*4);
    }
  }
  requireValid(sha(raw)===sha256,key);
}
export function embedSolidPack(root,html){
  const file=join(root,'assets/prepared-solids.json');
  if(!existsSync(file))return html;
  const data=JSON.parse(readFileSync(file,'utf8'));
  if(data.version!==2||data.inputHash!==inputHash(root)){
    console.warn('Генератор изменён. Используем обычную расчётную геометрию. Обновить ускорение можно через node tools/qa/prepare-solids.mjs');
    return html;
  }
  const keys=data.rows.map(r=>r.key);
  requireValid(keys.length>0&&new Set(keys).size===keys.length,'ключи');
  requireValid(modes.every(m=>data.rows.some(r=>r.modes.includes(m))),'конфигурации A–D');
  data.rows.forEach(validate);
  const text=JSON.stringify(data.rows).replaceAll('<','\\u003c');
  console.log('Готовые тела для первого запуска:',data.rows.length,'из генераторов проекта.');
  const i=html.lastIndexOf('</body>');
  if(i===-1)throw Error('Нет конца body');
  return html.slice(0,i)+'<template id="qx-prepared-solids">'+text+'</template>\n'+html.slice(i);
}
