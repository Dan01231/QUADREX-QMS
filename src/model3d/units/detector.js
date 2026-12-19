/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «detector» — камера детектора: обечайка, торцевые стыки, электрические вводы ---- 1.39: код
   перенесён без изменений из buildAssembly (src/model3d/assembly.js); вызов — QXUnits.run('detector', K) при
   cfg.visDetector. Первая строка функции берёт из общего набора K только нужные узлу имена (размеры, материалы,
   генераторы деталей buildAssembly). */
/* --- камера детектора (справа): оболочка и внутренние узлы также независимы --- */
QXUnits.register('detector', function(K){
  const {assemblyGroup, bellowsR, boreMatShared, boreSleeve, cfg, chamberEndJoint, chamberLen, chamberR, detPorts,
    dynClampZ, dynEdgeZ, dynTermPos, hexNut, metalMat, perforatedShell, reducerPlate, semBodyZ, semHvPos, semTermPos,
    thickShell, wallFeedthrough, wallThk, zDetCenter} = K;
  // Плоская опора под шестигранный бурт сигнального ввода.
  // Проекция наружной поверхности на касательную плоскость не сдвигает
  // ось BNC, кромку отверстия в плоскости YZ или внутреннюю стенку камеры.
  // Радиус площадки получен из стрелы цилиндра, равной толщине стенки.
  // На двух толщинах плавно возвращаемся к исходной обечайке.
  function seatBNC(geometry,radius,wall,z0){
    const {position:p,normal:n}=geometry.attributes;
    const flat=Math.sqrt(wall*(2*radius-wall)),blend=2*wall;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)-z0;
      if(x<=0||Math.abs(Math.hypot(x,y)-radius)>1e-5)continue;
      const r=Math.hypot(y,z);
      if(r>=flat+blend)continue;
      const t=Math.max(0,(r-flat)/blend),f=t*t*(3-2*t);
      p.setX(i,radius+(x-radius)*f);
      // Нормали цилиндрической расточки сохраняются. Её образующие
      // параллельны X. На наружной поверхности берём градиент профиля.
      if(n.getX(i)>.5){
        const slope=r?6*t*(1-t)*(radius-x)/(blend*r):0;
        const ny=y*(f/x+slope),nz=z*slope,d=Math.hypot(1,ny,nz);
        n.setXYZ(i,1/d,ny/d,nz/d);
      }
    }
  }
  currentPart = "detectorChamber";
  // ИСПРАВЛЕНО (как и у камеры источника): обечайка всегда открытая, торцы закрыты
  // штатными деталями. ДОБАВЛЕНО: в стенке прорезано НАСТОЯЩЕЕ отверстие под
  // сигнальный гермоввод — раньше разъём был просто приставлен к глухой стенке.
  const chGeo=thickShell(perforatedShell(chamberR,chamberLen,zDetCenter,detPorts,128,40),chamberR,wallThk);
  seatBNC(chGeo,chamberR,wallThk,zDetCenter);
  const chMat = cfg.visInternals
    ? new THREE.MeshStandardMaterial({color:0x9ba8b3,transparent:cfg.detectorShellOpacity<1,opacity:cfg.detectorShellOpacity,roughness:.32,metalness:.82,side:THREE.DoubleSide,depthWrite:cfg.detectorShellOpacity>=1})
    : metalMat(0x2e3742, {roughness:0.5, side:THREE.DoubleSide});
  const ch = new THREE.Mesh(chGeo, chMat);
  ch.position.z = 0; // геометрия уже построена в мировых координатах по оси Z
  ch.userData.detectorEnvelope=true;ch.visible=cfg.detectorShellVisible;assemblyGroup.add(ch);
  // Грани каждого отверстия уже входят в замкнутую оболочку thickShell.
  // кольцо-переход сильфон -> камера на стыке (тракт замкнут без щели)
  const detReducer=reducerPlate(zDetCenter-chamberLen/2,bellowsR,chamberR-wallThk,metalMat(0x51606e,{roughness:.5}),-0.003);detReducer.material.transparent=cfg.detectorShellOpacity<1;detReducer.material.opacity=cfg.detectorShellOpacity;detReducer.material.depthWrite=cfg.detectorShellOpacity>=1;detReducer.userData.detectorEnvelope=true;detReducer.visible=cfg.detectorShellVisible;assemblyGroup.add(detReducer);

  const capGeo = new THREE.CylinderGeometry(chamberR*0.98, chamberR*0.98, chamberLen*0.06, 64);
  const cap = new THREE.Mesh(capGeo, metalMat(0x9ba8b3,{roughness:.32,metalness:.82,side:THREE.DoubleSide,transparent:cfg.detectorShellOpacity<1,opacity:cfg.detectorShellOpacity,depthWrite:cfg.detectorShellOpacity>=1}));
  cap.rotation.x = Math.PI/2;
  cap.position.z = zDetCenter + chamberLen/2;
  cap.userData.detectorEnvelope=true;cap.visible=cfg.detectorShellVisible;assemblyGroup.add(cap);
  chamberEndJoint(zDetCenter + chamberLen/2, -1);    /* 1.36: хомутовый стык крышки вместо тора */

  // Односторонний коаксиальный ввод. Снаружи два байонетных упора,
  // внутри камеры штырь подключается к проводнику коллектора.
  // Узел металл — керамика — металл соответствует принципу Ceramaseal.
  // Размеры поясков взяты из проектных зазоров, не из заводского чертежа.
  currentPart = "detectorConnector";
  const connWallR = chamberR;
  // Коаксиальное гнездо в расточке стенки. В центре пружинный стакан,
  // за ним сплошной штырь. Изолятор и стальной корпус с двумя упорами полые.
  const dock=QXConnections.kit(assemblyGroup,'detectorConnector','detector');
  const bncR=chamberR*.085,bncBarrelLen=chamberR*.55,bncNutThk=chamberR*.13;
  const bncAxis=new THREE.Vector3(1,0,0),pt=x=>[x,0,zDetCenter];
  const inner=connWallR-wallThk,flangeX=connWallR,barrelX=connWallR+bncNutThk;
  const tip=barrelX+bncBarrelLen+chamberR*.080,shoulder=tip-bncR*1.22;
  const shell=metalMat(0x9aa5b1,{roughness:.35}),bore=bncR*.73;
  dock.pin('bncNeck',pt(inner),pt(flangeX),chamberR*.104,shell,bore,48);
  const nut=K.hexNutB(new THREE.Vector3(flangeX+bncNutThk/2,0,zDetCenter),bncAxis,
    chamberR*.30,bncNutThk,metalMat(0x2e3742,{roughness:.4}),bore);
  dock.place(nut,'bncNut');
  // Каждое основание байонета опирается на две грани цилиндра.
  // Полуширина основания не должна выйти за соседнюю вершину.
  const lugR=bncR*.187,facets=4*Math.floor((Math.PI/2)/Math.asin(lugR/bncR));
  dock.pin('bncBarrel',pt(barrelX),pt(tip),bncR,shell,bore,facets);
  // Керамика разделяет токосъёмный штырь и экран. В пределах шейки
  // два независимых пояска заполняют проектные радиальные зазоры.
  // У всех сопряжённых колец один угловой шаг и совпадающие грани.
  const pr=chamberR*.024,insIn=pr+.003,insOut=bore-.004;
  dock.pin('bncDielectric',pt(inner),pt(shoulder),insOut,dock.ceramic,insIn,48);
  const contactX=inner-chamberR*.17;
  dock.pin('bncSignalPin',pt(contactX),pt(shoulder),pr,dock.gold,0,48);
  dock.pin('bncSocket',pt(shoulder),pt(tip-.063),pr,dock.gold,pr*.61,48);
  dock.pin('bncInnerBraze',pt(inner),pt(flangeX),insIn,dock.tin,pr,48);
  dock.pin('bncOuterBraze',pt(inner),pt(flangeX),bore,dock.tin,insOut,48);
  for(const sign of [-1,1]){
    const x=tip-bncR*.80;
    const lug=dock.pin('bncBayonet',[x,sign*bncR,zDetCenter],[x,sign*bncR*1.26,zDetCenter],lugR,shell,0,24);
    const v=lug.geometry.attributes.position,slope=Math.tan(Math.PI/facets);
    for(let i=0;i<v.count;i++){
      const y=v.getY(i);
      if(y<0)v.setY(i,y-Math.abs(v.getZ(i))*slope);
    }
    lug.geometry.computeVertexNormals();
  }

  /* ДОБАВЛЕНО: два высоковольтных ввода камеры детектора — питание конверсионного динода
     (единицы кВ) и питание умножителя. Раньше ни один узел ВЭУ не имел вывода наружу:
     детали стояли внутри вакуумного объёма электрически «ниоткуда не запитанные», и в
     стенке под них не было отверстий. Врезка выполнена ОБЩИМ генератором wallFeedthrough —
     тем же, что собирает токовводы камеры источника, поэтому обе камеры детализированы
     одинаково (приварной кольцевой воротник с настоящим отверстием, сварной валик,
     мини-фланец CF с болтовым кольцом, керамика с юбками, колпачок ВВ-кабеля).
     ИСПРАВЛЕНО: оба ввода и их внутренние штыри с проводами наследовали метку
     предыдущей детали и в подсказке при наведении подписывались «Сигнальный вывод
     (BNC)» — то есть на камере детектора значились три одинаковых сигнальных разъёма.
     Высоковольтные вводы получили собственную метку, общую с вводом репеллера. */
  currentPart = "hvFeed";
  const hvFeedDyn = wallFeedthrough(Math.PI,      dynEdgeZ, chamberR*0.086);   // ВВ-ввод динода
  const hvFeedSem = wallFeedthrough(Math.PI*0.75, semBodyZ, chamberR*0.072);   // ВВ-ввод умножителя
  if(cfg.visInternals){
    /* Внутренние части вводов: контактный штырь (заходит внутрь лишь на длину контакта)
       и гибкий монтажный провод до СВОЕЙ клеммы.
       ИСПРАВЛЕНО (главная претензия по камере детектора): все три провода выходили из
       БОКОВОЙ поверхности контактного штыря и входили в обжимную гильзу клеммы тоже
       сбоку. Причина чисто геометрическая: провод стартовал внутри штыря, но следующая
       точка маршрута стояла под 45…50° к оси штыря, и труба провода пробивала боковую
       стенку штыря, не дойдя до его торца (для BNC — за 0.088 юнита до торца).
       Лечится не подгонкой на глаз, а свойством CatmullRomCurve3: касательная в точке
       считается по двум соседям (в крайней точке three.js достраивает виртуальную
       2·P_n − P_{n−1}), поэтому если ТРИ подряд точки лежат на одной прямой, то и
       участок кривой между ними — строго эта прямая. Поэтому каждый провод получил по
       три коллинеарные точки на каждом конце: leadIn — на оси врезки, leadOut — на оси
       клеммы. Строго прямой у штыря участок 0.08·R, у клеммы 0.073·R, а торец гильзы
       стоит на 0.025·R от конца провода — провод входит в неё ровно по оси. Изгиб
       остался только в середине пролёта, где он и должен быть. */
    const wireMat = metalMat(0x1b2027, {roughness:0.6});
    const pinMat = metalMat(0xd8c07a, {roughness:0.3, metalness:0.8});
    const detectorKit=QXConnections.kit(assemblyGroup,'detectorWire','detector');
    const addWire=(feature,a,b,pts,rad)=>{
      const path=new THREE.CatmullRomCurve3(pts).getPoints(54);
      detectorKit.wire(feature,a,b,path,rad,wireMat,0,{smooth:true,strip:0});
    };
    const leadIn=(dir,pz,rTip)=>[
      new THREE.Vector3(dir.x*rTip,dir.y*rTip,pz),
      new THREE.Vector3(dir.x*(rTip-chamberR*.05),dir.y*(rTip-chamberR*.05),pz),
      new THREE.Vector3(dir.x*(rTip-chamberR*.14),dir.y*(rTip-chamberR*.14),pz)
    ];
    const leadOut=(pos,d)=>[pos.clone().addScaledVector(d,chamberR*.175),
      pos.clone().addScaledVector(d,chamberR*.079),pos.clone()];
    addWire('detectorSignal','Контакт BNC','Коллектор ВЭУ',[
      ...leadIn(bncAxis,zDetCenter,contactX),
      new THREE.Vector3(chamberR*0.52, chamberR*0.34, zDetCenter - chamberLen*0.17),
      ...leadOut(semTermPos, bncAxis)
    ], chamberR*0.02);
    // 2) штыри ВВ-вводов и провода к диноду и к корпусу умножителя.
    // Штырь привязан к ВОЗВРАЩЁННЫМ параметрам врезки (ось и внутренняя поверхность
    // стенки), поэтому он всегда выходит ровно из торца своего изолятора.
    currentPart = "hvFeed";
    const hvPin = (feed, pz)=>{
      const dir = feed.dir;
      const pLen = chamberR*0.14, rMid = feed.innerR - pLen/2;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(chamberR*0.022, chamberR*0.022, pLen, 8), pinMat);
      p.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), dir);
      p.position.set(dir.x*rMid, dir.y*rMid, pz);
      p.userData.feature=dir.y>.1?'multiplierFeedPin':'dynodeFeedPin';
      assemblyGroup.add(p);
      // возвращает ТРИ коллинеарные точки на оси штыря — начало маршрута провода
      return leadIn(dir, pz, feed.innerR - pLen);
    };
    const dynTermAxis = new THREE.Vector3(-1, 0, 0);
    // промежуточная точка стоит ровно посередине между вводом (z = dynEdgeZ) и клеммой
    // (z = dynClampZ): клемма привязана к колонне подвески, и когда колонна ушла назад
    // по z на 0.19, жёстко заданная точка дала бы провода S-образный перегиб
    addWire('detectorDynode','Ввод динода','Клемма динода',[
      ...hvPin(hvFeedDyn, dynEdgeZ),
      new THREE.Vector3(-chamberR*0.50, -chamberR*0.20, (dynEdgeZ + dynClampZ)/2),
      ...leadOut(dynTermPos, dynTermAxis)
    ], chamberR*0.018);
    // ввод умножителя и его клемма лежат почти на одной прямой (ось клеммы проходит
    // в 0.013·R от торца штыря ввода), поэтому промежуточная точка не нужна — провод
    // ложится плавной S-образной дугой в плоскости z = semBodyZ
    addWire('detectorMultiplier','Ввод ВЭУ','Клемма ВЭУ',[
      ...hvPin(hvFeedSem, semBodyZ),
      ...leadOut(semHvPos, dynTermAxis)
    ], chamberR*0.018);
  }
});

