/* Проверка распознавания реальных профилей и чувствительности к смещению.
   Работает без WebGL на библиотеке THREE из самого комплекта. */
import vm from 'node:vm';
import fs from 'node:fs';
import {checkCabinet} from '../tools/qa/lib/check-cabinet.mjs';
import {checkFittings} from '../tools/qa/lib/check-fittings.mjs';

export function checkFastenerProfiles(check){
  // Видеокарта и системные шрифты для проверки треугольников не нужны.
  // Подложка сохраняет размеры реальной текстуры и её UV-развёртку.
  const noop=()=>{};
  const ink=new Proxy({measureText:s=>({width:String(s).length*12})},{get:(o,k)=>o[k]??noop});
  const document={createElement:()=>({getContext:()=>ink}),getElementById:()=>null};
  const ctx=vm.createContext({console,window:{},document,MM:.1,currentPart:null});
  for(const file of ['assets/vendor/three.min.js','src/core/engine.js','src/core/physics.js',
    'src/model3d/assembly-config.js','src/model3d/vector-glyphs.js','src/model3d/purchased.js',
    'src/model3d/connections.js',
    'src/model3d/internals/power.js','src/model3d/internals/cabinet.js',
    'src/model3d/internals/loom.js','src/model3d/internals/thermal.js',
    'src/model3d/internals/boards.js','src/model3d/internals/cords.js',
    'src/model3d/units/registry.js','src/model3d/units/cabinet.js','tools/qa/lib/joints.js']){
    vm.runInContext(fs.readFileSync(new URL('../'+file,import.meta.url),'utf8'),ctx,{filename:file});
  }
  const T=ctx.THREE,scene=new T.Group(),lib=ctx.window.__qxJointsLib;
  ctx.window._qx3d={getAssembly:()=>scene};
  ctx.QXInlets=ctx.window.QXInlets={mode:'C'};
  const k=ctx.QXConnections.kit(scene,'generator','test');
  ctx.QXConnections.gaugePanel(k,{rpI:32.35,auxY:2,auxZ:1,pTop:0});
  for(const x of [-1.665,1.665])k.pin('hvDSubNut',[x,1.5,-7.18],[x,1.5,-6.5],.213,k.steel,.132,6);
  k.pin('cabinetGroundWasher',[0,2,2],[.052,2,2],.308,k.steel,.138,24);
  k.pin('cabinetEarthLug',[0,2,3],[.052,2,3],.236,k.steel,.161,6);
  k.pin('probeOvenWasher',[0,4,4],[0,4,4.036],.40,k.ceramic,.25,64);
  // Эталонный профиль закрытого ввода C. Радиусы произвольны в пределах
  // теста, торцы и посадка согласованы аналитически. На полной сборке
  // эти же условия проверяются по деталям источника во всех четырёх вводах.
  const z=v=>[8,1,v],bore=ctx.QXConnections.hexBore(.24);
  const plug=k.pin('repellerBlankPlug',z(.12),z(.78),.09,k.ceramic,0,36);
  k.pin('repellerBush',z(.12),z(.45),.20,k.ceramic,.09,36);
  k.pin('repellerSleeve',z(.45),z(.78),.16,k.ceramic,.09,36);
  k.pin('repellerLeadNut',z(0),z(.26),.36,k.steel,.24,6);
  k.pin('repellerNutSeat',z(0),z(.12),bore.radius,k.steel,.13,bore.segments);
  k.pin('repellerBlankHead',z(0),z(.12),.13,k.ceramic,0,bore.segments);
  const test=()=>vm.runInContext('('+checkFittings.toString()+')()',ctx);
  const r=test();
  if(r.issues.length)console.log(r.issues,r.repeller);
  check('Два пояска заглушки отражателя проверены по всей окружности',
    r.repeller?.ok&&r.repeller.directions===360&&r.repeller.sections===3);
  plug.position.x+=.002;
  const loose=test();
  check('Смещение заглушки отражателя на 0,02 мм выявляется по граням',!loose.repeller?.ok&&loose.issues.includes('Посадка контакта отражателя'));
  plug.position.x-=.002;
  check('Полые шестигранники замкнуты, буртик опирается на манжету и гайку',
    !r.issues.length&&r.gauge?.maxDistanceMm<.0001&&r.gauge?.shoulderWidthMm>0);
  const nut=scene.children.find(o=>o.userData.feature==='vacuumSignalNut');
  const boot=scene.children.find(o=>o.userData.feature==='gaugeHarnessBoot');
  nut.position.y+=.002;
  check('Обнаружение поперечного смещения гайки на 0,02 мм',test().gauge.maxDistanceMm>.019);
  nut.position.y-=.002;boot.position.x-=.002;
  const shifted=test();
  check('Обнаружение осевого зазора манжеты в 0,02 мм',shifted.issues.length>0&&shifted.gauge.axialGapMm>.019);
  boot.position.x+=.002;

  const body=new T.Mesh(new T.CylinderGeometry(.35,.35,1.88,40).toNonIndexed());
  const head=new T.Mesh(new T.CylinderGeometry(1.3/Math.sqrt(3),1.3/Math.sqrt(3),.5,6));
  body.position.x=80;head.position.set(80,1.19,0);
  body.userData.feature='crossBolt';
  scene.add(body,head);
  scene.updateMatrixWorld(true);
  const {els}=lib.elements(scene),groups=lib.stacks(els);
  const byName=name=>els.filter(e=>e.feature===name);
  check('Стойка D-Sub распознана по продольной оси и граням',
    byName('hvDSubNut').length===2&&byName('hvDSubNut').every(e=>e.gi.hex&&
      Math.abs(e.axis.z)>.9999&&Math.abs(10*e.h-6.8)<.0001&&Math.abs(10*e.R*Math.sqrt(3)-3.6893)<.0001&&e.rIn>0));
  check('Круглые шайбы не трактуются как головки',
    ['cabinetGroundWasher','probeOvenWasher'].every(f=>groups.some(g=>g.washers.includes(byName(f)[0]))&&
      groups.every(g=>!g.heads.includes(byName(f)[0]))));
  check('Тонкая шестигранная деталь остаётся под ключ',
    groups.some(g=>g.heads.some(e=>e.feature==='cabinetEarthLug')));
  check('Стержень с отдельной соосной головкой',
    groups.some(g=>g.shank?.o===body&&g.heads.length===1&&g.heads[0].o===head));
  head.position.x+=.25;
  scene.updateMatrixWorld(true);
  const displaced=lib.stacks(lib.elements(scene).els);
  check('Смещённый шестигранник не принимается за головку болта',
    !displaced.some(g=>g.shank?.o===body)&&displaced.some(g=>g.heads.some(e=>e.o===body)));

  const board=new T.Group();
  ctx.window._qx3d={getAssembly:()=>board};
  // Загружаем обе панели и опоры из построителя шкафа. Его плоскости
  // и отверстия совпадают с программой. Высота пола задаёт лишь сдвиг.
  const metalMat=(color,options)=>new T.MeshStandardMaterial({color,...options});
  const model=fs.readFileSync(new URL('../src/model3d/assembly.js',import.meta.url),'utf8');
  function makePart(name){
    const begin=model.indexOf('    function '+name+'('),end=model.indexOf('\n    }',begin);
    if(begin<0||end<0)throw new Error('Не найден построитель '+name);
    return vm.runInContext('('+model.slice(begin,end+6)+')',ctx);
  }
  const annulusPlate=makePart('annulusPlate'),hexNutB=makePart('hexNutB');
  const cabBaseY=-7.87,thermalH=8.5,shieldGap=.55,genH=8,electricalX=43,electricalZ=2;
  ctx.QXUnits.run('cabinet',{assemblyGroup:board,cabBaseY,cabFloorY:cabBaseY-1,thermalH,shieldGap,
    genD:22,genH,genW:22,electricalX,electricalZ,metalMat,annulusPlate,hexNutB,boltMat:k.steel,nutMat:k.steel,
    chamberR:3,connR:1.5,connLen:3.9,hR:3,genPos:new T.Vector3(electricalX,cabBaseY+thermalH+shieldGap+genH/2,electricalZ)});
  const inspect=()=>vm.runInContext('('+checkCabinet.toString()+')()',ctx);
  const ok=inspect();
  if(ok.issues.length)console.log(ok.issues);
  check('Через панель проходят шпилька и две стойки ДУ',!ok.issues.length&&ok.passages.length===11&&ok.contacts.length===16);
  const pick=f=>board.children.find(o=>o.userData.feature===f);
  check('Не перекрыты 12 и 13 проёмов, все стойки и приборы имеют опору',
    ok.prints.length===2&&ok.prints[0].open===12&&ok.prints[1].open===13&&
    ok.front?.mounts.length===12&&ok.front.supports.length===8&&ok.front.samples===3456);
  const panel=pick('electricalRearPanel');
  const stud=pick('cabinetEarthStud'),washer=pick('cabinetOutsideWasher'),jack=pick('rfComStandoff');
  stud.position.x-=.05;
  const short=inspect();
  check('Выявлен разрыв шпильки на 0,5 мм',short.contacts.some(p=>p.name.includes('cabinetEarthStud')&&!p.ok&&Math.abs(p.gapMm-.5)<.0001));
  stud.position.x+=.05;washer.position.x-=.015;
  check('Выявлено смещение наружной шайбы на 0,15 мм',inspect().contacts.filter(p=>p.name.includes('cabinetOutsideWasher')&&!p.ok).length===2);
  washer.position.x+=.015;jack.position.z+=.012;
  check('Выявлено смещение стойки ДУ с оси',inspect().issues.some(s=>/Оси .*rfComStandoff/.test(s)));
  jack.position.z-=.012;
  const drilled=panel.geometry,outline=drilled.parameters.shapes.clone();
  outline.holes=[];
  const limits=new T.Box3().setFromObject(panel);
  panel.geometry=new T.ExtrudeGeometry(outline,{depth:limits.max.x-limits.min.x,bevelEnabled:false});
  panel.geometry.rotateY(-Math.PI/2);panel.geometry.translate(limits.max.x,0,0);
  const closed=inspect();
  check('Глухая панель блокирует три прохода',closed.passages.filter(p=>p.name.endsWith('electricalRearPanel')&&!p.clear&&!p.ok).length===3);
  panel.geometry.dispose();panel.geometry=drilled;
  check('Восстановленные детали снова проходят проверку',!inspect().issues.length);
}
