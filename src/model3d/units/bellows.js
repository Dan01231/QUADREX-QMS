/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «bellows» — переходные патрубки-сильфоны между камерами и корпусом фильтра ---- 1.39: код
   перенесён без изменений из buildAssembly (src/model3d/assembly.js); вызов — QXUnits.run('bellows', K) при
   cfg.visBellows. Первая строка функции берёт из общего набора K только нужные узлу имена (размеры, материалы,
   генераторы деталей buildAssembly). */
/* --- переходные патрубки (сильфоны) между источником/детектором и камерой фильтра,
       плюс фокусирующая линза внутри переднего патрубка -- единый непрерывный вакуумный тракт --- */
QXUnits.register('bellows', function(K){
  const {annulusPlate, assemblyGroup, bellowsMount, bellowsR, boltMat, boltStack, cfg, chamberR, flangeMat, hR, metalMat, nutMat,
    reducerPlate, zBellowsBackEnd, zBellowsFrontStart, zQuadEnd, zQuadStart} = K;
  currentPart = "bellows";
  /* 1.36: ГИДРОФОРМОВАННЫЙ СИЛЬФОН Ø33/41 мм, 11 гофр с шагом 2,5 мм (раньше — гладкая труба с тремя
     торами-«гофрами»). Со стороны корпуса — переходной фланец Ø86 × 5 мм (проход Ø33) на медной прокладке
     и восьми болтах M4 с шайбами и гайками; со стороны камеры источника/детектора — гладкая манжета,
     вваренная в торцевую стенку камеры (валик шва). Внутри переднего сильфона на манжете стоит линза. */
  const bwMat = metalMat(0xb7c0c8, {roughness:0.38, metalness:0.85, side:THREE.DoubleSide});
  const bCuffL = 0.55, bFlT = 0.50, bGap = 0.06, bPitch = 0.25, bConv = 11, bOutR = 2.05;
  [-1, 1].forEach(s=>{
    const zH = s > 0 ? zQuadEnd : zQuadStart;                         // торец корпуса
    const zC = s > 0 ? zBellowsBackEnd : zBellowsFrontStart;          // торец камеры
    const zF0 = zH + s*bGap, zF1 = zF0 + s*bFlT;                      // переходной фланец сильфона
    const zCuff = zC - s*bCuffL;                                      // начало манжеты
    currentPart = "flange";
    const bf = annulusPlate(bellowsR, 4.30, bFlT, flangeMat, 96, bellowsMount); bf.position.z = Math.min(zF0, zF1); bf.userData.feature = 'bellowsFlange'; assemblyGroup.add(bf);
    const gk = annulusPlate(hR, hR + 0.40, bGap + 0.015, new THREE.MeshStandardMaterial({color:0xb87333, metalness:0.9, roughness:0.32}), 96);
    gk.position.z = Math.min(zH, zF0) - 0.0075; gk.userData.feature = 'housingGasket'; assemblyGroup.add(gk);
    assemblyGroup.add(boltStack(new THREE.Vector3(0, 0, (zH + zF0)/2), new THREE.Vector3(0, 0, s), bellowsMount.ringR, bellowsMount.count, {
      shaftR: 0.20, acrossFlats: 0.70, headThk: 0.28, nutThk: 0.32, washR: 0.40, washThk: 0.08,
      headSeat: Math.abs(zF1 - (zH + zF0)/2), nutSeat: -(Math.abs((zH + zF0)/2 - zH) + 0.497),
      boltMat: boltMat, nutMat: nutMat, washMat: metalMat(0x6b7683, {roughness:0.5})}));
    currentPart = "bellows";
    // гофры: профиль от фланца (заходит в него на 0,02) до манжеты; впадины Ø33 — на радиусе прохода
    const za = zF1 - s*0.02, zb = zCuff, prof = [];
    const L = Math.abs(zb - za), lead = (L - bConv*bPitch)/2;
    for(let i=0;i<=bConv*20;i++){ const u = i/(bConv*20), ph = u*bConv*Math.PI*2;
      const t = lead + u*bConv*bPitch, r = bellowsR + (bOutR - bellowsR)*(0.5 - 0.5*Math.cos(ph));
      prof.push(new THREE.Vector2(r, za + s*t)); }
    prof.unshift(new THREE.Vector2(bellowsR, za)); prof.push(new THREE.Vector2(bellowsR, zb));
    if(s < 0) prof.reverse();
    const bel = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), bwMat); bel.rotation.x = Math.PI/2;
    /* LatheGeometry вращает профиль вокруг своей оси y; поворот на 90° вокруг x переводит y → z мира,
       профиль задан сразу в мировых z, поэтому меш не сдвигается */
    bel.userData.feature = 'bellowsConvolutions'; assemblyGroup.add(bel);
    const cuff = annulusPlate(bellowsR, bellowsR + 0.07, bCuffL, bwMat, 72); cuff.position.z = Math.min(zCuff, zC); cuff.userData.feature = 'bellowsCuff'; assemblyGroup.add(cuff);
    const wb = new THREE.Mesh(new THREE.TorusGeometry(bellowsR + 0.10, 0.06, 8, 56), metalMat(0x7d8896, {roughness:0.85, metalness:0.55}));
    wb.position.z = zC - s*0.05; wb.userData.feature = 'bellowsWeld'; assemblyGroup.add(wb);
  });
  const bReduceMat = metalMat(0x51606e, {roughness:0.5});
  if(!cfg.visSource)   assemblyGroup.add(reducerPlate(zBellowsFrontStart, bellowsR, chamberR, bReduceMat));      if(!cfg.visSource)   assemblyGroup.add(reducerPlate(zBellowsFrontStart, bellowsR, chamberR, bReduceMat));
  if(!cfg.visDetector) assemblyGroup.add(reducerPlate(zBellowsBackEnd,   bellowsR, chamberR, bReduceMat));
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/bellows.js");
