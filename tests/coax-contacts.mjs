/** Контроль классификации посадок. Видимый зазор, двойная поверхность
 * и внедрение в материал должны по-прежнему останавливать аудит. */
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const ctx=vm.createContext({console});
vm.runInContext('globalThis.window=globalThis;',ctx);
vm.runInContext(read('assets/vendor/three.min.js'),ctx);
vm.runInContext(read('tools/qa/lib/zfight.js'),ctx);
const T=ctx.THREE;
const material=new T.MeshBasicMaterial();
function run(label,{increase=0,insert=.2,offset=0,angle=0,n=48,invert=false,reverse=false,copy=false,end=null}={},shouldFit=false){
  const frame=new T.Group();
  const pin=new T.Mesh(new T.CylinderGeometry(.2,.2,1,48),material);
  const profile=[[insert+increase,-.5],[.39,-.5],[.39,.5],[insert+increase,.5]];
  if(end!=null)profile.push([insert+increase,.17],[end,.17],[end,.03],[insert+increase,.03]);
  profile.push(profile[0]);
  const shell=new T.Mesh(copy?pin.geometry:new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),n),material);
  if(invert){
    const arr=shell.geometry.index.array;
    for(let i=0;i<arr.length;i+=3)[arr[i],arr[i+1]]=[arr[i+1],arr[i]];
  }
  if(reverse)shell.rotation.z=Math.PI;
  shell.position.x=offset;shell.rotation.y=angle;
  frame.add(pin,shell);
  ctx._qx3d={getAssembly:()=>frame};
  const result=ctx.__qxZF();
  assert.equal(result.coax.length,1,label+' — исходный сигнал о совпадении');
  const row=result.coax[0];
  assert.equal(!!row.seat,shouldFit,label+' — результат проверки граней');
  if(shouldFit){
    assert.equal(row.seat.samples,96);
    assert.ok(row.seat.opposed&&row.seat.maxGapMm<.00001);
  }
  console.log(label,row.seat?'посадка':'требует проверки');
}
run('Соосные втулка и штырь',{},true);
run('Развёрнутая втулка',{reverse:true},true);
run('Два одинаковых штыря',{copy:true});
run('Грани направлены внутрь',{invert:true});
run('Поворот на полсектора',{angle:Math.PI/48});
run('Смещение на 0,003 мм',{offset:.0003});
run('Зазор 0,004 мм',{increase:.0004});
run('Натяг 0,004 мм',{increase:-.0004});
run('Частичное внедрение в пояске',{end:.17});
run('Разная огранка',{n:40});

for(const f of ['src/model3d/connections.js','src/model3d/internals/thermal.js'])vm.runInContext(read(f),ctx);
vm.runInContext(read("tools/qa/lib/joints.js"),ctx);
for(const mode of ['A','C']){
  ctx.QXInlets={mode};
  const group=new T.Group();
  const ports=ctx.QXConnections.thermalEntry(group,{panelFaceX:32.15,rpI:32.25,glandY:-5.47,glandZ:[.6,2.4,4.2],black:material,rubber:material});
  for(const port of ports)port.fitEnd(Array.from({length:12},(_,i)=>({y:Math.sin(i*Math.PI/6+.3),z:Math.cos(i*Math.PI/6+.3)})));
  ctx._qx3d={getAssembly:()=>group};
  const L=ctx.__qxJointsLib;
  group.updateMatrixWorld(true);
  const stacks=L.stacks(L.elements(group).els);
  assert.equal(stacks.filter(s=>s.shank?.feature==='thermalBlankingPlug').length,0,'Вкладыш не доходит до металла за торцом втулки');
  if(mode==='C'){
    // Вводим те же цилиндры в расточки на 0,02 мм и проверяем,
    // что алгоритм вновь находит проходящие через отверстия стержни.
    const plugs=group.children.filter(m=>m.userData.feature==='thermalBlankingPlug');
    const moved=dx=>{for(const m of plugs)m.position.x+=dx;group.updateMatrixWorld(true);};
    moved(.002);
    const selected=()=>L.stacks(L.elements(group).els).filter(s=>s.shank&&s.pattern);
    assert.equal(selected().filter(s=>s.shank.feature==='thermalBlankingPlug').length,3);
    moved(-.002);
    for(const m of plugs)m.userData.feature='testStud';
    assert.equal(selected().filter(s=>s.shank.feature==='testStud').length,3,'Явные шпильки проверяются независимо от зазора');
    for(const m of plugs)m.userData.feature='thermalBlankingPlug';
    console.log('PG7 — 3 имитации захода и 3 шпильки обнаружены');
  }
  const cases=ctx.__qxZF().coax.filter(s=>s.len>.05);
  assert.equal(cases.length,mode==='A'?3:6);
  for(const pair of cases){
    assert.equal(pair.seat?.samples,96);
    assert.equal(pair.seat?.axialMm,2);
    assert.ok(pair.seat.maxGapMm<.00001);
  }
  console.log('PG7',mode,cases.length,'пар, посадка 2 мм');
}
