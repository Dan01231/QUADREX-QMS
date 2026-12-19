/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «lens» — фокусирующая электростатическая линза в переднем сильфоне ---- 1.39: код перенесён без
   изменений из buildAssembly (src/model3d/assembly.js); вызов — QXUnits.run('lens', K) при cfg.visLens. Первая строка
   функции берёт из общего набора K только нужные узлу имена (размеры, материалы, генераторы деталей buildAssembly). */
/* Поперечный магнит исключён из базового EI-тракта: при 0,1 Тл
   отклонение медленных ионов не пренебрежимо. Непрерывный сильфон
   и электростатическая линза остаются; магнитная ветвь не валидирована. */
QXUnits.register('lens', function(K){
  const {assemblyGroup, bellowsR, holedPlate, lensR, lensThickness, metalMat, srcLensLeadR, zBellowsFrontCenter,
    zBellowsFrontStart} = K;
  currentPart = "lens";
  /* Трёхэлементная линза Эйнцеля. ИСПРАВЛЕНО — тот же класс дефектов присоединения,
     что и в остальной ионной оптике источника:
     1) электроды были ПЛОСКИМИ кольцами (RingGeometry) НУЛЕВОЙ толщины, к которым
        вплотную приставлена открытая обечайка ТОГО ЖЕ радиуса 0.68·lR: деталь без
        тела, а стык кольца с обечайкой — поверхность в поверхность на одном радиусе;
     2) керамические втулки стояли на радиусе 0.78·lR при своём радиусе 0.085·lR, то
        есть их внутренняя поверхность (0.695·lR) НЕ ДОХОДИЛА до обода электрода
        (0.68·lR) на 0.015·lR — все три электрода висели в трубе, физически ни к чему
        не присоединённые, а шпильки проходили мимо них;
     3) опорное кольцо кончалось на 0.96·bellowsR при радиусе трубы 1.00·bellowsR —
        кольцевой зазор 0.066 юнита по всему периметру вместо опоры на стенку;
     4) шпильки упирались торцом РОВНО в плоскость опорного кольца нулевой толщины.
     Теперь узел собран как настоящая линза: три несущие керамические стойки продеты
     СКВОЗЬ реальные отверстия в электродах (радиус отверстия 0.97·r_стойки — металл
     электрода перекрывается телом стойки, посадка без зазора, по кромке видна толщина
     плиты), стойки заделаны в тело опорной плиты, плита имеет толщину и утоплена
     кромкой в стенку патрубка. Обечайки-обода и втулки как отдельные детали больше не
     нужны: боковая поверхность электрода — это его собственная выдавленная толщина. */
  const lDir = Math.sign(zBellowsFrontCenter - zBellowsFrontStart) || 1;
  // вся оптика вписана во внутренний диаметр патрубка (раньше линза была
  // шире трубы и торчала сквозь стенку)
  const lR = Math.min(lensR, bellowsR*1.02);
  const zMount = zBellowsFrontStart + lDir*lensThickness*1.4;
  const gapL = Math.max(lR*0.32, lensThickness*2.2);
  const lOv = lensThickness*0.08;                  // монтажное перекрытие в стыках линзы
  const lPostR = lR*0.075;                         // несущая керамическая стойка
  const lPostRad = lR*0.80;                        // радиус расстановки стоек
  const lElR = lR*0.94;                            // обод электрода (стойки внутри тела плиты)
  const lApR = lR*0.26;                            // апертура электрода (огибающая пучка 0.4)
  const lMountThk = lensThickness*0.7;
  const lPostA = [0,1,2].map(k=> -Math.PI/2 + k*Math.PI*2/3);
  const lPostXY = lPostA.map(a=> [Math.cos(a)*lPostRad, Math.sin(a)*lPostRad]);
  const lMountMat = new THREE.MeshStandardMaterial({color:0x39434f, metalness:0.65,
    roughness:0.45, side:THREE.DoubleSide});

  // опорная плита: РЕАЛЬНАЯ толщина, кромка утоплена в стенку патрубка на 0.008·R
  /* 1.36: в опорной плите — отверстие под провод среднего электрода (−x) и посадочное под перемычку (+y) */
  const lMount = holedPlate(bellowsR*1.008, [{x:0, y:0, r:lR*0.62}, {x:-srcLensLeadR[1], y:0, r:0.055},
    {x:0, y:srcLensLeadR[1], r:0.029}], lMountThk, lMountMat, 48);
  lMount.position.z = zMount - lMountThk/2;
  assemblyGroup.add(lMount);

  // три электрода: плита с центральной апертурой и ТРЕМЯ отверстиями под стойки
  const lElZ = [zBellowsFrontCenter - lDir*gapL, zBellowsFrontCenter,
                zBellowsFrontCenter + lDir*gapL];
  lElZ.forEach((zEl, i)=>{
    const glow = (i === 1);                        // средний электрод — под потенциалом
    const el = holedPlate(lElR,
      [{x:0, y:0, r:lApR}].concat(lPostXY.map(p=> ({x:p[0], y:p[1], r:lPostR*0.97})),
        i === 0 ? [{x:-srcLensLeadR[1], y:0, r:0.055}] : [],                  /* 1.36: проход провода линзы */
        [{x:0, y:srcLensLeadR[1], r: i === 1 ? 0.075 : 0.029}]),               /* 1.36: перемычка: посадка / зазор */
      lensThickness,
      glow ? new THREE.MeshStandardMaterial({color:0x8fd0ff, emissive:0x2a5a8f,
               emissiveIntensity:0.5, metalness:0.6, roughness:0.3, side:THREE.DoubleSide})
           : new THREE.MeshStandardMaterial({color:0x2e3742, metalness:0.6, roughness:0.5,
               side:THREE.DoubleSide}), 48);
    el.position.z = zEl - lensThickness/2;
      if(glow)el.userData.feature="lensCenterElectrode";
    assemblyGroup.add(el);
  });

  /* 1.36: ПЕРЕМЫЧКА КРАЙНИХ ЭЛЕКТРОДОВ — стальной штифт Ø0,6 мм под углом 90° (между стойками 30° и 150°).
     Он запрессован в опорную плиту и оба крайних электрода (отверстия на 0,02 мм меньше штифта), а средний
     электрод пропускает его через отверстие Ø1,5 мм без касания. Крайние электроды соединены с заземлённой
     опорной плитой, средний остаётся под фокусирующим потенциалом (питание — провод от ввода «линза»). */
  { const zS0 = zMount - lMountThk/2 + 0.02, zS1 = lElZ[2] + lDir*lensThickness*0.2;
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, Math.abs(zS1 - zS0), 10), metalMat(0x9aa5b1, {roughness:0.35}));
    pin.rotation.x = Math.PI/2; pin.position.set(0, srcLensLeadR[1], (zS0 + zS1)/2); pin.userData.feature = "lensGroundPin"; assemblyGroup.add(pin); }

  // несущие стойки: от заделки в опорной плите до 0.9·t за последним электродом
  const lPostZ0 = zMount - lDir*(lMountThk/2 - lOv);
  const lLastFar = lElZ[2] + lDir*lensThickness/2;
  const lPostZ1 = lLastFar + lDir*lensThickness*0.9;
  lPostXY.forEach(p=>{
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(lPostR, lPostR, Math.abs(lPostZ1 - lPostZ0), 16),
      new THREE.MeshStandardMaterial({color:0xead9c2, roughness:0.55}));
    post.rotation.x = Math.PI/2;
    post.position.set(p[0], p[1], (lPostZ0 + lPostZ1)/2);
    assemblyGroup.add(post);
    // стопорная шайба на конце стойки: утоплена в электрод, стягивает набор
    const lockThk = lensThickness*0.36;
    const lock = new THREE.Mesh(
      new THREE.CylinderGeometry(lPostR*1.5, lPostR*1.5, lockThk, 14),
      metalMat(0x7d8b99, {roughness:0.35}));
    lock.rotation.x = Math.PI/2;
    lock.position.set(p[0], p[1], lLastFar + lDir*(lockThk/2 - lOv));
    assemblyGroup.add(lock);
  });
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/lens.js");
