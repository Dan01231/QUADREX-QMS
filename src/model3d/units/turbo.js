/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «turbo» — турбомолекулярный насос HiPace 80 на патрубке откачки и стык KF 16 форвакуумной линии
   ---- 1.39: код перенесён без изменений из buildAssembly (src/model3d/assembly.js); вызов — QXUnits.run('turbo', K)
   при cfg.visHousing и cfg.visPeriph. Первая строка функции берёт из общего набора K только нужные узлу имена
   (размеры, материалы, генераторы деталей buildAssembly). Узел возвращает hoseStartF, kfJoint — QXUnits.run вливает
   это в K для следующих узлов (начало шланга и стык KF — для форвакуумного насоса). */
QXUnits.register('turbo', function(K){
  const {cf16Mount, pumpScrews, annulusPlate, assemblyGroup, boltMat, boltStack, buildHiPace80, flangeMat, hexNut, hipaceBracket, hR, metalMat,
    nutMat, pumpPortLen, pumpPortR} = K;
  currentPart = "turbo";
  /* ===== 1.36: ТУРБОМОЛЕКУЛЯРНЫЙ НАСОС — Pfeiffer HiPace 80 с TC 110, DN 63 CF-F (PM P03 941 — кандидат
     паспорта, см. QXReferenceData.passports) =====
     До 1.36 насос был построен в долях радиуса корпуса фильтра: корпус Ø22 мм высотой 25 мм, фланец-тор
     Ø25 мм, форлиния Ø6 мм с «KF» Ø8 мм — в четыре-пять раз меньше каталожного HiPace 80 и меньше
     профиля рамы. Теперь узел собран в каталожных размерах (мм): входной фланец DN 63 CF-F Ø114,3 ×
     12,7, корпус Ø86, длина с блоком TC 110 ≈ 155 (1.43: Ø113,5 × 17,5, корпус до Ø97 × 155,2, TC 110 сбоку — по чертежу), выход DN 16 ISO-KF на 65 мм от оси, клапан
     напуска G 1/8″ (по руководству HiPace 80: Ø86, высота 155,2 у исполнения CF-F, «любая
     ориентация при сухом форвакуумном насосе»; внешний контур и внутренности — учебная реконструкция).
     КОМПОНОВКА. Под корпусом фильтра от оси до пола 89 мм — вертикальный насос высотой 155 мм там не
     помещается, поэтому патрубок откачки перенесён на бок корпуса (−x), а насос лежит горизонтально:
     патрубок Ø19,05 (3/4″) с каналом 16,1 мм и длиной 21 мм (размеры вакуумного расчёта) → фланец
     DN 16 CF → переходной фланец DN 63 CF / DN 16 CF «нулевой длины» → входной фланец насоса.
     Медные прокладки в обоих стыках; винты M4 в резьбу переходника, шпильки M8 с гайками на DN 63.
     Насос опирается на ложемент с хомутом (односторонняя нагрузка на фланец ВВ запрещена руководством).
     Локальные оси узла: ось насоса — +z к входу (плоскость уплотнения z = 0), тело — в −z; группа
     повёрнута так, что +z → +x мира, −x локальной → +z мира (к детектору), y — вверх. */
  const tmpFace = -hR - pumpPortLen + hR*0.02 - 0.005 - 0.06 - 1.75 - 0.06;   // плоскость уплотнения входа насоса (мир x)
  const tmpG = new THREE.Group(); tmpG.rotation.y = Math.PI/2; tmpG.position.set(tmpFace, 0, 0);
  tmpG.userData.part = 'turbo'; assemblyGroup.add(tmpG);
  /* 1.38: корпус, ступени, ротор, TC 110, выход и клапан напуска строит общий построитель buildHiPace80 —
     тот же насос стоит в модулях B/C */
  const tHP = buildHiPace80(tmpG, {body:'turbo', stator:'turbo', rotor:'turbo'}, null);
  window._qxTmpRotor = tHP.rotor;
  const cuMat = new THREE.MeshStandardMaterial({color:0xb87333, metalness:0.9, roughness:0.32});
  const tForeZ = tHP.foreZ;
  /* СТЫК КОРПУС ФИЛЬТРА — НАСОС (в осях мира): фланец DN 16 CF на патрубке (Ø33,8 × 7,4), медная
     прокладка, переходной фланец DN 63/16 CF толщиной 17,5, прокладка DN 63, фланец насоса. */
  { const xPortFace = -hR - pumpPortLen + hR*0.02 - 0.005, ax = new THREE.Vector3(-1,0,0), qx = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1), ax);
    const along = (m, x0)=>{ m.quaternion.copy(qx); m.position.set(x0, 0, 0); assemblyGroup.add(m); m.userData.part = 'turbo'; return m; };
    along(annulusPlate(0.82, 1.06, 0.075, cuMat, 48), xPortFace + 0.0075).userData.feature = 'gasketCF16';
    const cf16=cf16Mount;
    // Наружный ряд DN 63 проходит насквозь. Ряд DN 16 — глухой со стороны
    // патрубка. Задняя сторона переходника обращена к вакуумному каналу.
    const reducer=()=>{
      const C=window.QXCSG;
      let body=C.lathe([[.8,0],[5.675,0],[5.675,1.75],[.8,1.75]],112,[0,0,0],'z');
      for(let i=0;i<8;i++){
        const x=4.605*Math.cos(i*Math.PI/4),y=4.605*Math.sin(i*Math.PI/4);
        body=body.subtract(C.cylinder([x,y,-.01],[x,y,1.76],.42,36));
      }
      for(let i=0;i<cf16.count;i++){
        const a=i*2*Math.PI/cf16.count,x=cf16.ringR*Math.sin(a),y=-cf16.ringR*Math.cos(a);
        body=body.subtract(C.cylinder([x,y,-.01],[x,y,cf16.depth],cf16.shaftR+.003,32));
      }
      return body;
    };
    const key='dn63-16:blind:'+cf16.depth+':'+cf16.ringR+':'+cf16.count+':'+cf16.shaftR;
    const red=along(window.QXCSG.mesh(key,reducer,flangeMat),xPortFace-.06);
    red.userData.feature='zeroLengthReducerCF63CF16';
    red.userData.threadedSeats={...cf16,through:false};
    along(annulusPlate(3.24, 4.13, 0.075, cuMat, 96), xPortFace - 0.06 - 1.75 + 0.0075).userData.feature = 'gasketCF63';
    assemblyGroup.add(pumpScrews(xPortFace+.74,boltMat));
    /* 1.42: болты M8 стыка DN 63 вставляются со стороны переходника — на патрубке до корпуса для этого нет хода
       (корпус в 16 мм за головками при длине болта 40 мм). Монтажный порядок: переходник DN 63/16 и насос стягиваются
       на верстаке, затем узел ставится на фланец DN 16 патрубка; mountWith сообщает это аудиту монтажного хода. */
    const bs63 = boltStack(new THREE.Vector3(xPortFace - 0.06, 0, 0), new THREE.Vector3(1,0,0), 4.605, 8, {
      shaftR: 0.39, acrossFlats: 1.30, headThk: 0.55, nutThk: 0.65, washR: 0.80, washThk: 0.16,
      headSeat: 0.0, nutSeat: -(1.75 + 0.06 + 1.75),   /* 1.43: фланец насоса 17,5 мм (ISO 3669) */
      boltMat: boltMat, nutMat: nutMat, washMat: metalMat(0x6b7683, {roughness:0.5})});
    bs63.userData.mountWith = {parts: ['turbo'], why: 'переходник DN 63/16 и насос стягиваются на верстаке, узел ставится на фланец DN 16 патрубка корпуса'};
    assemblyGroup.add(bs63); }
  /* ОПОРА (1.43): кронштейн на трёх нижних отверстиях M5 торца корпуса, стойка и плита на полу — hipaceBracket (assembly.js).
     До 1.43 корпус охватывал хомут; по чертежу изготовителя на этом месте рёбра охлаждения и блок TC 110, а крепить насос положено за фланец ВВ
     и за резьбовые отверстия основания. */
  { const floorY0 = -(hR + pumpPortLen) - (pumpPortR*2.6)*1.15 - hR*0.30;
    hipaceBracket(tmpG, tHP, {down: [0, -1], drop: -floorY0, part: 'turbo', prefix: 'turboSupport', mat: metalMat(0x66727f, {roughness:0.5}), dark: metalMat(0x232a33, {roughness:0.65})}); }

  /* ---------- быстроразъёмное соединение ISO-KF DN 16 (выход ТМН и вход MVP 015-2) ----------
     Каталожные размеры (мм): фланец Ø30 × 4,5, центрирующее кольцо Ø23 с уплотнительным кольцом,
     зазор стыка 2,2, шарнирный хомут Ø45 с барашковой гайкой. faceP — плоскость стыка, ax — наружная
     нормаль (к шлангу), wing — куда смотрит винт хомута. Возвращается начало гофры шланга — внутри
     ответного фланца. fixedBore — проход неподвижного фланца (радиус прохода; у переходника G 1/8″ насоса 0,16 — канал Ø3,2 мм). */
  /* 1.40: соединение собрано по ISO 2861. Фланцы — токарные профили: лицо, буртик Ø30 с фаской 15° под хомут,
     расточка Ø16 под гильзу центрирующего кольца, за ней — гнездо (патрубка насоса, манжеты шланга) или канал
     переходника. Центрирующее кольцо — гильза в расточках обоих фланцев и ребро между лицами, уплотнительное кольцо
     сжато лицами. Хомут — кольцо с V-канавкой по фаскам обоих фланцев (зазор 0,12 мм), разрезан у ушей; уши с
     отверстиями стянуты винтом с барашковой гайкой. До 1.40 хомут был тором, врезанным в буртики фланцев, а
     кольцо центрирования — диском, входившим в лица фланцев. */
  const KF16 = {R:1.5, thk:0.45, gap:0.22};
  const latheAx = (pts, mat, origin, ax, seg)=>{ const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(v=>new THREE.Vector2(v[0], v[1])), seg || 48), mat);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), ax); m.position.copy(origin); return m; };
  const basisQuat = (X, Y)=>{ const Z = new THREE.Vector3().crossVectors(X, Y), q1 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1), Z);
    const x1 = new THREE.Vector3(1,0,0).applyQuaternion(q1), ang = Math.atan2(new THREE.Vector3().crossVectors(x1, X).dot(Z), x1.dot(X));
    return new THREE.Quaternion().setFromAxisAngle(Z, ang).multiply(q1); };
  /* фланец KF 16: лицо в h = 0 (нормаль +h = ax), тело в −h на thk; deepR — радиус гнезда или канала за расточкой */
  const kfFlange = (origin, ax, deepR, thk, feat)=>{
    const m = latheAx([[0.80,0],[0.80,-0.15],[deepR,-0.15],[deepR,-thk],[1.20,-thk],[1.20,-0.26],[1.50,-0.18],[1.50,0],[0.80,0]], flangeMat, origin, ax, 64);
    m.userData.feature = feat; m.userData.bore = Math.min(0.80, deepR); assemblyGroup.add(m); return m; };
  const kfJoint = (faceP, ax, wing, o={})=>{
    ax = ax.clone().normalize(); const g = KF16.gap, w = wing.clone().normalize(), t = new THREE.Vector3().crossVectors(ax, w);
    const fixedR = o.fixedBore !== undefined ? o.fixedBore : 0.955;          // гнездо патрубка насоса Ø19,1 или канал переходника
    kfFlange(faceP, ax, fixedR, KF16.thk, 'kf16Flange');
    const mate = faceP.clone().addScaledVector(ax, g);
    kfFlange(mate, ax.clone().negate(), 1.115, 0.60, 'kf16HoseFlange');       // ответный фланец с гнездом манжеты шланга Ø22,3
    const cr = latheAx([[0.70,-0.12],[0.758,-0.12],[0.758,0.01],[1.00,0.01],[1.00,g-0.01],[0.758,g-0.01],[0.758,g+0.12],[0.70,g+0.12],[0.70,-0.12]], metalMat(0x9aa4ad, {roughness:0.45}), faceP, ax, 48);
    cr.userData.feature = 'kf16CenteringRing'; assemblyGroup.add(cr);
    const oring = new THREE.Mesh(new THREE.TorusGeometry(1.11, 0.11, 10, 40), new THREE.MeshStandardMaterial({color:0x15171a, roughness:0.85}));
    oring.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), ax); oring.position.copy(faceP).addScaledVector(ax, g/2); oring.userData.feature = 'kf16ORing'; assemblyGroup.add(oring);
    const clMat = metalMat(0xa9b2bb, {roughness:0.35});
    const cl = latheAx([[1.215,-0.32],[1.86,-0.32],[1.86,g+0.32],[1.215,g+0.32],[1.215,g+0.272],[1.515,g+0.192],[1.53,g+0.192],[1.53,-0.192],[1.515,-0.192],[1.215,-0.272],[1.215,-0.32]], clMat, faceP, ax, 72);
    cl.userData.feature = 'kf16Clamp'; assemblyGroup.add(cl);
    // уши хомута с отверстиями (плоскость уха — радиальное × осевое направления), винт с головкой и барашковой гайкой
    const q = basisQuat(w, ax), c0 = faceP.clone().addScaledVector(ax, g/2);
    const earS = new THREE.Shape(); earS.moveTo(1.80, -0.30); earS.lineTo(2.32, -0.30); earS.lineTo(2.32, 0.30); earS.lineTo(1.80, 0.30); earS.closePath();
    earS.holes.push(new THREE.Path().absarc(2.06, 0, 0.065, 0, Math.PI*2, true));
    const zdir = new THREE.Vector3().crossVectors(w, ax);                     // направление выдавливания уха (= −t)
    for(const off of [0.05, -0.19]){ const ear = new THREE.Mesh(new THREE.ExtrudeGeometry(earS, {depth: 0.14, bevelEnabled: false, curveSegments: 16}), clMat);
      ear.quaternion.copy(q); ear.position.copy(c0).addScaledVector(zdir, off); ear.userData.feature = 'kf16ClampEar'; assemblyGroup.add(ear); }
    const bc = c0.clone().addScaledVector(w, 2.06), qz = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), zdir);
    /* винт M5: головка на дальнем ухе, стержень через оба уха, выходит за гайку на 0,7 мм */
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.65, 12), boltMat); sh.quaternion.copy(qz); sh.position.copy(bc).addScaledVector(zdir, 0.075); sh.userData.feature = 'kf16ClampScrewShank'; assemblyGroup.add(sh);
    const hg = new THREE.CylinderGeometry(0.17, 0.17, 0.08, 6); hg.rotateY(Math.PI/6);
    const hd = new THREE.Mesh(hg, boltMat); hd.quaternion.copy(qz); hd.position.copy(bc).addScaledVector(zdir, -0.192 - 0.04); hd.userData.feature = 'kf16ClampScrewHead'; assemblyGroup.add(hd);
    /* барашковая гайка — одна деталь: ступица Ø2,2 и две лопасти вдоль оси соединения (в стороне от кольца хомута) */
    const wS = new THREE.Shape(), wr = 0.11, wt = 0.03, wl = 0.36, wy = Math.sqrt(wr*wr - wt*wt), wa = Math.atan2(wy, wt);
    wS.moveTo(wt, wl); wS.lineTo(wt, wy); wS.absarc(0, 0, wr, wa, -wa, true); wS.lineTo(wt, -wl); wS.lineTo(-wt, -wl); wS.lineTo(-wt, -wy);
    wS.absarc(0, 0, wr, Math.PI + wa, Math.PI - wa, true); wS.lineTo(-wt, wl); wS.closePath();
    const wn = new THREE.Mesh(new THREE.ExtrudeGeometry(wS, {depth: 0.14, bevelEnabled: false, curveSegments: 16}), clMat);
    wn.quaternion.copy(basisQuat(w, ax)); wn.position.copy(bc).addScaledVector(zdir, 0.192); wn.userData.feature = 'kf16WingNut'; assemblyGroup.add(wn);
    return mate.clone().addScaledVector(ax, 0.38);                             // начало гофры — в гнезде ответного фланца
  };
  const fFaceW = new THREE.Vector3(tmpFace + tForeZ, 0, 6.5);           // плоскость фланца выхода в мире
  const hoseStartF = kfJoint(fFaceW, new THREE.Vector3(0,0,1), new THREE.Vector3(0,1,0));
  return {hoseStartF, kfJoint, foreFace: fFaceW.clone()};   /* 1.41: плоскость фланца выхода — узлу MVP (вход насоса соосен ей) */
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/turbo.js");
