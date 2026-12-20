/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «inlet-a» — узел ввода проб A: печь-испаритель, шахта, шприц, кювета, обогреваемый переход, сжатый
   гелий, анимация цикла ---- 1.39: код перенесён без изменений из buildAssembly (src/model3d/assembly.js); вызов —
   QXUnits.run('inlet-a', K) при cfg.visSource. Первая строка функции берёт из общего набора K только нужные узлу
   имена (размеры, материалы, генераторы деталей buildAssembly); capiZ0 — от предыдущих узлов. Узел возвращает
   qxModuleContext — QXUnits.run вливает это в K для следующих узлов. */
QXUnits.register('inlet-a', function*(K){
  const {annulusPlate, assemblyGroup, bellowsLen, bellowsR, boltMat, boltRing, boltStack, boreMatShared,
    buildHiPace80, hipaceBracket, capiZ0, chamberLen, chamberR, dynZ, flangeMat, hexNut, hexNutB, holedPlate, hR, metalMat, nutMat,
    perforatedShell, pumpPortLen, pumpPortR, qxCtrlDispMat, qxThermalGlands, srcCapiR, srcCapiWall, srcCapThk,
    srcCapZ, srcOv, srcRepApR, srcRepThk, srcRepZ, studioEnvMap, thickShell, zSourceCenter} = K;
  let qxModuleContext = null;   // контекст модулей B/C — для buildAssembly
  /* ---- УЗЕЛ ВВОДА ПРОБ + ОБОГРЕВАЕМЫЙ ПЕРЕХОД (ПЕРЕСТРОЕН по блок-схеме
     QUADREX-QMS и патенту US10078071B2 — инжектор-десорбер USDA; НЕ Frontier PY-3030D) ----
     ПРОБЛЕМА прежней сборки (по скриншотам и замерам):
       · тракт РВАЛСЯ: капилляр камеры → ГХ-переход → печь → натекатель →
         и ОБРЫВ в воздухе на z=−31,8: пар улетал «в никуда», до камеры
         оставалось 8 юнитов. Порядок узлов был перевёрнут — печь уводила
         тракт ОТ камеры, а не к ней;
       · ГХ-переход висел на капилляре камеры отдельным «куском»;
       · шприц торчал из септума ПОСТОЯННО и пересекался со штоком кюветы
         (два коаксиальных тела в одной оси порта);
       · септум-гайка была СПЛОШНОЙ — шток кюветы протыкал металл;
       · торцевые плиты печи и кожуха лежали в одной зоне (двойные стенки);
       · диафрагмы натекателя протыкались каналом (r канала > r отверстия);
       · газовой линии (обвод испарителя) не было вовсе, хотя по блок-схеме
         газовый баллон подаётся через KF-патрубок МИМО печи в натекатель.
     НОВАЯ ТОПОЛОГИЯ — тракт ОДИН, сквозной, из блок-схемы пользователя
     «испаритель → натекатель → ионизатор»:
       [ПОРТ-ШАХТА сверху печи] — ввод пробы любого состояния
       [ПЕЧЬ-ИСПАРИТЕЛЬ] — рамповый нагрев, пары идут НАЗАД
       [НАТЕКАТЕЛЬ] — сразу за задним торцом печи, дроссель 10⁻¹→10⁻⁴ Торр;
         сбоку — ШТУЦЕР KF подачи газа (обвод печи: газ не греем)
       [КОЛЕНО вверх] от заднего торца натекателя
       [ОБОГРЕВАЕМЫЙ ДУГОВОЙ ПЕРЕХОД] — гибкая нагретая линия (рубашка
         с рёбрами) дугой в сторону (x≈−1,9), ОБХОДЯ порт-шахту, вперёд
         к камере источника
       [ШТУЦЕР-ГЕРМОВВОД] в заднюю крышку КАМЕРЫ (третье отверстие,
         верх-лево) → ионизатор. Тракт замкнут, конденсации нет.
     ГАЗ: мини-баллон на раме позади узла → редуктор → трубка KF →
     боковой штуцер натекателя. Вводится кликом по кювете/шприцу/шахте
     (анимация), класс вещества — меню «Печь» в тулбаре. */
  const qxAStartIndex=assemblyGroup.children.length;
  currentPart = "inletBlock";
  const inlMat = metalMat(0x8c8474, {roughness:0.45, metalness:0.6, side:THREE.DoubleSide});
  const inlHotMat = metalMat(0xa8683c, {roughness:0.5, metalness:0.5,
    emissive:0x5a2410, emissiveIntensity:0.35});           // нагретый узел
  const inlSteelMat = metalMat(0x9aa5b1, {roughness:0.35, side:THREE.DoubleSide});
  const inlCerMat = new THREE.MeshStandardMaterial({color:0xe8e2d4, roughness:0.7, metalness:0.05});
  const inlQuartzMat = new THREE.MeshStandardMaterial({color:0xdde8ea, roughness:0.15,
    metalness:0, transparent:true, opacity:0.45, side:THREE.DoubleSide});   // кварцевое стекло
  const inlCopperMat = metalMat(0xb8622e, {roughness:0.5, metalness:0.5});  // медные жилы
  const inlTubeMat = metalMat(0x39434f, {roughness:0.6});                   // тёмный кабель-канал

  /* ============ 1) ПЕЧЬ-ДЕСОРБЕР ПО ПАТЕНТУ US10078071B2 ============
      ПЕРЕСТРОЕНО 1.7.0. Патент US10078071B2 (USDA, Alborn & Willms,
      «Technique for thermal desorption analyses of thermo labile volatile
      compounds») использует как десорбционную печь ОБОГРЕВАЕМЫЙ ИНЖЕКТОР
      split/splitless: алюминиевый нагревательный блок с ВЕРТИКАЛЬНЫМ
      стеклянным лайнером, сверху — септум-гайка (проба / фильтр Tenax
      опускается в лайнер), сбоку — вход газа-носителя He и сброс (split
      vent), снизу — гайка колонки с ЛАТУННОЙ теплопроводящей вставкой (поз.
      25/38 патента). Здесь:
        · горизонтальный Al-блок Ø24 × 21 мм в кожухе — нагревательный блок
          инжектора; в нём патронный нагреватель (снизу) и термопара K;
        · вертикальный лайнер Ø5,7 мм проходит сквозь верх блока и кожуха
          в головку (шахту) с септум-гайкой;
        · дно лайнера сидит в латунном седле-вставке; из седла канал
          поворачивает на 90° и по оси уходит НАЗАД к натекателю.
      Крио-ловушка патента (поз. 18) не ставится: её задача — фокусировать
      пробу перед ГХ-колонкой, а квадруполь получает поток прямо через
      натекатель (10⁻¹ → 10⁻⁴ Торр). */
  currentPart = "evaporationFurnace";
  const evapR = srcCapiR*2.6;                     // наружный радиус блока (≈1,20 ун)
  const evapLen = chamberLen*0.62;                // длина блока (≈2,14 ун)
  const evapBoreR = srcCapiR*0.62;                // наружный радиус лайнера
  const inlBack = evapLen*0.55;
  const evapZc = zSourceCenter - chamberLen*1.55 - inlBack;
  const evapBackZ = evapZc - evapLen/2;           // задний торец (к натекателю)
  const evapFrontZ = evapZc + evapLen/2;          // передний торец (электрика)
  const insulR = evapR*1.22, insulLen = evapLen + evapR*0.28;
  const insulBackZ = evapZc - insulLen/2;
  /* ось лайнера = начало осевого выходного канала (канал натекателя
     начинается на evapZc + 0.20·L) — поворот 90° происходит в седле */
  const portZ = evapZc;                            // 1.8.3: по центру кожуха — бобышка не выходит за торцы
  const portR = srcCapiR*1.05;                    // радиус головки инжектора
  const shaftLowY = insulR;                       // низ головки — на вершине кожуха
  const shaftH = evapR*1.35;                      // высота головки
  const blockMat = metalMat(0xb4b9bf, {roughness:0.5, metalness:0.6, side:THREE.DoubleSide,
    emissive:0x2a1206, emissiveIntensity:0.15});   // Al-блок (полость условно — для разреза)
  const brassMat = metalMat(0xc9a84a, {roughness:0.35, metalness:0.85, side:THREE.DoubleSide});
  /* обечайка блока — ПОЛАЯ, чтобы в разрезе были видны лайнер, седло,
     канал, нагреватель и термопара */
  const evap = new THREE.Mesh(
    new THREE.CylinderGeometry(evapR, evapR, evapLen, 36, 1, true), blockMat);
  evap.rotation.x = Math.PI/2;
  evap.position.z = evapZc;
  evap.castShadow = true;
  assemblyGroup.add(evap);
  const evapEndThk = evapR*0.14;
  const evapEndIn = evapFrontZ - evapEndThk;
  /* электрика — на ПЕРЕДНЕМ торце (вне газового тракта): термопара
     верх-право, два вывода патронного нагревателя — один над другим */
  const tcR = evapBoreR*0.16;
  const tcAng = Math.PI*0.12;
  const feedRr = evapBoreR*1.75;
  const tcPos = new THREE.Vector3(Math.cos(tcAng)*feedRr, Math.sin(tcAng)*feedRr, evapFrontZ);
  const htrY = -evapR*0.58, htrR = 4.00*MM/2;    // патронный нагреватель Ø4 мм
  const leadPos = [new THREE.Vector3(0, htrY - htrR*0.62, evapFrontZ),
                   new THREE.Vector3(0, htrY + htrR*0.62, evapFrontZ)];
  /* задняя крышка: отверстие только под выходной канал */
  const backCap = holedPlate(evapR*1.02, [{x:0, y:0, r:srcCapiR*0.55}], evapEndThk, blockMat, 32);
  backCap.position.z = evapBackZ;
  assemblyGroup.add(backCap);
  /* передняя крышка: ГЛУХАЯ по газу. 1.33: посадочные места — по размерам деталей:
     отверстие Ø1,44 мм под резьбовой хвостовик гермоввода термопары (раньше Ø1,19 мм, а
     керамическая втулка Ø1,19…1,38 мм лежала на кромке) и прямоугольный вырез 3,4 × 5,8 мм
     под керамическую розетку нагревателя (раньше — два отверстия Ø0,91 мм под изоляторы
     Ø1,26 мм: изоляторы «наезжали» на металл крышки). */
  const qxRRect = (p, cx, cy, hx, hy, r)=>{
    p.moveTo(cx - hx + r, cy - hy); p.lineTo(cx + hx - r, cy - hy); p.absarc(cx + hx - r, cy - hy + r, r, -Math.PI/2, 0, false);
    p.lineTo(cx + hx, cy + hy - r); p.absarc(cx + hx - r, cy + hy - r, r, 0, Math.PI/2, false);
    p.lineTo(cx - hx + r, cy + hy); p.absarc(cx - hx + r, cy + hy - r, r, Math.PI/2, Math.PI, false);
    p.lineTo(cx - hx, cy - hy + r); p.absarc(cx - hx + r, cy - hy + r, r, Math.PI, Math.PI*1.5, false); return p; };
  const frontCap = (()=>{ const sh = new THREE.Shape(); sh.absarc(0, 0, evapR*0.99, 0, Math.PI*2, false);
    const tcHole = new THREE.Path(); tcHole.absarc(tcPos.x, tcPos.y, 0.072, 0, Math.PI*2, true); sh.holes.push(tcHole);
    sh.holes.push(qxRRect(new THREE.Path(), 0, htrY, 0.17, 0.29, 0.08));
    return new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth: evapEndThk, bevelEnabled: false, curveSegments: 32}), blockMat); })();
  frontCap.userData.feature = 'furnaceFrontCap';
  frontCap.position.z = evapEndIn;
  assemblyGroup.add(frontCap);
  /* ПАТРОННЫЙ НАГРЕВАТЕЛЬ (QX-H40, специальное исполнение Ø4×16 мм, 24 В/40 Вт): вставлен в
     глухое гнездо блока с переднего торца, проходит ПОД седлом лайнера;
     оба вывода — на переднем торце. Светится при нагреве в анимации. */
  const nichromeMat = metalMat(0xb7795a, {roughness:0.45, metalness:0.7,
    emissive:0x3a1004, emissiveIntensity:0.35});
  const htrZ1 = evapEndIn, htrZ0 = htrZ1 - 16*MM;
  window.QXHeaterGeometry={part:"QX-H40",diameterMm:4,lengthMm:16,pocketDiameterMm:4.068168,availableDepthMm:(evapEndIn-evapBackZ-evapEndThk-evapLen*.04)/MM,powerW:40,supplyV:24};
    {
      QXConnections.cartridge(assemblyGroup,htrY,htrZ0,htrZ1,nichromeMat,holedPlate);
    /* гнездо (гильза) нагревателя в блоке — тонкая стенка вокруг патрона */
    const pocket = new THREE.Mesh(
      new THREE.CylinderGeometry(4.068168*MM/2, 4.068168*MM/2, htrZ1 - htrZ0, 20, 1, true), boreMatShared);
    pocket.rotation.x = Math.PI/2;
    pocket.position.set(0, htrY, (htrZ0 + htrZ1)/2);
    pocket.userData.hollowBox = true;
    assemblyGroup.add(pocket);
  }
  /* ЛАТУННОЕ СЕДЛО-ВСТАВКА (поз. 38 патента, функция гайки колонки 25):
     в него упирается дно лайнера; внутри — вертикальный канал вниз до оси
     и поворот 90° в осевой выходной канал к натекателю. */
  const linerR = evapBoreR, linerWall = evapBoreR*0.20;
  const seatY0 = -evapR*0.26, seatY1 = evapBoreR*0.55;
  const seatR = linerR*1.18;
  {
    const seat = new THREE.Mesh(
      new THREE.CylinderGeometry(seatR, seatR, seatY1 - seatY0, 24, 1, true), brassMat);
    seat.position.set(0, (seatY0 + seatY1)/2, portZ);
    seat.userData.hollowBox = true;
    assemblyGroup.add(seat);
    const seatBot = new THREE.Mesh(new THREE.CircleGeometry(seatR, 24), brassMat);
    seatBot.rotation.x = Math.PI/2;
    seatBot.position.set(0, seatY0, portZ);
    assemblyGroup.add(seatBot);
    const seatTop = new THREE.Mesh(new THREE.RingGeometry(evapBoreR*0.45, seatR, 24), brassMat);
    seatTop.rotation.x = -Math.PI/2;
    seatTop.position.set(0, seatY1, portZ);
    assemblyGroup.add(seatTop);
    /* золотое уплотнение дна лайнера (как в инжекторе split/splitless) */
    const gold = new THREE.Mesh(new THREE.TorusGeometry(linerR*0.80, linerR*0.09, 8, 24),
      metalMat(0xd4a017, {roughness:0.25, metalness:0.95}));
    gold.rotation.x = Math.PI/2;
    gold.position.set(0, seatY1 + linerR*0.06, portZ);
    assemblyGroup.add(gold);
    /* вертикальный канал седла: от дна лайнера вниз до оси выходного канала */
    const vb = new THREE.Mesh(
      new THREE.CylinderGeometry(evapBoreR*0.45, evapBoreR*0.45, seatY1 + srcCapiR*0.30, 16, 1, true), boreMatShared);
    vb.position.set(0, (seatY1 - srcCapiR*0.30)/2, portZ);
    vb.userData.hollowBox = true;
    assemblyGroup.add(vb);
  }
  /* СТЕКЛЯННЫЙ ЛАЙНЕР (деактивированный кварц): от седла через верх
     блока и кожуха в головку, до септума. Внизу — пробка кварцевой ваты
     (на ней лежит фильтр Tenax / кювета). */
  const linerY0 = seatY1 + linerR*0.12;
  const linerY1 = shaftLowY + shaftH - portR*0.35;
  {
    const lw = new THREE.Mesh(
      new THREE.CylinderGeometry(linerR, linerR, linerY1 - linerY0, 24, 1, true), inlQuartzMat);
    lw.position.set(0, (linerY0 + linerY1)/2, portZ);
    assemblyGroup.add(lw);
    [linerY0, linerY1].forEach(yy=>{
      const lr = new THREE.Mesh(new THREE.RingGeometry(linerR - linerWall, linerR, 24), inlQuartzMat);
      lr.rotation.x = -Math.PI/2;
      lr.position.set(0, yy, portZ);
      assemblyGroup.add(lr);
    });
    const wool = new THREE.Mesh(
      new THREE.CylinderGeometry(linerR - linerWall*1.05, linerR - linerWall*1.05, linerR*0.55, 16),
      new THREE.MeshStandardMaterial({color:0xf4f4ee, roughness:1, metalness:0, transparent:true, opacity:0.75}));
    wool.position.set(0, linerY0 + linerR*0.32, portZ);
    assemblyGroup.add(wool);
    /* графитовое O-кольцо лайнера в головке */
    const lo = new THREE.Mesh(new THREE.TorusGeometry(linerR*1.06, linerR*0.10, 8, 24),
      new THREE.MeshStandardMaterial({color:0x22252a, roughness:0.9}));
    lo.rotation.x = Math.PI/2;
    lo.position.set(0, linerY1 - portR*0.25, portZ);
    assemblyGroup.add(lo);
    /* проходные втулки лайнера в обечайке блока и в кожухе */
    [evapR, insulR].forEach(rr=>{
      const bush = new THREE.Mesh(new THREE.CylinderGeometry(linerR*1.30, linerR*1.30, evapR*0.08, 18, 1, true), inlSteelMat);
      bush.position.set(0, rr - evapR*0.01, portZ);
      assemblyGroup.add(bush);
    });
  }
    // Герметичный спай, два термоэлектрода в гильзе и раздельные обжимы компенсационной пары.
    const tcBendZ=evapFrontZ+evapR*.62,tcBendR=.22,tcRunZ=tcBendZ+tcBendR;
    const tcPlugEnd=QXConnections.thermocouple(assemblyGroup,{tcPos,tcR,front:evapFrontZ,
      inner:evapFrontZ-evapLen*.20-evapEndThk,tcBendZ,tcBendR,
      sleeve:tcPos.x+tcBendR+.22,runZ:tcRunZ,steel:inlSteelMat});
  yield 26.33;
  /* 1.33: ВЫВОДЫ НАГРЕВАТЕЛЯ — керамический двухконтактный разъём вместо двух латунных шпилек с
     кольцевыми наконечниками. Розетка (стеатит) стоит в прямоугольном вырезе крышки с зазором
     0,15 мм и упирается буртиком в торец; её контакты — продолжение выводов патрона (шаг 2,48 мм).
     Вилка (PPS со стекловолокном) надета на розетку; провода выходят из неё СООСНО, через
     колпачки-разгрузки цвета жилы, и только затем плавно поворачивают к своим полосам.
     Прежде провод подходил к лепестку наконечника сбоку, а нижняя шпилька с изолятором проходила
     сквозь плиту кожуха и уплотнение (их проём спереди теперь шире — см. кожух). */
  const sockMat = new THREE.MeshStandardMaterial({color:0xeee6d6, roughness:0.45, metalness:0.0});
  const plugMat = new THREE.MeshStandardMaterial({color:0x2b2f33, roughness:0.55, metalness:0.05});
    const plugZ0=evapFrontZ+.06,plugL=.20;
    QXConnections.heaterPlug(assemblyGroup,{htrY,evapEndIn,evapFrontZ,plugZ0,plugL,qxRRect,sockMat,plugMat});
  for(const sx of [-1, 1]) for(let k = 0; k < 3; k++){
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.025), plugMat);              // рифление захвата
    rib.position.set(sx*0.195, htrY, plugZ0 + 0.06 + k*0.05); assemblyGroup.add(rib); }
  /* [0] нагрев − (нижний вывод, чёрный), [1] нагрев + (верхний, красный): из колпачка провод идёт
     прямо 1,5 мм, затем поворачивает; d — отступ скругления (у красного 3,3 мм, у чёрного 6,0 мм),
     поэтому ходы по x лежат в разных плоскостях z */
  const heaterWires = [{y: leadPos[0].y, col: 0x26292d, gland: 0, L: 2, d: 0.60}, {y: leadPos[1].y, col: 0xa8241c, gland: 1, L: 1, d: 0.33}];
    heaterWires.forEach(w=>{w.start=new THREE.Vector3(0,w.y,plugZ0+plugL);});
  /* ИЗОЛЯЦИОННЫЙ КОЖУХ: труба с ВОЗДУШНЫМ зазором. ИСПРАВЛЕНО (двойные
     стенки торцов): плиты кожуха стоят СНАРУЖИ плит печи с осевым ЗАЗОРОМ
     0.05·L, зазор заполнен керамическим уплотнением (узкое кольцо) —
     тела не пересекаются, стык читается как фланцевое соединение. */
  const insul = new THREE.Mesh(
    new THREE.CylinderGeometry(insulR, insulR, insulLen, 28, 1, true), inlCerMat);
  insul.rotation.x = Math.PI/2;
  insul.position.z = evapZc;
  assemblyGroup.add(insul);
  [-1, 1].forEach(sd=>{
    /* ИСПРАВЛЕНО 1.6.8: плиты кожуха и печи раньше перекрывались по Z, а
       «уплотнение» было СПЛОШНЫМ диском r=1,02R — глухо перекрывало кварц,
       выход к натекателю и вводы. Теперь: плита печи | зазор 0,04R,
       заполненный КОЛЬЦЕВЫМ уплотнением | плита кожуха 0,10R. Проём плит
       кожуха r=0,62R пропускает втулку натекателя (сзади) и вводы (спереди). */
    const sealZ = sd < 0 ? evapBackZ - evapR*0.04 : evapFrontZ;
    const icZ = sd < 0 ? evapBackZ - evapR*0.14 : evapFrontZ + evapR*0.04;
    /* 1.33: спереди проём плиты кожуха и уплотнения шире (0,90·R и 0,92·R): разъём нагревателя
       и гермоввод термопары стоят на открытом торце крышки, а не проходят сквозь кольца */
    const icIn = sd < 0 ? evapR*0.62 : evapR*0.90, sealIn = sd < 0 ? evapR*0.66 : evapR*0.92;
    const insulCap = annulusPlate(icIn, insulR*1.05, evapR*0.10, inlSteelMat, 32);
    insulCap.position.z = icZ;
    assemblyGroup.add(insulCap);
    const seal = annulusPlate(sealIn, evapR*1.0, evapR*0.04, inlCerMat, 24);
    seal.position.z = sealZ;
    assemblyGroup.add(seal);
    /* болтовое кольцо по плите кожуха — стяжка «кожух-печь» */
    assemblyGroup.add(boltRing(
      new THREE.Vector3(0, 0, sd < 0 ? icZ - evapR*0.05 + 0.003 : icZ + evapR*0.10), new THREE.Vector3(0,0,1),   /* 1.38: головки на плите, а не наполовину в ней */
      (evapR*0.62 + insulR*1.05)/2 + evapR*0.06, 8, evapR*0.05, evapR*0.10, boltMat, sd < 0 ? Math.PI/8 : 0));   /* 1.40: заднее кольцо повернуто на 22,5° — верхний болт не попадает в рукоятку натекателя */
  });
  /* (1.6.8) убраны два «светящихся нихромовых» кольца на обечайке: они лежали
     ВНУТРИ теплоизоляции (r=1,03R < r_кожуха=1,22R) и физически не нужны.
     Снаружи кожуха — два стяжных бандажа из нержавеющей ленты. */
  [-0.34, 0.34].forEach(frac=>{
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(insulR*1.012, insulR*1.012, evapLen*0.06, 32, 1, true), inlSteelMat);
    band.rotation.x = Math.PI/2;
    band.position.z = evapZc + frac*evapLen;
    assemblyGroup.add(band);
  });

  yield 26.67;
  /* ============ 2) ПОРТ-ШАХТА: ЕДИНСТВЕННЫЙ ввод пробы (тв/ж/газ) ============
     Вертикальный патрубок над печью. Внутри — КАПИЛЛЯР-СПУСК до кварцевой
     трубки. Сверху — СЕПТУМ-ГАЙКА С КАНАЛОМ: жидкость/газ вводятся шприцем
     сквозь мембрану; твёрдая проба — свинчивается узел, шток с кюветой
     проходит ТЕМ ЖЕ каналом (шток тоньше канала). ИСПРАВЛЕНО: гайка была
     сплошной и шток протыкал металл; теперь в ступице — сквозная
     цилиндрическая расточка Ø 0,6·portR (видна сверху). Шприц в ПОКОЕ
      УБРАН (лежит в лотке на раме) — по клику появляется, впрыскивает,
      уходит: два тела больше не висят в одной оси. */
  currentPart = "inletPort";
  /* шахта: коническая обечайка (снизу шире) + буртики */
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(portR, portR*1.1, shaftH - portR*0.1, 32, 1, true), inlSteelMat);
  shaft.position.set(0, shaftLowY + (shaftH - portR*0.1)/2, portZ);   // низ — на кожухе (в бобышке)
  assemblyGroup.add(shaft);
  [1].forEach(sd=>{
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(portR*(sd ? 1.0 : 1.1), portR*0.10, 10, 28), inlSteelMat);
    rim.rotation.x = Math.PI/2;
    rim.position.set(0, shaftLowY + shaftH*sd - portR*0.1*(1-sd), portZ);
    assemblyGroup.add(rim);
  });
  /* 1.8.2: СЕДЛОВАЯ БОБЫШКА — повторяет цилиндр кожуха печи (низ лежит на
     поверхности y = sqrt(R² − x²)), верх — эквидистанта; в отверстие
     бобышки входит шахта. По периметру — тонкие кольцевые сварные швы
     (бобышка–кожух и шахта–бобышка). Ничего не врезается в кожух. */
  const sdR = insulR, sdIn = portR*1.1, sdOut = portR*1.85, sdT = portR*0.30;
  const surfY = x => Math.sqrt(Math.max(0, sdR*sdR - x*x));
  const sdPos = [], sdNrm = [];
  const NA = 56, NR = 5;
  const P = (r, a, top)=>{ const x = r*Math.cos(a), z = r*Math.sin(a);
    const y = surfY(x) + (top ? sdT : 0.002); return [x, y, z]; };
  const pushTri = (a, b, c, n)=>{ [a,b,c].forEach(v=>{ sdPos.push(v[0], v[1], v[2] + portZ); sdNrm.push(n[0], n[1], n[2]); }); };
  for(let i=0;i<NA;i++){
    const a0 = i/NA*Math.PI*2, a1 = (i+1)/NA*Math.PI*2;
    for(let j=0;j<NR;j++){
      const r0 = sdIn + (sdOut - sdIn)*j/NR, r1 = sdIn + (sdOut - sdIn)*(j+1)/NR;
      [true, false].forEach(top=>{
        const A0 = P(r0,a0,top), A1 = P(r0,a1,top), B0 = P(r1,a0,top), B1 = P(r1,a1,top);
        const xm = (A0[0]+B1[0])/2, n = top ? [xm/sdR, surfY(xm)/sdR, 0] : [-xm/sdR, -surfY(xm)/sdR, 0];
        if(top){ pushTri(A0, B1, B0, n); pushTri(A0, A1, B1, n); }
        else   { pushTri(A0, B0, B1, n); pushTri(A0, B1, A1, n); }
      });
    }
    [[sdIn, -1], [sdOut, 1]].forEach(([r, sg])=>{
      const L0 = P(r,a0,false), L1 = P(r,a1,false), U0 = P(r,a0,true), U1 = P(r,a1,true);
      const am = (a0+a1)/2, n = [sg*Math.cos(am), 0, sg*Math.sin(am)];
      if(sg > 0){ pushTri(L0, U0, U1, n); pushTri(L0, U1, L1, n); }
      else      { pushTri(L0, U1, U0, n); pushTri(L0, L1, U1, n); }
    });
  }
  const sdGeo = new THREE.BufferGeometry();
  sdGeo.setAttribute("position", new THREE.Float32BufferAttribute(sdPos, 3));
  sdGeo.setAttribute("normal", new THREE.Float32BufferAttribute(sdNrm, 3));
  sdGeo.computeBoundingSphere();
  const portCollar = new THREE.Mesh(sdGeo, inlSteelMat);
  portCollar.userData.hollowBox = true;
  assemblyGroup.add(portCollar);
  const weldMat = metalMat(0x8d8f93, {roughness:0.75, metalness:0.6});
  const wR = portR*0.045;
  const weldRing = (r, yOff)=>{
    const pts = [];
    for(let i=0;i<72;i++){ const a = i/72*Math.PI*2, x = r*Math.cos(a);
      pts.push(new THREE.Vector3(x, surfY(x) + yOff, portZ + r*Math.sin(a))); }
    const wm = new THREE.Mesh(new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(pts, true, 'centripetal'), 144, wR, 6, true), weldMat);
    assemblyGroup.add(wm);
  };
  weldRing(sdOut + wR*0.55, wR*0.55);             // шов бобышка–кожух
  /* шов шахта–бобышка: шахта входит в бобышку, шов по линии выхода */
  { const pts = [];
    for(let i=0;i<72;i++){ const a = i/72*Math.PI*2, x = sdIn*Math.cos(a);
      const yTop = Math.max(surfY(x) + sdT, shaftLowY);
      pts.push(new THREE.Vector3((sdIn - portR*0.02 + wR*0.55)*Math.cos(a), yTop + wR*0.55, portZ + (sdIn - portR*0.02 + wR*0.55)*Math.sin(a))); }
    assemblyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(pts, true, 'centripetal'), 144, wR, 6, true), weldMat)); }
  /* СЕПТУМ-ГАЙКА: ступица с расточкой (holedPlate — настоящее отверстие),
     мембрана в глубине расточки. Шток кюветы (Ø 0,25·portR) проходит
     свободно; игла шприца — тем более. */
  const septHubR = portR*1.15, septHubH = portR*0.9;
  const septBoreR = portR*0.62;                   // расточка под шток/иглу
  const septBase = holedPlate(septHubR,
    [{x:0, y:0, r:septBoreR}], septHubH*0.9, nutMat, 18);   // 1.32: высота гайки до торца шахты — верх гайки прежний
  septBase.rotation.x = -Math.PI/2;               // плита горизонтальна
  septBase.position.set(0, shaftLowY + shaftH - portR*0.1, portZ);   // 1.32: низ гайки — на торце шахты
  assemblyGroup.add(septBase);
  const sept = new THREE.Mesh(                    // мембрана в расточке
    new THREE.CylinderGeometry(septBoreR*1.04, septBoreR*1.04, portR*0.22, 16),
    new THREE.MeshStandardMaterial({color:0xc9302c, roughness:0.9, metalness:0}));
  sept.position.set(0, shaftLowY + shaftH - portR*0.1 + septHubH*0.62, portZ);
  assemblyGroup.add(sept);
  /* ШПРИЦ (анимационный, в покое СКРЫТ): игла + цилиндр. Появляется по
     клику в фазе «ввод жидкости/газа», вводится сквозь мембрану, уходит. */
  const needleMat = metalMat(0xc9d2da, {roughness:0.2, metalness:0.9});
  const syringe=new THREE.Group(),syringePlunger=new THREE.Group(),needleLength=2.5,barrelBottom=2.56,barrelLength=1.8,barrelOuter=.23;
  const needle=annulusPlate(.015,.025,needleLength,needleMat,24);needle.rotation.x=-Math.PI/2;syringe.add(needle);
  const syringeHub=annulusPlate(.026,.11,.08,needleMat,24);
  syringeHub.rotation.x=-Math.PI/2;syringeHub.position.y=needleLength-.08;syringe.add(syringeHub);
  const glassMat=new THREE.MeshStandardMaterial({color:0xe8f0f2,roughness:.12,transparent:true,opacity:.30,side:THREE.DoubleSide,depthWrite:false});
  const syringeBarrels=[],pistonHeads=[],sampleColumns=[];
  for(const bore of [.05,.15]){
    const variant=new THREE.Group();
    const barrel=annulusPlate(bore,barrelOuter,barrelLength,glassMat.clone(),36);
    barrel.rotation.x=-Math.PI/2;barrel.position.y=barrelBottom;variant.add(barrel);
    const profile=[[.015,0],[.11,0],[barrelOuter,.06],[bore,.06],[.015,0]];
    const nozzle=new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),48),needleMat);
    nozzle.position.y=needleLength;variant.add(nozzle);
    const columnGeometry=new THREE.CylinderGeometry(bore*.98,bore*.98,1,32);
    columnGeometry.translate(0,.5,0);
    const column=new THREE.Mesh(columnGeometry,new THREE.MeshStandardMaterial({color:bore===.05?0x299bc1:0xabcbd4,transparent:true,opacity:bore===.05?.78:.25,depthWrite:false}));
    column.position.y=barrelBottom;column.scale.y=barrelLength-.13;variant.add(column);
    sampleColumns.push(column);
    syringe.add(variant);syringeBarrels.push(variant);
    const piston=new THREE.Mesh(new THREE.CylinderGeometry(bore*.97,bore*.97,.06,24),new THREE.MeshStandardMaterial({color:0xeee8d9,roughness:.6}));
    syringePlunger.add(piston);pistonHeads.push(piston);
  }
  for(let j=1;j<6;j++){const tick=new THREE.Mesh(new THREE.TorusGeometry(barrelOuter+.002,.004,6,32),needleMat);tick.rotation.x=Math.PI/2;tick.position.y=barrelBottom+j*barrelLength/6;syringe.add(tick);}
  const flangeShape=new THREE.Shape();
  flangeShape.moveTo(-.18,-.24);flangeShape.lineTo(.18,-.24);
  flangeShape.absarc(.18,0,.24,-Math.PI/2,Math.PI/2,false);
  flangeShape.lineTo(-.18,.24);flangeShape.absarc(-.18,0,.24,Math.PI/2,Math.PI*1.5,false);
  const boreHole=new THREE.Path();boreHole.absarc(0,0,.158,0,2*Math.PI,true);flangeShape.holes.push(boreHole);
  const fingers=new THREE.Mesh(new THREE.ExtrudeGeometry(flangeShape,{depth:.075,bevelEnabled:false,curveSegments:36}),needleMat);
  fingers.rotation.x=-Math.PI/2;fingers.position.y=barrelBottom+barrelLength;syringe.add(fingers);
  fingers.userData.feature='syringeFingerFlange';
  const syringeStem=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,1.8,16),needleMat);syringeStem.position.y=.9;syringePlunger.add(syringeStem);
  const thumb=new THREE.Mesh(new THREE.CylinderGeometry(.27,.27,.09,24),needleMat);thumb.position.y=1.84;syringePlunger.add(thumb);syringePlunger.position.y=barrelBottom+barrelLength-.1;syringe.add(syringePlunger);
  syringe.position.set(0,shaftLowY+shaftH+septHubH+1.0,portZ);syringe.visible=false;assemblyGroup.add(syringe);
  const syringeTipWorkY=linerY0+(linerY1-linerY0)*.55;
  /* ГАЗОВЫЕ ПОРТЫ ГОЛОВКИ ИНЖЕКТОРА (по патенту: вход газа-носителя 20
     и сброс split vent). ВХОД He — справа (+X), трубка 1/16" приходит с тройника
     на линии баллона через игольчатый вентиль. СБРОС — назад (−Z): штуцер →
     игольчатый вентиль → угольный фильтр-ловушка с выхлопным отверстием. */
  const gpR = srcCapiR*0.13;                      // трубка 1/16"
  const cinY = shaftLowY + shaftH*0.72;           // высота входа носителя
  const cinX0 = portR*0.98, cinX1 = portR*1.75;   // штуцер входа
  const ventY = shaftLowY + shaftH*0.50;
  const fitMat = metalMat(0xaab3bd, {roughness:0.3, side:THREE.DoubleSide});
  {
    const cin = new THREE.Mesh(new THREE.CylinderGeometry(gpR*1.6, gpR*1.6, cinX1 - cinX0, 12, 1, true), fitMat);
    cin.rotation.z = Math.PI/2;
    cin.position.set((cinX0 + cinX1)/2, cinY, portZ);
    cin.userData.hollowBox = true;
    assemblyGroup.add(cin);
    assemblyGroup.add(hexNutB(new THREE.Vector3(cinX1 - gpR*1.2, cinY, portZ),
      new THREE.Vector3(1,0,0), gpR*4.2, gpR*2.4, nutMat, 0.079375));   // 1.35: канал под трубку 1/16″
    /* канал носителя в стенке головки — до кольцевого зазора вокруг лайнера */
    const cch = new THREE.Mesh(new THREE.CylinderGeometry(gpR*0.7, gpR*0.7, cinX0 - linerR*1.05, 10, 1, true), boreMatShared);
    cch.rotation.z = Math.PI/2;
    cch.position.set((cinX0 + linerR*1.05)/2, cinY, portZ);
    cch.userData.hollowBox = true;
    assemblyGroup.add(cch);
  }
  {
    const vZ0 = portZ - portR*0.98, vZ1 = portZ - portR*1.75;
    const vst = new THREE.Mesh(new THREE.CylinderGeometry(gpR*1.6, gpR*1.6, vZ0 - vZ1, 12, 1, true), fitMat);
    vst.rotation.x = Math.PI/2;
    vst.position.set(0, ventY, (vZ0 + vZ1)/2);
    vst.userData.hollowBox = true;
    assemblyGroup.add(vst);
    const vch = new THREE.Mesh(new THREE.CylinderGeometry(gpR*0.7, gpR*0.7, vZ0 - (portZ - linerR*1.05), 10, 1, true), boreMatShared);
    vch.rotation.x = Math.PI/2;
    vch.position.set(0, ventY, (vZ0 + portZ - linerR*1.05)/2);
    vch.userData.hollowBox = true;
    assemblyGroup.add(vch);
    /* игольчатый вентиль сброса: корпус + шпиндель вверх + рифлёная ручка */
    const nvZ = vZ1 - gpR*3.0;
    const nvB = new THREE.Mesh(new THREE.BoxGeometry(gpR*4.4, gpR*4.4, gpR*6.0), fitMat);
    nvB.position.set(0, ventY, nvZ);
    nvB.userData.hollowBox = true;
    assemblyGroup.add(nvB);
    const nvS = new THREE.Mesh(new THREE.CylinderGeometry(gpR*0.9, gpR*0.9, gpR*4.0, 10), fitMat);
    nvS.position.set(0, ventY + gpR*4.2, nvZ);
    assemblyGroup.add(nvS);
    const nvK = new THREE.Mesh(new THREE.CylinderGeometry(gpR*2.4, gpR*2.4, gpR*2.0, 16),
      metalMat(0x1b2027, {roughness:0.6}));
    nvK.position.set(0, ventY + gpR*7.0, nvZ);
    assemblyGroup.add(nvK);
    /* угольный фильтр-ловушка (чёрный патрон), короткий патрубок между */
    const pZ0 = nvZ - gpR*3.0, pZ1 = pZ0 - gpR*3.0;
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(gpR, gpR, pZ0 - pZ1, 10), fitMat);
    pipe.rotation.x = Math.PI/2;
    pipe.position.set(0, ventY, (pZ0 + pZ1)/2);
    assemblyGroup.add(pipe);
    const trapL = gpR*11, trapR = gpR*3.2;
    const trap = new THREE.Mesh(new THREE.CylinderGeometry(trapR, trapR, trapL, 18, 1, true),
      new THREE.MeshStandardMaterial({color:0x202428, roughness:0.7, side:THREE.DoubleSide}));
    trap.rotation.x = Math.PI/2;
    trap.position.set(0, ventY, pZ1 - trapL/2);
    trap.userData.hollowBox = true;
    assemblyGroup.add(trap);
    [pZ1, pZ1 - trapL].forEach((zz, k)=>{
      const cap = holedPlate(trapR*1.05, [{x:0, y:0, r:gpR*(k ? 0.6 : 1.0)}], gpR*1.0, fitMat, 18);
      cap.position.set(0, ventY, k ? zz - gpR*1.0 : zz - gpR*0.5);
      assemblyGroup.add(cap);
    });
  }
  /* ШТОК С КЮВЕТОЙ (твёрдая проба): в покое над шахтой, при анимации
     опускается сквозь расточку септум-гайки в кварцевую трубку. */
  /* ИСПРАВЛЕНО 1.6.8: кювета Ø1,1·r_кв × 1,3·r_кв на y=−0,4·r_кв ПРОТЫКАЛА
     кварц (дно на −1,21·r_кв при просвете 0,78·r_кв). Теперь — платиновый
     тигель-«чашечка» r=0,40, h=0,90 (габарит по диагонали 0,6·r_кв), центр
     на оси трубки; проходит и через боковой отвод (r=0,62·r_кв). */
  const crucR = evapBoreR*0.40;                   // радиус кюветы (меньше канала!)
  const crucLen = evapBoreR*0.90;
  const crucHomeY = shaftLowY + shaftH + evapR*0.55;   // покой: над гайкой
  const crucWorkY = linerY0 + linerR*0.60 + crucLen/2 + crucR*0.3;   // работа: тигель в лайнере над ватой
  const crucTravel = new THREE.Group();           // анимируемый узел
  const rodR=crucR*.28,rodBottom=crucLen/2-.025,rodLength=shaftLowY+shaftH+septHubH+.5-crucWorkY-rodBottom;
  const loadRod=new THREE.Mesh(new THREE.CylinderGeometry(rodR,rodR,rodLength,20),metalMat(0x7d8b99,{roughness:.4}));loadRod.position.y=rodBottom+rodLength/2;crucTravel.add(loadRod);
  const cupMat=metalMat(0xd8d8d8,{roughness:.3,metalness:.8,side:THREE.DoubleSide});
  const cruc=annulusPlate(crucR-.025,crucR,crucLen-.03,cupMat,32);cruc.rotation.x=-Math.PI/2;cruc.position.y=-crucLen/2+.03;crucTravel.add(cruc);
  const floor=new THREE.Mesh(new THREE.CylinderGeometry(crucR,crucR,.03,32),cupMat);floor.position.y=-crucLen/2+.015;crucTravel.add(floor);
  const bridge=new THREE.Mesh(new THREE.BoxGeometry(crucR*1.9,.04,.045),cupMat);bridge.position.y=crucLen/2;crucTravel.add(bridge);
  const specimen=new THREE.Mesh(new THREE.SphereGeometry(crucR*.45,16,12),metalMat(0x817256,{metalness:0,roughness:.9}));specimen.position.y=-crucLen/2+.03+crucR*.45;crucTravel.add(specimen);
  const rodKnob=new THREE.Mesh(new THREE.CylinderGeometry(crucR*1.15,crucR*1.15,.25,24),nutMat);rodKnob.position.y=rodBottom+rodLength+.1;crucTravel.add(rodKnob);
  const rodSeal=annulusPlate(rodR*1.05,septBoreR*1.04,portR*.22,sept.material,32);rodSeal.rotation.x=-Math.PI/2;rodSeal.position.set(0,sept.position.y-portR*.11,portZ);rodSeal.visible=false;assemblyGroup.add(rodSeal);
  window.QXLoadingGeometry={cupOuterDiameterMm:crucR*2/MM,cupInnerDiameterMm:(crucR-.025)*2/MM,cupBottomMm:.03/MM,rodLengthMm:rodLength/MM,rodDiameterMm:rodR*2/MM,rodHandleLoadedYmm:(crucWorkY+rodBottom+rodLength)/MM,portTopYmm:(shaftLowY+shaftH+septHubH)/MM,needleOuterMm:.05/MM,needleBoreMm:.03/MM,needleLengthMm:needleLength/MM,needleTipWorkYmm:syringeTipWorkY/MM,barrelBottomWorkYmm:(syringeTipWorkY+barrelBottom)/MM,liquidBoreMm:1,gasBoreMm:3};
  crucTravel.position.set(0, crucHomeY, portZ);
  crucTravel.visible = false;      // в покое шток с тиглем снят (появляется при вводе твёрдой пробы)
  assemblyGroup.add(crucTravel);

  yield 27.0;
  /* ============ 3) НАТЕКАТЕЛЬ-ДРОССЕЛЬ сразу за задним торцом печи ============
     Соосная втулка надевается на заднюю плиту печи. Внутри — капиллярная
     ДИАФРАГМА (истинное отверстие МЕНЬШЕ проходящего канала — ИСПРАВЛЕНО:
     раньше канал протыкал шайбы). Маховичок-штурвал сверху. СБОКУ —
      штуцер KF подачи ГАЗА (обвод печи). Из заднего торца — КОЛЕНО вверх
      к обогреваемому переходу. */
  currentPart = "leakValve";
  const leakR = srcCapiR*1.55, leakLen = chamberLen*0.34;
  const tlTubeR = 6.35*MM/2;
  const leakZ1 = evapBackZ + srcOv;               // стык «печь → натекатель»
  const leakZc = leakZ1 - leakLen/2;
  /* 1.43: НАТЕКАТЕЛЬ — Swagelok SS-4BMG по каталогу изготовителя (MS-01-23, с. 4): корпус 25,4 × 25,4 × 26,9 мм с концами под
     обжимные фитинги 1/4″ (62,5 мм по гайкам), шестигранник крышки, резьба и гайка под панель, гильза со шкалой и микрометрическая
     рукоятка Ø25,9 мм; высота от основания 133 мм, ось трубок — 14,2 мм над основанием (построитель QXPurchased.bm).
     До 1.43 узел был соосной втулкой Ø15,8 × 29,5 мм на задней плите печи с двумя дроссельными шайбами и рукояткой сбоку:
     на каталожный клапан она не походила ни формой, ни размерами. Теперь из задней плиты печи выходит приварная втулка с
     патрубком 1/4″ (кварцевый канал кончается в её расточке), патрубок обжат во входном фитинге клапана, из выходного
     фитинга идёт трубка обогреваемого перехода. Внутренний канал клапана (седло Ø1,4 мм) — функциональная реконструкция. */
  const zLf = leakZ1 - 0.022, leakBoreIn = 0.62, zBush = insulBackZ - 0.45;
  const BMV = window.QXPurchased.bm({name: 'leakValve', steel: inlSteelMat});
  const bmZ0 = zBush - 0.75, bmZc = bmZ0 - BMV.half, bmZ1 = bmZc - BMV.half;     // торцы гаек (62,5 мм) и центр клапана
  { const C = window.QXCSG, zS = bmZc + BMV.tubeEnd;                              // торец патрубка — в гнезде входного фитинга
    const bush = C.mesh('qx143-leakBush', ()=>C.lathe([[leakBoreIn, zLf],[leakR, zLf],[leakR, zBush],[tlTubeR, zBush],[tlTubeR, zS],[tlTubeR*0.72, zS],[tlTubeR*0.72, zBush + .30],[leakBoreIn, zBush + .30]], 64, [0,0,0], 'z'), inlSteelMat);
    bush.userData.feature = 'leakValveInletBushing'; bush.userData.bore = tlTubeR*0.72; bush.userData.hollowBox = true; assemblyGroup.add(bush);
    const weld = new THREE.Mesh(new THREE.TorusGeometry(leakR + .03, .045, 10, 64), metalMat(0x8d8f93, {roughness:0.75, metalness:0.6}));
    weld.position.z = insulBackZ - .015; weld.userData.feature = 'leakValveWeld'; assemblyGroup.add(weld);
    BMV.group.position.set(0, 0, bmZc); assemblyGroup.add(BMV.group);
    window.QXLeakValveGeometry = Object.assign({centerMm: [0, 0, bmZc/MM], stubLengthMm: (zBush - zS)/MM, bushingRearMm: zBush/MM}, BMV.dims); }
  /* кварцевый КАНАЛ печи кончается в расточке втулки (0,2 мм до её задней стенки) */
  const leakChannelR = Math.min(srcCapiR*0.50, 0.20);   /* 1.43: Ø4 мм — под седлом лайнера (низ седла y = 2,04 мм) остаётся зазор; раньше канал Ø4,6 входил в седло на 0,26 мм */
  const quartzEnd = zBush + 0.32;
  const channelLen = quartzEnd - (evapZc + evapLen*0.2);
  const channel = new THREE.Mesh(
    new THREE.CylinderGeometry(leakChannelR, leakChannelR, Math.abs(channelLen), 16, 1, true),
    inlQuartzMat);
  channel.rotation.x = Math.PI/2;
  channel.position.z = (quartzEnd + evapZc + evapLen*0.2)/2;
  assemblyGroup.add(channel);
  /* УДАЛЁН (1.7.1) боковой KF-штуцер «обвода печи»: в схеме US10078071B2 газ-носитель
     идёт ТОЛЬКО через головку инжектора; газовая проба вводится газоплотным
     шприцем через септум. Константы оставлены как опорная геометрия трассы. */
  const kfR = srcCapiR*0.52;
  const kfLen = srcCapiR*0.9;
  const kfX = leakR + kfLen/2 - srcOv;
  yield 27.33;
  /* ============ 4) ОБОГРЕВАЕМЫЙ ДУГОВОЙ ПЕРЕХОД к камере источника ============
     От ЗАДНЕГО торца натекателя колено поднимается вверх и дугой (в стороне
     x≈−1,9, МИМО порт-шахты) идёт вперёд к задней крышке КАМЕРЫ ИСТОЧНИКА.
     Это нагретая линия (US-типа transfer line): ГИБКАЯ гофрированная труба
     в кольцевой рубашке с рёбрами нагрева, оканчивается ГЕРМОВВОДОМ-
     штуцером в ТРЕТЬЕ отверстие задней крышки камеры (верх-лево).
     Пар после натекателя идёт по ней в ионизатор — тракт замкнут. */
  currentPart = "transferLine";
  // tlTubeR задан по трубке 1/4 дюйма; стенка0,889мм.              // труба перехода (чуть шире канала)
  /* осевая линия перехода: колено от заднего торца натекателя вверх и дугой.
     ИСПРАВЛЕНО (стык с камерой): раньше последняя прямая подходила к крышке
     под ~28° к её нормали, жила тракта кончалась РОВНО на наружной плоскости
     крышки (не заходя внутрь), а воротник штуцера внутренним радиусом
     0.42·r_отверстия оставлял вокруг трубы кольцевую щель — пар «улетал в
     никуда» мимо штуцера. Теперь хвост кривой ВЫРОВНЕН ПО ОСИ Z (вход в
     крышку строго по нормали, как у настоящего гермоввода) и ПРОДОЛЖЕН
     сквозь крышку в объём камеры: штуцерный хвостовик сидит в отверстии
     с перекрытием, тракт замкнут до самого ионизатора. */
  const tlInXY0 = new THREE.Vector3(-chamberR*0.44, chamberR*0.42, 0);
  /* крышка занимает по Z: [srcCapZ−srcCapThk … srcCapZ] — srcCapZ это ВНУТРЕННЯЯ
     плоскость. Наружная: srcCapZ−srcCapThk. Хвостовик штуцера входит в отверстие
     и выходит внутрь камеры на srcCapZ+srcOv — тракт замкнут до ионизатора. */
  const tlOutZ = srcCapZ - srcCapThk;             // наружная плоскость крышки
  /* ПЕРЕТРАССИРОВАНО 1.8.1: переход идёт В ЦЕНТРАЛЬНЫЙ ВХОДНОЙ КАПИЛЛЯР камеры
     (раньше — в боковое отверстие крышки, и капилляр оставался пустым).
     Трасса: выход натекателя → отвод влево ЗА задним торцом (не по кожуху) →
     прямой участок вдоль борта печи с зазором ≥ 2 мм от кожуха → плавный
     S-изгиб ПЕРЕД передним торцом печи → соосный ввод в капилляр через
     переходной обжимной штуцер. */
  const capiZ0b = srcCapZ + chamberLen*0.05 - chamberLen*0.5;   // наружный срез капилляра
  const tlSideX = -(insulR + tlTubeR*2.0 + 0.22);
  const tlSideY = 0.45;
  // DH: span 102 mm. Planar return; R=23 mm rear, R=14.5 mm front.
  const valveX=-4.6,valveY=0,valveZ=-33.35;
  const qxPts=[],qxPut=(x,z)=>qxPts.push(new THREE.Vector3(x,0,z));
  const qxLine=(a,b)=>{const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.08);for(let i=0;i<=n;i++)qxPut(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n);};
  const qxArc=(cx,cz,r,a,b)=>{const n=Math.ceil(Math.abs(b-a)*r/.04);for(let i=1;i<=n;i++){const t=a+(b-a)*i/n;qxPut(cx+r*Math.cos(t),cz+r*Math.sin(t));}};
  const qxRear=Math.min(valveZ-5.1,bmZ1-2.1),qxFront=valveZ+5.1,qxBend=1.45,qxReturn=1.75;   /* 1.43: за гайкой клапана SS-4BMG до начала гиба — прямой участок 21 мм */
  qxLine([0,bmZc-BMV.tubeEnd+.1],[0,qxRear]);
  qxArc(-2.3,qxRear,2.3,0,-Math.PI);
  qxLine([valveX,qxRear],[valveX,qxFront]);
  qxArc(valveX+qxReturn,qxFront,qxReturn,Math.PI,Math.PI/2);
  qxLine([valveX+qxReturn,qxFront+qxReturn],[-qxBend,qxFront+qxReturn]);
  qxArc(-qxBend,qxFront+qxReturn+qxBend,qxBend,-Math.PI/2,0);
  qxLine([0,qxFront+qxReturn+qxBend],[0,capiZ0b+.35]);
  const tlCurve=new THREE.CatmullRomCurve3(qxPts.filter((v,i,a)=>i===0||v.distanceTo(a[i-1])>1e-7),false,'centripetal');
  /* ============ 4a) 1.40: ТРАКТ ПЕРЕХОДА A ПОДЕТАЛЬНО ============
     До 1.40 трубка проходила насквозь через «клапан» (брусок с цилиндром), рубашка была пустой оболочкой, концевые
     «фланцы» с болтами ни к чему не крепились, штуцер у капилляра был открытым шестигранником с плоскими кольцами,
     клапан стоял на седле с зазором 1,5 мм. Теперь по ходу пробы:
       · выход натекателя — крышка с резьбовой бобышкой (узел натекателя); в неё ввёрнут прямой штуцер 1/4″ (хвостовик,
         шестигранник, ниппель с конусом 24°), накидная гайка, переднее и заднее обжимные кольца — разъёмное соединение;
       · трубка 316L Ø6,35 × 0,889 мм — полое тело с торцами; на ней спираль нагревателя, изоляция из стекловолокна,
         оболочка и силиконовые торцевые манжеты — тела вращения вокруг изогнутой оси трубки;
       · горячий клапан DH — корпус с каналами, седлом и полостью мембраны (одно тело, QXCSG), мембрана, крышка на
         четырёх винтах M4, пневмопривод NC (корпус со штуцером воздуха M5, поршень со штоком и кольцом, пружина,
         крышка); патрубки 1/4″ сварены с трубкой встык (орбитальные швы);
       · крепление клапана: четыре винта M5 снизу через седло в резьбу корпуса; седло приварено к стойке, стойка — к
         основанию; основание притянуто двумя винтами M5 к лонжерону рамы;
       · у камеры источника трубка входит в расточку капилляра на 3,5 мм и обварена угловым швом (сварка в раструб).
     Внутренности клапана — функциональная реконструкция по каталожным размерам, не заводская CAD. */
  const CS = window.QXCSG;
  if(tlCurve.updateArcLengths){ tlCurve.arcLengthDivisions = 4000; tlCurve.updateArcLengths(); }
  const tlL = tlCurve.getLength(), tlRo = tlTubeR, tlRi = tlTubeR*0.72;
  const tlMat = metalMat(0x9aa5b1, {roughness:0.4}), insMat = new THREE.MeshStandardMaterial({color:0xd8d0bc, roughness:0.92, metalness:0}),
    shMat = metalMat(0x8c6a4a, {roughness:0.5, metalness:0.55}), bootMat = new THREE.MeshStandardMaterial({color:0x2a2e33, roughness:0.78, metalness:0.05}),
    htrMat = metalMat(0x8f8a83, {roughness:0.5}), tlWeldMat = metalMat(0x8d949b, {roughness:0.82, metalness:0.55}),
    valveMat = metalMat(0x8a98a3, {metalness:0.8, roughness:0.4}), actMat = metalMat(0xb9c2ca, {metalness:0.85, roughness:0.25}),
    tlFitMat = metalMat(0xa7b0b8, {roughness:0.35}), diaMat = metalMat(0xc2c8cd, {metalness:0.9, roughness:0.2}),
    oringMat = new THREE.MeshStandardMaterial({color:0x15171a, roughness:0.85}), tlSpringMat = metalMat(0xa3acb5, {roughness:0.28, metalness:0.92});
  const put = (m, feat, extra)=>{ m.userData.feature = feat; if(extra) Object.assign(m.userData, extra); assemblyGroup.add(m); return m; };
  const hexPts = af=>{ const R = af/Math.sqrt(3), p = []; for(let k=0;k<6;k++){ const a = k*Math.PI/3 + Math.PI/6; p.push([R*Math.cos(a), R*Math.sin(a)]); } return p; };
  /* головка винта с внутренним шестигранником: ось — локальная z, опорная плоскость z = 0, шестигранник на торце z = h */
  const socketHead = (r, h, af, mat)=>CS.mesh('qx140-sh-' + r + '-' + h + '-' + af, ()=>CS.cylinder([0,0,0],[0,0,h], r, 24).subtract(CS.prism(hexPts(af), h*0.45, h + 0.01)), mat);

  /* ---------- ось тракта: длина дуги, кадры, точки по месту ---------- */
  const frameAtS = s=>{ const u = Math.max(0, Math.min(1, s/tlL)), p = tlCurve.getPointAt(u), t = tlCurve.getTangentAt(u).normalize(),
    n = new THREE.Vector3(0, 1, 0), b = new THREE.Vector3().crossVectors(t, n).normalize(); return {p, t, n, b}; };   /* ось лежит в плоскости y = 0 — нормаль кадра (0, 1, 0) постоянна */
  const uNear = P=>{ let best = 0, bd = 1e9; for(let i=0;i<=8000;i++){ const u = i/8000, d = tlCurve.getPointAt(u).distanceToSquared(P); if(d < bd){ bd = d; best = u; } }
    let lo = Math.max(0, best - 1/8000), hi = Math.min(1, best + 1/8000);
    for(let k=0;k<50;k++){ const a = lo + (hi - lo)/3, b = hi - (hi - lo)/3; if(tlCurve.getPointAt(a).distanceToSquared(P) < tlCurve.getPointAt(b).distanceToSquared(P)) hi = b; else lo = a; }
    return (lo + hi)/2; };
  /* узлы разбиения по длине: кольцо сечения через каждые ~3° поворота оси (на прямых — только концы) */
  const tlBreaks = (()=>{ const out = []; let acc = 0, tp = tlCurve.getTangentAt(0); const N = Math.ceil(tlL/0.02);
    for(let i=1;i<N;i++){ const s = tlL*i/N, t = tlCurve.getTangentAt(s/tlL); acc += Math.acos(Math.max(-1, Math.min(1, t.dot(tp)))); tp = t; if(acc > 0.05){ out.push(s); acc = 0; } }
    return out; })();
  const stepsOf = (s0, s1)=>{ const lo = Math.min(s0, s1), hi = Math.max(s0, s1), arr = [lo, ...tlBreaks.filter(s=>s > lo + 1e-4 && s < hi - 1e-4), hi]; return s1 >= s0 ? arr : arr.reverse(); };
  /* тело вращения вокруг изогнутой оси: замкнутый контур [[r, s], …] (s — длина дуги оси); замкнутая сетка, нормали наружу */
  function sweepAlong(profile, mat, seg, phase){
    seg = seg || 32; phase = phase || 0;
    const pr = profile.slice(); if(pr.length > 2 && pr[0][0] === pr[pr.length-1][0] && pr[0][1] === pr[pr.length-1][1]) pr.pop();
    let area = 0; for(let i=0;i<pr.length;i++){ const [r0, s0] = pr[i], [r1, s1] = pr[(i+1)%pr.length]; area += s0*r1 - s1*r0; }
    const sg = area > 0 ? 1 : -1, pos = [], nrm = [], fc = new Map();
    const F = s=>{ const k = s.toFixed(7); let f = fc.get(k); if(!f){ f = frameAtS(s); fc.set(k, f); } return f; };
    const P = (f, r, a)=>f.p.clone().addScaledVector(f.n, r*Math.cos(a)).addScaledVector(f.b, r*Math.sin(a));
    for(let i=0;i<pr.length;i++){
      const [r0, s0] = pr[i], [r1, s1] = pr[(i+1)%pr.length]; if(r0 < 1e-9 && r1 < 1e-9) continue;
      const L = Math.hypot(r1 - r0, s1 - s0) || 1, ns = sg*(r1 - r0)/L, nr = -sg*(s1 - s0)/L;
      const ss = Math.abs(s1 - s0) < 1e-9 ? [s0, s1] : stepsOf(s0, s1), rAt = s=>Math.abs(s1 - s0) < 1e-9 ? null : r0 + (r1 - r0)*(s - s0)/(s1 - s0);
      for(let j=0;j + 1<ss.length;j++){
        const sa = ss[j], sb = ss[j+1], ra = rAt(sa) ?? (j === 0 ? r0 : r1), rb = rAt(sb) ?? r1, fa = F(sa), fb = F(sb);
        const N = (f, a)=>f.t.clone().multiplyScalar(ns).addScaledVector(f.n, nr*Math.cos(a)).addScaledVector(f.b, nr*Math.sin(a)).normalize();
        for(let k=0;k<seg;k++){
          const a0 = phase + k/seg*Math.PI*2, a1 = phase + (k + 1)/seg*Math.PI*2, q = [[P(fa, ra, a0), N(fa, a0)], [P(fb, rb, a0), N(fb, a0)], [P(fb, rb, a1), N(fb, a1)], [P(fa, ra, a1), N(fa, a1)]];
          for(const [x, y, z] of [[0,1,2],[0,2,3]]){ const A = q[x][0], B = q[y][0], C = q[z][0];
            if(A.distanceToSquared(B) < 1e-14 || B.distanceToSquared(C) < 1e-14 || A.distanceToSquared(C) < 1e-14) continue;
            for(const w of [q[x], q[y], q[z]]){ pos.push(w[0].x, w[0].y, w[0].z); nrm.push(w[1].x, w[1].y, w[1].z); } }
        }
      }
    }
    /* обход треугольников — по наружной нормали */
    let vote = 0; for(let i=0;i<pos.length;i+=9){ const ax = pos[i], ay = pos[i+1], az = pos[i+2], ux = pos[i+3]-ax, uy = pos[i+4]-ay, uz = pos[i+5]-az, vx = pos[i+6]-ax, vy = pos[i+7]-ay, vz = pos[i+8]-az;
      const gx = uy*vz - uz*vy, gy = uz*vx - ux*vz, gz = ux*vy - uy*vx; vote += Math.sign(gx*(nrm[i]+nrm[i+3]+nrm[i+6]) + gy*(nrm[i+1]+nrm[i+4]+nrm[i+7]) + gz*(nrm[i+2]+nrm[i+5]+nrm[i+8])); }
    if(vote < 0) for(let i=0;i<pos.length;i+=9) for(let k=0;k<3;k++){ let t = pos[i+3+k]; pos[i+3+k] = pos[i+6+k]; pos[i+6+k] = t; t = nrm[i+3+k]; nrm[i+3+k] = nrm[i+6+k]; nrm[i+6+k] = t; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    if(typeof g.tri === 'function') for(let i=0;i<pos.length/3;i+=3) g.tri(i, i+1, i+2);
    if(g.computeBoundingSphere) g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.userData.closedSweep = true; return m;
  }
  /* обогрев участка [sA, sB]: манжеты на концах, изоляция и оболочка между ними, спираль под изоляцией */
  function heatedRun(sA, sB, roSh, tag){
    const riIns = 0.382, roIns = roSh - 0.035, riSh = roSh - 0.033, roB = roSh + 0.05, rT = tlRo + 0.002;
    const rear=tag==='Rear';
    const start=rear?sA:sB,dir=rear?1:-1;
    put(sweepAlong([[rT,start],[roB,start],[roB,start+dir*.40],[roSh+.002,start+dir*.40],
      [roSh+.002,start+dir*.10],[rT,start+dir*.10]],bootMat,40),'transferBoot'+tag);
    const collar=rear?sB:sA;
    put(sweepAlong([[roSh+.002,collar-dir*.10],[roB,collar-dir*.10],[roB,collar-dir*.40],
      [roSh+.002,collar-dir*.40]],bootMat,40),'transferSleeve'+tag);
    const sa=sA+(rear?.102:.367),sb=sB-(rear?.367:.102);
    put(sweepAlong([[riIns,sa],[roIns,sa],[roIns,sb],[riIns,sb]],insMat,40),'transferInsulation'+tag);
    put(sweepAlong([[riSh, sA + 0.102], [roSh, sA + 0.102], [roSh, sB - 0.102], [riSh, sB - 0.102]], shMat, 48), 'transferSheath' + tag, {sheathR: roSh, hollowBox: true});
    QXConnections.traceHeater(assemblyGroup,{sA,sB,tag,roSh,frameAtS,htrMat,bootMat,holedPlate});
    return {sA, sB, roSh};
  }

  /* ---------- 1) выход натекателя: трубка обжата в выходном фитинге клапана SS-4BMG (гайка и кольца — в узле клапана) ---------- */
  const zNutB = bmZ1, zT0 = tlCurve.getPointAt(0).z, sOfZ = z=>zT0 - z;   // на первом прямом участке (ось −z)
  yield 27.67;
  /* 1.43: горячий клапан DH по габаритному чертежу изготовителя (построитель QXPurchased.dh): высота 102 мм, патрубки 3/8″ под
     сварку встык (57,2 мм по торцам) и переходы на трубку 1/4″; до 1.43 размеры 102 и 57,2 мм были перепутаны местами */
  // Поле маркировки оставляем с тыльной стороны пневмопривода, вне трассы воздуха.
  const DHV = window.QXPurchased.dh({labelTurn:Math.PI,flowSide:-1,body: valveMat, act: actMat, fit: tlFitMat, dia: diaMat, oring: oringMat, spring: tlSpringMat, weld: tlWeldMat, tubeR: tlRo, tubeRi: tlRi});

  /* ---------- 2) трубка: задняя ветвь (штуцер → клапан) и передняя (клапан → капилляр) ---------- */
  const stubIn = new THREE.Vector3(valveX, valveY, valveZ - DHV.zTube), stubOut = new THREE.Vector3(valveX, valveY, valveZ + DHV.zTube);
  const uIn = uNear(stubIn), uOut = uNear(stubOut), sFit = sOfZ(bmZc - BMV.tubeEnd), sIn = uIn*tlL, sOut = uOut*tlL;
  const sCap = uNear(new THREE.Vector3(0, 0, capiZ0b))*tlL;
  const tlAxis = (s0, s1)=>{ const n = Math.max(8, Math.ceil((s1 - s0)/0.25)), out = []; for(let i=0;i<=n;i++){ const p = frameAtS(s0 + (s1 - s0)*i/n).p; out.push([p.x, p.y, p.z]); } return out; };   /* 1.40: ось трубки — для аудита полостей (__qxHollow) */
  put(sweepAlong([[tlRi, sFit], [tlRo, sFit], [tlRo, sIn], [tlRi, sIn]], tlMat, 32), 'transferTube', {bore: {outer: tlRo, inner: tlRi}, centerline: tlAxis(sFit, sIn), branch:'rear'});
  put(sweepAlong([[tlRi, sOut], [tlRo, sOut], [tlRo, tlL], [tlRi, tlL]], tlMat, 32, Math.PI/32), 'transferTube', {bore: {outer: tlRo, inner: tlRi}, centerline: tlAxis(sOut, tlL), branch:'front'});   /* грани повёрнуты на полшага — не параллельны граням расточки капилляра (рябь) */
  const RO_SH_R = tlTubeR*2.0, RO_SH_F = 0.52;   // оболочка: задняя ветвь Ø12,7, передняя Ø10,4 (у переднего торца печи)
  const runR = heatedRun(sOfZ(zNutB - 0.15), sIn - 0.25, RO_SH_R, 'Rear'), runF = heatedRun(sOut + 0.25, sCap - 0.30, RO_SH_F, 'Front');
  QXConnections.traceTerminal(assemblyGroup,valveZ);
  QXConnections.valveAir(assemblyGroup,valveX,valveZ);
  /* сварка в раструб у капилляра: угловой шов по торцу */
  { const w = new THREE.Mesh(new THREE.TorusGeometry(tlRo + 0.02, 0.04, 10, 48), tlWeldMat); w.position.set(0, 0, capiZ0b - 0.02); put(w, 'transferCapillaryWeld'); }

  /* ---------- 3) горячий клапан DH ---------- */
  const vAt = m=>{ m.position.set(valveX, valveY, valveZ); return m; };
  DHV.group.position.set(valveX, valveY, valveZ); assemblyGroup.add(DHV.group);

  /* ---------- 4) крепление клапана: седло, винты M5, стойка, основание на лонжероне ---------- */
  const railAnchorX = -chamberR*.55, railTopY = -(chamberR + hR*.35) + hR*.14, baseTopY = railTopY + .30, saddleBot = valveY + DHV.baseY - 0.300;   /* 1.43: основание корпуса клапана — 11,3 мм под осью патрубков */
  put(vAt(CS.mesh('qx143-dhSaddle', ()=>{ let b = CS.box([0,DHV.baseY-0.151,0],[4.0,0.298,3.6]); for(const [x, z] of DHV.mountHoles) b = b.subtract(CS.cylinder([x,DHV.baseY-0.4,z],[x,DHV.baseY+0.1,z], 0.275, 16)); return b; }, inlSteelMat)), 'hotValveSaddle');
  for(const [x, z] of [[0.898,0.898],[-0.898,0.898],[0.898,-0.898],[-0.898,-0.898]]){
    const h = put(socketHead(0.425, 0.50, 0.40, boltMat), 'hotValveMountScrewHead'); h.rotation.x = Math.PI/2; h.position.set(valveX + x, saddleBot - 0.002, valveZ + z);
    const sh = put(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.80, 16), boltMat), 'hotValveMountScrewShank'); sh.position.set(valveX + x, saddleBot - 0.002 + 0.40, valveZ + z); }
  put(new THREE.Mesh(new THREE.BoxGeometry(0.30, saddleBot - baseTopY, 1.6), inlSteelMat), 'hotValveStand').position.set(valveX, (saddleBot + baseTopY)/2, valveZ);
  for(const [y, up] of [[saddleBot, -1], [baseTopY, 1]]) for(const sx of [-1, 1]){
    const t = new THREE.Shape(); t.moveTo(sx*0.15, y); t.lineTo(sx*0.23, y); t.lineTo(sx*0.15, y + up*0.08); t.closePath();
    const w = new THREE.Mesh(new THREE.ExtrudeGeometry(t, {depth: 1.6, bevelEnabled: false}), tlWeldMat); w.position.set(valveX, 0, valveZ - 0.8); put(w, 'hotValveStandWeld'); }
  const bx0 = valveX - 0.6, bx1 = railAnchorX + 0.6;
  put(CS.mesh('qx140-dhBracket', ()=>{ let b = CS.box([(bx0 + bx1)/2, railTopY + 0.15, valveZ], [bx1 - bx0, 0.30, 2.6]); for(const dz of [-0.6, 0.6]) b = b.subtract(CS.cylinder([railAnchorX, railTopY - 0.1, valveZ + dz],[railAnchorX, railTopY + 0.4, valveZ + dz], 0.275, 16)); return b; }, inlSteelMat), 'hotValveBracket');
  for(const dz of [-0.6, 0.6]){
    const h = put(socketHead(0.425, 0.50, 0.40, boltMat), 'hotValveBracketScrewHead'); h.rotation.x = -Math.PI/2; h.position.set(railAnchorX, baseTopY + 0.002, valveZ + dz);
    const sh = put(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.75, 16), boltMat), 'hotValveBracketScrewShank'); sh.position.set(railAnchorX, baseTopY + 0.002 - 0.375, valveZ + dz); }
  window.QXValveMount = {railAnchorXmm: railAnchorX/MM, railTopYmm: railTopY/MM, cantileverMm: (railAnchorX - valveX)/MM, plateLengthMm: (bx1 - bx0)/MM, plateWidthMm: 26,
    standHeightMm: (saddleBot - baseTopY)/MM, baseContactGapMm: 0, saddleContactGapMm: 0.02, bodyBoreMm: 2*tlRi/MM, actuatorClosed: true, mountingHoles: 4, bracketScrews: 2,
    fasteners: 'M5×8 ISO 4762 ×4 (корпус), M5 ×2 (основание → лонжерон)'};
  window.QXHotValveGeometry = Object.assign({part: "6LVV-DH6BW6-P-C-29938", bodyWidthMm: 31.8, maximumC: 220, centerMm: [valveX/MM, valveY/MM, valveZ/MM], tubeJointSpanMm: 2*DHV.zTube/MM,
    mounting: "M5 ×4 на окружности Ø25,4 мм; кронштейн QX-BV1", endConnections: "3/8″ под сварку встык; переходы на трубку 1/4″", internals: "канал входа → седло → мембрана → полость → канал выхода; пневмопривод NC",
    stockEnvelopeOnly: false, functionalReconstruction: true}, DHV.dims);

  /* ---------- метаданные канала (не изменяют геометрию и не удостоверяют герметичность) ---------- */
  window.QXInletGeometry = {transferBoreMm: 2*tlRi/MM, transferLengthMm: tlL/MM, pumpBoreMm: 2*pumpPortR*0.84/MM, pumpLengthMm: pumpPortLen/MM, bellowsDiameterMm: 2*bellowsR/MM, bellowsLengthMm: bellowsLen/MM};
  if(window.QXNetworkSession) window.QXNetworkSession.invalidate();
  const tlJacketR = RO_SH_R, jacketRanges = [[runR.sA/tlL, runR.sB/tlL], [runF.sA/tlL, runF.sB/tlL]];
  window.QXTransferVisual = {jacketRanges, valveGap: [uIn, uOut], jacketOutsideValve: uIn > jacketRanges[0][1] && uOut < jacketRanges[1][0], foreSheathOuterMm: 2*RO_SH_F/MM, rearSheathOuterMm: 2*RO_SH_R/MM,
    furnaceEnvelope: {radius: insulR, back: insulBackZ, front: insulBackZ + insulLen}};
  const dBox = (p, c, h)=>Math.hypot(Math.max(Math.abs(p.x - c.x) - h.x, 0), Math.max(Math.abs(p.y - c.y) - h.y, 0), Math.max(Math.abs(p.z - c.z) - h.z, 0));
  let bodyClearance = Infinity, standClearance = Infinity;
  for(const [a, b] of jacketRanges) for(let i=0;i<=500;i++){ const p = tlCurve.getPointAt(a + (b - a)*i/500), r = a > uIn ? RO_SH_F + 0.05 : RO_SH_R + 0.05;
    bodyClearance = Math.min(bodyClearance, dBox(p, {x: valveX, y: valveY, z: valveZ}, {x: 1.59, y: 0.8, z: 1.59}) - r);
    standClearance = Math.min(standClearance, dBox(p, {x: valveX, y: (saddleBot + baseTopY)/2, z: valveZ}, {x: 0.15, y: (saddleBot - baseTopY)/2, z: 0.8}) - r); }
  window.QXTransferVisual.minimumBodyClearanceMm = bodyClearance/MM; window.QXTransferVisual.minimumStandClearanceMm = standClearance/MM;

  /* 1.31: опора перехода A упрощена. Было: поперечина, три стойки с седлами и
     стяжками к лонжерону, две ноги с пятами — нагромождение под U-образным изгибом.
     Стало: продолжение лонжерона рамы (консоль за последней стойкой рамы) и ОДНА
     стойка с седловым хомутом в вершине изгиба. Прямые участки держат натекатель и
     кронштейн горячего клапана (он на раме); хомут скользящий — тепловое удлинение
     перехода не нагружает штуцеры. */
  const oldPartA=currentPart;currentPart='aSupport';
  /* 1.32: опора перехода A — все стыки замкнуты и читаются как настоящие соединения
     (раньше стойка стояла со смещением 1,5 мм от оси хомута и наполовину мимо него,
     её низ совпадал с низом подкладки, консоль была уже лонжерона и другого цвета):
       · консоль — продолжение лонжерона ТЕМ ЖЕ профилем 8,85 × 8,4 мм и цветом рамы;
         стык с торцом лонжерона перекрыт двумя боковыми накладками на двух сквозных
         болтах М3 (сверху стык закрывает плита кронштейна горячего клапана);
       · хомут перенесён по изгибу в точку, где ось трубы проходит строго над осью
         консоли; ось хомута — касательная к трубе в этой точке; хомут — кольцо с
         опорной лапкой (одна деталь), внутри — керамический вкладыш Al₂O₃;
       · стойка — квадратная труба 3,5 мм точно под лапкой: сверху входит в лапку, снизу
         стоит на опорной пластине, пластина на консоли притянута четырьмя винтами;
       · торец консоли закрыт заглушкой того же сечения.
     Мешей у опоры по-прежнему не больше восьми (крепёж — один InstancedMesh). */
  const railY0=-(chamberR+hR*.35),rearEnd=qxRear-2.3-.9,frontEnd=zSourceCenter-chamberLen/2-chamberLen*3.0-hR*.3;
  const supFrame=metalMat(0x232a33,{roughness:0.65}),railW=chamberR*0.25,railH=hR*0.28;   // профиль и цвет лонжерона рамы
  const extBeam=new THREE.Mesh(new THREE.BoxGeometry(railW,railH,frontEnd-rearEnd),supFrame);extBeam.position.set(railAnchorX,railY0,(rearEnd+frontEnd)/2);extBeam.userData.feature='aSupportRailExtension';assemblyGroup.add(extBeam);
  const endCap=new THREE.Mesh(new THREE.BoxGeometry(railW+.1,railH+.1,.08),supFrame);endCap.position.set(railAnchorX,railY0,rearEnd-.04);assemblyGroup.add(endCap);
  { const fp=new THREE.InstancedMesh(new THREE.BoxGeometry(.07,.7,1.6),supFrame,2),m4=new THREE.Matrix4();   // боковые накладки стыка
    [-1,1].forEach((s,k)=>{m4.compose(new THREE.Vector3(railAnchorX+s*(railW/2+.035),railY0,frontEnd),new THREE.Quaternion(),new THREE.Vector3(1,1,1));fp.setMatrixAt(k,m4);});
    fp.instanceMatrix.needsUpdate=true;fp.castShadow=true;fp.userData.feature='aSupportRailSplice';assemblyGroup.add(fp); }
  // точка хомута: ось трубы над осью консоли (x = railAnchorX) на участке изгиба
  let tC=0,best=1e9;for(let i=0;i<=4000;i++){const t=i/4000,p=tlCurve.getPointAt(t);if(p.z>rearEnd+3)continue;const d=Math.abs(p.x-railAnchorX);if(d<best){best=d;tC=t;}}
  const cP=tlCurve.getPointAt(tC),cT=tlCurve.getTangentAt(tC);cT.y=0;cT.normalize();
  const cQ=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(cT.x,cT.z));   // локальная z → касательная, y → вверх
  const clampR=tlJacketR+.025,ringR=clampR+.12,footW=.30,footY=-(ringR+.12),cLen=.35;
  const supports=[];
  { const liner=annulusPlate(tlJacketR+.01,clampR+.005,cLen+.02,inlCerMat,48);   // вкладыш заходит в кольцо на 0,05 мм и выступает из торцов на 0,1 мм
    const cs=new THREE.Shape(),yJ=-Math.sqrt(ringR*ringR-footW*footW),aJ=Math.atan2(yJ,footW),aK=Math.atan2(yJ,-footW);
    cs.moveTo(-footW,footY);cs.lineTo(footW,footY);cs.lineTo(footW,yJ);cs.absarc(0,0,ringR,aJ,aK+Math.PI*2,false);cs.lineTo(-footW,footY);
    const ch=new THREE.Path();ch.absarc(0,0,clampR,0,Math.PI*2,true);cs.holes.push(ch);
    const clamp=new THREE.Mesh(new THREE.ExtrudeGeometry(cs,{depth:cLen,bevelEnabled:false,curveSegments:24}),inlSteelMat);clamp.userData.feature='aSupportClamp';
    liner.userData.feature='aSupportClampLiner';for(const m of[liner,clamp]){m.quaternion.copy(cQ);m.position.copy(cP).addScaledVector(cT,-cLen/2-(m===liner?.01:0));assemblyGroup.add(m);}
    const padY=railY0+railH/2,padT=.08,postTop=cP.y+footY+.01,postBottom=padY+padT;
    const post=new THREE.Mesh(new THREE.BoxGeometry(.35,postTop-postBottom,.35),inlSteelMat);post.position.set(railAnchorX,(postTop+postBottom)/2,cP.z);post.userData.feature='aSupportPost';assemblyGroup.add(post);
    const pad=new THREE.Mesh(new THREE.BoxGeometry(.75,padT,.75),inlSteelMat);pad.position.set(railAnchorX,padY+padT/2,cP.z);assemblyGroup.add(pad);
    // крепёж: болты муфты (головки с обеих сторон) и винты опорной пластины
    const hexG=new THREE.CylinderGeometry(.115,.115,.08,6);hexG.rotateY(Math.PI/6);
    const fx=[],m4=new THREE.Matrix4(),one=new THREE.Vector3(1,1,1),qx=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),Math.PI/2),q0=new THREE.Quaternion();
    for(const s of[-1,1])for(const dz of[-.45,.45])fx.push([new THREE.Vector3(railAnchorX+s*(railW/2+.07+.04),railY0,frontEnd+dz),qx]);   // болт + гайка
    for(const dx of[-.27,.27])for(const dz of[-.27,.27])fx.push([new THREE.Vector3(railAnchorX+dx,padY+padT+.04,cP.z+dz),q0]);
    const bolts=new THREE.InstancedMesh(hexG,boltMat,fx.length);fx.forEach(([p,q],k)=>{m4.compose(p,q,one);bolts.setMatrixAt(k,m4);});bolts.instanceMatrix.needsUpdate=true;bolts.castShadow=true;assemblyGroup.add(bolts);
    supports.push({xMm:cP.x/MM,zMm:cP.z/MM,contactGapMm:.25,sliding:true,postOnClampAxis:true});
  }
  window.QXTransferSupport={supports,bendMinimumNominalMm:14.5,thermalExpansionMm:16e-6*tlCurve.getLength()/MM*175,footContactYmm:null,extensionRailContact:true,cantileverMm:(frontEnd-rearEnd)/MM};
  currentPart=oldPartA;

  /* локальные проверки осевой линии и открытых просветов (не испытание герметичности): тракт начинается в канале
     натекателя, кончается в канале капилляра, трубка сходится с патрубками клапана без зазора */
  { const lineStart = tlCurve.getPointAt(0), lineEnd = tlCurve.getPointAt(1), fluidR = tlRi;
    const doseRange = [bmZ1, bmZc].sort((x, y)=>x - y);   /* 1.43: тракт начинается в выходном фитинге клапана SS-4BMG */
    const jointGapMm = Math.max(tlCurve.getPointAt(uIn).distanceTo(stubIn), tlCurve.getPointAt(uOut).distanceTo(stubOut))/MM;
    const checks = {jointGapMm, positiveBore: fluidR > 0 && fluidR < tlTubeR,
      doseConnected: lineStart.z >= doseRange[0] && lineStart.z <= doseRange[1] && Math.hypot(lineStart.x, lineStart.y) + fluidR <= 0.3195,
      capillaryConnected: lineEnd.z >= capiZ0b && lineEnd.z <= srcCapZ + chamberLen*0.05 && Math.hypot(lineEnd.x, lineEnd.y) + fluidR <= srcCapiR - srcCapiWall};
    checks.allValid = checks.positiveBore && checks.doseConnected && checks.capillaryConnected && jointGapMm < 1e-5;
    window.QXInletGeometry.channelChecks = checks; }

  /* 5) СЖАТЫЙ ГЕЛИЙ — узел переделан в ревизии 1.30.
     Путь газа: баллон → баллонный вентиль (верхний маховик, боковой штуцер −X) →
     накидная гайка и входной ниппель редуктора → камера HP → клапан редуктора,
     мембрана и настроечная пружина → камера LP → выходной запорный вентиль →
     компрессионный фитинг → трубка 1/8″ по стойке-опоре → игольчатый дозирующий
     клапан → трубка 1/16″ → штуцер носителя на головке инжектора.
     Лицевая сторона редуктора (ручка, циферблаты) обращена к +Z — к виду «Спереди»
     и к стартовому ракурсу сборки A. Манометры радиального (нижнего) подключения
     ввёрнуты в радиальные порты корпуса на ±42° от вертикали: HP — со стороны входа
     (+X), LP — со стороны выхода (−X), как у серийных лабораторных редукторов.
     Окраска сосуда — коричневая эмаль с белой надписью «ГЕЛИЙ» по окружности
     (цветовая маркировка баллонов для гелия по ГОСТ 949 / ФНП ОРПД).
     Учебная модель: размеры согласованы между собой, но это не паспорт изделия,
     не расчёт на прочность и не инструкция по подключению. */
  const railY=-(chamberR+hR*.35),railXoff=chamberR*.55;
  const legMat=metalMat(0x66727f,{roughness:.5});
  {
  const V3=(x,y,z)=>new THREE.Vector3(x,y,z),AY=V3(0,1,0),AX=V3(1,0,0),AZ=V3(0,0,1);
  // ---- материалы узла (отдельные экземпляры: «рентген» цикла их не путает) ----
  const paintHe=new THREE.MeshStandardMaterial({color:0x5c3b29,roughness:.36,metalness:.32});   // коричневая эмаль
  const paintShoe=new THREE.MeshStandardMaterial({color:0x2a2321,roughness:.6,metalness:.35});
  const brass=metalMat(0xc9a65a,{roughness:.3,metalness:.88});
  const brassDark=metalMat(0xa98a45,{roughness:.42,metalness:.85});
  const chrome=metalMat(0xdfe3e8,{roughness:.14,metalness:.96});
  const satin=metalMat(0xb7bec5,{roughness:.34,metalness:.9});
  const zinc=metalMat(0xa9b1b8,{roughness:.42,metalness:.82});
  const steelPaint=new THREE.MeshStandardMaterial({color:0x34404c,roughness:.55,metalness:.4});  // порошковая окраска стойки
  const blackPl=new THREE.MeshStandardMaterial({color:0x15181c,roughness:.5,metalness:.08});
  const knobPl=new THREE.MeshStandardMaterial({color:0x17191d,roughness:.48,metalness:.08});
  const redEnamel=new THREE.MeshStandardMaterial({color:0xb4261d,roughness:.4,metalness:.32});
  const rubber=new THREE.MeshStandardMaterial({color:0x101113,roughness:.92,metalness:0});
  const ptfe=new THREE.MeshStandardMaterial({color:0xecebe6,roughness:.72,metalness:0});
  const bronze=metalMat(0x9c7748,{roughness:.75,metalness:.6});
  const springMat=metalMat(0xa3acb5,{roughness:.28,metalness:.92});
  const caseMat=new THREE.MeshStandardMaterial({color:0x1d2126,roughness:.42,metalness:.45});
  const chanMat=new THREE.MeshStandardMaterial({color:0x0f1316,roughness:.9,metalness:0});    // газовые каналы в разрезе
  [paintHe,paintShoe,steelPaint,redEnamel,caseMat].forEach(m=>{m.envMap=studioEnvMap;m.envMapIntensity=.55;});
  // ---- элементарные построители ----
  const heObjs=[];
  const own=(o,group,label,offset)=>{o.userData.explodeGroup=group;o.userData.explodeLabel=label;o.userData.explodeOffset=offset;heObjs.push(o);return o;};
  const tagDeep=o=>{o.traverse(n=>{if(n!==o&&n.userData.part===undefined)n.userData.part=o.userData.part;});return o;};
  const mesh=(geo,mat)=>{const m=new THREE.Mesh(geo,mat);m.castShadow=true;return m;};
  const cyl=(r1,r2,h,mat,seg=40,open=false)=>mesh(new THREE.CylinderGeometry(r1,r2,h,seg,1,open),mat);
  const hex=(af,h,mat)=>{const g=new THREE.CylinderGeometry(af/Math.sqrt(3),af/Math.sqrt(3),h,6);g.rotateY(Math.PI/6);return mesh(g,mat);};
  /* 1.35: тела со сквозным каналом boreR (ось — локальная y, центр — середина длины): штуцеры и гайки,
     в которые входят трубки, больше не сплошные */
  const boredB=(shape,h,boreR,mat,seg=24)=>{const p=new THREE.Path();p.absarc(0,0,boreR,0,Math.PI*2,true);shape.holes.push(p);const g=new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:seg});g.rotateX(-Math.PI/2);g.translate(0,-h/2,0);const m=mesh(g,mat);m.userData.bore=boreR;return m;};
  const hexB=(af,h,boreR,mat)=>{const R=af/Math.sqrt(3),s=new THREE.Shape();for(let k=0;k<6;k++){const a=k*Math.PI/3;if(k)s.lineTo(R*Math.cos(a),R*Math.sin(a));else s.moveTo(R,0);}s.closePath();return boredB(s,h,boreR,mat);};
  const cylB=(r,h,boreR,mat,seg=40)=>{const s=new THREE.Shape();s.absarc(0,0,r,0,Math.PI*2,false);return boredB(s,h,boreR,mat,seg);};
  const lathe=(pts,mat,seg=64)=>mesh(new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),seg),mat);
  const along=(m,dir,at)=>{m.quaternion.setFromUnitVectors(AY,dir.clone().normalize());m.position.copy(at);return m;};
  const into=(parent,m,part)=>{m.userData.part=part||currentPart;parent.add(m);return m;};
  const lobedShape=(R,lobes,depth,holeR)=>{const s=new THREE.Shape(),N=lobes*24;for(let i=0;i<=N;i++){const a=i/N*Math.PI*2,r=R-depth*(1-Math.cos(lobes*a))/2;i?s.lineTo(r*Math.cos(a),r*Math.sin(a)):s.moveTo(r*Math.cos(a),r*Math.sin(a));}if(holeR){const h=new THREE.Path();h.absarc(0,0,holeR,0,Math.PI*2,true);s.holes.push(h);}return s;};
  const extr=(shape,depth,mat,bevel)=>mesh(new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:!!bevel,bevelThickness:bevel||0,bevelSize:bevel||0,bevelSegments:2,curveSegments:24}),mat);
  const helix=(R,wire,turns,len,mat)=>{const pts=[];const n=Math.ceil(turns*28);for(let i=0;i<=n;i++){const a=i/n*turns*Math.PI*2;pts.push(V3(R*Math.cos(a),R*Math.sin(a),len*i/n));}return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),n*2,wire,10,false),mat);};
  // трасса трубки: прямые участки + дуги заданного радиуса (как после трубогиба)
  const bentCurve=(corners,bendR)=>{const P=corners.map(c=>c.clone()),out=[P[0].clone()];const line=b=>{const a=out[out.length-1],n=Math.max(1,Math.ceil(a.distanceTo(b)/.12));for(let j=1;j<=n;j++)out.push(a.clone().lerp(b,j/n));};
    for(let k=1;k<P.length-1;k++){const a=P[k-1],b=P[k],c=P[k+1],u=b.clone().sub(a).normalize(),w=c.clone().sub(b).normalize(),th=Math.acos(Math.max(-1,Math.min(1,u.dot(w))));if(th<1e-4){line(b);continue;}const t=Math.min(bendR*Math.tan(th/2),a.distanceTo(b)*.48,b.distanceTo(c)*.48),r=t/Math.tan(th/2),p0=b.clone().addScaledVector(u,-t),p1=b.clone().addScaledVector(w,t);line(p0);const nrm=w.clone().sub(u).normalize(),ctr=b.clone().addScaledVector(nrm,r/Math.cos(th/2)),v0=p0.clone().sub(ctr),v1=p1.clone().sub(ctr),m=Math.max(4,Math.ceil(th*r/.05));for(let j=1;j<=m;j++){const s=j/m,q=v0.clone().multiplyScalar(Math.sin((1-s)*th)).addScaledVector(v1,Math.sin(s*th)).divideScalar(Math.sin(th));out.push(ctr.clone().add(q));}}
    line(P[P.length-1]);return new THREE.CatmullRomCurve3(out.filter((v,i,a)=>!i||v.distanceTo(a[i-1])>1e-6),false,'centripetal');};
  const textCanvas=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);const t=new THREE.CanvasTexture(c);t.anisotropy=8;return t;};

  // ---- геометрия сосуда ----
  const gbFloorY = -(hR + pumpPortLen) - (pumpPortR*2.6)*1.15 - hR*0.30;
  const cylR=5, cylH=36, cylX=43, cylZ=leakZc-leakLen*.3-hR*.85;
  const plateTop=gbFloorY+1.3;                  // плита 5 мм на регулируемых опорах 8 мм
  const gbRestY=gbFloorY+3.3, domeY=gbRestY+cylH;
  const neckR=1.8, neckBoreR=.95, neckTopY=domeY+4.3;
  // Замкнутый профиль: выпуклое днище → обечайка Ø100 → эллиптическое плечо →
  // горловина Ø36 с резьбовым отверстием под хвостовик вентиля → внутренний контур.
  const outer=[];
  for(let i=0;i<=8;i++){const t=i/8*Math.PI/2;outer.push([cylR*Math.sin(t),gbRestY-1.75*Math.cos(t)]);}
  outer.push([cylR,domeY]);
  for(let i=1;i<=12;i++){const ph=i/12*1.104;outer.push([cylR*Math.cos(ph),domeY+2.9*Math.sin(ph)]);}
  outer.push([2.02,domeY+2.73],[1.88,domeY+2.86],[neckR,domeY+3.05],[neckR,neckTopY-.12],[neckR-.05,neckTopY-.03],[neckR-.15,neckTopY]);
  const innerTopPh=Math.acos(neckBoreR/4.7);
  const inner=[[neckBoreR+.07,neckTopY],[neckBoreR,neckTopY-.07]];
  for(let i=0;i<=12;i++){const ph=innerTopPh*(1-i/12);inner.push([4.7*Math.cos(ph),domeY+2.6*Math.sin(ph)]);}
  inner.push([4.7,gbRestY]);
  for(let i=1;i<=8;i++){const t=i/8*Math.PI/2;inner.push([4.7*Math.cos(t),gbRestY-1.45*Math.sin(t)]);}
  yield 28.0;
  currentPart='gasBottleShell';
  const cyl0=new THREE.Mesh(new THREE.LatheGeometry(outer.concat(inner,[outer[0]]).map(v=>new THREE.Vector2(...v)),128),paintHe);
  cyl0.position.set(cylX,0,cylZ);cyl0.castShadow=true;cyl0.userData.feature='heliumPressureVessel';
  own(cyl0,'heVessel','Баллон He: сосуд',[0,0,0]);assemblyGroup.add(cyl0);
  // Башмак: штампованное кольцо, охватывает низ обечайки; баллон стоит на нём, а не на днище.
  const shoe=lathe([[5.02,gbRestY+.78],[5.02,plateTop+.34],[5.1,plateTop+.08],[5.3,plateTop+.002],[5.5,plateTop+.002],[5.44,plateTop+.12],[5.25,plateTop+.4],[5.25,gbRestY+.72],[5.19,gbRestY+.82],[5.02,gbRestY+.78]],paintShoe,112);
  shoe.position.set(cylX,0,cylZ);shoe.userData.feature='cylinderFootRing';own(shoe,'heVessel','Баллон He: сосуд',[0,0,0]);assemblyGroup.add(shoe);
  // Маркировка: белая надпись по окружности (≈1/3 окружности) в верхней части обечайки.
  /* 1.36: трафарет — контуры глифов, навёрнутые на обечайку (QXVectorGlyphs.cylText), а не текстура с alphaTest */
  const label=mesh(window.QXVectorGlyphs.cylText(THREE,'ГЕЛИЙ',{R:cylR+.004,size:1.9,sx:.8,track:.31}),new THREE.MeshStandardMaterial({color:0xf3f1ea,roughness:.5,metalness:0}));
  label.castShadow=false;label.position.set(cylX,domeY-6.2,cylZ);label.userData.feature='heliumStencilMarking';own(label,'heVessel','Баллон He: сосуд',[0,0,0]);assemblyGroup.add(label);
  // Атомы He видны только в разрезе/«рентгене»: сосуд непрозрачен.
  currentPart='gasBottleGas';const heParts=[];
  const heMat=new THREE.MeshStandardMaterial({color:0x9fd0f2,emissive:0x2a6a9e,emissiveIntensity:.45,roughness:.5});
  for(let k=0;k<28;k++){const a=k*2.399963,rr=3.9*Math.sqrt(((k*7)%28+1)/28),yy=gbRestY+.6+(cylH-1.2)*(((k*5)%28+.5)/28);
    const sp=new THREE.Mesh(new THREE.SphereGeometry(.15,12,8),heMat);sp.position.set(cylX+Math.cos(a)*rr,yy,cylZ+Math.sin(a)*rr);own(sp,'heVessel','Баллон He: сосуд',[0,0,0]);assemblyGroup.add(sp);heParts.push({m:sp,a,r:rr,y0:yy,ph:k*1.7});}
  window._qxGasBottle={parts:heParts,top:domeY+1.8,bottom:gbRestY+.4,x:cylX,z:cylZ,flow:0};
  currentPart='gasBottleDome';
  // Кольцо горловины с наружной резьбой под транспортный колпак (колпак снят на время работы).
  const ringY0=domeY+3.12,ringPts=[[neckR+.004,ringY0],[neckR+.30,ringY0],[neckR+.37,ringY0+.07]];
  for(let k=0;k<6;k++){ringPts.push([neckR+.37,ringY0+.12+k*.12],[neckR+.44,ringY0+.18+k*.12]);}
  ringPts.push([neckR+.37,ringY0+.86],[neckR+.30,ringY0+.92],[neckR+.004,ringY0+.92],[neckR+.004,ringY0]);
  const neckRing=lathe(ringPts,paintHe,96);neckRing.position.set(cylX,0,cylZ);neckRing.userData.feature='cylinderNeckRing';own(neckRing,'heVessel','Баллон He: сосуд',[0,0,0]);assemblyGroup.add(neckRing);

  // ---- БАЛЛОННЫЙ ВЕНТИЛЬ (латунь): хвостовик в горловине, корпус, боковой штуцер, мембрана безопасности, сальник, шпиндель, маховик ----
  currentPart='gasCylValve';
  const Yn=neckTopY,yO=Yn+2.45;                 // ось бокового выхода
  const valveG=new THREE.Group();valveG.position.set(cylX,0,cylZ);own(valveG,'heValve','Баллонный вентиль',[0,9,0]);assemblyGroup.add(valveG);
  const vput=(m,x,y,z)=>{m.position.set(x,y,z);return into(valveG,m);};
  const shankBot=domeY+2.75;
  const shank=vput(lathe([[.21,shankBot],[.86,shankBot],[.935,Yn],[.21,Yn],[.21,shankBot]],brass,48),0,0,0);shank.userData.feature='cylinderValveThread';
  for(let k=0;k<9;k++){const yy=shankBot+.12+k*.16;const th=vput(mesh(new THREE.TorusGeometry(.86+.075*(yy-shankBot)/(Yn-shankBot),.022,6,40),brassDark),0,yy,0);th.rotation.x=Math.PI/2;}
  vput(cylB(1.55,.3,.21,brass,48),0,Yn+.15,0).userData.feature='cylinderValveCollar';
  vput(hexB(2.7,.90,.21,brass),0,Yn+.75,0).userData.feature='cylinderValveBase';
  /* 1.40: корпус вентиля — одно тело с полостями: канал Ø4 от хвостовика, камера седла Ø10,4, расточка шпинделя Ø4,6, боковой канал
     Ø3,6 к выходу −X и канал Ø2 к разрывной мембране +X; бобышки выхода и мембраны — заодно с корпусом */
  const vBody=vput(mesh(window.QXCSG.geometry('qx140-heValveBody',()=>{const C=window.QXCSG;return C.lathe([[0,Yn+1.2],[1.32,Yn+1.2],[1.32,Yn+3.45],[1.22,Yn+3.6],[0,Yn+3.6]],64,[0,0,0],'y')
      .union(C.cylinder([-1.0,yO,0],[-2.125,yO,0],.82,40)).union(C.cylinder([1.0,yO,0],[2.025,yO,0],.6,32))
      .subtract(C.cylinder([0,Yn+1.19,0],[0,yO-.34,0],.2,20)).subtract(C.cylinder([0,yO-.352,0],[0,yO+.30,0],.52,32)).subtract(C.cylinder([0,yO+.29,0],[0,Yn+3.61,0],.23,20))
      .subtract(C.cylinder([0,yO,0],[-2.14,yO,0],.18,16)).subtract(C.cylinder([0,yO,0],[2.035,yO,0],.10,12));}),brass),0,0,0);vBody.userData.feature='cylinderShutoffValve';
  // боковой выход −X с наружной резьбой W21,8 (под накидную гайку редуктора)
  const nip=vput(along(cylB(1.04,1.15,.18,brassDark,24),AX,V3(0,0,0)),-2.7,yO,0);nip.userData.hollowBox=true;nip.userData.feature='cylinderValveOutletNipple';
  // предохранительное устройство (разрывная мембрана) +X
  vput(along(hex(1.4,.42,brass),AX,V3(0,0,0)),2.2,yO,0);
  vput(along(cyl(.16,.16,.02,chanMat,16),AX,V3(0,0,0)),2.421,yO,0);
  // От торца корпуса до гайки в крышке помещается кольцо набивки.
  // Набивка опирается на торец и охватывает подвижный шпиндель.
  vput(hexB(2.4,.80,.37,brass),0,Yn+4,0).userData.feature='cylinderValveBonnet';
  vput(cylB(.37,.80,.22,ptfe,24),0,Yn+4,0).userData.feature='cylinderValvePacking';
  vput(hexB(1.4,.5,.28,brassDark),0,Yn+4.65,0).userData.feature='cylinderValveGland';
  const seatHe=vput(annulusPlate(.2,.48,.122,ptfe,32),0,yO-.352,0);
  seatHe.rotation.x=-Math.PI/2;seatHe.userData.feature='cylinderValveSeat';
  const valveLift=new THREE.Group();into(valveG,valveLift);
  const plug=into(valveLift,cyl(.44,.5,.32,brassDark,32));plug.position.set(0,yO-.07,0);
  plug.userData.feature='cylinderValvePlug';
  const wheelY=Yn+5.95,baseY=wheelY-1.395,plugY=yO+.09;
  const spindle=into(valveLift,cyl(.22,.22,baseY-plugY,satin,48));
  spindle.position.y=(baseY+plugY)/2;spindle.userData.feature='cylinderValveSpindle';
  // Маховик снимается с квадрата. От нижнего уступа до шайбы
  // проходит квадрат, выше — круглый конец под гайку.
  const wheel=new THREE.Group();wheel.position.set(0,wheelY,0);into(valveG,wheel);
  const wheelPart=(m,name,y)=>{
    into(wheel,m);m.position.set(0,y,0);
    m.userData.feature='cylinderValve'+name;
    return m;
  };
  wheelPart(cyl(.27,.27,1.325,satin,48),'Shoulder',-(1.395+.07)/2);
  wheelPart(mesh(new THREE.BoxGeometry(.33,.43,.33),satin),'Square',.145);
  wheelPart(cyl(.15,.15,.53,satin,48),'Stud',.625);
  // Центральное отверстие и ступица повторяют одну и ту же фаску.
  // Задаём ровно 48 разных вершин. Повтор начальной точки на шве
  // дуги создавал дополнительную грань при скруглении.
  const rimR=.60,rimN=48,bevel=.07,web=.16;
  const ws=lobedShape(2.0,10,.12,0),socket=new THREE.Path();
  socket.moveTo(rimR,0);
  for(let i=1;i<rimN;i++){
    const a=-2*Math.PI*i/rimN;
    socket.lineTo(rimR*Math.cos(a),rimR*Math.sin(a));
  }
  socket.closePath();ws.holes.push(socket);
  for(let k=0;k<5;k++){const a0=k/5*Math.PI*2+.3,a1=a0+Math.PI*2/5-.6,h=new THREE.Path();h.absarc(0,0,1.55,a0,a1,false);h.absarc(0,0,.8,a1,a0,true);ws.holes.push(h);}
  const wPlate=wheelPart(extr(ws,web,redEnamel,bevel),'WheelWeb',0);
  wPlate.rotation.x=-Math.PI/2;
  const wRim=into(wheel,mesh(new THREE.TorusGeometry(1.74,.15,12,80),redEnamel));wRim.rotation.x=Math.PI/2;wRim.position.y=.08;   // утолщённый обод под пальцы
  wheelPart(mesh(window.QXCSG.geometry('qx148-heWheelHub',()=>{
    const C=window.QXCSG;
    // ExtrudeGeometry с двумя шагами фаски смещает рёбра
    // 48-угольника по нормали. Пересчитываем смещение в радиус.
    const dr=bevel/Math.cos(Math.PI/rimN),mid=rimR-dr*Math.SQRT1_2,h=bevel*Math.SQRT1_2;
    return C.lathe([[0,-bevel],[rimR,-bevel],[mid,-h],[rimR-dr,0],
      [rimR-dr,web],[mid,web+h],[rimR,web+bevel],[.55,.36],[0,.36]],rimN)
      .subtract(C.box([0,.145,0],[.33,.48,.33]));
  }),redEnamel),'WheelHub',0);
  for(let k=0;k<5;k++){const a=k/5*Math.PI*2+.3-.3,rib=mesh(new THREE.BoxGeometry(1.1,.14,.16),redEnamel);rib.position.set(Math.cos(a)*1.15,.2,-Math.sin(a)*1.15);rib.rotation.y=a;into(wheel,rib);}
  wheelPart(cylB(.42,.05,.16,zinc,24),'WheelWasher',.385);
  wheelPart(hexB(.9,.28,.15,zinc),'WheelNut',.55);
  wheel.userData.feature='cylinderValveHandwheel';

  // ---- РЕДУКТОР ----
  yield 28.33;
  currentPart='gasRegulator';
  const regX=cylX-11.0,zP=-.25;                 // центр корпуса; плоскость радиальных портов
  const reg=new THREE.Group();reg.position.set(regX,yO,cylZ);own(reg,'heRegulator','Редуктор давления',[-6,14,2]);assemblyGroup.add(reg);
  const rput=(m,x,y,z)=>{m.position.set(x,y,z);return into(reg,m);};
  const radial=(r,len,ang,r0,mat,seg=32)=>{const d=V3(Math.sin(ang),Math.cos(ang),0);const m=cyl(r,r,len,mat,seg);m.quaternion.setFromUnitVectors(AY,d);m.position.copy(d.clone().multiplyScalar(r0+len/2)).add(V3(0,0,zP));m.userData.hollowBox=true;return into(reg,m);}; // резьбовые порты — полые
  // накидная гайка на штуцере вентиля и входной ниппель
  const unionX=(cylX-3.4)-regX,unionL=1.4;
  /* 1.40: накидная гайка — с буртом под входной ниппель (Ø11,04) и резьбой на выходном ниппеле вентиля (Ø20,84); ниппель доходит до торца
     ниппеля вентиля (уплотнение по торцу), канал Ø3,2 мм, в нём фильтр Ø6 мм */
  const un=rput(mesh(window.QXCSG.geometry('qx148-heUnion',()=>{const C=window.QXCSG,hp=[];for(let k=0;k<6;k++){const a=k*Math.PI/3+Math.PI/6;hp.push([1.5588*Math.cos(a),1.5588*Math.sin(a)]);}
      return C.prism(hp,0,unionL).subtract(C.cylinder([0,0,-.01],[0,0,.067],.552,32)).subtract(C.cylinder([0,0,.066],[0,0,unionL+.01],1.042,48));}),chrome),unionX,0,0);
  un.rotation.y=Math.PI/2;un.userData.feature='regulatorInletUnion';un.userData.hollowBox=true;
  // Входной штуцер с гранями под ключ — одна деталь. По оси
  // оставлены уступ под фильтр и бурт под накидную гайку.
  const inl=rput(mesh(window.QXCSG.geometry('qx148-heStem',()=>{
    const C=window.QXCSG;
    return C.lathe([[0,3.40],[.55,3.40],[.55,unionX-.19],[.62,unionX-.19],
      [.67,unionX-.12],[.62,unionX-.05],[.55,unionX-.05],[.55,unionX+.066],
      [.70,unionX+.066],[.70,unionX+.125],[0,unionX+.125]],32,[0,0,0],'x')
      .union(C.cylinder([3.57,0,0],[4.15,0,0],1.7/Math.sqrt(3),6))
      .subtract(C.cylinder([3.39,0,0],[3.99,0,0],.16,16))
      .subtract(C.cylinder([3.975,0,0],[unionX+.14,0,0],.30,32));
  }),chrome),0,0,0);
  inl.userData.feature='regulatorHPInlet';inl.userData.bore=.16;inl.userData.hollowBox=true;
  const fl=rput(along(cyl(.3,.3,.75,bronze,32),AX,V3(0,0,0)),4.35,0,0);
  fl.userData.feature='regulatorInletFilter';fl.userData.porous='спечённая бронза: газ проходит сквозь поры';
  // корпус: кованая латунь с хромом, ось по Z
  /* 1.40: корпус — одно тело (QXCSG): камера HP Ø11 под клапаном, гнездо седла, камера LP Ø49 под мембраной; радиальные бобышки
     заодно с корпусом; каналы Ø3,2: вход и манометр HP — в камеру HP, выход, манометр LP и предохранительный — через вертикальные
     сверления Ø2,8 в камеру LP; резьбовые гнёзда штуцеров. До 1.40 внутренние детали стояли в сплошном металле. */
  const gaugeAng=42*Math.PI/180;
  const body=rput(mesh(window.QXCSG.geometry('qx140-heRegBody',()=>{const C=window.QXCSG,dir=a=>[Math.sin(a),Math.cos(a)],rad=(a,r0,r1,rr,seg,z)=>{const [dx,dy]=dir(a),zz=z===undefined?zP:z;return C.cylinder([dx*r0,dy*r0,zz],[dx*r1,dy*r1,zz],rr,seg||24);};
      let b=C.lathe([[0,-1.75],[1.2,-1.72],[2.2,-1.6],[2.75,-1.42],[2.98,-1.16],[3.02,-.9],[3.02,.86],[2.95,1.04],[2.72,1.12],[0,1.12]],72,[0,0,0],'z');
      for(const [a,rr,len,z] of [[Math.PI/2,.82,.85,0],[-Math.PI/2,.82,.85],[gaugeAng,.64,.85],[-gaugeAng,.64,.85],[Math.PI,.55,.72]])b=b.union(rad(a,2.5,2.72+len,rr,40,z));   /* бобышка входа — на оси ниппеля (z = 0), остальные — в плоскости портов zP */
      b=b.subtract(C.cylinder([0,0,.45],[0,0,1.13],2.45,72)).subtract(C.cylinder([0,0,-1.252],[0,0,.30],.55,32)).subtract(C.cylinder([0,0,.29],[0,0,.451],.52,32));
      b=b.subtract(rad(Math.PI/2,.4,3.58,.16,16,0));b=b.subtract(rad(gaugeAng,.4,3.58,.16,16));
      for(const [a,rr,r1] of [[-Math.PI/2,.16,3.58],[-gaugeAng,.16,3.58],[Math.PI,.10,3.45]]){const [dx,dy]=dir(a);b=b.subtract(rad(a,1.06,r1,rr,16)).subtract(C.cylinder([dx*1.2,dy*1.2,zP-rr],[dx*1.2,dy*1.2,.5],.14,16));}
      b=b.subtract(rad(Math.PI/2,3.40,3.58,.552,32,0));                                                  // гнездо входного ниппеля (соосно ниппелю, до 1.40 — на 2,5 мм ниже)
      for(const a of [gaugeAng,-gaugeAng])b=b.subtract(rad(a,3.30,3.58,.342,24));                       // резьба штуцеров манометров
      b=b.subtract(rad(-Math.PI/2,3.40,3.58,.602,32));                                                   // гнездо выходного патрубка
      return b;}),chrome),0,0,0);body.userData.feature='regulatorBody';body.userData.hollowBox=true;
  { const d=V3(0,-1,0);const rv=hex(1.1,.42,chrome);along(rv,d,V3(0,-3.66,zP));into(reg,rv);const cap=cyl(.42,.36,.36,chrome,24);along(cap,d,V3(0,-4.05,zP));into(reg,cap);for(let k=0;k<4;k++){const a=k*Math.PI/2+Math.PI/4,h=cyl(.07,.07,.02,chanMat,10);h.quaternion.setFromUnitVectors(AY,V3(Math.cos(a),0,Math.sin(a)));h.position.set(Math.cos(a)*.4,-4.0,zP+Math.sin(a)*.4);into(reg,h);} }
  // крышка пружинной камеры: накатанное кольцо + конус + резьбовая втулка
  /* 1.40: крышка — юбка Ø60,8 на корпусе (зазор 0,2 мм), торец прижимает мембрану по кромке; камера пружины Ø26, резьба винта M7 */
  const bonnet=rput(mesh(window.QXCSG.geometry('qx140-heRegBonnet',()=>{const C=window.QXCSG;return C.lathe([[3.04,.90],[3.14,.90],[3.14,1.62],[3.02,1.7],[2.58,1.78],[2.22,2.55],[1.78,3.45],[1.36,3.88],[1.02,3.94],[1.02,4.34],[0,4.34],[0,1.174],[3.04,1.174]],72,[0,0,0],'z')
      .subtract(C.cylinder([0,0,1.16],[0,0,3.53],1.30,64)).subtract(C.cylinder([0,0,3.52],[0,0,4.35],.34,24));}),chrome),0,0,0);bonnet.userData.feature='regulatorBonnet';
  for(let k=0;k<36;k++){const a=k/36*Math.PI*2,rib=mesh(new THREE.BoxGeometry(.1,.07,.46),chrome);rib.position.set(Math.cos(a)*3.15,Math.sin(a)*3.15,1.39);rib.rotation.z=a+Math.PI/2;into(reg,rib);}
  // настроечная рукоятка (лепестковая, чёрный пластик) — вращается вокруг Z
  const knob=new THREE.Group();knob.position.set(0,0,4.34);into(reg,knob);
  into(knob,extr(lobedShape(1.9,8,.34,0),1.12,knobPl,.1)).position.set(0,0,.1);
  { const kb0=into(knob,cyl(1.0,1.0,.12,knobPl,40));kb0.rotation.x=Math.PI/2;kb0.position.z=.07; }
  { const ins=into(knob,cyl(.55,.55,.2,chrome,32));ins.rotation.x=Math.PI/2;ins.position.z=1.26;
    const ar=new THREE.Shape();ar.moveTo(-.07,-.45);ar.lineTo(.07,-.45);ar.lineTo(.07,.45);ar.lineTo(.18,.45);ar.lineTo(0,.7);ar.lineTo(-.18,.45);ar.lineTo(-.07,.45);ar.closePath();
    const mk=into(knob,extr(ar,.03,new THREE.MeshStandardMaterial({color:0xd8dde2,roughness:.4})));mk.position.set(0,.85,1.30); }
  knob.userData.feature='regulatorAdjustKnob';
  // внутренности редуктора (разрез/«рентген»): мембрана, тарелки, пружина, винт, клапан и седло
  // Кромка мембраны зажата между корпусом и крышкой. Уходит
  // только центр с тарелкой и штоком. Седло заполняет расточку Ø10,4.
  const diaph=rput(lathe([[0,-.027],[1.26,-.027],[1.85,-.027],[2.45,-.027],[2.62,-.027],
    [2.62,.027],[2.45,.027],[1.85,.027],[1.26,.027],[0,.027]],rubber,72),0,0,1.147);
  diaph.rotation.x=Math.PI/2;diaph.userData.feature='regulatorDiaphragm';
  const dPos=diaph.geometry.attributes?.position,restY=dPos?.array?.slice();
  let lastLift=0;
  const springG=new THREE.Group();into(reg,springG);
  const lowSeat=rput(cyl(1.26,1.26,.16,satin,40),0,0,1.254);lowSeat.rotation.x=Math.PI/2;lowSeat.userData.feature='regulatorLowerPlate';
  const spring=into(springG,helix(1.05,.11,6.5,1.806,springMat));spring.userData.feature='regulatorInternalSpring';
  const upSeat=rput(cyl(1.2,1.2,.16,satin,40),0,0,3.44);upSeat.rotation.x=Math.PI/2;upSeat.userData.feature='regulatorUpperPlate';
  const screw=rput(cyl(.335,.335,1.3,satin,24),0,0,4.17);screw.rotation.x=Math.PI/2;screw.userData.feature='regulatorAdjustScrewThread';
  // Тот же шаг и фаза 32 граней, что у расточки в корпусе.
  // Автосглаживание плоского кольца меняло бы их на 40.
  const seat=rput(mesh(window.QXCSG.geometry('qx148-regulator-seat',()=>
    window.QXCSG.lathe([[.12,0],[.52,0],[.52,.15],[.12,.15]],32,[0,0,0],'z')),ptfe),0,0,.30);
  seat.userData.feature='regulatorPoppetSeat';
  const poppet=rput(cyl(.14,.42,.38,satin,32),0,0,.11);poppet.rotation.x=Math.PI/2;poppet.userData.feature='regulatorPoppet';
  const pStem=rput(cyl(.07,.07,.82,satin,16),0,0,.71);pStem.rotation.x=Math.PI/2;pStem.userData.feature='regulatorPoppetStem';
  const pSpring=into(reg,helix(.3,.045,5,1.082,springMat));pSpring.userData.feature='regulatorPoppetSpring';
  function setReducer(knobT,lift){
    upSeat.position.z=3.44-.28*knobT;screw.position.z=4.17-.28*knobT;
    lowSeat.position.z=1.254-lift;
    springG.scale.z=(upSeat.position.z-lowSeat.position.z-.16)/2.026;
    springG.position.z=lowSeat.position.z+.08+.11*springG.scale.z;
    pStem.position.z=.71-lift;
    poppet.position.z=.11-lift;
    pSpring.scale.z=(1.172-lift)/1.172;
    pSpring.position.z=-1.252+.045*pSpring.scale.z;
    if(restY&&lastLift!==lift){
      for(let i=0;i<restY.length;i+=3){
        const r=Math.hypot(restY[i],restY[i+2]),t=Math.max(0,Math.min(1,(r-1.26)/1.19));
        dPos.array[i+1]=restY[i+1]-lift*(1-t*t*(3-2*t));
      }
      dPos.needsUpdate=true;diaph.geometry.computeVertexNormals();lastLift=lift;
    }
  }
  // каналы: вход → камера HP → седло → камера LP → выход и порты манометров
  /* 1.40: каналы — полости корпуса (см. выше); тёмные цилиндры «каналов» удалены */

  // ---- МАНОМЕТРЫ радиального подключения ----
  yield 28.67;
  currentPart='gasRegGauge';
  const gaugeR=2.5,gaugeDist=6.72;
  /* 1.36: циферблат — векторная геометрия (QXVectorGlyphs, src/model3d/vector-glyphs.js), без канвас-текстуры:
     край диска, дуги шкалы и красной зоны, риски и цифры остаются гладкими при любом приближении камеры.
     Размеры — по прежней раскладке 512 px на диаметр 47,2 мм. */
  const VG=window.QXVectorGlyphs;
  const dialSpec=kind=>({feature:'gaugeDial',R:2.36,bore:.052,face:0xf7f5ef,a0:225,sweep:270,max:kind==='hp'?315:10,minor:kind==='hp'?10:.5,half:true,
    majors:kind==='hp'?[0,50,100,150,200,250,300]:[0,2,4,6,8,10],arc:{r:1.936,w:.028},red:{from:kind==='hp'?250:8,to:kind==='hp'?315:10,r:1.862,w:.148},
    tick:{r0:1.95,maj:.327,half:.235,min:.162,wMaj:.0645,wMin:.0277},nums:{r:1.24,size:.32},
    sub:{values:kind==='hp'?[0,5,10,15,20,25,30]:[0,.2,.4,.6,.8,1],k:10,r:.74,size:.20},
    labels:[{t:'bar',y:-.757,size:.332,bold:true},{t:'МПа',y:-1.063,size:.221,ink:'red'},{t:kind==='hp'?'HP вход':'LP выход',y:-1.428,size:.221,bold:true,ink:'grey'},{t:'кл. 2,5',y:-1.716,size:.184,ink:'grey'}]});
  /* 1.41: цифры bar и МПа разведены: зазор ≥ 0,8 мм между цифрами, подписями и рисками, ≥ 0,4 мм до ступицы стрелки
     (проверка раскладки — tools/qa/lib/dial-layout.mjs); разделитель «·» в подписи убран */
  const needleShape=new THREE.Shape();needleShape.moveTo(-.488,-.05);needleShape.lineTo(1.98,-.012);needleShape.lineTo(2.02,0);needleShape.lineTo(1.98,.012);needleShape.lineTo(-.488,.05);needleShape.closePath();
  const gauges={};
  for(const [kind,ang] of [['hp',gaugeAng],['lp',-gaugeAng]]){
    const d=V3(Math.sin(ang),Math.cos(ang),0),C=V3(regX,yO,cylZ).addScaledVector(d,gaugeDist).add(V3(0,0,zP));
    const G=new THREE.Group();G.position.copy(C);G.rotation.z=-ang;   // 6 часов циферблата — к корпусу редуктора
    own(G,kind==='hp'?'heGaugeHP':'heGaugeLP',kind==='hp'?'Манометр HP (0–315 бар)':'Манометр LP (0–10 бар)',kind==='hp'?[-3,21,4]:[-9,21,4]);assemblyGroup.add(G);G.userData.pressureSide=kind==='hp'?'in':'out';
    const gp=(m,x,y,z)=>{m.position.set(x,y,z);return into(G,m);};
    const drive=QXConnections.gaugeDriveA({T:THREE,G,kind,caseMat,brass,bronze:brassDark,steel:satin,chrome,back:steelPaint});
    // циферблат, стрелка, стекло, обод
    const dial=gp(VG.gauge(THREE,dialSpec(kind)).group,0,0,.5);dial.userData.feature='gaugeDial';dial.traverse(o=>{if(o!==dial)o.userData.part=currentPart;});   /* 1.36: диск + слои разметки */
    { const pa=(225+9)*Math.PI/180,pin=gp(cyl(.035,.035,.12,chrome,10),1.55*Math.cos(pa),1.55*Math.sin(pa),.56);pin.rotation.x=Math.PI/2;pin.userData.feature='gaugeStopPin'; }   // упор стрелки ниже нуля
    const pivot=new THREE.Group();pivot.position.set(0,0,.56);into(G,pivot);
    into(pivot,extr(needleShape,.025,new THREE.MeshStandardMaterial({color:0x121212,roughness:.4,metalness:.2})));
    into(pivot,cyl(.16,.16,.04,new THREE.MeshStandardMaterial({color:0x121212,roughness:.4}),20)).rotation.x=Math.PI/2;
    // Свободное поле до букв и цифр обеих шкал. Противовес с плечом
    // 3,6 мм сохраняет первый момент прежнего груза из того же материала.
    {
      const arm=.36,r=.14,h=(.15*.15*.08*.5)/(r*r*arm);
      const cw=into(pivot,cyl(r,r,h,new THREE.MeshStandardMaterial({color:0x121212,roughness:.4}),24));
      cw.position.set(-arm,0,.04);cw.rotation.x=Math.PI/2;
      cw.userData.feature='gaugeBalance';
    }
    into(pivot,cyl(.1,.1,.12,chrome,16)).rotation.x=Math.PI/2;
    pivot.rotation.z=225*Math.PI/180;pivot.userData.feature='gaugeNeedle';
    const glass=gp(mesh(new THREE.CircleGeometry(2.298,72),new THREE.MeshStandardMaterial({color:0xe9f3ff,roughness:.04,metalness:.1,transparent:true,opacity:.14,depthWrite:false})),0,0,.8);glass.castShadow=false;glass.userData.feature='gaugeGlass';
    const bz=gp(lathe([[2.3,.66],[2.52,.66],[2.6,.72],[2.63,.82],[2.57,.9],[2.42,.92],[2.3,.86],[2.3,.66]],chrome,72),0,0,0);bz.rotation.x=Math.PI/2;bz.userData.feature='gaugeBezel';
    G.traverse(o=>{
      if(!o.isMesh)return;
      let face=o;
      while(face.parent&&face.parent!==G)face=face.parent;
      const role=face.userData.feature;
      o.userData.heGauge=kind;
      o.userData.gaugeRole=role;
      o.userData.gaugeCover=['gaugeGlass','gaugeDial','gaugeNeedle','gaugeStopPin','gaugeBridge','gaugePostHead'].includes(role);
    });
    gauges[kind]={group:G,pivot,max:drive.max,dial,glass,drive,
      show(bar){drive.set(bar);pivot.rotation.z=drive.pointer;}};

  }

  // ---- ВЫХОД LP: запорный вентиль и компрессионный фитинг ----
  yield 29.0;
  currentPart='gasRegulator';
  const lpOut=rput(along(cylB(.6,1.15,.16,brass,32),V3(-1,0,0),V3(0,0,0)),-3.975,0,zP);
  lpOut.userData.feature='regulatorLPOutlet';lpOut.userData.bore=.16;
  const ovX=-5.05;
  const outletValve=QXConnections.heliumValveA({T:THREE,part:currentPart,meter:false,length:1,metal:brass,steel:satin,seal:rubber,polymer:ptfe});
  outletValve.group.rotation.x=Math.PI/2;
  outletValve.group.position.set(ovX,0,zP);into(reg,outletValve.group);
  const outKnob=new THREE.Group();outKnob.position.set(ovX,0,zP+1.22);into(reg,outKnob);
  into(outKnob,extr(lobedShape(.58,12,.08,0),.42,knobPl,.04));
  into(outKnob,cyl(.12,.12,.05,chrome,16)).position.set(0,0,.455);/* 1.32: колпачок сидит на маховичке */outKnob.children[1].rotation.x=Math.PI/2;
  outKnob.userData.feature='regulatorOutletValveKnob';
  rput(along(cylB(.3,.38,.1,brass,24),AX,V3(0,0,0)),ovX-.69,0,zP).userData.feature='regulatorOutletStub';   /* 1.35: канал Ø2 мм */
  rput(along(hexB(.95,.38,.1,satin),AX,V3(0,0,0)),ovX-1.07,0,zP).userData.feature='regulatorOutletFittingBody';
  rput(along(hexB(.95,.34,.15875,satin),AX,V3(0,0,0)),ovX-1.43,0,zP).userData.feature='regulatorOutletFittingNut';   // 1.32: гайка на корпусе фитинга; 1.35: канал под трубку 1/8″
  const tubeStart=V3(regX+ovX-1.55,yO,cylZ+zP);  // выход трубки из гайки фитинга

  // ---- СТОЙКА ФИКСАЦИИ: плита на опорах, упорное кольцо, задняя стойка, два хомута с натяжителем ----
  currentPart='gasWoodPallet';
  const standOff=[0,0,-7],SL='Стойка фиксации баллона';
  const sAdd=o=>{own(o,'heStand',SL,standOff);assemblyGroup.add(o);return o;};
  const plZ=cylZ-1.6;
  sAdd(mesh(new THREE.BoxGeometry(14,.5,15.2),steelPaint)).position.set(cylX,gbFloorY+1.05,plZ);
  for(const dx of[-6.1,6.1])for(const dz of[-6.6,6.6]){sAdd(cyl(.62,.72,.8,rubber,24)).position.set(cylX+dx,gbFloorY+.4,plZ+dz);
    sAdd(hex(.9,.24,zinc)).position.set(cylX+dx,gbFloorY+1.42,plZ+dz);}
  const cup=annulusPlate(5.6,5.85,.9,steelPaint,96);cup.rotation.x=-Math.PI/2;cup.position.set(cylX,plateTop+.003,cylZ);sAdd(cup);
  const upFront=cylZ-cylR-.32-.3,upZ=upFront-1.0,upTop=gbRestY+31;
  sAdd(mesh(new THREE.BoxGeometry(4.0,upTop-plateTop,2.0),steelPaint)).position.set(cylX,(upTop+plateTop)/2,upZ);
  sAdd(mesh(new THREE.BoxGeometry(4.1,.12,2.1),steelPaint)).position.set(cylX,upTop+.06,upZ);
  for(const sx of[-1,1]){const gs=new THREE.Shape();gs.moveTo(0,0);gs.lineTo(1.5,0);gs.lineTo(0,3.4);gs.closePath();const gu=sAdd(extr(gs,.25,steelPaint));gu.rotation.y=Math.PI/2;gu.position.set(cylX+sx*1.6-.125,plateTop,upZ-1.0);}
  for(const h of[.24,.74]){const y=gbRestY+cylH*h;
    const liner=annulusPlate(cylR+.003,cylR+.09,2.6,rubber,128);liner.rotation.x=-Math.PI/2;liner.position.set(cylX,y-1.3,cylZ);sAdd(liner);
    const band=annulusPlate(cylR+.09,cylR+.32,2.5,satin,128);band.rotation.x=-Math.PI/2;band.position.set(cylX,y-1.25,cylZ);band.userData.feature='cylinderRestraintStrap';sAdd(band);
    sAdd(mesh(new THREE.BoxGeometry(1.6,2.46,.36),satin)).position.set(cylX,y,upFront+.15);
    for(const dx of[-1.3,1.3]){const bh=hex(.55,.22,zinc);along(bh,AZ,V3(cylX+dx,y,upFront-2.107));bh.userData.feature='strapBoltHead';sAdd(bh);}   /* 1.41: головки болтов хомута — на тыльной грани стойки (до 1.41 сидели в планке хомута между стойкой и баллоном, ключ к ним не подходил); резьба — в планке */
    // натяжитель спереди: две проушины, болт и барашковая гайка
    const fz=cylZ+cylR+.32;
    for(const dx of[-.5,.5])sAdd(mesh(new THREE.BoxGeometry(.18,1.6,.9),satin)).position.set(cylX+dx,y,fz+.42);
    const tb=cyl(.13,.13,2.0,zinc,12);along(tb,AX,V3(cylX+.2,y,fz+.55));sAdd(tb);
    const wing=new THREE.Group();wing.position.set(cylX+.82,y,fz+.55);sAdd(wing);
    into(wing,along(cyl(.24,.24,.32,zinc,16),AX,V3(0,0,0)));
    for(const sgn of[-1,1]){const wsh=new THREE.Shape();wsh.moveTo(0,-.12);wsh.quadraticCurveTo(.55*sgn,-.2,.62*sgn,.25);wsh.quadraticCurveTo(.3*sgn,.2,0,.12);wsh.closePath();const wm=extr(wsh,.07,zinc);wm.rotation.y=Math.PI/2;wm.position.set(-.04,0,0);into(wing,wm);} }

  // ---- ЛИНИЯ He 1/8″: трасса, опоры, хомуты ----
  currentPart='gasBottle';
  const outTubeR=.15875,brR=.079375;               // 1/8″ и 1/16″ OD
  const xV=cinX1+3.15,meterL=1.9,xVin=xV+meterL/2+.62,zv=portZ-2.2; // дозирующий клапан: за кабелями термопары, на кронштейне от лонжерона
  const xp=tubeStart.x-2.2,yRun=7.2;
  const zRun=cylZ+zP;
  const corners=[tubeStart,V3(xp,yO,zRun),V3(xp,yRun,zRun),V3(xVin+2.2,yRun,zRun),V3(xVin+2.2,yRun,zv),V3(xVin+2.2,cinY,zv),V3(xVin-.3,cinY,zv)];   /* 1.35: трубка заходит в гайку входа клапана (раньше обрывалась в 0,3 мм от неё) */
  const gasLineA=bentCurve(corners,1.0);
  const heliumTube=mesh(new THREE.TubeGeometry(gasLineA,640,outTubeR,10,false),satin);
  heliumTube.userData.feature='heliumExternalSupplyTube';heliumTube.userData.medium='He';own(heliumTube,'heLine','Линия He 1/8″',[0,0,0]);assemblyGroup.add(heliumTube);
  // стойки-опоры трубки с хомутами
  const LL='Линия He 1/8″',lAdd=o=>{own(o,'heLine',LL,[0,0,0]);assemblyGroup.add(o);return o;};
  const clipAt=(p,axis,postAt)=>{const ring=annulusPlate(outTubeR+.01,outTubeR+.12,.5,zinc,24);
    if(axis==='y'){ring.rotation.x=-Math.PI/2;ring.position.set(p.x,p.y-.25,p.z);}else{ring.rotation.y=Math.PI/2;ring.position.set(p.x-.25,p.y,p.z);}lAdd(ring);
    const dz=postAt.z-p.z,s0=outTubeR+.09,s1=Math.abs(dz)-.29,arm=mesh(new THREE.BoxGeometry(.24,.46,s1-s0),zinc);arm.position.set(p.x,p.y,p.z+Math.sign(dz)*(s0+s1)/2);lAdd(arm);};
  const post=(x,z,top)=>{lAdd(cyl(1.0,1.0,.16,steelPaint,32)).position.set(x,gbFloorY+.08,z);
    for(let k=0;k<3;k++){const a=k/3*Math.PI*2+.5;lAdd(hex(.36,.12,zinc)).position.set(x+.7*Math.cos(a),gbFloorY+.22,z+.7*Math.sin(a));}
    lAdd(cyl(.32,.32,top-gbFloorY-.16,steelPaint,24)).position.set(x,(top+gbFloorY+.16)/2,z);
    lAdd(cyl(.36,.36,.1,steelPaint,24)).position.set(x,top+.05,z);};
  const postZ1=zRun-1.15;post(xp,postZ1,yO-2.2);
  for(const y of[yRun+2.4,(yRun+yO)/2,yO-3.0])clipAt(V3(xp,y,zRun),'y',V3(xp,y,postZ1));
  /* 1.31: промежуточная стойка горизонтального пролёта убрана — трубка 1/8″ из
     нержавеющей стали держит пролёт 160 мм между стойкой у баллона и кронштейном клапана */
  // ---- ВХОДНОЙ ИГОЛЬЧАТЫЙ (ДОЗИРУЮЩИЙ) КЛАПАН: поток по −X, шпиндель и рукоятка вверх ----
  const vMat=metalMat(0xbac2ca,{roughness:.26});
  const meterValve=QXConnections.heliumValveA({T:THREE,part:currentPart,meter:true,length:meterL-.5,metal:vMat,steel:satin,seal:rubber,polymer:ptfe});
  meterValve.group.position.set(xV,cinY,zv);
  own(meterValve.group,'heMeter','Дозирующий игольчатый клапан',[0,4,0]);assemblyGroup.add(meterValve.group);
  const meterKnob=new THREE.Group();meterKnob.position.set(xV,cinY+1.66,zv);own(meterKnob,'heMeter','Дозирующий игольчатый клапан',[0,4,0]);assemblyGroup.add(meterKnob);
  into(meterKnob,cyl(.14,.14,.4,satin,12)).position.set(0,.2,0);
  { const kb=into(meterKnob,extr(lobedShape(.62,14,.08,0),.55,knobPl,.05));kb.rotation.x=-Math.PI/2;kb.position.set(0,.36,0);
    const mk=into(meterKnob,mesh(new THREE.BoxGeometry(.06,.02,.4),new THREE.MeshStandardMaterial({color:0xe8e8e8,roughness:.5})));mk.position.set(0,.968,-.22); }
  meterKnob.userData.feature='meteringValveKnob';
  // При осмотре временно меняется только положение иглы в модели.
  // При возврате восстанавливаем именно тот кадр, на котором прерван цикл.
  function moveMeter(fraction){
    meterKnob.position.y=cinY+1.66+meterValve.set(fraction);
    meterKnob.rotation.y=-meterValve.value*Math.PI*1.2;
  }
  // 1/16″ к штуцеру носителя головки инжектора
  const xOut=xV-meterL/2-.5,xBend=cinX1+.85;
  const gasLineB=bentCurve([V3(xOut+.2,cinY,zv),V3(xBend,cinY,zv),V3(xBend,cinY,portZ),V3(cinX1-srcCapiR*.10,cinY,portZ)],.35);
  const fineTube=mesh(new THREE.TubeGeometry(gasLineB,160,brR,10,false),new THREE.MeshStandardMaterial({color:0x24507a,roughness:.5,metalness:.2}));fineTube.userData.feature='heliumCarrierTube116';own(fineTube,'heMeter','Дозирующий игольчатый клапан',[0,4,0]);assemblyGroup.add(fineTube);
  // кронштейн клапана: лапа на лонжероне рамы, консоль и стойка (крепёж M5)
  { const railTop=-4.17,mAdd=o=>{own(o,'heMeter','Дозирующий игольчатый клапан',[0,4,0]);assemblyGroup.add(o);return o;};
    const foot=mAdd(mesh(new THREE.BoxGeometry(xV-1.55+.25,.2,2.0),steelPaint));foot.position.set((xV+1.55)/2,railTop+.1,zv);
    for(const dz of[-.75,.75])mAdd(hex(.8,.22,zinc)).position.set(1.95,railTop+.31,zv+dz);   /* 1.41: болты лапы через 15 мм (было 9 мм — между головками M5 не проходил ключ); лапа глубже, 20 мм */
    const colH=cinY-.66-(railTop+.2);/* 1.32: колонна входит в площадку, верхи не совпадают */const col=mAdd(mesh(new THREE.BoxGeometry(.5,colH,.5),steelPaint));col.position.set(xV,railTop+.2+colH/2,zv);
    const pad=mAdd(mesh(new THREE.BoxGeometry(1.0,.12,1.0),steelPaint));pad.position.set(xV,cinY-.66,zv); }
  heObjs.forEach(tagDeep);
  // Осевая линия синих указателей. Короткие участки у сёдел идут
  // через открытый просвет, огибая тарелку вентиля, шток и иглу.
  // В пористой вставке путь проходит вдоль оси фильтра.
  const wc=(x,y,z)=>V3(cylX+x,y,cylZ+z),rc=(x,y,z)=>V3(regX+x,yO+y,cylZ+z);
  const gasInner=[
    wc(0,domeY-5,0),wc(0,shankBot+.4,0),wc(0,yO-.17,0),
    wc(-.51,yO-.17,0),wc(-.51,yO,0),wc(-2.4,yO,0),rc(unionX,0,0),
    rc(.46,0,0),rc(.46,0,.296),rc(.10,0,.296),rc(.10,0,.62),
    rc(.10,.14,.62),rc(-1.20,.14,.62),rc(-1.20,0,.62),rc(-1.20,0,zP)
  ];
  const throughOutlet=(x,z)=>rc(ovX+x,0,zP+z);
  gasInner.push(...[
    [.338,0],[.338,-.228],[0,-.228],[0,.04],[-.146,.04],[-.146,.228],[-.338,.228],[-.338,0]
  ].map(([x,z])=>throughOutlet(x,z)));
  const throughMeter=[
    [.424,0],[.424,-.228],[-.069,-.228],[-.069,.004],[-.14,.004],[-.14,.228],[-.424,.228],[-.424,0]
  ].map(([x,y])=>V3(xV+x,cinY+y,zv));
  window._qxGasPath={a:gasLineA,b:gasLineB,pre:gasInner,meter:throughMeter};
  window._qxHeliumAudit={cylinder:{x:cylX,z:cylZ,r:cylR,bottom:gbRestY-1.75,shoulder:domeY,neckTop:neckTopY,profile:outer},
    regulator:{x:regX,y:yO,z:cylZ,front:'+Z',gauges:{hp:{angleDeg:42,rangeBar:315},lp:{angleDeg:-42,rangeBar:10}}},
    valve:{x:cylX,outletY:yO,outletDir:'-X',handwheelDiameterMm:41},
    outlet:[tubeStart.x,tubeStart.y,tubeStart.z],tubeRadius:outTubeR,meteringValve:[xV,cinY,zv],
    flow:['cylinder','topShutoffValve','HPInletUnion','pressureReducer','LPOutlet','outletShutoff','externalTube','meteringValve','injector']};
  /* Управление анимацией узла (вызывается из цикла ввода A):
     open — открытие баллонного вентиля 0…1 (1,5 оборота маховика),
     hp/lp — показания, бар; knob — поворот настроечной рукоятки 0…1 (сжатие пружины),
     outlet/meter — открытие выходного и дозирующего клапанов 0…1. */
  const keep=[...Object.values(gauges).flatMap(g=>[g.dial,g.pivot,g.glass]),wheel,knob,outKnob,meterKnob];
  window._qxHeSupply={keep,gauges,meterValve,outletValve,moveMeter,
    set(s){s=s||{};const open=s.open||0,knobT=s.knob||0;
      wheel.rotation.y=open*Math.PI*3;wheel.position.y=wheelY+open*.12;valveLift.position.y=open*.12;
      gauges.hp.show(s.hp||0);gauges.lp.show(s.lp||0);
      knob.rotation.z=-knobT*Math.PI*2.2;knob.position.z=4.34-knobT*.06;
      const fill=Math.min(1,Math.max(0,(s.lp||0)/2.5));
      setReducer(knobT,.06*fill*(s.flow||0));
      outKnob.position.z=zP+1.22+outletValve.set(s.outlet);
      outKnob.rotation.z=outletValve.value*Math.PI*1.5;
      moveMeter(s.meter);
      const GB=window._qxGasBottle;if(GB)GB.flow=s.flow||0;},
    reset(){this.set({});}};
  window._qxHeSupply.reset();
  } /* конец узла сжатого гелия */
  yield 29.33;
  /* ============ 6) КАБЕЛИ ПЕЧЬ → ЕДИНЫЙ ЭЛЕКТРИЧЕСКИЙ БЛОК (1.31) ============
     Электроника температурного канала (терморегулятор 96×48, блок питания 24 В,
     твердотельное реле, клеммы, ограничитель температуры) теперь стоит в
     термоотсеке единого блока — см. узел «ЕДИНЫЙ ЭЛЕКТРИЧЕСКИЙ БЛОК». Прежняя
     панель термоотсека, обращённая к печи (табло, кнопки, энкодер), его сетевой
     кабель по ножке блока на P-клипсах и вторая клеммная коробка на раме удалены.
     Здесь остаются три кабеля от переднего торца печи: термопара (зелёный
     компенсационный, IEC 60584) и питание спирали (силикон, красный/чёрный).
     Каждый уходит вниз за лонжерон, ложится на пол в своей полосе (шаг 2,6 мм),
     у центра рамы поворачивает к блоку концентрическими дугами, идёт вдоль x,
     перед блоком плавно (гладкая ступень 5-й степени) расходится к своему вводу
     PG7 на тыльной панели и поднимается к нему вертикально, входя по оси ввода. */
  currentPart = "inletController";
  const cabR = .09;
  const cabFloorY = -(hR + pumpPortLen) - (pumpPortR*2.6)*1.15 - hR*0.30 + cabR + 0.012;
  /* 1.32: трассы у печи переразложены — раньше красный провод поднимался над печью и
     перехлёстывал чёрный, чёрный задевал фланец кожуха, а зелёный кабель обходил
     петлёй разъём, упиравшийся в фланец перехода. Теперь у каждой жилы своя плоскость
     и своя полоса:
       · термопара (зелёный): из переходной втулки вдоль +X в плоскости z = z_TC,
         спуск при x = 3,30 (1.33: после шага вперёд на 4,7 мм);
       · нагрев + (красный, верхний вывод разъёма): соосно из вилки, поворот, вдоль +X,
         спуск при x = 3,56;
       · нагрев − (чёрный, нижний вывод разъёма): соосно из вилки, поворот с бо́льшим
         радиусом, вдоль +X на 2,7 мм дальше от печи, спуск при x = 3,82.
     Спуск — вертикальный, за наружной гранью лонжерона; на полу — те же полосы, что и
     раньше (x = 3,30 / 3,56 / 3,82), поэтому дальше трасса до вводов PG7 не меняется.
     Скругления углов — квадратичные с общими касательными (как у проводки блока). */
  const tempCableJobs = [];
  const rr = (corners, backs, step)=>{
    const out = [];
    const line = (a, b)=>{const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,n=Math.max(1,Math.round(Math.sqrt(dx*dx+dy*dy+dz*dz)/step));for(let k=out.length?1:0;k<=n;k++)out.push(new THREE.Vector3(a.x+dx*k/n,a.y+dy*k/n,a.z+dz*k/n));};
    let from = corners[0];
    for(let i=1;i<corners.length-1;i++){
      const Vc=corners[i],N=corners[i+1],d=backs[i-1];
      const ax=Vc.x-from.x,ay=Vc.y-from.y,az=Vc.z-from.z,bx=N.x-Vc.x,by=N.y-Vc.y,bz=N.z-Vc.z;
      const la=Math.sqrt(ax*ax+ay*ay+az*az),lb=Math.sqrt(bx*bx+by*by+bz*bz);
      const Aq=new THREE.Vector3(Vc.x-ax/la*d,Vc.y-ay/la*d,Vc.z-az/la*d),Cq=new THREE.Vector3(Vc.x+bx/lb*d,Vc.y+by/lb*d,Vc.z+bz/lb*d);
      line(from, Aq);
      const nB=Math.max(4,Math.round(2*d/step));
      for(let k=1;k<=nB;k++){const t=k/nB,w=1-t;out.push(new THREE.Vector3(w*w*Aq.x+2*w*t*Vc.x+t*t*Cq.x,w*w*Aq.y+2*w*t*Vc.y+t*t*Cq.y,w*w*Aq.z+2*w*t*Vc.z+t*t*Cq.z));}
      from = Cq;
    }
    line(from, corners[corners.length-1]);
    return out;
  };
  const laneX = L=>3.3 + L*0.26;
  const buildTempCable = (job)=>{
    const {head, g, mat, L} = job, V = (x,y,z)=>new THREE.Vector3(x,y,z);
    const xl = laneX(L), fy = cabFloorY, xc = 4.82, zc = 1.14, rc = xc - xl;
    const ctl = [head[head.length-1].clone(), V(xl, fy, zc)];
    for(let k=1;k<=10;k++){ const th = Math.PI - k/10*Math.PI/2; ctl.push(V(xc + rc*Math.cos(th), fy, zc + rc*Math.sin(th))); }
    const zL = zc + rc, xF0 = 24.0, xF1 = 28.5, Rb = 0.45, xR = g.x - 0.5 - Rb;
    ctl.push(V(xF0, fy, zL));
    for(let k=1;k<=12;k++){ const u = k/12, w = u*u*u*(10 - 15*u + 6*u*u); ctl.push(V(xF0 + (xF1 - xF0)*u, fy, zL + (g.z - zL)*w)); }
    for(let k=0;k<=6;k++){ const th = -Math.PI/2 + k/6*Math.PI/2; ctl.push(V(xR - Rb + Rb*Math.cos(th), fy + Rb + Rb*Math.sin(th), g.z)); }
    for(let k=0;k<=6;k++){ const th = Math.PI - k/6*Math.PI/2; ctl.push(V(xR + Rb + Rb*Math.cos(th), g.y - Rb + Rb*Math.sin(th), g.z)); }
    ctl.push(V(g.x, g.y, g.z), V(g.inner, g.y, g.z));                 // КОНЕЦ: сквозь ввод, по его оси, за стенку
    const dense = [];
    for(let i=1;i<ctl.length;i++){ const a = ctl[i-1], b = ctl[i], n = Math.max(1, Math.ceil(a.distanceTo(b)/0.15)); for(let j=1;j<=n;j++) dense.push(a.clone().lerp(b, j/n)); }
    const all = head.concat(dense).filter((v,i,a)=>!i || v.distanceTo(a[i-1]) > 1e-4);
    const c = new THREE.CatmullRomCurve3(all, false, 'centripetal');
      QXConnections.thermalCable(assemblyGroup,c,mat,Math.min(900,all.length*2),g);
  };
  const TG = qxThermalGlands || [];                 // [0] нагрев −, [1] нагрев +, [2] термопара
  const Vh = (x,y,z)=>new THREE.Vector3(x,y,z),fyH = cabFloorY;
  // термопара: из термоусадки переходной втулки вдоль +X, спуск в полосе L = 0
  /* 1.33: у своей полосы термопара делает шаг вперёд (+Z) на 4,7 мм и только потом спускается:
     под ней по x проходят провода нагрева */
  if(TG[2]){ const s = tcPlugEnd, xl = laneX(0), zj = s.z + 0.47;
    tempCableJobs.push({g:TG[2], L:0, mat:new THREE.MeshStandardMaterial({color:0x2f8f4e, roughness:0.6}),
      head: rr([s.clone(), Vh(xl, s.y, s.z), Vh(xl, s.y, zj), Vh(xl, fyH, zj), Vh(xl, fyH, zj + 0.9)], [0.22, 0.22, 0.35], 0.05)}); }
  const wireMats = [new THREE.MeshStandardMaterial({color:0x1d1f22, roughness:0.6}),
                    new THREE.MeshStandardMaterial({color:0xb3261e, roughness:0.6})];
  /* 1.33: провода нагрева выходят из колпачков вилки соосно (+Z), идут прямо 1,5 мм и плавно
     поворачивают к своим полосам: красный (нагрев +) — R ≈ 2,3 мм, ход по x в плоскости
     z₀ + 7,6 мм; чёрный (нагрев −) — R ≈ 4,3 мм, z₀ + 10,3 мм. Каждый ход проходит мимо спусков
     внутренних полос с зазором ≥ 0,9 мм (термопара спускается в z₀ + 14,3 мм). */
  heaterWires.forEach(w=>{
    const g = TG[w.gland]; if(!g) return;
    const s = w.start.clone(), xl = laneX(w.L), zr = s.z + 0.15 + w.d;
    tempCableJobs.push({g, L: w.L, mat: wireMats[w.gland],
      head: rr([s, Vh(s.x, s.y, zr), Vh(xl, s.y, zr), Vh(xl, fyH, zr), Vh(xl, fyH, zr + 0.9)], [w.d, 0.35, 0.35], 0.05)});
  });
  tempCableJobs.forEach(j=>buildTempCable(j));

  /* ============ 7) КРОНШТЕЙН входного узла на раме ============
      ПЕРЕДЕЛАНО: все парные стойки (две у печи, одна у натекателя, одна
      у середины дуги) убраны — как у вакуумной камеры анализатора, входной
      узел держит ОДНА стойка ПОСЕРЕДИНЕ узла (в створе центра печи):
      хомут-полукольцо на наружной поверхности кожуха + колонна +
      пятка на поперечине. Ширина хомута увеличена (0.34·hR), колонна —
      коробчатого сечения 0.22·hR. */
  currentPart = "inletMount";
  const inlRailXoff = chamberR*0.55;              // ось лонжерона (как в visBaseplate)
  const inlRailThk = hR*0.28;                     // высота профиля рамы
  const inlTieTopY = railY + hR*0.14;             // верхняя полка лонжерона
  const inlTieH = inlRailThk*0.78;                // высота поперечины (как у рамных)
  const railTieMat = metalMat(0x232a33, {roughness:0.65});
  const inlPostZ = evapZc;                        // стойка — посередине узла
  const tie = new THREE.Mesh(
    new THREE.BoxGeometry(2*(inlRailXoff - chamberR*0.125) - 0.004, inlTieH, hR*0.34), railTieMat);   // 1.8.2: между лонжеронами, торцы — в стык к стенкам
  tie.position.set(0, inlTieTopY - inlTieH*0.50, inlPostZ);
  tie.castShadow = true;
  assemblyGroup.add(tie);
  /* хомут-полукольцо на кожухе печи (как у камер: сектор кольца с реальной
     толщиной, зазор 0.004·R против z-fighting) */
  const inlBandRIn = insulR*1.004;
  const inlBandThk = hR*0.026;
  const evapBandA0 = -Math.PI/2 - Math.PI*0.20, evapBandA1 = -Math.PI/2 + Math.PI*0.20;
  const inlBand = new THREE.Shape();
  inlBand.absarc(0, 0, inlBandRIn, evapBandA0, evapBandA1, false);
  inlBand.absarc(0, 0, inlBandRIn + inlBandThk, evapBandA1, evapBandA0, true);
  inlBand.closePath();
  const inlBandW = hR*0.34;                       // хомут шире, чем у камер — узел тяжелее
  const inlBandMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(inlBand, {depth: inlBandW, bevelEnabled: false, curveSegments: 20}), legMat);
  inlBandMesh.position.set(0, 0, inlPostZ - inlBandW/2);
  inlBandMesh.castShadow = true;
  assemblyGroup.add(inlBandMesh);
  /* ОДНА колонна: от наружной поверхности хомута вниз к поперечине */
  const inlPostTopY = -(inlBandRIn + inlBandThk) + hR*0.005;
  const inlPostBotY = inlTieTopY + hR*0.05;          // 1.32: стойка стоит на подошве (низы не совпадают)
  const inlPost = new THREE.Mesh(
    new THREE.BoxGeometry(hR*0.22, inlPostTopY - inlPostBotY, hR*0.22), legMat);
  inlPost.position.set(0, (inlPostTopY + inlPostBotY)/2, inlPostZ);
  inlPost.castShadow = true;
  assemblyGroup.add(inlPost);
  /* пятка-опора на поперечине (узел «стоит на», а не «парит») */
  const inlFoot = new THREE.Mesh(
    new THREE.BoxGeometry(hR*0.42, hR*0.05, hR*0.36), legMat);
  inlFoot.position.set(0, inlTieTopY + hR*0.025, inlPostZ);
  assemblyGroup.add(inlFoot);

  yield 29.67;
  /* ============ 8) АНИМАЦИЯ ВВОДА ПРОБЫ + ПОДСКАЗКА «ГДЕ НАЖАТЬ» ============
     Движок (см. __qxInletUpdate ниже): шток с кюветой опускается, печь идёт
     рампом по температурной программе, пары текут по новому тракту (кривая
     от кюветы через печь и натекатель и ПО ДУГЕ ПЕРЕХОДА к камере).
     ПОДСКАЗКА-МАРКЕР (как в играх): над порт-шахтой висит пульсирующий
     контурный маркер (кружок + кольцо), пока анимация ни разу не запускалась
     или стоит в покое. Клик-зона СУЖЕНА: срабатывает только попадание
     в цилиндр Ø ~2·portR вокруг ОСИ ПОРТА на высоте шахты/гайки/кюветы
      (раньше — огромный bounding-бокс всего узла). */
  currentPart = "inletPort";
  /* ===== ПОТОКИ (1.8.0): анимированные СТРЕЛКИ вдоль реальных каналов =====
     синие  — газ-носитель He: баллон → редуктор → входной клапан → головка инжектора;
     оранжевые — ПРОБА: лайнер → угловой канал печи → натекатель → обогреваемый переход
                  → ионный источник КМС;
     серые   — сброс (split vent) избытка носителя через вентиль в угольную ловушку.
     Стрелки — не детали (part=null, без raycast, в покое скрыты). */
  const densePath = (pts, k)=>{                   // ломаная → гладкая кривая без выбросов
    const out = [];
    for(let i=0;i<pts.length-1;i++){
      for(let j=0;j<k;j++){ out.push(pts[i].clone().lerp(pts[i+1], j/k)); }
    }
    out.push(pts[pts.length-1].clone());
    return new THREE.CatmullRomCurve3(out, false, 'centripetal');
  };
  const V = (x,y,z)=> new THREE.Vector3(x,y,z);
  const sampleCurve = densePath([
    V(0, linerY1 - linerR*0.5, portZ), V(0, crucWorkY, portZ), V(0, linerY0, portZ),
    V(0, 0.0, portZ), V(0, 0, evapZc - evapLen*0.2), V(0, 0, bmZ0),
    V(0, 0, bmZc)
  ].concat(tlCurve.getPoints(16).slice(1)), 4);
  /* 1.30: путь носителя начинается в баллоне — горловина, вентиль, редуктор,
     выходной вентиль, линия 1/8″, дозирующий клапан, 1/16″ и канал головки. */
  const GP = window._qxGasPath;
  // Сегменты сёдел намного короче внешней магистрали. Общий сплайн
  // срезал углы внутри вентилей. Считаем длину на исходных отрезках
  // каналов и по точкам уже скруглённых трубок.
  function carrierPathByLength(points){
    const end=points.length-1,cumulative=[0];
    for(let i=1;i<=end;i++)cumulative.push(cumulative[i-1]+points[i].distanceTo(points[i-1]));
    const length=cumulative[end];
    function segment(d){
      let lo=0,hi=end;
      while(hi-lo>1){
        const k=(lo+hi)>>1;
        if(cumulative[k]<=d)lo=k;else hi=k;
      }
      return lo;
    }
    return {points,getLength:()=>length,
      getPointAt(u){
        const d=length*Math.max(0,Math.min(1,u)),i=segment(d);
        return points[i].clone().lerp(points[i+1],(d-cumulative[i])/(cumulative[i+1]-cumulative[i]));
      },
      getTangentAt(u){
        const i=segment(u*length);
        return points[i+1].clone().sub(points[i]).normalize();
      }
    };
  }
  const carrierRaw=(GP?[...GP.pre,...GP.a.points,...GP.meter,...GP.b.points]:[])
    .concat([V(cinX0,cinY,portZ),V(linerR*1.05,cinY,portZ),V(linerR*1.05,linerY0+linerR,portZ)]);
  const carrierCurve=carrierPathByLength(carrierRaw.filter((v,i,a)=>!i||v.distanceTo(a[i-1])>1e-6));
  const ventZ1 = portZ - portR*1.75 - gpR*21.5;
  const ventCurve = densePath([V(0, cinY, portZ - linerR*1.05), V(0, ventY, portZ - linerR*1.05), V(0, ventY, ventZ1)], 6);
  const makeFlow = (curve, n, color, size)=>{
    const mat = new THREE.MeshBasicMaterial({color, transparent:true, opacity:0.0, depthTest:false});
    const arr = [];
    for(let i=0;i<n;i++){
      const g = new THREE.Group();
      const head = new THREE.Mesh(new THREE.ConeGeometry(size, size*2.4, 12), mat);
      head.position.y = size*1.2;
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(size*0.38, size*0.38, size*2.2, 8), mat);
      tail.position.y = -size*1.1;
      g.add(head); g.add(tail);
      g.visible = false;
      g.renderOrder = 1000;
      g.traverse(o=>{ o.userData.part = null; o.renderOrder = 1000; if(o.isMesh) o.raycast = ()=>{}; });
      assemblyGroup.add(g);
      arr.push(g);
    }
    return {curve, arrows: arr, mat, speed: 0.10};
  };
  const FLOW_UP = new THREE.Vector3(0,1,0);
  const flowCarrier = makeFlow(carrierCurve, 44, 0x3fa9ff, srcCapiR*0.16);
  flowCarrier.sizeAt = p => 1 + 1.6*Math.max(0, Math.min(1, (p.x - 6)/4));   // крупнее в линии 1/8″ и в редукторе
  const flowSample  = makeFlow(sampleCurve, 18, 0xff8a1f, srcCapiR*0.20);
  const flowVent    = makeFlow(ventCurve, 5, 0xc3cad2, srcCapiR*0.12);
  flowCarrier.speed = 0.06; flowSample.speed = 0.09; flowVent.speed = 0.25;
  const steamMat = flowSample.mat;                // совместимость со старым API
  const steamParts = flowSample.arrows;
  const steamCurve = sampleCurve;
  /* Маркер-подсказка «ГДЕ НАЖАТЬ» (как в играх). ИСПРАВЛЕНО дважды:
     (1) кольца раньше висели на высоте 0.9·portR НАД гайкой — ровно там,
     где в покое стоит шток с кюветой, и шток ПРОТЫКАЛ оба кольца маркера.
     Теперь маркер целиком ВЫШЕ верха штока с кюветой в покое
     (crucHomeY + вылет штока + зазор), а от него на ГАЙКУ показывает
     СТРЕЛКА-указатель, собранная из конуса и стержня — направлена вниз,
     к септум-гайке, чтобы «куда нажать» читалось без пояснений.
     (2) маркер не интерактивен: меши маркера не входят в список кликов
     (добавляются с userData.part=null и raycaster их не выбирает — у
     MeshBasicMaterial depthTest:false, renderOrder 999). */
  const markerTopY = shaftLowY + shaftH - portR*0.1 + septHubH*0.9 + portR*0.32;   // 1.8.2: ПРЯМО на торце септум-гайки
  const markerMatRing = new THREE.MeshBasicMaterial({color:0x4da3ff, transparent:true,
    opacity:0.9, depthTest:false, side:THREE.DoubleSide});
  const markerMatWave = new THREE.MeshBasicMaterial({color:0x4da3ff, transparent:true,
    opacity:0.5, depthTest:false, side:THREE.DoubleSide});
  const markerMatArrow = new THREE.MeshBasicMaterial({color:0x4da3ff, transparent:true,
    opacity:0.85, depthTest:false});
  const portMarker = new THREE.Group();
  const markerRing = new THREE.Mesh(new THREE.RingGeometry(septBoreR*0.95, septBoreR*1.30, 40), markerMatRing);
  markerRing.rotation.x = -Math.PI/2;             // лежит горизонтально над штоком
  portMarker.add(markerRing);
  const markerWave = new THREE.Mesh(new THREE.RingGeometry(septBoreR*1.05, septBoreR*1.22, 40), markerMatWave);
  markerWave.rotation.x = -Math.PI/2;
  portMarker.add(markerWave);
  /* светящийся диск на самой мембране (место прокола) */
  const markerDisc = new THREE.Mesh(new THREE.CircleGeometry(septBoreR*0.98, 32), markerMatWave);
  markerDisc.rotation.x = -Math.PI/2;
  markerDisc.position.y = (shaftLowY + shaftH - portR*0.1 + septHubH*0.62 + portR*0.11 + 0.004) - markerTopY;
  portMarker.add(markerDisc);
  /* стрелка-указатель на септум-гайку: тонкий стержень + конус-наконечник,
     оба направлены ВНИЗ от кольца к гайке */
  const arrowLen = portR*0.5;                     // стрелка отключена (маркер лежит на месте клика)
  const markerArrowShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(portR*0.045, portR*0.045, arrowLen, 8), markerMatArrow);
  markerArrowShaft.position.y = -arrowLen/2 - portR*0.35;
  portMarker.add(markerArrowShaft);
  const markerArrowTip = new THREE.Mesh(
    new THREE.ConeGeometry(portR*0.14, portR*0.38, 12), markerMatArrow);
  markerArrowTip.rotation.x = Math.PI;            // остриё вниз, к гайке
  markerArrowTip.position.y = -arrowLen - portR*0.35 - portR*0.19;
  portMarker.add(markerArrowTip);
  markerArrowShaft.visible = false; markerArrowTip.visible = false;
  portMarker.position.set(0, markerTopY, portZ);
  portMarker.renderOrder = 999;
  /* меши маркера — НЕ детали узла: подсказка не должна ловить клик и
     подсвечиваться как «Универсальный вход проб» при наведении */
  portMarker.traverse(o=>{ if(o.isMesh){ o.userData.part = null; o.raycast = ()=>{}; } });
  portMarker.visible=false;
  assemblyGroup.add(portMarker);
  window._qxInletAnim = {
    group: crucTravel, steam: steamParts, curve: steamCurve,
    homeY: crucHomeY, workY: crucWorkY,
    port: new THREE.Vector3(0, shaftLowY, portZ),
    portTopY: shaftLowY + shaftH, portR: portR,
    rodTopY: crucHomeY + evapR*1.6,             // верх штока с кюветой в покое
    zoneTopY: shaftLowY + shaftH + septHubH*0.75,  // ВЕРХ клик-зоны: гайка + мембрана септума
    syringe: syringe, homeSyrY: syringe.position.y, syringeTipWorkY, syringePlunger, syringeBarrels, pistonHeads, sampleColumns, sept, rodSeal,
    marker: portMarker, markerRing: markerRing, markerWave: markerWave,
    markerArrowShaft: markerArrowShaft, markerArrowTip: markerArrowTip,
    heaterMat: nichromeMat, steamMat: steamMat, dispMat: qxCtrlDispMat,
    flows: {carrier: flowCarrier, sample: flowSample, vent: flowVent},
    root: assemblyGroup, saved: null, xray: 0,
    /* фазы (с): 0–0,8 прозрачность + продувка He; 0,8–PH1 ввод пробы;
       PH1–PH2 температурная программа и десорбция → КМС; PH2–DUR остывание,
       извлечение тигля, возврат непрозрачности. */
    t: -1, DUR: 15.0, PH0: 0.8, PHG: 2.2, PH1: 4.4, PH2: 11.0,
    T: 25,
    skip: new Set([crucTravel, syringe, rodSeal, ...(window._qxHeSupply ? window._qxHeSupply.keep : []), ...((window._qxGasBottle && window._qxGasBottle.parts) || []).map(p=>p.m)]),
    start(){
      if(this.t >= 0){this.restore();this.t=-1;}
      if(!window.QXInletSession || !window.QXInletSession.begin(true))return false;
      this.doseOpened=false; this.t = 0; this.T = window.QXInletSession.model.snapshot().temperaturesC[0]; this.capture();
      const F = window._qxInletFurnace;
      this.state = (F && F.stateOf) ? F.stateOf() : "solid";
      this.transferView=false;
      window._qx3d?.setCamera({rotY:1.05,rotX:.25,dist:this.state==="solid"?10:17,target:[0,this.portTopY+(this.state==="solid"?0:1.6),this.port.z],snap:true});
      this.syringe.scale.set(1,1,1);this.syringeBarrels.forEach((m,i)=>m.visible=i===(this.state==="gas"?1:0));this.pistonHeads.forEach((m,i)=>m.visible=i===(this.state==="gas"?1:0));
    },
    /* РЕЖИМ «РЕНТГЕН»: запоминаем исходные transparent/opacity/depthWrite каждого
       материала сборки; узел ввода проб — полупрозрачный, остальное — «призрак». */
    INLET_PARTS: {inletBlock:1, inletPort:1, evaporationFurnace:1, leakValve:1, transferLine:1,
      gasBottle:1, gasRegulator:1, gasBottleShell:1, gasBottleDome:1, inletController:1, gasCylValve:1, gasRegGauge:1},
    capture(){
      const map = new Map(), self = this;
      const flowSet = new Set();
      Object.values(this.flows).forEach(f=> f.arrows.forEach(g=> g.traverse(o=> flowSet.add(o))));
      const skipObj = new Set();
      this.skip.forEach(g=> g && g.traverse(o=> skipObj.add(o)));
      if(this.marker) this.marker.traverse(o=> skipObj.add(o));
      this.root.traverse(o=>{
        if(!o.isMesh || o.userData.vacuumEnvelope || flowSet.has(o) || skipObj.has(o) || !o.material) return;
        const inl = !!self.INLET_PARTS[o.userData && o.userData.part];
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(m=>{
          const rec = map.get(m);
          if(rec){ rec.target = Math.max(rec.target, inl ? 0.30 : 0.07); return; }
          map.set(m, {t: m.transparent, o: m.opacity, dw: m.depthWrite, target: inl ? 0.30 : 0.07});
        });
      });
      this.saved = map;
      if(!this._baseline){                                  // снимок «как построено» — один раз
        this._baseline = new Map();
        map.forEach((r)=>{});
        this.root.traverse(o=>{
          if(!o.isMesh || o.userData.vacuumEnvelope || flowSet.has(o) || skipObj.has(o) || !o.material || Array.isArray(o.material)) return;
          const r = map.get(o.material);
          if(r) this._baseline.set(o, {t:r.t, o:r.o, dw:r.dw});
        });
      }
    },
    applyXray(k){                                  // k: 0 — исходно, 1 — полностью «рентген»
      if(!this.saved) return;
      this.saved.forEach((r, m)=>{
        const tgt = Math.min(r.o, r.target);
        m.transparent = k > 0 ? true : r.t;
        m.depthWrite = k > 0.5 ? false : r.dw;
        m.opacity = r.o + (tgt - r.o)*k;
        m.needsUpdate = true;
      });
      this.xray = k;
    },
    restore(){
      if(window.QXInletSession)window.QXInletSession.finish();
      if(this.saved){ this.applyXray(0); this.saved = null; }
      if(this._baseline) this.root.traverse(o=>{          // страховка: исходная прозрачность по мешу
        const b = o.isMesh && this._baseline.get(o);
        if(b && o.material && !Array.isArray(o.material)){
          o.material.transparent = b.t; o.material.opacity = b.o; o.material.depthWrite = b.dw; o.material.needsUpdate = true;
        }
      });
      Object.values(this.flows).forEach(f=> f.arrows.forEach(g=> g.visible = false));
      this.group.position.y = this.homeY;
      this.syringe.visible = false;
      this.group.visible = false;this.sept.visible=!this.sept.userData.moduleHidden;this.rodSeal.visible=false;   /* 1.37: в B/C мембрана скрыта вместе с модулем A */this.syringePlunger.position.y=barrelBottom+barrelLength-.1;
      if(window._qxHeSupply) window._qxHeSupply.reset();
      this.t=-1;
      if(window._qxTempDisplay) window._qxTempDisplay.idle();   // PV и лампы после отключения цикла
      if(window._qxGasBottle) window._qxGasBottle.parts.forEach(p=>{p.drift=0;});
    }
  };

  /* ---- МОДЕЛЬ РАМПОВОЙ ПЕЧИ (логика, US10078071B2) ---- */
  window._qxInletFurnace = {
    profile: "stable",                              // выбранный класс вещества
    profiles: {
      stable:   {label:"Условный нагрев (200 °C)",  Tboil:200, Tlimit:250},
      labile:   {label:"Условный мягкий нагрев", Tboil:120, Tlimit:150},
      volatile: {label:"Условный летучий стандарт",      Tboil:60,  Tlimit:100}
    },
    /* агрегатное состояние пробы → способ ввода (US10078071B2: твёрдая — в тигле/
       сорбентной трубке в лайнере; жидкая — микрошприцем через септум;
       газообразная — газоплотным шприцем через септум) */
    STATE: {stable:"solid", labile:"liquid", volatile:"gas"},
    state: null,
    setState(st){ if(["solid","liquid","gas"].indexOf(st) < 0) return false; this.state = st; return true; },
    stateOf(){ return this.state || this.STATE[this.profile] || "solid"; },
    RAMP_C: 130,                                    // °C за секунду анимации
    TROOM: 25,
    tempColor(T){
      const u = Math.max(0, Math.min(1, (T - 150)/550));
      const r = Math.round(0x8f + u*(0xff - 0x8f));
      const g = Math.round(0x22 + u*u*(0xd0 - 0x22));
      const b = Math.round(0x05 + Math.pow(u, 6)*(0x40 - 0x05));
      return (r << 16) | (g << 8) | b;
    },
    tempEmiss(T){ return Math.max(0, Math.min(1.15, (T - 200)/380)); },
    setProfile(key){
      if(!this.profiles[key]) return false;
      this.profile = key;
      return true;
    }
  };

  /* ---- ДВИЖОК АНИМАЦИИ (фазы как раньше; шприц появляется в фазе 1
      для жидкой/газовой пробы, маркер гаснет на время цикла и возвращается) ---- */
  window.__qxInletUpdate = function updateInletAnim(dt){
    /* ТЕПЛОВОЕ ДВИЖЕНИЕ МОЛЕКУЛ ГАЗА в баллоне обводной линии: лёгкое
       дрожание вокруг исходных позиций (амплитуда ~1 мм, периоды у
       частиц разные) — газ «живой» всегда, независимо от цикла ввода
       пробы. Дешёвая операция: 16 позиций за кадр. */
    const GB = window._qxGasBottle;
    if(GB && GB.parts){
      const tm = performance.now()*0.001, flow = GB.flow || 0, span = GB.top - GB.bottom;
      const dtc = Math.min(0.05, Number.isFinite(dt) ? Math.max(0, dt) : 0);
      GB.parts.forEach(p=>{
        const bx = p._bx !== undefined ? p._bx : (p._bx = p.m.position.x);
        const bz = p._bz !== undefined ? p._bz : (p._bz = p.m.position.z);
        const am = 0.010 + 0.02*flow;                 // амплитуда ~1 мм, при отборе газа больше
        /* 1.30: при открытом вентиле атомы дрейфуют вверх к горловине и
           втягиваются к оси — показан отбор газа через вентиль сверху. */
        p.drift = (p.drift || 0) + dtc*flow*2.2;
        const y = GB.bottom + (((p.y0 - GB.bottom + p.drift) % span) + span) % span;
        const pull = flow*Math.max(0, Math.min(1, (y - (GB.top - 7))/7))*0.8;
        p.m.position.x = GB.x + (bx - GB.x)*(1 - pull) + Math.sin(tm*1.7 + p.ph)*am;
        p.m.position.z = GB.z + (bz - GB.z)*(1 - pull) + Math.sin(tm*1.3 + p.ph*2.0)*am;
        p.m.position.y = y + Math.sin(tm*1.1 + p.ph*0.7)*am*0.6;
      });
    }
    const A = window._qxInletAnim;
    if(A.t < 0 || A.t > A.DUR){
      // Никаких пульсирующих подсказок в сборке A.
      if(A.marker) A.marker.visible = false;
      if(window._qxTempDisplay && A.t < 0) window._qxTempDisplay.idle();   // 1.32: перерисовка только при смене значения
      return;
    }
    A.t = Math.min(A.DUR, A.t + Math.min(0.05, dt));
    const t = A.t;
    const F = window._qxInletFurnace;
    const prof = F.profiles[F.profile] || F.profiles.stable;
    const st = A.state || "solid";
    const easeS = u => u*u*u*(u*(u*6 - 15) + 10);
    const clamp01 = u => Math.max(0, Math.min(1, u));
    if(A.marker) A.marker.visible = false;
    /* «рентген»: плавно включается за PH0 и выключается в последнюю секунду */
    A.applyXray(easeS(Math.min(clamp01(t/A.PH0), clamp01((A.DUR - t)/1.0))));
    /* 1.30 — ПУСК ГАЗА-НОСИТЕЛЯ (0…PHG) и останов в конце цикла:
       маховик вентиля 1,5 оборота против часовой → стрелка HP с затухающим
       колебанием (2-й порядок, ζ=0,55) → рукоятка редуктора сжимает пружину →
       LP 2,5 бар → выходной вентиль → дозирующий клапан → поток.
       В конце: дозатор и выход закрываются, вентиль баллона закрыт, линия
       стравлена, рукоятка отпущена. Показания — учебные, не телеметрия. */
    {
      const HS = window._qxHeSupply;
      if(HS){
        const resp = tau => { if(tau <= 0) return 0; const z = 0.55, w = 9, wd = w*Math.sqrt(1 - z*z);
          return 1 - Math.exp(-z*w*tau)*(Math.cos(wd*tau) + z/Math.sqrt(1 - z*z)*Math.sin(wd*tau)); };
        const D = A.DUR, close = clamp01((t - (D - 2.15))/0.6), bleed = clamp01((t - (D - 1.75))/0.75);
        const open = easeS(clamp01(t/0.9))*(1 - easeS(close));
        const knob = easeS(clamp01((t - 0.7)/0.8))*(1 - easeS(clamp01((t - (D - 1.55))/0.55)));
        const outlet = easeS(clamp01((t - 1.4)/0.4))*(1 - easeS(clamp01((t - (D - 2.45))/0.35)));
        const meter = easeS(clamp01((t - 1.7)/0.4))*(1 - easeS(clamp01((t - (D - 2.65))/0.35)));
        const flowK = outlet*meter;
        const hp = 150*resp(t - 0.15)*(1 - easeS(bleed));
        const lp = Math.max(0, (2.5*resp(t - 0.85) - 0.18*flowK)*(1 - easeS(clamp01((t - (D - 2.3))/0.9)))*Math.min(1, hp/40));
        HS.set({open, hp, lp, knob, outlet, meter, flow: flowK});
      }
    }
    /* 1.30: строка состояния цикла A (раньше в A она не менялась и показывала
       «Готов к учебному циклу» на протяжении всего цикла). */
    {
      const el = typeof document !== 'undefined' ? document.getElementById('bcCycleState') : null;
      if(el){
        const tr = s => (window.I18N && I18N.t) ? I18N.t(s) : s;
        const msg = t < A.PHG ? tr('1. Открыть подачу гелия и продуть линию носителя.')
          : t < A.PH1 ? tr(st === 'solid' ? '2. Опустить шток с образцом в открытом тигле в кварцевый лайнер.' : st === 'gas' ? '2. Ввести иглу газоплотного шприца через септум и вытеснить газ поршнем.' : '2. Ввести иглу микрошприца через септум и вытеснить жидкость в лайнер.')
          : t < A.PH2 ? tr(st === 'gas' ? '3. Газ-носитель переносит пробу через натекатель к EI-источнику' : '3. Пары из лайнера вместе с гелием идут через натекатель к EI-источнику') + ', ' + Math.round(A.T) + ' °C'
          : t < A.DUR - 2.6 ? tr(st === 'solid' ? '4. Охладить узел и поднять тигель из лайнера.' : '4. Прекратить подачу пробы и охладить узел.')
          : tr('5. Закрыть вентили и сбросить давление линии гелия.');
        if(el.textContent !== msg) el.textContent = msg;
      }
    }
    /* ввод пробы (PHG..PH1) — по агрегатному состоянию */
    const u = clamp01((t - A.PHG)/(A.PH1 - A.PHG));
    if(st === "solid"){
      A.syringe.visible = false;
      A.group.visible = true;A.sept.visible=false;A.rodSeal.visible=t>=A.PH1&&t<A.PH2;
      let y = A.homeY;
      if(t < A.PH1)      y = A.homeY + (A.workY - A.homeY)*easeS(u);
      else if(t < A.PH2) y = A.workY;
      else               y = A.workY + (A.homeY - A.workY)*easeS(clamp01((t - A.PH2)/(A.DUR - 1.0 - A.PH2)));
      A.group.position.y = y;
    } else {
      A.group.position.y = A.homeY;
      A.group.visible = false;A.sept.visible=true;A.rodSeal.visible=false;
      /* шприц: опускание (игла прокалывает септум) → впрыск → извлечение */
      const low = A.syringeTipWorkY;
      const k = u < 0.4 ? easeS(u/0.4) : (u < 0.7 ? 1 : 1 - easeS((u - 0.7)/0.3));
      A.syringe.visible = t < A.PH1;
      A.syringe.position.y = A.homeSyrY - (A.homeSyrY - low)*k;
      A.syringePlunger.position.y=barrelBottom+barrelLength-.1-1.2*clamp01((u-.4)/.3);
      for(const column of A.sampleColumns)column.scale.y=A.syringePlunger.position.y-barrelBottom-.03;
    }
    /* Сжатое воспроизведение подготовленного сценария, не вымышленный рамп. */
    if(t>=A.PH1&&!A.transferView){
      const end=A.flows.sample.curve.getPointAt(.99);
      window._qx3d?.setCamera({rotY:1.05,rotX:.25,dist:Math.max(16,Math.abs(end.z-A.port.z)*1.8),target:[end.x/2,A.port.y/2,(A.port.z+end.z)/2]});
      A.transferView=true;
    }
    if(t>=A.PH1 && t<A.PH2 && !A.doseOpened){if(!window.QXInletSession.model.open()){A.restore();A.t=-1;return;}A.doseOpened=true;}
    if(t>=A.PH2)window.QXInletSession.finish();
    const safety=window.QXInletSession.tick(Math.min(.05,dt)*5);
    if(!safety || safety.fault){A.restore();A.t=-1;return;}
    A.T=safety.temperaturesC[0];
    A.heaterMat.emissive.setHex(F.tempColor(A.T));
    A.heaterMat.emissiveIntensity = 0.12 + F.tempEmiss(A.T);
    if(A.dispMat) A.dispMat.emissiveIntensity = 0.2 + Math.max(0, (A.T - 100)/500);
    if(window._qxTempDisplay) window._qxTempDisplay.update(A.T, window._qxTempDisplay.svNow());   // 1.32: живое табло PV/SV
    /* интенсивности потоков */
    const fade = clamp01((A.DUR - 2.4 - t)/0.5);
    const cfg=window.QXInletSession.model.config,split=QXInletFlow.split(cfg.totalCarrierSccm,safety.valveOpen?cfg.flowSccm:0);
    const carrierOn = window.QXInletSession.model.signals.pumpReady&&cfg.totalCarrierSccm>0?clamp01((t-1.8)/.5)*fade:0;
    const sampleOn = safety.valveOpen&&cfg.flowSccm>0&&t>=A.PH1&&t<A.PH2?clamp01((t-A.PH1)/.5):0;
    const ventOn = split.exhaustSccm>0?carrierOn:0;
    // Стрелки показывают направление, а не измеренную скорость или концентрацию.
    const drive = (f, on, startU)=>{
      const n = f.arrows.length;
      f.mat.opacity = 0.95*on;
      f.arrows.forEach((g, i)=>{
        if(on < 0.02){ g.visible = false; return; }
        const ph = (t*f.speed + i/n) % 1;
        if(ph < (startU || 0)){ g.visible = false; return; }
        g.visible = true;
        g.position.copy(f.curve.getPointAt(ph));
        g.quaternion.setFromUnitVectors(FLOW_UP, f.curve.getTangentAt(ph).normalize());
        /* стрелки плавно вырастают у начала пути и тают у конца — без «выскакивания» */
        const edge = Math.min(1, (ph - (startU || 0))/0.025, (1 - ph)/0.025);
        g.scale.setScalar(Math.max(0.05, edge)*(f.sizeAt ? f.sizeAt(g.position) : 1));
      });
    };
    drive(A.flows.carrier, carrierOn, 0);
    /* твёрдая проба стартует из тигля, жидкая/газ — от кончика иглы (верх лайнера) */
    drive(A.flows.sample, sampleOn, st === "solid" ? 0.02 : 0);
    drive(A.flows.vent, ventOn, 0);
    if(A.t >= A.DUR){ A.restore(); A.group.visible = false; A.t = -1; const el = typeof document !== 'undefined' ? document.getElementById('bcCycleState') : null; if(el) el.textContent = (window.I18N && I18N.t) ? I18N.t('Готов к учебному циклу') : 'Готов к учебному циклу'; }       // цикл завершён → маркер вернётся
  };
  /* ленивая регистрация: объект window._qx3d создаётся ниже (блок _qx3d API),
     поэтому функция хранится глобально и вешается на _qx3d при его создании */
  window.__qxPlayInlet = function(){ if(window._qxInletAnim) window._qxInletAnim.start(); };


  qxModuleContext={THREE,root:assemblyGroup,info:PART_INFO,annulusPlate,holedPlate,perforatedShell,thickShell,hipace80:buildHiPace80,hipaceBracket,boltStack,sourceZ:zSourceCenter,detectorZ:dynZ,studioEnvMap,srcCapiR,srcCapiWall,capiZ:capiZ0,sourceRepZ:srcRepZ,sourceApertureR:srcRepApR,railY:-(chamberR+hR*.35),floorY:-(hR+pumpPortLen)-(pumpPortR*2.6)*1.15-hR*.30,aObjects:assemblyGroup.children.slice(qxAStartIndex).filter(o=>o.userData.part!=="inletController"||o.userData.circuit==="harness"),capOutZ:srcCapZ-srcCapThk/2,sourceRepBackZ:srcRepZ-srcRepThk/2};
  return {qxModuleContext};
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/inlet-a.js");