// Продольное сечение по действительной сетке разъёма. Плоскость Z = Zдет
// проходит через ось разъёма и оба упора байонета. Каждый разрез полой
// втулки даёт два независимых выпуклых контура, каждый штырь — один.
QXConnections.openCoaxSection=function(meshes){
  const T=THREE,changed=[],eps=1e-6;
  const texture=document.createElement('canvas');texture.width=128;texture.height=4;
  const ctx=texture.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,128,4);
  ctx.fillStyle='#637589';ctx.fillRect(0,0,9,4);
  const hatch=new T.CanvasTexture(texture);hatch.wrapS=T.RepeatWrapping;hatch.colorSpace=T.SRGBColorSpace;
  function cut(mesh){
    const feature=mesh.userData.feature,src=mesh.geometry,attr=src.attributes;
    const gold=/^bnc(SignalPin|Socket)$/.test(feature),insulator=feature==='bncDielectric';
    const solid=feature==='bncSignalPin'||feature==='bncBayonet',joint=feature.endsWith('Braze');
    const pitch=gold||joint?0:insulator?-.11:feature==='bncNut'?-.085:.085;
    const tone=gold?0xf5b547:joint?0xbe603a:insulator?0xfff1ce:feature==='bncNut'?0x677d91:0xa1b3c3;
    const plane=new T.Vector3(0,0,1).applyQuaternion(mesh.quaternion.clone().invert());
    const position=[],normal=[],colors=[],uv=[],edges=new Map();
    const vertex=i=>{
      const index=src.index?src.index.getX(i):i;
      const p=new T.Vector3().fromBufferAttribute(attr.position,index);
      const n=new T.Vector3().fromBufferAttribute(attr.normal,index);
      const z=p.dot(plane);
      if(Math.abs(z)<eps){p.addScaledVector(plane,-z);return {p,n,z:0};}
      return {p,n,z};
    };
    const emit=({p,n},cap)=>{
      position.push(p.x,p.y,p.z);
      if(cap){
        normal.push(plane.x,plane.y,plane.z);colors.push(1,1,1);
        const t=p.clone().applyQuaternion(mesh.quaternion);
        uv.push(pitch?(t.x+t.y*Math.sign(pitch))/Math.abs(pitch):.5,.5);
      }else{
        normal.push(n.x,n.y,n.z);colors.push(.78,.8,.82);uv.push(.5,.5);
      }
    };
    const count=src.index?.count||attr.position.count;
    for(let i=0;i<count;i+=3){
      const tri=[vertex(i),vertex(i+1),vertex(i+2)],poly=[];
      for(let j=0;j<3;j++){
        const a=tri[j],b=tri[(j+1)%3];
        if(a.z<=0)poly.push(a);
        if(a.z*b.z<0){
          const t=a.z/(a.z-b.z);
          poly.push({p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t).normalize(),z:0});
        }
      }
      if(poly.length<3)continue;
      for(let j=1;j+1<poly.length;j++){
        emit(poly[0]);emit(poly[j]);emit(poly[j+1]);
      }
      for(let j=0;j<poly.length;j++){
        const a=poly[j],b=poly[(j+1)%poly.length];
        if(a.z||b.z||a.p.distanceToSquared(b.p)<eps*eps)continue;
        const side=solid?0:Math.sign(a.p.clone().applyQuaternion(mesh.quaternion).y);
        if(!edges.has(side))edges.set(side,[]);
        edges.get(side).push([b,a]);
      }
    }
    for(const row of edges.values()){
      const center=new T.Vector3();
      for(const [a,b] of row)center.add(a.p).add(b.p);
      center.multiplyScalar(.5/row.length);
      for(const [a,b] of row){
        emit({p:center},true);emit(a,true);emit(b,true);
      }
    }
    const g=new T.BufferGeometry();
    for(const [name,data,stride] of [['position',position,3],['normal',normal,3],['color',colors,3],['uv',uv,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,stride));
    g.userData.coaxSection=edges.size;
    const material=new T.MeshStandardMaterial({color:tone,metalness:insulator?.05:gold?.52:.34,
      roughness:insulator?.56:.48,map:pitch?hatch:null,envMapIntensity:.48,vertexColors:true,side:T.DoubleSide});
    changed.push({mesh,geometry:mesh.geometry,material:mesh.material});
    mesh.geometry=g;mesh.material=material;
  }
  function restore(){
    for(const {mesh,geometry,material} of changed){
      mesh.geometry.dispose();mesh.material.dispose();mesh.geometry=geometry;mesh.material=material;
    }
    hatch.dispose();changed.length=0;
  }
  try{for(const mesh of meshes)cut(mesh);}
  catch(e){restore();throw e;}
  return restore;
};

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/detector.js");
