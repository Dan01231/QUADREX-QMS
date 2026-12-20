/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* Интерьер используется по умолчанию. Режим сетки оставляет прежний инженерный вид. */
let scene3dBgId = "hangar";
const SCENE_BG_LIST = [
  {id:"hangar",label:"Дневной ангар"},
  {id:"night",label:"Ночная смена"},
  {id:"basic",label:"Координатная сетка"}
];
/* ---- справочник узлов 3D-модели для интерактивных подсказок при наведении ---- */
let currentPart = null;
const PART_INFO = {
  rod: {title:"Стержни квадруполя", desc:"Четыре золочёных стержня радиусом 4,59 мм образуют квадрупольный фильтр с апертурой r₀ = 4,00 мм. На паре X напряжение U − V·cos(ωt + θ₀), на паре Y — противоположное. Поле отклоняет ионы в зависимости от m/z и начальных условий."},
  insulator: {title:"Керамический изолятор", desc:"Ребристая стойка из Al₂O₃ крепит стержень, находящийся под ВЧ-напряжением, к заземлённой опорной плате. Рёбра удлиняют путь утечки по поверхности и повышают напряжение поверхностного пробоя."},
  mountPlate: {title:"Опорная плата держателя", desc:"Торцевая плата Ø51 мм с центральным отверстием под пучок прижата к переходному фланцу сильфона и привинчена к нему восемью винтами M3. Через керамические стойки она задаёт соосность стержней — ключевое условие высокого разрешения фильтра."},
  housing: {title:"Камера анализатора", desc:"Труба Ø60 мм образует вакуумную оболочку квадрупольного фильтра; откачка ведётся через боковой патрубок. Давление 10⁻⁵ Торр — сценарная цель расчёта, а не паспортный предел. Полупрозрачная стенка служит только для осмотра внутренних узлов."},
  flange: {title:"Фланцевый стык корпуса", desc:"Разборный стык корпуса анализатора и сильфона: приварной фланец Ø86 × 5 мм, медная прокладка, переходной фланец сильфона, 8 болтов M4 с шайбами и гайками. Диаметр ограничен лонжеронами рамы, поэтому фланец нестандартный."},
  pumpPort: {title:"Патрубок откачки", desc:"Приварной патрубок 3/4″ на боку камеры анализатора с фланцем DN 16 CF: канал Ø16,1 × 21 мм ограничивает проводимость (≈ 32 л/с по He) — эти размеры использует вакуумный расчёт. Внутри — защитная крестовина."},
  turbo: {title:"Турбомолекулярный насос HiPace 80", desc:"Pfeiffer HiPace 80 с TC 110, DN 63 CF-F (кандидат паспорта): 90 000 об/мин, 67 л/с по N₂, 58 л/с по He. Лежит горизонтально, присоединён к патрубку через переходной фланец DN 63/16 CF и опирается кронштейном на резьбовые отверстия M5 основания; выход DN 16 ISO-KF. Наружный контур — по габаритному чертежу изготовителя (155,2 мм, блок TC 110 сбоку), внутренности — учебная реконструкция."},
  backing: {title:"Форвакуумный насос", desc:"Двухступенчатый мембранный насос Pfeiffer MVP 015-2 создаёт безмасляное предварительное разрежение на выходе ТМН; без него турбомолекулярный насос не выходит на рабочий режим. Две оппозитные мембранные головки приводятся эксцентриком двигателя и соединены межступенчатой трубкой с клапаном газобалласта. Габарит 286,5 × 163 × 154 мм; внутренние детали — функциональная учебная реконструкция."},
  hose: {title:"Форвакуумная магистраль", desc:"Сильфонный шланг DN 16 (нерж. сталь, Ø22 мм) от выхода ТМН DN 16 ISO-KF к переходнику G 1/8″ → KF 16 на входе MVP 015-2. На обоих концах — соединение ISO-KF: пара фланцев Ø30 мм, центрирующее кольцо с уплотнением и шарнирный хомут."},
  electricalCabinet: {title:"Единый электрический блок",desc:"Настольный приборный корпус 220 × 220 × 170 мм объединяет ВЧ/DC-генератор, контроллер нагрева и сетевое питание; отсеки разделены заземлённым экраном. На лицевой панели — индикатор U и V, кнопки пуска и остановки ВЧ, терморегулятор и аварийная кнопка отключения нагрева. На тыльной — четыре ВЧ-выхода, разъём вакуумметра, вводы термопары и нагрева, сетевой ввод C14 с предохранителем и клемма заземления."},
  generator: {title:"Генератор ВЧ/DC", desc:"Генератор формирует постоянное напряжение U и ВЧ-амплитуду V частотой 1,2 МГц для стержней квадруполя. Отношение U/V задаёт положение рабочей точки на диаграмме устойчивости Матье и тем самым разрешение фильтра."},
  cable: {title:"Высоковольтные фидеры", desc:"Экранированные ВЧ-фидеры подводят напряжение к каждому из четырёх стержней через керамические гермовводы корпуса. Фидеры пар X и Y работают в противофазе; цвет изоляции обозначает фазу."},
  gauge: {title:"Вакуумметр PKR 251", desc:"Широкодиапазонный вакуумметр Pfeiffer PKR 251 (кандидат паспорта): датчик Пирани и инверсно-магнетронный датчик с холодным катодом, 5·10⁻⁹…1000 мбар. Стоит на приварном патрубке 1,5″ с фланцем DN 40 CF; кабель от разъёма GO 6 идёт к входу «ВАКУУММЕТР» блока."},
  endFlange: {title:"Торцевой стык камеры", desc:"Крышка камеры и приварной фланец обечайки стянуты ленточным хомутом с U-профилем и одним стяжным болтом наверху. Между фланцами — уплотнительное кольцо из FKM на центрирующем кольце; стык разбирается для обслуживания источника или детектора."},
  bellows: {title:"Сильфонный переход", desc:"Гидроформованный сильфон Ø33/41 мм, 11 гофр: компенсирует несоосность и тепловые деформации. К корпусу — на переходном фланце, к камере — приварной манжетой; внутри переднего сильфона закреплена линза Эйнцеля."},
  lens: {title:"Фокусирующая линза", desc:"Трёхэлектродная линза Эйнцеля внутри переднего сильфона фокусирует пучок на входную апертуру квадруполя. Средний электрод получает фокусирующий потенциал через ввод линзы, крайние соединены штифтом с заземлённой опорной плитой."},
  sourceChamber: {title:"Камера EI-источника", desc:"Вакуумная зона электронной ионизации и формирования ионного пучка. Энергия электронов и осевая энергия ионов — разные величины; выход ионов требует калибровки."},
  capillary: {title:"Ввод нейтральной пробы", desc:"Полый канал доставляет дозированную парогазовую пробу в вакуумный EI-источник. Не является атмосферным API-интерфейсом. Расход ограничивает отдельный натекатель."},
  sourceInternals: {title:"Ионная оптика источника", desc:"Репеллер, анодная сетка с кольцевым катодом и скиммер образуют ионную оптику источника. Ионы рождаются внутри сетки, репеллер выталкивает их к отверстию скиммера, а скиммер пропускает к линзе только центральную часть потока."},
  repeller: {title:"Репеллер и его подвеска", desc:"Выталкивающий электрод с центральной апертурой напуска: его потенциал уводит ионы из зоны ионизации к скиммеру. Плита закреплена на трёх керамических распорках — они только держат её и наружу не выходят."},
  filament: {title:"Кольцевой катод", desc:"Разомкнутое кольцо вольфрамовой проволоки Ø0,4 мм вокруг анодной сетки. Нагретая током нить испускает термоэлектроны; они ускоряются к сетке и ионизируют молекулы пробы внутри неё."},
  anode: {title:"Анодная сетка", desc:"Цилиндрическая клетка Ø9 × 5 мм из молибденовой проволоки внутри кольца катода. Потенциал сетки на 70 В выше потенциала нити, поэтому электроны ускоряются к оси, проходят между проволоками и ионизируют пробу внутри клетки."},
  anodeFeed: {title:"Ввод анодной сетки", desc:"Керамический гермоввод на мини-фланце CF подаёт на анодную сетку её потенциал. Разность потенциалов сетки и нити задаёт энергию ионизирующих электронов, обычно 70 эВ."},
  lensFeed: {title:"Ввод линзы", desc:"Гермоввод на боку камеры источника подаёт фокусирующий потенциал на средний электрод линзы Эйнцеля. Крайние электроды соединены штифтом с заземлённой опорной плитой."},
  sourceWire: {title:"Провод линзы", desc:"Провод в каптоновой изоляции Ø0,7 мм от штыря ввода линзы к среднему электроду. Он проходит через отверстия держателя скиммера, опорной плиты и первого электрода, не касаясь заземлённых деталей."},
  filamentFeed: {title:"Токоввод накала", desc:"Два керамических гермоввода в стенке камеры подводят ток накала к концам нити, по одному на каждый конец. Через них же задаётся потенциал нити относительно анодной сетки."},
  skimmer: {title:"Диафрагма источника", desc:"Коническая электродная диафрагма ограничивает периферию пучка. В базовой EI-сборке не означает наличия отдельной ступени дифференциальной откачки."},
  hvFeed: {title:"Высоковольтный ввод", desc:"Высоковольтный ввод подаёт потенциал электрода сквозь стенку вакуумного объёма. Керамика с юбками удлиняет путь поверхностного пробоя, а мини-фланец CF обеспечивает герметичность."},
  detectorChamber: {title:"Камера детектора", desc:"Камера принимает ионы, прошедшие квадрупольный фильтр, и экранирует детектор от ВЧ-наводок анализатора. В ней установлены конверсионный динод и вторичный электронный умножитель с вводами питания и сигнальным выводом."},
  detectorConnector: {title:"Сигнальный вывод (BNC)", desc:"Коаксиальный разъём BNC выводит ток детектора из вакуума на вход малошумящего усилителя. Далее сигнал оцифровывается АЦП системы регистрации."},
  detectorWire: {title:"Монтажные провода детектора", desc:"Вакуумные проводники от контактных штырей вводов к клеммам динода, корпуса умножителя и коллектора. Каждый конец входит в обжимную гильзу клеммы по её оси."},
  dynode: {title:"Конверсионный динод", desc:"Пластина под 45° к оси пучка на высоком потенциале: ион выбивает из её покрытия пакет электронов, и дальше усиливается уже электронный сигнал. Подвешена на керамической стойке, питание подведено на клемму планки подвески."},
  semFunnel: {title:"Входной раструб умножителя", desc:"Раструб собирает электроны, выбитые ионами из динода, и направляет их в горловину канала умножения. Его ось обращена к точке удара ионов на диноде."},
  semChannel: {title:"Канал умножения", desc:"Изогнутая трубка с резистивным покрытием: электрон бьётся о стенки каскадом, на каждом соударении рождая новые. Изгиб отсекает ионную обратную связь."},
  sem: {title:"Корпус умножителя (ВЭУ)", desc:"Коллектор-анод собирает электронную лавину; суммарное усиление ~10⁶ позволяет регистрировать одиночные ионы. На боковине — резистивный делитель питания каскада."},
  frame: {title:"Монтажная рама", desc:"Несущая рама с лонжеронами и опорами камер удерживает вакуумный тракт и насосы. Опоры задают соосность камер и развязывают прибор от внешних вибраций."},
  nameplate: {title:"Проектная табличка", desc:"Размеры и параметры вычислительной модели. Не заводской паспорт, не сертификат и не подтверждение реального диапазона масс."},
  aSupport: {title:"Опора переносного тракта A", desc:"Опора QX-A-SUP продолжает лонжерон рамы тем же профилем; стык перекрыт болтовыми накладками. Стойка под изгибом U-образной петли несёт скользящий хомут с керамическим вкладышем, который допускает тепловое удлинение линии. Прямые участки держат натекатель и кронштейн горячего клапана."},
  transferLine: {title:"Обогреваемый переносный тракт", desc:"Нагретая трубка с просветом 4,572 мм переносит парогазовую пробу к капилляру EI-источника. Отдельный NC-клапан DH прекращает напуск при отказе; рубашка линии заканчивается у его штуцеров. Опора закреплена на лонжероне, привод замкнут торцевыми крышками."},
  magSeparator: {title:"Магнитная ветвь исключена", desc:"Поперечный магнит не входит в базовую сборку EI. Карта поля и ионный транспорт для исследовательской магнитной ветви не подтверждены."},
   ionVolume: {title:"Область видимости иона (акцептанс)", desc:"Светящийся объём показывает область, из которой ион может долететь до детектора: конус от зоны ионизации к входной апертуре и цилиндр радиусом r₀ вдоль фильтра. Ионы вне этого объёма или с большим углом влёта не попадают в апертуру либо осаждаются на стержнях. Границы согласованы с моделью акцептанса (x₀, y₀, углы влёта)."},
    inletPort: {title:"Септум-порт ввода", desc:"Микрошприц вводит жидкость или газ через сменную мембрану. Штуцеры носителя и сброса разведены. Загрузка твёрдого образца в лайнер требует отдельной процедуры изоляции; септум не является вакуумным шлюзом."},
    evaporationFurnace: {title:"Печь-десорбер", desc:"Нагреваемый блок с кварцевым лайнером и датчиком температуры испаряет пробу для подачи в источник; использован принцип термодесорбции US10078071B2 без системы ГХ и криоловушки. Диапазон температур выбирают по совместимости материалов и термостабильности пробы. На переднем торце стоят керамический разъём нагревателя и обжимной гермоввод термопары."},
    leakValve: {title:"Регулируемый натекатель", desc:"Дозирующий клапан Swagelok SS-4BMG с сильфонным уплотнением: задаёт газовую нагрузку источника. Наружный контур — по каталожному чертежу (корпус 25,4 мм, концы под трубку 1/4″, рукоятка Ø25,9 мм). Расход определяет характеристика клапана и измеренное давление, а не геометрия канала."},
    mainsCable: {title:"Сетевое подключение", desc:"Сетевой кабель с вилкой C13 идёт от ввода C14 электрического блока по полу к клеммной коробке стенда на раме и входит в неё снизу через кабельный ввод PG7. Форвакуумный насос питается коротким шнуром от розетки C13 на боку блока и включается вместе с ТМН."},
    inletController: {title:"Контроллер температурной программы", desc:"Термоотсек электрического блока содержит щитовой терморегулятор, блок питания 24 В, твердотельное реле и ограничитель температуры. Контроллер ведёт температуру блока печи, перехода и горячего клапана по трём тепловым состояниям; отказ снимает разрешение нагрева и напуска. Независимая аппаратная отсечка с ручным сбросом дублирует программный автомат."},
    gasBottle: {title:"Линия газа-носителя He и входной клапан", desc:"Линия из нержавеющей трубки 1/8″ после редуктора ведёт гелий через игольчатый дозирующий клапан (1–50 мл/мин) и трубку 1/16″ к штуцеру носителя на головке инжектора. Гелий инертен, его потенциал ионизации 24,6 эВ, в спектре он даёт только пик m/z 4."},
    gasBottleShell: {title:"Баллон He — сосуд под давлением", desc:"Стальной баллон Ø100 мм с выпуклым днищем, башмаком и горловиной Ø36 мм окрашен в коричневый цвет с белой надписью «ГЕЛИЙ». В разрезе видны стенка 3 мм и резьбовое отверстие горловины. Это учебная геометрия, а не расчёт сосуда: реальный баллон должен иметь паспорт и клеймо освидетельствования."},
    gasBottleGas: {title:"Гелий — запас носителя", desc:"Сжатый газ, а не жидкость: условные атомы He видны только в разрезе и в режиме «рентгена» цикла. При открытом вентиле атомы дрейфуют к горловине — показывает отбор газа через вентиль."},
    gasBottleDome: {title:"Плечо и горловина баллона", desc:"Эллиптическое плечо переходит в утолщённую горловину с резьбовым отверстием под конический хвостовик вентиля. На горловине — кольцо с наружной резьбой под предохранительный колпак (на время работы колпак снят). Сифонной трубки нет: отбор газа только сверху."},
    gasCylValve: {title:"Баллонный вентиль", desc:"Латунный запорный вентиль ввёрнут коническим хвостовиком в горловину баллона; сбоку — штуцер под накидную гайку редуктора и предохранительная разрывная мембрана. Шпиндель с маховиком Ø41 мм поднимает клапан с седлом из PTFE; вращение против часовой стрелки открывает вентиль."},
    gasRegulator: {title:"Редуктор давления", desc:"Одноступенчатый мембранный редуктор снижает давление баллона до рабочего: клапан с седлом из PCTFE управляется мембраной и настроечной пружиной. Рукоятка задаёт давление на выходе (по часовой стрелке — выше); выход LP идёт через запорный вентиль и фитинг 1/8″, предохранительный клапан стоит снизу. В разрезе и в «рентгене» цикла видны сжатие пружины и ход клапана."},
    gasRegGauge: {title:"Манометры редуктора", desc:"Два манометра Ø50 мм с трубкой Бурдона ввёрнуты в корпус редуктора циферблатами к оператору. Правый (HP, 0–315 бар) показывает давление в баллоне, левый (LP, 0–10 бар) — давление после редуктора."},
    gasWoodPallet: {title:"Стойка фиксации баллона", desc:"Баллон стоит на стальной плите с резиновыми опорами и упорным кольцом под башмак и прижат к стойке из трубы 40 × 20 мм двумя ленточными хомутами. Такая фиксация исключает опрокидывание и не передаёт нагрузку на вентиль."},
    inletMount: {title:"Кронштейн входного узла", desc:"Входной узел опирается на раму одной стойкой посередине, как камеры анализатора: хомут-полукольцо на кожухе печи, колонна коробчатого сечения и пятка на поперечине. Поперечина связывает лонжероны в створе стойки."},
    inletBlock: {title:"Газовый и термодесорбционный ввод — A", desc:"Базовый тракт: лайнер → натекатель → обогреваемая линия → EI-источник. Разделение потока ограничивает вакуумную нагрузку. Печь не сохраняет произвольное вещество неизменённым; Зонд B и атмосферный интерфейс C выбираются как отдельные сменные модули."}
};
function create3DScene(container,progress){
  const steps=qxSceneSteps(container,!!progress);
  if(progress)return progress(steps);
  let p;
  do{p=steps.next();}while(!p.done);
  return p.value;
}
function* qxSceneSteps(container,incremental){
  let raf=0,ro=null,disposed=false,hall=null,dirty=true,lastPaint=0,frameCount=0;
  const unbind=[];
  let wiringInspector=null;
  let drawing=null;
  function listen(node,type,handler,opts){
    const run=ev=>{
      if(disposed)return;
      if(node!==window || type!=="mousemove" || isDragging || isPanning)dirty=true;
      handler(ev);
    };
    node.addEventListener(type,run,opts);
    unbind.push(()=>node.removeEventListener(type,run,opts));
  }
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(themeColor("--scene-bg") || "#0b0f14");

  /* near = 0.1 здесь только начальное: дальше плоскость отсечения пересчитывается в animate()
     под текущую дистанцию до цели (см. блок камеры), иначе при подъезде к детали ближе 1 мм
     (0,1 юнита при MM = 0.1) она обрезалась бы. far = 900 — с запасом на полный отъезд
     (1.36: camDist до 300 плюс габарит установки ≈ 80 — до 380 единиц) и на сетку пола. */
  const camera = new THREE.PerspectiveCamera(45, container.clientWidth/container.clientHeight, 0.1, 900);
  camera.position.set(9, 6, 11);
  camera.lookAt(0,0,0);

  // Прибор, мастерская и буфер кадра используют один профиль качества.
  const perf = (window.SettingsStore && window.SettingsStore.get()) || {shadows:true, aa:true, perfMode:false};
  const profile=window.QXGraphics?.profile(perf)||{level:"medium",detail:1,shadow:2048,anisotropy:4};

  // Preserve fine surface depth while near=.003 allows unrestricted internal flight.
  const renderer = new THREE.WebGLRenderer({antialias:!!perf.aa,alpha:true,logarithmicDepthBuffer:true,
    powerPreference:profile.level==="low"?"low-power":"high-performance"});
  const graphics=window.QXGraphics?.attach(renderer,perf,profile);
  const contact=window.QXSceneDraw?.contactShade(THREE,renderer,profile);
  const orbital=window.QXSceneDraw?.orbitLayer(THREE,renderer,profile);
  if(graphics)graphics.resize(container.clientWidth,container.clientHeight);
  else{
    renderer.setSize(container.clientWidth,container.clientHeight);
    renderer.setPixelRatio(1);
  }
  window.QXPurchased?.printing(profile);
  const shadowMapRes=profile.shadow;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = perf.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  if(!incremental)container.innerHTML = "";
  container.appendChild(renderer.domElement);
  renderer.domElement.style.display = "block"; // убирает строчный зазор и обрезку канваса по краю
  /* 1.43: ПОТЕРЯ ГРАФИЧЕСКОГО КОНТЕКСТА. Браузер может отобрать контекст WebGL (спящий режим, смена видеоадаптера, нехватка памяти). three.js
     после события webglcontextrestored сам создаёт ресурсы заново, но до него полотно пустое и без пояснения выглядит как поломка.
     Поверх окна показывается сообщение с кнопкой пересоздания сцены; _qx3d.contextState() — {lost, count}. */
  const ctxState = {lost: false, count: 0};
  const ctxBox = document.createElement("div"); ctxBox.id = "qxContextLost"; ctxBox.className = "viz3d-context-lost"; ctxBox.setAttribute("role", "status"); ctxBox.style.display = "none";
  { const box = document.createElement("div"); box.className = "viz3d-context-lost-box";
    const h = document.createElement("b"); h.textContent = "Графический контекст потерян";
    const t = document.createElement("span"); t.textContent = "Браузер временно отключил WebGL. Сцена восстановится автоматически; если этого не произошло, нажмите кнопку.";
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "mini-btn"; btn.id = "qxContextRestoreBtn"; btn.textContent = "Пересоздать 3D-сцену";
    listen(btn, "click", ()=>{ if(typeof reinit3D === "function") reinit3D(); });
    box.appendChild(h); box.appendChild(t); box.appendChild(btn); ctxBox.appendChild(box); container.appendChild(ctxBox); }   /* appendChild: стенд verify3d не знает append */
  listen(renderer.domElement, "webglcontextlost", e=>{ e.preventDefault(); ctxState.lost = true; ctxState.count++; contact?.release(); orbital?.release(); ctxBox.style.display = "flex"; }, false);
  listen(renderer.domElement, "webglcontextrestored", ()=>{ ctxState.lost=false;ctxBox.style.display="none";
    renderer.shadowMap.needsUpdate=true;
    if(hall&&scene3dBgId!=="basic")bindEnvironment(hall.reflection(renderer,true));
    dirty=true; }, false);

  scene.add(new THREE.AmbientLight(0x445566, 1.2));
  const dl = new THREE.DirectionalLight(0xffffff, 0.9); dl.position.set(6,10,8); scene.add(dl);
  const serviceLight=new THREE.DirectionalLight(0xfff6ea,.54);
  serviceLight.visible=false;scene.add(serviceLight);scene.add(serviceLight.target);
  const dl2 = new THREE.DirectionalLight(0x8899ff, 0.35); dl2.position.set(-8,-4,-6); scene.add(dl2);

  /* ---- источник теней: только ключевой свет dl отбрасывает тени (второй — заполняющий,
     без теней, чтобы не удваивать стоимость прохода теневой карты). Размер и границы
     теневой камеры пересчитываются под текущий габарит сборки в fitShadowToAssembly(). ---- */
  dl.castShadow = perf.shadows;
  dl.shadow.mapSize.set(shadowMapRes, shadowMapRes);
  dl.shadow.bias=-1.32/shadowMapRes;
  dl.shadow.normalBias = 0.02;
  scene.add(dl.target);
  function fitShadowToAssembly(group){
    const box = new THREE.Box3().setFromObject(group);
    if(box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const radius = Math.max(size.x, size.y, size.z)*0.5 + 1;
    dl.position.set(center.x + radius*0.55, center.y + radius*0.9, center.z + radius*0.7);
    dl.target.position.copy(center);
    dl.target.updateMatrixWorld();
    const cam = dl.shadow.camera;
    cam.left = -radius; cam.right = radius; cam.top = radius; cam.bottom = -radius;
    cam.near=.1;cam.far=radius*3;
    dl.shadow.normalBias=radius*1.45/shadowMapRes;
    cam.updateProjectionMatrix();
  }

  /* ---- мировой ориентир: сетка пола -----------------------------------------------
     Почему это часть НАВИГАЦИИ, а не декора. Картинка «камера облетает неподвижный объект»
     и картинка «объект вращается перед неподвижной камерой» совпадают пиксель в пиксель —
     свет в сцене мировой, поэтому даже блики разницы не выдают. Отличить одно от другого
     наблюдатель может ТОЛЬКО по неподвижному ориентиру в кадре: если вместе с моделью едет
     ещё и пол, движение однозначно приписывается наблюдателю. Пустой фон такого ориентира
     не даёт, и любое перетаскивание мышью читается как «двигают саму деталь» — сколько бы
     камера при этом ни двигалась в действительности.

     Квадратная сетка охватывает проекции всех видимых физических деталей с запасом
     75 мм. Кругового обрезания и радиального затухания больше нет; шаг — 25 мм.
     Материал не пишет в буфер глубины: сетка лежит ниже рамы и не должна перекрывать стёкла
     и прочую прозрачную геометрию, отсортированную после неё.
     В графе сцены сетка висит на scene, а НЕ на assemblyGroup — значит её не задевают ни
     разнесённая сборка, ни список видимости частей, ни луч выбора детали (он трассирует
     только assemblyGroup и импортированные модели), ни подгонка теневой камеры. ---- */
  /* ---- РАЗНОС: модель и смещения (1.41 — вынесены выше сетки пола: сетка сразу строится с запасом под разнос) ---- */
  const HIDE_ON_EXPLODE = { cable: 1, hose: 1, detectorWire: 1, mainsCable: 1, sourceWire: 1 };
  /* ИСПРАВЛЕНО: якорем детали при разносе служило mesh.position, а у меша, построенного
     TubeGeometry (канал умножения, сетевой кабель генератора, спираль сетки вакуумметра,
     несущая труба сильфонного шланга), кривая запечена прямо в вершины и position остаётся
     (0,0,0). Такие детали попадали в группу «<деталь>|0», при разносе стояли на месте, а над
     центром прибора всплывал лишний ярлык («Канал умножения» — ровно посреди квадруполя).
     Якорь считается по центру габаритного ящика геометрии, пересчитанному ЛОКАЛЬНОЙ матрицей
     меша: для обычных деталей это практически та же точка, что и position, а у «запечённых» —
     их настоящая середина. Двигать деталь по-прежнему нужно от position (base), поэтому
     якорь и база хранятся отдельно. */
  const partAnchor = (o)=>{
    if(o.geometry){
      if(!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      if(o.geometry.boundingBox){
        o.updateMatrix();
        return o.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(o.matrix);
      }
    }
    return o.position.clone();
  };
  /* Группы разноса: ключ «деталь|пояс z» или своя группа насоса; центр группы — среднее якорей, minY — низ группы
     в собранном виде (для упора в пол). Объекты должны стоять на базовых местах (сразу после сборки). */
  function explodeModelOf(group){
    const items = [], sums = {}, counts = {}, minY = {}, bb = new THREE.Box3();
    group.children.forEach(o=>{
      const part = o.userData && o.userData.part;
      const anchor = partAnchor(o);
      const key = o.userData.explodeGroup ? "pump:"+o.userData.explodeGroup : (part ? part + "|" + Math.round(anchor.z / 2.5) : null);
      items.push({ o: o, base: o.position.clone(), key: key, part: part, label:o.userData.explodeLabel, offset:o.userData.explodeOffset });
      if(key && !HIDE_ON_EXPLODE[part]){
        const acc = sums[key] || (sums[key] = new THREE.Vector3());
        acc.add(anchor); counts[key] = (counts[key] || 0) + 1;
        bb.setFromObject(o); if(!bb.isEmpty()) minY[key] = Math.min(minY[key] === undefined ? Infinity : minY[key], bb.min.y);
      }
    });
    const centers = {};
    Object.keys(sums).forEach(k=>{ centers[k] = sums[k].multiplyScalar(1 / counts[k]); });
    return { group: group, items: items, centers: centers, minY: minY };
  }
  /* Смещение группы при доле разноса t. 1.41: группа не уходит ниже пола — сдвиг вниз ограничен так, чтобы её низ
     остался на полу (до 1.41 детали ниже оси тракта уезжали под сетку пола: центр × 0,55 по y). */
  function explodeShift(M, key, t, floorY){
    let o;
    const custom = M.items.find(it=>it.key===key&&it.offset);
    if(custom) o = {x:custom.offset[0]*t, y:custom.offset[1]*t, z:custom.offset[2]*t};
    else {
      const c = M.centers[key];
      if(!c) return { x: 0, y: 0, z: 0 };
      o = { x: c.x * 0.55 * t, y: c.y * 0.55 * t, z: c.z * 0.6 * t };
    }
    const my = M.minY[key];
    if(floorY !== null && floorY !== undefined && my !== undefined && isFinite(my) && my + o.y < floorY) o.y = Math.min(0, floorY - my);
    return o;
  }
  const GROUND_STEP = 2.5; // 25 mm, common pitch in all configurations
  let groundGrid = null;
  function buildGround(){
    groundGrid = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.75,depthWrite:false}));
    groundGrid.renderOrder=-1;scene.add(groundGrid);
  }
  function paintGround(){
    if(!groundGrid?.geometry.attributes.position)return;
    const c=new THREE.Color(themeColor("--scene-bg")||"#0b0f14").lerp(new THREE.Color(accentHex()),.30);
    const col=groundGrid.geometry.attributes.color;
    for(let i=0;i<col.count;i++)col.setXYZ(i,c.r,c.g,c.b);
    col.needsUpdate=true;
  }
  let groundFloorY = null;   /* 1.41: пол сцены — низ собранной видимой сборки; упор для разноса */
  let qxLabelAnchors = null;  /* 1.41: якоря подписей режима обучения; сброс — при каждой сборке */
  function fitGroundToAssembly(group){
    if(!groundGrid)return;
    const box=new THREE.Box3();group.updateMatrixWorld(true);
    group.traverse(o=>{if(!o.isMesh||o.userData.visualOnly)return;for(let n=o;n;n=n.parent)if(!n.visible||n.userData.visualOnly)return;box.union(new THREE.Box3().setFromObject(o));});
    if(box.isEmpty())return;
    groundFloorY=box.min.y;
    /* 1.41: СЕТКА С ЗАПАСОМ ПОД РАЗНОС. До 1.41 сетка покрывала только собранную установку, и при разносе детали
       уезжали за её край. Теперь к габариту добавлен габарит полного разноса (t = 1, те же группы и смещения, что
       у ползунка «Разнос»): каждая видимая деталь сдвигается на смещение своей группы. */
    const ex=box.clone();
    { const M=explodeModelOf(group),shift=new Map(),v=new THREE.Vector3();
      for(const it of M.items)if(it.key&&!HIDE_ON_EXPLODE[it.part])shift.set(it.o,explodeShift(M,it.key,1,box.min.y));
      group.traverse(o=>{if(!o.isMesh||o.userData.visualOnly)return;for(let n=o;n;n=n.parent)if(!n.visible||n.userData.visualOnly)return;let top=o;while(top.parent&&top.parent!==group)top=top.parent;const sh=shift.get(top);if(!sh)return;const b=new THREE.Box3().setFromObject(o);b.translate(v.set(sh.x,sh.y,sh.z));ex.union(b);}); }
    const size=ex.getSize(new THREE.Vector3()),center=ex.getCenter(new THREE.Vector3());
    const half=Math.ceil((Math.max(size.x,size.z)/2+7.5)/GROUND_STEP)*GROUND_STEP,pts=[];
    for(let v=-half;v<=half+.001;v+=GROUND_STEP){pts.push(-half,0,v,half,0,v,v,0,-half,v,0,half);}
    const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(pts,3));geo.setAttribute("color",new THREE.Float32BufferAttribute(new Float32Array(pts.length),3));
    groundGrid.geometry.dispose();groundGrid.geometry=geo;groundGrid.position.set(center.x,box.min.y-.04,center.z);paintGround();
    window.QXGroundBounds={minX:center.x-half,maxX:center.x+half,minZ:center.z-half,maxZ:center.z+half,y:box.min.y-.04,stepMm:25,physicalMin:[box.min.x,box.min.y,box.min.z],physicalMax:[box.max.x,box.max.y,box.max.z],explodedMin:[ex.min.x,ex.min.y,ex.min.z],explodedMax:[ex.max.x,ex.max.y,ex.max.z]};
  }
  buildGround();

  /* ---- процедурная студийная среда отражений (без внешних HDRI-файлов) ----
     шесть граней кубической карты со сгенерированным на canvas градиентом полос света —
     имитация софтбоксов в фотостудии; даёт металлическим поверхностям корректные блики
     вместо плоской заливки цветом, как при использовании плоского MeshStandardMaterial без envMap. */
  function buildStudioEnvMap(){
    const size = 128;
    function face(grad){
      const c = document.createElement("canvas"); c.width = c.height = size;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#11161c"; ctx.fillRect(0,0,size,size);
      grad(ctx);
      return c;
    }
    const softbox = (ctx, horiz)=>{
      const g = horiz ? ctx.createLinearGradient(0,0,size,0) : ctx.createLinearGradient(0,0,0,size);
      g.addColorStop(0.00,"#1a222b"); g.addColorStop(0.30,"#8fa4b8");
      g.addColorStop(0.50,"#e9f2fa"); g.addColorStop(0.70,"#8fa4b8"); g.addColorStop(1.00,"#151b22");
      ctx.fillStyle = g; ctx.fillRect(0,0,size,size);
      ctx.fillStyle = "rgba(255,196,120,0.10)"; ctx.fillRect(0,0,size,size*0.12);
    };
    const faces = [
      face(ctx=>softbox(ctx,false)), face(ctx=>softbox(ctx,false)),
      face(ctx=>{ const g=ctx.createLinearGradient(0,0,0,size); g.addColorStop(0,"#2a3644"); g.addColorStop(1,"#0c1014"); ctx.fillStyle=g; ctx.fillRect(0,0,size,size); }),
      face(ctx=>{ const g=ctx.createLinearGradient(0,0,0,size); g.addColorStop(0,"#3a4756"); g.addColorStop(1,"#161d24"); ctx.fillStyle=g; ctx.fillRect(0,0,size,size); }),
      face(ctx=>softbox(ctx,true)), face(ctx=>softbox(ctx,true))
    ];
    const cubeTex = new THREE.CubeTexture(faces);
    cubeTex.needsUpdate = true;
    return cubeTex;
  }
  // Две линейные группы светильников в полированной стали. Положение задано
  // направлениями относительно зала. Плавное расширение блика зависит от
  // шероховатости материала. Надписи и заводская маркировка рисуются отдельно.
  const shopLight={value:1};
  function linearReflections(program){
    program.uniforms.qxShop=shopLight;
    program.fragmentShader='uniform float qxShop;\n'+program.fragmentShader.replace(
      '#include <tonemapping_fragment>',`
      vec3 eyeDir=normalize(vViewPosition);
      vec3 ray=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
      float g=clamp(roughnessFactor,.05,1.);
      float edge=g*g*.72;
      float key=abs(ray.y-.39+ray.x*.12);
      float upper=abs(ray.y-.81-ray.z*.16);
      float back=abs(ray.y+.31+ray.x*.07);
      float side=abs(ray.x+.56+ray.z*.16);
      vec3 soft=vec3(.75,.91,1.)*(.34*(1.-smoothstep(.052,.118+edge,key))+
                       .18*(1.-smoothstep(.03,.19+edge,back)));
      soft+=vec3(1.,.89,.68)*(.38*(1.-smoothstep(.015,.048+edge,upper))+
                             .14*(1.-smoothstep(.02,.12+edge,side)));
      float grazing=1.-clamp(dot(normal,eyeDir),0.,1.);
      soft+=vec3(.66,.81,1.)*(.056+.18*grazing*grazing*grazing);
      vec3 steel=gl_FragColor.rgb+diffuseColor.rgb*soft*metalnessFactor*(1.-.73*g)*qxShop;
      // Сохраняем форму блика в светлой зоне, в том числе на хромированных фасках.
      vec3 shoulder=max(steel-.76,vec3(0.));
      gl_FragColor.rgb=min(steel,vec3(.76))+.24*shoulder/(shoulder+.24);
      #include <tonemapping_fragment>`);
  }
  const reflectionKey=()=>'qx-workshop-steel-v1';
  const studio=buildStudioEnvMap();
  let studioEnvMap=studio;
  function bindEnvironment(texture){
    const next=texture||studio;
    if(next===studioEnvMap)return;
    const before=studioEnvMap;
    studioEnvMap=next;
    scene.environment=next;
    const seen=new Set();
    assemblyGroup?.traverse(o=>{
      if(!o.isMesh)return;
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(!m||seen.has(m)||m.envMap!==before)continue;
        seen.add(m);
        m.envMap=next;
        if(m.metalness>.3)m.envMapIntensity=next===studio ? .88:1.12;
        m.needsUpdate=true;
      }
    });
  }
  scene.environment = studioEnvMap;

  /* ---- процедурная текстура микрорельефа металла (шум + направленные риски шлифовки) ----
     применяется как roughnessMap/bumpMap на металлические материалы, чтобы поверхность
     не читалась как идеально однородная заливка цветом. Одна текстура на всю сцену —
     достаточно для визуального разбиения плоской заливки, без стоимости отдельной карты
     на каждую деталь. */
  function buildMetalNoiseTexture(finish){
    let seed=0x51584d53;const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const size=finish||profile.detail<2 ? 256 : 512;
    const c=document.createElement("canvas");c.width=c.height=size;
    const ctx=c.getContext("2d"),img=ctx.createImageData(size,size);
    for(let y=0;y<size;y++){
      const pass=finish?0:(noise()-.5)*42;
      let scratch=0;
      for(let x=0;x<size;x++){
        const i=(y*size+x)*4;
        scratch=.87*scratch+(noise()-.5)*12;
        const v=finish==='cast'?163+noise()*85:finish==='molded'?188+noise()*45:
          192+pass+scratch+noise()*30;
        img.data[i]=v;img.data[i+1]=v;img.data[i+2]=v;img.data[i+3]=255;
      }
    }
    ctx.putImageData(img,0,0);
    ctx.globalAlpha = 0.16;
    for(let i=0;i<(finish ? 0 : 70);i++){
      ctx.strokeStyle = noise()<0.5 ? "#0a0a0a" : "#f2f2f2";
      ctx.lineWidth = 0.5 + noise()*0.6;
      const y = noise()*size;
      ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(size, y+(noise()-0.5)*10); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5,5);
    return tex;
  }
  const metalNoiseTex = buildMetalNoiseTexture(); metalNoiseTex.qxKeep = true;   /* общая для всех сборок — qxDisposeTree её не освобождает */

  const castGrain = buildMetalNoiseTexture('cast');
  const moldedGrain = buildMetalNoiseTexture('molded');
  castGrain.qxKeep = moldedGrain.qxKeep = true;

  let assemblyGroup = null;
  let rodMeshes = [];
  /* Акцент интерфейса берётся из CSS-переменной --amber, а не зашит числом: в тёмной теме это
     янтарный #ffb454, в светлой — синий #0f62c8. Значение кешируется (getComputedStyle в кадре
     рендера — недопустимая роскошь) и обновляется методом setAccent() при смене темы.
     1.37: импорт своих моделей убран вместе с их выделением и коллизиями; акцент красит метку центра вращения. */
  function accentHex(){
    const css = (typeof themeColor === "function" ? themeColor("--amber") : "") || "";
    const m = /^#?([0-9a-fA-F]{6})$/.exec(css.trim());
    return m ? parseInt(m[1], 16) : 0xffb454;
  }
  let SEL_COLOR = accentHex();

  /* ---- 1.32: ГЛАДКИЕ ТЕЛА ВРАЩЕНИЯ ----
     Раньше число граней окружности задавалось в каждом вызове вручную (6…24 у мелких
     деталей), и при приближении камеры круглые винты, ручки, кабели и фланцы выглядели
     многогранниками. На время сборки конструкторы CylinderGeometry, LatheGeometry,
     TorusGeometry, SphereGeometry, Circle/RingGeometry, TubeGeometry и ExtrudeGeometry
     подменяются наследниками, которые поднимают число граней до минимума, зависящего от
     радиуса (не ниже заданного в коде). Многоугольники ≤ 6 граней (шестигранники гаек,
     квадраты) не трогаются — это форма детали, а не дискретизация круга. В облегчённом
     режиме минимумы уменьшены на 40 %. Размеры деталей не меняются. */
  const QX_ROUND = {on: false, orig: null};
  // kind: 'c' — цилиндр/тело вращения/круг (силуэт заметен сильнее), 't' — тор (по радиусу оси), 's' — сфера
  function qxRoundSeg(r, n, arc, kind){
    const q = (typeof perf !== 'undefined' && perf && perf.perfMode) ? 0.6 : 1;
    const t = kind === 't' ? (r < 0.15 ? 16 : r < 0.5 ? 28 : r < 1.5 ? 40 : r < 4 ? 56 : 72)
            : kind === 's' ? (r < 0.15 ? 16 : r < 0.5 ? 24 : r < 1.5 ? 32 : 48)
            : (r < 0.06 ? 16 : r < 0.15 ? 24 : r < 0.5 ? 32 : r < 1.5 ? 48 : r < 4 ? 64 : 96);
    const k = Math.min(1, Math.max(0.1, (arc === undefined ? Math.PI*2 : Math.abs(arc))/(Math.PI*2)));
    return Math.max(Math.floor(n) || 0, Math.ceil(t*q*k/4)*4);
  }
  // Прямые стенки и крышки плоских деталей. Для однослойного профиля без
  // фаски известен точный размер сетки сразу после триангуляции. Записываем
  // в массивы без промежуточных массивов дублей вершин и векторов UV. Порядок
  // треугольников, группы и развёртка совпадают с ExtrudeGeometry Three r128.
  function straightPlate(T,shape,options,prototype){
    const {shape:rim,holes}=shape.extractPoints(options.curveSegments);
    if(!T.ShapeUtils.isClockWise(rim)){
      rim.reverse();
      for(const hole of holes)if(T.ShapeUtils.isClockWise(hole))hole.reverse();
    }
    const tris=T.ShapeUtils.triangulateShape(rim,holes);
    const loops=[rim,...holes],points=loops.flat();
    const cap=tris.length*6,total=cap+6*points.length;
    const xyz=new Float32Array(3*total),uv=new Float32Array(2*total);
    const depth=options.depth;
    let i=0,j=0;
    function emit(p,z,u,v){
      xyz[i++]=p.x;xyz[i++]=p.y;xyz[i++]=z;
      uv[j++]=u;uv[j++]=v;
    }
    function face(k,z){
      const p=points[k];emit(p,z,p.x,p.y);
    }
    for(const t of tris){face(t[2],0);face(t[1],0);face(t[0],0);}
    for(const t of tris){face(t[0],depth);face(t[1],depth);face(t[2],depth);}
    for(const loop of loops){
      for(let k=loop.length-1;k>=0;k--){
        const a=loop[k],b=loop[k===0?loop.length-1:k-1];
        const horizontal=Math.abs(a.y-b.y)<.01;
        const x=horizontal?a.x:a.y,y=horizontal?b.x:b.y;
        emit(a,0,x,1);emit(b,0,y,1);emit(a,depth,x,1-depth);
        emit(b,0,y,1);emit(b,depth,y,1-depth);emit(a,depth,x,1-depth);
      }
    }
    const result=new T.BufferGeometry();
    Object.setPrototypeOf(result,prototype);
    result.parameters={shapes:shape,options};
    result.type='ExtrudeGeometry';
    result.addGroup(0,cap,0);result.addGroup(cap,total-cap,1);
    result.setAttribute('position',new T.BufferAttribute(xyz,3));
    result.setAttribute('uv',new T.BufferAttribute(uv,2));
    result.computeVertexNormals();
    return result;
  }
  function qxSmoothRound(on){
    const T = THREE;
    if(on && !QX_ROUND.on){
      const o = QX_ROUND.orig = {Cyl: T.CylinderGeometry, Lathe: T.LatheGeometry, Torus: T.TorusGeometry, Sphere: T.SphereGeometry,
        Circle: T.CircleGeometry, Ring: T.RingGeometry, Tube: T.TubeGeometry, Extrude: T.ExtrudeGeometry};
      T.CylinderGeometry = class extends o.Cyl { constructor(rt=1, rb=1, h=1, rs=8, hs=1, open=false, ts=0, tl=Math.PI*2){
        super(rt, rb, h, rs > 6 ? qxRoundSeg(Math.max(rt, rb), rs, tl) : rs, hs, open, ts, tl); } };
      T.LatheGeometry = class extends o.Lathe { constructor(pts, seg=12, ps=0, pl=Math.PI*2){
        let r = 0; (pts || []).forEach(p => { r = Math.max(r, Math.abs(p.x)); });
        super(pts, seg > 6 ? qxRoundSeg(r, seg, pl) : seg, ps, pl); } };
      T.TorusGeometry = class extends o.Torus { constructor(R=1, tube=0.4, rs=8, ts=6, arc=Math.PI*2){
        super(R, tube, rs > 4 ? Math.max(rs, tube < 0.06 ? 8 : 10) : rs, ts > 6 ? qxRoundSeg(R, ts, arc, 't') : ts, arc); } };
      T.SphereGeometry = class extends o.Sphere { constructor(r=1, ws=8, hs=6, ps=0, pl=Math.PI*2, ths=0, thl=Math.PI){
        const w = ws > 6 ? qxRoundSeg(r, ws, pl, 's') : ws;
        super(r, w, hs > 4 ? Math.max(hs, Math.ceil(w/2*Math.min(1, thl/Math.PI))) : hs, ps, pl, ths, thl); } };
      T.CircleGeometry = class extends o.Circle { constructor(r=1, seg=8, ts=0, tl=Math.PI*2){
        super(r, seg > 6 ? qxRoundSeg(r, seg, tl) : seg, ts, tl); } };
      T.RingGeometry = class extends o.Ring { constructor(ri=0.5, ro=1, seg=8, ps=1, ts=0, tl=Math.PI*2){
        super(ri, ro, seg > 6 ? qxRoundSeg(ro, seg, tl) : seg, ps, ts, tl); } };
      T.TubeGeometry = class extends o.Tube { constructor(path, tsg=64, r=1, rs=8, closed=false){
        super(path, tsg, r, rs > 4 ? Math.max(rs, r < 0.06 ? 8 : r < 0.15 ? 12 : r < 0.5 ? 16 : 24) : rs, closed); } };
      T.ExtrudeGeometry = class extends o.Extrude { constructor(shapes, opt){
        const op = Object.assign({}, opt || {}); op.curveSegments = Math.max(op.curveSegments || 12, 20);
        if(op.bevelEnabled===false && !op.extrudePath && !op.UVGenerator &&
           (op.steps===undefined||op.steps===1) && op.amount===undefined &&
           Number.isFinite(op.depth) && !Array.isArray(shapes) && T.ShapeUtils?.triangulateShape)
          return straightPlate(T,shapes,op,new.target.prototype);
        super(shapes,op); } };
      QX_ROUND.on = true;
    } else if(!on && QX_ROUND.on){
      const o = QX_ROUND.orig;
      T.CylinderGeometry = o.Cyl; T.LatheGeometry = o.Lathe; T.TorusGeometry = o.Torus; T.SphereGeometry = o.Sphere;
      T.CircleGeometry = o.Circle; T.RingGeometry = o.Ring; T.TubeGeometry = o.Tube; T.ExtrudeGeometry = o.Extrude;
      QX_ROUND.on = false;
    }
  }

  /* ---- сборка стержней / корпуса / изоляторов / источника / детектора ---- */
  /* 1.43: ОСВОБОЖДЕНИЕ СТАРОЙ СБОРКИ. До 1.43 пересборка (флажки видимости узлов, смена модуля, цвета фаз) только убирала
     группу из сцены: буферы геометрии оставались в памяти видеокарты, а связанные с ними состояния рендерера — в куче JS
     (≈ 800 геометрий и ≈ 120 МБ на пересборку в режиме B). Испытание интерфейса после двух десятков пересборок в B
     обрушило вкладку браузера. Теперь геометрии убранной группы освобождаются (dispose); тела QXCSG из кэша
     (userData.csg === true) остаются — новая сборка берёт те же объекты. Так же освобождаются текстуры-холсты табличек,
     табло и надписей, которые узлы рисуют заново при каждой сборке (в режиме C — ≈ 5 на пересборку); общие и кэшированные
     текстуры помечены qxKeep. Текстуры не из холста (карта окружения — цель рендера) не трогаются; материалы не освобождаются. */
  function qxDisposeTree(root){
    const seen = new Set(), maps = ['map', 'emissiveMap', 'alphaMap', 'bumpMap', 'roughnessMap', 'metalnessMap'];
    root.traverse(o=>{ const g = o.geometry; if(g && g.dispose && !seen.has(g) && !(g.userData && g.userData.csg === true)){ seen.add(g); g.dispose(); }
      for(const m of (o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [])) for(const k of maps){ const t = m && m[k];
        if(t && t.isCanvasTexture && !t.qxKeep && !seen.has(t)){ seen.add(t); t.dispose(); } } });
    return seen.size;
  }
  // При первом открытии отдаём управление браузеру между узлами. При смене
  // конфигурации уже запущенная сцена заменяется атомарно.
  function buildAssembly(cfg){
    for(const _ of assemblySteps(cfg)){ /* синхронное обновление всей сборки */ }
  }
  function* assemblySteps(cfg){
    drawing?.dispose();drawing=null;
    renderer.shadowMap.needsUpdate=true;
    wiringInspector?.restore();
    qxSmoothRound(true);   // 1.32: см. «ГЛАДКИЕ ТЕЛА ВРАЩЕНИЯ»
    if(window._qxInletAnim){window._qxInletAnim.restore();window._qxInletAnim.t=-1;}
    if(assemblyGroup){ scene.remove(assemblyGroup); qxDisposeTree(assemblyGroup); }
    assemblyGroup = new THREE.Group();
    currentPart = null;
    /* авто-тегирование узлов: объекты, добавленные при активной метке currentPart, получают её в userData */
    const _agAdd = assemblyGroup.add.bind(assemblyGroup);
    assemblyGroup.add = function(...objs){
      objs.forEach(o=>{ if(o && o.userData && currentPart && o.userData.part === undefined) o.userData.part = currentPart; });
      return _agAdd(...objs);
    };
    rodMeshes = [];

    const rodLen = cfg.rodLength*MM, r0 = cfg.r0*MM, rodR = cfg.rodRadius*MM;
    /* МАТЕРИАЛ СТЕРЖНЕЙ: нержавеющая сталь с тончайшим золотым напылением.
       Толщина покрытия ≥ 0,3 мкм (меньше — islands-структура, больше — растрескивание
       при термоциклах). Золото: низкая работа выхода (5,1 эВ у чистой поверхности против
       ~4,4 эВ Au-покрытия), химическая инертность к галогенам и сернистым парам,
       стабильные контактные потенциалы между парами стержней. Визуально: цвет Au
       (0xd8b45a / 0xc9a447), металличность 0.95, шероховатость 0.12 — гальваническое
       сатинирование.
       1.35: стержни ВСЕГДА золочёные (покрытие задано условием), поэтому их цвет не зависит от
       выбора фаз: cfg.colorA/colorB окрашивают только изоляцию ВЧ-фидеров (жилы, гильзы и
       хвостовики от генератора до клемм стержней), а все четыре стержня — один материал cfg.rodGold. */
    const rodGold = cfg.rodGold !== undefined ? cfg.rodGold : 0xd8b45a;
    const rodMat = new THREE.MeshStandardMaterial({color:rodGold, emissive:rodGold,
      emissiveIntensity:0.06, metalness:0.95, roughness:0.12, wireframe:cfg.wireRods});
    (rodMat.userData || (rodMat.userData = {})).rodGold = true;
    // защита от взаимопроникновения деталей: наружный габарит пакета стержней
    // равен r0 + 2·r_стержня; корпус (и вся зависящая от него обвязка) автоматически
    // расширяется, если заданный радиус меньше пакета с зазором под держатели и крепёж —
    // при любых положениях слайдеров детали не налезают друг на друга
    const hR = Math.max(cfg.housingRadius*MM, (r0 + 2*rodR)*1.28 + rodR*0.4);
    // условная толщина стенки вакуумной оболочки: используется для расточек
    // (сквозных отверстий) — по кромке апертуры видно толщину металла
    const wallThk = hR*0.035;

    // --- геометрия единого агрегата вдоль оси Z: источник -> линза -> фильтр -> детектор,
    //     сегменты стыкуются торец-в-торец (без разрывов), как в реальном вакуумном тракте ---
    // половина длины корпуса: гарантированно вмещает стержни С торцевыми изоляторами
    // и не даёт периферии наехать друг на друга при экстремальных значениях ползунков
    const insOverhang = Math.min(rodR, r0*0.45)*3.4;
    const quadHalfLen = Math.max(rodLen*0.54, hR*1.05, rodLen/2 + insOverhang + hR*0.08);
    /* bellowsLen ИСПРАВЛЕН (hR*0.95 → hR*1.30): сильфон — не просто канал, а место
       установки магнитного сепаратора (H-магнит поперёк тракта). При 0,95·hR (28,5 мм)
       рама магнита с катушками и кронштейнами не помещалась: плиты ярма упирались в
       торцы, стойки крепления — в корпус квадруполя и камеру источника. Теперь патрубок
       1,30·hR (39 мм) вмещает магнитный блок с монтажными зазорами, а зазор сильфона
       в стыках остаётся герметичным — полюса прижимаются к гофрам, не касаясь их. */
    const bellowsR = hR*0.55, bellowsLen = hR*1.30;  // соединительный патрубок (узкий пучковый канал)
    const chamberR = hR*1.18, chamberLen = hR*1.15;   // камеры источника/детектора (шире квадруполя, как тройники)
    const lensThickness = hR*0.09, lensR = hR*0.72;

    const zQuadStart = -quadHalfLen, zQuadEnd = quadHalfLen;
    const zBellowsFrontCenter = zQuadStart - bellowsLen/2;
    const zBellowsFrontStart = zQuadStart - bellowsLen;
    const zSourceCenter = zBellowsFrontStart - chamberLen/2;
    const zBellowsBackCenter = zQuadEnd + bellowsLen/2;
    const zBellowsBackEnd = zQuadEnd + bellowsLen;
    const zDetCenter = zBellowsBackEnd + chamberLen/2;

    /* ---- ИСПРАВЛЕНО: габариты патрубков/вводов вынесены сюда, ДО построения обечаек ----
       Раньше эти размеры объявлялись внутри блоков видимости периферии, поэтому стенка
       камеры строилась глухой, а «отверстия» имитировались тёмными дисками, приложенными
       снаружи. Теперь координаты и диаметры портов известны заранее — обечайки строятся
       с РЕАЛЬНЫМИ сквозными апертурами (см. perforatedShell ниже). */
    const pumpPortR = hR*0.32, pumpPortLen = hR*0.7;              // патрубок откачки (вниз)
    const gOuterR = pumpPortR*0.34, gLen = hR*0.52;               // вакуумметр
    const gaugeBaseZ = zQuadEnd - quadHalfLen*0.3;
    const gDir = new THREE.Vector3(1, 0, 0);   /* 1.41: ось PKR 251 горизонтальна — в плоскости осей насосов (y = 0), до 1.41 — под 35° вверх; головку держит стойка (узел gauge) */
    const gPortLen = hR*0.30;                                     // патрубок вакуумметра
    // One electrical cabinet: temperature bay below, RF/DC bay above a shield.
    // All four RF outputs, vacuum input, three heater/TC cables and AC inputs survive.
    const electricalW=22,electricalD=22,thermalH=8.5,shieldGap=.55;
    const electricalX=43; // один периферийный ряд: насос, шкаф, баллон; X = 430 мм
    const electricalZ=2; // между баллоном (−Z) и насосом (+32): шкаф −9…+13, насос +23.85…+40.15
    const genW=electricalW,genH=8,genD=electricalD;
    /* 1.31: блок стоит на полу на резиновых опорах 10 мм (раньше — на четырёх стойках 46 мм) */
    const cabFloorY=-(hR+pumpPortLen)-(pumpPortR*2.6)*1.15-hR*.30,cabBaseY=cabFloorY+1.0;
    const genPos=new THREE.Vector3(electricalX,cabBaseY+thermalH+shieldGap+genH/2,electricalZ);
    window.__qxGeneratorBox={min:[genPos.x-genW/2,genPos.y-genH/2,genPos.z-genD/2],max:[genPos.x+genW/2,genPos.y+genH/2,genPos.z+genD/2]};
    const connR = .216, connLen = .3456; // connectors do not scale with enclosure
    // ИСПРАВЛЕНО: радиус жилы фидера был cableR*0.30 — вдвое тоньше, чем у внутренних
    // подводок (cableR*0.7); наружные фидеры читались как недорисованная «паутина».
    // Теперь единое сечение по всей трассе: от ввода до разъёма генератора.
    const cableR = connR*0.58;
    const feedR = cableR*0.62;
    const ftDir = new THREE.Vector3(1, 0.3, 0).normalize();       // ось ВЧ-ввода
    const ftZ = zQuadStart + hR*0.5;
    const ftBaseR = hR*0.995;
    // Следы (footprint) сквозных отверстий на развёртке обечаек: {угол, z, радиус}.
    // Отверстия существуют независимо от флагов видимости периферии — сосуд не «зарастает»
    // металлом, когда патрубки скрыты.
    // ИСПРАВЛЕНО: радиус следа теперь всегда НЕМНОГО МЕНЬШЕ наружного радиуса врезаемой
    // детали в плоскости стенки (как в реальной врезке: отверстие сверлится по внутреннему
    // диаметру патрубка, труба садится на него с перекрытием и обваривается). Раньше следы
    // были ШИРЕ патрубков (1.06·R трубы у откачки, 1.34·R у вакуумметра), и по краю входа
    // оставалась открытая щель в неосвещённый объём камеры — тёмный контур вокруг врезки.
    const housingPorts = [
      {theta: Math.PI,                           z: 0,          r: pumpPortR*0.94, boss: 1},   // патрубок откачки (труба 1.00, канал 0.84); 1.36: на боку −x
      {theta: Math.atan2(gDir.y, gDir.x),        z: gaugeBaseZ, r: 1.75, saddle: true},   // 1.36: сверлёное отверстие Ø35 под патрубок 1,5″ вакуумметра PKR 251
      {theta: Math.atan2(ftDir.y, ftDir.x),      z: ftZ,        r: cableR*2.16}       // ВЧ-ввод (керамика 2.10, бобышка у стенки 3.15)
      // Апертура ВЧ-ввода подогнана под тело керамического изолятора: он проходит сквозь
      // стенку «в притирку», без кольцевого зазора, а снаружи кромку перекрывает бобышка.
    ];
    /* Ключевые координаты узла ВЭУ объявлены ЗДЕСЬ, до построения обечайки камеры детектора:
       по ним строятся не только сами детали, но и следы сквозных отверстий под ВВ-вводы.
       Наклон динода ОТРИЦАТЕЛЬНЫЙ: при rotation.x = θ локальная нормаль (0,1,0) переходит
       в (0, cosθ, sinθ), поэтому только при θ < 0 рабочая грань смотрит НАВСТРЕЧУ пучку
       (составляющая по −z), а выбитые электроны уходят ВВЕРХ и НАЗАД — в раструб умножителя.
       При θ = +45° (как было) навстречу пучку смотрела нижняя грань, и электроны летели
       вниз, в противоположную от умножителя сторону. */
    const dynTilt = -Math.PI/4;                       // 45° к оси пучка
    const dynZ = zDetCenter + chamberLen*0.24;        // точка удара ионов (на оси пучка)
    const dynHalfL = chamberR*0.23;                   // половина длины пластины динода
    // нижняя кромка пластины = локальная точка (0, 0, −dynHalfL) после поворота вокруг X:
    //   y' = +dynHalfL·sin(θ),  z' = −dynHalfL·cos(θ)
    const dynEdgeY = dynHalfL*Math.sin(dynTilt);      // = −0.163·chamberR
    const dynEdgeZ = dynZ - dynHalfL*Math.cos(dynTilt);
    /* Нормаль рабочей грани и точка КРЕПЛЕНИЯ пластины вынесены в общие координаты: по ним
       строится и приварной башмак пластины, и планка её подвески. */
    const dynFaceN = new THREE.Vector3(0, Math.cos(dynTilt), Math.sin(dynTilt));
    /* ИСПРАВЛЕНО (дефект со скриншота «на деле один объект заходит в другой» у динода):
       отвод поднят с 0.03·R до 0.107·R. Причина строго геометрическая. Тыльная поверхность
       пластины в мировых координатах описывается прямой y = z − 13.36724, а планка подвески
       ВЕРТИКАЛЬНА. При отводе 0.03·R ось колонны стояла на z = 12.754, и планка встречала
       тыльную поверхность в точке t = 0.0266 от НИЖНЕЙ КРОМКИ пластины (при длине пластины
       1.6284). Приварной башмак в такой стык укладывался только одним способом — выпуском за
       кромку пластины вниз, и на виде снизу он торчал из-под пластины отдельным телом: именно
       это и читалось как наложение тел.
       При 0.107·R ось колонны уходит на z = 12.9467, планка встречает тыльную поверхность на
       t = 0.201, и башмак целиком ложится в габарит пластины: t ∈ [0.060; 0.485] против
       [0; 1.628]. За кромку пластины не выходит ни одно тело узла.
       Побочно вырос просвет до седла рамы: передняя кромка бобышки колонны стоит на z = 12.681
       против кромки хомута седла 12.387 — было 0.102, стало 0.294. Смещение задаётся ОДНИМ
       числом: по dynClampZ выровнены и вся колонна, и клемма ВВ-питания. */
    const dynClampOff = chamberR*0.107;               // отвод плоскости крепления назад по нормали
    const dynClampY = dynEdgeY - dynFaceN.y*dynClampOff;
    const dynClampZ = dynEdgeZ - dynFaceN.z*dynClampOff;
    /* ИСПРАВЛЕНО: ВВ-провод динода заканчивался на оси стяжного болта прежнего хомута — провод
       радиусом 0.018·R шёл соосно сквозь гайку (радиус по вершинам 0.029·R) и поверх болта
       (0.013·R) и обрывался внутри тела хомута. Это была настоящая коллизия трёх тел, а не
       стык. Питание динода снимается не с болта: на боковой грани стальной планки подвески
       (планка входит в приварной башмак, то есть держит саму пластину) стоит нормальная
       клемма — керамическая втулка, золочёный штырь и обжимная гильза, а провод приходит на
       неё СООСНО, со стороны стенки камеры.
       ИСПРАВЛЕНО заодно с креплением пластины: высота клеммы была −0.30·R, и керамика
       (радиус 0.030·R, верх на −0.27·R) доставала до наружной гайки прежней вилки. Клемма
       опущена на −0.33·R: верх керамики −0.30·R, а низшая точка приварного башмака лежит на
       −0.2106·R, то есть между ними 0.316 юнита. Ниже мешать нечему — фланец планки
       начинается с −0.38·R. */
    const dynTermRoot = new THREE.Vector3(-chamberR*0.035, -chamberR*0.33, dynClampZ);
    const dynTermPos = new THREE.Vector3(-chamberR*0.135, -chamberR*0.33, dynClampZ);
    const semBodyR = chamberR*0.155;                  // корпус умножителя (коллектор-анод)
    const semBodyY = chamberR*0.60;
    const semBodyZ = zDetCenter - chamberLen*0.30;
    const semBodyLen = chamberLen*0.24;
    const semChanR = chamberR*0.065;                  // наружный радиус канала умножения
    // сигнальная клемма коллектора — на боковине корпуса у переднего торца; именно на неё
    // приходит провод от гермоввода BNC (раньше провод обрывался ВНУТРИ тела корпуса)
    const semTermPos = new THREE.Vector3(semBodyR + chamberR*0.045, semBodyY,
      semBodyZ - chamberLen*0.072);
    /* Клемма питания умножителя — на ЛЕВОЙ образующей корпуса, штырём строго по −x.
       ИСПРАВЛЕНО: клемма стояла на верхней левой образующей и смотрела по (−0.707, +0.707, 0),
       то есть её ось уходила в стенку камеры уже через 0.244·R (стенка на 0.97·R, а ось клеммы
       проходит в 0.424·R от оси камеры). Провод физически не мог подойти к такой клемме вдоль
       её оси и входил в обжимную гильзу сбоку, под 63°, протыкая её боковую поверхность.
       У горизонтальной оси до стенки 0.573·R свободного хода, и штырь ВВ-ввода θ = 3π/4
       отстоит от этой оси всего на 0.013·R — провод ложится почти прямой линией. */
    const semHvPos = new THREE.Vector3(-(semBodyR + chamberR*0.035), semBodyY, semBodyZ);
    /* ДОБАВЛЕНО: раньше в камере детектора было ровно одно отверстие — под сигнальный BNC,
       а питание динода и умножителя не было выведено наружу вообще (детали висели внутри
       без единой связи с внешним миром). Теперь прорезаны ещё два настоящих отверстия под
       ВВ-вводы: на левой образующей напротив BNC (θ = π) — ввод динода, и на верхней левой
       образующей (θ = 3π/4, прямо против корпуса умножителя) — ввод питания ВЭУ. Оба места
       свободны от рамы (низ камеры) и от кронштейнов умножителя (верх, x = 0). */
    const detPorts = [
      {theta: 0, z: zDetCenter, r: chamberR*0.108, saddle:true}, // цилиндрическая расточка под шейку BNC радиусом 0,104R
      {theta: Math.PI,      z: dynEdgeZ,   r: chamberR*0.086},   // ВВ-ввод конверсионного динода (изолятор 0.090)
      {theta: Math.PI*0.75, z: semBodyZ,   r: chamberR*0.072}    // ВВ-ввод умножителя (изолятор 0.075)
    ];

    /* ---- Камера ионного источника: ключевые координаты вынесены сюда, потому что по ним
       строится и обечайка (следы сквозных отверстий), и задняя крышка (две апертуры), и
       сама ионная оптика. Тракт пробы читается по одной прямой цепочке:
         капилляр (сквозной канал) -> апертура репеллера -> зона ионизации у кольцевого
         катода -> отверстие скиммера -> линза -> квадруполь.
       ИСПРАВЛЕНО (это и было главной непонятностью узла): шток репеллера стоял РОВНО НА
       ОСИ ПУЧКА (x = y = 0) и проходил через центральную апертуру задней крышки, то есть
       затыкал собой канал ввода пробы — газу физически было некуда войти, а сам шток
       пересекался с телом капилляра на длине 0.07·L. Теперь шток смещён с оси вниз на
       0.46·R и проходит через СВОЮ апертуру в крышке (крышка теперь плита с двумя
       отверстиями), а центральная апертура оставлена только капилляру.
       ИСПРАВЛЕНО: обечайка камеры источника вообще не имела отверстий, хотя две стойки
       токоввода накала упирались в неё снаружи; стойки стояли на вертикали (θ = ±π/2), где
       снизу проходит поперечина рамы (просвет всего 0.63 против нужных 1.22). Токовводы
       перенесены на верхние образующие θ = π/2 ± 0.28π — там обечайка свободна, и оба
       ввода симметричны относительно вертикальной плоскости. ---- */
    const srcCapZ = zSourceCenter - chamberLen/2;      // плоскость задней крышки камеры
    const srcCapThk = chamberLen*0.06;
    const srcCapiR = chamberR*0.13;                    // наружный радиус капилляра
    const srcCapiWall = srcCapiR*0.30;                 // толщина стенки капилляра
    /* ИСПРАВЛЕНО: апертура крышки под капилляр была ШИРЕ самого капилляра (1.15·R_кап при
       радиусе трубы 1.00·R_кап) — вокруг трубы в крышке оставалась кольцевая щель 0.069
       юнита, сквозь которую камера просматривалась насквозь, а сам штуцер висел в
       отверстии, ничего не касаясь. Радиус следа взят чуть МЕНЬШЕ наружного радиуса трубы
       (то же правило, что для всех врезок модели): металл крышки перекрывается телом
       капилляра, щели нет, штуцер сидит в крышке плотно. */
    const srcCapHoleR = srcCapiR*0.97;                 // апертура крышки под капилляр
    const srcRepZ = zSourceCenter - chamberLen*0.30;   // репеллер (за зоной ионизации)
    const srcRepThk = chamberLen*0.05;
    const srcRepR = chamberR*0.6;                      // наружный радиус электрода
    const srcRepApR = chamberR*0.07;                    // апертура репеллера (проход пробы)
    const srcStemR = chamberR*0.045;                   // шток репеллера
    /* ИСПРАВЛЕНО: смещение штока увеличено с 0.42·R до 0.46·R. На наружной стороне крышки
       ввод питания репеллера теперь имеет полноразмерный мини-фланец, и при 0.42·R его
       кромка подходила к накидной гайке капилляра на 0.045 юнита — два штуцера почти
       касались. При 0.46·R просвет 0.19, а бобышка штока по-прежнему лежит в пределах
       плиты электрода (1.63 + 0.32 = 1.95 против радиуса плиты 2.12). */
    const srcStemY = -chamberR*0.46;                   // ось штока — ВНЕ оси пучка
    const srcStemHoleR = srcStemR*1.55;                // апертура крышки под изолятор штока
    const srcFilZ = zSourceCenter - chamberLen*0.18;   // кольцевой катод (нить накала)
    const srcFilR = chamberR*0.18;                     // радиус кольца катода
    const srcFilTube = 0.02;                           // радиус проволоки катода; 1.36: W Ø0,4 мм (было Ø1,8 мм)
    const srcFilTheta = [Math.PI*0.78, Math.PI*0.22];  // образующие токовводов накала
    /* 1.36: АНОДНАЯ СЕТКА — клетка Ø9 × 5 мм соосно пучку внутри кольца катода (открытый аксиальный
       источник): средняя плоскость катода проходит через середину клетки. Ввод анода и ввод среднего
       электрода линзы стоят на боку камеры (−x); провод линзы идёт по радиусам srcLensLeadR. */
    const srcAnR = 0.45, srcAnZ0 = srcFilZ - 0.25, srcAnZ1 = srcFilZ + 0.25;
    const srcLensFeedZ = zSourceCenter + 0.825;
    const srcLensLeadR = [1.75, 1.45];
    const srcSkimApR = chamberR*0.045;                 // отверстие скиммера
    const srcSkimBaseR = chamberR*0.42;
    const srcSkimWall = chamberR*0.02;
    const srcSkimApexZ = zSourceCenter - chamberLen*0.08;
    const srcSkimBaseZ = zSourceCenter + chamberLen*0.32;
    const srcPorts = [
      {theta: srcFilTheta[0], z: srcFilZ, r: chamberR*0.072},   // токоввод накала (изолятор 0.075)
      {theta: srcFilTheta[1], z: srcFilZ, r: chamberR*0.072},   // токоввод накала (изолятор 0.075)
      {theta: Math.PI, z: srcAnZ1, r: chamberR*0.05, kind: "anodeFeed"},       /* 1.36: ввод анодной сетки */
      {theta: Math.PI, z: srcLensFeedZ, r: chamberR*0.05, kind: "lensFeed"}    /* 1.36: ввод среднего электрода линзы */
    ];
    /* монтажное перекрытие в стыках узла источника: каждая деталь ЗАХОДИТ в тело соседней,
       а не упирается в её плоскость — две совпадающие поверхности дают мерцающий стык. */
    const srcOv = chamberLen*0.006;

    const metalMat = (color, opts={}) => new THREE.MeshStandardMaterial({color, metalness:0.65, roughness:0.4, ...opts});
    const flangeMat = metalMat(0x7d8b99);

    const boltMat = metalMat(0x1e242b, {roughness:0.5});
    /* ИСПРАВЛЕНО: расточки апертур были почти чёрными (0x151a20) — на просвечивающей
       обечайке вокруг каждого настоящего отверстия появлялось тёмное пятно. Кромка
       отверстия — это механически обработанный металл той же стенки, поэтому материал
       светлый, шлифованный; темнота у апертуры теперь создаётся только освещением. */
    const boreMatShared = metalMat(0x9dabb8, {roughness:0.45, metalness:0.6, side:THREE.DoubleSide});
    // общий материал накидных гаек — один для всего крепежа сборки
    const nutMat = metalMat(0x8a97a5, {roughness:0.4});

    /* ---- НОВОЕ: шестигранная гайка с корректной посадкой и ориентацией ----
       Гайка строится ШЕСТИГРАННОЙ (раньше часть гаек была 16-сегментной, т.е. круглой),
       разворачивается вокруг своей оси так, чтобы наружу смотрела ПЛОСКАЯ грань, а не
       ребро, и выставляется строго по оси сопрягаемой детали. Позиция задаётся центром
       гайки — вызывающий код смещает её на полтолщины от опорной плоскости, поэтому
       гайка садится НА стенку, а не утопает в неё наполовину. */
    /* 1.35: гайка со сквозным каналом boreR — трубка проходит в неё, а не заканчивается в толще металла */
    function hexNutB(center, axisDir, acrossFlats, thick, mat, boreR){
      const R = acrossFlats/Math.sqrt(3), s = new THREE.Shape();
      for(let k=0;k<6;k++){ const a = k*Math.PI/3; if(k) s.lineTo(R*Math.cos(a), R*Math.sin(a)); else s.moveTo(R, 0); }
      s.closePath();
      s.holes.push(QXConnections.roundHole(boreR));
      const geo = new THREE.ExtrudeGeometry(s, {depth:thick, bevelEnabled:false, curveSegments:24});
      geo.translate(0, 0, -thick/2);
      const m = new THREE.Mesh(geo, mat);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), axisDir.clone().normalize());
      m.position.copy(center);
      m.castShadow = true; m.userData.bore = boreR; m.userData.hollowBox = true;
      return m;
    }
    function hexNut(center, axisDir, acrossFlats, thick, mat){
      const R = acrossFlats/Math.sqrt(3);            // радиус по вершинам при размере «под ключ»
      const geo = new THREE.CylinderGeometry(R, R, thick, 6);
      geo.rotateY(Math.PI/6);
      const m = new THREE.Mesh(geo, mat);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), axisDir.clone().normalize());
      m.position.copy(center);
      m.castShadow = true;
      return m;
    }

    /* ---- НОВОЕ: болтовое кольцо строго в плоскости фланца ----
       Ось каждого болта совпадает с осью фланца, шестигранные головки развёрнуты
       одинаково. Раньше болты части фланцев строились цилиндрами по глобальной оси Y
       независимо от того, как повёрнут сам фланец. */
    // Замкнутый осевой профиль крепежа. Вдоль граней нормали разделены,
    // у внутренних поверхностей направление обхода противоположно наружным.
    // Фаски — учебная реконструкция без изображения витков резьбы.
    function fastener(profile){
      const xyz=[],uv=[],N=24,turn=2*Math.PI/N;
      const rows=profile.map(([radius,height,flat])=>{
        const row=[];
        for(let j=0;j<N;j++){
          const theta=j*turn;
          const r=flat?radius*Math.cos(Math.PI/6)/Math.cos((j%4-2)*turn):radius;
          row.push([r*Math.sin(theta),height,r*Math.cos(theta)]);
        }
        return row;
      });
      function vertex(a){xyz.push(...a);uv.push(a[0],a[1]+a[2]);}
      for(let i=0;i+1<rows.length;i++){
        const low=rows[i],high=rows[i+1];
        if(!profile[i][0]&&!profile[i+1][0])continue;
        for(let j=0;j<N;j++){
          const k=(j+1)%N;
          if(profile[i][0]){vertex(low[j]);vertex(low[k]);vertex(high[j]);}
          if(profile[i+1][0]){vertex(low[k]);vertex(high[k]);vertex(high[j]);}
        }
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute("position",new THREE.Float32BufferAttribute(xyz,3));
      g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
      if(g.tri)for(let k=0;k<xyz.length/3;k+=3)g.tri(k,k+1,k+2);
      g.computeVertexNormals();
      return g;
    }
    function hexFastener(r,height,bore=0){
      const h=height/2,c=Math.min(h*.24,r*.105),top=r*.823;
      const body=[[bore,-h],[top,-h],[r,-h+c,1],[r,h-c,1],[top,h]];
      if(bore)body.push([bore+c*.46,h],[bore,h-c*.46],[bore,-h]);
      else body.push([0,h]);
      return fastener(body);
    }
    // Низкая головка М4 DIN 7984. Chapman & Bradshaw, Metric Low Head Cap
    // Screws, стр. 1. Ø6,8 в пределах 6,78…7,0 мм, высота 2,8, ключ 2,5,
    // глубина гнезда 2,3 мм. Длина и заложение в переходник — проектные.
    function pumpScrews(x,mat){
      const {ringR,count,shaftR:r,length:L}=cf16Mount;
      const h=.28,k=.25/Math.sqrt(3);
      const profile=[[0,-L],[r-.022,-L],[r,-L+.022],[r,0],
        [.321,0],[.34,.019],[.34,h-.024],[.316,h],
        [k+.017,h,1],[k,h-.017,1],[k,h-.23,1],[0,h-.23]];
      const ring=boltRing(new THREE.Vector3(x,0,0),new THREE.Vector3(1,0,0),
        ringR,count,.34,h,mat,0,fastener(profile));
      ring.userData.feature='pumpSocketScrews';
      ring.userData.socketScrews={...cf16Mount,acrossFlats:.25,headHeight:h};
      return ring;
    }
    function boltRing(center, axisDir, ringR, count, boltR, boltLen, mat, phase,profile){   /* phase — поворот кольца, рад (1.40) */
      const axis = axisDir.clone().normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), axis);
      const u = new THREE.Vector3(1,0,0).applyQuaternion(q);
      const v = new THREE.Vector3(0,0,1).applyQuaternion(q);
      const geo=profile||hexFastener(boltR,boltLen);
      geo.rotateY(Math.PI/6);
      const inst = new THREE.InstancedMesh(geo, mat, count);
      const m4 = new THREE.Matrix4(), one = new THREE.Vector3(1,1,1);
      for(let i=0;i<count;i++){
        const a = (i/count)*Math.PI*2 + (phase || 0);
        const p = center.clone()
          .add(u.clone().multiplyScalar(Math.cos(a)*ringR))
          .add(v.clone().multiplyScalar(Math.sin(a)*ringR));
        m4.compose(p, q, one);
        inst.setMatrixAt(i, m4);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.castShadow = true;
      return inst;
    }

    /* ---- НОВОЕ: сквозной болт фланцевого стыка: стержень + головка + шайба + гайка ----
       boltRing ставит ТОЛЬКО шестигранные головки: с одной стороны фланца видны грани, с
       другой — ничего. На больших фланцах это маскировалось вторым кольцом головок
       (addFlange вызывает boltRing дважды, по обеим сторонам), а на минифланце вакуумметра
       кольцо было ОДНО — именно поэтому крепёж читался как «гайки только с одной стороны».
       boltStack собирает крепёж целиком: круглый стержень проходит сквозь ОБА фланца, на
       одной опорной плоскости шестигранная головка, на другой — шайба и гайка, за гайкой
       остаётся вылет стержня. Всё кольцо — четыре InstancedMesh.
       Контракт: headSeat/nutSeat — смещения опорных плоскостей от center по оси
       (headSeat > nutSeat). Головка и шайба утоплены в свою плоскость на 0.1 радиуса
       стержня, гайка перекрывает шайбу на четверть её толщины, торец стержня спрятан в теле
       головки — нигде не встречаются две совпадающие плоскости. */
    function boltStack(center, axisDir, ringR, count, o){
      const axis = axisDir.clone().normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), axis);
      const u = new THREE.Vector3(1,0,0).applyQuaternion(q);
      const v = new THREE.Vector3(0,0,1).applyQuaternion(q);
      const hexR=o.acrossFlats/Math.sqrt(3);
      const nutTop=o.nutSeat-o.washThk;
      const r=o.shaftR,shaftBot=nutTop-o.nutThk-r*.35;
      const w=o.washR,h=o.washThk/2,c=Math.min(.24*h,.04*w);
      const l=(o.headSeat-shaftBot)/2;
      // Крепёж касается плоскостей фланцев. Стенки шайбы и гайки сквозные.
      // Резьбовое сопряжение показано парой соосных цилиндрических поверхностей.
      const bore=r*1.10,nutBore=r+.001;
      const parts=[
        {role:'shaft',g:fastener([[0,-l],[r*.88,-l],[r,-l+r*.12],[r,l],[0,l]]),
         y:(o.headSeat+shaftBot)/2,m:o.boltMat},
        {role:'head',g:hexFastener(hexR,o.headThk),hex:true,
         y:o.headSeat+o.headThk/2,m:o.boltMat},
        {role:'washer',bore,g:fastener([[bore,-h],[w-c,-h],[w,-h+c],[w,h-c],[w-c,h],[bore,h],[bore,-h]]),
         y:o.nutSeat-h,m:o.washMat},
        {role:'nut',bore:nutBore,g:hexFastener(hexR,o.nutThk,nutBore),hex:true,
         y:nutTop-o.nutThk/2,m:o.nutMat}
      ];
      const group = new THREE.Group();
      const m4 = new THREE.Matrix4(), one = new THREE.Vector3(1,1,1);
      parts.forEach(pt=>{
        if(pt.hex) pt.g.rotateY(Math.PI/6);
        const inst = new THREE.InstancedMesh(pt.g, pt.m, count);
        inst.userData.fastener={role:pt.role,bore:pt.bore||0,shaftR:r,ringR,
          headSeat:o.headSeat,nutSeat:o.nutSeat,axial:pt.y};
        for(let i=0;i<count;i++){
          const a = (i/count)*Math.PI*2 + (o.phase || 0);   /* 1.36: phase — поворот раскладки */
          const p = center.clone()
            .addScaledVector(u, Math.cos(a)*ringR)
            .addScaledVector(v, Math.sin(a)*ringR)
            .addScaledVector(axis, pt.y);
          m4.compose(p, q, one);
          inst.setMatrixAt(i, m4);
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.castShadow = true;
        group.add(inst);
      });
      return group;
    }
    /* 1.38: ТУРБОМОЛЕКУЛЯРНЫЙ НАСОС Pfeiffer HiPace 80 с TC 110, DN 63 CF-F — ОБЩИЙ ПОСТРОИТЕЛЬ: насос анализатора
       и насос модулей B/C (до 1.38 там стоял упрощённый насос Ø104 мм с фланцем без ответной детали). Каталожные
       размеры и компоновка — в описании узла turbo ниже; менять только по руководству HiPace 80.
       G — группа насоса: локальная ось +z к входу, плоскость уплотнения входного фланца z = 0, тело — в −z.
       parts — метки деталей {body: корпус и наружные детали, stator: неподвижные ступени, гильза и статор двигателя,
       rotor: ротор}; onMesh(m) — регистрация меша (модули B/C кладут его в свой список узлов).
       Возвращает ротор (вращается вокруг своей локальной y), положения выхода DN 16 и клапана напуска по оси
       (foreZ, ventZ) и вылет плоскости фланца выхода от оси (foreR). */
    function buildHiPace80(G, parts, onMesh){
      /* 1.40: ВНУТРЕННЕЕ УСТРОЙСТВО — по разрезу турбомолекулярного насоса с гибридной опорой (магнитная опора со
         стороны высокого вакуума, керамический шарикоподшипник с резервуаром рабочей жидкости со стороны форвакуума,
         турбоступени + ступень Холвека, двигатель внутри барабана ротора). До 1.40 внутри был только набор колец:
         ротор без опор (вал висел в воздухе, верх ступицы — гайка под входом), диски статора и кольца входили в стенку,
         тонкое кольцо «двигателя» лежало на днище, барабан был открытой трубой, выход DN 16 упирался в днище, а разъёмы
         TC 110 были утоплены в его круглый корпус. Теперь:
           · вход: паук с тремя спицами держит неподвижные магниты верхней опоры; паук сидит на уступе шейки;
           · ротор: ступица с расточкой под кольцевые магниты, шесть дисков с лопатками, перемычка и барабан Холвека,
             вал Ø6 до нижней опоры, магнит двигателя, внутреннее кольцо подшипника;
           · статор: пять дисков с ободами, зажатых дистанционными кольцами в корпусе (зазор 0,02 мм), гильза
             Холвека с четырёхзаходной винтовой нарезкой, три стойки до основания;
           · основание: литое, со стаканом подшипника, кольцевым коллектором под выходом и стаканом двигателя
             (статор с обмоткой); подшипник: наружное кольцо, восемь шариков Si₃N₄, войлочный резервуар масла;
           · полости: ступень Холвека выходит в камеру над основанием, в неё открыты порт выхода DN 16 и порт
             клапана напуска (резьба G 1/8″ в бобышке, пробка с накатной головкой закрывает только верх канала);
           · TC 110: корпус с плоской площадкой разъёмов — розетка X3 (D-sub 15, питание 24 В и ДУ), PV.can (M12),
             светодиоды «работа / предупреждение / авария»; в корпус ничего не утоплено.
         Наружный контур, фланцы, порты и длина — прежние (каталожные). */
      const own = (m, role)=>{ m.userData.part = parts[role]; if(onMesh) onMesh(m); return m; };
      /* 1.43: НАРУЖНЫЙ ВИД — ПО ГАБАРИТНОМУ ЧЕРТЕЖУ ИЗГОТОВИТЕЛЯ (лист данных HiPace 80 с TC 110, раздел Dimensions; исполнение DN 63 CF-F — на 6,2 мм
         выше исполнения ISO-K: 155,2 мм). До 1.43 корпус был цилиндром Ø86 × 94 мм, фланец — Ø114,3 × 12,7, а блок TC 110 стоял под насосом и входил в
         длину 155 мм. По чертежу: фланец DN 63 CF-F Ø113,5 × 17,5 (ISO 3669); шейка, бочка, три ребра охлаждения; нижняя часть корпуса Ø97 до торца
         155,2 мм; выход DN 16 ISO-KF на 125,7 мм от плоскости фланца и 65 мм от оси; винт напуска на 97,2 мм под углом 30° к оси выхода; пробка порта
         запирающего газа на 123,2 мм; шесть резьбовых отверстий M5 глубиной 10 мм на Ø86 в торце; блок TC 110 (55 × 100 × 37,5 мм) — СБОКУ, на лыске
         корпуса под прямым углом к выходу, наружная грань на 89,3 мм от оси, разъёмы — на грани со стороны выхода.
         Местные оси: +z — к входу, выход DN 16 — по −x, блок TC 110 — на стороне +y. Внутренние детали (учебная реконструкция) стоят в группе GI,
         сдвинутой на DZ: ступени начинаются под шейкой, в бочке. */
      const DZ = -1.10, GI = new THREE.Group(); GI.position.z = DZ; GI.userData.feature = 'turboInternals'; G.add(GI);
      const tAdd = (m, role)=>{ own(m, role || 'body'); (role === 'stator' ? GI : G).add(m); return m; };
      const latheZ = (pts, mat, seg)=>{ const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(v=>new THREE.Vector2(v[0], v[1])), seg || 96), mat); m.rotation.x = Math.PI/2; return m; };
      const ringZ = (rIn, rOut, z0, z1, mat, seg)=>{ const m = annulusPlate(rIn, rOut, z1 - z0, mat, seg || 96); m.position.z = z0; return m; };   // кольцо вдоль оси насоса
      const tAlu = metalMat(0xc3c9cf, {roughness:0.58, metalness:0.7, userData:{finish:"cast"}});
      const tSteel = metalMat(0xaeb7c0, {roughness:0.3, metalness:0.85});
      const tDark = metalMat(0x2b3138, {roughness:0.55, metalness:0.35});
      const tRotMat = metalMat(0x9aa6b1, {roughness:0.32, metalness:0.8, side:THREE.DoubleSide});
      const tMagnet = metalMat(0x4a525c, {roughness:0.45, metalness:0.6});
      const tLam = metalMat(0x3d454e, {roughness:0.6, metalness:0.55});
      const tCopper = new THREE.MeshStandardMaterial({color:0xb5652a, metalness:0.75, roughness:0.38});
      const tCeramic = new THREE.MeshStandardMaterial({color:0x3a3d42, metalness:0.15, roughness:0.35});
      const tFelt = new THREE.MeshStandardMaterial({color:0xd8cfb8, metalness:0.0, roughness:0.95});
      const tBlack = new THREE.MeshStandardMaterial({color:0x16191d, metalness:0.1, roughness:0.75});
      const tZinc = metalMat(0xb9c0c7, {roughness:0.35, metalness:0.8});
      // входной фланец DN 63 CF-F по ISO 3669: Ø113,5, проход Ø63,5, толщина 17,5
      /* 1.42: восемь сквозных отверстий Ø8,4 на Ø92,1 — до 1.42 фланец был сплошным кольцом и стержни болтов проходили
         сквозь металл; parts.holePhase — угол первого отверстия в осях насоса (анализатор 0, модули B/C π/8) */
      const tFl = tAdd(holedPlate(5.675, [{x:0, y:0, r:3.175}].concat(Array.from({length: 8}, (_, k)=>{ const a = (parts.holePhase || 0) + k*Math.PI/4; return {x: 4.605*Math.cos(a), y: 4.605*Math.sin(a), r: 0.42}; })), 1.75, tSteel, 96)); tFl.position.z = -1.75; tFl.userData.feature = 'turboInletFlangeCF63';
      /* КОРПУС — одно тело QXCSG: шейка Ø74 (шайбы Ø16 и гайки M8 на Ø92,1 проходят с зазором 1 мм), бочка Ø89, три ребра Ø92, нижняя часть Ø97 с лыской под блок TC 110;
         внутри — уступ Ø60 под обод паука опоры и расточка Ø79 под пакет статора; сверлёные порты выхода и напуска, глухая резьба порта запирающего
         газа, площадки под буртики пробок, шесть отверстий M5 × 10 в торце */
      const tForeZ = -12.57, tVentZ = -9.72, tSealZ = -12.32, ZL = -15.52, RI = 3.95, RB = 4.85, FLAT = 4.23, CQ = window.QXCSG;
      const vA = Math.PI*5/6, vU = new THREE.Vector3(Math.cos(vA), Math.sin(vA), 0), sA = Math.PI*2/9, sU = new THREE.Vector3(Math.cos(sA), Math.sin(sA), 0);
      const footA = [213, 317, 33, 137, 270, 60].map(d=>d*Math.PI/180), footHoles = footA.map(a=>({x: 4.30*Math.cos(a), y: 4.30*Math.sin(a)}));
      const feedZ=-11.78, driveBore=()=>CQ.cylinder([0,3.81,feedZ],[0,5.4,feedZ],.342,32);
      const tShell = tAdd(CQ.mesh('qx146-hipaceHousing-drive', ()=>{
        let b = CQ.lathe([[3.20,-1.73],[3.70,-1.73],[3.70,-3.05],[3.82,-3.25],[4.10,-3.62],[4.32,-3.95],[4.45,-4.35],[4.45,-5.25],
          [4.60,-5.32],[4.60,-5.78],[4.36,-5.88],[4.36,-6.06],[4.60,-6.16],[4.60,-6.62],[4.36,-6.72],[4.36,-6.90],[4.60,-7.00],[4.60,-7.46],[4.40,-7.56],[4.40,-7.67],
          [RB,-7.67],[RB,ZL],[RI,ZL],[RI,-3.75],[3.20,-3.43],[3.20,-2.82],[3.00,-2.82],[3.00,-2.70],[3.20,-2.70]], 96, [0,0,0], 'z');
        b = b.subtract(CQ.box([0, FLAT + 1.0, (ZL - 0.1 - 5.27)/2], [12, 2.0, -5.27 - (ZL - 0.1)]));
        b = b.subtract(CQ.cylinder([-3.90, 0, tForeZ], [-4.95, 0, tForeZ], 0.965, 32));
        b = b.subtract(CQ.cylinder([vU.x*3.90, vU.y*3.90, tVentZ], [vU.x*4.95, vU.y*4.95, tVentZ], 0.45, 24)).subtract(CQ.cylinder([vU.x*4.80, vU.y*4.80, tVentZ], [vU.x*5.0, vU.y*5.0, tVentZ], 0.78, 32));
        b = b.subtract(CQ.cylinder([sU.x*4.35, sU.y*4.35, tSealZ], [sU.x*4.95, sU.y*4.95, tSealZ], 0.45, 24)).subtract(CQ.cylinder([sU.x*4.80, sU.y*4.80, tSealZ], [sU.x*5.0, sU.y*5.0, tSealZ], 0.86, 32));
        for(const h of footHoles) b = b.subtract(CQ.cylinder([h.x, h.y, ZL - 0.01], [h.x, h.y, ZL + 1.0], 0.21, 12));
        return b.subtract(driveBore()); }, tAlu));
      tShell.userData.feature = 'turboHousing'; tShell.userData.embedded = {why: 'корпус насоса запрессован во фланец DN 63 CF-F (0,2 мм)', with: ['turboInletFlangeCF63']};
      tShell.userData.tapped = '6 × M5, глубина 10 мм, на Ø86 в торце; G 1/8″ — напуск и запирающий газ';
      /* цветной пояс корпуса на высоте винта напуска (полоса 0,14 мм поверх корпуса; вырезы под лыску и площадку пробки) */
      /* 1.44: вырез пояса — по ширине седла блока TC 110 (грани седла уходят в корпус ниже лыски) */
      tAdd(CQ.mesh('qx144-hipaceBand', ()=>CQ.lathe([[RB + 0.002,-10.45],[RB + 0.016,-10.45],[RB + 0.016,-9.05],[RB + 0.002,-9.05]], 96, [0,0,0], 'z')
        .subtract(CQ.box([0, 4.75, -9.75], [5.52, 3.0, 2.0])).subtract(CQ.cylinder([vU.x*4.6, vU.y*4.6, tVentZ], [vU.x*5.1, vU.y*5.1, tVentZ], 0.80, 32)),
        new THREE.MeshStandardMaterial({color:0xa5222b, roughness:0.5, metalness:0.2}))).userData.feature = 'turboHousingBand';

      /* ---- ВХОД: паук верхней (магнитной) опоры — обод на уступе шейки, три спицы, ступица, оправка с магнитами ---- */
      tAdd(ringZ(3.002, 3.198, -1.598, -1.338, tSteel), 'stator').userData.feature = 'turboBearingSpider';
      for(const a of [Math.PI/2, Math.PI/2 + 2*Math.PI/3, Math.PI/2 + 4*Math.PI/3]){
        const sp = tAdd(new THREE.Mesh(new THREE.BoxGeometry(2.49, 0.14, 0.25), tSteel), 'stator');   /* спица тоньше ступицы и обода на 0,1 мм — грани не копланарны */
        sp.rotation.z = a; sp.position.set(Math.cos(a)*1.77, Math.sin(a)*1.77, -1.468); sp.userData.feature = 'turboBearingSpiderSpoke'; }
      { const hub = tAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.26, 32), tSteel), 'stator'); hub.rotation.x = Math.PI/2; hub.position.z = -1.468; hub.userData.feature = 'turboBearingSpiderHub';
        const post = tAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 1.50, 24), tSteel), 'stator'); post.rotation.x = Math.PI/2; post.position.z = -2.15; post.userData.feature = 'turboMagnetBearingPost'; }
      for(const z0 of [-2.88, -2.60, -2.32]){ const mg = tAdd(ringZ(0.198, 0.42, z0, z0 + 0.26, tMagnet, 48), 'stator'); mg.userData.feature = 'turboMagnetBearingStator'; mg.userData.embedded = 'кольца магнитов на оправке'; }

      /* ---- СТАТОР: пять дисков с ободами, дистанционные кольца, гильза Холвека, стойки ---- */
      const bladeRing = (r1, r2, n, width, twist, thick, z)=>{     /* n лопаток одной ступени — один меш */
        const pos = [];
        for(let k=0;k<n;k++){ const a = k/n*Math.PI*2, v = [];
          for(const d of [-thick/2, thick/2]) for(const [r, q] of [[r1, a-width], [r2, a-width+twist], [r2, a+width+twist], [r1, a+width]]) v.push([r*Math.cos(q), r*Math.sin(q), z + d]);
          for(const f of [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]]) for(const i of f) pos.push(...v[i]); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
      const tRotorZ = [-2.75, -3.50, -4.25, -5.00, -5.75, -6.50];
      const tStatorZ = []; for(let k=0;k<5;k++) tStatorZ.push((tRotorZ[k] + tRotorZ[k+1])/2);
      tStatorZ.forEach(z=>{
        const st = tAdd(new THREE.Mesh(bladeRing(1.24, 3.81, 20, 0.055, -0.26, 0.096, z), tRotMat), 'stator');   /* 1.40: лопатки тоньше обода на 0,02 мм — торцы не копланарны (z-fighting) */ st.userData.feature = 'turboStatorStage';
        tAdd(ringZ(3.80, 3.948, z - 0.05, z + 0.05, tRotMat), 'stator').userData.feature = 'turboStatorRim'; });
      { const spans = [[tStatorZ[0] + 0.05, -2.652]];
        for(let k=0;k<4;k++) spans.push([tStatorZ[k+1] + 0.05, tStatorZ[k] - 0.05]);
        spans.push([-6.80, tStatorZ[4] - 0.05]);
        spans.forEach(([a, b])=>{ tAdd(ringZ(3.80, 3.948, a, b, tAlu), 'stator').userData.feature = 'turboStatorSpacer'; }); }
      // гильза Холвека: корпус и четыре винтовых гребня (канавки между ними), низ — на трёх стойках основания
      const HW0 = -9.30, HW1 = -6.80;
      /* 1.43: в гильзе — радиальный канал напуска Ø9 (винт напуска по чертежу стоит на высоте ступени Холвека: газ входит в её канавки) */
      tAdd(CQ.mesh('qx143-hipaceHolweck', ()=>CQ.lathe([[2.865,HW0],[3.948,HW0],[3.948,HW1],[2.865,HW1]], 96, [0,0,0], 'z')
        .subtract(CQ.cylinder([vU.x*2.6, vU.y*2.6, tVentZ - DZ], [vU.x*4.1, vU.y*4.1, tVentZ - DZ], 0.45, 24)), tAlu), 'stator').userData.feature = 'turboHolweckStator';
      { const land = (k)=>{ const ring = [], N = 72, w = 0.085, r1 = 2.62, r2 = 2.87, a0 = k*Math.PI/2, pos = [];
          for(let i=0;i<=N;i++){ const t = i/N, z = HW0 + 0.003 + (HW1 - HW0 - 0.006)*t, a = a0 + t*Math.PI*2, q = [];
            for(const [r, da] of [[r1,-w],[r2,-w],[r2,w],[r1,w]]) q.push([r*Math.cos(a + da/r*2.7), r*Math.sin(a + da/r*2.7), z]); ring.push(q); }
          const tri = (a, b, c)=>{ pos.push(...a, ...b, ...c); };
          for(let i=0;i<N;i++) for(let j=0;j<4;j++){ const a = ring[i][j], b = ring[i][(j+1)%4], c = ring[i+1][j], d = ring[i+1][(j+1)%4]; tri(a, b, c); tri(b, d, c); }
          const s0 = ring[0], s1 = ring[N]; tri(s0[0], s0[2], s0[1]); tri(s0[0], s0[3], s0[2]); tri(s1[0], s1[1], s1[2]); tri(s1[0], s1[2], s1[3]);
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
        for(let k=0;k<4;k++){ const m = tAdd(new THREE.Mesh(land(k), tAlu), 'stator'); m.userData.feature = 'turboHolweckThread'; } }
      for(const a of [Math.PI/12, Math.PI*17/12, Math.PI*21/12]){   // стойки основания: мимо порта выхода (π)
        const leg = tAdd(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, HW0 + 12.47), tAlu), 'stator');   /* 1.43: камера выхода выше — стойки от плиты основания (−12,45) до гильзы */
        leg.rotation.z = a; leg.position.set(Math.cos(a)*3.45, Math.sin(a)*3.45, (HW0 - 12.47)/2); leg.userData.feature = 'turboHolweckLeg'; }

      /* ---- ОСНОВАНИЕ: литая плита с кольцевым коллектором, стаканом подшипника и стаканом двигателя ---- */
      /* 1.43: плита основания — у торца корпуса (155,2 мм от плоскости фланца), над ней кольцевая камера выхода высотой 31 мм; снизу — гнездо Ø30
         под крышку резервуара рабочей жидкости (координаты — в осях группы GI) */
      tAdd(latheZ([[0,-14.17],[1.50,-14.17],[1.50,-14.42],[3.948,-14.42],[3.948,-12.45],[2.40,-12.45],[2.40,-11.15],[0.95,-11.15],[0.95,-9.95],[0.62,-9.95],[0.62,-11.05],[0,-11.05],[0,-14.17]], tAlu), 'stator').userData.feature = 'turboBase';
      { const cov = tAdd(new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 0.23, 48), tSteel), 'stator'); cov.rotation.x = Math.PI/2; cov.position.z = -14.285; cov.userData.feature = 'turboReservoirCover'; }
      tAdd(ringZ(1.15,1.30,-9.95,-7.65,tAlu,96),'stator').userData.feature='turboMotorHousing';
      { const end=holedPlate(1.15,[{r:.62},...[-.101,0,.101].map(x=>({x,y:1.023,r:.043}))],.15,tAlu,96);
        end.position.z=-9.95;tAdd(end,'stator').userData.feature='turboMotorEndPlate'; }
      tAdd(ringZ(0.58, 1.148, -9.10, -7.90, tLam, 64), 'stator').userData.feature = 'turboMotorStator';
      for(const z0 of [-9.20, -7.90]) tAdd(ringZ(0.66, 1.08, z0, z0 + 0.10, tCopper, 64), 'stator').userData.feature = 'turboMotorWinding';
      // нижний шарикоподшипник: наружное кольцо в стакане, шарики, войлочный резервуар рабочей жидкости под ним
      tAdd(ringZ(0.50, 0.618, -10.62, -10.37, tSteel, 48), 'stator').userData.feature = 'turboBearingOuterRace';
      for(let k=0;k<8;k++){ const a = k/8*Math.PI*2, b = tAdd(new THREE.Mesh(new THREE.SphereGeometry(0.0505, 16, 12), tCeramic), 'stator');
        b.position.set(Math.cos(a)*0.45, Math.sin(a)*0.45, -10.495); b.userData.feature = 'turboBearingBall'; }
      { const felt = tAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.60, 0.348, 32), tFelt), 'stator'); felt.rotation.x = Math.PI/2; felt.position.z = -10.874; felt.userData.feature = 'turboOilReservoir'; }

      /* ---- РОТОР (вращается в animate как _qxTmpRotor; локальная y ротора = ось насоса) ---- */
      const tRotHold = new THREE.Group(); tRotHold.rotation.x = Math.PI/2; GI.add(tRotHold);
      const tmpRotor = new THREE.Group(); tmpRotor.userData.feature = 'tmpRotor'; tmpRotor.userData.part = parts.rotor; tRotHold.add(tmpRotor);
      const toRotor = m=>{ own(m, 'rotor'); tmpRotor.add(m); return m; };
      const ringY = (rIn, rOut, y0, y1, mat, seg)=>{ const m = annulusPlate(rIn, rOut, y1 - y0, mat, seg || 96); m.rotation.x = -Math.PI/2; m.position.y = y0; return m; };
      // ступица: расточка Ø12,4 сверху под магниты опоры, отверстие под вал снизу
      toRotor(new THREE.Mesh(new THREE.LatheGeometry([[0.295,-6.625],[1.12,-6.625],[1.12,-1.875],[0.62,-1.875],[0.62,-2.95],[0.295,-2.95],[0.295,-6.625]].map(v=>new THREE.Vector2(v[0], v[1])), 64), tRotMat)).userData.feature = 'turboRotorHub';
      for(const y0 of [-2.948, -2.668, -2.388]) toRotor(ringY(0.48, 0.618, y0, y0 + 0.26, tMagnet, 48)).userData.feature = 'turboMagnetBearingRotor';
      { const sh = toRotor(new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 7.748, 24), tSteel)); sh.position.y = -6.826; sh.userData.feature = 'turboShaft'; sh.userData.embedded = 'вал запрессован в ступицу ротора'; }
      tRotorZ.forEach(z=>{ const g = bladeRing(1.08, 3.70, 18, 0.06, 0.30, 0.12, 0); const m = toRotor(new THREE.Mesh(g, tRotMat)); m.rotation.x = -Math.PI/2; m.position.y = z; m.userData.feature = 'turboRotorStage'; });
      toRotor(ringY(1.10, 2.55, -6.70, -6.58, tRotMat)).userData.feature = 'turboRotorWeb';
      toRotor(ringY(2.45, 2.55, -9.25, -6.70, tRotMat)).userData.feature = 'turboHolweckRotor';
      { const mg = toRotor(ringY(0.298, 0.52, -9.05, -7.95, tMagnet, 48)); mg.userData.feature = 'turboMotorMagnet'; mg.userData.embedded = 'магнит двигателя посажен на вал'; }
      { const ir = toRotor(ringY(0.298, 0.40, -10.62, -10.37, tSteel, 48)); ir.userData.feature = 'turboBearingInnerRace'; ir.userData.embedded = 'внутреннее кольцо подшипника на валу'; }

      /* ---- ВЫХОД DN 16 ISO-KF: патрубок Ø19 × 1,6 из камеры над основанием сквозь сверлёный порт корпуса (ось на 125,7 мм от плоскости фланца) ---- */
      const fStub = tAdd(annulusPlate(0.76, 0.955, 2.50, metalMat(0x9aa4ad, {roughness:0.35}), 48));
      fStub.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), new THREE.Vector3(-1,0,0)); fStub.position.set(-3.85, 0, tForeZ);
      fStub.userData.feature = 'turboForelinePipe'; fStub.userData.bore = 0.76; fStub.userData.embedded = {why: 'патрубок выхода запрессован в порт корпуса', with: ['turboHousing']};
      { const bead = [], bR = 1.03; for(let i=0;i<48;i++){ const a = i/48*Math.PI*2, yy = Math.sin(a)*bR, zz = Math.cos(a)*bR; bead.push(new THREE.Vector3(-Math.sqrt(Math.max((RB + 0.06)*(RB + 0.06) - yy*yy, 1e-6)), yy, tForeZ + zz)); }
        const wb = tAdd(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bead, true), 96, 0.075, 8, true), metalMat(0x7d8896, {roughness:0.85, metalness:0.55}))); wb.userData.feature = 'turboForelineWeldBead'; }

      /* ---- ВИНТ НАПУСКА: резьба G 1/8″ в корпусе (канал Ø9 сквозь стенку и гильзу Холвека), пробка с шестигранным буртом на площадке корпуса
         и накатной головкой Ø17; ось — под 30° к оси выхода, в сторону блока TC 110 (чертёж). Местная +y группы — наружу по радиусу ---- */
      const radial = (u, z)=>{ const g = new THREE.Group(); g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), u); g.position.z = z; G.add(g); return g; };
      const inG = (g, m, feat)=>{ own(m, 'body'); m.userData.feature = feat; g.add(m); return m; };
      { const vg = radial(vU, tVentZ), kMat = metalMat(0x1b1f24, {roughness:0.6});
        inG(vg, new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.50, 32), tSteel), 'turboVentThread').position.y = 4.55; vg.children[0].userData.embedded = 'резьба G 1/8″ пробки в корпусе';
        const hx = new THREE.CylinderGeometry(0.693, 0.693, 0.25, 6); hx.rotateY(Math.PI/6);
        inG(vg, new THREE.Mesh(hx, tSteel), 'turboVentCollar').position.y = 4.927;
        inG(vg, new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.80, 40), kMat), 'turboVentValve').position.y = 5.454;
        for(let k=0;k<12;k++){ const a = k/12*Math.PI*2, kn = inG(vg, new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.14), kMat), 'turboVentKnurl');
          kn.position.set(Math.cos(a)*0.86, 5.454, Math.sin(a)*0.86); kn.rotation.y = -a; } }
      /* ---- ПОРТ ЗАПИРАЮЩЕГО ГАЗА G 1/8″: в базовой сборке закрыт пробкой с шестигранником под ключ 14 (123,2 мм от плоскости фланца) ---- */
      { const sg = radial(sU, tSealZ);
        inG(sg, new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.44, 32), tSteel), 'turboPurgeGasThread').position.y = 4.58; sg.children[0].userData.embedded = 'резьба G 1/8″ пробки в корпусе';
        const hx = new THREE.CylinderGeometry(0.808, 0.808, 0.45, 6); hx.rotateY(Math.PI/6);
        inG(sg, new THREE.Mesh(hx, tSteel), 'turboPurgeGasPlug').position.y = 5.027; }

      /* ---- TC 110: блок электроники 55 × 100 × 37,5 мм на лыске корпуса (сторона +y насоса), между ними — плита-радиатор; грань разъёмов —
         со стороны выхода (−x): PV.can (M12) сверху, X3 (D-sub 15, питание 24 В и ДУ) вертикально, три светодиода снизу ---- */
      const XF = -2.75, YC = 7.055, tcGrey = metalMat(0xb4b9bf, {roughness:0.55, metalness:0.45});
      /* 1.44: ПЛИТА-РАДИАТОР — ПРИЛИВ ПО КОРПУСУ. До 1.44 плоская плита 55 мм шириной лежала на лыске шириной 47 мм и свисала с бочки, блок
         TC 110 читался коробкой, положенной поверх насоса. Теперь плита — седло: верх — плоскость под блок, боковые грани продолжают грани блока
         вниз и уходят в корпус (низ — дуга R 43 мм внутри стенки, одно литьё с корпусом из того же сплава); блок TC 110 — со скруглёнными
         рёбрами (R 3,5 мм) и фаской 0,8 мм, как литой корпус, его грани заподлицо с гранями седла. */
      { const Rin = 4.30, xs = 2.75, ys = Math.sqrt(Rin*Rin - xs*xs);
        /* седло — одно тело QXCSG: брус под блок минус цилиндр R 4,30 (низ — дуга внутри стенки корпуса) минус отверстия под винты M5
           торца корпуса: отверстие на 60° лежит на дуге седла, в B и C в него ввёрнут винт кронштейна */
        const pl = tAdd(CQ.mesh('qx146-tcSeat-drive', ()=>{ let b = CQ.box([0, (ys - 0.3 + 5.178)/2, -10.52], [2*xs, 5.178 - (ys - 0.3), 9.96]).subtract(CQ.cylinder([0, 0, -15.60], [0, 0, -5.44], Rin, 96));
          for(const h of footHoles) b = b.subtract(CQ.cylinder([h.x, h.y, ZL - 0.01], [h.x, h.y, ZL + 1.05], 0.26, 12));   /* в приливе — проходное Ø5,2 под винт M5 (резьба — в корпусе), на 0,5 мм глубже отверстия корпуса: скрытые грани не совпадают (аудит ряби) */
          return b.subtract(driveBore()); }, tAlu));
        pl.userData.feature = 'turboControllerPlate';
        QXConnections.tc110(G,parts,onMesh,holedPlate,tcGrey,tZinc,tBlack,feedZ);
        if(window.QXPurchased){ const QP = window.QXPurchased, lab = QP.sticker('qx143-tc110Label', 4.2, 4.6, (c, W, H)=>{ QP.plate(c, W, H, '#f2f3f4', '#30363c');
            QP.text(c, 'TC 110', W*0.08, H*0.16, H*0.11, {bold: true}); QP.text(c, 'Electronic Drive Unit', W*0.08, H*0.28, H*0.055);
            [['Mod.-No.', 'PM C01 790'], ['Input', '24 V DC ± 5 %'], ['', '110 W max.'], ['Interface', 'RS-485, Remote'], ['IP', '54'], ['Ser.-No.', '00000000']].forEach((r, i)=>{ QP.text(c, r[0], W*0.08, H*(0.42 + i*0.085), H*0.05); QP.text(c, r[1], W*0.42, H*(0.42 + i*0.085), H*0.05, {bold: true}); }); },
            {feature: 'turboControllerLabel', px: 384});
          lab.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1,0,0), new THREE.Vector3(0,0,1), new THREE.Vector3(0,1,0))); lab.position.set(0, 8.934, -10.3); tAdd(lab); } }
      const onFace = (m)=>{ m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0,0,1), new THREE.Vector3(0,1,0), new THREE.Vector3(-1,0,0))); return m; };   // фигура (u, v) → (z, y), выдавливание → −x
      const trap = (wt, wb, h)=>{ const s = new THREE.Shape(); s.moveTo(-wt/2, h/2); s.lineTo(wt/2, h/2); s.lineTo(wb/2, -h/2); s.lineTo(-wb/2, -h/2); s.closePath(); return s; };
      // X3: D-sub 15, фланец 39 × 12,5 (длинной стороной вдоль оси насоса), корпус-трапеция с изолятором и гнёздами, стойки-винты 4-40
      { const zc = -10.35;
        const shellS = trap(2.46, 2.10, 0.80); shellS.holes.push(new THREE.Path(trap(2.34, 1.98, 0.68).getPoints()));
        const shell = tAdd(onFace(new THREE.Mesh(new THREE.ExtrudeGeometry(shellS, {depth: 0.55, bevelEnabled: false}), tZinc))); shell.position.set(XF - 0.08, YC, zc); shell.userData.feature = 'turboConnectorX3';
        const insS = trap(2.32, 1.96, 0.66); for(let i=0;i<8;i++) insS.holes.push(new THREE.Path().absarc(-0.97 + i*0.277, 0.14, 0.045, 0, Math.PI*2, true)); for(let i=0;i<7;i++) insS.holes.push(new THREE.Path().absarc(-0.83 + i*0.277, -0.14, 0.045, 0, Math.PI*2, true));
        const ins = tAdd(onFace(new THREE.Mesh(new THREE.ExtrudeGeometry(insS, {depth: 0.45, bevelEnabled: false, curveSegments: 12}), tBlack))); ins.position.set(XF - 0.08, YC, zc); ins.userData.feature = 'turboConnectorX3Insulator';
        for(const dz of [-1.666, 1.666]){ const hs = new THREE.CylinderGeometry(0.277, 0.277, 0.48, 6); hs.rotateY(Math.PI/6);
          const st = tAdd(new THREE.Mesh(hs, tZinc)); st.rotation.z = Math.PI/2; st.position.set(XF - 0.08 - 0.24, YC, zc + dz); st.userData.feature = 'turboConnectorX3Standoff'; } }
      // PV.can: розетка M12 — квадратный фланец, резьбовой корпус с гайкой, изолятор с контактами
      { const yc = YC, zc = -6.95;
        const body = tAdd(annulusPlate(0.52, 0.60, 0.55, tZinc, 40)); body.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), new THREE.Vector3(-1,0,0)); body.position.set(XF - 0.06, yc, zc); body.userData.feature = 'turboPvCanBody';
        const hs = new THREE.Shape(); for(let k=0;k<6;k++){ const a = k*Math.PI/3; k ? hs.lineTo(0.866*Math.cos(a), 0.866*Math.sin(a)) : hs.moveTo(0.866, 0); } hs.closePath(); hs.holes.push(new THREE.Path().absarc(0, 0, 0.602, 0, Math.PI*2, true));
        const nut = tAdd(new THREE.Mesh(new THREE.ExtrudeGeometry(hs, {depth: 0.18, bevelEnabled: false, curveSegments: 32}), tZinc)); nut.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), new THREE.Vector3(-1,0,0)); nut.position.set(XF - 0.06, yc, zc); nut.userData.feature = 'turboPvCanNut'; }
      // светодиоды: работа (зелёный), предупреждение (жёлтый), авария (красный) — оправа на грани и линза
      [[-13.45, 0x46d36a, 0.9], [-13.95, 0xffb020, 0.15], [-14.45, 0xe5483d, 0.15]].forEach(([z, col, glow])=>{
        const bz = tAdd(annulusPlate(0.13, 0.19, 0.04, tZinc, 24)); bz.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), new THREE.Vector3(-1,0,0)); bz.position.set(XF, YC, z); bz.userData.feature = 'turboLedBezel';
        const led = tAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.128, 0.07, 20), new THREE.MeshStandardMaterial({color:col, emissive:col, emissiveIntensity:glow})));
        led.rotation.z = Math.PI/2; led.position.set(XF - 0.035, YC, z); led.userData.feature = 'turboLed'; });
      /* ---- ТАБЛИЧКА НАСОСА на нижней части корпуса: обозначение и паспортные данные простым шрифтом (без товарных знаков); parts.labelAngle —
         угол середины таблички в осях насоса (по умолчанию 0: сторона +x) ---- */
      if(window.QXPurchased){ const QP = window.QXPurchased, lab = QP.wrap('qx143-hipaceLabel', RB + 0.004, 2.5, 0.50, (c, W, H)=>{ QP.plate(c, W, H, '#f2f3f4', '#30363c');
          /* 1.44: обозначение и фланец — двумя строками (до 1.44 «DN 63 CF-F» стоял на той же строке поверх «HiPace 80») */
          QP.text(c, 'HiPace 80', W*0.07, H*0.15, H*0.11, {bold: true, maxW: W*0.86}); QP.text(c, 'DN 63 CF-F', W*0.07, H*0.25, H*0.065, {maxW: W*0.86});
          [['Mod.', 'PM P03 941'], ['S(N₂)', '67 l/s'], ['n', '90 000 min⁻¹'], ['Oil', 'F3'], ['Ser.-No.', '00000000']].forEach((r, i)=>{ QP.text(c, r[0], W*0.07, H*(0.39 + i*0.12), H*0.065, {maxW: W*0.30}); QP.text(c, r[1], W*0.40, H*(0.39 + i*0.12), H*0.065, {bold: true, maxW: W*0.53}); }); },
          {feature: 'turboTypeLabel', px: 384});
        const lg = new THREE.Group(); lg.rotation.set(Math.PI/2, 0, 0); const lr = new THREE.Group(); lr.rotation.z = (parts.labelAngle || 0) + Math.PI/2; lr.position.z = -12.6; lr.add(lg); lg.add(lab); own(lab, 'body'); G.add(lr); }
      const dims = {source: 'Pfeiffer Vacuum, лист данных HiPace 80 с TC 110 (раздел Dimensions), руководство PT 0208 BEN', part: 'PM P03 941', flange: 'DN 63 CF-F, Ø113,5 × 17,5, 8 × Ø8,4 на Ø92,1',
        heightMm: 155.2, bodyDiaMm: 97, foreAxisMm: 125.7, foreFaceMm: 65, ventAxisMm: 97.2, ventAngleDeg: 30, sealGasAxisMm: 123.2, footThread: '6 × M5 × 10 на Ø86',
        tc110Mm: [55, 100, 37.5], tc110FaceMm: 89.3};
      window.QXHiPaceGeometry = dims;
      return {rotor: tmpRotor, foreZ: tForeZ, ventZ: tVentZ, foreR: 6.5, bottomZ: ZL, footHoles, dims};
    }

    /* 1.43: ОПОРА HiPace 80 — КРОНШТЕЙН НА РЕЗЬБОВЫХ ОТВЕРСТИЯХ ОСНОВАНИЯ. По руководству насос крепят за фланец ВВ и за отверстия M5 в торце корпуса;
       до 1.43 корпус охватывал хомут (на настоящем корпусе в этом месте рёбра охлаждения и блок TC 110). Кронштейн — пластина 6 мм на трёх нижних
       отверстиях M5 (винты ISO 4762 M5 × 16 с шайбами), стойка Ø6,4 приварена к нижней кромке, плита на полу.
       G — группа насоса; hp — результат buildHiPace80; o = {down: [x, y] — направление «вниз» в осях насоса, drop — от оси до пола, part, prefix, onMesh, mat, dark} */
    function hipaceBracket(G, hp, o){
      const al = Math.atan2(o.down[0], -o.down[1]), F = new THREE.Group(); F.rotation.z = al; F.userData.part = o.part; G.add(F);
      const reg = (m, feat)=>{ m.userData.part = o.part; m.userData.feature = o.prefix + feat; if(o.onMesh) o.onMesh(m); return m; };
      const cs = Math.cos(al), sn = Math.sin(al), H = hp.footHoles.map(h=>({x: h.x*cs + h.y*sn, y: -h.x*sn + h.y*cs})).sort((a, b)=>a.y - b.y).slice(0, 3);
      const x0 = Math.min(...H.map(h=>h.x)) - 0.9, x1 = Math.max(...H.map(h=>h.x)) + 0.9, yT = Math.max(...H.map(h=>h.y)) + 0.9, yB = -5.9, z1 = hp.bottomZ - 0.002, z0 = z1 - 0.6, CQ = window.QXCSG;
      const key = 'qx143-hipaceBracket-' + H.map(h=>h.x.toFixed(3) + '_' + h.y.toFixed(3)).join('-');
      F.add(reg(CQ.mesh(key, ()=>{ let b = CQ.prism([[x0, yB], [x1, yB], [x1, yT], [x0, yT]], z0, z1); for(const h of H) b = b.subtract(CQ.cylinder([h.x, h.y, z0 - 0.01], [h.x, h.y, z1 + 0.01], 0.275, 16)); return b; }, o.mat), 'Bracket'));
      /* винты: местная +y группы S — от торца насоса (−z насоса) */
      const S = new THREE.Group(); S.rotation.x = -Math.PI/2; F.add(S);
      for(const h of H){ const at = [h.x, -z0 + 0.102, h.y];
        const w = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.10, 24), o.mat), 'BracketWasher'); w.position.set(h.x, -z0 + 0.051, h.y); w.userData.standard = 'ISO7089-5'; S.add(w);
        const hd = reg(CQ.mesh('qx143-m5capHead', ()=>CQ.cylinder([0, 0, 0], [0, 0.5, 0], 0.425, 24).subtract(CQ.cylinder([0, 0.22, 0], [0, 0.51, 0], 0.231, 6)), o.mat), 'BracketScrewHead'); hd.position.set(at[0], at[1], at[2]); hd.userData.standard = 'ISO4762-M5x16'; S.add(hd);
        const sh = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1.65, 16), o.mat), 'BracketScrewShank'); sh.position.set(at[0], at[1] - 0.825, at[2]); S.add(sh); }
      const xm = (x0 + x1)/2, zm = (z0 + z1)/2, pTop = yB + 0.02, pBot = -o.drop + 0.2;
      const post = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, pTop - pBot, 24), o.mat), 'Post'); post.position.set(xm, (pTop + pBot)/2, zm); post.userData.embedded = 'стойка приварена к кромке кронштейна (валик шва)'; F.add(post);
      const weld = reg(new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 8, 32), o.mat), 'Weld'); weld.rotation.x = Math.PI/2; weld.position.set(xm, yB - 0.03, zm); F.add(weld);
      const base = reg(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.20, 2.6), o.dark || o.mat), 'Base'); base.position.set(xm, -o.drop + 0.10, zm); F.add(base);
      return {holes: H, group: F};
    }

    // Стенку строим поперечными поясами. В каждом поясе остаются дуги
    // между действительными краями соседних отверстий. Это сохраняет
    // порядок вершин возле круглой кромки и на шве 0 / 2π.
    function perforatedShell(radius, length, zCenter, ports, segTheta, segZ){
      const pos=[],nrm=[],uvs=[],tau=2*Math.PI,step=tau/segTheta;
      const angle=t=>((t%tau)+tau)%tau;
      const cuts=ports.map(p=>({...p,theta:angle(p.theta)})).sort((a,b)=>a.theta-b.theta);
      const lo=zCenter-length/2,hi=zCenter+length/2;
      const unique=a=>a.sort((x,y)=>x-y).filter((x,i)=>!i||x-a[i-1]>1e-7);
      const theta=unique([...Array.from({length:segTheta},(_,i)=>i*step),...cuts.map(p=>p.theta)]);
      // Шаг контура задаёт стрела хорды до 0,02 мм. Точки на полюсах
      // и в середине отверстия входят в сетку точно.
      const poles=[lo,hi],extra=[];
      for(const p of cuts){
        const count=2*Math.max(6,Math.ceil(Math.PI/(4*Math.acos(1-Math.min(1,.002/p.r)))));
        poles.push(p.z-p.r,p.z,p.z+p.r);
        for(let i=1;i<count;i++)extra.push(p.z-p.r*Math.cos(Math.PI*i/count));
      }
      const axis=unique(poles);
      // В полосах портов осевые сечения уже задают точки контура.
      const slices=Array.from({length:segZ-1},(_,i)=>lo+(i+1)*length/segZ)
        .filter(z=>!cuts.some(p=>Math.abs(z-p.z)<=p.r));
      const fine=unique([...slices,...extra]).filter(z=>z>lo&&z<hi&&axis.every(t=>Math.abs(t-z)>.0001));
      const levels=unique([...axis,...fine.filter((z,i)=>!i||z-fine[i-1]>.0001)]);
      const half=(p,z)=>{
        const d=Math.abs(z-p.z);
        if(p.r-d<1e-8)return 0;
        const a=Math.sqrt((p.r-d)*(p.r+d))/radius;
        return p.saddle?Math.asin(a):a;
      };
      const arc=(a,b)=>{
        const row=[a];
        for(const t of theta)if(t>a+1e-5&&t<b-1e-5)row.push(t);
        for(const t of theta)if(t+tau>a+1e-5&&t+tau<b-1e-5)row.push(t+tau);
        row.push(b);return row;
      };
      function vertex(t,z){
        t=angle(t);
        const x=Math.cos(t),y=Math.sin(t);
        pos.push(radius*x,radius*y,z);nrm.push(x,y,0);uvs.push(t/tau,(z-lo)/length);
      }
      function band(a,b,z0,z1){
        let i=0,j=0;
        // В каждом треугольнике одно ребро лежит строго вдоль окружности.
        while(i+1<a.length||j+1<b.length){
          vertex(a[i],z0);
          if(j+1===b.length||(i+1<a.length&&a[i+1]-b[j]<=b[j+1]-a[i])){
            vertex(a[++i],z0);vertex(b[j],z1);
          }else{
            vertex(b[j+1],z1);vertex(b[j++],z1);
          }
        }
      }
      for(let k=1;k<levels.length;k++){
        const z0=levels[k-1],z1=levels[k];
        const holes=cuts.filter(p=>Math.abs((z0+z1)/2-p.z)<p.r);
        if(!holes.length){
          const row=arc(0,tau);band(row,row,z0,z1);
        }
        for(let i=0;i<holes.length;i++){
          const p=holes[i],q=holes[(i+1)%holes.length],end=q.theta+(i===holes.length-1?tau:0);
          const run=z=>arc(p.theta+half(p,z),end-half(q,z));
          band(run(z0),run(z1),z0,z1);
        }
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute('normal',new THREE.Float32BufferAttribute(nrm,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
      (g.userData||(g.userData={})).drilledPorts=ports.filter(p=>p.saddle).map(({theta,z,r})=>({theta,z,r}));
      return g;
    }

    // Замкнутая стенка. Соединяем наружный и внутренний контуры по
    // торцам цилиндра и вдоль кромок всех портов.
    function thickShell(reference,radius,wall){
      const a=reference.attributes.position,edges=new Map(),seen=new Set(),factor=(radius-wall)/radius;
      // Индексируем совпадающие узлы по прежнему допуску. Нормаль, угол
      // развёртки и пересечение с внутренней стенкой считаются один раз на
      // узел, а не повторно на каждой из примыкающих к нему граней.
      const nodes=new Map();
      let count=0;
      /* 1.34: сверлёные порты (perforatedShell saddle:true). Для каждого порта и каждого z угол узла
         внутренней поверхности сдвигается так, что кромка отверстия на внутреннем радиусе лежит на том же
         цилиндре отверстия, что и наружная: dO → dI = asin(√(r²−Δz²)/Ri). Дальше сдвиг линейно сходит
         на нет к углу dB (40 % остатка до ±90°); при |Δz| ≥ r сдвига нет. Сдвиги портов складываются.
         1.41: узел на кромке своего отверстия (|d| ≤ dO) сдвигается только своим портом — затухающий сдвиг
         соседнего порта на той же высоте (клапан форвакуумной ветви B над патрубком ТМН, z −37,8) больше не
         вдвигает внутреннюю кромку в канал патрубка. */
      const drilled=(reference.userData&&reference.userData.drilledPorts)||[],Ri=radius-wall;
      const inner=v=>{if(!drilled.length)return new THREE.Vector3(v.x*factor,v.y*factor,v.z);
        const th=Math.atan2(v.y,v.x);let shift=0,own=null;
        for(const p of drilled){let d=th-p.theta;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;const ad=Math.abs(d),dz=v.z-p.z;
          if(ad>=Math.PI/2||Math.abs(dz)>=p.r)continue;const lat=Math.sqrt(p.r*p.r-dz*dz),dO=Math.asin(Math.min(.999999,lat/radius)),dI=Math.asin(Math.min(.999999,lat/Ri)),dB=dI+.4*(Math.PI/2-dI);
          if(ad>=dB)continue;const m=ad<=dO?Math.asin(Math.min(1,radius*Math.sin(ad)/Ri)):dI+(ad-dO)*(dB-dI)/(dB-dO);if(ad<=dO+1e-5){own=Math.sign(d)*(m-ad);break;}shift+=Math.sign(d)*(m-ad);}
        const t2=th+(own!==null?own:shift);return new THREE.Vector3(Ri*Math.cos(t2),Ri*Math.sin(t2),v.z);};
      function node(i){
        const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
        const xx=Math.round(x*1e6),yy=Math.round(y*1e6),zz=Math.round(z*1e6);
        const xy=Math.max(Math.abs(xx),Math.abs(yy))<33554432?xx*67108864+yy:xx+','+yy;
        let row=nodes.get(xy);
        if(!row){row=new Map();nodes.set(xy,row);}
        const old=row.get(zz);
        if(old&&Object.is(old.v.x,x)&&Object.is(old.v.y,y)&&Object.is(old.v.z,z))return old;
        const v=new THREE.Vector3(x,y,z),w=inner(v);
        const o={id:old?old.id:count++,v,w,out:new THREE.Vector3(x,y,0).normalize(),
          back:new THREE.Vector3(-w.x,-w.y,0).normalize(),u:Math.atan2(y,x)/(Math.PI*2),
          b:Math.atan2(w.y,w.x)/(Math.PI*2)};
        row.set(zz,o);
        return o;
      }
      // Входные координаты и порядок выдачи треугольников сохраняются.
      let pos=new Float32Array(7*a.count),nrm=new Float32Array(7*a.count),uv=new Float32Array(5*a.count);
      let p=0,q=0;
      function emit(v,n,u){
        if(p+3>pos.length){
          const grow=src=>{const a=new Float32Array(src.length*2+12);a.set(src);return a;};
          pos=grow(pos);nrm=grow(nrm);uv=grow(uv);
        }
        pos[p]=v.x;nrm[p++]=n.x;pos[p]=v.y;nrm[p++]=n.y;pos[p]=v.z;nrm[p++]=n.z;
        uv[q++]=u;uv[q++]=v.z*.1;
      }
      function edge(a,b){
        const pair=Math.min(a.id,b.id)*4294967296+Math.max(a.id,b.id);
        const e=edges.get(pair);
        if(e)e.count++;
        else edges.set(pair,{a,b,count:1});
      }
      const u=new THREE.Vector3(),v=new THREE.Vector3();
      for(let i=0;i<a.count;i+=3){
        const A=node(i),B=node(i+1),C=node(i+2);
        const l=Math.min(A.id,B.id,C.id),h=Math.max(A.id,B.id,C.id),m=A.id+B.id+C.id-l-h;
        const sig=h<131072?(l*131072+m)*131072+h:l+','+m+','+h;
        if(seen.has(sig)||u.subVectors(B.v,A.v).cross(v.subVectors(C.v,A.v)).length()<1e-10)continue;
        seen.add(sig);
        emit(A.v,A.out,A.u);emit(B.v,B.out,B.u);emit(C.v,C.out,C.u);
        emit(A.w,A.back,A.b);emit(C.w,C.back,C.b);emit(B.w,B.back,B.b);
        edge(A,B);edge(B,C);edge(C,A);
      }
      for(const {a:A,b:B,count} of edges.values())if(count===1){
        const nn=u.subVectors(A.w,A.v).cross(v.subVectors(B.v,A.v)).normalize();
        emit(A.v,nn,A.u);emit(A.w,nn,A.b);emit(B.v,nn,B.u);
        emit(B.v,nn,B.u);emit(A.w,nn,A.b);emit(B.w,nn,B.b);
      }
      pos=pos.subarray(0,p);nrm=nrm.subarray(0,p);uv=uv.subarray(0,q);
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nrm,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.userData={wallMm:wall*10,feature:'closedPerforatedWall'};reference.dispose();return g;
    }

    /* ---- НОВОЕ: расточка отверстия — по кромке апертуры видна толщина стенки ---- */
    function boreSleeve(center, dirVec, holeR, thk, mat){
      const g = new THREE.CylinderGeometry(holeR, holeR, thk, 28, 1, true);
      const m = new THREE.Mesh(g, mat || boreMatShared);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), dirVec.clone().normalize());
      m.position.copy(center);
      return m;
    }

    /* ---- НОВОЕ: кольцевая деталь (плита/фланец/воротник) с НАСТОЯЩИМ сквозным отверстием ----
       Раньше такие детали строились сплошным цилиндром, а «отверстие» либо отсутствовало
       вовсе, либо имитировалось тёмным накладным диском. ExtrudeGeometry по контуру с
       holes[] даёт реальную апертуру с боковой стенкой. Ось детали — локальная +Z,
       выдавливание идёт от плоскости привязки на глубину thk вдоль этой оси, поэтому
       вызывающий код задаёт кватернион «+Z -> нужное направление» и точку привязки. */
    // М4 по окружности Ø77,6. Обе ответные детали берут одну схему.
    // Для учебной модели заложено отверстие Ø4,5 со свободной посадкой.
    const bellowsMount={ringR:3.88,count:8,bore:.225};
    const cf16Mount={ringR:1.35,count:6,bore:.225,shaftR:.20,length:1.6,depth:.96};
    function annulusPlate(rIn, rOut, thk, mat, seg,pattern){
      const sh = new THREE.Shape();
      sh.absarc(0, 0, rOut, 0, Math.PI*2, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, rIn, 0, Math.PI*2, true);
      sh.holes.push(hole);
      if(pattern)for(let j=0;j<pattern.count;j++){
        const a=2*Math.PI*j/pattern.count+(pattern.phase||0);
        const x=pattern.ringR*Math.cos(a),y=pattern.ringR*Math.sin(a);
        const p=new THREE.Path();
        for(let k=0;k<40;k++){
          const angle=-2*Math.PI*k/40,u=x+pattern.bore*Math.cos(angle),v=y+pattern.bore*Math.sin(angle);
          if(k)p.lineTo(u,v);else p.moveTo(u,v);
        }
        p.closePath();sh.holes.push(p);
      }
      const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,
        {depth:thk,bevelEnabled:false,curveSegments:seg||28}),mat);
      if(pattern)mesh.userData.boltPattern={...pattern};
      return mesh;
    }

    /* ---- НОВОЕ: плита с ПРОИЗВОЛЬНЫМ числом настоящих отверстий ----
       annulusPlate — частный случай с одним центральным отверстием. Здесь контур плиты
       получает несколько путей-отверстий, поэтому одна деталь (например задняя крышка
       камеры источника) может нести и центральную апертуру капилляра, и смещённую
       апертуру ввода репеллера — обе со своими цилиндрическими стенками. Раньше такие
       крышки собирались из двух плоских кольцевых поверхностей и обода, то есть могли
       иметь только ОДНО отверстие, и второй проходящий сквозь них стержень просто
       протыкал металл. */
    function holedPlate(rOut, holes, thk, mat, seg){
      const sh = new THREE.Shape();
      sh.absarc(0, 0, rOut, 0, Math.PI*2, false);
      (holes || []).forEach(h=>{
        const p = new THREE.Path();
        p.absarc(h.x || 0, h.y || 0, h.r, 0, Math.PI*2, true);
        sh.holes.push(p);
      });
      return new THREE.Mesh(new THREE.ExtrudeGeometry(sh,
        {depth: thk, bevelEnabled:false, curveSegments: seg || 40}), mat);
    }

    /* ---- НОВОЕ (общий узел для ОБЕИХ камер): врезка электрического ввода в обечайку ----
       Единый генератор гарантирует, что камера детектора и камера источника собраны по
       одним и тем же правилам (это и есть «согласованность с остальной моделью»):
       приварной КОЛЬЦЕВОЙ воротник с настоящим отверстием (а не глухой пятак), сварной
       валик по стыку с обечайкой, мини-фланец CF с болтовым кольцом, керамический
       изолятор с юбками (удлиняют путь поверхностного разряда) и колпачок кабеля.
       Торец воротника утоплен на 0.02·R глубже седловой стрелки, поэтому щели по кромке
       между плоским торцом и цилиндрической обечайкой не остаётся.
       Возвращает точки/оси врезки, чтобы внутренние детали пристыковывались к РЕАЛЬНОМУ
       торцу изолятора, а не к произвольной точке в объёме. */
    function wallFeedthrough(theta, pz, holeR, opts){
      const o = opts || {};
      const insLen = o.insLen !== undefined ? o.insLen : chamberR*0.26;
      const ribs = o.ribs !== undefined ? o.ribs : [0.25, 0.53];
      const bolts = o.bolts !== undefined ? o.bolts : 6;
      const ceramicMat = new THREE.MeshStandardMaterial({color:0xe8e2d4, roughness:0.55, metalness:0.05});
      const collarMat = metalMat(0x51606e, {roughness:0.5});
      const cableMat = metalMat(0x14181d, {roughness:0.75, metalness:0.2});
      const dir = new THREE.Vector3(Math.cos(theta), Math.sin(theta), 0);
      const at = rad => new THREE.Vector3(dir.x*rad, dir.y*rad, pz);
      const qz = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1), dir);
      const qy = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), dir);
      const insR = holeR*1.045;                      // изолятор ПЕРЕКРЫВАЕТ кромку отверстия
      // кольцевая деталь с реальным сквозным отверстием (воротник, фланец)
      const annulus = (rIn, rOut, thk, rad0, mat)=>{
        const m = annulusPlate(rIn, rOut, thk, mat);
        m.quaternion.copy(qz);                       // выдавливание — строго по радиусу наружу
        m.position.copy(at(rad0));
        return m;
      };
      const radialCyl = (rA, rB, rad, mat, seg)=>{
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, Math.abs(rB - rA), seg || 20), mat);
        m.quaternion.copy(qy);
        m.position.copy(at((rA + rB)/2));
        return m;
      };
      const collarThk = chamberR*0.05, collarR = insR*2.0;
      const collarBase = chamberR*0.98;
      { const collar = annulus(insR*1.02, collarR, collarThk, collarBase, collarMat); collar.userData.feature = 'feedCollar';
        collar.userData.embedded = {why:'воротник токоввода приварен к обечайке: основание в толще стенки', with:['Chamber/','housing/']}; assemblyGroup.add(collar); }
      const bead = new THREE.Mesh(new THREE.TorusGeometry(collarR, chamberR*0.013, 8, 30),
        metalMat(0x6d7a87, {roughness:0.62})); bead.userData.feature = 'feedCollarWeldBead';
      bead.quaternion.copy(qz);
      bead.position.copy(at(chamberR));
      assemblyGroup.add(bead);
      /* ИСПРАВЛЕНО: мини-фланец садился ровно на торец воротника (flBase = collarBase +
         collarThk), причём торец воротника меньше фланца по диаметру и целиком лежал в его
         плоскости — совпадающие поверхности давали мерцающий шов «приклеенной» детали.
         Фланец теперь надвинут на воротник на 0.15 его толщины. */
      const flThk = chamberR*0.035, flR = collarR*1.32, flBase = collarBase + collarThk*0.85;
      { const fl = annulus(insR*1.035, flR, flThk, flBase, flangeMat);   // 1.32: отверстие фланца шире воротника — стенки отверстий не совпадают
        fl.userData.embedded = {why:'мини-фланец надвинут на воротник на 0,15 толщины (сварной стык)', with:['feedCollar']}; assemblyGroup.add(fl); }
      assemblyGroup.add(boltRing(at(flBase + flThk/2), dir, (insR + flR)/2, bolts,
        chamberR*0.016, flThk*1.7, boltMat));
      const insEnd = flBase + flThk + insLen;
      // Штырь проходит по оси собственного отверстия в керамике. Снаружи
      // сменная ответная часть соединяется с ним под диэлектрическим колпачком.
      const isSource=pz<0,modeC=window.QXInlets?.mode==='C';
      const circuit=isSource?'source':'detector';
      const feed=QXConnections.kit(assemblyGroup,currentPart,circuit);
      const rBase=chamberR-wallThk,rPlug=insEnd+chamberR*.037,pinR=chamberR*.018;
      const name=currentPart==='filamentFeed'?'Накал '+(dir.x<0?'1':'2'):currentPart==='anodeFeed'?'Анод':
        currentPart==='lensFeed'?'Линза':dir.y>.1?'ВЭУ':'Динод';
      const parked=isSource&&modeC&&currentPart!=='lensFeed';
      const ring=(feat,mat,pts)=>{
        const g=new THREE.LatheGeometry(pts.concat([pts[0]]).map(([r,y])=>new THREE.Vector2(r,y-rBase)),40);
        const body=feed.mesh(feat,g,mat,at(rBase));body.quaternion.copy(qy);return body;
      };
      const ins=ring('feedInsulator',ceramicMat,[[pinR+.002,rBase],[holeR*.974,rBase],
        [holeR*.974,chamberR],[insR,chamberR],[insR,insEnd],[pinR+.002,insEnd]]);
      const stud=feed.pin('feedThroughStud',at(rBase),at(rPlug),pinR,feed.gold,0,24);
      if(parked)feed.pin('feedBlankCap',at(rBase-.063),at(rBase),holeR*.76,ceramicMat);
      /* ИСПРАВЛЕНО: юбки задавались как TorusGeometry(insR*1.5, insR*0.4) — внутренний
         радиус тора 1.5 − 0.4 = 1.1·insR, то есть БОЛЬШЕ радиуса самого изолятора: кольцо
         висело вокруг керамики с зазором 0.1·insR и ни к чему не примыкало. Теперь
         1.34 − 0.44 = 0.90·insR, тор сидит на керамике с перекрытием 0.10·insR. */
      ribs.forEach(t=>{
        const rib = new THREE.Mesh(new THREE.TorusGeometry(insR*1.34, insR*0.44, 10, 26), ceramicMat);
        rib.quaternion.copy(qz);
        rib.position.copy(at(flBase + flThk + insLen*t));
        assemblyGroup.add(rib);
      });
      const tip=insEnd+chamberR*.34,crimp=tip-chamberR*.092;
      const cableR=chamberR*.042;
      ring('feedCableBoot',cableMat,[[insR+.004,insEnd-chamberR*.08],[insR*1.28,insEnd-chamberR*.08],
        [insR*1.28,insEnd+chamberR*.025],[cableR*1.18,insEnd+chamberR*.113],
        [cableR+.004,insEnd+chamberR*.113],[cableR+.004,insEnd],[insR+.004,insEnd]]);
      // Граница модели — торец гнезда внешнего жгута. Внутренний провод
      // соединяет торец проходного штыря с глухой частью гнезда.
      ring('feedSocket',feed.gold,[[0,crimp],[pinR*1.36,crimp],[pinR*1.36,tip-.01],
        [pinR*.82,tip-.01],[pinR*.82,crimp+.062],[0,crimp+.062]]);
      feed.pin('feedSocketSleeve',at(crimp),at(tip),cableR,cableMat,pinR*1.40,32);
      const caption=(parked?'Резерв · ':'')+name;
      feed.wire('feedTailCore',caption+' · штырь',caption+' · гнездо',
        Array.from({length:7},(_,n)=>at(rPlug+(crimp-rPlug)*n/6)),cableR,cableMat,0,
        {core:pinR*.83,smooth:true,strip:0});
      return {dir, at, qz, qy, insR, insEnd, radialCyl, innerR: chamberR - wallThk};
    }

    /* ---- НОВОЕ: кольцевой переходник тракта (обечайка Ø1 -> патрубок Ø2) ----
       Раньше на стыках камер с сильфоном висел одинокий тор радиуса chamberR*0.75
       вокруг трубы радиуса bellowsR — кольцо «плавало» в воздухе, а сам стык оставался
       открытым. Теперь стык закрыт кольцевой плитой с центральной апертурой, как
       редуцирующий фланец в реальном тракте. */
    // 1.32: dz — вынос плиты из плоскости торца обечайки (0,03 мм наружу): торец стенки
    // thickShell и плита лежали в одной плоскости и мерцали (z-fighting)
    function reducerPlate(z, rInner, rOuter, mat, dz){
      const ring = new THREE.Mesh(new THREE.RingGeometry(rInner, rOuter, 72), mat);
      ring.position.z = z + (dz || 0);
      ring.material.side = THREE.DoubleSide;
      return ring;
    }

    function addFlange(z, radius, withBolts=true){
      const prevPartF_ = currentPart; currentPart = "flange";
      const flangeGeo = new THREE.TorusGeometry(radius, radius*0.05, 14, 72);
      const flange = new THREE.Mesh(flangeGeo, flangeMat);
      flange.position.z = z;
      assemblyGroup.add(flange);
      if(withBolts){
        // болтовое кольцо (реальный вакуумный фланец крепится по окружности) — по одному
        // InstancedMesh на каждую сторону вместо 12 отдельных мешей: меньше draw call'ов,
        // особенно важно теперь, когда сцена рендерит дополнительный проход теневой карты.
        // Крепёж не торчит «единым массивом» сквозь фланец: с каждой стороны по маленькой
        // шестигранной гайке, посаженной на плоскость фланца внутри его габарита.
        // ИСПРАВЛЕНО: гайки строятся общим генератором boltRing — ось строго по оси
        // фланца (+Z), развёрнуты одинаково, гранью наружу.
        const axis = new THREE.Vector3(0,0,1);
        const boltR = radius*0.045, boltLen = radius*0.04, ringR = radius*0.98;
        assemblyGroup.add(boltRing(new THREE.Vector3(0,0,z - radius*0.07), axis, ringR, 12, boltR, boltLen, boltMat));
        assemblyGroup.add(boltRing(new THREE.Vector3(0,0,z + radius*0.07), axis, ringR, 12, boltR, boltLen, boltMat));
      }
      currentPart = prevPartF_;
    }

    /* 1.36: ТОРЦЕВОЙ СТЫК КАМЕРЫ ИСТОЧНИКА / ДЕТЕКТОРА — хомутовое соединение (V-band). До 1.36 здесь стоял тор
       Ø71 мм с двумя рядами гаек: «фланец» изображало кольцо вокруг трубы, а болты сидели прямо на обечайке.
       Теперь: приварной фланец обечайки и фланец крышки Ø78 × 2,5 мм, между ними уплотнительное кольцо FKM на
       центрирующем кольце; лента хомута с U-профилем охватывает обода обоих фланцев, её губки ложатся на тыльные
       стороны, ленту стягивает один болт в замке наверху. Болтовой фланец здесь не помещается: снизу до поперечины
       рамы около 3 мм, у торца источника в 1,2 мм от фланца — мини-фланцы токовводов накала. Крышка камеры —
       центральная часть фланца крышки (её наружная плоскость утоплена во фланец на 1,8 мм).
       zj — плоскость стыка; s = +1, если камера лежит в +z от стыка (источник), −1 — если в −z (детектор). */
    function chamberEndJoint(zj, s){
      const prevPart = currentPart; currentPart = "endFlange";
      const Rf = 3.90, tF = 0.25, gap = 0.06, hd = gap/2 + tF;
      const fMat = metalMat(0xa3adb7, {roughness:0.38, metalness:0.82});
      const ring = (rIn, rOut, thk, dz0, feat, mat)=>{          /* кольцо от dz0 до dz0 + thk по нормали s */
        const m = annulusPlate(rIn, rOut, thk, mat || fMat, 96);
        m.position.z = s > 0 ? zj + dz0 : zj - dz0 - thk; m.userData.feature = feat; assemblyGroup.add(m); return m; };
      ring(chamberR - 0.005, Rf, tF, gap/2, 'endJointWeldFlange');                 /* приварной фланец обечайки */
      ring(chamberR*0.98 - 0.02, Rf, tF, -hd, 'endJointLidFlange');                 /* фланец крышки */
      ring(chamberR + 0.02, chamberR + 0.26, gap + 0.015, -(gap + 0.015)/2, 'endJointORing',
        new THREE.MeshStandardMaterial({color:0x1b1f24, roughness:0.75, metalness:0.05}));
      /* лента хомута: замкнутый U-профиль (r, z), губки заходят на тыльные стороны фланцев на 0,05 мм */
      const prof = [[3.78, -hd-0.055], [4.02, -hd-0.055], [4.02, hd+0.055], [3.78, hd+0.055], [3.78, hd-0.005],
                    [3.92, hd-0.005], [3.92, -hd+0.005], [3.78, -hd+0.005], [3.78, -hd-0.055]].map(p=> new THREE.Vector2(p[0], zj + p[1]));
      const band = new THREE.Mesh(new THREE.LatheGeometry(prof, 144), fMat);
      band.rotation.x = Math.PI/2;                             /* профиль задан в мировых z: поворот переводит y → z */
      band.userData.feature = 'endJointVBand'; assemblyGroup.add(band);
      /* замок наверху: две проушины на ленте и стяжной болт M2 с головкой и гайкой (ось болта — по x) */
      const lugMat = metalMat(0x8f99a4, {roughness:0.4});
      for(const sx of [-1, 1]){
        const lug = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.45), lugMat);
        lug.position.set(sx*0.20, 4.24, zj); lug.userData.feature = 'endJointLatchLug'; assemblyGroup.add(lug);
      }
      /* 1.41: ось болта замка — 43,6 мм от оси камеры (было 42,6): торцевая головка под ключ 3 (Ø5,4 мм) надевается на гайку
         и головку болта и не задевает ленту хомута (r 40,2 мм); проушины выше на 1 мм */
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.80, 16), boltMat);
      bolt.rotation.z = Math.PI/2; bolt.position.set(0, 4.36, zj); bolt.userData.feature = 'endJointLatchBolt'; bolt.userData.jointGap = 'замок хомута: болт стягивает губки через зазор'; assemblyGroup.add(bolt);
      assemblyGroup.add(hexNut(new THREE.Vector3(-0.33, 4.36, zj), new THREE.Vector3(1,0,0), 0.30, 0.12, boltMat));
      assemblyGroup.add(hexNut(new THREE.Vector3(0.33, 4.36, zj), new THREE.Vector3(1,0,0), 0.30, 0.12, nutMat));
      currentPart = prevPart;
    }

    // стек рёбер охлаждения вдоль вертикальной оси (турбонасос и т.п.) — вместо гладкого цилиндра
    function ringFins(centerY, radius, count, spanLen, color){
      const finMat = metalMat(color, {roughness:0.4});
      for(let i=0;i<count;i++){
        const y = centerY - spanLen/2 + (count===1?0:(i/(count-1))*spanLen);
        const finGeo = new THREE.TorusGeometry(radius, radius*0.045, 6, 22);
        const fin = new THREE.Mesh(finGeo, finMat);
        fin.rotation.x = Math.PI/2;
        fin.position.set(0, y, 0);
        assemblyGroup.add(fin);
      }
    }

    // гофрированный (сильфонный) шланг вдоль произвольной кривой — вместо гладкой трубки:
    // несущая труба + частые кольца-гофры, повторяющие реальный вакуумный шланг.
    // Несущая труба обязана ЗАХОДИТЬ ПОД кольца: её радиус берётся от внутренней
    // поверхности гофры (tubeR − ringR), а не «на глаз». Раньше труба имела радиус
    // 0.55·tubeR, тогда как кольца лежат на tubeR − ringR, и между ними оставался
    // зазор (при hoseR = 0.25 это 0.05 юнита) — сильфон читался как цепочка отдельных
    // висящих в воздухе торов. Шаг колец задаёт вызывающий код: он должен быть порядка
    // 2·ringR, иначе кольца стоят редким частоколом.
    function bellowsAlongCurve(curve, tubeR, ringR, segCount, color){
      const mat = metalMat(color, {roughness:0.75, metalness:0.3});
      const coreGeo = new THREE.TubeGeometry(curve, Math.max(segCount*3, 48), tubeR - ringR*0.7, 12, false);
      assemblyGroup.add(new THREE.Mesh(coreGeo, mat));
      /* 1.36: кольца гофры — один InstancedMesh */
      const ringGeo = new THREE.TorusGeometry(tubeR, ringR, 8, 24);
      const rings = new THREE.InstancedMesh(ringGeo, mat, segCount + 1), m4 = new THREE.Matrix4(), one = new THREE.Vector3(1,1,1);
      for(let i=0;i<=segCount;i++){
        const t = i/segCount;
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1), curve.getTangentAt(t).clone().normalize());
        m4.compose(curve.getPointAt(t), quat, one); rings.setMatrixAt(i, m4);
      }
      rings.instanceMatrix.needsUpdate = true; rings.castShadow = true; rings.userData.feature = 'hoseCorrugation';
      assemblyGroup.add(rings);
    }

    // профиль керамического изолятора-стойки (реальная ребристая форма для увеличения
    // пути электрического пробоя между высоковольтным стержнем и заземлённой плитой)
    // reach: точная осевая длина от конца стержня до ВНУТРЕННЕЙ грани опорной платы.
    // Профиль строится до фактической посадочной плоскости и ЗАХОДИТ в тело платы
    // на 0,15·reach (посадка в расточку, как у реальных изоляторов QMF) — стык
    // изолятор→плата ГЛУХОЙ, зазора с обеих сторон нет.
    function insulatorStandoff(rp, sign, rodRStandoff, rodLen, reach){
      const prevPartI_ = currentPart; currentPart = "insulator";
      const L = reach;                          // осевая длина от торца стержня до ВНУТРЕННЕЙ грани платы
      const sink = L*0.15;                      // заглубление конца ЗА ВНУТРЕННЮЮ грань платы
      /* ИСПРАВЛЕНО (замечание «изоляторы не доходят до камер/плат, зазор с обеих
         сторон»): последняя точка профиля стояла на L − sink, то есть ДО плоскости
         платы на 0,15·L — между вершиной изолятора и расточкой платы оставался
         зазор 5,6 мм, изолятор «висел». Теперь профиль доходит до L + sink: конец
         ЗАХОДИТ в тело платы на 0,15·L (посадка в расточку, как у реальных
         изоляторов QMF), зазора нет ни с одной стороны. */
      /* Профиль опущен ниже нуля: тело изолятора начинается ВНУТРИ стержня.
         Заглубление скрыто целиком: максимальный радиус стойки меньше радиуса
         стержня. Пояс рёбер равномерно заполняет длину до платы. */
      const pts = [
        [rodRStandoff*1.05, -rodRStandoff*1.4], [rodRStandoff*1.05, rodRStandoff*0.22],
        [rodRStandoff*1.85, rodRStandoff*0.4],  [rodRStandoff*1.15, rodRStandoff*0.58],
        [rodRStandoff*1.85, rodRStandoff*0.86], [rodRStandoff*1.15, rodRStandoff*1.04],
        [rodRStandoff*1.85, rodRStandoff*1.32], [rodRStandoff*1.15, rodRStandoff*1.5],
        [rodRStandoff*2.05, L*0.78],            [rodRStandoff*2.05, L + sink]
      ].map(p=> new THREE.Vector2(p[0], p[1]));
      const geo = new THREE.LatheGeometry(pts, 18);
      const mat = new THREE.MeshStandardMaterial({color:0xede6d6, roughness:0.75, metalness:0.02});
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.feature = 'rodInsulatorStandoff';
      mesh.userData.embedded = {why:'керамическая стойка: хвостовик в глухом гнезде торца стержня, конец в расточке опорной платы (посадка)', with:['rod/','mountPlate/']};
      mesh.rotation.x = sign>0 ? Math.PI/2 : -Math.PI/2;
      mesh.position.set(rp.p[0], rp.p[1], sign*rodLen/2);
      assemblyGroup.add(mesh);
      currentPart = prevPartI_;
      return L;
    }
    // Реальная геометрия квадруполя: ось стержня отстоит от оси прибора на r0 + r_стержня,
    // так что поверхность стержня КАСАЕТСЯ вписанной апертуры радиуса r0, а не проходит через
    // неё (именно расстояние r0 от оси до ближайшей точки стержня входит в уравнения Матье
    // и в пересчёт напряжений U/V).
    const rodDist = r0 + rodR;
    /* ГЕОМЕТРИЯ ОПОРНЫХ ПЛАТ вынесена ВЫШЕ стержней: изолятор обязан знать точную
       посадочную плоскость. Плата накрывает стержни на r0+rodR от оси; отверстие —
       под апертуру пучка; сдвинута внутрь камеры на свою толщину (совпадающие
       грани с торцевой плитой корпуса → z-fighting). */
    /* 1.38: плата прижата к переходному фланцу сильфона (0,06 — зазор bGap от торца корпуса до фланца, 0,68·толщины —
       половина толщины с фаской 0,18) и привинчена к нему; диаметр — почти по внутреннему диаметру корпуса */
    const plateOuterR = cfg.visBellows ? hR - wallThk - 0.35 : Math.max(hR*0.55, r0 + rodR*2.2);
    const plateThk = hR*0.06;
    const plateZpos = cfg.visBellows ? quadHalfLen + 0.06 - plateThk*0.68 - 0.002 : quadHalfLen - plateThk*0.9;
    const plateScrewR = 2.20, plateScrewN = 8, plateScrewA0 = Math.PI/8;   /* винты M3 между изоляторами (стержни — на 0°, 90°…) */
    // точная длина изолятора: от торца стержня до ВНУТРЕННЕЙ грани платы
    const insReach = (plateZpos - plateThk/2) - rodLen/2;
    const rodPositions = [
      {p:[rodDist,0], color:cfg.colorA},
      {p:[-rodDist,0], color:cfg.colorA},
      {p:[0,rodDist], color:cfg.colorB},
      {p:[0,-rodDist], color:cfg.colorB}
    ];
    currentPart = "rod";
    rodPositions.forEach(rp=>{
      const geo = new THREE.CylinderGeometry(rodR, rodR, rodLen, 48); // высокая тесселяция: стержни рассматривают крупным планом
      // Нерж. сталь 12Х18Н10Т + тончайшее напыление золота (≥ 0,3 мкм): высокая металличность,
      // низкая шероховатость, тёплый тон Au — блики от студийной env-карты как у гальванического золота
      const mesh = new THREE.Mesh(geo, rodMat);   // 1.35: золото — у всех стержней, фаза видна по цвету жилы
      mesh.userData.phase = rp.p[0]!==0 ? 'X' : 'Y';
      mesh.rotation.x = Math.PI/2;
      mesh.position.set(rp.p[0], rp.p[1], 0);
      assemblyGroup.add(mesh);
      rodMeshes.push(mesh);

      if(cfg.visMounts){
        // керамические стойки тоньше физически корректного толстого стержня, иначе при
        // r_стержня ≈ 1.15·r0 изоляторы соседних стержней пересекались бы между собой у оси
        [-1,1].forEach(sign=> insulatorStandoff(rp, sign, Math.min(rodR, r0*0.45), rodLen, insReach));
      }
    });

    /* ==== 1.39: УЗЛЫ СБОРКИ — ФАЙЛЫ src/model3d/units/*.js ====
       Раньше код узлов стоял здесь подряд (≈ 5000 строк). Теперь каждый узел регистрирует функцию построения в QXUnits
       (src/model3d/units/registry.js); файлы подключаются в index.html сразу после этого.
       Набор K собирается один раз, в этой точке: параметры cfg, группа сборки, карта отражений и все общие размеры,
       материалы и генераторы деталей, объявленные выше. После этой точки ни одно из этих имён не переприсваивается
       (проверено при разнесении), поэтому узел видит ровно те значения, что видел прежний встроенный код. Узел, который
       передаёт данные следующим, возвращает объект — QXUnits.run вливает его в K: турбонасос → начало шланга и стык KF,
       электрический блок → трассы и разъёмы тыльной панели, табло терморегулятора и вводы PG7, камера источника →
       срез капилляра, узел ввода A → контекст модулей B/C. Новое общее имя добавляется в набор здесь. Порядок вызовов —
       прежний порядок построения: от него зависят метки currentPart, индексы детей группы (qxAStartIndex, bpStart) и
       стартовые точки трасс. */
    const K = {cfg, assemblyGroup, studioEnvMap,
      cf16Mount, pumpScrews, annulusPlate, bellowsAlongCurve, bellowsLen, bellowsR, bellowsMount, boltMat, boltRing, boltStack, boreMatShared, boreSleeve,
      buildHiPace80, hipaceBracket, cabBaseY, cabFloorY, cableR, chamberEndJoint, chamberLen, chamberR, connLen, connR, detPorts,
      dynClampZ, dynEdgeY, dynEdgeZ, dynFaceN, dynHalfL, dynTermPos, dynTermRoot, dynTilt, dynZ, electricalX,
      electricalZ, feedR, flangeMat, ftBaseR, ftDir, ftZ, gaugeBaseZ, gDir, genD, genH, genPos, genW, hexNut, hexNutB,
      holedPlate, housingPorts, hR, lensR, lensThickness, metalMat, nutMat, perforatedShell, plateOuterR,
      plateScrewA0, plateScrewN, plateScrewR, plateThk, plateZpos, pumpPortLen, pumpPortR, quadHalfLen, r0,
      reducerPlate, rodDist, rodLen, rodPositions, rodR, semBodyLen, semBodyR, semBodyY, semBodyZ, semChanR, semHvPos,
      semTermPos, shieldGap, srcAnR, srcAnZ0, srcAnZ1, srcCapHoleR, srcCapiR, srcCapiWall, srcCapThk, srcCapZ,
      srcFilR, srcFilTheta, srcFilTube, srcFilZ, srcLensFeedZ, srcLensLeadR, srcOv, srcPorts, srcRepApR, srcRepR,
      srcRepThk, srcRepZ, srcSkimApexZ, srcSkimApR, srcSkimBaseR, srcSkimBaseZ, srcSkimWall, srcStemHoleR, srcStemR,
      srcStemY, thermalH, thickShell, wallFeedthrough, wallThk, zBellowsBackEnd, zBellowsFrontCenter,
      zBellowsFrontStart, zDetCenter, zQuadEnd, zQuadStart, zSourceCenter,
      /* выходы узлов, пока узел их не вернул: табло и вводы PG7 (электрический блок → узел ввода A), контекст модулей B/C (узел ввода A) */
      qxCtrlDispMat: null, qxThermalGlands: null, qxModuleContext: null};
    yield 8;
    if(cfg.visMounts) QXUnits.run('mounts', K);                 // опорные платы держателя стержней
    if(cfg.visAcceptance) QXUnits.run('acceptance', K);         // область видимости иона
    if(cfg.visHousing){
      yield 10;
      QXUnits.run('housing', K);                                // корпус камеры фильтра, патрубок откачки

      /* --- периферийное оборудование: турбомолекулярный насос, форвакуумная линия,
             ВЧ/DC-генератор фильтра с кабелями на реальные разъёмы и вакуумметр —
             без этого узла реальная установка физически не может работать --- */
      if(cfg.visPeriph){
        yield 13;
        QXUnits.run('turbo', K);                                // HiPace 80, стык KF 16 форлинии
        yield 15;
        QXUnits.run('backing-pump', K);                         // форвакуумный насос MVP 015-2, шланг DN 16
        yield 17;
        yield* QXUnits.steps('cabinet', K);                              // единый электрический блок
        yield 20;
        QXUnits.run('rf-feedthrough', K);                       // ВЧ-ввод, кабели и фидеры к стержням
        yield 21;
        QXUnits.run('gauge', K);                                // вакуумметр PKR 251
      }
    }
    yield 22;
    if(cfg.visBellows) QXUnits.run('bellows', K);               // сильфоны тракта
    if(cfg.visLens) QXUnits.run('lens', K);                     // электростатическая линза
    if(cfg.visSource){
      yield 24;
      QXUnits.run('source-chamber', K);                         // камера ионного источника
      yield 26;
      yield* QXUnits.steps('inlet-a', K);                                // узел ввода проб A и его анимация
      yield 30;
      QXUnits.run('source-feedthroughs', K);                    // вводы камеры источника
    }
    if(cfg.visInternals) QXUnits.run('source-internals', K);    // электроды источника
    yield 32;
    if(cfg.visDetector) QXUnits.run('detector', K);             // камера детектора
    if(cfg.visInternals) QXUnits.run('detector-internals', K);  // динод и ВЭУ
    yield 34;
    if(cfg.visBaseplate) QXUnits.run('baseplate', K);           // опорная рама

    currentPart = null;
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0,0,zSourceCenter-chamberLen/2-hR*0.1), new THREE.Vector3(0,0,zDetCenter+chamberLen/2+hR*0.1)]);
    assemblyGroup.add(new THREE.Line(axisGeo, new THREE.LineBasicMaterial({color:0x232c36})));

    currentPart = "nameplate";
    if(cfg.visHousing) QXUnits.run('nameplate', K);   // заводская табличка — units/nameplate.js
    currentPart = null;

    assemblyGroup.traverse(o=>{
      if(!o.isMesh||!(['housing','sourceChamber'].includes(o.userData.part)||o.userData.detectorEnvelope))return;
      o.userData.vacuumEnvelope=true;o.userData.envelopeBaseVisible=true;
      o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();
    });
    applyDetectorEnvelope();
    yield 36;
    if(K.qxModuleContext&&window.QXBuildInlets){
      window.QXInlets.scene=yield* qxInletSteps(K.qxModuleContext);
      applyDetectorEnvelope();
    }
    yield 55;   /* 1.35: оболочки модуля B/C — тоже «камеры» */
    assemblyGroup.traverse(obj=>{
      if(obj.isMesh)QXConnections.finishPCB(obj);
      if(obj.material?.map?.isCanvasTexture)obj.material.map.anisotropy=profile.anisotropy;
      const material = obj.material;
      if(obj.isMesh && material && material.isMeshStandardMaterial){
        const finish = material.userData && material.userData.finish;
        if(material.metalness > 0.3){
          material.envMap = studioEnvMap;
          material.envMapIntensity=studioEnvMap===studio ? .88 : 1.12;
        }
        if(profile.detail>0&&(finish||material.metalness>.3)&&!material.map&&obj.geometry.attributes.uv){
          const grain = finish === 'cast' ? castGrain : finish === 'molded' ? moldedGrain : metalNoiseTex;
          material.roughnessMap = material.bumpMap = grain;
          if(profile.detail>=1 && material.metalness>.3 && finish!=='molded'){
            material.onBeforeCompile=linearReflections;
            material.customProgramCacheKey=reflectionKey;
          }
          material.bumpScale = finish === 'cast' ? 0.0025 : finish === 'molded' ? 0.001 : 0.00035;
          material.needsUpdate = true;
        }
      }
      // прозрачные детали (линза, стенки камер в разрезе, баллон вакуумметра) не отбрасывают
      // тень — PCF-карта не учитывает альфа-канал и даёт от стекла сплошную чёрную тень
      if(obj.isMesh){
        const transparent = !!(obj.material && obj.material.transparent);
        obj.castShadow=!transparent&&!obj.userData.label;
        obj.receiveShadow = true;
      }
    });

    qxSmoothRound(false);
    scene.add(assemblyGroup);
    if(window.QXSceneDraw && THREE.InterleavedBuffer && typeof renderer.getContext==="function"){
      drawing=QXSceneDraw.create(THREE,scene,renderer,assemblyGroup,profile.level);
      for(const portion of drawing.build())yield 56+portion*11;
      yield 67;
    }
    fitShadowToAssembly(assemblyGroup);
    fitGroundToAssembly(assemblyGroup);
    if(hall)hall.fit(assemblyGroup,window.QXGroundBounds);
    dirty=true;
    qxLabelAnchors = null;   /* 1.41: подписи пересчитают якоря */
    /* ---- РАЗМЕРЫ ДЛЯ РЕЖИМА ОБУЧЕНИЯ (чертёжная простановка) ----
       Заполняется по ходу buildAssembly хелпером dim(): каждый узел заявляет
       свои ключевые размеры в МИЛЛИМЕТРАХ с мировыми точками-опорами.
       При наведении в режиме обучения размеры рисуются выносными линиями
       со стрелками и текстом в мм — как на чертеже (см. блок hoverDim ниже). */
    partDims = collectPartDims();
    wiringInspector?.refresh();
    if(window._qx3d && window._qx3d.refreshExplode) window._qx3d.refreshExplode();
    updateRatioHint();
  }

  /* Собирает фактические габаритные размеры КАЖДОГО узла сборки по мировым
     bounding-боксам его мешей и переводит их в миллиметры (1 юнит = 10 мм).
     Для каждого узла берутся 2–3 характерных размера: габарит по оси тракта
     (Z), наружный диаметр (max X/Y) и для камер — внутренний диаметр, если
     он отличается от наружного более чем на 15 % (тонкостенные — на глаз).
     Текст и опорные точки формируются здесь; отрисовка — в showPartDims(). */
  let partDims = null;
  let selectedDimMesh=null, displayedDimMesh=null;
  function dimensionsForBox(box){
    if(box.isEmpty())return [];
    const c=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
    const axes=[['z','Lz'],['x','Wx'],['y','Hy']];
    return axes.filter(([axis])=>size[axis]>0.03).map(([axis,label])=>{
      const a=c.clone(),b=c.clone();a[axis]=box.min[axis];b[axis]=box.max[axis];
      return {a,b,axis,text:label+' = '+(size[axis]/MM).toFixed(1)+' мм'};
    });
  }
  function collectPartDims(){
    if(!assemblyGroup)return null;
    const boxes={};assemblyGroup.updateWorldMatrix(true,true);
    assemblyGroup.traverse(o=>{if(!o.isMesh||!o.visible||!o.userData.part)return;
      const key=o.userData.part,b=new THREE.Box3().setFromObject(o);
      if(!boxes[key])boxes[key]=b;else boxes[key].union(b);
    });
    return Object.fromEntries(Object.entries(boxes).map(([k,b])=>[k,dimensionsForBox(b)]));
  }


  function toHexStr(n){ return "#"+n.toString(16).padStart(6,"0"); }

  function updateRatioHint(){
    /* 1.36: пояснение — три коротких предложения, как в разделе «Симуляция», простым текстом: строка целиком —
       ключ перевода (i18n-docs.js). Размеры берутся из расчётной конфигурации, разделитель дробной части — запятая. */
    const el = document.getElementById("ratioHint");
    if(!el) return;
    const ru = v => String(v).replace(".", ",");
    const ratio = quadConfig.rodRadius/quadConfig.r0;
    el.textContent = `Апертура r₀ = ${ru(quadConfig.r0.toFixed(2))} мм, радиус стержней r = ${ru(quadConfig.rodRadius.toFixed(4))} мм, длина L = ${quadConfig.rodLength.toFixed(0)} мм. ` +
      `Отношение r/r₀ = ${ru(ratio.toFixed(4))} приближает поле круглых стержней к гиперболическому. ` +
      `Осевой габарит сборки ≈ 592,5 мм; параметры проектные, не паспортные.`;
  }

  yield 7;
  try{yield* assemblySteps(quadConfig);}finally{qxSmoothRound(false);}
  yield 68;
  if(incremental && scene3dBgId!=="basic" && window.QXHangar){
    try{
      hall=yield* qxHangarSteps(THREE,perf.perfMode,profile);
      hall.fit(assemblyGroup,window.QXGroundBounds);
      scene.add(hall.catcher);
    }catch(error){
      console.error("Не удалось создать 3D-ангар",error);
      hall?.dispose();hall=null;scene3dBgId="basic";
      showToast("Ангар недоступен. Включена координатная сетка.","error");
    }
  }
  if(hall?.prepare){
    yield* hall.prepare(renderer,scene3dBgId==="night");
    bindEnvironment(hall.reflection(renderer));
  }
  yield 82;
  // Компилируем до первого жеста, пока готовятся остальные материалы.
  if(incremental && orbital && profile.auto){
    orbital.prepare();
    yield 83;
  }
  if(incremental && window.QXSceneDraw?.prime)yield* QXSceneDraw.prime(THREE,scene,camera,renderer,assemblyGroup);
  yield 96;

  /* ---- траектория иона ---- */
  let trajLine = null, marker = null, traj = null, animT = 0, animDuration = 4.0, animPlaying = true, swarmGroup = null;
  let flightShown=false, meter=null, beamSample=null;
  const markerGeo = new THREE.SphereGeometry(0.16, 16, 16);
  const markerMat = new THREE.MeshStandardMaterial({color:0xff6b6b, emissive:0xff6b6b, emissiveIntensity:0.8});
  marker = new THREE.Mesh(markerGeo, markerMat);
  scene.add(marker);

  function readIonOptsFromUI(){
    // Ползунок энергии двигает ИНДЕКС ступени лестницы (1 эВ … 500 МэВ), а не сами электронвольты:
    // на линейной шкале по эВ рабочая область прибора (единицы-десятки эВ) сжалась бы в один шаг.
    const energyEV = ionEnergyAtIndex(+document.getElementById("ion_energy").value);
    return {
      x0: +document.getElementById("ion_x0").value,
      y0: +document.getElementById("ion_y0").value,
      vx0: +document.getElementById("ion_vx0").value,
      vy0: +document.getElementById("ion_vy0").value,
      theta0: +document.getElementById("ion_theta0").value,
      energyEV,
      xiMax: energyToXiMax(energyEV),
      fringeFieldsOn: document.getElementById("ion_fringe").checked
    };
  }

  function showInOverview(o,visible,inFlight=visible){
    // При изменении a, q или энергии во время осмотра новая траектория
    // должна появиться только после возврата к общей сборке.
    if(wiringInspector?.active()&&inspectionSnapshot){
      inspectionSnapshot.set(o,visible);o.visible=flightShown&&inFlight;
    }else o.visible=visible;
  }
  function dropPath(o){
    if(wiringInspector?.active())inspectionSnapshot?.delete(o);
    scene.remove(o);qxDisposeTree(o);
    o.traverse(node=>node.material?.dispose());
  }
  function writeFlight(){
    if(!traj)return;
    const en=window.I18N?.lang==='en',label=(ru,english)=>en?english:ru;
    const fmt=(value,digits)=>value.toLocaleString(en?'en-US':'ru-RU',{maximumFractionDigits:digits,useGrouping:false});
    const local=s=>en?s:s.replace('.',',');
    document.getElementById('r_a').textContent=local(traj.a.toFixed(3));
    document.getElementById('r_q').textContent=local(traj.q.toFixed(3));
    document.getElementById('r_ncycles').textContent=local(formatCycles(traj.xiMax/Math.PI));
    const last=traj.points[traj.points.length-1];
    const mm=last.xi*quadConfig.rodLength/traj.xiMax;
    const usec=last.xi/(Math.PI*RF_FREQ_HZ)*1e6;
    const path=fmt(mm,2)+label(' мм',' mm');
    const time=usec&&usec<.1?fmt(usec*1000,2)+label(' нс',' ns'):fmt(usec,2)+label(' мкс',' µs');
    const status=document.getElementById('r_status'),row=document.getElementById('ionTrip');
    const result=document.getElementById('swarmResult');
    const beam=swarmGroup?.userData.beam;
    const pass=traj.stable?label('ПРОХОД','THROUGH'):label('ПОТЕРЯ','LOST');
    status.textContent=beam?label('Пучок · ','Beam · ')+beam.arrived+'/'+beam.total:
      traj.hitIndex===0?label('ВНЕ АПЕРТУРЫ НА ВХОДЕ','OUTSIDE AT ENTRY'):pass+' · '+path;
    status.className='viz3d-status '+(beam?(beam.arrived?'stable':'unstable'):(traj.stable?'stable':'unstable'));
    const ref=traj.reference;
    if(ref){
      const unit=label(' В',' V'),m=local(ref.setting.toFixed(1));
      document.getElementById('n2MassValue').textContent=m;
      document.getElementById('flightMass').setAttribute('aria-valuetext','m/z '+m);
      document.getElementById('n2Voltage').textContent='U = '+local(ref.U.toFixed(2))+unit+' · V = '+local(ref.V.toFixed(2))+unit;
      document.getElementById('n2Result').textContent='¹⁴N₂⁺ · m/z '+local(ref.mz.toFixed(4))+' · '+pass.toLowerCase()+' · '+path+label(' за ',' in ')+time;
    }
    if(row)row.textContent=ref?'':beam?label('Пучок · m/z ','Beam · m/z ')+DEMO_ION_MASS_AMU:
      label('Ион · m/z ','Ion · m/z ')+DEMO_ION_MASS_AMU+' · '+path+label(' за ',' in ')+time;
    if(result)result.textContent=beam?label('Прошли фильтр ','Transmitted ')+beam.arrived+
      label(' из ',' of ')+beam.total+label(' ионов',' ions')+' ('+beam.pct+' %).':'';
  }
  listen(window,'i18n:changed',()=>{
    writeFlight();
    if(flightShown)paintFlight(meter.index(),true);
  });
  // Переключение модуля создаёт в том числе новый дисплей. На нём
  // должна остаться настройка последнего опыта, даже если a, q
  // ручной настройки отличаются от параметров опыта с азотом.
  function syncFlightGenerator(){
    if(!traj||!window._qxGenDisplay)return;
    const ref=traj.reference;
    window._qxGenDisplay.mz=ref?.setting??DEMO_ION_MASS_AMU;
    window._qxGenDisplay.update(ref?.a0??traj.a,ref?.q0??traj.q);
  }
  function rebuildTrajectory(){
    dirty=true;
    const reference=document.getElementById('flightSource')?.value==='nitrogen'
      ?nitrogenFlightSettings(+document.getElementById('flightMass').value):null;
    const a=reference?.a??+document.getElementById('a3d').value;
    const q=reference?.q??+document.getElementById('q3d').value;
    const ionOpts=reference||readIonOptsFromUI();
    for(const id of ['manualScan','manualEntry','n2Controls']){
      const field=document.getElementById(id);
      if(field)field.hidden=id==='n2Controls'?!reference:!!reference;
    }

    traj = computeIonTrajectory(a, q, ionOpts);
    traj.xiMax=ionOpts.xiMax;
    traj.a=a;traj.q=q;traj.reference=reference;
    if(trajLine){dropPath(trajLine);trajLine=null;}
    if(swarmGroup){dropPath(swarmGroup);swarmGroup=null;beamSample=null;}

    const rodLen = quadConfig.rodLength*MM;
    const physical_aperture = quadConfig.r0*MM; // апертура поля — сам r0: стержни стоят на r0+r и касаются её поверхностью

    // Плотность сетки следа и шаг физического расчёта независимы.
    // Для самого медленного иона остаётся около 20 вершин на период ВЧ.
    const stride=Math.max(1,Math.ceil(traj.points.length/6000));
    const selected=traj.points.filter((p,i)=>i%stride===0||i===traj.points.length-1);
    const pts = selected.map(p=> new THREE.Vector3(
      p.x * physical_aperture,
      p.y * physical_aperture,
      p.xi/traj.xiMax * rodLen - rodLen/2
    ));

    if(pts.length>1){
      const curve = new THREE.CatmullRomCurve3(pts);
      curve.arcLengthDivisions=Math.max(200,pts.length-1);
      const tubeGeo = new THREE.TubeGeometry(curve, Math.max(pts.length,8), 0.045, 6, false);
      const tubeMat = new THREE.MeshBasicMaterial({color: traj.stable?0x6fdc8c:0xff6b6b, transparent:true, opacity:0.55});
      trajLine = new THREE.Mesh(tubeGeo, tubeMat);
      trajLine.renderOrder=4;
      tubeMat.depthWrite=false;
      if(flightShown)tubeMat.opacity=.93;
      showInOverview(trajLine,quadConfig.visTraj,true);scene.add(trajLine);
    }
    showInOverview(marker,quadConfig.visTraj,true);
    animT=0;animPlaying=quadConfig.visTraj&&traj.points.length>1;setParticle(0);
    syncFlightGenerator();
    // Число периодов рассчитано для массы именно текущего иона.
    const nCyc = traj.xiMax/Math.PI;
    /* Подпись у самого ползунка: с класса .val она снята намеренно (ползунок ходит по индексу
       ступени, вводить индекс руками бессмысленно), поэтому автопривязка из slider-bindings.js
       её больше не подменяет числовым полем — и обновлять её обязан этот код.
       Тот же приём, что у давления: v_pressureDisplay — тоже обычный <span>. */
    if(!reference)document.getElementById("v_ion_energy").textContent = formatIonEnergy(ionOpts.energyEV);
    document.getElementById("r_energy").textContent = formatIonEnergy(ionOpts.energyEV);
    const regimeEl = document.getElementById("r_regime");
    const guideMode = nCyc < N_FILTER_MIN;
    regimeEl.textContent = guideMode ? "ИОНОПРОВОД" : "ФИЛЬТР МАСС";
    regimeEl.className = "viz3d-status " + (guideMode ? "guide" : "stable");
    writeFlight();
    if(flightShown)startFlight();
  }
  rebuildTrajectory();

  ["ion_x0","ion_y0","ion_vx0","ion_vy0","ion_theta0","ion_energy"].forEach(id=>{
    listen(document.getElementById(id), "input", rebuildTrajectory);
  });
  listen(document.getElementById("ion_fringe"), "change", rebuildTrajectory);

  /* ---- симуляция пучка ионов (пропускание квадруполя) ---- */
  listen(document.getElementById("runSwarmBtn"), "click", ()=>{
    const a = +document.getElementById("a3d").value;
    const q = +document.getElementById("q3d").value;
    if(traj.reference)return;
    const baseOpts = readIonOptsFromUI();
    if(!flightShown)wiringInspector?.restore();
    baseOpts.recordStride=Math.max(1,Math.ceil(baseOpts.xiMax/ionFlightStep(baseOpts.xiMax)/6000));
    const swarm = computeIonSwarm(a, q, baseOpts, 60);

    if(swarmGroup)dropPath(swarmGroup);
    if(trajLine)showInOverview(trajLine,false);
    beamSample={trajectories:swarm.trajectories,step:baseOpts.recordStride*ionFlightStep(baseOpts.xiMax)};
    swarmGroup = new THREE.Group();
    const rodLen = quadConfig.rodLength*MM;
    const physical_aperture = quadConfig.r0*MM; // апертура поля — сам r0: стержни стоят на r0+r и касаются её поверхностью
    swarm.trajectories.forEach(t=>{
      // Для пучка рисуем линии по выборке интегратора. Прежние трубки
      // создавали миллионы треугольников и сглаживали точки пересечения.
      if(t.points.length<2)return;
      const coords=new Float32Array(3*t.points.length);
      t.points.forEach((p,i)=>{
        coords[3*i]=p.x*physical_aperture;
        coords[3*i+1]=p.y*physical_aperture;
        coords[3*i+2]=(p.xi/baseOpts.xiMax-.5)*rodLen;
      });
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.BufferAttribute(coords,3));
      const mat=new THREE.LineBasicMaterial({color:t.stable?0x73ffc0:0xff6969,transparent:true,opacity:t.stable?.68:.48,depthWrite:false});
      swarmGroup.add(new THREE.Line(geo,mat));
    });
    scene.add(swarmGroup);
    showInOverview(swarmGroup,quadConfig.visTraj,true);
    showInOverview(marker,false);
    animPlaying = false;
    const pct = Math.round(swarm.transmission*100);
    swarmGroup.userData.beam={arrived:swarm.arrived,total:swarm.total,pct};
    writeFlight();dirty=true;
    if(flightShown)startFlight();
    showToast(`Пучок: пропускание ${pct}% (${swarm.arrived}/${swarm.total})`);
  });

  listen(document.getElementById("q3d"), "input", e=>{
    document.getElementById("v_q3d").textContent = (+e.target.value).toFixed(3);
    rebuildTrajectory();
  });
  listen(document.getElementById("a3d"), "input", e=>{
    document.getElementById("v_a3d").textContent = (+e.target.value).toFixed(3);
    rebuildTrajectory();
  });
  listen(document.getElementById("resetTrajBtn"), "click", rebuildTrajectory);

  /* ---- панель параметров материалов / видимости ----
     ПОЛЗУНКИ РАЗМЕРОВ (p_r0/p_rodR/p_rodL/p_hR) УБРАНЫ из интерфейса:
     геометрия рассчитана (r₀ = 4 мм, r_rod = 1,1468·r₀, L = 300 мм,
     тракт 594 мм ≤ 600 мм) и зафиксирована в assembly-config.js.
     Произвольное изменение размеров ломало бы согласование с расчётом
     масс-фильтра (число периодов ВЧ, напряжения U/V) и габарит прибора. */
  function readConfigFromUI(){
    quadConfig.detectorShellOpacity = quadConfig.housingWallOpacity = (+document.getElementById("p_wallOp").value)/100;
    quadConfig.colorA = parseInt(document.getElementById("p_colorA").value.slice(1),16);
    quadConfig.colorB = parseInt(document.getElementById("p_colorB").value.slice(1),16);
    quadConfig.visHousing = document.getElementById("vis_housing").checked;
    quadConfig.visMounts = document.getElementById("vis_mounts").checked;
    quadConfig.visSource = document.getElementById("vis_source").checked;
    quadConfig.visDetector = document.getElementById("vis_detector").checked;
    quadConfig.visInternals = document.getElementById("vis_internals").checked;
    quadConfig.visTraj = document.getElementById("vis_traj").checked;
    quadConfig.visBaseplate = document.getElementById("vis_baseplate").checked;
    quadConfig.visBellows = document.getElementById("vis_bellows").checked;
    quadConfig.visLens = document.getElementById("vis_lens").checked;
    quadConfig.visPeriph = document.getElementById("vis_periph").checked;
    quadConfig.wireRods = document.getElementById("vis_wire").checked;
    quadConfig.visSeparator=false;
    const accChk = document.getElementById("vis_acceptance");
    if(accChk) quadConfig.visAcceptance = accChk.checked;
  }
  function onGeometryChange(){
    readConfigFromUI();
    document.getElementById("v_p_wallOp").textContent = Math.round(quadConfig.housingWallOpacity*100)+"%";
    buildAssembly(quadConfig);
    rebuildTrajectory();
    updateCutRange(); applyCutaway();   /* 1.37: скрытые узлы меняют габарит — границы высоты разреза пересчитываются */
  }

  // Прозрачность меняет только материалы, не пересоздаёт сцену/учебный разнос.
  const wallControl=document.getElementById('p_wallOp');
  wallControl.value=Math.round(quadConfig.detectorShellOpacity*100);
  function syncEnvelopeReadout(){
    const value=Math.round(quadConfig.detectorShellOpacity*100),el=document.getElementById('v_p_wallOp');
    wallControl.value=value;
    if(el){el.textContent=value+'%';if(el.tagName==='INPUT')el.value=value;}
    document.getElementById('detectorShellVisible').checked=quadConfig.detectorShellVisible;
  }
  function persistEnvelope(){try{localStorage.setItem('quadrex.envelope.v1',JSON.stringify({opacity:quadConfig.detectorShellOpacity,visible:quadConfig.detectorShellVisible}));}catch(e){}}
  syncEnvelopeReadout();
  wallControl.oninput=e=>{
    quadConfig.detectorShellOpacity=quadConfig.housingWallOpacity=Math.max(0,Math.min(1,+e.target.value/100));
    applyDetectorEnvelope();syncEnvelopeReadout();persistEnvelope();
  };
  ["p_colorA","p_colorB"].forEach(id=>
    listen(document.getElementById(id), "input", onGeometryChange));
  ["vis_housing","vis_mounts","vis_source","vis_detector","vis_wire","vis_baseplate","vis_bellows","vis_lens","vis_internals","vis_periph"].forEach(id=>
    listen(document.getElementById(id), "change", onGeometryChange));
  listen(document.getElementById('vis_traj'),'change',e=>{
    if(flightShown)wiringInspector.restore();
    const visible=quadConfig.visTraj=e.target.checked;
    if(trajLine)showInOverview(trajLine,visible&&!swarmGroup);
    showInOverview(marker,visible&&!swarmGroup);
    if(swarmGroup)showInOverview(swarmGroup,visible);
    dirty=true;
  });
  ["vis_acceptance"].forEach(id=>{
    const el = document.getElementById(id);
    if(el) listen(el, "change", onGeometryChange);
  });

  /* ---- переключатель теней: не требует пересборки геометрии — достаточно отключить
     светоотбрасывание у ключевого источника света и заставить материалы пересчитать
     шейдерные ветки теней (needsUpdate). Синхронизирован с дублирующим тумблером во вкладке «Настройки». ---- */
  function setShadowsEnabled(on){
    dirty=true;
    dl.castShadow = on;
    renderer.shadowMap.enabled = on;
    renderer.shadowMap.needsUpdate=on;
    scene.traverse(o=>{ if(o.material) o.material.needsUpdate = true; });
    const a = document.getElementById("vis_shadows"), b = document.getElementById("settingsShadowToggle");
    if(a) a.checked = on;
    if(b) b.checked = on;
    if(window.SettingsStore){ window.SettingsStore.set("shadows", on); }
  }
  listen(document.getElementById("vis_shadows"), "change", e=> setShadowsEnabled(e.target.checked));
  setShadowsEnabled(document.getElementById("vis_shadows").checked);

  /* ---- продольный разрез (секущая плоскость) и разнесённая сборка ---- */
  const cutPlane = (typeof THREE.Plane === "function") ? new THREE.Plane(new THREE.Vector3(0, -1, 0), 0) : null;
  /* 1.37: ДИАПАЗОН ВЫСОТЫ — ПО ГАБАРИТАМ ВИДИМОЙ СБОРКИ. До 1.37 ползунок −100…+100 переводился в ±42 мм от оси
     тракта, и плоскость не доставала ни до рамы и насосов внизу, ни до генератора, баллона и шкафа вверху. Теперь
     значение ползунка — высота плоскости в миллиметрах (0 — ось ионного тракта), а его границы — нижняя и верхняя
     точки видимых узлов с запасом 5 мм: в крайних положениях плоскость отрезает всё или ничего. Пересчёт — при
     включении разреза, пересборке сцены и смене модуля (обход ~2000 мешей по готовым boundingBox, без вершин). */
  function updateCutRange(){
    const sl = document.getElementById("p_cut");
    if(!sl || !assemblyGroup) return;
    const box = new THREE.Box3(), b = new THREE.Box3();
    assemblyGroup.updateMatrixWorld(true);
    assemblyGroup.traverse(o=>{
      if(!o.isMesh || !o.geometry || o.userData.visualOnly) return;
      for(let n=o;n;n=n.parent) if(!n.visible) return;
      const g = o.geometry; if(!g.boundingBox) g.computeBoundingBox();
      if(!g.boundingBox || !isFinite(g.boundingBox.min.y)) return;
      b.copy(g.boundingBox).applyMatrix4(o.matrixWorld); box.union(b);
    });
    if(box.isEmpty()) return;
    const lo = Math.floor(box.min.y/MM) - 5, hi = Math.ceil(box.max.y/MM) + 5;
    sl.min = String(lo); sl.max = String(hi); sl.step = "1";
    const v = Math.max(lo, Math.min(hi, Math.round(+sl.value || 0)));
    sl.value = String(v);
    if(typeof mirrorLimits === "function") mirrorLimits(sl);
    const out = document.getElementById("v_p_cut");
    if(out){ if(out.tagName === "INPUT") out.value = String(v); else out.textContent = String(v); }
  }
  function applyCutaway(){
    dirty=true;
    if(!cutPlane) return;
    const on = document.getElementById("p_cutOn");
    const sl = document.getElementById("p_cut");
    if(!on || !sl) return;
    cutPlane.constant = (+sl.value) * MM;          /* 1.37: значение — мм над осью тракта */
    renderer.clippingPlanes = on.checked ? [cutPlane] : [];
  }

  /* названия деталей для выносок: русские — заголовки PART_INFO, английские — словарь ниже */
  const PART_LABELS_EN = {
    frame: "Support frame", housing: "Filter chamber housing", rod: "Quadrupole rods",
    insulator: "Insulators", mountPlate: "Mounting plates", flange: "Flanges", endFlange: "Chamber end joints",
    bellows: "Bellows adapter", sourceChamber: "Source chamber", sourceInternals: "Source optics",
    capillary: "Inlet capillary", lens: "Focusing lens", detectorChamber: "Detector chamber",
    repeller: "Repeller", filament: "Filament cathode", filamentFeed: "Filament feedthroughs",
    anode: "Anode grid", anodeFeed: "Anode feedthrough", lensFeed: "Lens feedthrough", sourceWire: "Lens lead",
    skimmer: "Skimmer", hvFeed: "HV feedthroughs",
    dynode: "Conversion dynode", semFunnel: "Electron funnel", semChannel: "Multiplier channel",
    sem: "Multiplier body", detectorConnector: "Detector connector", pumpPort: "Pumping port",
    turbo: "Turbomolecular pump", backing: "Backing pump", generator: "RF generator",
    gauge: "Vacuum gauge", nameplate: "Nameplate", transferLine: "GC-MS transfer line",
    gasBottle: "He line and inlet valve", gasBottleShell: "Pressure vessel",
    gasBottleGas: "Carrier gas He", gasBottleDome: "Dome and neck",
    gasRegulator: "Pressure regulator", gasRegGauge: "Regulator gauges", gasCylValve: "Cylinder valve",
    gasWoodPallet: "Cylinder restraint stand", inletBlock: "Inlet unit",
    inletPort: "Sample inlet port", evaporationFurnace: "Ramp furnace",
    leakValve: "Leak valve", inletController: "Ramp controller",
    inletMount: "Inlet bracket", mainsCable: "Mains connection"
  };
  let explodeState = null;
  function ensureExplodeState(){
    if(explodeState && explodeState.group === assemblyGroup) return;
    explodeState = explodeModelOf(assemblyGroup);
  }
  function explodeOffset(key, t){ return explodeShift(explodeState, key, t, groundFloorY); }
  /* 1.43: РАЗНОС АКТИВЕН — детали подписаны выносками (блок «ВЫНОСКИ ДЕТАЛЕЙ РАЗНЕСЁННОЙ СБОРКИ» ниже). Порог тот же,
     с которого разнос скрывает провода и шланги (HIDE_ON_EXPLODE). Плашек-спрайтов групп разноса больше нет:
     выноски подписывают каждую видимую деталь, плашки их только дублировали. */
  function explodeActive(){ return !!explodeState && (explodeState.t || 0) > 0.02; }
  function applyExplode(override){
    dirty=true;
    const sl = document.getElementById("p_explode");
    if(!sl || !assemblyGroup) return;
    const t = override===0 ? 0 : +sl.value / 100;
    ensureExplodeState(); explodeState.t = t;
    explodeState.items.forEach(it=>{
      if(HIDE_ON_EXPLODE[it.part]){
        if(t > 0.02){
          if(it.hiddenByExplode === undefined) it.hiddenByExplode = !it.o.visible;
          it.o.visible = false;
        } else if(it.hiddenByExplode !== undefined){
          it.o.visible = !it.hiddenByExplode;
          delete it.hiddenByExplode;
        }
        return;
      }
      if(!it.key) return;
      const off = explodeOffset(it.key, t);
      it.o.position.set(it.base.x + off.x, it.base.y + off.y, it.base.z + off.z);
    });
    qxLabelAnchors = null;   /* выноски разнесённой сборки: якоря пересчитываются по новым положениям деталей */
  }
  const cutChk = document.getElementById("p_cutOn");
  if(cutChk) listen(cutChk, "change", ()=>{ updateCutRange(); applyCutaway(); });
  const cutSl = document.getElementById("p_cut");
  if(cutSl) listen(cutSl, "input", ()=>{
    const v = document.getElementById("v_p_cut");
    if(v) v.textContent = cutSl.value;
    applyCutaway();
  });
  const explSl = document.getElementById("p_explode");
  if(explSl) listen(explSl, "input", ()=>{
    const v = document.getElementById("v_p_explode");
    if(v) v.textContent = explSl.value + "%";
    applyExplode();
  });
  /* 1.42: СОСТОЯНИЕ РАЗНОСА И РАЗРЕЗА ИЗ СЕАНСА. Восстановление сеанса (autosave.js) выставляет поля и шлёт input/change,
     но до первого открытия вкладки 3D обработчиков ещё нет — поля показывали сохранённые значения, а сборка
     оставалась собранной и целой (до 1.42 здесь к тому же принудительно снимался флажок разреза). Теперь при
     создании сцены применяется то, что стоит в полях: разнос, затем границы высоты разреза по габариту (разнос его
     меняет) и сам разрез. Флажок и ползунки помечены autocomplete="off" — браузер не восстанавливает их сам,
     включить разрез может только пользователь или восстановленный сеанс. */
  renderer.clippingPlanes = [];
  if(explSl){ const v = document.getElementById("v_p_explode"); if(v) v.textContent = explSl.value + "%"; }
  if(explSl && +explSl.value > 0) applyExplode();
  updateCutRange();
  applyCutaway();
  window._qx3d = {
    contextState: ()=>({lost: ctxState.lost, count: ctxState.count}),   /* 1.43: потеря графического контекста */
    memoryState: ()=>({geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: (renderer.info.programs || []).length}),   /* 1.43: буферы видеокарты — для проверки утечек при пересборке */
  /* 1.42: состояние разреза и разноса сцены (не полей) — для приёмки восстановления сеанса */
  cutState(){ return {on: renderer.clippingPlanes.length > 0, mm: cutPlane ? +(cutPlane.constant / MM).toFixed(3) : null}; },
  explodeT(){ return explodeState ? explodeState.t || 0 : 0; },
  explodeActive(){ return explodeActive(); },   /* 1.43: разнос активен — детали подписаны выносками */
  refreshExplode: function(){
    explodeState = null;
    applyExplode(); updateCutRange(); applyCutaway();
  },
  /* Диагностический доступ к сборке (автотесты/скриншоты): AABB-габариты узлов
     по part-тегам и точный список мешей узла — для проверки взаимных пересечений. */
  partBoxes(){
    const out = {};
    assemblyGroup.updateWorldMatrix(true, true);
    assemblyGroup.traverse(o=>{
      if(!o.isMesh || !o.visible) return;
      const tag = o.userData && o.userData.part;
      if(!tag) return;
      const b = new THREE.Box3().setFromObject(o);
      if(!out[tag]) out[tag] = {min:[Infinity,Infinity,Infinity], max:[-Infinity,-Infinity,-Infinity]};
      const t = out[tag];
      ["x","y","z"].forEach((ax,i)=>{
        t.min[i] = Math.min(t.min[i], b.min[ax]);
        t.max[i] = Math.max(t.max[i], b.max[ax]);
      });
    });
    return out;
  },
  dumpParts(tag){
    const out = [];
    assemblyGroup.updateWorldMatrix(true, true);
    assemblyGroup.traverse(o=>{
      if(!o.isMesh || !o.visible) return;
      const t = (o.userData && o.userData.part) || "";
      if(tag && t !== tag) return;
      const b = new THREE.Box3().setFromObject(o);
      out.push({part: t, geo: (o.geometry && o.geometry.type) || "",
        min: [b.min.x, b.min.y, b.min.z].map(v=>+v.toFixed(2)),
        max: [b.max.x, b.max.y, b.max.z].map(v=>+v.toFixed(2))});
    });
    return out;
  } };
  // Полный граф для тестов: включены скрытые дочерние объекты, численные вершины и материалы.
  window._qx3d.getAssembly=()=>assemblyGroup;
  window._qx3d.qualityState=()=>graphics?{...graphics.status(),contactShadows:!!contact?.active(),orbitLayer:!!orbital?.active()}:null;
  window._qx3d.drawState=()=>drawing ? {...drawing.stats} : null;
  let inspectionSnapshot=null,inspectionMaterials=new Map();
  // Временное сечение использует уже рассчитанные точки. Оно не меняет
  // настройки видимости, полную длительность, фазу или начальные условия.
  function setParticle(i){
    const p=traj.points[i];
    const radius=quadConfig.r0*MM;
    marker.position.set(p.x*radius,p.y*radius,(p.xi/traj.xiMax-.5)*quadConfig.rodLength*MM);
    marker.material.color.set(traj.stable?0x6fdc8c:0xff6b6b);
    marker.material.emissive.copy(marker.material.color);
  }
  function paintFlight(i,force){
    if(!swarmGroup)setParticle(i);
    if(flightShown)meter.render(i,animPlaying,force);
    dirty=true;
  }
  function startFlight(){
    meter.load(traj,beamSample);
    animT=0;
    animPlaying=!!meter.steps()&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    paintFlight(0,true);
  }
  function seekFlight(i){
    if(!flightShown)return;
    animPlaying=false;
    animT=meter.steps()?i/meter.steps():0;
    paintFlight(i);
  }
  function playFlight(){
    if(!flightShown||!meter.steps())return;
    animPlaying=!animPlaying;
    if(animPlaying&&meter.index()===meter.steps()){
      animT=0;paintFlight(0);
    }else paintFlight(meter.index());
  }
  // Пример с сайта открывается независимо от ручных начальных условий.
  function selectFlightSource(setting,point){
    const nitrogen=setting!==null;
    if(nitrogen)document.getElementById('flightMass').value=setting;
    document.getElementById('flightSource').value=nitrogen?'nitrogen':'manual';
    rebuildTrajectory();
    if(nitrogen){
      if(!flightShown)window._qx3d.wiringView('flight');
      if(flightShown)seekFlight(Number.isInteger(point)?Math.max(0,Math.min(point,meter.steps())):meter.steps());
    }
  }
  window._qx3d.selectFlightSource=selectFlightSource;
  const sourceSelect=document.getElementById('flightSource'),flightMass=document.getElementById('flightMass');
  if(sourceSelect&&flightMass){
    listen(sourceSelect,'change',()=>selectFlightSource(sourceSelect.value==='nitrogen'?+flightMass.value:null));
    listen(flightMass,'input',()=>{
      if(sourceSelect.value!=='nitrogen')return;
      rebuildTrajectory();
      if(flightShown)seekFlight(meter.steps());
    });
  }
  window._qx3d.flightFocus=active=>{
    flightShown=active;
    if(active){
      if(!meter)meter=QXConnections.flightView({scene,listen,dispose:qxDisposeTree,scrub:seekFlight,play:playFlight});
      for(const rod of rodMeshes){
        inspectionMaterials.set(rod,rod.material);
        rod.material=rod.material.clone();
        rod.material.transparent=true;
        rod.material.depthWrite=false;
      }
      if(trajLine){trajLine.visible=!swarmGroup;trajLine.material.opacity=.93;}
      marker.visible=!swarmGroup;
      if(swarmGroup)swarmGroup.visible=true;
      const group=document.querySelector('#page-3d .inspection-controls');
      const side=group?.closest('.viz3d-sidebar');
      if(side&&side.scrollHeight>side.clientHeight){
        const gap=group.getBoundingClientRect().top-side.getBoundingClientRect().top;
        if(gap>18||gap<0)side.scrollTop+=gap-14;
      }
      meter.open();
      startFlight();
    }else{
      meter.close();
      if(trajLine)trajLine.material.opacity=.55;
      if(swarmGroup||!quadConfig.visTraj)animPlaying=false;
    }
    dirty=true;
  };
  function fadeNearRods(){
    // Оболочки сняты. При вращении скрываем блеск только со стороны
    // камеры. Новые материалы освобождаются вместе с режимом осмотра.
    const eye=camera.position;
    const inv=1/Math.max(.001,Math.hypot(eye.x,eye.y));
    for(const rod of rodMeshes){
      const x=rod.position.x,y=rod.position.y;
      const front=(x*eye.x+y*eye.y)*inv/Math.hypot(x,y);
      rod.material.opacity=.278+.702*THREE.MathUtils.clamp(.5-front*1.8,0,1);
    }
  }

  window._qx3d.inspectionView=function(parts,cut,ghost){
    inspectionMaterials.forEach((mat,o)=>{(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());o.material=mat;});inspectionMaterials.clear();
    if(inspectionSnapshot){inspectionSnapshot.forEach((v,o)=>o.visible=v);inspectionSnapshot=null;}
    renderer.clippingPlanes=[];
    if(parts){inspectionSnapshot=new Map();const keep=new Set(parts);assemblyGroup.traverse(o=>{inspectionSnapshot.set(o,o.visible);});assemblyGroup.traverse(o=>{if(o.isMesh||o.isLine||o.isSprite)o.visible=!!inspectionSnapshot.get(o)&&keep.has(partTagOf(o));});for(const o of[trajLine,marker,swarmGroup])if(o){inspectionSnapshot.set(o,o.visible);o.visible=false;}}
    // Облегчённая оболочка показывает взаимное положение разнесённых узлов.
    // Временные материалы снимаются одновременно с изоляцией узла.
    if(parts&&ghost)assemblyGroup.traverse(o=>{
      if(!o.isMesh||!o.visible||!ghost.test(o.userData.feature||''))return;
      const translucent=source=>{
        const m=source.clone();
        m.transparent=true;m.opacity=.135;m.depthWrite=false;
        m.color?.setHex(0x8eafc3);m.side=THREE.FrontSide;
        return m;
      };
      inspectionMaterials.set(o,o.material);
      o.material=Array.isArray(o.material)?o.material.map(translucent):translucent(o.material);
    });
    if(cut&&cut.byPart){
      renderer.localClippingEnabled=true;assemblyGroup.updateMatrixWorld(true);const boxes=new Map();assemblyGroup.traverse(o=>{if(!o.isMesh||!o.visible)return;const tag=partTagOf(o),box=new THREE.Box3().setFromObject(o);if(!boxes.has(tag))boxes.set(tag,box);else boxes.get(tag).union(box);});
      assemblyGroup.traverse(o=>{if(!o.isMesh||!o.visible)return;const box=boxes.get(partTagOf(o)),center=box.getCenter(new THREE.Vector3()),plane=['gasBottleShell','gasBottleDome','gasBottleGas','gasCylValve'].includes(partTagOf(o))?new THREE.Plane(new THREE.Vector3(1,0,0),-(window._qxHeliumAudit?.cylinder.x||43)):partTagOf(o)==='cHighVoltage'?new THREE.Plane(new THREE.Vector3(0,-1,0),-5.8):['bGate','bHighVacGate'].includes(partTagOf(o))?new THREE.Plane(new THREE.Vector3(-1,0,0),box.getCenter(new THREE.Vector3()).x):partTagOf(o)==='generator'?new THREE.Plane(new THREE.Vector3(0,-1,0),(window.QXElectricalCabinet?.rfBay.min[1]||0)+2.3):partTagOf(o)==='turbo'?new THREE.Plane(new THREE.Vector3(-1,0,0),0):new THREE.Plane(new THREE.Vector3(0,-1,0),center.y);inspectionMaterials.set(o,o.material);const clone=mat=>{const m=mat.clone();m.clippingPlanes=[plane];m.clipShadows=true;m.needsUpdate=true;return m;};o.material=Array.isArray(o.material)?o.material.map(clone):clone(o.material);});
    }else if(cut)renderer.clippingPlanes=[new THREE.Plane(new THREE.Vector3(...cut.normal),cut.constant)];
  };

  window._qx3d.auditGeometry=()=>{
    const bad=[],counts={meshes:0,triangles:0};assemblyGroup.updateMatrixWorld(true);
    assemblyGroup.traverse(o=>{if(!o.isMesh||!o.geometry)return;counts.meshes++;const a=o.geometry.getAttribute('position');if(!a)return;counts.triangles+=(o.geometry.index?o.geometry.index.count:a.count)/3;for(let i=0;i<a.array.length;i++)if(!Number.isFinite(a.array[i])){bad.push({part:partTagOf(o),reason:'nonfinite vertex'});break;}const v=o.getWorldPosition(new THREE.Vector3());if(![v.x,v.y,v.z].every(Number.isFinite))bad.push({part:partTagOf(o),reason:'nonfinite transform'});});
    return {counts,bad};
  };
  /* API анимации ввода пробы (лениво: объект _qxInletAnim создаётся в buildAssembly) */
  window._qx3d.inspectPart=function(key){
    let best=null,volume=-1;
    assemblyGroup.traverse(o=>{if(!o.isMesh||!o.visible||partTagOf(o)!==key)return;
      const v=new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()),score=v.x*v.y*v.z;
      if(score>volume){volume=score;best=o;}
    });
    selectedDimMesh=best;setPartHighlight(key);
    if(hoveredPiece)renderPieceTip(wiringInspector.sectionInfo(best));
    else tipBody.textContent=PART_INFO[key]?PART_INFO[key].title+' — '+(best?.userData.componentId?best.userData.componentId+'; ':'')+(best?.userData.componentText||PART_INFO[key].desc):'';
    partTooltip.style.display='block';partTooltip.style.left='16px';partTooltip.style.top='60px';
    return {found:!!best,dimensions:dimLabels.map(l=>l.el.textContent)};
  };
  window._qx3d.dimensionState=()=>dimLabels.map(l=>({text:l.el.textContent,visible:l.el.style.display!=='none',rect:(()=>{const r=l.el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})()}));
  function applyDetectorEnvelope(){
    dirty=true;
    const opacity=quadConfig.detectorShellOpacity;quadConfig.housingWallOpacity=opacity;assemblyGroup.traverse(o=>{if(!o.userData.vacuumEnvelope)return;o.visible=o.userData.envelopeBaseVisible&&quadConfig.detectorShellVisible;for(const m of(Array.isArray(o.material)?o.material:[o.material])){m.opacity=opacity;m.transparent=opacity<1;m.depthWrite=opacity>=1;m.needsUpdate=true;}});
  }
  document.getElementById('detectorShellVisible').onchange=e=>{quadConfig.detectorShellVisible=e.target.checked;applyDetectorEnvelope();persistEnvelope();};
  window._qx3d.detectorEnvelopeState=()=>({visible:quadConfig.detectorShellVisible,opacity:quadConfig.detectorShellOpacity});
  window._qx3d.applyEnvelope=applyDetectorEnvelope;   /* 1.35: модуль возвращает оболочкам состояние ползунка после учебного цикла */
  window._qx3d.columnChanged=()=>{
    clearPartHighlight();hidePartDims();partTooltip.style.display='none';hoveredPartKey=null;dirty=true;
  };
  let rebuilding=false,rebuildAgain=false;
  function finishInlet(){
    syncFlightGenerator();
    clearPartHighlight();hidePartDims();partTooltip.style.display="none";
    updateCutRange();applyCutaway();window.QXInlets?.sync();
    dirty=true;
  }
  window._qx3d.rebuildInlet=function(interactive=false){
    if(rebuilding){
      // Проба могла поменяться на соседней вкладке во время смены ввода.
      rebuildAgain=true;
      return window.__qxSceneReady;
    }
    if(interactive&&incremental&&!viz3d&&qxScenePending)return window.__qxSceneReady;
    if(interactive&&incremental&&viz3d&&!qxScenePending){
      rebuilding=true;
      camReleaseAll();
      graphics?.restore();
      window.QXInlets.scene=null;
      return prepare3DScene(async drive=>{
        try{
          do{
            rebuildAgain=false;
            await drive(assemblySteps(quadConfig));
          }while(rebuildAgain);
          finishInlet();
        }finally{
          qxSmoothRound(false);
          rebuilding=false;
          camReleaseAll();
          dirty=true;
        }
      });
    }
    buildAssembly(quadConfig);
    finishInlet();
  };
  window._qx3d.playInletAnim=function(){if(window.QXInlets?.mode==='D')return false;if(window.QXInlets&&QXInlets.mode!=='A')QXInlets.start();else if(window.__qxPlayInlet)window.__qxPlayInlet();};
  /* Тестовый API рамповой печи: выбор профиля термостабильности и чтение
     текущей температуры (для автотестов температурной программы). */
  window._qx3d.setFurnaceProfile = function(key){
    return window._qxInletFurnace ? window._qxInletFurnace.setProfile(key) : false;
  };
  window._qx3d.setSampleState = function(st){
    return window._qxInletFurnace ? window._qxInletFurnace.setState(st) : false;
  };
  window._qx3d.getFurnaceState = function(){
    const F = window._qxInletFurnace, A = window._qxInletAnim;
    if(!F || !A) return null;
    const prof = F.profiles[F.profile];
    return {profile: F.profile, label: prof.label, Tboil: prof.Tboil, Tlimit: prof.Tlimit, T: A.T};
  };
  // Управление видом сборки из панели осмотра и сценариев проверки.
  window._qx3d.setCamera = function(o){
    dirty=true;
    if(Number.isFinite(o.rotY))rotYWant=o.rotY;
    if(Number.isFinite(o.rotX))rotXWant=o.rotX;
    if(Number.isFinite(o.dist))camDistWant=Math.max(CAM_MIN,o.dist);
    if(o.target?.length===3&&Array.from(o.target).every(Number.isFinite))camTargetWant.set(...o.target);
    camEase=CAM_EASE_JUMP;
    if(o.snap){
      rotY=rotYWant;rotX=rotXWant;camDist=camDistWant;
      camTarget.copy(camTargetWant);
      aimCamera();
      camera.near=.003; // Внутренний пролёт доступен при любой орбитальной дистанции.
      camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    }
  };
  /* Снимок фактического состояния камеры — для проверок, что вид применился. */
  window._qx3d.getCamera = function(){
    return {rotY, rotX, dist: camDist, target: [camTarget.x, camTarget.y, camTarget.z]};
  };
  /* Сама камера — для автотестов (проекция мировых точек в экран) и плагинов. */
  window._qx3d.camera = camera;

  /* При облёте меняется положение наблюдателя вокруг опорной точки.
     При свободном осмотре поворачивается взгляд с неизменного места.
     Оба варианта используют один непрерывный базис, включая зенит и надир. */
  /* Пределы поводка camDist. ВСЕ переводы в миллиметры здесь и ниже сделаны по масштабу сцены
     из scene.js: MM = 0.1, то есть 1 юнит = 10 мм. Кадр при угле обзора 45° по вертикали —
     2·d·tg22,5° = 0,828·d юнита.
     Было [2, 80] — от 20 мм до 800 мм, и разглядеть сварной шов или резьбу штуцера было
     нельзя: с 20 мм в кадр попадает 16,6 мм высоты, фаска в 1 мм — это 6% кадра.
     Потом [0.15, 90] — от 1,5 мм (кадр высотой 1,24 мм: та же фаска почти во весь экран) до
     900 мм. 1.36: верхний предел поднят до 300 (3 м, кадр высотой 2,5 м). С модулями ввода B/C
     установка занимает около 1,2 × 1,0 м в плане, и с 900 мм она целиком в кадр не помещалась —
     «отдалить камеру» было нельзя. Отношение пределов 2000, поэтому шаг колеса относительный
     (умножение), а не абсолютный: около 43 щелчков от края до края, около 14 с Shift.
     Прежний довод против дальнего отъезда (17 мкм на градацию при near = 2) относился к
     линейному буферу глубины. Буфер сейчас логарифмический (logarithmicDepthBuffer), и шаг
     глубины от near не зависит: Δz ≈ (1 + z)·ln(far + 1)·2⁻²⁴ ≈ 4·10⁻⁷·(1 + z) единицы при
     far = 900. На 300 + 80 единиц (дальний край установки на полном отъезде) это 1,5·10⁻⁴
     единицы (1,5 мкм) против зазора 0,002 (20 мкм) по правилу ряби — запас 13 градаций. */
  const CAM_MIN = 0.15, CAM_MAX = 420;
  const turn=2*Math.PI;
  const nearest=(angle,reference)=>angle+turn*Math.round((reference-angle)/turn);
  function aimCamera(){
    const x=Math.sin(rotY),z=Math.cos(rotY),s=Math.sin(rotX),c=Math.cos(rotX);
    camera.position.set(camTarget.x+camDist*x*c,camTarget.y+camDist*s,camTarget.z+camDist*z*c);
    // Производная направления по углу места единична и в полюсах.
    // Постоянная мировая вертикаль в этой точке параллельна взгляду.
    camera.up.set(-x*s,c,-z*s);
    camera.lookAt(camTarget);
  }
  /* ДВА СОСТОЯНИЯ КАМЕРЫ: запрошенное (…Want) и нарисованное. Ввод пишет только в запрошенное,
     animate() каждый кадр подтягивает к нему нарисованное по экспоненте. Зачем так:
     · движение перестаёт быть рывками — щелчок колеса, двойной клик и кнопка вида это разовый
       скачок ЗАПРОСА, а на экране получается ход (жалоба «нет плавного перемещения»);
     · шаги ввода складываются в запрошенном состоянии, а не в догоняющем, поэтому результат не
       зависит от частоты кадров: при просадке до 15 к/с то же движение мыши даёт тот же ракурс,
       а не втрое больший (жалоба «при лаге вообще ломается»);
     · дрожание руки и «ступеньки» инерционного тачпада сглаживаются сами.
     Постоянная времени у разных действий разная: перетаскивание обязано быть почти мгновенным,
     иначе камера «плавает» за курсором, а перелёт к детали — наоборот, заметным ходом. */
  const CAM_EASE_DRAG = 0.022;   // с: перетаскивание, панорама, ход с клавиатуры
  const CAM_EASE_STEP = 0.055;   // с: щелчок колеса (ровно столько же было у зума до правки)
  const CAM_EASE_JUMP = 0.13;    // с: перелёт по двойному клику и по кнопке вида
  const camTarget = new THREE.Vector3(0,0,0);       // нарисованная цель
  const camTargetWant = new THREE.Vector3(0,0,0);   // запрошенная цель
  let isDragging=false, isPanning=false, prevX=0, prevY=0;
  let rotY=0.5, rotX=0.35, camDist=15;              // нарисованное состояние
  let rotYWant=rotY, rotXWant=rotX;                 // запрошенные углы
  let camEase = CAM_EASE_DRAG;                      // чем доводится текущее движение
  /* camDistWant — поводок, который запросил пользователь; camDist — тот, что уже доехал.
     Вся арифметика зума ведётся в camDistWant: если считать шаг от догоняющего camDist, при
     быстрой прокрутке шаги накапливаются нелинейно и колесо ведёт себя по-разному в
     зависимости от частоты кадров. */
  let camDistWant = camDist;
  let camAdaptive = !!(window.SettingsStore && window.SettingsStore.get().navAdaptive);
  const _eye = new THREE.Vector3();
  /* Точка стояния камеры по ЗАПРОШЕННОМУ состоянию: именно оно складывается из шагов ввода, и
     только по нему поворот в свободном режиме оставляет наблюдателя строго на месте. Читать
     camera.position нельзя — она обновляется в animate() и отстаёт от запроса. */
  function camEyeWant(out){
    out.set(
      camTargetWant.x + camDistWant*Math.sin(rotYWant)*Math.cos(rotXWant),
      camTargetWant.y + camDistWant*Math.sin(rotXWant),
      camTargetWant.z + camDistWant*Math.cos(rotYWant)*Math.cos(rotXWant)
    );
    return out;
  }
  // Обратная операция: подобрать цель так, чтобы камера стояла в точке p при запрошенных углах.
  function camSetEyeWant(p){
    camTargetWant.set(
      p.x - camDistWant*Math.sin(rotYWant)*Math.cos(rotXWant),
      p.y - camDistWant*Math.sin(rotXWant),
      p.z - camDistWant*Math.cos(rotYWant)*Math.cos(rotXWant)
    );
  }
  function limitPivot(){
    if(!camAdaptive||wiringInspector?.active()||inspectionSnapshot||explodeActive())return;
    const box=window.QXGroundBounds;
    if(!box?.physicalMin||!box?.physicalMax)return;
    const lo=box.physicalMin,hi=box.physicalMax;
    const zone=Math.min(.06,camDistWant*.03);
    camTargetWant.set(Math.max(lo[0]-zone,Math.min(hi[0]+zone,camTargetWant.x)),
      Math.max(lo[1]-zone,Math.min(hi[1]+zone,camTargetWant.y)),
      Math.max(lo[2]-zone,Math.min(hi[2]+zone,camTargetWant.z)));
  }
  /* Перенос ЦЕЛИ вдоль оси взгляда: +d назад, −d вперёд. Точка стояния уезжает на тот же
     вектор (дистанция не меняется), то есть это пролёт камеры вперёд, а не изменение зума. */
  function camFly(d){
    camTargetWant.x += d*Math.sin(rotYWant)*Math.cos(rotXWant);
    camTargetWant.y += d*Math.sin(rotXWant);
    camTargetWant.z += d*Math.cos(rotYWant)*Math.cos(rotXWant);
  }
  // Колесо приближает выбранную деталь. Дальнейший пролёт сквозь неё
  // разрешён в режиме свободной камеры. Отъезд в режиме облёта плавно
  // возвращает центр установки, даже если ранее был смещён вид.
  function camZoom(k){
    if(!(k > 0) || !isFinite(k)) return false;
    const before = camDistWant;
    camDistWant = Math.max(CAM_MIN, Math.min(CAM_MAX, camDistWant*k));
    const moved=camDistWant!==before;
    if(k<1&&!moved&&!camAdaptive)camFly(-CAM_MIN*Math.min(6,-Math.log(k)*8));
    if(k>1&&camAdaptive&&!wiringInspector?.active()&&!inspectionSnapshot){
      const box=window.QXGroundBounds;
      if(box?.physicalMin&&box.physicalMax){
        const a=box.physicalMin,b=box.physicalMax;
        const span=Math.max(1,b[0]-a[0],b[1]-a[1],b[2]-a[2]);
        const blend=Math.min(1,Math.max(0,(camDistWant/span-.34)*.9)*Math.log(k)*2);
        if(blend)camTargetWant.lerp(_eye.set((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5),blend);
      }
    }
    return moved;
  }
  // Левая и верхняя оси экрана остаются определены при вертикальном взгляде.
  const _panR = new THREE.Vector3(), _panU = new THREE.Vector3(), _panDir = new THREE.Vector3();
  function camBasis(){   // общий экранный базис: панорама мышью, щипок и ход клавишами
    _panDir.set(Math.sin(rotYWant)*Math.cos(rotXWant), Math.sin(rotXWant), Math.cos(rotYWant)*Math.cos(rotXWant));
    _panR.set(-Math.cos(rotYWant),0,Math.sin(rotYWant));
    _panU.crossVectors(_panR, _panDir).normalize();
  }
  function camPan(dx, dy){
    camBasis();
    const scale = camDistWant*2*Math.tan(camera.fov*Math.PI/360)/Math.max(1,renderer.domElement.clientHeight);
    camTargetWant.addScaledVector(_panR, dx*scale);
    camTargetWant.addScaledVector(_panU, dy*scale);
    limitPivot();
    camEase = CAM_EASE_DRAG;
  }
  // Облёт не сдвигает выбранный центр. Ограничивать угол у полюсов не нужно.
  function camOrbit(dRotY, dRotX){
    camEase = CAM_EASE_DRAG;
    rotYWant += dRotY;
    rotXWant+=dRotX;
  }
  /* ПОВОРОТ ГОЛОВЫ: точка стояния фиксирована, цель пересчитывается так, чтобы наблюдатель
     остался ровно на месте. Мыши он больше не принадлежит (см. шапку блока) и живёт на
     стрелках клавиатуры — жест «смотрю по сторонам», парный к ходу W/A/S/D внутри тракта.
     В адаптивном режиме стрелки, как и мышь, облетают цель: там обещано «сборка остаётся в
     кадре», а поворот головы её из кадра как раз уводит. */
  function camTurnHead(dRotY, dRotX){
    if(camAdaptive){ camOrbit(dRotY, dRotX); return; }
    camEase = CAM_EASE_DRAG;
    camEyeWant(_eye);
    rotYWant += dRotY;
    rotXWant+=dRotX;
    camSetEyeWant(_eye);
  }
  /* СКОЛЬКО РАДИАН НА ПИКСЕЛЬ ОТДАЁТ ПЕРЕТАСКИВАНИЕ. Одно число на оба режима и на сенсор:
     0,006 рад/px = 0,344°/px, то есть полуоборот за π/0,006 = 524 px, полный круг за 1047 px —
     одно движение руки, как в любом CAD.
     ИСТОРИЯ, ЧТОБЫ НЕ ВЕРНУТЬ КАК БЫЛО. В фазе 23 здесь стоял «экранно точный» коэффициент
     2·tg(FOV/2)/H = 0,828/H (0,001336 рад/px при полотне H = 620 px, FOV 45°). Расчёт верен, но
     верен для ЖЕСТА, которого у мыши больше нет: при повороте ГОЛОВЫ картинка уезжает ровно на
     угол поворота, и такой коэффициент оставлял точку под курсором под курсором. Фаза 24 отдала
     ЛКМ облёт (camOrbit), а у облёта экранно точного значения не существует в принципе — точка
     цели на экране не смещается вовсе, остальное смещается по своей глубине. Ценой точности
     была скорость: π/0,001336 = 2350 px на полуоборот, то есть шире экрана, и Данил читал это
     как «камеру нельзя нормально вертеть».
     Модификаторы прежние и общие с колесом и ходом клавишами: Shift ×3 — 0,018 рад/px, 175 px
     на полуоборот (быстрый разворот); Alt ×0,34 — 0,00204 рад/px = 0,117°/px, наводка на
     сварной шов на упоре подъезда.
     Функции здесь больше нет намеренно: значение перестало зависеть и от режима, и от живой
     высоты полотна, а функция, возвращающая константу, только прячет это от чтения. */
  const CAM_DRAG_RAD = 0.006;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pivotGeo = new THREE.SphereGeometry(0.14, 12, 12);
  const pivotMat = new THREE.MeshBasicMaterial({color:SEL_COLOR, transparent:true, opacity:0, depthWrite:false});
  const pivotDot = new THREE.Mesh(pivotGeo, pivotMat);
  scene.add(pivotDot);
  let pivotFadeT = 0;

  function flashPivot(){ pivotFadeT = 1; }

  /* 1.34: деталь видна, только если видна вся цепочка предков (трассировка three.js r128 этого не проверяет) */
  function qxShownChain(o){ for(let n=o;n;n=n.parent) if(!n.visible) return false; return !(o.userData && o.userData.visualOnly); }
  function pickPoint(clientX, clientY){
    const rect = renderer.domElement.getBoundingClientRect();
    ndc.x = ((clientX-rect.left)/rect.width)*2-1;
    ndc.y = -((clientY-rect.top)/rect.height)*2+1;
    raycaster.setFromCamera(ndc, camera);
    const targets = [];
    if(assemblyGroup) targets.push(assemblyGroup);
    const hit = raycaster.intersectObjects(targets, true).find(h=>qxShownChain(h.object));
    return hit ? hit.point : null;
  }

  /* Курсор — единственная обратная связь о том, ЧТО сейчас делает мышь на полотне: без неё
     свободная камера и панорама выглядят одинаково, а промах по кнопке мыши (ПКМ вместо ЛКМ)
     замечаешь только по уехавшей картинке. «grabbing» — взял и веду (поворот),
     «move» — тащу кадр (панорама).
     Ставится ЧЕРЕЗ ФУНКЦИЮ, а не присваиванием на месте: тот же inline-стиль курсора пишет
     подсветка узлов (updateHover ставит «pointer» над деталью и «» вне), и она вызывается из
     animate() каждые 60 мс — прямое присваивание в mousedown она бы стирала на следующем же
     кадре. Поэтому hoverIdle() (ветка «сейчас перетаскивают») спрашивает курсор здесь. */
  function camCursor(){
    if(isDragging) return "grabbing";
    if(isPanning) return "move";
    return "";
  }
  function camApplyCursor(){ renderer.domElement.style.cursor = camCursor(); }
  listen(renderer.domElement, "contextmenu", e=> e.preventDefault());
  listen(renderer.domElement, "mousedown", e=>{
    if(e.button===0){ isDragging=true; isPanning=false; }
    else if(e.button===2 || e.button===1){
      isPanning=true; isDragging=false;
      /* Средняя кнопка в браузере включает автопрокрутку страницы: курсор подменяется
         значком-компасом, а страница уезжает при каждом движении мыши. Панорама при этом
         работает «поверх» неё и выглядит как рывки. Отменяем событие. */
      if(e.button===1) e.preventDefault();
    }
    camApplyCursor();
    prevX=e.clientX; prevY=e.clientY;
  });
  // Отпускание мыши не должно останавливать зажатую W. При потере
  // фокуса сбрасываем и жест, и остаточную скорость движения.
  const camKeys=new Set();
  let camKeyFast=false,camKeyFine=false,mousePointer=null;
  function releaseDrag(){
    isDragging=isPanning=false;
    const id=mousePointer;
    mousePointer=null;
    if(id!==null&&renderer.domElement.hasPointerCapture?.(id)){
      try{renderer.domElement.releasePointerCapture(id);}catch{}
    }
    camApplyCursor();
  }
  function camReleaseAll(){
    releaseDrag();
    camKeys.clear();camKeyFast=camKeyFine=false;
    wF=wR=wU=wY=wX=0;touchMode=null;pinchPrevDist=0;
  }
  listen(renderer.domElement,"pointerdown",e=>{
    if(e.pointerType==="touch"||e.isPrimary===false)return;
    mousePointer=e.pointerId;
    try{renderer.domElement.setPointerCapture?.(e.pointerId);}catch{}
  });
  for(const event of ["pointercancel","lostpointercapture"]){
    listen(renderer.domElement,event,e=>{if(e.pointerId===mousePointer)releaseDrag();});
  }
  listen(window,"mouseup",releaseDrag);
  listen(window, "blur", camReleaseAll);
  listen(window,"pagehide",camReleaseAll);
  listen(document, "visibilitychange", ()=>{ if(document.hidden) camReleaseAll(); });
  listen(window, "mousemove", e=>{
    /* Страховка от «залипшего» перетаскивания: если ни одна кнопка не нажата, а режим ещё
       активен, значит mouseup потерялся (отпустили над другим окном, системный диалог,
       контекстное меню ОС). e.buttons — это битовая маска реально зажатых кнопок, она
       достоверна в любом браузере, поддерживающем pointer-события. */
    if(e.buttons === 0 && (isDragging || isPanning)) releaseDrag();
    const dx = e.clientX-prevX, dy = e.clientY-prevY;
    /* Alt — точная наводка, тот же модификатор, что у колеса и у хода клавишами: 0,34 от обычной
       скорости, то есть на месте одного пикселя мыши остаётся треть. Без него у поворота нет
       ни одного способа замедлиться, а навести кадр на фаску шириной в 1 мм с дистанции 1,5 мм
       мышью не выходило вовсе. Shift — ускоритель ×3, тоже общий с колесом и клавишами: он
       нужен на узком окне: облёт при 0,006 рад/px (CAM_DRAG_RAD) стоит 524 px на полуоборот, а
       окно шириной 700 px не всегда даёт такой размах одним движением руки.
       Оба читаются из КАЖДОГО события, а не из состояния: mousemove сам сообщает altKey и
       shiftKey, поэтому модификатор действует и когда его нажали посреди перетаскивания.
       Alt проверяется первым: нажать оба и ждать «×1» никто не станет, а точность важнее. */
    const fine = e.altKey ? 0.34 : (e.shiftKey ? 3 : 1);
    if(isDragging){
      const k = CAM_DRAG_RAD*fine;
      /* ИСПРАВЛЕНО: раньше ЛКМ в ОБИХ режимах звал camOrbit — облёт ЦЕЛИ. В адаптивном режиме
         это и нужно: цель в центре, камера облетает — модель «вертится» (повортный стол).
         Но в свободном режиме облёт цели = облёт НЕПОДВИЖНОЙ точки в пространстве, а камера
         при этом стоит на месте — значит модель всё равно скользит по экрану как вращающаяся.
         Данил читал это как «двигается сам объект, а должна камера». Жест свободной камеры —
         ПОВОРОТ ГОЛОВЫ (camTurnHead): точка стояния фиксирована, взгляд поворачивается на
         месте, модель в кадре СТАТИЧНА относительно фона, а её смещение объясняется сменой
         ракурса наблюдателя. camTurnHead в адаптивном режиме сам делегирует в camOrbit, поэтому
         ОДИН вызов обслуживает оба режима — ветвь по camAdaptive здесь не нужна. */
      camTurnHead(dx*k, dy*k);
    } else if(isPanning){
      camPan(dx*fine, dy*fine);
    }
    prevX=e.clientX; prevY=e.clientY;
  });
  /* Колесо: шаг ПРОПОРЦИОНАЛЕН величине deltaY, а не только его знаку. Обычная мышь даёт
     ±100 за щелчок (≈19% дистанции), тачпад — единицы, то есть плавное подкрадывание к шву;
     Firefox сообщает прокрутку строками, а не пикселями, поэтому deltaMode приводится к
     пикселям, иначе в нём зум почти не работал бы. Ограничение ±300 гасит «инерционные»
     выбросы тачпада — один жест не должен уводить камеру через весь диапазон.
     Shift ускоряет втрое (пересечь 1,5 мм … 3 м за полтора десятка движений), Alt замедляет втрое
     (точная наводка); e.preventDefault() при этом гасит и масштабирование страницы.
     ПОЧЕМУ ALT, А НЕ CTRL. Жест «щипок» на тачпаде браузер присылает как wheel с ctrlKey=true —
     это не нажатая клавиша, а признак жеста. Пока точная наводка сидела на Ctrl, любой щипок
     работал на 1/3 скорости: пользователь щипал сильнее, тачпад досылал инерционный хвост, и
     камера ехала уже после того, как палец остановился. Точность переехала на Alt, щипок
     получил нормальную скорость.
     Зум и в свободном, и в адаптивном режиме один и тот же — camZoom(); разница режимов
     относится только к повороту, и отдельная ветка колеса тут не нужна.
     Зум «к курсору»: доля подтягивания цели равна min(0,5; 1−k), то есть ровно темпу
     приближения, но не больше половины пути за одно событие (инерционный хвост тачпада даёт
     k до 0,2, и без ограничения деталь перескакивала бы через курсор). Деталь под курсором
     остаётся под курсором, а не уползает к центру рывками. Подтягивание
     разрешено ТОЛЬКО если дистанция действительно изменилась (camZoom вернул true): на упоре
     CAM_MIN прежняя версия продолжала тащить цель к курсору, и этот сдвиг не отменялся ничем —
     именно так камера «приближалась и не отдалялась обратно».
     Луч трассируется не на каждое событие: инерционный тачпад присылает их десятками в
     секунду, а один intersectObjects по всей сборке — это сотни проверок. Точка кэшируется
     на 110 мс и переиспользуется, пока курсор стоит на месте; на отъезде она не нужна вовсе. */
  let wheelPickT = 0, wheelPickX = 0, wheelPickY = 0;
  let wheelPick = null;
  function pickPointCached(x, y){
    const now = performance.now();
    if(now - wheelPickT < 110 && Math.abs(x-wheelPickX) < 4 && Math.abs(y-wheelPickY) < 4) return wheelPick;
    wheelPickT = now; wheelPickX = x; wheelPickY = y;
    wheelPick = pickPoint(x, y);
    return wheelPick;
  }
  listen(renderer.domElement, "wheel", e=>{
    e.preventDefault();
    let d = e.deltaY;
    if(e.deltaMode === 1) d *= 16;        // строки → пиксели
    else if(e.deltaMode === 2) d *= 400;  // страницы → пиксели
    d = Math.max(-300, Math.min(300, d));
    const speed = e.altKey ? 0.34 : (e.shiftKey ? 3 : 1);
    const k = Math.exp(d/560*speed);
    const at = d < 0 ? pickPointCached(e.clientX, e.clientY) : null;
    const moved = camZoom(k);
    camEase = CAM_EASE_STEP;
    if(moved && at) camTargetWant.lerp(at, Math.min(0.5, 1 - k));
  }, {passive:false});
  listen(renderer.domElement, "dblclick", e=>{
    const p = pickPoint(e.clientX, e.clientY);
    if(p){ camTargetWant.copy(p); camEase = CAM_EASE_JUMP; flashPivot(); }
    else if(!wiringInspector?.active())recenter();
  });

  // Direct loading clicks are supported by the B and C inlet modules only.
  listen(renderer.domElement, "click", e=>{
    if(isDragging || isPanning || window.QXInlets?.mode==='D') return;
    if(window.QXInlets&&QXInlets.mode!=='A'){const rect=renderer.domElement.getBoundingClientRect();if(rect.width<2||rect.height<2)return;hoverRaycaster.setFromCamera(new THREE.Vector2(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1),camera);for(const hit of hoverRaycaster.intersectObject(assemblyGroup,true)){let visible=true;for(let n=hit.object;n;n=n.parent)if(!n.visible)visible=false;if(!visible||hit.object.userData.visualOnly)continue;if(hit.object.userData.inletTrigger){QXInlets.start();return;}const mats=Array.isArray(hit.object.material)?hit.object.material:[hit.object.material];if(mats.some(m=>!m.transparent||m.opacity>.5))return;}return;}
    // A: loading is started only by the explicit UI button. A port click is inspection-only.
    return;
  });

  /* ---- интерактивные подсказки: наведение подсвечивает узел и показывает плашку с описанием ----
     (Масштаб текста УБРАН отсюда по замечанию: кнопки сжатия должны жить в окне
     подсказки ПО УПРАВЛЕНИЮ КАМЕРОЙ (.hint-pill, правый нижний угол) — см. блок
     initHintPill ниже. Плашка узла — вспомогательная, читается при наведении,
     масштаб ей не нужен: она показывается на секунды и не занимает место.) */
  const tipHost=container;
  const toolHost=container.closest?.(".viz3d-canvas-wrap") || container;
  const oldTip = tipHost.querySelector(".viz3d-tooltip");
  if(oldTip) oldTip.remove();
  const partTooltip = document.createElement("div");
  partTooltip.className = "viz3d-tooltip";
  partTooltip.style.display = "none";
  /* контент подсказки — единственный div, innerHTML обновляет только его */
  const tipBody = document.createElement("div");
  tipBody.className = "tip-body";
  partTooltip.appendChild(tipBody);
  tipHost.appendChild(partTooltip);

  const hoverRaycaster = new THREE.Raycaster();
  /* ---- ОКНО ПОДСКАЗКИ ПО УПРАВЛЕНИЮ КАМЕРОЙ (.hint-pill): сворачивание и масштаб.
     Механика:
       · toggle «Управление ▾» сворачивает/разворачивает текст (как легенда
         слева внизу); состояние — в localStorage (qx_hintOpen), по умолчанию
         свёрнуто;
       · МАСШТАБ ТЕКСТА — ТЯГОЙ ЗА ЛЮБОЙ ИЗ 4 УГЛОВ блока текста (ИСПРАВЛЕНО
         по замечанию: иконка-уголок убрана): углы — невидимые зоны захвата
         16×16 с курсором под диагональ; масштаб 0.6…1.6 сохраняется в
         localStorage (qx_hintScale) и применяется CSS-переменной
         --hint-scale: шрифт/межстрочка/max-width пересчитываются от неё. */
  const hintPill = document.getElementById("hintPill");
  const hintToggle = document.getElementById("hintPillToggle");
  const hintBody = document.getElementById("hintPillBody");
  if(hintPill && hintToggle){
    const HINT_SCALE_MIN = 0.6, HINT_SCALE_MAX = 1.6;
    let hintScale = 1.0, hintOpen = false;
    try{
      hintScale = Math.min(HINT_SCALE_MAX, Math.max(HINT_SCALE_MIN,
        parseFloat(localStorage.getItem("qx_hintScale")) || 1.0));
      hintOpen = localStorage.getItem("qx_hintOpen") === "1";
    }catch(e){}
    function hintApply(){
      hintPill.style.setProperty("--hint-scale", String(hintScale));
      hintPill.classList.toggle("open", hintOpen);
      hintToggle.setAttribute("aria-expanded", String(hintOpen));
    }
    hintToggle.onclick = ()=>{
      hintOpen = !hintOpen;
      try{ localStorage.setItem("qx_hintOpen", hintOpen ? "1" : "0"); }catch(e){}
      hintApply();
    };
    /* МАСШТАБ ЗА ЛЮБОЙ УГОЛ (ИСПРАВЛЕНО по замечанию: без иконки-уголка).
       В hint-body программно добавляются 4 невидимые зоны .hint-corner
       (nw/ne/sw/se, 16×16, курсор под диагональ тяги). Потянув любой угол,
       пользователь меняет масштаб 0.6…1.6:
         · se/nw (курсор nwse): тянуть ВНИЗ-ВПРАВО или ВВЕРХ-ВЛЕВО;
         · ne/sw (курсор nesw): тянуть ВНИЗ-ВЛЕВО или ВВЕРХ-ВПРАВО.
       Знак тяги для каждого угла свой: угол se — «рост» при dy>0 (вниз),
       угол nw — при dy<0 (вверх), ne — при dx>0 (вправо), sw — при dx<0.
       Диагональная проекция d = (|dx|+|dy|)/2 со знаком направления даёт
       плавный линейный масштаб от любого угла. Сохранение — на pointerup. */
    if(hintBody){
      ["nw", "ne", "sw", "se"].forEach(cn=>{
        const corner = document.createElement("span");
        corner.className = "hint-corner";
        corner.setAttribute("data-corner", cn);
        corner.title = "Изменить размер текста";
        hintBody.appendChild(corner);
      });
      let rsY0 = 0, rsX0 = 0, rsS0 = 1, rsH0 = 0, rsCorner = null, rsing = false;
      /* направление «роста» по углам: к какому краю тянут, блок растёт */
      const CORNER_DIR = { se:[1,1], nw:[-1,-1], ne:[1,-1], sw:[-1,1] };
      listen(hintBody, "pointerdown", e=>{
        const c = e.target.closest ? e.target.closest(".hint-corner") : null;
        if(!c) return;
        e.preventDefault();
        e.stopPropagation();
        rsX0 = e.clientX; rsY0 = e.clientY; rsS0 = hintScale;
        rsH0 = hintBody.scrollHeight || 100;
        rsCorner = c.getAttribute("data-corner");
        rsing = true;
        c.setPointerCapture(e.pointerId);
      });
      listen(hintBody, "pointermove", e=>{
        if(!rsing || !rsCorner) return;
        const d = CORNER_DIR[rsCorner];
        /* проекция тяги на «диагональ роста» угла: положительна, когда тянут
           наружу от блока (к углу), отрицательна — внутрь */
        const proj = ((e.clientX - rsX0)*d[0] + (e.clientY - rsY0)*d[1]) / 2;
        const next = rsS0 + proj/Math.max(60, rsH0);
        hintScale = Math.min(HINT_SCALE_MAX, Math.max(HINT_SCALE_MIN, +next.toFixed(3)));
        hintApply();
      });
      const rsEnd = ()=>{
        if(!rsing) return;
        rsing = false; rsCorner = null;
        try{ localStorage.setItem("qx_hintScale", String(hintScale)); }catch(e){}
      };
      listen(hintBody, "pointerup", rsEnd);
      listen(hintBody, "pointercancel", rsEnd);
    }
    hintApply();
  }

  /* режим обучения: включает/отключает подсветку и плашки при наведении; состояние сохраняется */
  function eduModeOn(){ return window.SettingsStore ? window.SettingsStore.get().eduMode !== false : true; }
  const eduModeBtn = document.getElementById("eduModeBtn");
  if(eduModeBtn){
    eduModeBtn.classList.toggle("active", eduModeOn());
    eduModeBtn.setAttribute("aria-pressed", String(eduModeOn()));
    /* onclick-свойство: при пересоздании сцены обработчик заменяется, а не дублируется */
    eduModeBtn.onclick = ()=>{
      const next = !eduModeOn();
      if(window.SettingsStore) window.SettingsStore.set("eduMode", next);
      eduModeBtn.classList.toggle("active", next);
      eduModeBtn.setAttribute("aria-pressed", String(next));
      if(!next){
        document.querySelectorAll(".viz3d-tooltip").forEach(t=>{ t.style.display = "none"; });
        setPartHighlight(null);
        hidePartDims();
        renderer.domElement.style.cursor = "";
      }
      showToast(next ? "Режим обучения включён: наведите курсор на узел прибора" : "Режим обучения выключен");
    };
  }
  /* ---------- 1.43: ВЫНОСКИ ДЕТАЛЕЙ РАЗНЕСЁННОЙ СБОРКИ ----------
     1.42 подписывал выносками каждую видимую деталь в режиме «Обучение». По замечанию пользователя (1.43) выноски
     перенесены в разнесённую сборку: в «Обучении» сведения о детали показывает только подсказка при наведении
     (подсветка узла, плашка с описанием, размерные линии), а выноски с названиями появляются, когда разнос активен
     (ползунок «Разнесённая сборка» > 2 %), — независимо от «Обучения». Плашек-спрайтов групп разноса больше нет.
     Раскладка — выноски столбцами у краёв полотна, как на сборочных иллюстрациях: деталь левее середины кадра —
     в левый столбец, правее — в правый; в столбце подписи идут в порядке высоты якорей, поэтому выноски не
     перекрещиваются, а сами подписи не накладываются друг на друга и на панели интерфейса (они вырезаны из столбцов).
     Если места не хватает — плотный шрифт, затем второй столбец ближе к центру. Подписываются детали, которые видны
     в кадре: деталь внутри корпуса получает подпись, когда её открывают разнос, разрез или прозрачность оболочек.
     Видимость — проход ID-рендера (см. idPass ниже), когда камера постояла 0,3 с: выноска указывает в видимую точку
     детали (полупрозрачные оболочки и отрезанное секущей плоскостью не загораживают). */
  const oldLabels = tipHost.querySelector(".viz3d-labels"); if(oldLabels) oldLabels.remove();
  const labelsHost = document.createElement("div"); labelsHost.className = "viz3d-labels"; labelsHost.setAttribute("aria-hidden", "true");
  const labelSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); labelSvg.setAttribute("class", "viz3d-label-lines");
  labelsHost.appendChild(labelSvg); tipHost.appendChild(labelsHost);
  const labelEls = new Map();
  let labelSig = "", labelT = 1, labelStill = 0, labelDense = false;
  const labelVis = new Map(); let occSig = "", occAt = 0, idTarget = null, idBuf = null; const idMats = new Map();
  function labelText(key){
    const i = PART_INFO[key]; if(!i) return "";
    if(window.I18N && I18N.lang === "en" && PART_LABELS_EN[key]) return PART_LABELS_EN[key];
    return window.I18N && I18N.t ? I18N.t(i.title) : i.title;
  }
  function labelAnchorsOf(){
    const per = new Map(), b = new THREE.Box3();
    assemblyGroup.updateMatrixWorld(true);
    assemblyGroup.traverse(o=>{
      if(!o.isMesh || !o.geometry || o.userData.visualOnly) return;
      for(let n = o; n && n !== assemblyGroup; n = n.parent) if(!n.visible || n.userData.visualOnly) return;
      const key = partTagOf(o); if(!key || !PART_INFO[key]) return;
      if(!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      if(!o.geometry.boundingBox) return;
      b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      let e = per.get(key); if(!e){ e = {key, id: per.size + 1, box: new THREE.Box3(), meshes: []}; per.set(key, e); }
      e.box.union(b); e.meshes.push(o);
    });
    labelVis.clear(); occSig = "";
    return [...per.values()];
  }
  /* 1.42: ВИДИМОСТЬ ДЕТАЛЕЙ — ОДИН ПРОХОД ID-РЕНДЕРА. Первая версия 1.42 проверяла видимость лучами от камеры к точкам
     поверхности (по нескольку лучей за кадр): луч проверяется по всем ~1900 мешам сцены, и на программной графике
     подписи появлялись через минуты. Теперь, когда камера постояла 0,3 с, сборка один раз рисуется в буфер 1/3
     разрешения полотна: каждая деталь с описанием PART_INFO — своим цветом-номером, остальные меши — чёрным (они
     только загораживают), полупрозрачные оболочки («рентген») не рисуются, секущая плоскость действует как в кадре.
     Видимые пиксели детали — её видимая часть; якорь выноски — видимый пиксель, ближайший к центру масс видимых
     пикселей, а точка на поверхности — луч через этот пиксель только по мешам самой детали (выноска следует за
     деталью, пока камера движется). Проход повторяется при каждой остановке камеры и раз в 5 с. */
  /* панели интерфейса поверх полотна (в координатах полотна): из них вырезаются столбцы подписей, а пиксели под ними
     не считаются видимыми — деталь под панелью пользователь не видит, выноске там не место */
  function uiRects(){
    const ui = [], hr = tipHost.getBoundingClientRect();
    for(const el of toolHost.querySelectorAll(".viz3d-toolbar, .viz3d-readout, .hint-pill, .qx-scene-strip, .viz3d-ctrl-toggle, .viz3d-bgmenu.open")){ if(el.offsetParent === null) continue; const r = el.getBoundingClientRect(); if(r.width > 0 && r.height > 0) ui.push({x: r.left - hr.left, y: r.top - hr.top, w: r.width, h: r.height}); }
    return ui;
  }
  function idMat(id, side){
    const k = id + ":" + side; let m = idMats.get(k);
    if(!m){ m = new THREE.MeshBasicMaterial({color: new THREE.Color(((id >> 16) & 255)/255, ((id >> 8) & 255)/255, (id & 255)/255), side, toneMapped: false, fog: false}); idMats.set(k, m); }
    return m;
  }
  const _ir = new THREE.Raycaster(), _in = new THREE.Vector2();
  function idPass(){
    const W = renderer.domElement.clientWidth, H = renderer.domElement.clientHeight; if(!W || !H || !qxLabelAnchors) return false;
    const K = 3, w = Math.max(64, Math.round(W/K)), h = Math.max(48, Math.round(H/K));
    if(!idTarget || idTarget.width !== w || idTarget.height !== h){ if(idTarget) idTarget.dispose(); idTarget = new THREE.WebGLRenderTarget(w, h); idBuf = new Uint8Array(w*h*4); }
    const idOf = new Map(); for(const a of qxLabelAnchors) for(const m of a.meshes) idOf.set(m, a.id);
    const swaps = [], hides = [];
    if(!idMats.has("ghost")) idMats.set("ghost", new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, side: THREE.DoubleSide}));
    assemblyGroup.traverse(o=>{
      if(o.isMesh){
        /* метки, невидимые материалы и полупрозрачные оболочки не загораживают — «призрачный» материал (дети меша
           при этом рисуются: скрыть сам меш значило бы скрыть и их) */
        const mat = o.material, multi = Array.isArray(mat);
        const ghost = o.userData.visualOnly || !mat || (!multi && (mat.visible === false || (mat.transparent && mat.opacity < .35)));
        swaps.push([o, mat]); o.material = ghost ? idMats.get("ghost") : idMat(idOf.get(o) || 0, multi ? THREE.DoubleSide : mat.side);
      } else if((o.isLine || o.isPoints || o.isSprite) && o.visible){ o.visible = false; hides.push(o); }
    });
    const prevRT = renderer.getRenderTarget(), prevClear = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha(), prevShadow = renderer.shadowMap.autoUpdate;
    try{
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(idTarget); renderer.setClearColor(0x000000, 1); renderer.clear(true, true, true);
      renderer.render(assemblyGroup, camera);
      renderer.readRenderTargetPixels(idTarget, 0, 0, w, h, idBuf);
    } finally {
      renderer.setRenderTarget(prevRT); renderer.setClearColor(prevClear, prevAlpha); renderer.shadowMap.autoUpdate = prevShadow;
      for(const [o, m] of swaps) o.material = m;
      for(const o of hides) o.visible = true;
    }
    /* пиксели → детали: число, центр масс, затем пиксель детали, ближайший к центру масс */
    const n = qxLabelAnchors.length + 1, cnt = new Uint32Array(n), sx = new Float64Array(n), sy = new Float64Array(n), best = new Float64Array(n).fill(1e18), bx = new Int32Array(n), by = new Int32Array(n);
    /* пиксели под панелями интерфейса — не видимые (буфер снизу вверх, панели — сверху вниз) */
    for(const r of uiRects()){ const x0 = Math.max(0, Math.floor(r.x/W*w)), x1 = Math.min(w - 1, Math.ceil((r.x + r.w)/W*w)), y0 = Math.max(0, Math.floor((H - r.y - r.h)/H*h)), y1 = Math.min(h - 1, Math.ceil((H - r.y)/H*h));
      for(let y = y0; y <= y1; y++) for(let x = x0; x <= x1; x++){ const i = (y*w + x)*4; idBuf[i] = idBuf[i + 1] = idBuf[i + 2] = 0; } }
    for(let y = 0, i = 0; y < h; y++) for(let x = 0; x < w; x++, i += 4){ const id = (idBuf[i] << 16) | (idBuf[i + 1] << 8) | idBuf[i + 2]; if(id > 0 && id < n){ cnt[id]++; sx[id] += x; sy[id] += y; } }
    for(let y = 0, i = 0; y < h; y++) for(let x = 0; x < w; x++, i += 4){ const id = (idBuf[i] << 16) | (idBuf[i + 1] << 8) | idBuf[i + 2]; if(id > 0 && id < n && cnt[id]){ const dx = x - sx[id]/cnt[id], dy = y - sy[id]/cnt[id], d = dx*dx + dy*dy; if(d < best[id]){ best[id] = d; bx[id] = x; by[id] = y; } } }
    labelVis.clear();
    camera.updateMatrixWorld();
    for(const a of qxLabelAnchors){
      if(!cnt[a.id]) continue;
      _in.set((bx[a.id] + .5)/w*2 - 1, (by[a.id] + .5)/h*2 - 1);
      _ir.setFromCamera(_in, camera);
      const hit = _ir.intersectObjects(a.meshes, false)[0];
      labelVis.set(a.key, hit ? hit.point.clone() : a.box.getCenter(new THREE.Vector3()));
    }
    return true;
  }
  function labelEl(key){
    let el = labelEls.get(key);
    if(!el){ el = document.createElement("div"); el.className = "viz3d-label"; el.dataset.part = key; labelsHost.appendChild(el); labelEls.set(key, el); }
    const t = labelText(key); if(el.textContent !== t){ el.textContent = t; el._w = 0; }
    if(!el._w || el._dense !== labelDense){ el._dense = labelDense; el.style.display = ""; el.style.visibility = "hidden"; el.style.transform = "translate(-9999px,0)"; el._w = el.offsetWidth; el._h = el.offsetHeight; el.style.visibility = ""; }
    return el;
  }
  const _lp = new THREE.Vector3();
  function layoutLabels(){
    const W = renderer.domElement.clientWidth, H = renderer.domElement.clientHeight;
    const proj = (x, y, z)=>{ _lp.set(x, y, z).project(camera); return {x: (_lp.x + 1)/2*W, y: (1 - _lp.y)/2*H, z: _lp.z}; };
    /* 1) видимые детали в кадре и их якоря на экране */
    const items = [];
    for(const a of qxLabelAnchors){
      const v = labelVis.get(a.key); if(!v) continue;            /* не видна (закрыта) или ещё не проверена */
      const c = proj(v.x, v.y, v.z);
      if(c.z < -1 || c.z > 1 || c.x < 4 || c.x > W - 4 || c.y < 4 || c.y > H - 4) continue;
      items.push({key: a.key, c});
    }
    /* 2) панели интерфейса поверх полотна — вырезаются из столбцов */
    const ui = uiRects();
    const M = 8, GAP = 3;
    function columns(dense){
      labelDense = dense; labelsHost.classList.toggle("dense", dense);
      let maxW = 60, LH = 16;
      for(const it of items){ const el = labelEl(it.key); it.w = el._w || 80; maxW = Math.max(maxW, it.w); LH = Math.max(LH, el._h || 16); }
      maxW = Math.min(maxW, Math.max(120, W*0.3));
      const slotsOf = (x0, x1)=>{                                  /* свободные места столбца [x0, x1] сверху вниз */
        let iv = [[M, H - M]];
        for(const r of ui){ if(r.x + r.w < x0 - 4 || r.x > x1 + 4) continue; const a = r.y - 5, b = r.y + r.h + 5; const nx = []; for(const [p, q] of iv){ if(b <= p || a >= q){ nx.push([p, q]); continue; } if(a > p) nx.push([p, a]); if(b < q) nx.push([b, q]); } iv = nx; }
        const out = []; for(const [p, q] of iv) for(let y = p; y + LH <= q + .5; y += LH + GAP) out.push(y); return out;
      };
      const cols = [
        {side: 0, x: M, slots: slotsOf(M, M + maxW)},
        {side: 1, x: W - M, slots: slotsOf(W - M - maxW, W - M)},
        {side: 0, x: M + maxW + 14, slots: slotsOf(M + maxW + 14, M + 2*maxW + 14), inner: true},
        {side: 1, x: W - M - maxW - 14, slots: slotsOf(W - 2*maxW - M - 14, W - M - maxW - 14), inner: true}];
      return {cols, LH, maxW};
    }
    let L = columns(false), need = items.length, cap = L.cols[0].slots.length + L.cols[1].slots.length;
    if(cap < need){ L = columns(true); cap = L.cols[0].slots.length + L.cols[1].slots.length; }
    const useInner = cap < need;
    /* 3) стороны: по положению якоря; переполненная сторона отдаёт ближайшие к середине детали другой */
    const sides = [[], []];
    for(const it of items) sides[it.c.x < W/2 ? 0 : 1].push(it);
    const capOf = sd => L.cols[sd].slots.length + (useInner ? L.cols[sd + 2].slots.length : 0);
    for(let guard = 0; guard < 400; guard++){
      const o0 = sides[0].length - capOf(0), o1 = sides[1].length - capOf(1);
      if(o0 > 0 && o1 < 0){ sides[0].sort((p, q)=> q.c.x - p.c.x); sides[1].push(sides[0].shift()); }
      else if(o1 > 0 && o0 < 0){ sides[1].sort((p, q)=> p.c.x - q.c.x); sides[0].push(sides[1].shift()); }
      else break;
    }
    const placed = new Set(); let svg = "";
    for(const sd of [0, 1]){
      let list = sides[sd];
      const groups = [[L.cols[sd], list]];
      if(useInner && list.length > L.cols[sd].slots.length){
        list.sort((p, q)=> sd === 0 ? p.c.x - q.c.x : q.c.x - p.c.x);   /* к краю — дальние от середины */
        groups[0][1] = list.slice(0, L.cols[sd].slots.length); groups.push([L.cols[sd + 2], list.slice(L.cols[sd].slots.length)]);
      }
      for(const [col, its] of groups){
        its.sort((p, q)=> p.c.y - q.c.y);
        const S = col.slots, n = its.length; let k = 0;
        for(let i = 0; i < n && S.length; i++){
          const it = its[i], want = it.c.y - L.LH/2;
          /* ближайшее к якорю место, оставляя по месту на каждую следующую подпись (порядок сохраняется — выноски не перекрещиваются) */
          let best = k, last = S.length - (n - i); if(last < k) break;
          for(let j = k; j <= last; j++){ if(Math.abs(S[j] - want) < Math.abs(S[best] - want)) best = j; if(S[j] > want) break; }
          k = best + 1;
          const el = labelEl(it.key), w = Math.min(it.w, L.maxW), y = S[best];
          const x = col.side === 0 ? col.x : col.x - w;
          el.style.display = ""; el.style.maxWidth = L.maxW + "px";
          el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
          placed.add(it.key);
          const ex = col.side === 0 ? x + w : x, ey = y + L.LH/2, sx = ex + (col.side === 0 ? 10 : -10);
          svg += '<polyline points="' + it.c.x.toFixed(1) + ',' + it.c.y.toFixed(1) + ' ' + sx.toFixed(1) + ',' + ey.toFixed(1) + ' ' + ex.toFixed(1) + ',' + ey.toFixed(1) + '"/><circle cx="' + it.c.x.toFixed(1) + '" cy="' + it.c.y.toFixed(1) + '" r="2.2"/>';
        }
      }
    }
    for(const [key, el] of labelEls) if(!placed.has(key)) el.style.display = "none";
    labelSvg.setAttribute("viewBox", "0 0 " + W + " " + H); labelSvg.innerHTML = svg;
    labelsHost._stats = {items: items.length, placed: placed.size, dense: labelDense, inner: useInner};
  }
  function updateLabels(dt){
    const show = explodeActive() && !inspectionSnapshot && !!assemblyGroup;   /* 1.43: выноски — только у разнесённой сборки */
    labelsHost.style.display = show ? "" : "none";
    if(!show){ labelSig = ""; return; }
    labelT += dt;
    if(!renderer.domElement.clientWidth) return;   /* холст скрыт (другая вкладка) — раскладывать выноски некуда */
    if(!qxLabelAnchors){ qxLabelAnchors = labelAnchorsOf(); labelSig = ""; }
    const e = camera.matrixWorld.elements, sig = e[12].toFixed(3) + "," + e[13].toFixed(3) + "," + e[14].toFixed(3) + "," + e[8].toFixed(4) + "," + e[9].toFixed(4) + "," + e[10].toFixed(4) + "|" + renderer.domElement.clientWidth + "x" + renderer.domElement.clientHeight + "|" + (renderer.clippingPlanes.length ? cutPlane.constant.toFixed(3) : "-");
    /* видимость деталей — проход ID-рендера, когда камера постояла 0,3 с (и раз в 5 с, пока стоит: прозрачность
       оболочек, цикл ввода и подсветка не входят в подпись кадра), затем перекладка */
    if(sig !== labelSig) labelStill = 0; else labelStill += dt;
    occAt += dt;
    if(labelStill > 0.3 && (occSig !== sig || occAt > 5)){ occSig = sig; occAt = 0; if(idPass()) labelT = 1; }
    if(sig === labelSig && labelT < 1) return;
    if(sig !== labelSig && labelT < 0.05) return;   /* не чаще 20 раз в секунду при движении камеры */
    labelSig = sig; labelT = 0;
    layoutLabels();
  }
  window._qx3d.labelsState = ()=>({shown: labelsHost.style.display !== "none", stats: labelsHost._stats || null, pending: 0, checked: !!qxLabelAnchors && occSig !== "" && occSig === labelSig,
    labels: [...labelEls.values()].filter(el=>el.style.display !== "none").map(el=>({part: el.dataset.part, text: el.textContent}))});
  /* детали, видимые в кадре (по последнему проходу ID-рендера), — для приёмки «подписана каждая видимая деталь» */
  window._qx3d.labelParts = ()=>{ if(!qxLabelAnchors) return [];
    const W = renderer.domElement.clientWidth, H = renderer.domElement.clientHeight, v3 = new THREE.Vector3();
    return qxLabelAnchors.filter(a=>{ const v = labelVis.get(a.key); if(!v) return false; v3.copy(v).project(camera); const x = (v3.x + 1)/2*W, y = (1 - v3.y)/2*H; return v3.z > -1 && v3.z < 1 && x >= 4 && x <= W - 4 && y >= 4 && y <= H - 4; }).map(a=>a.key); };

  /* ---- Меню «Печь»: температурная программа рамповой печи (US10078071B2).
     (Кнопки «Ввод пробы» в тулбаре больше НЕТ — анимация запускается ТОЛЬКО
     кликом по самому объекту: по порт-шахте/септуму/шприцу/кювете узла ввода,
     как в играх. Меню «Печь» лишь выбирает класс вещества для программы.)
     Выбор класса вещества задаёт T_исп (температура испарения) и T_лим (предел
     термостабильности). При анимации рамп останавливается на изотерме
     min(T_исп+40, T_лим): термолабильные вещества испаряются, но НЕ
     разлагаются — их спектр показывает само вещество, а не пиролизат.
     Меню повторяет механику bgPick (тот же CSS .viz3d-bgmenu): сцена может
     пересоздаваться, поэтому узлы ищутся заново, а обработчики вешаются
     onclick-свойствами (замена, не дублирование). */
  const furnacePick = document.getElementById("furnacePick");
  const furnaceBtn = document.getElementById("furnacePickBtn");
  const furnaceMenu = document.getElementById("furnacePickMenu");
  if(furnacePick && furnaceBtn && furnaceMenu){
    furnaceMenu.innerHTML = "";
    /* ОФОРМЛЕНИЕ (по замечанию: «текст сломан, надо аккуратно»): каждый пункт —
       строка-«карточка»: слева название класса (крупно) + приписка «(полимеры)»
       мельче под ним, справа — мини-колонка параметров в две строки
       («исп N °C» / «предел M °C»), выровненная по правому краю. Разделитель —
       тонкая точка-маркер слева. Никаких длинных строк через «·»: значения
       читаются столбиком, как на панели прибора. */
    function furnaceLabel(key, prof){
      const name = prof.label.replace(/\s*\([^)]*\)\s*/, "");
      const kind = (prof.label.match(/\(([^)]*)\)/) || [])[1] || "";
      return "<span class='fx-name'>" + name
        + (kind ? "<span class='fx-kind'>(" + kind + ")</span>" : "")
        + "</span><span class='fx-vals'>"
        + "<span class='fx-v'><em>исп</em>" + prof.Tboil + " <i>°C</i></span>"
        + "<span class='fx-v'><em>предел</em>" + prof.Tlimit + " <i>°C</i></span>"
        + "</span>";
    }
    function furnaceRefresh(){
      const F = window._qxInletFurnace;
      if(!F) return;
      furnaceMenu.querySelectorAll("[data-fx]").forEach(b=>{
        const on = b.getAttribute("data-fx") === F.profile;
        b.classList.toggle("active", on);
      });
    }
    Object.keys((window._qxInletFurnace && window._qxInletFurnace.profiles) || {}).forEach(key=>{
      const prof = window._qxInletFurnace.profiles[key];
      const b = document.createElement("button");
      b.setAttribute("role", "menuitem");
      b.setAttribute("data-fx", key);
      b.innerHTML = furnaceLabel(key, prof);
      b.onclick = ev=>{
        ev.stopPropagation();
        if(window._qxInletFurnace && window._qxInletFurnace.setProfile(key)){
          furnaceRefresh();
          showToast("Программа печи: " + prof.label + " — рамп до " + prof.Tboil
            + " °C, изотерма не выше " + prof.Tlimit + " °C");
          furnacePick.classList.remove("open");
          furnaceBtn.setAttribute("aria-expanded", "false");
        }
      };
      furnaceMenu.appendChild(b);
    });
    /* агрегатное состояние пробы → способ ввода в анимации */
    [["solid","Твёрдая проба — тигель"],["liquid","Жидкая проба — микрошприц"],["gas","Газовая проба — газоплотный шприц"]].forEach(pair=>{
      const b = document.createElement("button");
      b.setAttribute("role", "menuitem");
      b.setAttribute("data-st", pair[0]);
      b.textContent = pair[1];
      b.onclick = ev=>{
        ev.stopPropagation();
        const F = window._qxInletFurnace;
        if(F && F.setState(pair[0])){
          furnaceMenu.querySelectorAll("[data-st]").forEach(x=> x.classList.toggle("active", x === b));
          showToast(pair[1] + " — нажмите «Запустить цикл ввода»");
          furnacePick.classList.remove("open");
          furnaceBtn.setAttribute("aria-expanded", "false");
        }
      };
      furnaceMenu.appendChild(b);
    });
    furnaceRefresh();
    /* ИСПРАВЛЕНО (шеврон): открытие/закрытие управляется КЛАССОМ .open на
       обёртке #furnacePick — ровно как у bgPick («Фон»). Класс одновременно:
         · показывает меню (.viz3d-bgpick.open .viz3d-bgmenu{display:flex});
         · ПОВОРАЧИВАЕТ шеврон кнопки (.open > button .chev{rotate(180deg)}).
       Инлайновый style.display больше не используется. */
    function furnaceClose(){
      furnacePick.classList.remove("open");
      furnaceBtn.setAttribute("aria-expanded", "false");
    }
    furnaceBtn.onclick = ev=>{
      ev.stopPropagation();
      const open = !furnacePick.classList.contains("open");
      document.querySelectorAll(".viz3d-bgpick").forEach(w=>{
        w.classList.remove("open");
        const b = w.querySelector("button[aria-expanded]");
        if(b) b.setAttribute("aria-expanded", "false");
      });
      furnacePick.classList.toggle("open", open);
      furnaceBtn.setAttribute("aria-expanded", String(open));
      furnaceRefresh();
    };
    {
      listen(document, "click", ev=>{
        if(!furnacePick.contains(ev.target)) furnaceClose();
      });
      listen(document, "keydown", ev=>{
        if(ev.key === "Escape") furnaceClose();
      });
    }
  }
  let hoveredPartKey = null, hoveredSubassembly = null, hoveredLead = null, hoveredPiece = null;
  const inspectedLead=o=>o?.userData.link||o?.userData.wireEnds||null;
  function tipRow(kind,content){
    const el=document.createElement('div');el.className=kind;el.textContent=content;
    tipBody.appendChild(el);
  }
  function renderPieceTip(detail){
    tipBody.replaceChildren();
    tipRow('t',detail.title);
    for(const line of detail.lines)tipRow('d',line);
    tipRow('connection-length',detail.length);
  }
  const highlightedMeshes = [];
  // У лампы, табло и нагревателя цвет и яркость меняет модель ввода A.
  // Во время подсветки она продолжает обновлять исходный материал.
  const liveHighlights = new Map();
  function partTagOf(obj){
    let o = obj, tag = null;
    while(o && !tag){ tag = o.userData ? o.userData.part : null; o = o.parent; }
    return tag || null;
  }
  function clearPartHighlight(){
    dirty=true;
    hidePartDims();           // размеры уводятся вместе с подсветкой узла
    highlightedMeshes.forEach(m=>{
      /* 1.33: восстанавливается тот материал, который подсвечивали (собственный клон меша),
         даже если цикл ввода уже вернул мешу другой материал */
      const hm = m.userData._hlMat;
      if(hm && hm.emissive && m.userData._origEmissive !== undefined){
        hm.emissive.setHex(m.userData._origEmissive);
        hm.emissiveIntensity = m.userData._origEmissiveIntensity;
        if(m.userData._baseTint){hm.color.copy(m.userData._baseTint);m.userData._baseTint=null;}
      }
      const live=liveHighlights.get(m);
      if(live){
        const saved=window._qxInletAnim?.saved;
        // Рентген мог включиться уже при наведении на эту деталь.
        if(saved?.has(hm)){
          if(!saved.has(live))saved.set(live,saved.get(hm));
          saved.delete(hm);
        }
        if(m.material===hm){
          live.transparent=hm.transparent;live.opacity=hm.opacity;live.depthWrite=hm.depthWrite;
          live.needsUpdate=true;m.material=live;
        }
        hm.dispose();
        liveHighlights.delete(m);
      }
      m.userData._hlMat = null;
    });
    highlightedMeshes.length = 0;
    hoveredPartKey = null;hoveredSubassembly=null;hoveredLead=null;hoveredPiece=null;
  }
  function setPartHighlight(key){
    dirty=true;
    clearPartHighlight();
    hoveredPartKey = key;
    hoveredSubassembly=selectedDimMesh?.userData.explodeGroup||null;
    hoveredLead=key?inspectedLead(selectedDimMesh):null;
    hoveredPiece=key&&wiringInspector?.isDetail(selectedDimMesh)?selectedDimMesh:null;
    showPartDims(key);        // чертёжные размеры узла — вместе с подсветкой
    if(!key || !assemblyGroup) return;
    assemblyGroup.traverse(o=>{
      if(!(o.isMesh && o.material && o.material.emissive && partTagOf(o) === key)) return;
      if(hoveredSubassembly&&o.userData.explodeGroup!==hoveredSubassembly)return;
      if(hoveredLead&&inspectedLead(o)!==hoveredLead)return;
      if(hoveredPiece&&o!==hoveredPiece)return;
      if(wiringInspector?.active()&&!qxShownChain(o))return;
      /* 1.33: _ownMat — сам собственный клон, а не флаг: если материал подменили (прозрачность
         цикла B/C, разрез осмотра), при подсветке делается новый клон, общий материал не меняется */
      // У каждого сечения свой временный материал. Его освободит closeSection().
      if(!wiringInspector?.isSection(o)&&o.userData._ownMat !== o.material&&!inspectionMaterials.has(o)){
        const oldM=o.material,XA=window._qxInletAnim;
        o.material=oldM.clone();
        if(oldM.userData?.liveIndicator||oldM===window._qxHeaterLamp||oldM===XA?.dispMat||oldM===XA?.heaterMat)liveHighlights.set(o,oldM);
        else o.userData._ownMat=o.material;
        /* ИСПРАВЛЕНО 1.8.2: клон, сделанный во время «рентгена», копировал
           прозрачность; restore() возвращал исходный материал, а меш оставался
           с прозрачным клоном → детали «невидимы» после анимации. Клон
           регистрируется в снимке анимации с исходными значениями. */
        if(XA && XA.saved && XA.saved.has(oldM)) XA.saved.set(o.material, Object.assign({}, XA.saved.get(oldM)));
      }
      o.userData._hlMat = o.material;
      o.userData._origEmissive = o.material.emissive.getHex();
      o.userData._origEmissiveIntensity = o.material.emissiveIntensity;
      o.material.emissive.setHex(hoveredLead?0xffaf2e:0x3b7fd4);
      if(hoveredPiece&&o.material.color){
        // Смена оттенка сохраняет штриховку светлой керамики при подсветке.
        o.userData._baseTint=o.material.color.clone();
        o.material.color.lerp(new THREE.Color(0x287cd0),.52);
        o.material.emissiveIntensity=.12;
      }else o.material.emissiveIntensity = Math.max(hoveredLead ? .92 : .45, (o.material.emissiveIntensity || 0) + 0.35);
      highlightedMeshes.push(o);
    });
  }
  function pickPartAt(clientX, clientY){
    if(!assemblyGroup) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    if(rect.width < 2 || rect.height < 2) return null;
    hoverRaycaster.setFromCamera(new THREE.Vector2(
      ((clientX - rect.left)/rect.width)*2 - 1,
      -((clientY - rect.top)/rect.height)*2 + 1
    ), camera);
    const hits = hoverRaycaster.intersectObject(assemblyGroup, true);
    let transparentTag = null;
    for(const h of hits){
      if(!qxShownChain(h.object)) continue;            /* 1.34: скрытые детали другого модуля не подписываются */
      const tag = partTagOf(h.object);
      if(!tag || (!PART_INFO[tag]&&!inspectedLead(h.object)&&!wiringInspector?.isDetail(h.object))) continue;
      const mat = h.object.material;
      if(mat && mat.transparent && mat.opacity < 0.85){ if(!transparentTag) transparentTag = tag; continue; }
      selectedDimMesh=h.object;return tag;
    }
    if(transparentTag){const h=hits.find(h=>qxShownChain(h.object)&&partTagOf(h.object)===transparentTag);selectedDimMesh=h&&h.object;}
    return transparentTag;
  }
  /* Наведение: САМА ПРОВЕРКА не делается в обработчике mousemove. Луч наведения — это
     intersectObject по всей сборке (сотни мешей, среди них гофры и трубы с тысячами
     треугольников), а mousemove при быстром движении мыши приходит чаще, чем рисуются кадры,
     и на отъезде луч ещё и пронизывает всю сборку насквозь, собирая десятки попаданий.
     Именно от этого управление «отвечало с задержкой»: кадр ждал очереди за пачкой лучей.
     Поэтому mousemove только запоминает курсор, а трассировка идёт из animate() не чаще
     раза в HOVER_MS — 16 проверок в секунду вместо 120, для подсветки узла этого более чем
     достаточно, а картинка перестаёт спотыкаться. */
  const HOVER_MS = 60;
  let hoverX = 0, hoverY = 0, hoverPending = false, hoverT = 0, hoverInside = false;
  listen(renderer.domElement, "mousemove", e=>{
    hoverX = e.clientX; hoverY = e.clientY; hoverInside = true; hoverPending = true;
  });
  function hoverIdle(){
    partTooltip.style.display = "none";
    if(hoveredPartKey) clearPartHighlight();
    camApplyCursor();   // не «», а курсор текущего режима мыши: идёт перетаскивание
  }
  function updateHover(){
    if(!hoverPending || !hoverInside) return;
    if(!eduModeOn() || isDragging || isPanning){ hoverIdle(); hoverPending = false; return; }
    const now = performance.now();
    if(now - hoverT < HOVER_MS) return;
    hoverT = now; hoverPending = false;
    const key = pickPartAt(hoverX, hoverY);
    const detail=key&&wiringInspector?.sectionInfo(selectedDimMesh);
    if(key !== hoveredPartKey || (key&&inspectedLead(selectedDimMesh)!==hoveredLead) ||
       (detail?selectedDimMesh:null)!==hoveredPiece || (selectedDimMesh?.userData.explodeGroup||null)!==hoveredSubassembly) setPartHighlight(key);
    else if(!detail&&selectedDimMesh!==displayedDimMesh)showPartDims(key);
    const link=key&&wiringInspector?.connectionInfo(selectedDimMesh);
    const info=key?PART_INFO[key]:null;
    if(detail||link||info){
      if(detail)renderPieceTip(detail);
      else if(link){
        const en=window.I18N?.lang==='en';
        const text=value=>en?window.I18N.t(value):value;
        const terminal=name=>{
          const base=name.replace(/[ ·]+\d+$/,'');
          const translated=text(name);
          if(!en||!/[А-Яа-яЁё]/.test(translated)||base===name)return translated;
          return text(base)+name.slice(base.length);
        };
        tipBody.replaceChildren();
        tipRow('t',text(link.title));
        tipRow('d connection-route',terminal(link.from)+' → '+terminal(link.to));
        if(link.lengthMm>0){
          const distance=link.lengthMm.toLocaleString(en?'en-US':'ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2});
          tipRow('connection-length',text(link.shell?'Длина оболочки в модели':'Длина в модели')+' '+distance+'\u00a0'+(en?'mm':'мм'));
        }
      }else{
        tipBody.innerHTML='<div class="t">'+info.title+'</div><div class="d">'+info.desc+'</div>';
        if(selectedDimMesh?.userData.componentText){
          const c=document.createElement('div');c.className='evidence-note';
          c.textContent=selectedDimMesh.userData.componentId+' — '+selectedDimMesh.userData.componentText;
          tipBody.appendChild(c);
        }
      }

      partTooltip.style.display = "block";
      const hostRect = tipHost.getBoundingClientRect();
      let tx = hoverX - hostRect.left + 16, ty = hoverY - hostRect.top + 16;
      const tw = partTooltip.offsetWidth, th = partTooltip.offsetHeight;
      if(tx + tw > hostRect.width - 10) tx = hoverX - hostRect.left - tw - 16;
      if(ty + th > hostRect.height - 10) ty = hoverY - hostRect.top - th - 16;
      partTooltip.style.left = Math.max(8, tx) + "px";
      partTooltip.style.top = Math.max(8, ty) + "px";
      renderer.domElement.style.cursor = "pointer";
    } else {
      partTooltip.style.display = "none";
      renderer.domElement.style.cursor = "";
    }
  }
  listen(renderer.domElement, "mouseleave", ()=>{
    hoverInside = false; hoverPending = false;
    partTooltip.style.display = "none";
    clearPartHighlight();
    hidePartDims();
    renderer.domElement.style.cursor = "";
  });

  /* ---- ЧЕРТЁЖНАЯ ПРОСТАНОВКА РАЗМЕРОВ в режиме обучения ----
     При наведении на узел, кроме плашки-описания, узлу рисуются РАЗМЕРНЫЕ
     ЛИНИИ как на чертеже: две выносные линии от опорных точек, между ними
     размерная линия с засечками-стрелками и текст размера в мм. Линии —
     мировые (THREE.LineSegments, depthTest выключен, рисуются поверх
     деталей), текст — DOM-подписи, проецируемые в экран в каждом кадре.
     Скрывается вместе с подсветкой узла. */
  let dimGroup = null;
  const dimLabels = [];
  function hidePartDims(){
    if(dimGroup){ scene.remove(dimGroup); disposeLines(dimGroup); dimGroup = null; }
    dimLabels.forEach(l=>{ l.el.remove();if(l.leader)l.leader.remove();l.dispose(); });
    dimLabels.length = 0;
  }
  function disposeLines(g){
    g.traverse(o=>{
      if(o.geometry) o.geometry.dispose();
      if(o.material) o.material.dispose();
    });
  }
  function dimLineMaterial(){
    // цвет линий — акцент темы: на тёмном фоне янтарный, на светлом синий
    return new THREE.LineBasicMaterial({color: SEL_COLOR, transparent:true, opacity:0.95,
      depthTest:false, depthWrite:false, toneMapped:false});
  }
  /* Чертёжная стрелка-засечка на конце размерной линии: короткий сегмент
     под 30° к линии — как засечка ГОСТ 2.307 (для мелких размеров стрелки
     выносят наружу, засечки проще и читаются на любом масштабе). */
  function arrowSegs(a, b, dir){
    const len = 0.22;                                   // длина засечки (2,2 мм на экране сборки)
    const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
    const back = dir.clone().negate();
    const p = [];
    const mk = (tip, d1, d2)=>{
      p.push(tip.x, tip.y, tip.z, tip.x + d1.x*len, tip.y + d1.y*len, tip.z + d1.z*len);
      p.push(tip.x, tip.y, tip.z, tip.x + d2.x*len, tip.y + d2.y*len, tip.z + d2.z*len);
    };
    mk(a, dir.clone().add(perp.clone().multiplyScalar(0.6)).normalize(),
          dir.clone().add(perp.clone().multiplyScalar(-0.6)).normalize());
    mk(b, back.clone().add(perp.clone().multiplyScalar(0.6)).normalize(),
          back.clone().add(perp.clone().multiplyScalar(-0.6)).normalize());
    return p;
  }
  /* ИСПРАВЛЕНО (требование «аккуратные размерные обозначения, как на настоящих
     чертежах»): прежняя простановка вешала размерную линию ПОВЕРХ детали
     (осевой размер — по верхней образующей, диаметр — хордой прямо на торце),
     и текст оказывался на геометрии — читался поверх стержней и фланцев.
     Теперь простановка следует ГОСТ 2.307:
       · осевой размер L — размерная линия ВЫНЕСЕНА от детали (зазор DIM_GAP
         вверх), от опорных точек идут выносные линии с выпуском за размерную
         (2…3 мм на чертеже — здесь DIM_OVER);
       · диаметр Ø — хорда на торце остаётся опорной, но размер уведён
         выноской с ПОЛКОЙ (диагональный сегмент + горизонтальная полка,
         текст над полкой) — классическое обозначение диаметра;
       · высота H — размерная линия вынесена вбок (−X), выносные с выпуском,
         текст слева от линии.
     Классификация — по префиксу текста («L», «Ø», «H») из collectPartDims(). */
  const DIM_GAP = 0.55;      // вынос размерной линии от детали (5,5 мм)
  const DIM_OVER = 0.12;     // выпуск выносной линии за размерную (1,2 мм)
  function showPartDims(key){
    hidePartDims();
    if(hoveredLead||hoveredPiece||!key || !partDims || !partDims[key] || !eduModeOn()) return;
    dimGroup = new THREE.Group();
    dimGroup.renderOrder = 1000;
    const segs = [];
    const picked=selectedDimMesh&&partTagOf(selectedDimMesh)===key;
    displayedDimMesh=selectedDimMesh;
    const measurements=picked?dimensionsForBox(new THREE.Box3().setFromObject(selectedDimMesh)):partDims[key];
    measurements.forEach((d,idx)=>{
      const kind=d.axis==="y"?"h":"l";
      const dir = d.b.clone().sub(d.a).normalize();
      if(kind === "l"){
        /* осевой размер: линия над деталью, выносные с выпуском */
        const a2 = d.a.clone(); a2.y += DIM_GAP+idx*0.45;
        const b2 = d.b.clone(); b2.y += DIM_GAP+idx*0.45;
        segs.push(a2.x, a2.y, a2.z, b2.x, b2.y, b2.z);                 // размерная
        arrowSegs(a2, b2, dir).forEach(v=>segs.push(v));                // засечки
        segs.push(d.a.x, d.a.y, d.a.z, a2.x, a2.y + DIM_OVER, a2.z);    // выносные + выпуск
        segs.push(d.b.x, d.b.y, d.b.z, b2.x, b2.y + DIM_OVER, b2.z);
        const mid = a2.clone().add(b2).multiplyScalar(0.5);
        mid.y += 0.42;                                                  // текст НАД линией
        mkDimLabel(d.text, mid);
      } else if(kind === "dia"){
        /* диаметр: хорда-опора на торце + выноска с полкой */
        segs.push(d.a.x, d.a.y, d.a.z, d.b.x, d.b.y, d.b.z);           // хорда на торце
        arrowSegs(d.a, d.b, dir).forEach(v=>segs.push(v));
        const mid = d.a.clone().add(d.b).multiplyScalar(0.5);           // центр торца
        const out = dir.clone().setY(0).normalize().add(new THREE.Vector3(0, 0.7, 0)).normalize();
        const knee = mid.clone().addScaledVector(out, 0.9);             // колено выноски
        const shelfEnd = knee.clone().addScaledVector(dir.clone().setY(0).normalize(), 0.55);
        segs.push(mid.x, mid.y, mid.z, knee.x, knee.y, knee.z);         // диагональ
        segs.push(knee.x, knee.y, knee.z, shelfEnd.x, shelfEnd.y, shelfEnd.z); // полка
        const tpos = shelfEnd.clone(); tpos.y += 0.22;                  // текст над полкой
        mkDimLabel(d.text, tpos);
      } else {
        /* высота: линия сбоку (−X), выносные с выпуском */
        const a2 = d.a.clone(); a2.x -= DIM_GAP;
        const b2 = d.b.clone(); b2.x -= DIM_GAP;
        segs.push(a2.x, a2.y, a2.z, b2.x, b2.y, b2.z);
        arrowSegs(a2, b2, dir).forEach(v=>segs.push(v));
        segs.push(d.a.x, d.a.y, d.a.z, a2.x - DIM_OVER, a2.y, a2.z);
        segs.push(d.b.x, d.b.y, d.b.z, b2.x - DIM_OVER, b2.y, b2.z);
        const mid = a2.clone().add(b2).multiplyScalar(0.5);
        mid.x -= 0.42;                                                  // текст слева от линии
        mkDimLabel(d.text, mid);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(segs, 3));
    dimGroup.add(new THREE.LineSegments(geo, dimLineMaterial()));
    scene.add(dimGroup);
  }
  /* фабрика DOM-подписи размера (общая для всех видов простановки) */
  function mkDimLabel(text, pos){
    const el = document.createElement("div");
    el.className = "viz3d-dim-label";
    el.textContent = text;
    tipHost.appendChild(el);
    const rec = {el, pos, dispose(){ el.remove(); }};
    dimLabels.push(rec);
    return rec;
  }
  /* Проекция подписей размеров в экранные координаты — вызывается из animate(),
     чтобы подписи следовали за камерой. Подпись за спиной камеры скрывается. */
  const _dimProj = new THREE.Vector3();
  function updateDimLabels(){
    if(!dimLabels.length)return;
    const host=tipHost.getBoundingClientRect(),cv=renderer.domElement.getBoundingClientRect(),placed=[];
    if(partTooltip.style.display!=='none'){
      const r=partTooltip.getBoundingClientRect();placed.push({x:r.left-host.left,y:r.top-host.top,w:r.width,h:r.height});
    }
    const ox=cv.left-host.left,oy=cv.top-host.top;
    for(const l of dimLabels){
      _dimProj.copy(l.pos).project(camera);
      if(_dimProj.z>1||_dimProj.z<-1||Math.abs(_dimProj.x)>1.1||Math.abs(_dimProj.y)>1.1){l.el.style.display='none';continue;}
      l.el.style.display='block';const w=l.el.offsetWidth,h=l.el.offsetHeight;
      const px=ox+(_dimProj.x*.5+.5)*cv.width,py=oy+(-_dimProj.y*.5+.5)*cv.height;
      let chosen=null;
      for(const dy of [0,-24,24,-48,48,-72,72])for(const dx of [0,-60,60]){
        const x=Math.max(ox+8,Math.min(ox+cv.width-w-8,px-w/2+dx)),y=Math.max(oy+8,Math.min(oy+cv.height-h-8,py-h/2+dy));
        if(!chosen&&!placed.some(r=>x<r.x+r.w+6&&x+w+6>r.x&&y<r.y+r.h+6&&y+h+6>r.y))chosen={x,y,w,h};
      }
      if(!chosen){l.el.style.display='none';continue;}
      placed.push(chosen);l.el.style.left=chosen.x+'px';l.el.style.top=chosen.y+'px';
      l.el.dataset.anchorX=px;l.el.dataset.anchorY=py;
      // Explicit attachment: thin leader from label centre to projected dimension anchor.
      if(!l.leader){l.leader=document.createElement('div');l.leader.className='viz3d-dim-leader';tipHost.appendChild(l.leader);}
      const sx=chosen.x+w/2,sy=chosen.y+h/2,dx=px-sx,dy=py-sy;
      l.leader.style.cssText='position:absolute;pointer-events:none;z-index:29;height:1px;background:var(--amber);opacity:.55;transform-origin:0 0;left:'+sx+'px;top:'+sy+'px;width:'+Math.hypot(dx,dy)+'px;transform:rotate('+Math.atan2(dy,dx)+'rad)';
    }
    for(const l of dimLabels)if(l.leader)l.leader.style.display=l.el.style.display;
  }

  /* сенсорное управление: один палец — вращение, два пальца — панорамирование/зум (pinch) */
  let touchMode=null, touchPrevX=0, touchPrevY=0, pinchPrevDist=0;
  function touchMid(t){ return {x:(t[0].clientX+t[1].clientX)/2, y:(t[0].clientY+t[1].clientY)/2}; }
  function touchDist(t){ return Math.hypot(t[0].clientX-t[1].clientX, t[0].clientY-t[1].clientY); }
  listen(renderer.domElement, "touchstart", e=>{
    /* >=2, а не ===2: третий палец на планшете (или ладонь) раньше не попадал ни в одну ветку,
       touchMode оставался прежним, а touchPrevX — от старого касания, и первое же движение
       давало рывок на полэкрана. */
    if(e.touches.length>=2){
      touchMode="pan"; const m=touchMid(e.touches); touchPrevX=m.x; touchPrevY=m.y;
      pinchPrevDist = touchDist(e.touches);
    } else if(e.touches.length===1){
      touchMode="rotate"; touchPrevX=e.touches[0].clientX; touchPrevY=e.touches[0].clientY;
    }
  }, {passive:true});
  listen(renderer.domElement, "touchmove", e=>{
    e.preventDefault();
    if(touchMode==="rotate" && e.touches.length===1){
      const dx=e.touches[0].clientX-touchPrevX, dy=e.touches[0].clientY-touchPrevY;
      /* Тот же коэффициент, что и у мыши (CAM_DRAG_RAD), и та же механика — облёт цели.
         Экранно точное значение, стоявшее здесь в фазе 23, ушло вместе с поворотом головы:
         на облёте «точка под пальцем» не определена (у цели смещение нулевое, у остального
         своё), зато сборка не уходит из кадра, и палец её не теряет. Модификаторов на сенсоре
         нет, поэтому быстрый разворот обеспечивают тот же 0,006 рад/px (полный круг за 1047 px
         — три-четыре свайпа по телефону) и кнопки видов. */
      const k = CAM_DRAG_RAD;
      camOrbit(dx*k, dy*k);
      touchPrevX=e.touches[0].clientX; touchPrevY=e.touches[0].clientY;
    } else if(touchMode==="pan" && e.touches.length>=2){
      const m = touchMid(e.touches);
      camPan(m.x-touchPrevX, m.y-touchPrevY);
      touchPrevX=m.x; touchPrevY=m.y;
      const d = touchDist(e.touches);
      /* щипок: тот же единый зум, что и у колеса — отношение расстояний между пальцами уже
         является относительным множителем, приводить его ни к чему не нужно.
         d>0 обязательно: пальцы могут совпасть в одной точке, тогда отношение = Infinity, и
         camDistWant стал бы NaN — камера пропадала бы насовсем. Множитель зажат в [0,5; 2],
         иначе один сбойный кадр (палец «телепортировался» при потере касания) уводит зум на
         порядок. camZoom дополнительно отбрасывает не-числа. */
      if(pinchPrevDist>0 && d>0) camZoom(Math.max(0.5, Math.min(2, pinchPrevDist/d)));
      pinchPrevDist = d;
    }
  }, {passive:false});
  /* touchend/touchcancel: touchcancel приходит вместо touchend, когда жест перехватила система
     (свайп-меню, звонок, жест «назад» у края экрана) — без него touchMode залипал.
     Если после отпускания остался один палец, режим переводится в rotate с СВЕЖИМИ координатами:
     иначе панорама продолжалась бы от середины двух пальцев, и картинка прыгала. */
  function touchEnd(e){
    if(e.touches && e.touches.length===1){
      touchMode="rotate"; touchPrevX=e.touches[0].clientX; touchPrevY=e.touches[0].clientY;
      pinchPrevDist = 0;
      return;
    }
    touchMode=null; pinchPrevDist=0;
  }
  listen(renderer.domElement, "touchend", touchEnd);
  listen(renderer.domElement, "touchcancel", camReleaseAll);

  /* Виды: углы задаются жёстко, а цель возвращается в начало координат — сборка построена
     вокруг него, поэтому кнопка вида остаётся гарантированным способом вернуться к модели,
     если камера улетела в сторону. В адаптивном режиме подобранный двойным кликом центр
     вращения сохраняется (как «Установить ЦВ» в Компас-3D) — но только пока он на сборке. */
  function setView(ry, rx){
    camReleaseAll();
    rotYWant=nearest(ry,rotY);rotXWant=nearest(rx,rotX);
    viewFit(rotYWant,rotXWant,false);
    camEase=CAM_EASE_JUMP;
  }
  // Вписываем видимые тела по проекциям углов их мировых габаритов.
  function scenePoints(filter){
    const box = new THREE.Box3(), b = new THREE.Box3(), pts = [];
    if(!assemblyGroup) return {box, pts};
    assemblyGroup.updateMatrixWorld(true);
    assemblyGroup.traverse(o=>{
      if(!o.isMesh || o.isInstancedMesh || !o.geometry || o.userData.visualOnly) return;
      for(let n = o; n && n !== assemblyGroup; n = n.parent) if(!n.visible || n.userData.visualOnly) return;
      if(filter && !filter(o)) return;
      if(!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      if(!o.geometry.boundingBox) return;
      b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); box.union(b);
      for(let i=0;i<8;i++) pts.push(new THREE.Vector3(i&1 ? b.max.x : b.min.x, i&2 ? b.max.y : b.min.y, i&4 ? b.max.z : b.min.z));
    });
    return {box, pts};
  }
  /* Дистанция «вписать сборку» для ракурса (ry, rx) и цели target: каждая точка — в пирамиде обзора и перед
     камерой (глубина точки от камеры положительна). */
  function fitDistance(pts, target, ry, rx, detail=false){
    const e = new THREE.Vector3(Math.sin(ry)*Math.cos(rx), Math.sin(rx), Math.cos(ry)*Math.cos(rx)).normalize();
    const r = new THREE.Vector3(Math.cos(ry),0,-Math.sin(ry));
    const u = new THREE.Vector3().crossVectors(e, r).normalize(), v = new THREE.Vector3();
    const tv = Math.tan(camera.fov*Math.PI/360), th = tv*Math.max(0.2, camera.aspect || 1);
    // Границы холста при осмотре могут частично занимать кнопки.
    // Когда панель команд вынесена за холст, его высота доступна целиком.
    let upper=tv,lower=tv;
    if(wiringInspector?.active()){
      const area=container.getBoundingClientRect();
      const head=document.querySelector('.viz3d-toolbar')?.getBoundingClientRect();
      const foot=document.getElementById('wiringTitle')?.getBoundingClientRect();
      const help=document.getElementById('hintPillToggle')?.getBoundingClientRect();
      const safe=px=>tv*Math.max(.2,1-2*(px+8)/area.height);
      if(area.height>0){
        if(head?.height&&head.bottom>area.top)upper=safe(head.bottom-area.top);
        for(const rect of [foot,help]){
          if(rect?.height&&rect.top<area.bottom&&rect.top>=area.top)
            lower=Math.min(lower,safe(area.bottom-rect.top));
        }
      }
    }
    let D=0,reserved=0;
    for(const p of pts){
      v.copy(p).sub(target);
      const d = v.dot(e);
      const y=v.dot(u);
      D=Math.max(D,d+Math.abs(v.dot(r))/th,d+Math.abs(y)/tv);
      reserved=Math.max(reserved,d+Math.abs(y)/(y>0?upper:lower));
    }
    return Math.min(CAM_MAX, Math.max(detail?CAM_MIN:4,D*1.105,reserved));
  }
  function viewFit(ry, rx, keepPivot, filter, detail=false){
    const {box, pts} = scenePoints(filter);
    if(box.isEmpty()){ camTargetWant.set(0, 0, 0); camDistWant = 15; return; }
    if(!(keepPivot && box.containsPoint(camTargetWant))) box.getCenter(camTargetWant);
    camDistWant = fitDistance(pts, camTargetWant, ry, rx, detail);
    if(flightShown&&!keepPivot&&!filter){
      // В перспективе ближний торец занимает заметно больше места.
      // Выравниваем экранные поля концов стержней, сохраняя реальную
      // длину L. При c = смещении цели, D = расстоянии до неё
      // и k = cos(угла взгляда к Z) имеем cD = k·((L/2)² − c²).
      const half=quadConfig.rodLength*MM/2,k=Math.cos(ry)*Math.cos(rx);
      for(let i=0;i<8;i++){
        const d=camDistWant;
        camTargetWant.z=2*k*half*half/(d+Math.hypot(d,2*k*half));
        camDistWant=fitDistance(pts,camTargetWant,ry,rx,detail);
        if(Math.abs(camDistWant-d)<1e-4)break;
      }
    }
  }
  listen(document.getElementById("viewFrontBtn"), "click", ()=> setView(0, 0.001));
  listen(document.getElementById("viewSideBtn"), "click", ()=> setView(Math.PI/2, 0.001));
  function isoAngles(){
    return window.QXInlets?.mode==="D" ? [-2.38,.38] : [.5,.35];
  }
  listen(document.getElementById("viewIsoBtn"), "click", ()=> setView(...isoAngles()));

  /* ---------- НАЧАЛЬНЫЙ ВИД ----------
     Изометрия по габариту всей видимой сборки — при первом открытии 3D-страницы, когда сохранённого положения камеры
     для режима ещё нет. Вписывание с сохранением углов доступно по Home. */
  function fitInitialView(){
    const [ry,rx]=isoAngles();
    rotYWant = ry + Math.PI*2*Math.round((rotY - ry)/(Math.PI*2));
    rotXWant = rx;
    viewFit(rotYWant, rotXWant, false);
    camEase = CAM_EASE_JUMP;
  }

  /* ---------- 1.41: ЗАПОМИНАНИЕ ПОЛОЖЕНИЯ КАМЕРЫ ----------
     Ракурс, дистанция и цель хранятся в localStorage (quadrex.camera.v1) отдельно для режимов A/B/C и
     восстанавливаются при открытии 3D-страницы, пересоздании сцены и смене модуля. Сохраняется только
     доехавшая камера (нарисованное состояние равно запрошенному), не чаще двух раз в секунду. */
  const CAM_STORE = "quadrex.camera.v1";
  let camSaveT = 0, camLastSig = "";
  function camState(){
    return {rotY: +rotYWant.toFixed(5), rotX: +rotXWant.toFixed(5), dist: +camDistWant.toFixed(4),
            target: [+camTargetWant.x.toFixed(4), +camTargetWant.y.toFixed(4), +camTargetWant.z.toFixed(4)]};
  }
  function camStoreRead(){ try{ const v = JSON.parse(localStorage.getItem(CAM_STORE) || "{}"); return v && typeof v === "object" ? v : {}; }catch(e){ return {}; } }
  function camStoreWrite(mode, st){ try{ const all = camStoreRead(); all[mode] = st; localStorage.setItem(CAM_STORE, JSON.stringify(all)); }catch(e){} }
  function camRestore(mode, snap){
    const st = camStoreRead()[mode];
    if(!st || ![st.rotY,st.rotX,st.dist].every(Number.isFinite) || !Array.isArray(st.target) ||
       st.target.length!==3||!st.target.every(Number.isFinite)||Math.max(...st.target.map(Math.abs))>900||
       st.dist<CAM_MIN||Math.abs(st.rotX)>1e6||Math.abs(st.rotY)>1e6)return false;
    window._qx3d.setCamera({rotY: st.rotY, rotX: st.rotX, dist: Math.min(CAM_MAX, st.dist), target: st.target, snap: !!snap});
    camLastSig = JSON.stringify(camState());
    return true;
  }
  function camSaveTick(){
    if(wiringInspector?.active())return;
    const now = performance.now(); if(now - camSaveT < 500) return; camSaveT = now;   /* по реальному времени: на медленной графике кадры редки */
    if(rotY !== rotYWant || rotX !== rotXWant || camDist !== camDistWant || !camTarget.equals(camTargetWant)) return;
    const st = camState(), sig = JSON.stringify(st);
    if(sig === camLastSig) return;
    camLastSig = sig; camStoreWrite((window.QXInlets && QXInlets.mode) || "A", st);
  }
  window._qx3d.restoreCamera = (mode, snap)=> camRestore(mode, snap);
  window._qx3d.cameraState = ()=> camState();
  function recenter(){
    camReleaseAll();pivotFadeT=0;pivotMat.opacity=0;
    if(wiringInspector?.active())wiringInspector.restore();
    window._qx3d.fitView({rotY,rotX,snap:true});
    dirty=true;
  }
  // Чистый кадр в родном разрешении профиля. Забираем буфер синхронно
  // с отрисовкой, без постоянного preserveDrawingBuffer и копии в base64.
  const saveButton=document.getElementById("qxSnapshot");
  let shotPending=false;
  function releaseShot(){
    shotPending=false;
    saveButton?.removeAttribute("aria-busy");
  }
  function shotError(){
    releaseShot();
    showToast(window.I18N?.lang==="en"?"Could not save the 3D view":"Не удалось сохранить 3D-вид","error");
  }
  if(saveButton){
    releaseShot();
    listen(saveButton,"click",()=>{
      if(ctxState.lost){shotError();return;}
      if(saveButton.hasAttribute("aria-busy"))return;
      saveButton.setAttribute("aria-busy","true");
      shotPending=true;dirty=true;
    });
  }
  function saveFrame(){
    shotPending=false;
    const canvas=renderer.domElement;
    const file="QUADREX-QMS-"+(window.QXInlets?.mode||"A")+"-"+canvas.width+"x"+canvas.height+".png";
    try{
      canvas.toBlob(blob=>{
        if(!disposed)releaseShot();
        if(!blob){if(!disposed)shotError();return;}
        const url=URL.createObjectURL(blob);
        const a=document.createElement("a");
        a.href=url;a.download=file;
        document.body.append(a);
        try{a.click();}
        finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
      },"image/png");
    }catch{shotError();}
  }
  const fitButton=document.getElementById("qxRecenter");
  if(fitButton)listen(fitButton,"click",recenter);
  listen(window,"keydown",e=>{
    if(e.key!=="Home"||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||
        typingTarget(e.target)||camUiBusy()||container.clientWidth===0||wiringInspector?.active())return;
    e.preventDefault();recenter();
  });
  /* вписать сборку в кадр для ракурса (тесты, смена модуля без сохранённого вида) */
  window._qx3d.fitView = function(o){
    o = o || {};
    const [iy,ix]=isoAngles();
    const ry = o.rotY !== undefined ? o.rotY : iy, rx = o.rotX !== undefined ? o.rotX : ix;
    rotYWant = ry; rotXWant = rx; viewFit(ry, rx, false, o.focusFeature?mesh=>mesh.userData.feature===o.focusFeature:undefined, o.detail); camEase = CAM_EASE_JUMP;
    if(o.snap) window._qx3d.setCamera({rotY: ry, rotX: rx, dist: camDistWant, target: [camTargetWant.x, camTargetWant.y, camTargetWant.z], snap: true});
    return {dist: camDistWant, target: [camTargetWant.x, camTargetWant.y, camTargetWant.z]};
  };
  /* обзор сменного модуля B/C (его детали — userData.inletModule) из заданного ракурса */
  window._qx3d.fitModule = function(mode, ry, rx){
    rotYWant = ry; rotXWant = rx; viewFit(ry, rx, false, o=>o.userData.inletModule === mode);
    window._qx3d.setCamera({rotY: ry, rotX: rx, dist: camDistWant, target: [camTargetWant.x, camTargetWant.y, camTargetWant.z], snap: true});
    return {dist: camDistWant, target: [camTargetWant.x, camTargetWant.y, camTargetWant.z]};
  };
  /* начальный вид: сохранённый для текущего модуля, иначе изометрия по габариту */
  if(!camRestore((window.QXInlets && QXInlets.mode) || "A", true)){ fitInitialView(); window._qx3d.setCamera({rotY: rotYWant, rotX: rotXWant, dist: camDistWant, target: [camTargetWant.x, camTargetWant.y, camTargetWant.z], snap: true}); camLastSig = JSON.stringify(camState()); }

  wiringInspector=QXConnections.inspector({
    api:window._qx3d, listen, identify:partTagOf, cut:applyCutaway, explode:applyExplode,
    markDirty:()=>{dirty=true;},resetHighlight:()=>{
      clearPartHighlight();hidePartDims();partTooltip.style.display='none';hoveredPartKey=null;
    }
  });

  /* Переключатель режима навигации. Смена режима НЕ требует пересчёта состояния: и запрошенное
     (…Want), и нарисованное состояние камеры общие для обоих режимов, точка стояния в момент
     переключения не меняется, поэтому картинка не дёргается. */
  const camModeBtn = document.getElementById("camModeBtn");
  if(camModeBtn){
    camModeBtn.classList.toggle("active", camAdaptive);
    camModeBtn.setAttribute("aria-pressed", String(camAdaptive));
    /* onclick-свойство, а не addEventListener: кнопка живёт вне канваса и переживает
       пересоздание сцены (reinit3D при смене качества) — обработчики иначе копятся. */
    camModeBtn.onclick = ()=>{
      camReleaseAll();
      camAdaptive = !camAdaptive;
      if(camAdaptive)limitPivot();
      if(window.SettingsStore) window.SettingsStore.set("navAdaptive", camAdaptive);
      camModeBtn.classList.toggle("active", camAdaptive);
      camModeBtn.setAttribute("aria-pressed", String(camAdaptive));
      showToast(camAdaptive
        ? "Адаптивный обзор включён: сборка остаётся в кадре"
        : "Свободная камера: сборка неподвижна, двигается наблюдатель");
    };
  }

  /* ---------- ХОД С КЛАВИАТУРЫ ----------
     Мышью нельзя «пройти» вдоль установки: чтобы проехать от реактора к детектору, приходилось
     панорамировать рывками по 200 пикселей. W/S ведут вперёд-назад по взгляду, A/D — влево-
     вправо, Q/E — вниз-вверх (лифтом, по мировой вертикали), стрелки поворачивают голову.
     ОПРОС СОСТОЯНИЯ, А НЕ РЕАКЦИЯ НА СОБЫТИЕ. Автоповтор клавиатуры в ОС начинается через
     ~500 мс и идёт ~30 раз в секунду, причём и задержка, и частота настраиваются пользователем.
     Двигать камеру по событиям keydown значило бы: полсекунды ничего, потом рывками, и у всех
     по-разному. Поэтому keydown только помечает клавишу нажатой, а camWalk каждый кадр
     интегрирует по dt.
     e.code, а не e.key: code — это физическая клавиша. На русской раскладке e.key дал бы
     «ц/ф/ы/в», и управление молча отказывало бы — а раскладка у Данила русская по умолчанию. */
  const CAM_WALK_KEYS = {KeyW:1, KeyS:1, KeyA:1, KeyD:1, KeyQ:1, KeyE:1,
                         ArrowUp:1, ArrowDown:1, ArrowLeft:1, ArrowRight:1};
  function typingTarget(t){
    if(!t) return false;
    const tag = t.tagName;
    return tag==="INPUT" || tag==="TEXTAREA" || tag==="SELECT" || t.isContentEditable === true;
  }
  /* Клавиши камеры не должны работать «сквозь» открытое окно. typingTarget() этого не ловит:
     когда открыт конструктор своей реакции или диалог подтверждения, фокус стоит на КНОПКЕ, а не
     в поле ввода, — и W/A/S/D уводили камеру за спиной у диалога, причём пользователь этого не
     видел (окно закрывает полотно) и обнаруживал уехавший ракурс только после закрытия. Меню
     выбора фона (.viz3d-bgpick.open) в этот же список: оно закрывается той же Esc и на время
     забирает клавиатуру себе. */
  function camUiBusy(){
    return !!document.querySelector(".modal-overlay.open, .viz3d-bgpick.open");
  }
  listen(window, "keydown", e=>{
    /* Модификаторы снимаются ДО отбора клавиш и на любом keydown. Раньше эта строка стояла ниже
       и читала состояние только в момент нажатия W/A/S/D: у клавиш Shift и Alt e.code равен
       ShiftLeft/AltLeft, до них выполнение не доходило. А автоповтор ОС после нажатия второй
       клавиши прекращается, то есть повторного keydown у W не будет — и Shift, нажатый ПОСЛЕ
       начала движения, не работал вовсе (нужно было отпустить и заново нажать W). */
    camKeyFast = e.shiftKey; camKeyFine = e.altKey;
    if(!CAM_WALK_KEYS[e.code]) return;
    if(e.ctrlKey || e.metaKey) return;              // Ctrl+A, Ctrl+S, Cmd+W — не наши сочетания
    if(typingTarget(e.target)) return;              // пользователь набирает текст в поле или в описании реакции
    if(camUiBusy()) return;                         // поверх полотна открыт диалог или меню
    // Горячие клавиши действуют только на вкладке модели.
    if(!renderer.domElement.offsetWidth) return;
    camKeys.add(e.code);
    e.preventDefault();                             // стрелки иначе прокручивают страницу
  });
  listen(window, "keyup", e=>{
    camKeyFast = e.shiftKey; camKeyFine = e.altKey;
    if(!CAM_WALK_KEYS[e.code]) return;
    camKeys.delete(e.code);
  });
  /* Ход за один кадр. Скорость ∝ camDistWant — та же логика, что у панорамы и колеса: у шва
     (дистанция 0,15 = 1,5 мм) это 0,18 ед/с, то есть 1,8 мм/с, а с Alt 0,45 мм/с — можно ползти
     по сварному шву; на полном отъезде (300 = 3 м) — 360 ед/с, и установку длиной 25 единиц
     (250 мм) пересекаешь за 0,07 с. Shift ускоряет ход втрое, Alt делает его вчетверо точнее —
     та же пара модификаторов, что у колеса; у поворота стрелками множители мягче (2 и 0,3),
     потому что вращение и без ускорения проходит полный круг за пять секунд.
     ДИАГОНАЛЬ НОРМИРУЕТСЯ (правка фазы 22). Раньше каждая ось получала полный шаг, поэтому
     W+D давали √2 = 1,41 от прямой скорости, а W+D+E — √3 = 1,73: обход установки по диагонали
     шёл на 41% быстрее, чем вдоль, и «прицелиться» ходом было нельзя. Теперь длина вектора
     направления не больше единицы, и скорость не зависит от того, сколько клавиш нажато.
     СКОРОСТЬ СГЛАЖИВАЕТСЯ (правка фазы 22). Догоняющая камера (animate) сглаживает ПОЛОЖЕНИЕ с
     постоянной 22 мс, то есть практически мгновенно, — и старт с места, и остановка выглядели
     ударом: кадр за 22 мс переходил от нуля к полной скорости. Сглаживать нужно СКОРОСТЬ, а не
     положение: сами оси (dF, dR, …) подтягиваются к запрошенным с постоянной CAM_WALK_T, и
     разгон с торможением получаются симметричными.
     Величина выбега после отпускания клавиши равна v·T, и это ровно 1,2·d·0,1 = 0,12·d — при
     высоте кадра 0,828·d (обзор 45°) выбег составляет 14,5% кадра НА ЛЮБОМ ЗУМЕ: и у шва, где
     это 0,18 мм, и на полном отъезде, где 10,8 единицы. С Alt выбег 3,6% кадра (точная работа),
     с Shift — 43% (быстрый переход). Постоянная относительная величина — то, из-за чего движение
     ощущается одинаковым во всём диапазоне 1,5 мм…3 м.
     CAM_WALK_EPS обрубает бесконечный хвост экспоненты. Отсекать надо не по скорости, а по тому,
     сколько ПУТИ осталось: на пороге 10⁻³ от полной скорости остаток равен 10⁻³·v·T = 1,2·10⁻⁴·d,
     то есть 0,015% высоты кадра — при полотне высотой 700 px это десятая доля пикселя, и порог
     работает одинаково на любом зуме. Без обрубания camWalk
     шевелил бы запрошенное состояние вечно: каждый кадр пересчёт near, параллакса фона и
     матрицы вида ради нулевого смещения.
     dt зажат 0,1 с: после провала кадра ход не должен прыгать. */
  const CAM_WALK_T = 0.10, CAM_WALK_EPS = 1e-3;
  let wF=0, wR=0, wU=0, wY=0, wX=0;   // сглаженные оси: ход вперёд/вбок/вверх и поворот
  function camWalk(dt){
    /* Диалог мог открыться, когда клавиша уже была зажата: keydown его проверил, а нажатие
       осталось в camKeys. Гасим здесь — движение при этом не обрывается рывком, а затухает
       той же экспонентой, что при обычном отпускании. */
    if(camKeys.size && (camUiBusy()||typingTarget(document.activeElement))) camReleaseAll();
    let dF=0, dR=0, dU=0, dY=0, dX=0;
    if(camKeys.size){
      if(camKeys.has("KeyW")) dF += 1;
      if(camKeys.has("KeyS")) dF -= 1;
      if(camKeys.has("KeyD")) dR += 1;
      if(camKeys.has("KeyA")) dR -= 1;
      if(camKeys.has("KeyE")) dU += 1;
      if(camKeys.has("KeyQ")) dU -= 1;
      if(camKeys.has("ArrowRight")) dY += 1;
      if(camKeys.has("ArrowLeft"))  dY -= 1;
      if(camKeys.has("ArrowUp"))    dX += 1;
      if(camKeys.has("ArrowDown"))  dX -= 1;
      const lin = Math.hypot(dF, dR, dU);
      if(lin > 1){ dF /= lin; dR /= lin; dU /= lin; }
      const ang = Math.hypot(dY, dX);
      if(ang > 1){ dY /= ang; dX /= ang; }
    }
    const step = Math.min(0.1, dt);
    const a = 1 - Math.exp(-step/CAM_WALK_T);
    wF += (dF-wF)*a; wR += (dR-wR)*a; wU += (dU-wU)*a; wY += (dY-wY)*a; wX += (dX-wX)*a;
    if(Math.abs(wF) < CAM_WALK_EPS) wF = 0;
    if(Math.abs(wR) < CAM_WALK_EPS) wR = 0;
    if(Math.abs(wU) < CAM_WALK_EPS) wU = 0;
    if(Math.abs(wY) < CAM_WALK_EPS) wY = 0;
    if(Math.abs(wX) < CAM_WALK_EPS) wX = 0;
    if(!wF && !wR && !wU && !wY && !wX) return;
    const easeBefore = camEase;
    if(wY || wX){
      const w = 1.2*step*(camKeyFast ? 2 : 1)*(camKeyFine ? 0.3 : 1);   // рад/с
      /* Стрелки — поворот ГОЛОВЫ: рядом W/A/S/D, и пара «иду и смотрю по сторонам» имеет смысл
         только с фиксированной точкой стояния. Мышь при этом облетает цель — жесты намеренно
         разные (см. шапку блока камеры), а в адаптивном режиме camTurnHead сам передаёт облёту. */
      camTurnHead(wY*w, wX*w);
    }
    if(wF || wR || wU){
      const v = camDistWant*1.2*step*(camKeyFine ? 0.25 : (camKeyFast ? 3 : 1));
      camBasis();
      if(wF) camFly(-wF*v);                                   // camFly(+d) уводит назад, поэтому минус
      if(wR) camTargetWant.addScaledVector(_panR, -wR*v);     // _panR смотрит по экрану ВЛЕВО
      if(wU) camTargetWant.y += wU*v;
      limitPivot();
    }
    /* Постоянную сглаживания ход задаёт только пока клавиша ЗАЖАТА, а на затухающем хвосте
       возвращает как было: пользователь мог отпустить W и сразу нажать кнопку вида, а та просит
       CAM_EASE_JUMP — иначе перелёт отработал бы за 22 мс вместо 130, то есть скачком.
       Возврат нужен именно присваиванием: camTurnHead выше ставит CAM_EASE_DRAG сам (для мыши это
       правильно), и на хвосте это надо отменить. */
    camEase = camKeys.size ? CAM_EASE_DRAG : easeBefore;
  }

  const clock = new THREE.Clock();
  /* 1.41: идёт ли запуск — цикл ввода A (_qxInletAnim.t ≥ 0), цикл B/C (scene.state.t ≥ 0) или симуляция (15 с) */
  let opSpin = 0;
  function qxOperating(){
    if(window._qxInletAnim && window._qxInletAnim.t >= 0) return true;
    const sc = window.QXInlets && QXInlets.scene;
    if(sc && sc.state && sc.state.t >= 0) return true;
    return performance.now() < (window.__qxRunUntil || 0);
  }
  window._qx3d.operating = ()=>({on: qxOperating(), spin: opSpin});
  const previousEye=new THREE.Vector3(),previousLook=new THREE.Vector3();
  function animate(){
    if(disposed)return;
    raf=requestAnimationFrame(animate);
    const dt=clock.getDelta();
    if(rebuilding || ctxState.lost || document.hidden || container.clientWidth===0 || container.clientHeight===0){
      if(isDragging||isPanning||touchMode||camKeys.size||wF||wR||wU||wY||wX)camReleaseAll();
      if(!ctxState.lost&&graphics?.status().moving)graphics.restore();
      return;
    }
    const moving=rotY!==rotYWant || rotX!==rotXWant || camDist!==camDistWant ||
      !camTarget.equals(camTargetWant) || camKeys.size || wF || wR || wU || wY || wX || pivotFadeT>0;
    const playing=(animPlaying && (flightShown||quadConfig.visTraj)) ||
      (!window.QXInlets?.paused && (qxOperating() || opSpin>0));
    // Не гоняем всю инженерную геометрию на каждом кадре в покое.
    // Отложенное сохранение камеры работает и после остановки движения.
    const now=performance.now();
    if(!dirty && !hoverPending && !moving && !playing && !explodeActive() && !graphics?.needsFrame(now) && now-lastPaint<1000){
      camSaveTick();return;
    }
    lastPaint=now;dirty=false;

    /* ДОГОНЯЮЩАЯ КАМЕРА. Ввод (мышь, колесо, клавиши, кнопки видов) пишет только «желаемое»
       состояние — rotYWant/rotXWant/camTargetWant/camDistWant. Нарисованное состояние
       догоняет его здесь, экспоненциально, с постоянной времени camEase.
       Зачем разделение. Раньше ввод писал прямо в rotY/rotX/camTarget, а сглаживалась только
       дистанция. Пока кадры идут ровно, разницы не видно; но стоит частоте просесть (тяжёлая
       сцена, фоновая вкладка, слабая графика) — и mousemove начинает приходить пачками между
       кадрами, каждая пачка отрабатывается целиком, а нарисован только последний результат:
       вращение идёт скачками, панорама «дёргает». Это и есть «при лаге вообще ломается».
       Теперь пачка ввода складывается в желаемое состояние, а картинка едет к нему ровно,
       сколько бы кадров ни выпало.
       ease = 1 − exp(−dt/T) — единственная формула сглаживания, не зависящая от частоты
       кадров: за одинаковое ВРЕМЯ проходится одинаковая доля пути и на 30, и на 144 Гц.
       dt зажат сверху 0,1 с: после возврата из фоновой вкладки первый dt бывает секундами,
       и без зажима ease = 1 — камера телепортировалась бы (а с ней и весь смысл сглаживания).
       T разное по действию: 22 мс на перетаскивание (рука должна чувствовать прямую связь),
       55 мс на щелчок колеса, 130 мс на кнопку вида — там важнее показать дорогу.
       Пороги схлопывания нужны, чтобы состояния становились РАВНЫ, а не ползли к цели
       бесконечно малыми долями: иначе каждый кадр перестраивал бы near и параллакс фона.
       Порог по цели пропорционален дистанции (5·10⁻⁴ от неё) — на отъезде 90 это 0,45 мм,
       что меньше пикселя (кадр 746 мм на ~700 px даёт больше миллиметра на пиксель), вблизи
       0,15 — 0,8 мкм. */
    camWalk(dt);   // ход клавишами — тоже пишет только «желаемое» состояние, до догона
    // Не накапливаем много оборотов при долгом непрерывном вращении.
    if(Math.abs(rotX)>turn){const n=turn*Math.trunc(rotX/turn);rotX-=n;rotXWant-=n;}
    if(Math.abs(rotY)>turn){const n=turn*Math.trunc(rotY/turn);rotY-=n;rotYWant-=n;}
    const ease = 1 - Math.exp(-Math.min(0.1, dt)/camEase);
    if(rotY !== rotYWant || rotX !== rotXWant){
      if(Math.abs(rotYWant - rotY) < 2e-4 && Math.abs(rotXWant - rotX) < 2e-4){
        rotY = rotYWant; rotX = rotXWant;
      } else {
        rotY += (rotYWant - rotY)*ease;
        rotX += (rotXWant - rotX)*ease;
      }
    }
    if(!camTarget.equals(camTargetWant)){
      if(camTarget.distanceToSquared(camTargetWant) < Math.pow(camDist*5e-4, 2)) camTarget.copy(camTargetWant);
      else camTarget.lerp(camTargetWant, ease);
    }
    /* Дистанция интерполируется В ЛОГАРИФМЕ (умножением на ratio^ease), а не линейно: зум по
       природе относительный, и только так подъезд с 3 м и подъезд с 2 мм выглядят одинаково
       плавными. Порог 0,3% схлопывает остаток. */
    if(camDist !== camDistWant){
      const ratio = camDistWant/camDist;
      if(Math.abs(ratio-1) < 0.003) camDist = camDistWant;
      else camDist *= Math.pow(ratio, ease);
    }
    camSaveTick();   /* 1.41: запоминание доехавшей камеры */
    /* Наведение проверяется ДО пересчёта камеры: матрицы сейчас те, по которым нарисован
       кадр, который пользователь видит на экране, — курсор наведён именно на эту картинку. */
    updateHover();

    /* Анимация ввода пробы (универсальный испаритель): кювета опускается в шахту,
       печь пульсирует, пары уходят по каналу к натекателю. Работает только когда
       вкладка 3D видима — иначе цикл пуст и не тратит кадр. */
    if(!window.QXInlets?.paused){
      window.QXInlets?.scene?.tickVisual?.(dt);
      if(!window.QXInlets||QXInlets.mode==='A'){
        if(window._qxInletAnim)window.__qxInletUpdate?.(dt);
      }else QXInlets.scene?.tick(dt);
    }
    /* Подписи чертёжных размеров следуют за камерой того же кадра */
    updateDimLabels();

    aimCamera();
    camera.updateMatrixWorld();
    updateLabels(Math.min(0.1, dt));   /* выноски деталей разнесённой сборки (1.43) */
    /* Плоскость ближнего отсечения следует за дистанцией до цели. Постоянные 0,1 (=1 мм)
       не давали подъехать к детали ближе, чем на миллиметр: всё внутри 1 мм от камеры
       исчезало. Держим near ≈ 2% дистанции, не меньше 0,004 (=0,04 мм) и не больше 2 (=20 мм:
       на полном отъезде камера в 900 мм от сборки, срезать ей нечего).
       Верхний предел раньше был 0,25 — и это давало z-конфликт именно на отъезде, третью из
       причин «неуправляемости»: разрешение буфера глубины dz ≈ z²/(near·2²⁴), при z=90 и
       near=0,25 это 1,9·10⁻³ единицы (19 мкм) против 0,005 (50 мкм) расхождения соседних
       поверхностей (правило 20) — запас всего 2,6 градации, поверхности мешались. С near=1,8
       получается 2,7·10⁻⁴ (2,7 мкм) — запас 18-кратный. На рабочем поводке 15 near=0,3 и
       dz=4,5·10⁻⁵ (0,45 мкм), запас 110-кратный.
       Плата за пропорцию — обратная сторона: на подлёте вплотную (near=0,004) точность по z
       для геометрии дальше ~20 единиц от камеры теряется. Но там в кадре только осматриваемый
       узел, дальний план и без того вне поля зрения.
       Гистерезис 8% нужен, чтобы не перестраивать матрицу проекции в каждом кадре. */
    const nearWant = .003; // 0.03 mm; не отсекаем внутренности при пролёте W/S.
    if(Math.abs(nearWant - camera.near) > camera.near*0.08){
      camera.near = nearWant;
      camera.updateProjectionMatrix();
    }

    pivotDot.position.copy(camTarget);
    pivotDot.scale.setScalar(camDist*0.03);
    if(pivotFadeT>0){
      pivotFadeT = Math.max(0, pivotFadeT - dt*1.6);
      pivotMat.opacity = pivotFadeT*0.85;
    }
    // Маркер центра вращения не участвует в затенении и экспорте кадра.
    pivotDot.visible=pivotFadeT>0 && !shotPending;

    /* Стержни квадруполя: УБРАНА пульсация emissive по фазе ВЧ. Пульс
       0.2+0.25·|cos| на частоте смены кадров читался как МЕРЦАНИЕ стержней
       (по замечанию). ВЧ-напряжение — свойство поля, а не подсветки металла:
       стержни теперь светятся ровно (лёгкая эмиссия тона Au задана материалом). */
    rodMeshes.forEach(r=> { if(r.material.emissiveIntensity !== 0.06) r.material.emissiveIntensity = 0.06; });
    /* 1.41: РОТОРЫ ТОЛЬКО В РАБОТЕ. До 1.41 ротор основного ТМН, механизм MVP 015-2 и вентилятор ВЧ-отсека блока
       крутились всё время, пока открыта сцена. Теперь они работают, пока идёт запуск: учебный цикл ввода A/B/C
       или «Запустить симуляцию» (15 с, window.__qxRunUntil). Разгон — с постоянной времени 1,6 с, выбег после
       остановки — 3,2 с (ротор ТМН останавливается не сразу); множитель opSpin общий для трёх узлов. Роторы модулей
       B/C (HiPace 80, nXDS) разгоняются так же — в tickVisual модуля. Скорости условные, без стробоскопии. */
    { const on = qxOperating(), k = 1 - Math.exp(-Math.min(0.1, dt)/(on ? 1.6 : 3.2));
      opSpin += ((on ? 1 : 0) - opSpin)*k; if(!on && opSpin < 2e-3) opSpin = 0;
      const sdt = Math.min(0.1, dt)*opSpin;
      if(sdt > 0){
        if(window._qxTmpRotor && window._qxTmpRotor.parent) window._qxTmpRotor.rotation.y = (window._qxTmpRotor.rotation.y + sdt*3.6) % (Math.PI*2);
        if(window._qxBackingPump && window._qxBackingPump.root.parent) window._qxBackingPump.step(sdt);   /* вал, вентилятор, эксцентрик и шатуны MVP */
        if(window._qxCabinetFan && window._qxCabinetFan.parent) window._qxCabinetFan.rotation.z = (window._qxCabinetFan.rotation.z + sdt*9.0) % (Math.PI*2);
      } }

    if(flightShown)fadeNearRods();
    if(traj&&animPlaying&&(flightShown||quadConfig.visTraj)){
      animT=Math.min(1,animT+Math.min(dt,.12)/animDuration);
      if(animT>=1)animPlaying=false;
      const end=flightShown?meter.steps():traj.points.length-1;
      paintFlight(Math.floor(animT*end));
    }
    const travelled=frameCount>0&&(!camera.position.equals(previousEye)||!camTarget.equals(previousLook));
    if(shotPending)graphics?.restore();
    else graphics?.tick(now,travelled);
    // После одиночной смены ракурса нужен полный кадр даже в ручном режиме.
    if(travelled||moving)dirty=true;
    previousEye.copy(camera.position);previousLook.copy(camTarget);
    frameCount++;
    serviceLight.visible=!!wiringInspector?.active();
    if(serviceLight.visible){
      // При взгляде по нормали блик от осевого света закрывал штриховку.
      // Для разреза направляем свет сбоку в координатах камеры.
      if(wiringInspector.cutActive())serviceLight.position.set(.46,.62,1).applyQuaternion(camera.quaternion).add(camTarget);
      else serviceLight.position.copy(camera.position);
      serviceLight.target.position.copy(camTarget);
      serviceLight.target.updateMatrixWorld();
    }
    if(!drawing || opSpin>0 || qxOperating() || explodeActive() || wiringInspector?.active() || inspectionSnapshot)
      renderer.shadowMap.needsUpdate=true;
    const walking=!shotPending&&(!!moving||travelled);
    const catcher=hall?.catcher.material;
    try{
      drawing?.begin(camera,walking);
      orbital?.begin(walking && profile.auto && graphics?.status().adaptive);
      if(contact){
        contact.begin(camera,shotPending || (!walking && !graphics?.status().moving && !playing && !explodeActive()));
        if(catcher)catcher.depthWrite=contact.active();
      }
      if(hall && scene3dBgId!=="basic")hall.paint(renderer,camera,scene,explodeState?.t||0,!!inspectionSnapshot);
      else renderer.render(scene,camera);
    }finally{
      drawing?.end();
      if(contact){
        if(catcher)catcher.depthWrite=false;
        contact.end();
      }
      orbital?.end();
    }
    if(shotPending)saveFrame();
  }
  function onResize(){
    if(disposed||rebuilding) return;
    const w = container.clientWidth, h = container.clientHeight;
    if(w===0||h===0) return;
    // При изменении пропорций снова вписываем только общий вид. Сохраняем приближение детали.
    let overview=false;
    if(Math.abs(camera.aspect-w/h)>.001 && !camAdaptive){
      const {pts,box}=scenePoints();
      if(pts.length){
        const center=box.getCenter(new THREE.Vector3());
        overview=center.distanceToSquared(camTargetWant)<.01 &&
          Math.abs(fitDistance(pts,center,rotYWant,rotXWant)-camDistWant)<.1;
      }
    }
    camera.aspect = w/h; camera.updateProjectionMatrix();
    if(wiringInspector?.active())wiringInspector.resize();
    else if(overview)viewFit(rotYWant,rotXWant,false);
    if(graphics)graphics.resize(w,h);
    else renderer.setSize(w,h);
    dirty=true;
  }
  listen(window, "resize", onResize);
  // T40: контейнер меняет размер и без resize окна (переключение вкладок, изменение панелей) —
  // наблюдаем за ним напрямую, иначе канвас остаётся старого размера и картинка обрезается по краю
  if(typeof ResizeObserver === "function"){
    ro = new ResizeObserver(()=> onResize());
    ro.observe(container);
  }
  

  let basicBgColor = themeColor("--scene-bg") || "#0b0f14";
  function setSceneBg(id){
    const item=SCENE_BG_LIST.find(entry=>entry.id===id) || SCENE_BG_LIST[2];
    scene3dBgId=item.id;
    if(item.id!=="basic" && window.QXHangar && !hall){
      try{
        hall=window.QXHangar(THREE,perf.perfMode,profile);
        hall.fit(assemblyGroup,window.QXGroundBounds);
        scene.add(hall.catcher);
      }catch(error){
        console.error("Не удалось создать 3D-ангар",error);
        hall?.dispose();hall=null;
        scene3dBgId="basic";
        showToast("Ангар недоступен. Включена координатная сетка.","error");
      }
    }
    const enabled=!!hall && scene3dBgId!=="basic";
    const night=enabled && scene3dBgId==="night";
    shopLight.value=enabled?(night ? .67 : 1):.37;
    if(enabled)hall.setNight(night);
    bindEnvironment(enabled?hall.reflection(renderer):null);
    if(hall) hall.catcher.visible=enabled && renderer.shadowMap.enabled;
    groundGrid.visible=!enabled;
    scene.background=enabled ? null : new THREE.Color(basicBgColor);
    if(window.QXHangar) {
      dl.color.setHex(night ? 0xffdbad : enabled ? 0xfff3de : 0xffffff);
      dl.intensity=enabled ? .96 : .9;
      dl2.color.setHex(enabled?0xb2dbff:0x8899ff);
      dl2.intensity=night ? .56 : enabled ? .36 : .35;
    }
    dirty=true;
    bgMarkActive();
  }
  window._qx3d.environmentState=()=>({mode:scene3dBgId,grid:groundGrid.visible,
    frames:frameCount,disposed,...(hall?.stats()||{})});

  /* ---- кнопка «Фон» и её меню в панели инструментов 3D-вкладки ---- */
  const bgWrap = document.getElementById("bgPick");
  const bgBtn = document.getElementById("bgPickBtn");
  const bgMenu = document.getElementById("bgPickMenu");
  function bgCloseMenu(){
    if(!bgWrap) return;
    bgWrap.classList.remove("open");
    if(bgBtn) bgBtn.setAttribute("aria-expanded", "false");
  }
  function bgMarkActive(){
    if(bgMenu) bgMenu.querySelectorAll("button[data-bg]").forEach(function(b){
      const on = b.dataset.bg === scene3dBgId;
      b.classList.toggle("sel", on);
      b.setAttribute("aria-checked", on ? "true" : "false");
    });
    if(bgBtn) bgBtn.classList.toggle("active", scene3dBgId !== "basic");
  }
  if(bgWrap && bgBtn && bgMenu){
    /* Пункты меню строятся в DOM (а не заданы в html), чтобы их подхватил MutationObserver
       локализации: русские подписи есть в словаре, английские подставляются автоматически. */
    bgMenu.innerHTML = "";
    SCENE_BG_LIST.forEach(function(item){
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "menuitemradio");
      b.dataset.bg = item.id;
      const tick = document.createElement("span");
      tick.className = "tick";
      tick.textContent = "✓";
      b.appendChild(tick);
      b.appendChild(document.createTextNode(item.label));
      b.onclick = function(){ bgCloseMenu(); setSceneBg(item.id); bgBtn.focus(); };
      bgMenu.appendChild(b);
    });
    /* onclick вместо addEventListener: сцена пересоздаётся (reinit3D при смене настроек
       качества), а кнопка живёт вне канваса — присваивание не копит обработчики. */
    bgBtn.onclick = function(ev){
      ev.stopPropagation();
      const open = !bgWrap.classList.contains("open");
      /* ИСПРАВЛЕНО: закрываем меню «Печь» тем же механизмом — класс .open
         на обёртке (не style.display), иначе шеврон «Печи» оставался бы
         повёрнутым при закрытии через «Фон». */
      document.querySelectorAll(".viz3d-bgpick").forEach(w=>{
        if(w !== bgWrap){
          w.classList.remove("open");
          const b = w.querySelector("button[aria-expanded]");
          if(b) b.setAttribute("aria-expanded", "false");
        }
      });
      bgWrap.classList.toggle("open", open);
      bgBtn.setAttribute("aria-expanded", open ? "true" : "false");
      if(open)bgMenu.querySelector(".sel")?.focus();
    };
    bgWrap.onkeydown = ev=>{
      if(!bgWrap.classList.contains("open"))return;
      if(ev.key==="Escape"){bgCloseMenu();bgBtn.focus();return;}
      if(ev.key==="Tab"){bgCloseMenu();return;}
      const items=Array.from(bgMenu.querySelectorAll("button"));
      const at=items.indexOf(document.activeElement);
      const to={ArrowUp:(at+items.length-1)%items.length,ArrowDown:(at+1)%items.length,Home:0,End:items.length-1}[ev.key];
      if(to!==undefined){ev.preventDefault();ev.stopPropagation();items[to].focus();}
    };
    {
      listen(document, "click", function(ev){
        if(!bgWrap.contains(ev.target)) bgCloseMenu();
      });
      listen(document, "keydown", function(ev){
        if(ev.key === "Escape") bgCloseMenu();
      });
    }
  }
  setSceneBg(scene3dBgId);
  animate();

  function setBackground(colorStr){
    dirty=true;
    basicBgColor = colorStr || basicBgColor;
    if(scene3dBgId !== "basic") return;
    try{ scene.background = new THREE.Color(basicBgColor); }catch(e){}
  }
  /* Тоже вызывается из applyTheme(): перекрашивает те элементы сцены, которые повторяют
     акцент интерфейса (--amber: янтарь в тёмной теме, синий в светлой). Сцена при смене темы
     НЕ пересоздаётся, поэтому материалы правим на месте. Таких элементов два: метка центра
     вращения и сетка пола (её цвет выводится и из акцента, и из --scene-bg, поэтому
     пересчитывать её надо в любом случае). Подсветка узла
     при наведении и без того синяя (0x3b7fd4), а раскалённые катоды и нити намеренно остаются
     оранжевыми в любой теме — это цвет нагретого металла, а не цвет темы. */
  function setAccent(){
    SEL_COLOR = accentHex();
    pivotMat.color.setHex(SEL_COLOR);
    paintGround();
  }
  /* 1.42: плотность пикселей меняется на лету — WebGL-контекст пересоздавать не нужно */
  function setPixelRatio(v){if(!graphics)renderer.setPixelRatio(v);onResize();dirty=true;}
  function dispose(){
    if(disposed)return;
    disposed=true;
    releaseShot();
    orbital?.dispose();contact?.dispose();
    drawing?.dispose();drawing=null;
    if(!wiringInspector?.active() && !inspectionSnapshot)camStoreWrite(window.QXInlets?.mode||"A",camState());
    cancelAnimationFrame(raf);
    ro?.disconnect();
    for(const remove of unbind)remove();
    bgCloseMenu();
    wallControl.oninput=null;
    document.getElementById('detectorShellVisible').onchange=null;
    for(const button of [bgBtn,camModeBtn,eduModeBtn,hintToggle,document.getElementById('furnacePickBtn')]){
      if(button)button.onclick=null;
    }
    bgWrap.onkeydown=null;
    bgMenu.replaceChildren();
    document.getElementById("furnacePickMenu")?.replaceChildren();
    hintBody?.querySelectorAll(".hint-corner").forEach(c=>c.remove());
    partTooltip.remove(); labelsHost.remove(); hidePartDims();
    // Снимаем и освобождаем временный разрез до обхода ресурсов исходной сцены.
    wiringInspector?.restore(false);
    window.QXInlets?.stop();
    if(window.QXInlets)window.QXInlets.scene=null;
    window._qx3d=null;
    for(const key of ["_qxInletAnim","_qxInletFurnace","__qxInletUpdate","__qxPlayInlet","_qxBackingPump","_qxCabinetFan","_qxTmpRotor"])window[key]=null;
    const resources=new Set([studio,metalNoiseTex,castGrain,moldedGrain,idTarget,dl.shadow.map,...idMats.values()]);
    scene.traverse(o=>{
      resources.add(o.geometry);
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(!m)continue;
        resources.add(m);
        for(const v of Object.values(m))if(v?.isTexture&&v!==studioEnvMap)resources.add(v);
      }
    });
    for(const r of resources)r?.dispose?.();
    hall?.dispose();
    renderer.dispose();
    if(!ctxState.lost)renderer.forceContextLoss();
    renderer.domElement.remove();
  }
  return {onResize, setShadowsEnabled, setBackground, setSceneBg, setAccent, setPixelRatio,selectProfile:graphics?.select,dispose};
}

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/assembly.js");