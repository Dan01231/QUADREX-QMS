/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «source-internals» — электроды ионного источника: репеллер, катод, анодная сетка, линза, скиммер
   ---- 1.39: код перенесён без изменений из buildAssembly (src/model3d/assembly.js); вызов —
   QXUnits.run('source-internals', K) при cfg.visInternals. Первая строка функции берёт из общего набора K только
   нужные узлу имена (размеры, материалы, генераторы деталей buildAssembly). */
QXUnits.register('source-internals', function(K){
  const {annulusPlate, assemblyGroup, cfg, chamberLen, chamberR, hexNut, holedPlate, lensThickness, metalMat, nutMat,
    srcAnR, srcAnZ0, srcAnZ1, srcCapThk, srcCapZ, srcFilR, srcFilTheta, srcFilTube, srcFilZ, srcLensFeedZ,
    srcLensLeadR, srcOv, srcRepApR, srcRepR, srcRepThk, srcRepZ, srcSkimApexZ, srcSkimApR, srcSkimBaseR, srcSkimBaseZ,
    srcSkimWall, srcStemHoleR, srcStemR, srcStemY, wallThk, zBellowsFrontCenter} = K;
  currentPart = "sourceInternals";
  // Внутренний механизм источника (существует независимо от корпуса): репеллер/
  // экстракционный электрод -> зона ионизации -> скиммер (переход в высокий вакуум).
  /* ИСПРАВЛЕНО — по требованию «должно быть понятно, как туда ионы проходят»:
     1) РЕПЕЛЛЕР собирался из открытой обечайки и двух ПЛОСКИХ кольцевых торцов —
        цилиндрической стенки самой апертуры не было, поэтому у «полой» детали по
        кромке отверстия просматривалась пустота внутри. Теперь это одна плита,
        выдавленная по контуру с отверстием: реальная апертура со своей стенкой.
     2) ШТОК РЕПЕЛЛЕРА стоял РОВНО НА ОСИ ПУЧКА и проходил через центральную апертуру
        крышки — то есть затыкал канал ввода пробы и вдобавок пересекался с телом
        капилляра на длине 0.07·L. Перенесён на y = −0.46·R в свою апертуру крышки,
        развязан керамической втулкой с юбками и заканчивается наружной клеммой:
        электрод получил и крепление, и питание, а канал пробы освободился.
     3) СТОЙКИ НАКАЛА упирались в ГЛУХУЮ стенку (никакого ввода) и касались кольца
        катода по касательной. Теперь каждая стойка — ступенчатый токоподвод от
        РЕАЛЬНОГО торца изолятора своего ввода до конца проволоки катода, а конец
        заделан в обжимную гильзу, соосную самой проволоке; сам катод сделан
        РАЗОМКНУТЫМ кольцом — у нити накала два конца, а не бесконечный тор, и видно,
        куда именно подходит ток.
     4) СКИММЕР был конусом НУЛЕВОЙ толщины: ни стенки, ни кромки отверстия. Теперь
        это тело вращения с реальной толщиной стенки и кольцевой площадкой у
        отверстия; диафрагма-держатель тоже стала плитой с настоящей апертурой, и
        газ проходит только через отверстие — это и есть перепад давления ступеней.
     Итоговый тракт читается одной цепочкой: сквозной канал капилляра -> апертура
     репеллера -> зона ионизации у кольцевого катода -> отверстие скиммера -> линза. */
  const srcCeramicMat = new THREE.MeshStandardMaterial({color:0xe8e2d4, roughness:0.55, metalness:0.05});
  const srcSteelMat = metalMat(0x7d8b99, {roughness:0.4});
  const srcDarkMat = metalMat(0x39434f, {roughness:0.5});
  const repMat = new THREE.MeshStandardMaterial({color:0x6fdc8c, emissive:0x2f6b40,
    emissiveIntensity:0.35, metalness:0.5, roughness:0.35, side:THREE.DoubleSide});

  // репеллер: плита с НАСТОЯЩЕЙ центральной апертурой (проход пробы к зоне ионизации)
  currentPart = "repeller";
  const rep = annulusPlate(srcRepApR, srcRepR, srcRepThk, repMat, 56);
  rep.position.z = srcRepZ - srcRepThk/2;
  rep.userData.feature='repellerPlate';
  assemblyGroup.add(rep);
  const repBackZ = srcRepZ - srcRepThk/2;                       // задняя плоскость плиты
  const repFrontZ = srcRepZ + srcRepThk/2;                      // рабочая плоскость (к пучку)

  /* ИСПРАВЛЕНО: репеллер держался ТОЛЬКО штоком, причём шток входил в плиту вслепую —
     круглый стержень протыкал плоскость без бобышки, и вся плита Ø4.25 висела на этом
     единственном стыке (статически неопределимая подвеска, которой в приборе быть не
     может). Теперь: (1) под шток на задней стороне плиты стоит приварная бобышка с
     расточкой — стык «цилиндр в бобышку», а не «стержень в плоскость»; (2) плита
     опирается на ТРИ керамические стойки, идущие от внутренней плоскости задней крышки
     (углы 90/210/330°, радиус 0.452·R), стянутые винтами через плиту. Узел определён
     тремя точками, и по модели видно, чем электрод изолирован от корпуса. */
  const stem=QXConnections.kit(assemblyGroup,'repeller','source'),zStem=z=>[0,srcStemY,z];
  const stemHeld=window.QXInlets?.mode!=='C';
  const repBoss=stem.pin('repellerBoss',zStem(repBackZ-chamberLen*.032),zStem(repBackZ),srcStemR*2,
    srcSteelMat,srcStemR+.002,40);

  /* ИСПРАВЛЕНО (вторая половина той же непонятности): распорки были собраны РОВНО из
     того же набора деталей, что изолятор гермоввода — гладкий керамический цилиндр
     того же радиуса плюс тор-юбка на середине. В камере получалось четыре одинаковых
     керамических стержня от крышки к плите, три из которых упираются в крышку, а один
     почему-то уходит наружу, и отличить их было нельзя. Теперь распорка выглядит как
     механическая деталь: стальная опорная втулка на внутренней плоскости крышки,
     точёная керамическая стойка с буртиками по торцам (LatheGeometry, торцы закрыты
     осевыми точками профиля) и шестигранная головка стяжного винта на рабочей стороне
     плиты. Юбок у распорок больше нет — юбки остались признаком настоящего ввода. */
  const soR = chamberR*0.045, soRad = chamberR*0.452;
  const soZ0 = srcCapZ + srcCapThk/2 - srcOv;                   // в теле задней крышки
  const soZ1 = repBackZ + srcOv;                                // в теле плиты репеллера
  const soLen = soZ1 - soZ0;
  const soProfile = [[0, 0], [soR*1.28, 0], [soR*1.28, soLen*0.10], [soR, soLen*0.16],
    [soR, soLen*0.84], [soR*1.28, soLen*0.90], [soR*1.28, soLen], [0, soLen]]
    .map(p=> new THREE.Vector2(p[0], p[1]));
  const soGeo = new THREE.LatheGeometry(soProfile, 20);
  const soFerrT = chamberLen*0.026, soHeadT = chamberLen*0.022;
  [0.5, 7/6, 11/6].forEach(k=>{
    const a = Math.PI*k;
    const px = Math.cos(a)*soRad, py = Math.sin(a)*soRad;
    const post = new THREE.Mesh(soGeo, srcCeramicMat);
    post.rotation.x = Math.PI/2;                                // локальная +Y -> глобальная +Z
    post.position.set(px, py, soZ0);
    assemblyGroup.add(post);
    // стальная опорная втулка: керамика ВЫХОДИТ из неё, а не упирается в плоскость крышки
    const soFerr = new THREE.Mesh(
      new THREE.CylinderGeometry(soR*1.45, soR*1.45, soFerrT + srcOv, 16), srcSteelMat);
    soFerr.rotation.x = Math.PI/2;
    soFerr.position.set(px, py, soZ0 + soFerrT/2 - srcOv/2);
    assemblyGroup.add(soFerr);
    // головка стяжного винта на рабочей стороне плиты (утоплена в металл на srcOv)
    assemblyGroup.add(hexNut(new THREE.Vector3(px, py, repFrontZ - srcOv + soHeadT/2),
      new THREE.Vector3(0,0,1), soR*1.9, soHeadT, nutMat));
  });

  /* шток репеллера — вне оси пучка, сквозь свою апертуру задней крышки: торец утоплен
     в тело плиты репеллера (стык плоскость-в-тело, а не касание). Наружная часть —
     полноценный гермоввод: керамика сидит в приварном воротнике и мини-фланце
     (построены вместе с крышкой), дальше накидная гайка, колпачок и кабель.
     ИСПРАВЛЕНО: керамика выходила из крышки всего на 0.14·L, и обе юбки изолятора
     попадали в тело нового мини-фланца (юбка требует 0.22 юнита, свободной керамики
     оставалось 0.19). Вылет увеличен до 0.30·L, юбки вынесены наружу ЗА фланец, а
     гайка, колпачок, кабель и торец штока пересчитаны от нового торца керамики.
     Радиус керамики поднят с 1.02 до 1.06·r_отв: при 1.02 перекрытие с кромкой
     апертуры составляло 0.005 юнита — на такой посадке кромка «мигала». */
  const busR = srcStemHoleR*1.06;                                 // керамика перекрывает кромку
  const busZ1 = srcCapZ + srcCapThk/2 + chamberLen*0.015;         // торец в объёме камеры
  const busZ0 = srcCapZ - srcCapThk/2 - chamberLen*0.30;          // наружный торец керамики
  const stemNutT = chamberLen*0.036;
  const stemNutC = busZ0 - chamberLen*0.006;                      // гайка НАДВИНУТА на керамику
  const bootZ1 = stemNutC - stemNutT/2 + chamberLen*0.02;         // торец колпачка заходит В гайку
  const bootZ0 = bootZ1 - chamberLen*0.075;
  const stemZ1=repBackZ,stemZ0=bootZ0+chamberLen*.019;
  const ext=QXConnections.kit(assemblyGroup,'hvFeed','source');
  const stud=stem.pin('repellerStem',zStem(stemZ0),zStem(stemZ1),srcStemR,srcSteelMat,0,32);
  // Буртик остается снаружи. В зоне фланца у втулки и штока разные отверстия.
  const neckR=srcStemHoleR*.946,shoulderZ=busZ0+chamberLen*.20;
  ext.pin('repellerBush',zStem(busZ0),zStem(shoulderZ),busR,srcCeramicMat,srcStemR+.002,36);
  ext.pin('repellerSleeve',zStem(shoulderZ),zStem(busZ1),neckR,srcCeramicMat,srcStemR+.002,36);
  if(!stemHeld)ext.pin('repellerBlankPlug',zStem(busZ0),zStem(busZ1),srcStemR+.002,srcCeramicMat,0,36);
  currentPart='hvFeed';
  /* юбки изолятора: отсчитываются от НАРУЖНОЙ плоскости крышки и обе лежат за
     мини-фланцем (0.115·L и 0.185·L против кромки фланца 0.0735·L; полуширина юбки
     0.0334·L, значит ближняя юбка не доходит до фланца на 0.008·L). Внутренний радиус
     тора 1.34 − 0.44 = 0.90·busR — юбка сидит на теле втулки, а не висит вокруг неё. */
  [0.115, 0.185].forEach(t=>{
    const rib = new THREE.Mesh(new THREE.TorusGeometry(busR*1.34, busR*0.44, 10, 22), srcCeramicMat);
    rib.position.set(0, srcStemY, srcCapZ - srcCapThk/2 - chamberLen*t);
    assemblyGroup.add(rib);
  });
  // Съемный контакт штока. Для режима C отверстие закрыто диэлектрической заглушкой.
  const metal=K.hexNutB(new THREE.Vector3(0,srcStemY,stemNutC),new THREE.Vector3(0,0,-1),
    srcStemR*3.6,stemNutT,nutMat,busR+.002);
  ext.place(metal,'repellerLeadNut');
  // Шестигранник был надвинут на торец керамики, но имел сквозное
  // отверстие без опоры. Кольцо до торца втулки образует ступеньку.
  // 48 сегментов совпадают с расточкой. В C шляпка заглушки занимает
  // тот же проход, что изолирующий колпачок штока в остальных режимах.
  const nutFace=stemNutC-stemNutT/2,bootR=srcStemR*1.5;
  ext.pin('repellerNutSeat',zStem(nutFace),zStem(busZ0),busR+.002,nutMat,bootR,48);
  if(!stemHeld)ext.pin('repellerBlankHead',zStem(nutFace),zStem(busZ0),bootR,srcCeramicMat,0,48);
  if(stemHeld){
    const cableMat=metalMat(0x14181d,{roughness:.75,metalness:.2});
    const start=bootZ0-chamberLen*.10,contact=start+chamberLen*.032;
    stem.pin('repellerBoot',zStem(bootZ0),zStem(busZ0),bootR,cableMat,srcStemR+.003,48);
    stem.pin('repellerSocket',zStem(contact-.031),zStem(contact),srcStemR*.77,stem.gold);
    stem.pin('repellerSocketLiner',zStem(start),zStem(contact-.031),srcStemR*.77,stem.gold,srcStemR*.39);
    stem.pin('repellerOutside',zStem(start),zStem(contact),chamberR*.042,cableMat,srcStemR*.793,32);
    stem.wire('repellerTail','Гнездо отражателя','Шток отражателя',
      [zStem(contact),zStem(stemZ0)],chamberR*.042,cableMat,0,{strip:0});
  }

  /* узел ионизации: разомкнутое кольцо катода + два токоподвода к его концам.
     Дуга кольца идёт от образующей первого ввода до образующей второго, поэтому
     оба конца проволоки лежат ровно на радиусах, по которым подходят стойки. */
  currentPart = "filament";
  const fil = new THREE.Mesh(
    new THREE.TorusGeometry(srcFilR, srcFilTube, 8, 96, Math.PI*1.44),
    new THREE.MeshStandardMaterial({color:0xffb454, emissive:0xff8a2a, emissiveIntensity:0.6, roughness:0.4}));
  fil.rotation.z = srcFilTheta[0];
  fil.position.z = srcFilZ;
  assemblyGroup.add(fil);
  /* ИСПРАВЛЕНО — это и есть «криво подключённые» токоподводы на скриншоте.
     (1) Подвод был ОДНИМ стержнем постоянного диаметра от изолятора до самого кольца:
         жёсткая стойка Ø0.21 подходила к проволоке Ø0.18 и обрывалась на её оси —
         стык читался как случайное касание двух труб.
     (2) Стык закрывался «зажимом» — цилиндром, ось которого стоит ПОПЕРЁК проволоки
         (та же ось, что у стойки). Открытый срез дуги (TorusGeometry с параметром arc
         торцами не закрыт) попадал в этот цилиндр лишь по касательной, поэтому по
         кромке проволоки был виден тёмный полумесяц, а сама деталь выглядела надетой
         на нить шайбой, а не соединением.
     Теперь узел собран как настоящая заделка нити накала: ступенчатый токоподвод
     (жёсткая стойка от штыря гермоввода + тонкий вывод к нити) и ОБЖИМНАЯ ГИЛЬЗА,
     соосная самой проволоке: она перекрывает срез дуги на 0.34 своей длины, и внутрь
     неё же заходит торец вывода — открытых торцов в стыке не остаётся. */
  const crimpLen = 0.16, crimpR = 0.05;           /* 1.36: гильза Ø1,0 × 1,6 мм на нити Ø0,4 мм */
  srcFilTheta.forEach((th, si)=>{
    const u = new THREE.Vector3(Math.cos(th), Math.sin(th), 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), u);
    const rIn = chamberR - wallThk;                              // внутренний торец керамики
    const filKit=QXConnections.kit(assemblyGroup,'filament','source');
    const at=r=>[u.x*r,u.y*r,srcFilZ];
    const rStep=srcFilR+chamberR*.30;
    const post=filKit.pin('filamentPost',at(rStep),at(rIn),chamberR*.036,srcSteelMat,0,20);
    post.userData.port=si;
    filKit.rigid('filamentTail','Стойка накала '+(si+1),'Обжим нити '+(si+1),
      [at(rStep),at(srcFilR+crimpR)],.035,srcSteelMat);
    // обжимная гильза: ось по КАСАТЕЛЬНОЙ, в ту сторону, куда уходит тело дуги
    const b = new THREE.Vector3(-Math.sin(th), Math.cos(th), 0);
    if(si) b.negate();                                           // у второго конца дуга идёт назад
    const start=new THREE.Vector3(u.x*srcFilR,u.y*srcFilR,srcFilZ);
    const p0=start.clone().addScaledVector(b,-crimpLen*.34),p1=start.clone().addScaledVector(b,crimpLen*.66);
    const crimp=filKit.pin('filamentCrimp',p0,p1,crimpR,srcDarkMat,srcFilTube+.003,40);
    crimp.userData.port=si;
    filKit.pin('filamentBead',p0,start,srcFilTube,srcSteelMat,0,20);
  });

  /* 1.36: АНОДНАЯ СЕТКА. До 1.36 в источнике не было электрода, к которому ускоряются электроны накала:
     энергия ионизирующих электронов ничем не задавалась. Теперь внутри кольца катода стоит клетка Ø9 × 5 мм
     из молибденовой проволоки Ø0,2 мм: 12 продольных проволок на четырёх обручах. Плоскость катода
     проходит между средними обручами, поэтому электроны летят к оси между проволоками и ионизируют газ
     внутри клетки; ионы выталкиваются репеллером к отверстию скиммера. Клетка висит на двух штангах Ø1 мм
     у переднего обруча: штанга −x приварена к штырю ввода анода (утоплен в его керамику), штанга +x
     заделана в керамическую стойку на стенке камеры. В режиме C EI-узел отключён — сетка скрывается
     вместе с катодом и репеллером. */
  currentPart = "anode";
  { const anMat = metalMat(0xb9c3cc, {roughness:0.35, metalness:0.9});
    const anL = srcAnZ1 - srcAnZ0;
    for(let k=0;k<4;k++){
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(srcAnR, 0.015, 8, 72), anMat);
      hoop.position.z = srcAnZ0 + anL*k/3; hoop.userData.feature = "anodeHoop"; assemblyGroup.add(hoop);
    }
    const wires = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.010, 0.010, anL, 6), anMat, 12);
    const m4 = new THREE.Matrix4(), one = new THREE.Vector3(1,1,1);
    const qW = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), Math.PI/2);
    for(let k=0;k<12;k++){ const a = k*Math.PI/6;
      m4.compose(new THREE.Vector3(srcAnR*Math.cos(a), srcAnR*Math.sin(a), (srcAnZ0 + srcAnZ1)/2), qW, one); wires.setMatrixAt(k, m4); }
    wires.instanceMatrix.needsUpdate = true; wires.userData.feature = "anodeGridWires"; assemblyGroup.add(wires);
    const rIn=chamberR-wallThk,rStand=rIn-.75;
    const rodX = (x0, x1, feat)=>{
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, Math.abs(x1 - x0), 12), anMat);
      m.rotation.z = Math.PI/2; m.position.set((x0 + x1)/2, 0, srcAnZ1); m.userData.feature = feat; assemblyGroup.add(m); return m; };
    QXConnections.kit(assemblyGroup,'anode','source').rigid('anodeFeedRod','Ввод анода','Обруч сетки',
      [[-rIn,0,srcAnZ1],[-srcAnR-.015,0,srcAnZ1]],.05,anMat);
    rodX(srcAnR - 0.015, rStand + 0.06, "anodeSupportRod");
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, rIn + 0.04 - rStand, 16), srcCeramicMat);
    st.rotation.z = Math.PI/2; st.position.set((rStand + rIn + 0.04)/2, 0, srcAnZ1); st.userData.feature = "anodeStandoff"; assemblyGroup.add(st);
  }

  /* 1.36: ПРОВОД СРЕДНЕГО ЭЛЕКТРОДА ЛИНЗЫ. До 1.36 «под потенциалом» был только светящийся материал
     электрода — питание к нему не подходило. Провод в каптоновой изоляции Ø0,7 мм идёт от штыря ввода
     «линза» радиально внутрь, вдоль оси сквозь отверстие держателя скиммера (r 17,5 мм), у торца камеры
     переходит внутрь прохода сильфона (r 14,5 мм < 16,5 мм), проходит отверстия опорной плиты и первого
     электрода и приварен к среднему электроду. */
  if(cfg.visLens && cfg.visSource){
    currentPart = "sourceWire";
    const bend = (corners, backs, step)=>{
      const out = [], line = (a, b)=>{ const n = Math.max(1, Math.round(a.distanceTo(b)/step));
        for(let k = out.length ? 1 : 0; k <= n; k++) out.push(a.clone().lerp(b, k/n)); };
      let from = corners[0];
      for(let i=1;i<corners.length-1;i++){
        const V = corners[i], N = corners[i+1], d = backs[i-1];
        const A0 = V.clone().addScaledVector(V.clone().sub(from).normalize(), -d), C0 = V.clone().addScaledVector(N.clone().sub(V).normalize(), d);
        line(from, A0);
        for(let k=1;k<=8;k++){ const t = k/8, w = 1 - t;
          out.push(new THREE.Vector3(w*w*A0.x + 2*w*t*V.x + t*t*C0.x, w*w*A0.y + 2*w*t*V.y + t*t*C0.y, w*w*A0.z + 2*w*t*V.z + t*t*C0.z)); }
        from = C0;
      }
      line(from, corners[corners.length-1]);
      return out;
    };
    const rPinL=chamberR-wallThk;
    const zEnd=zBellowsFrontCenter-lensThickness/2;
    const pts = bend([new THREE.Vector3(-rPinL, 0, srcLensFeedZ), new THREE.Vector3(-srcLensLeadR[0], 0, srcLensFeedZ),
      new THREE.Vector3(-srcLensLeadR[0], 0, srcSkimBaseZ + 0.22), new THREE.Vector3(-srcLensLeadR[1], 0, srcSkimBaseZ + 0.42),
      new THREE.Vector3(-srcLensLeadR[1], 0, zEnd)], [0.15, 0.08, 0.08], 0.03);
    QXConnections.kit(assemblyGroup,'sourceWire','source').wire('lensLead','Ввод линзы','Средний электрод',
      pts,.035,0xc07a2c,0,{smooth:true,strip:.046});
    currentPart = "sourceInternals";
  }

  /* скиммер: тело вращения с РЕАЛЬНОЙ толщиной стенки. Вершина с отверстием
     обращена НАВСТРЕЧУ потоку (−z), основание открыто в сторону линзы. */
  currentPart = "skimmer";
  const skimH = srcSkimBaseZ - srcSkimApexZ;
  const skimProfile = [
    new THREE.Vector2(srcSkimApR, 0),                           // кромка отверстия, внутри
    new THREE.Vector2(srcSkimBaseR, skimH),
    new THREE.Vector2(srcSkimBaseR + srcSkimWall, skimH),
    new THREE.Vector2(srcSkimApR + srcSkimWall, 0),              // кольцевая площадка у отверстия
    new THREE.Vector2(srcSkimApR, 0)
  ];
  const skim = new THREE.Mesh(new THREE.LatheGeometry(skimProfile, 56),
    metalMat(0x8d99a6, {roughness:0.3, side:THREE.DoubleSide}));
  skim.rotation.x = Math.PI/2;                                  // локальная +Y -> глобальная +Z
  skim.position.z = srcSkimApexZ;
  assemblyGroup.add(skim);
  /* диафрагма-держатель скиммера: плита с апертурой, перекрывает зазор конус-стенка.
     ИСПРАВЛЕНО два стыка: (1) наружный радиус плиты брался от МНИМОЙ внутренней
     поверхности стенки (chamberR − 0.4·wallThk = 3.498), тогда как обечайка камеры —
     ОДНА цилиндрическая поверхность радиуса chamberR = 3.54 (толщина стенки в модели
     материализована только расточками отверстий). Плита не доходила до стенки на
     0.042 юнита и висела в камере с кольцевым просветом по всему периметру — сквозь
     него просматривался объём. Теперь кромка выпущена ЗА поверхность обечайки
     (1.006·chamberR), то есть стенка проходит сквозь тело плиты и щели нет.
     (2) Основание конуса упиралось кольцевым торцом РОВНО в плоскость плиты (обе
     поверхности при z = srcSkimBaseZ) — плита сдвинута вперёд на srcOv, конус
     кончается внутри её тела. */
  /* 1.36: в держателе — отверстие Ø1,2 мм под провод линзы (r 17,5 мм, −x) */
  const skimMount = holedPlate(chamberR-wallThk*.90, [{x:0, y:0, r:srcSkimBaseR*0.95}, {x:-srcLensLeadR[0], y:0, r:0.06}], chamberLen*0.03,
    new THREE.MeshStandardMaterial({color:0x39434f, metalness:0.6, roughness:0.5, side:THREE.DoubleSide}), 48);
  skimMount.position.z = srcSkimBaseZ - chamberLen*0.03 + srcOv;
  assemblyGroup.add(skimMount);
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/source-internals.js");
