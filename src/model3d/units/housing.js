/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «housing» — корпус вакуумной камеры фильтра: обечайка, торцевые плиты, патрубок откачки ---- 1.39:
   код перенесён без изменений из buildAssembly (src/model3d/assembly.js); вызов — QXUnits.run('housing', K) при
   cfg.visHousing. Первая строка функции берёт из общего набора K только нужные узлу имена (размеры, материалы,
   генераторы деталей buildAssembly). */
/* --- корпус вакуумной камеры фильтра (прозрачный, чтобы видеть стержни/траекторию) --- */
QXUnits.register('housing', function(K){
  const {cf16Mount, annulusPlate, assemblyGroup, bellowsMount, bellowsR, boreSleeve, cfg, flangeMat, housingPorts, hR, metalMat,
    perforatedShell, pumpPortLen, pumpPortR, quadHalfLen, reducerPlate, thickShell, wallThk, zQuadEnd, zQuadStart} = K;
  currentPart = "housing";
  // ИСПРАВЛЕНО: обечайка строится с РЕАЛЬНЫМИ сквозными отверстиями под патрубок
  // откачки, вакуумметр и ВЧ-ввод (раньше стенка была глухой, а отверстия
  // имитировались тёмными дисками снаружи). Геометрия сразу ориентирована по оси Z,
  // поэтому дополнительный поворот меша не нужен.
  const hGeo=thickShell(perforatedShell(hR,quadHalfLen*2,0,housingPorts,144,56),hR,wallThk);
  const hMesh = new THREE.Mesh(hGeo, new THREE.MeshStandardMaterial({color:0x9ba8b3,transparent:cfg.housingWallOpacity<1,opacity:cfg.housingWallOpacity,roughness:.32,metalness:.82,side:THREE.DoubleSide,depthWrite:cfg.housingWallOpacity>=1}));
  assemblyGroup.add(hMesh);
  // Грани каждого отверстия уже входят в замкнутую оболочку thickShell.
  // ИСПРАВЛЕНО: торцы камеры закрыты кольцевыми плитами с апертурой под пучок —
  // диаметр апертуры равен диаметру соединительного патрубка, поэтому тракт
  // источник → фильтр → детектор непрерывен, а сама камера герметична.
  const endPlateMat = metalMat(0x46525f, {roughness:0.5, side:THREE.DoubleSide});
  if(!cfg.visBellows){
    assemblyGroup.add(reducerPlate(zQuadStart, bellowsR, hR, endPlateMat, -0.003));
    assemblyGroup.add(reducerPlate(zQuadEnd,   bellowsR, hR, endPlateMat, 0.003));
  }
  /* 1.36: ПРИВАРНЫЕ ФЛАНЦЫ КОРПУСА (Ø86 × 5 мм, проход по трубе Ø60). Раньше торцы корпуса обозначал
     тор Ø63 толщиной 3 мм с головками болтов по обе стороны — кольцо, висящее вокруг трубы. Наружный
     диаметр ограничен лонжеронами рамы (до полки 1,4 мм): стандартный DN 63 CF Ø114 здесь не помещается,
     поэтому фланец нестандартный, с медной прокладкой и восемью болтами M4 (см. узел сильфонов). */
  currentPart = "flange";
  for(const s of [-1, 1]){
    const hf = annulusPlate(hR - 0.005, 4.30, 0.50, flangeMat, 96, bellowsMount);
    hf.position.z = s > 0 ? zQuadEnd - 0.497 : zQuadStart - 0.003; hf.userData.feature = 'housingFlange'; assemblyGroup.add(hf);   /* торец фланца на 0,03 мм за торцом трубы */
  }
  currentPart = "housing";

  // патрубок откачки (порт турбомолекулярного насоса) — снизу корпуса, обязателен
  // на реальном квадрупольном фильтре: без откачки вакуум в камере не создать
  currentPart = "pumpPort";
  /* 1.36: ПАТРУБОК ОТКАЧКИ ПЕРЕНЕСЁН НА БОК КОРПУСА (−x). Узел строится в прежних локальных осях
     «патрубок вниз» (−y) и поворачивается группой pumpG вокруг оси корпуса на −90°: седло бобышки,
     валики швов и канал остаются точными (ось корпуса — z). Под корпусом до пола 89 мм, а насос
     HiPace 80 высотой 155 мм вертикально там не помещается — он лежит горизонтально сбоку.
     Канал Ø16,128 × 21 мм — размеры вакуумного расчёта (проводимость ≈ 32 л/с по He) не менялись. */
  const pumpG = new THREE.Group(); pumpG.rotation.z = -Math.PI/2; pumpG.userData.part = "pumpPort"; assemblyGroup.add(pumpG);
  /* Врезка патрубка выполнена ЧЕРЕЗ ПРИВАРНУЮ БОБЫШКУ С ПЛОСКИМ ТОРЦОМ.
     ИСПРАВЛЕНО («патрубок с искривлением по отношению к вакуумной камере»): раньше
     труба, её просвет и воротник подрезались ПО СЕДЛУ — по линии пересечения с
     цилиндром обечайки. Для трубы, вваренной прямо в тонкую стенку, это верно, но при
     диаметре патрубка 0.64·hR перепад седла составляет 0.052·hR, то есть 16 % радиуса
     самой трубы: сквозь просвечивающую стенку было видно седловое кольцо-«пропеллер»,
     и весь узел читался как перекошенный относительно камеры.
     На реальном сосуде патрубок такого размера садится не на голую цилиндрическую
     стенку, а на бобышку (усиливающую накладку) с ПЛОСКИМ обработанным торцом —
     тогда стык «труба–камера» является правильной окружностью в плоскости,
     перпендикулярной оси патрубка, а кривизна остаётся только на боковине бобышки,
     прилегающей к обечайке. Теперь так и сделано:
       • bossFace  — плоское кольцо-торец площадки (перпендикулярно оси патрубка);
       • bossSkirt — боковина бобышки, подрезанная по поверхности обечайки: седло
                     спрятано в самом стыке и снаружи читается как обварка накладки;
       • труба и её просвет имеют ПЛОСКИЕ торцы, ось строго радиальна.
     Внутрь вакуумного объёма по-прежнему ничего не выступает, а кольцевая полость
     между трубой (1.00) и просветом (0.84) закрыта торцом бобышки — тёмных щелей
     по краю входа нет (та правка сохранена). */
  // подрезка верхнего торца геометрии по цилиндру радиуса shellR (ось цилиндра — Z):
  // y_кромки = −√(shellR² − x²) + lift, т.е. вершины садятся точно на поверхность
  // корпуса (lift > 0 — с монтажным перекрытием НАРУЖУ от поверхности, lift < 0 — с
  // утоплением под неё). centerY — положение меша по Y: подрезка идёт в локальных
  // координатах геометрии, поэтому центр нужно вычесть.
  const saddleTrim = (geo, centerY, shellR, lift)=>{
    const pos = geo.attributes.position, nrm = geo.attributes.normal;
    for(let vi=0; vi<pos.count; vi++){
      const vx = pos.getX(vi);
      const limit = -Math.sqrt(Math.max(shellR*shellR - vx*vx, 0)) + (lift || 0) - centerY;
      if(pos.getY(vi) > limit) pos.setY(vi, limit);
    }
    pos.needsUpdate = true;
    /* ИСПРАВЛЕНО (та самая «нецельность» стыка): после подрезки нормали пересчитывались
       через computeVertexNormals(). У цилиндра с heightSegments = 1 верхние квады после
       подрезки становятся скошенными, усреднённая нормаль уходит от радиальной, и по
       всей высоте боковины ложилась полоса чужой затенённости — площадка выглядела
       отдельной деталью, приставленной к корпусу. Для вертикального цилиндра нормаль
       строго радиальна, её и восстанавливаем аналитически. */
    if(nrm){
      for(let vi=0; vi<pos.count; vi++){
        const vx = pos.getX(vi), vz = pos.getZ(vi), len = Math.hypot(vx, vz) || 1;
        nrm.setXYZ(vi, vx/len, 0, vz/len);
      }
      nrm.needsUpdate = true;
    }
    return geo;
  };
  /* Седловидное кольцо — верх приварной площадки, повторяющий цилиндр обечайки.
     Берётся плоское кольцо (RingGeometry в плоскости XY), кладётся в плоскость XZ и
     каждая вершина опускается на поверхность корпуса: y = −√(shellR² − x²) − sink.
     Радиальных сегментов нужно несколько, иначе седло не выгибается, а срезается хордой. */
  const saddleAnnulus = (rIn, rOut, shellR, sink, segT, segR)=>{
    const g = new THREE.RingGeometry(rIn, rOut, segT || 64, segR || 6);
    g.rotateX(-Math.PI/2);
    const pos = g.attributes.position;
    for(let vi=0; vi<pos.count; vi++){
      const vx = pos.getX(vi);
      pos.setY(vi, -Math.sqrt(Math.max(shellR*shellR - vx*vx, 0)) - sink);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  };
  const pumpBotY = -hR - pumpPortLen + hR*0.02;   // плоскость фланца насоса
  const pumpInnerR = pumpPortR*0.84;              // просвет патрубка (канал откачки)
  const bossR = pumpPortR*1.26;                   // радиус приварной площадки
  const bossFaceY = -hR - hR*0.075;               // ПЛОСКИЙ обработанный торец площадки
  const bossRawTop = -hR*0.90;                    // заведомо выше верхней точки седла (−0.9151·hR)
  const bossSink = hR*0.004;                      // утопление верха площадки под обечайку
  const bossOv   = hR*0.0035;                     // перекрытие боковины за поверхность обечайки
  // --- труба патрубка: оба торца плоские, ось вертикальна (строго по радиусу камеры) ---
  const pumpCenterY = (bossFaceY + pumpBotY)/2;
  const pumpGeo = new THREE.CylinderGeometry(pumpPortR, pumpPortR,
    bossFaceY - pumpBotY, 64, 1, true);
  const pump = new THREE.Mesh(pumpGeo, metalMat(0x4a5560, {roughness:0.5, side:THREE.DoubleSide}));
  pump.position.set(0, pumpCenterY, 0);
  pumpG.add(pump);
  /* 1.36: приварной фланец DN 16 CF (Ø33,8 × 7,4 мм) на трубе 3/4″ вместо тора-«фланца» Ø25 мм; плоскость
     уплотнения на 0,05 мм за торцом трубы (торец не совпадает с ней), труба заходит в расточку */
  { const pf = annulusPlate(pumpPortR*0.984, 1.69, 0.74, flangeMat, 64, cf16Mount); pf.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), new THREE.Vector3(0,1,0));
    pf.position.set(0, pumpBotY - 0.005, 0); pf.userData.feature = "pumpPortFlangeCF16"; pumpG.add(pf); }
  // ИСПРАВЛЕНО: болты фланца строятся общим генератором — ось болта совпадает с осью
  // патрубка, головки шестигранные и развёрнуты одинаково (раньше матрица задавалась
  // только через setPosition, т.е. без поворота вообще).
  // патрубок откачки — ПОЛЫЙ: видна внутренняя стенка с толщиной металла,
  // а в проёме — штатное крепление: защитная крестовина (splinter shield)
  // со ступицей — она держит сетку и защищает турбину от падающих частиц,
  // не перекрывая сечение откачки полностью
  // ИСПРАВЛЕНО: внутренняя стенка патрубка была почти чёрной — сквозь настоящую
  // апертуру в обечайке она читалась как чёрное пятно на дне камеры. Труба
  // изнутри — тот же металл, только в тени: тёмно-серый, шероховатый.
  // ИСПРАВЛЕНО (2): стенка канала обрывалась на торце площадки (−3.213), а сама площадка
  // была плоской, поэтому между ней и обечайкой оставалась кольцевая полость глубиной
  // от 0.225 до 0.48 юнита — сквозь просвечивающую стенку она читалась как щель, и
  // патрубок выглядел не вваренным, а приставленным. Теперь стенка канала поднята до
  // САМОЙ обечайки и подрезана по её поверхности (утоплена на bossSink), а полость
  // закрыта седловидным верхом площадки — кромка канала совпадает с кромкой седла.
  const pumpInnerBotY = pumpBotY + pumpPortLen*0.01;
  const pumpInnerCenterY = (bossRawTop + pumpInnerBotY)/2;
  const pumpInner = new THREE.Mesh(saddleTrim(new THREE.CylinderGeometry(pumpInnerR, pumpInnerR,
      bossRawTop - pumpInnerBotY, 64, 1, true), pumpInnerCenterY, hR, -bossSink),
    new THREE.MeshStandardMaterial({color:0x3c4650, roughness:0.75, metalness:0.5, side:THREE.DoubleSide}));
  pumpInner.position.set(0, pumpInnerCenterY, 0);
  pumpG.add(pumpInner);
  // кольцевой торец трубы внизу — видна толщина стенки, торец не «закрашен»
  const pumpRim = new THREE.Mesh(new THREE.RingGeometry(pumpInnerR, pumpPortR, 40),
    new THREE.MeshStandardMaterial({color:0x6b7683, metalness:0.7, roughness:0.35, side:THREE.DoubleSide}));
  pumpRim.rotation.x = Math.PI/2;
  pumpRim.position.set(0, -hR - pumpPortLen + hR*0.02, 0);
  pumpG.add(pumpRim);
  /* Плоский торец приварной площадки. Он же закрывает кольцевую полость между трубой
     (1.00·R) и её просветом (0.84·R) — та полость раньше была открыта сверху и сквозь
     апертуру читалась тёмным ободком (правка сохранена, но теперь торец ПЛОСКИЙ:
     кольцо лежит в плоскости XZ, строго перпендикулярно оси патрубка). Кольцо
     продолжается до радиуса бобышки, поэтому изнутри камеры сквозь апертуру
     (0.94·R трубы) видна светлая обработанная площадка, а не полость. */
  const bossFaceGeo = new THREE.RingGeometry(pumpInnerR, bossR, 64, 1);
  bossFaceGeo.rotateX(-Math.PI/2);                    // кольцо в плоскости XZ, нормаль по −Y
  const bossFace = new THREE.Mesh(bossFaceGeo,
    new THREE.MeshStandardMaterial({color:0x8794a2, metalness:0.7, roughness:0.42, side:THREE.DoubleSide}));
  bossFace.position.set(0, bossFaceY, 0);
  pumpG.add(bossFace);
  /* Боковина бобышки: цилиндр радиуса bossR от плоского торца до обечайки, верхняя
     кромка подрезана по поверхности камеры (единственное седло в узле). Кольцевая
     развёртка боковины и наружная кромка торца построены одним и тем же числом
     сегментов (64), поэтому стык «торец–боковина» замкнут вершина в вершину.
     ИСПРАВЛЕНО (2): кромка подрезалась ТОЧНО по поверхности обечайки, то есть две
     поверхности касались, а не перекрывались — по всему стыку шла волосяная щель
     (плюс z-fighting на просвечивающей стенке). Теперь боковина выпущена за поверхность
     на bossOv = 0.0105 юнита (внутрь объёма ~0.0096 по нормали) — стык «мясом на мясо». */
  const skirtCenterY = (bossRawTop + bossFaceY)/2;
  const bossSkirt = new THREE.Mesh(saddleTrim(new THREE.CylinderGeometry(bossR, bossR,
      bossRawTop - bossFaceY, 64, 4, true), skirtCenterY, hR, bossOv),
    metalMat(0x8794a2, {roughness:0.55, metalness:0.7, side:THREE.DoubleSide}));
  bossSkirt.position.set(0, skirtCenterY, 0);
  pumpG.add(bossSkirt);
  /* Седловидный верх площадки — то, чего узлу не хватало для цельного вида. Плоский
     торец лежит на −3.225, а обечайка над ним изогнута: от −3.0 (по образующей z) до
     −2.745 (по бокам). Между ними оставалась открытая кольцевая полость глубиной
     0.225…0.48 юнита, и сквозь просвечивающую стенку патрубок читался как труба,
     приставленная к камере снизу. Теперь полость закрыта сверху кольцом, повторяющим
     цилиндр корпуса и утопленным под него на bossSink = 0.012: тело площадки заполнено
     до самой стенки, а её апертура (0.9024) опирается на металл, а не на пустоту. */
  const bossTop = new THREE.Mesh(saddleAnnulus(pumpInnerR, bossR, hR, bossSink, 64, 6),
    new THREE.MeshStandardMaterial({color:0x8794a2, metalness:0.7, roughness:0.42, side:THREE.DoubleSide}));
  pumpG.add(bossTop);                       // геометрия в абсолютных координатах
  /* Валик обварки накладки по седловому шву: пространственная кривая
     P(φ) = (Rb·cos φ, −√(hR² − x²) − 0.80·r, Rb·sin φ), Rb = bossR + 0.42·r.
     Смещение вниз и наружу выбрано так, чтобы шов (bossR, y_седла) лежал ВНУТРИ тела
     валика на всей окружности: худшая точка — образующая z (расстояние до оси валика
     0.0683 против радиуса 0.0756), на боках 0.0561. Наружу валик выходит за стенку
     на 0.015…0.020 юнита — ровно как настоящая обварка. */
  const beadR = wallThk*0.72, beadRing = bossR + beadR*0.42, beadPts = [];
  for(let bi=0; bi<48; bi++){
    const ba = bi/48*Math.PI*2, bx = Math.cos(ba)*beadRing, bz = Math.sin(ba)*beadRing;
    beadPts.push(new THREE.Vector3(bx, -Math.sqrt(Math.max(hR*hR - bx*bx, 0)) - beadR*0.80, bz));
  }
  const bossWeld = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beadPts, true), 96, beadR, 10, true),
    metalMat(0x7d8896, {roughness:0.85, metalness:0.55}));
  pumpG.add(bossWeld);                      // TubeGeometry: position остаётся (0,0,0)
  // валик сварного шва «труба–площадка»: кромка здесь плоская, поэтому тор ложится
  // ровно по всей окружности (раньше тор лежал поперёк седловой кромки)
  const pumpBead = new THREE.Mesh(new THREE.TorusGeometry(pumpPortR*1.035, wallThk*0.55, 8, 48),
    metalMat(0x7d8896, {roughness:0.85, metalness:0.55}));
  pumpBead.rotation.x = Math.PI/2;
  pumpBead.position.set(0, bossFaceY - wallThk*0.3, 0);
  pumpG.add(pumpBead);
  // крестовина: ступица + 4 радиальные спицы в плоскости фланца
  const spiderY = -hR - pumpPortLen*0.55 + hR*0.02;
  const spiderHub = new THREE.Mesh(new THREE.CylinderGeometry(pumpInnerR*0.16, pumpInnerR*0.16, pumpPortR*0.1, 12),
    metalMat(0x7d8b99, {roughness:0.35}));
  spiderHub.position.set(0, spiderY, 0);
  pumpG.add(spiderHub);
  for(let sp=0; sp<4; sp++){
    const spa = sp*Math.PI/2 + Math.PI/4;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(pumpInnerR*0.84, pumpPortR*0.05, pumpPortR*0.06),
      metalMat(0x7d8b99, {roughness:0.35}));
    spoke.rotation.y = spa;
    spoke.position.set(Math.cos(spa)*pumpInnerR*0.56, spiderY, -Math.sin(spa)*pumpInnerR*0.56);   // 1.32: спица от ступицы
    pumpG.add(spoke);
  }
  pumpG.traverse(o=>{ if(o !== pumpG && o.userData.part === undefined) o.userData.part = "pumpPort"; });
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/housing.js");
