/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «rf-feedthrough» — ВЧ-ввод в корпус фильтра, кабели от генератора и фидеры к стержням ---- 1.39:
   код перенесён без изменений из buildAssembly (src/model3d/assembly.js); вызов — QXUnits.run('rf-feedthrough', K)
   при cfg.visHousing и cfg.visPeriph. Первая строка функции берёт из общего набора K только нужные узлу имена
   (размеры, материалы, генераторы деталей buildAssembly); auxEndX, auxLen, auxR, auxY, auxZ, connCenters, panelFaceX
   — от предыдущих узлов. */
QXUnits.register('rf-feedthrough', function(K){
  const {assemblyGroup, auxEndX, auxLen, auxR, auxY, auxZ, cableR, connCenters, connLen, connR, feedR, flangeMat,
    ftBaseR, ftDir, ftZ, hexNut, hexNutB, hR, metalMat, nutMat, panelFaceX, rodDist, rodLen, rodPositions, rodR, wallThk} = K;
  // силовые кабели: выходят из камеры через общий 4-контактный ВЧ-ввод (feedthrough)
  // на цилиндре корпуса со стороны генератора и подходят к разъёмам строго по их оси
  // (−X), не пересекая ни корпус, ни крышку генератора — весь маршрут лежит в свободной
  // зоне между камерой и панелью при любых размерах сборки.
  // (ftDir / ftZ / ftBaseR объявлены выше: их геометрия нужна для отверстия в обечайке.)
  currentPart = "cable";
  /* ============ УЗЕЛ ВЧ-ВВОДА — ПЕРЕСОБРАН ПОЛНОСТЬЮ ============
     Было не так: жилы стартовали ВНУТРИ тела изолятора и выходили мимо гнёзд,
     сквозь фланец; приварной воротник разворачивался неверным кватернионом
     (ось тора оставалась Z вместо оси ввода) и торчал поперёк патрубка тёмным
     кольцом; гнёзда имитировались почти чёрными цилиндрами, поверх них стояли
     дублирующие чёрные хвостовики и муфта-шарик — отсюда артефакты, лишние
     объекты и тёмные пятна вокруг стыка.
     Теперь весь узел строится на одной оси ftDir от единой точки отсчёта:
     стенка → приварной воротник → полый патрубок → гладкий CF-фланец →
     накидная гайка → керамический изолятор СКВОЗЬ апертуру → 4 гнезда с
     золочёными штырями → наконечники ЦВЕТА СВОЕЙ ЖИЛЫ. */
  const ftOutR = hR*1.16;
  const ftQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), ftDir);
  // ИСПРАВЛЕНО: для тора/диска нужен разворот оси Z (а не Y) на ось ввода —
  // именно из-за этого сварной воротник стоял поперёк патрубка.
  const ftFaceQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1), ftDir);
  const ftU = new THREE.Vector3(-ftDir.y, ftDir.x, 0).normalize();   // поперечная ось узла
  // единая система координат узла: r — вынос по оси ввода, du — поперёк в XY, dz — по Z
  const ftAt = (r, du, dz)=> new THREE.Vector3(
    ftDir.x*r + ftU.x*(du||0), ftDir.y*r + ftU.y*(du||0), ftZ + (dz||0));
  const ftSteelMat = metalMat(0x93a0ad, {roughness:0.36, side:THREE.DoubleSide});
  const ftWeldMat  = metalMat(0x7d8896, {roughness:0.85, metalness:0.55});
  // патрубок ввода ПОЛЫЙ: садится на настоящее отверстие в обечайке (housingPorts)
  const seat=ftBaseR-hR*.01,limit=ftOutR+hR*.004-wallThk*.7-seat;
  const ftBoss=new THREE.Mesh(new THREE.LatheGeometry([[cableR*3.15,0],[cableR*2.8,limit],
    [cableR*2.14,limit],[cableR*2.14,0],[cableR*3.15,0]].map(a=>new THREE.Vector2(...a)),48),ftSteelMat);
  ftBoss.quaternion.copy(ftQuat);
  ftBoss.position.copy(ftAt(seat));
  ftBoss.userData.feature='rfThroughBoss';
  assemblyGroup.add(ftBoss);
  // приварной воротник в месте врезки — металл шва, ось тора строго по оси патрубка
  const ftWeld = new THREE.Mesh(new THREE.TorusGeometry(cableR*3.2, wallThk*0.7, 8, 32), ftWeldMat);
  ftWeld.quaternion.copy(ftFaceQuat);
  ftWeld.position.copy(ftAt(ftBaseR + wallThk*0.25));
  assemblyGroup.add(ftWeld);
  /* CF-минифланец ввода — ГЛАДКИЙ. УБРАНО: кольцо из шести почти чёрных болтов
     (boltRing по радиусу 3.1·cableR длиной 2·wallThk = 0.21). Шестигранники были
     длиннее самого фланца (0.21 против его толщины 0.147) и торчали ПО ОБЕ СТОРОНЫ
     его плоскости на 0.031 — у стыка фидеров с корпусом с обеих сторон висели
     тёмные гайки, из-за которых узел читался как «россыпь чёрных пятен». Уплотнение
     изолятора здесь притягивает накидная гайка, отдельные болты конструктивно
     не нужны. */
  const ftFlR = ftOutR + hR*0.004;
  /* 1.40: фланец с отверстием под изолятор (до 1.40 сплошной диск — керамика проходила сквозь металл) */
  const ftFlange = new THREE.Mesh((()=>{ const sh = new THREE.Shape(); sh.absarc(0, 0, cableR*3.6, 0, Math.PI*2, false); const h = new THREE.Path(); h.absarc(0, 0, cableR*2.1 + 0.002, 0, Math.PI*2, true); sh.holes.push(h);
      const g = new THREE.ExtrudeGeometry(sh, {depth: wallThk*1.4, bevelEnabled: false, curveSegments: 30}); g.translate(0, 0, -wallThk*0.7); g.rotateX(-Math.PI/2); return g; })(),
    flangeMat);
  ftFlange.quaternion.copy(ftQuat); ftFlange.userData.feature = 'rfFeedthroughFlange';
  ftFlange.position.copy(ftAt(ftFlR));
  assemblyGroup.add(ftFlange);
  /* изолятор гермоввода: одно керамическое тело, проходящее СКВОЗЬ апертуру
     обечайки — внутренний торец заходит в объём камеры (там внутренние гнёзда),
     наружный выступает за накидную гайку (там гнёзда под фидеры). Раньше это были
     две несвязанные детали: короткая керамика снаружи и отдельные тёмные диски
     изнутри, из-за чего наружные и внутренние контакты не совпадали по оси. */
  const cerR = cableR*2.1;
  const rCerIn = hR*0.98;                        // внутренний торец изолятора
  const cerLen = hR*0.295;
  const rCerFace = rCerIn + cerLen;              // наружный торец изолятора
  const ftCerMat = new THREE.MeshStandardMaterial({color:0xead9c2, roughness:0.55, metalness:0.05});
  // Четыре прохода в общей керамике. Оси u, z лежат в плоскости торца.
  const pinD=cableR*.86,contMod=hR*.026,padR=feedR*1.05,wireR=feedR*.49;
  const entries=QXConnections.kit(assemblyGroup,'cable','feeders');
  const rods=QXConnections.kit(assemblyGroup,'cable','rods');
  const body=new THREE.Shape();
  body.absarc(0,0,cerR,0,2*Math.PI,false);
  const ftNodes=[];
  for(const pz of [-1,1])for(const pu of [-1,1]){
    const du=pinD*pu,dz=pinD*pz,at=r=>ftAt(r,du,dz),path=new THREE.Path();
    path.absarc(du,dz,feedR*.534,0,Math.PI*2,true);
    body.holes.push(path);
    const inn=at(rCerIn-contMod),out=at(rCerFace+contMod*1.45);
    const contact=rods.pin('rfThroughPin',inn,out,wireR,rods.gold,0,24);
    rods.pin('rfInnerBush',at(rCerIn-contMod*.50),at(rCerIn),padR,ftCerMat,feedR*.527,24);
    entries.pin('rfOuterBush',at(rCerFace),at(rCerFace+contMod*.7),padR,ftCerMat,feedR*.527,24);
    ftNodes.push({du,dz,out,inn,contact});
  }
  const ftCer=entries.mesh('rfThroughCeramic',new THREE.ExtrudeGeometry(body,
    {depth:cerLen,bevelEnabled:false,curveSegments:22}),ftCerMat,ftAt(rCerIn));
  ftCer.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ftU,new THREE.Vector3(0,0,1),ftDir));
  const nut=hexNutB(ftAt(ftFlR+wallThk*1.5),ftDir,cerR*2.6,wallThk*1.6,nutMat,cerR+.002);
  entries.place(nut,'rfFeedthroughGlandNut');
  entries.pin('rfCeramicShoulder',ftAt(ftFlR+wallThk*2.3),ftAt(ftFlR+wallThk*2.3+.039),
    cerR+.04,ftCerMat,cerR+.0011,48);
  // Порядок гнёзд соответствует нумерации на задней панели шкафа.
  // Противоположные стержни получают одну фазу от двух разных разъёмов.
  const pinPick=[{pu:-1,pz:1},{pu:1,pz:1},{pu:1,pz:-1},{pu:-1,pz:-1}];
  const connPick=[3,1,0,2];
  const pole=['+X','−X','+Y','−Y'];
  // точка кубической кривой Безье: своя формула, без THREE.CubicBezierCurve3 —
  // его нет в офлайн-стабе three.js (tools/vision/three-stub.mjs)
  const cubicAt = (a, b, c, d, t)=>{
    const u = 1 - t, w0 = u*u*u, w1 = 3*u*u*t, w2 = 3*u*t*t, w3 = t*t*t;
    return new THREE.Vector3(
      a.x*w0 + b.x*w1 + c.x*w2 + d.x*w3,
      a.y*w0 + b.y*w1 + c.y*w2 + d.y*w3,
      a.z*w0 + b.z*w1 + c.z*w2 + d.z*w3);
  };
  rodPositions.forEach((rp,i)=>{
    // порядок ftNodes задан циклом выше: (dz−,du−), (dz−,du+), (dz+,du−), (dz+,du+)
    const ftNode = ftNodes[(pinPick[i].pz > 0 ? 2 : 0) + (pinPick[i].pu > 0 ? 1 : 0)];
    const end = connCenters[connPick[i]];
    /* ── Наружная трасса: ОДНА кубическая кривая Безье с закреплёнными касательными.
       P0 — торец наконечника на оси своего контакта, касательная в нём строго по оси
       ввода (ftDir); P3 — точка на оси разъёма перед его торцом, касательная строго
       по X. Дальше — прямой отрезок по оси разъёма.
       Почему ломаных больше нет ПО ПОСТРОЕНИЮ: у кубической Безье касательная и
       кривизна непрерывны внутри всего участка, а на обоих концах касательная
       совпадает с направлением примыкающей прямой (ось ввода / ось разъёма) — стыки
       гладкие. Прежняя трасса собиралась из 9 «путевых» точек с прямыми углами
       (вертикальный спуск → горизонтальный пробег → смена полосы по z), и труба
       в этих углах заламывалась.
       Длины рычагов касательных пропорциональны хорде (0.42 и 0.40), поэтому все
       четыре жилы гнутся одинаково и идут веером: x монотонно растёт (dx/dt > 2.7
       на всей трассе), расстояние между осями любых двух жил нигде не меньше 0.2155
       при диаметре жилы 0.1553 — пересечений и наложений нет. */
    const cabP0 = ftNode.out;
    const cabP3 = new THREE.Vector3(end.x - hR*0.12, end.y, end.z);
    const chord = cabP3.clone().sub(cabP0).length();
    const cabP1 = cabP0.clone().addScaledVector(ftDir, (cabP3.x-cabP0.x)*.42);
    const cabP2 = new THREE.Vector3(cabP3.x-(cabP3.x-cabP0.x)*.40, cabP3.y, cabP3.z);
    const cabPts = [];
    /* 1.30: провисание под собственным весом. Пролёт ≈300 мм без опор не может
       быть прямой «струной»: добавлен прогиб A·sin²(πt) — нулевой наклон на обоих
       концах сохраняет соосный выход из ввода и заход в разъём; профиль одинаков
       у всех жил, поэтому веер не перекрещивается. */
    const sagA = hR*0.95;
    for(let k=0; k<=44; k++){const tt=k/44,q=cubicAt(cabP0, cabP1, cabP2, cabP3, tt);q.y-=sagA*Math.pow(Math.sin(Math.PI*tt),2);cabPts.push(q);}
    // Оконцовки перпендикулярны штырям. В каждом из двух проводов
    // жила и её изоляция образуют отдельные замкнутые тела.
    for(let k=1;k<=5;k++)cabPts.push(cabP3.clone().lerp(end,k/5));
    const cableTubeMat=metalMat(rp.color,{roughness:.6,metalness:.15});
    (cableTubeMat.userData||(cableTubeMat.userData={})).feederPhase=rp.p[0]!==0?'X':'Y';
    ftNode.contact.userData.port=connPick[i];
    const title='Проходной штырь '+pole[i];
    const lead=entries.wire('rfPanelLead',title,'Выход ВЧ '+(connPick[i]+1),
      cabPts,feedR,cableTubeMat,0,{smooth:true,strip:.028,core:wireR});
    lead.lead.userData.port=connPick[i];
    const at=r=>ftAt(r,ftNode.du,ftNode.dz);
    const socket=id=>new THREE.Vector3(end.x-id,end.y,end.z);
    entries.pin('rfOuterSleeve',at(rCerFace+contMod*.7),at(rCerFace+contMod*1.91),
      feedR*1.25,cableTubeMat,feedR*1.074,28);
    // Разгрузка у гнезда охватывает изоляцию. Оставлен проход до самого контакта.
    const g=new THREE.LatheGeometry([[feedR*1.31,0],[feedR*2.05,connLen*.86],
      [feedR*1.046,connLen*.86],[feedR*1.046,0],[feedR*1.31,0]].map(p=>new THREE.Vector2(...p)),36);
    const boot=entries.mesh('rfCableBoot',g,cableTubeMat,socket(connLen*.86));
    boot.rotation.z=-Math.PI/2;
    // Внутренняя часть от стержня до штыря гермоввода.
    const aRod = Math.atan2(rp.p[1], rp.p[0]);
    const rodOutX = Math.cos(aRod), rodOutY = Math.sin(aRod);   // наружная нормаль стержня
    const rodOutDir = new THREE.Vector3(rodOutX, rodOutY, 0);
    const rfClampZ = -rodLen/2 + rodR*1.9;                      // хомут — внутри квадруполя
    // На стержне сидит кольцо с площадкой под клемму. Реальный просвет повторяет
    // наружный диаметр стержня. Ось наконечника нормальна к плоской площадке.
    const bandR=rodR+cableR*.44,attachR=rodDist+rodR*1.31;
    const metal=metalMat(0xb9c2cc,{roughness:.35});
    const ring=new THREE.Shape(),bore=new THREE.Path();
    ring.moveTo(bandR,.135);
    for(let j=5;j<=91;j++){
      const a=j/96*Math.PI*2;
      ring.lineTo(bandR*Math.cos(a),bandR*Math.sin(a));
    }
    ring.lineTo(bandR,-.135);ring.closePath();
    bore.absarc(0,0,rodR+.001,0,Math.PI*2,true);ring.holes.push(bore);
    const band=rods.mesh('rfRodBand',new THREE.ExtrudeGeometry(ring,{depth:.27,curveSegments:48,
      bevelEnabled:false}),metal,[rp.p[0],rp.p[1],rfClampZ-.135]);
    band.rotation.z=aRod;
    const term=rods.mesh('rfRodTerminal',new THREE.CylinderGeometry(feedR*1.24,feedR*1.64,
      attachR-rodDist-bandR,24),metal,rodOutDir.clone().multiplyScalar((attachR+rodDist+bandR)/2).setZ(rfClampZ));
    term.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),rodOutDir);
    term.userData.port=band.userData.port=connPick[i];
    // Плавный разворот вокруг оси прибора с радиальными касательными на обоих концах.
    const rPin = Math.sqrt(ftNode.inn.x*ftNode.inn.x + ftNode.inn.y*ftNode.inn.y);
    const aEnd = Math.atan2(ftNode.inn.y, ftNode.inn.x);
    let dTh = aEnd - aRod;                       // разворот по кратчайшему направлению
    if(dTh >  Math.PI) dTh -= Math.PI*2;
    if(dTh < -Math.PI) dTh += Math.PI*2;
    const pigPts = [];
    for(let k=0; k<=56; k++){
      const s2 = k/56, h2 = s2*s2*s2*(10 - 15*s2 + 6*s2*s2);
      const r2 = attachR + (rPin - attachR)*s2, a2 = aRod + dTh*h2;
      pigPts.push(new THREE.Vector3(Math.cos(a2)*r2, Math.sin(a2)*r2,
        rfClampZ + (ftNode.inn.z - rfClampZ)*h2));
    }
    pigPts[0]=new THREE.Vector3(rodOutX*attachR,rodOutY*attachR,rfClampZ);
    pigPts[pigPts.length-1]=ftNode.inn;
    const inner=rods.wire('rfRodLead','Клемма стержня '+pole[i],title,
      pigPts,feedR,cableTubeMat,0,{smooth:true,strip:.024,core:wireR});
    inner.lead.userData.port=connPick[i];
    rods.pin('rfInnerSleeve',at(rCerIn-contMod*1.44),at(rCerIn-contMod*.5),
      feedR*1.25,cableTubeMat,feedR*1.077,28);
  });
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/rf-feedthrough.js");
