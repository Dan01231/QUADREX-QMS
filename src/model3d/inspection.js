/* QUADREX-QMS. Осмотр реальных деталей сборки, без дублирующей демонстрационной сцены.
   Фильтр изоляции временный. Его камера, скрытые корпуса и провода не пишутся в сеанс. */
QXConnections.inspector=function({api,listen,identify,resetHighlight,cut,explode,markDirty}){
  const selector=document.getElementById('wiringView'),note=document.getElementById('wiringNote');
  const toggle=document.getElementById('wiringOnly'),options=document.getElementById('wiringOptions');
  const bare=document.getElementById('panelBare');
  const heInput=document.getElementById('heNeedleStep'),heControl=document.getElementById('heNeedleControl');
  const entries=[
    {id:'rf',name:'ВЧ-генератор',parts:['generator'],angle:[.23,1.02],
      keep:o=>o.userData.circuit!=='switch',
      text:'Шлейф ЖКИ, кнопки, вентилятор и сигнальные кабели подключены к плате. Четыре выхода расположены у задней панели.'},
    {id:'feeders',name:'Четыре ВЧ-фидера',parts:['cable','generator'],angle:[.45,.74],
      keep:(o,p,f)=>o.userData.circuit==='feeders'||/^(rfThroughPin|rfBulkheadPin|rfConnector|rfSocket|rfOutputConnector|rfCoaxLead|rfCoaxTerminal)/.test(f),
      text:'Четыре изолированных провода связывают плату генератора с гермовводом. У каждого провода свой разъём на панели.'},
    {id:'rods',name:'ВЧ-ввод и хомуты стержней',parts:['cable'],angle:[-.34,.21],only:'rods',
      ghost:/^rfThroughCeramic$/,extra:/^rfOuterBush$/,
      text:'В керамике проходят четыре сквозных штыря. Каждый соединён с отдельным хомутом. Стержни сняты, чтобы были видны отверстия колец.'},
    {id:'flight',name:'Пролёт между стержнями',parts:['rod'],angle:[-2.28,.45],mechanical:true,
      keep:o=>o.userData.phase==='X'||o.userData.phase==='Y',
      text:'Ближние стержни полупрозрачны. Кольцо отмечает сечение фильтра. На виде с торца показан след за два последних периода ВЧ. В режиме пучка видны ионы, дошедшие до этого сечения.'},
    {id:'control',name:'Шкаф и блокировки',parts:['inletController','generator','electricalCabinet'],angle:[-.7,.84],
      keep:(o,p,f)=>(p==='inletController'&&f!=='temperatureControllerCable')||o.userData.circuit==='switch'||o.userData.circuit==='earth'||/^(acInputBlade|electricalAcInput|cabinetMainSwitch|shieldGrommet)/.test(f),
      text:'Два жгута проходят через втулки разделительного экрана. У нижней платы видны цепи кнопок, лампы нагрева и ограничителя.'},
    {id:'panel',name:'Лицевая панель и приборы',parts:['inletController','generator','electricalCabinet'],angle:[1.46,.035],mechanical:true,
      focusFeature:'electricalFrontPanel',
      keep:(o,p,f)=>!!o.userData.panelControl||f==='electricalFrontPanel'||o.userData.circuit==='regulator'||
        /^(rfDisplaySocket|rfDisplayEyelet|rfLampLug|rfDisplayTerminal|rfKeyLug|switchBlade|switchLug|heaterIndicatorLug)$/.test(f),
      text:'Наведите указатель на прибор, чтобы узнать размер выреза. Поверните панель клеммами к себе или снимите приборы, чтобы рассмотреть все 12 отверстий.'},
    {id:'earth',name:'Клемма заземления шкафа',parts:['electricalCabinet','inletController','mainsCable'],angle:[-.29,.29],
      ghost:/^electricalRearPanel$/,focusFeature:'cabinetEarthStud',
      keep:(o,p,f)=>o.userData.circuit==='earth'||o.userData.chassis||/^(electricalRearPanel|(?:chassisBond|pumpCaseBond)(?:Insulation)?)$/.test(f),
      text:'Сквозная шпилька соединяет наружный зажим с внутренним наконечником. Через полупрозрачную панель видны шайбы и два провода к сетевому вводу и розетке насоса.'},
    {id:'serial',name:'Разъём ДУ и плата',parts:['electricalCabinet','generator'],angle:[-.82,.24],
      ghost:/^electricalRearPanel$/,focusFeature:'rfComFlange',
      keep:(o,p,f)=>/^(electricalRearPanel|rfCom|rfSerial)/.test(f),
      text:'Девять гнёзд соединены с платой. Две полые стойки по краям проходят хвостовиками через фланец и заднюю панель. Поверните разъём, чтобы увидеть буртики с обратной стороны.'},
    {id:'pg7',name:'Кабельные вводы PG7',parts:['inletController'],angle:[-1.22,.27],
      ghost:/^thermalCableCap$/,focusFeature:'thermalCableGland',mechanical:true,
      keep:o=>o.userData.glandPort!=null||o.userData.circuit==='harness'||o.userData.feature==='thermalJumper',
      text:()=>window.QXInlets?.mode==='A'?
        'Чёрный и красный кабели питают нагреватель. В зелёном проходит пара термопары. Под прозрачными гайками видны манжеты вокруг оболочек.':
        'Жгуты нагрева и термопары ввода A сняты. Голубые заглушки занимают три канала в манжетах. Со стороны шкафа остались наконечники и перемычки.'},
    {id:'supply',name:'Блок питания 24 В',parts:['inletController'],angle:[.45,1.06],only:'supply',remove:/^supplyCover$/,
      text:'Снята вентилируемая крышка. Выводы клемм проходят через изоляторы к плате с трансформатором и радиатором.'},
    {id:'filter',name:'Сетевой фильтр',parts:['inletController'],only:'lineFilter',angle:[-.49,1.10],remove:/^filter(Cover|Wall)$/,
      text:'Две обмотки охватывают общий магнитопровод. Каждая проходит от входной клеммы к выходной через отдельные изоляторы.'},
    {id:'relays',name:'Реле блокировок',parts:['inletController'],angle:[.47,.92],only:'interlock',remove:/^(interlockRelay|relayHood)$/,
      text:'Под снятыми кожухами видны сердечники катушек, якоря и контактные группы. Снизу расположены выводы на плату.'},
    {id:'ssr',name:'Реле нагрева',parts:['inletController'],angle:[.54,.97],only:'relay',extra:/^ssrClampHead$/,remove:/^(ssrCover|ssrWall)$/,
      text:'Четыре клеммы связаны с силовой и управляющей частями модуля. Внизу видна керамическая подложка.'},
    {id:'regulator',name:'Терморегулятор',parts:['inletController'],angle:[-.38,.87],only:'regulator',remove:/^(temperatureControllerBody|regulatorSide)$/,
      text:'Два ряда клемм соединены с платой. Справа находится плата двух индикаторов с угловым разъёмом.'},
    {id:'drive',name:'Привод насоса TC 110',parts:['turbo'],angle:[-2.68,.83],only:'drive',
      extra:/^turbo(Motor(Winding|Stator)|ConnectorX3|PvCan|Led)/,
      remove:/^(turboControllerTC110|tcCover|tcBase|turboControllerCoverSocket)$/,
      text:'Под крышкой видны выводы X3 и PV.can. Три жилы проходят через герметичный ввод к неподвижной обмотке.'},
    {id:'standPower',name:'Кабель питания стенда',parts:['mainsCable'],only:'standPower',angle:[-.29,.66],remove:/^(standBoxCover|standBoxHead|mainsPlugC13|mainsPlugC13Grip)$/,
      text:'Три жилы идут от коробки на раме к вилке шкафа. Вилка показана без наружной оболочки. Щёлкните «Только проводка и контакты», чтобы убрать оболочку кабеля.'},
    {id:'standBox',name:'Коробка питания на раме',parts:['mainsCable'],only:'standPower',angle:[1.96,.37],remove:/^(standMainsCable|mainsPlug|standBox(Cover|Head|Thread|Roof))/,
      text:'В нижней стенке видна втулка ввода. Над ней расположены три вывода колодки. Пара проводников соединяет плату с индикатором крышки.'},
    {id:'inletFeed',name:'Ввод шкафа и предохранитель',parts:['electricalCabinet','mainsCable'],angle:[-.31,.38],keep:(o,p,f)=>o.userData.circuit==='inletFeed'||/^mainsPlugC13(Contact|Collar)$/.test(f),remove:/^(inputCase|fuseDrawerGrip)$/,
      text:'Ввод проходит через вырез задней панели. Внутри кассеты видны плавкая вставка между двумя колпачками и три вывода к фильтру и корпусу.'},
    {id:'pumpCord',name:'Шнур насоса MVP',parts:['mainsCable','inletController','backing','electricalCabinet'],angle:[.35,.61],keep:(o,p,f)=>o.userData.circuit==='pumpCord'||/^(mvpBlade|groundTerminal)$/.test(f),remove:/^(pumpCordPlugC14|pumpPlugC13|pumpPlugLockingPlate|pumpOutletBody)$/,
      text:'Три жилы проходят под разгрузочными втулками обеих вилок. У розетки шкафа виден отдельный провод клеммы корпуса.'},
    {id:'backing',name:'Коробка MVP 015-2',parts:['backing'],angle:[-.62,.89],only:'backing',extra:/^motorStatorTerminalEnd$/,
      remove:/^(pumpTerminalBox|pumpCorner|mvpCoverPillar|mvpScrewThread|mvpSwitchWalls)$/,
      text:'Выводы двигателя идут от обмотки в клеммную коробку. В ней видны колодка, держатель вставки, селектор и выключатель.'},
    {id:'gauge',name:'Вакуумметр PKR 251',parts:['gauge'],angle:[-.35,.34],only:'gauge',
      remove:/^(pkrPermanentMagnet|pkrChamber|pkrPole|pkrSocketWall|pkrSocketCheek|pkrPiraniShield)$/,
      text:'В центре головки расположены анод и нить Пирани. Над ними видны платы, межплатные контакты и кабельный разъём GO 6.'},
    {id:'source',name:'Электроды источника',ghost:/^(feedInsulator|feedCableBoot|repellerBush|repellerSleeve)$/,parts:['hvFeed','filamentFeed','anodeFeed','lensFeed','repeller','filament','anode','sourceWire','skimmer','lens'],angle:[1.35,.38],
      keep:(o,p)=>p!=='hvFeed'||new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).z<0,
      text:window.QXInlets?.mode==='C'?'В режиме C остаются вывод среднего электрода линзы и скиммер. Вводы накала и анода закрыты заглушками.':'Открыты вводы, нить катода, анодная сетка, отражатель, скиммер и вывод линзы.'},
    {id:'detector',name:'Детектор и ВЭУ',ghost:/^(bncBarrel|bncNut|feedInsulator|feedCableBoot)$/,parts:['detectorConnector','detectorWire','dynode','semFunnel','semChannel','sem','hvFeed'],angle:[1.2,.18],
      keep:(o,p)=>p!=='hvFeed'||new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).z>0,
      text:'Снята стенка камеры. Видны динод, вход умножителя, выводы смещения и съёма сигнала.'},
    {id:'bnc',name:'Сигнальный ввод BNC в разрезе',parts:['detectorConnector'],angle:[.42,.23],mechanical:true,section:true,
      keep:(o,p,f)=>/^bnc/.test(f),
      text:'Золотистый штырь передаёт сигнал от коллектора к гнезду. Светлая керамика отделяет его от металлического корпуса. У шейки два раздельных пояска припоя.'},
    {id:'moduleDrive',name:'Привод насоса ввода',parts:['bcTurbo','bcTurboMotor'],angle:[2.84,.34],only:'moduleDrive',
      extra:/^turbo(Motor(Winding|Stator)|ConnectorX3|PvCan|Led)/,
      remove:/^(turboControllerTC110|tcCover|tcBase|turboControllerCoverSocket)$/,
      text:'Электроника дополнительного насоса связана со статором тем же вводом, что и на основном насосе.'},
    {id:'scroll',name:'Контроллер nXDS6i',parts:['bcRough'],angle:[1.12,.39],only:'scroll',extra:/^nxds(PowerBlade|UsbTongue|LogicSocket|KeyCap|KeyBezel|LightPipe|LightSeat)$/,
      text:'Пять клавиш опираются на выключатели. Восемь световодов ведут к плате индикации. Наведите указатель на клавишу или индикатор в режиме «Обучение».'},
    {id:'oven',name:'Спираль печи зонда B',parts:['bHeater','bHeaterFeed'],angle:[.95,.50],
      text:'Оба конца спирали на керамической втулке подведены к отдельным контактам. Ось остаётся свободной для хода кюветы.'},
    {id:'stepper',name:'Двигатель дозатора C',parts:['cLiquidPump'],angle:[-.82,.54],only:'stepper',remove:/^step(FrontCover|RearCover|Stator|HeaderSkirt|FluxRing)$/,
      text:'Видны восемь обмоток, плата с выводами и четырёхконтактная колодка. Магнит и вал вращаются вместе с ходовым винтом.'},
    {id:'hv',name:'Блок питания MPS и плата C',parts:['cHighVoltage','cEmitter'],angle:[.55,1.04],remove:/^hv(Cover|CoverHead|CoverScrew|CabinetWarningLabel|ModuleCover|ModuleTypeLabel|FrontWall|SideWall)$/,
      text:'Сняты крышки шкафа и модуля. Видны разъём управления, залитый преобразователь и кабель от платы ограничения до головки.'},
    {id:'head',name:'Головка ESI / APCI в разрезе',parts:['cEmitter','cShroud'],angle:[1.12,.57],only:'nozzle',extra:/^(headFeedInsulator|emitterN2Inlet)$/,remove:/^cEmitterCeramic$/,
      text:'В ESI контакт подведён к трубке эмиттера, в APCI — к игле. Керамическая втулка эмиттера скрыта для осмотра.'},
    {id:'nitrogen',name:'Вентиль и редуктор N₂ в разрезе',parts:['cN2Valve','cN2Regulator','cN2'],angle:[.035,.035],mechanical:true,section:true,
      keep:o=>!!o.userData.n2Section,
      text:()=>window.I18N?.lang==='en'?
        'Gas rises from the lower left and flows right through the open valve. After the white seat it exits below. The orange diaphragm separates gas and spring. Internal profiles are schematic.':
        'Азот идёт снизу слева через открытый вентиль вправо. После белого седла газ выходит вниз. Оранжевая мембрана отделяет газ от пружины. Внутренние размеры условны.'},
    {id:'capillary',name:'Капилляр и выходное сопло C',parts:['cCapillary','cCapillarySeal'],angle:[-1.29,.25],mechanical:true,section:true,
      keep:o=>o.userData.section==='capillary',
      text:()=>{
        const en=window.I18N?.lang==='en',mm=QXInlets.scene.column.diameterMm.toFixed(2);
        return en?'Outlet section. The turquoise quartz tube has a '+mm+' mm bore and a 0.375 mm OD. The dark graphite ferrule seals it against the steel sleeve.':
          'Разрез выходного конца. Бирюзовым выделен кварц. Канал Ø'+mm.replace('.',',')+' мм, снаружи Ø0,375 мм. Тёмная графитовая феррула обжимает трубку в стальной гильзе.';
      }},
    {id:'skimmer',name:'Скиммер и посадочный бурт C',parts:['cSkimmer1'],angle:[-2.12,.24],mechanical:true,section:true,focusFeature:'skimmerCone',
      keep:o=>o.userData.section==='skimmer',
      text:'Отверстие Ø0,20 мм обращено к капилляру. Конус выступает на 7,5 мм. Бурт Ø12,4 мм входит в расточку перегородки между ступенями откачки.'},
    {id:'optics',name:'Контакты трёх линз C',parts:['cOptics'],angle:[1.03,.29],
      text:'У каждой линзы свой вывод через керамический изолятор. Первый отвод огибает хомут опоры камеры.'},
    {id:'gate',name:'Концевики затвора B',parts:['bGate'],angle:[-.48,.18],only:'gateIO',ghost:/^gate(ActuatorCylinder|ActuatorBase|PositionIndicator)$/,remove:/^gateSensorLid$/,extra:/^actuatorPiston$/,
      text:'Две пары проводов от датчиков крайних положений проходят по пазу к плате семиконтактного разъёма. Внизу виден штуцер пневмопривода.'},
    {id:'highGate',name:'Затвор откачки B',parts:['bHighVacGate'],angle:[.88,.385],only:'gateIO',ghost:/^gate(ActuatorCylinder|ActuatorBase|PositionIndicator)$/,remove:/^gateSensorLid$/,extra:/^actuatorPiston$/,
      text:'Второй затвор стоит на ветви откачки. Сигналы крайних положений проходят через плату к контактам разъёма.'},
    {id:'pilot',name:'Пилотный клапан B',parts:['bRoughValve'],angle:[.89,.55],ghost:/^roughValve(Actuator|Pilot|Coil)$/,only:'pilot',extra:/^roughValve(Stem|Plate|CableGland)$/,
      text:'Кабельный ввод и катушка соединены двумя жилами. В центре привода видны шток с поршнем и возвратная пружина.'},
    {id:'cartridge',name:'Патронный нагреватель A',parts:['evaporationFurnace'],only:'cartridge',angle:[1.28,.45],remove:/^(heaterCan|heaterSocket|heaterSocketCollar|heaterPlug)$/,
      text:'Внутри патрона видна нихромовая спираль. Обратная жила проходит в канале керамики. Обе жилы заканчиваются на штырях разъёма.'},
    {id:'thermocouple',name:'Горячий спай термопары A',parts:['evaporationFurnace'],only:'thermocouple',angle:[.72,.39],remove:/^thermocouple(SheathBend|GlandBody|Nut|GlandShank|TransitionSleeve|Insulator|Shrink|Tip)$/,
      text:'У глухого конца гильзы два термоэлектрода соединены в горячий спай. На другом конце у них отдельные обжимы для компенсационного кабеля.'},
    {id:'gaugeDrive',mode:'A',name:'Механизм манометра He',parts:['gasRegGauge'],angle:[.145,.057],mechanical:true,section:true,
      keep:o=>!!o.userData.heGauge,text:gaugeNote},
    {id:'helium',mode:'A',name:'Игла дозатора гелия A',parts:['gasBottle'],angle:[.024,.026],mechanical:true,section:true,
      keep:o=>!!o.userData.heMeterSection,
      text:()=>window.I18N?.lang==='en'?
        'Helium enters on the right below the seat. Lift the gold needle to widen the gap. The flow setting stays unchanged.':
        'Гелий входит справа под седло. Поднимите золотистую иглу, чтобы расширить зазор. Настройка расхода сохранится.'},
    {id:'thermal',mode:'A',name:'Кабели ввода A',parts:['inletController','evaporationFurnace'],angle:[.72,.88],keep:o=>['cartridge','thermocouple','thermal','harness','regulator'].includes(o.userData.circuit)&&!/^temperatureControllerBody$/.test(o.userData.feature),
      text:'Две жилы питания и компенсационная пара проходят через три ввода PG7. Внутри шкафа пара расходится на два контакта регулятора.'},
    {id:'trace',name:'Обогрев перехода A',parts:['transferLine'],angle:[-.57,.74],remove:/^transfer(Insulation|Sheath|Boot|Sleeve|Tube)|^traceTerminal(Cover|Wall|Deck)|^hotValve(TypeLabel|FlowLabel)/,
      text:'Под кожухами видны две обмотки. Обе выведены на колодку у клапана. Сверху к приводу подходит отдельная пневмолиния.'},
    {id:'cell',mechanical:true,name:'Держатель мишени D',parts:['dSeat','dTarget'],angle:[-.37,.425],remove:/^(loadLid|captiveKnob|captiveStem|lidSeal|beamEnclosure|windowSeat)$/,
      text:'Штифты входят в отверстия основания. Пружины и направляющие удерживают мишень по краям.'},
    {id:'port',name:'Окно и канал отбора D',mechanical:true,parts:['dSeat','dTarget','dOptics','dTransfer','dCell'],angle:[-.79,.94],remove:/^beamEnclosure$/,ghost:/^cellBody$/,
      text:'Снята защитная трубка. Видны кварцевое окно с кольцом припоя, центрирующие втулки и переход к капилляру.'},
    {id:'metering',name:'Натекатель SS-4BMG',parts:['leakValve','cN2'],only:'metering',mechanical:true,angle:[1.08,.16],
      text:'От барабана движение передаётся шпинделем через шарик на шток. Сильфон отделяет шток от газовой полости.'},
    {id:'signal',name:'Кабель вакуумметра',parts:['gauge','cable','generator'],angle:[.82,.41],keep:(o,p,f)=>o.userData.circuit==='gaugeCable'||/^(pkr(PlugWire.*|GO6.*|Crimp|InsertContact|CableInsert)|gauge(HarnessBoot|CableBoot|ConnectorGO6|Panel.*)|vacuum.*|rfGauge.*)$/.test(f),
      text:'Внутри оболочки шесть жил. Они соединяют угловую розетку головки с проходными контактами и площадками платы в шкафу.'}
  ];
  // Одна группа сборки может содержать разные цепи. Например, ВЧ-фидеры и
  // кабель вакуумметра имеют общую метку cable. Подпись выбираем по цепи.
  const titles=new Map(entries.map(v=>[v.id,v.name]));
  const circuitViews={
    lineFilter:'filter',relay:'ssr',interlock:'relays',cabinetWires:'control',switch:'control',
    thermal:'control',gaugeCable:'signal',harness:'thermal',mps:'hv',nozzle:'head'
  };
  const thermNames={thermocouple:'Термопара',heaterMinus:'Вилка патрона · 1',heaterPlus:'Вилка патрона · 2'};
  function connectionInfo(mesh){
    const u=mesh?.userData,link=u?.link||u?.wireEnds;
    if(!link)return null;
    let id=circuitViews[u.circuit]||u.circuit;
    if(u.circuit==='gateIO')id=u.part==='bGate'?'gate':'highGate';
    if(/^standLampLead/.test(u.feature))id='standBox';
    const shell=!link.route;
    const from=shell&&u.feature==='temperatureControllerCable'?(thermNames[link.from]||link.from):link.from;
    const route=link.route||u.centerline;
    // Применяем матрицу меша к оси, а не к габариту жгута. Длина одинакова
    // при попадании луча на голый конец и на индивидуальную изоляцию.
    let lengthMm=0;
    if(route?.length>1){
      const prior=new THREE.Vector3().fromArray(route[0]).applyMatrix4(mesh.matrixWorld);
      const next=new THREE.Vector3();
      for(let i=1;i<route.length;i++){
        next.fromArray(route[i]).applyMatrix4(mesh.matrixWorld);
        lengthMm+=10*prior.distanceTo(next);prior.copy(next);
      }
    }
    return {id,title:titles.get(id)||'Внутренние соединения',from,to:link.to,shell,lengthMm};
  }

  // Размеры снимаем с полного тела. В продольном сечении остаётся лишь
  // половина диаметра, а у гильзы и капилляра ещё и обрезана длина.
  const whole=new Map();
  const sectionNames={
    thermalCableGland:['Корпус PG7','PG7 body'],
    thermalCableNut:['Контргайка PG7','PG7 locknut'],
    thermalPassage:['Втулка PG7','PG7 sleeve'],
    thermalCableSeal:['Манжета PG7','PG7 seal'],
    thermalCableCap:['Прижимная гайка PG7','PG7 compression nut'],
    thermalCableFerrule:['Наконечник PG7','PG7 wire ferrule'],
    thermalBlankingPlug:['Заглушка PG7','PG7 blanking plug'],
    bncNeck:['Шейка ввода BNC','BNC feedthrough neck'],
    bncNut:['Опорный шестигранник BNC','BNC mounting hex'],
    bncBarrel:['Наружный проводник BNC','BNC outer conductor'],
    bncDielectric:['Керамический изолятор BNC','BNC ceramic insulator'],
    bncSignalPin:['Сигнальный штырь BNC','BNC signal pin'],
    bncSocket:['Центральное гнездо BNC','BNC centre socket'],
    bncInnerBraze:['Припой у штыря BNC','BNC pin braze'],
    bncOuterBraze:['Припой у шейки BNC','BNC neck braze'],
    bncBayonet:['Байонетный упор BNC','BNC bayonet lug'],
    capillaryQuartz:['Кварцевый капилляр','Quartz capillary'],
    capillarySleeve:['Стальная гильза','Steel sleeve'],
    capillaryExitFerrule:['Графитовая феррула','Graphite ferrule'],
    capillaryExitNozzle:['Выходное сопло','Outlet nozzle'],
    skimmerCone:['Конус скиммера','Skimmer cone'],
    skimmerHolder:['Держатель скиммера','Skimmer holder']
  };
  const controlNames={
    generatorDisplay:['ЖКИ генератора','Generator display'],
    rfStartButton:['Пуск ВЧ','RF start'],rfStopButton:['Остановка ВЧ','RF stop'],
    cabinetMainSwitch:['Сетевой выключатель','Mains switch'],
    powerLed:['Индикатор сети','Power indicator'],rfLed:['Индикатор ВЧ','RF indicator'],
    dcLed:['Индикатор DC','DC indicator'],alarmLed:['Индикатор аварии','Fault indicator'],
    temperatureController:['Терморегулятор','Temperature controller'],
    heaterEmergencyStop:['Аварийное отключение нагрева','Emergency heater stop'],
    limiterResetButton:['Сброс ограничителя','Limiter reset'],
    heaterLamp:['Индикатор нагрева','Heater indicator']
  };
  function rememberPanel(){
    const items=[...baseVisibility.keys()],wall=items.find(o=>o.userData.feature==='electricalFrontPanel');
    if(!wall)return;
    const size=new THREE.Box3().setFromObject(wall).getSize(new THREE.Vector3()).multiplyScalar(10);
    const holes=wall.geometry.parameters.shapes.holes;
    whole.set(wall,{plate:true,count:holes.length,widthMm:size.z,heightMm:size.y,lengthMm:size.x});
    // Для каждой детали прибора берём габарит соответствующего сквозного
    // выреза, включая радиус скругления. Толщина измерена на самом листе.
    const mounts=new Map(holes.map((hole,i)=>{
      const key=wall.userData.portKeys[i];
      const extent=new THREE.Box2().setFromPoints(hole.getPoints(24)).getSize(new THREE.Vector2());
      return [key,{control:key,round:hole.curves.length===1,widthMm:10*extent.x,heightMm:10*extent.y,lengthMm:size.x}];
    }));
    for(const mesh of items){
      const key=mesh.userData.panelControl||(mesh.userData.circuit==='regulator'?'temperatureController':'');
      if(mounts.has(key))whole.set(mesh,mounts.get(key));
    }
  }
  // Здесь важны назначение и сторона седла. Размеры учебного профиля
  // не выводим как паспортные размеры заводского изделия.
  const gaugeInfo={
    regulatorGaugeCase:['Корпус манометра','Gauge case','В стенке есть отверстие для штуцера.','The case has a hole for the stem.'],
    regulatorGaugeConnection:['Штуцер манометра','Pressure connection','Канал связывает отвод редуктора с держателем.','Connects the regulator port to the socket.'],
    gaugeStemNut:['Шестигранник штуцера','Stem hexagon','Охватывает полый штуцер.','Surrounds the hollow connection.'],
    gaugeSocket:['Держатель трубки','Tube socket','Через внутренний канал газ попадает в трубку.','An internal passage leads to the tube.'],
    bourdonTube:['Трубка Бурдона','Bourdon tube','При повышении давления трубка разгибается.','The tube tends to straighten as pressure rises.'],
    bourdonTipBlock:['Запаянный конец','Sealed tip','Передаёт перемещение трубки тяге.','Transfers tip motion to the link.'],
    bourdonTipPin:['Палец наконечника','Tip pin','Шарнир подвижного конца трубки.','Pivot on the free end of the tube.'],
    gaugeLink:['Тяга','Link','Расстояние между осями шарниров постоянно.','The distance between the pin centres stays constant.'],
    gaugeLinkPin:['Палец сектора','Sector pin','Соединяет тягу и зубчатый сектор.','Connects the link to the geared sector.'],
    gaugeSector:['Зубчатый сектор','Geared sector','Поворот на 22,5° даёт 270° на шкале.','A 22.5° sweep moves the pointer through 270°.'],
    gaugeHub:['Ступица сектора','Sector hub','Опирается на ось между платинами.','Sits on the pivot between the plates.'],
    gaugePinion:['Трибка','Pinion','Малая шестерня на оси стрелки.','Small gear on the pointer shaft.'],
    gaugeSpindle:['Ось стрелки','Pointer shaft','Проходит через отверстие в циферблате.','Passes through the centre of the dial.'],
    gaugeAxis:['Ось сектора','Sector pivot','Центр поворота зубчатого сектора.','Centre of rotation of the sector.'],
    gaugeBridge:['Передняя платина','Front plate','Удерживает оси со стороны шкалы.','Supports the pivots on the dial side.'],
    gaugeBackplate:['Задняя платина','Rear plate','Закреплена на держателе трубки.','Supported by the socket.'],
    gaugePost:['Стойка','Post','Соединяет платины механизма.','Joins the two movement plates.'],
    gaugePostHead:['Головка стойки','Post head','Опирается на переднюю платину.','Seats on the front plate.'],
    gaugeDial:['Циферблат','Dial','Внешняя шкала в барах, внутренняя в МПа.','Outer scale in bar, inner scale in MPa.'],
    gaugeNeedle:['Стрелка','Pointer','Установлена на оси трибки.','Mounted on the pinion shaft.'],
    gaugeStopPin:['Упор стрелки','Pointer stop','Находится около нулевой риски.','Located near the zero mark.'],
    gaugeGlass:['Стекло','Glass','Защищает циферблат.','Protects the dial.'],
    gaugeBezel:['Обод','Bezel','Удерживает стекло на корпусе.','Holds the glass in the case.']
  };
  const gaugePanel=document.getElementById('heGaugeControl'),gaugeKind=document.getElementById('heGaugeType');
  const gaugeInput=document.getElementById('heGaugePressure'),gaugeFace=document.getElementById('heGaugeFace');
  function gaugeNote(){
    const en=window.I18N?.lang==='en',high=gaugeKind?.value==='hp';
    if(gaugeFace?.checked)return en?'The same movement drives the pointer. Only this inspection changes.':
      'Стрелка сидит на оси малой шестерни. Ползунок действует только при осмотре.';
    return en?(high?'Helical tube. ':'C-shaped tube. ')+'Move the slider. The sealed tip pulls the link and turns the sector.':
      (high?'Винтовая трубка. ':'Дуговая трубка. ')+'Передвиньте ползунок. Конец трубки через тягу поворачивает зубчатый сектор.';
  }
  function gaugeReading(){
    const en=window.I18N?.lang==='en',hp=gaugeKind.value==='hp';
    const value=(+gaugeInput.value).toFixed(hp?0:1);
    const reading=(en?value:value.replace('.',','))+(en?' bar':' бар');
    document.getElementById('heGaugeValue').textContent=reading;
    gaugeInput.setAttribute('aria-valuetext',reading);
    if(note)note.textContent=gaugeNote();
  }
  let activeGauge=null;
  function showGauge(){
    const gauges=window._qxHeSupply.gauges;
    const before=Object.values(gauges).map(g=>[g,g.group.rotation.z,g.drive.bar]);
    for(const [g] of before)g.group.rotation.z=0;
    gaugePanel.hidden=false;gaugeFace.checked=false;
    gaugeKind.value='lp';
    showGaugeParts(true);
    return ()=>{
      for(const [g,z,bar] of before){g.group.rotation.z=z;g.show(bar);}
      gaugePanel.hidden=true;activeGauge=null;
    };
  }
  function showGaugeParts(reset){
    if(current?.id!=='gaugeDrive')return;
    resetHighlight();
    const key=gaugeKind.value,chosen=window._qxHeSupply.gauges[key];
    for(const m of baseVisibility.keys()){
      const u=m.userData;
      m.visible=u.heGauge===key&&(gaugeFace.checked||!u.gaugeCover);
    }
    if(reset){
      gaugeInput.max=String(chosen.max);
      gaugeInput.step=key==='hp'?'1':'0.1';
      gaugeInput.value=String(chosen.drive.bar);
    }
    chosen.show(+gaugeInput.value);
    if(activeGauge&&activeGauge!==chosen){
      // Одинаковый ракурс обоих приборов. Сохраняем поворот, масштаб
      // и сдвиг, даже если пользователь уже приблизил зубчатую пару.
      const state=api.cameraState();
      const shift=chosen.group.getWorldPosition(new THREE.Vector3())
        .sub(activeGauge.group.getWorldPosition(new THREE.Vector3()));
      const target=state.target.map((v,i)=>v+shift.toArray()[i]);
      const tracked=JSON.stringify(state)===fitted;
      api.setCamera({...state,target,snap:true});
      if(tracked)fitted=JSON.stringify(api.cameraState());
    }
    activeGauge=chosen;
    gaugeReading();markDirty();
  }
  if(gaugePanel){
    listen(gaugeKind,'change',()=>showGaugeParts(true));
    listen(gaugeFace,'change',()=>showGaugeParts(false));
    listen(gaugeInput,'input',()=>showGaugeParts(false));
  }
  const heliumInfo={
    meteringValveBody:['Корпус дозатора','Metering valve body','Вход ниже седла, выход выше него.','The inlet leads below the seat, the outlet above it.'],
    meteringValveSeat:['Седло','Seat','Зазор измерен у верхней кромки.','Clearance is measured at the upper edge.'],
    meteringValveNeedle:['Коническая игла','Tapered needle','При подъёме иглы зазор растёт.','Lifting the needle widens the gap.'],
    meteringValveSpindle:['Шпиндель','Stem','Передаёт ход рукоятки игле.','Transfers handle travel to the needle.'],
    meteringValveBonnet:['Крышка клапана','Bonnet','Удерживает направляющую шпинделя.','Holds the stem guide.'],
    meteringValveGuide:['Направляющая','Stem guide','Удерживает шпиндель на оси седла.','Keeps the stem aligned with the seat.'],
    meteringValvePacking:['Уплотнение штока','Stem packing','Занимает зазор между шпинделем и крышкой.','Fills the gap between stem and bonnet.'],
    meteringValvePackingNut:['Сальниковая гайка','Packing nut','Прижимает уплотнение вокруг шпинделя.','Holds the packing around the stem.'],
    meteringValveInFitting:['Входной штуцер','Inlet fitting','От линии гелия к нижней полости.','Connects the helium line to the lower chamber.'],
    meteringValveOutFitting:['Выходной штуцер','Outlet fitting','Выводит гелий из верхней полости.','Carries helium out of the upper chamber.'],
    meteringValveInNut:['Гайка на входе','Inlet nut','Вход для трубки 1/8″ со стороны редуктора.','For the 1/8″ tube from the regulator.'],
    meteringValveOutNut:['Гайка на выходе','Outlet nut','Выход к трубке 1/16″ со стороны инжектора.','For the 1/16″ tube to the injector.']
  };
  const nitrogenInfo={
    n2ValveShank:['Хвостовик вентиля','Valve shank','Входит в горловину баллона.','Fits the cylinder neck.'],
    n2ValveShoulder:['Опорный бурт','Valve shoulder','Опирается на торец горловины.','Rests against the neck.'],
    n2ValveBase:['Основание вентиля','Valve base','Канал ведёт к запорному седлу.','The bore leads to the shut-off seat.'],
    n2ShutoffValve:['Запорный вентиль','Shut-off valve','Газ поднимается снизу и поворачивает вправо.','Gas rises and turns to the right.'],
    n2ValveOutletBoss:['Боковой отвод','Side outlet','Соединяет корпус со штуцером.','Connects the body and the outlet fitting.'],
    n2ValveOutletNipple:['Выходной штуцер','Outlet fitting','Прижат к прокладке на входе редуктора.','Bears on the regulator inlet gasket.'],
    n2ValveReliefBase:['Отбор к разрывной мембране','Burst disc port','Сообщается с горловиной до запорного седла.','Connects to the neck upstream of the seat.'],
    n2ValveReliefDisc:['Разрывная мембрана','Burst disc','Закрывает левый отвод.','Seals the left-hand port.'],
    n2ValveReliefCap:['Прижим мембраны','Burst disc holder','Удерживает мембрану на торце отвода.','Holds the disc against the fitting.'],
    n2ValveGland:['Сальниковая втулка','Gland sleeve','Направляет шпиндель вентиля.','Guides the valve spindle.'],
    n2ValvePacking:['Уплотнение шпинделя','Spindle packing','Охватывает подвижный шпиндель.','Seals the moving spindle.'],
    n2ValveGlandNut:['Гайка сальника','Gland nut','Удерживает уплотнение.','Retains the packing.'],
    n2ValveSpindle:['Шпиндель вентиля','Valve spindle','Связывает маховик с затвором.','Couples the handwheel to the seal.'],
    n2ValveSeal:['Запорная прокладка','Valve seal','Приподнята над седлом. Вентиль открыт.','Raised off the seat. The valve is open.'],
    n2ValveOutletSeal:['Торцевая прокладка','Face gasket','Между штуцером и хвостовиком редуктора.','Between the valve and the regulator inlet.'],
    n2RegulatorInletNut:['Накидная гайка','Union nut','Стягивает бурт хвостовика и штуцер.','Clamps the inlet shoulder to the fitting.'],
    n2RegulatorInletStem:['Вход редуктора','Regulator inlet','Подводит азот под давлением баллона.','Carries nitrogen at cylinder pressure.'],
    n2RegulatorBody:['Корпус редуктора','Regulator body','Вход слева. Выход под мембраной ведёт вниз.','Inlet on the left. The outlet runs down from the diaphragm chamber.'],
    n2RegulatorSeat:['Седло редуктора','Regulator seat','Перепад давлений возникает в узком зазоре.','The pressure drops across the narrow gap.'],
    n2RegulatorPoppet:['Клапан со штоком','Poppet and stem','Шток передаёт движение мембраны клапану.','Transmits diaphragm motion to the poppet.'],
    n2RegulatorDiaphragm:['Мембрана редуктора','Regulator diaphragm','Воспринимает давление после седла.','Senses downstream pressure.'],
    n2RegulatorBonnet:['Крышка редуктора','Regulator bonnet','Отделена от газа мембраной.','The diaphragm isolates the spring chamber from the gas.'],
    n2RegulatorPlate:['Опорная тарелка','Spring plate','Передаёт усилие пружины мембране.','Transfers spring force to the diaphragm.'],
    n2RegulatorAdjuster:['Регулировочный винт','Adjusting screw','Меняет сжатие пружины.','Changes spring compression.'],
    n2RegulatorSpring:['Нажимная пружина','Loading spring','Уравновешивает усилие газа на мембране.','Balances gas force on the diaphragm.'],
    n2RegulatorOutlet:['Выход редуктора','Regulator outlet','Ведёт к дозирующему клапану SS-4BMG.','Leads to the SS-4BMG metering valve.'],
    n2RegulatorOutletSeal:['Прокладка патрубка','Outlet gasket','Уплотняет стык с переходником.','Seals the joint to the adapter.'],
    n2MeteringValveInletNut:['Переходник к SS-4BMG','SS-4BMG adapter','Хвостовик ведёт в верхний фитинг натекателя.','Leads to the inlet of the metering valve.'],
    n2RegulatorRelief:['Отвод к клапану сброса','Relief port','Сообщается с полостью после седла.','Connects to the low-pressure chamber.'],
    n2RegulatorReliefSeal:['Затвор клапана сброса','Relief seal','Показан в закрытом положении.','Shown closed.'],
    n2RegulatorReliefCap:['Колпачок клапана сброса','Relief cap','На стороне низкого давления.','On the low-pressure side.']
  };
  function rememberSection(mesh){
    const u=mesh.userData,feature=u.feature;
    if(current?.id==='gaugeDrive'&&gaugeInfo[u.gaugeRole]){
      whole.set(mesh,{feature:u.gaugeRole,gauge:gaugeInfo[u.gaugeRole]});
      return;
    }
    if(current?.id==='helium'&&u.heMeterSection&&heliumInfo[feature]){
      whole.set(mesh,{feature,helium:heliumInfo[feature]});
      return;
    }
    if(current?.id==='nitrogen'&&u.n2Section&&nitrogenInfo[feature]){
      whole.set(mesh,{feature,nitrogen:nitrogenInfo[feature]});
      return;
    }
    if(!sectionNames[feature])return;
    const size=new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3()).multiplyScalar(10);
    const coax=feature.startsWith('bnc')||u.glandPort!=null,lug=feature==='bncBayonet';
    const lengthMm=coax?(lug?size.y:size.x):size.z;
    const widthMm=coax&&!lug?size.y:size.x;
    const dims={feature,lengthMm,widthMm,port:u.glandPort};
    const profile=u.profileMm,points=mesh.geometry.parameters?.points;
    if(feature.endsWith('Braze'))dims.layerMm=10*(points[1].x-points[0].x);
    else if(u.apertureMm)dims.boreMm=u.apertureMm;
    else if(profile)dims.boreMm=2*Math.min(...profile.map(([r])=>r));
    else if(points)dims.boreMm=20*points[0].x;
    else if(u.bore)dims.boreMm=20*u.bore;
    else if(u.hexSleeve)dims.boreMm=10*u.hexSleeve.clearance;
    whole.set(mesh,dims);
  }
  // В обычной сборке и при снятой передней стенке назначение детали одинаково.
  const scrollNames={
    power:['Питание','Power','Показывает подачу питания на контроллер.','Indicates power to the controller.'],
    run:['Пуск','Start','При разгоне и выбеге индикатор мигает. На установившейся скорости горит постоянно.','The indicator blinks during run-up and coast-down, then stays on at running speed.'],
    stop:['Стоп','Stop','Останавливает вращение. Питание контроллера сохраняется.','Stops the motor. The controller remains powered.'],
    standby:['Режим ожидания','Standby','Насос работает с пониженной скоростью.','The pump runs at reduced speed.'],
    up:['Увеличение скорости','Increase speed','Повышает скорость в режиме ожидания. Лампа отмечает верхний предел.','Increases standby speed. The indicator marks the upper limit.'],
    down:['Снижение скорости','Decrease speed','Снижает скорость в режиме ожидания. Лампа отмечает нижний предел.','Decreases standby speed. The indicator marks the lower limit.'],
    auto:['Автопуск','Auto-run','Показывает, включён ли повторный пуск при восстановлении питания.','Shows whether the pump will restart when power returns.'],
    service:['Обслуживание','Service','Индикатор планового обслуживания насоса.','Scheduled pump service indicator.'],
    alarm:['Авария насоса','Pump alarm','Показывает неисправность насоса или его контроллера.','Indicates a pump or controller fault.']
  };
  const scrollDetail=o=>scrollNames[o?.userData?.nxKey||o?.userData?.nxLamp];
  function sectionInfo(mesh){
    const nx=scrollDetail(mesh);
    if(nx){
      const en=window.I18N?.lang==='en',u=mesh.userData;
      const name=u.nxLamp?(en?'Indicator':'Индикатор'):u.feature==='nxKeySwitch'?(en?'Contact':'Контакт'):(en?'Button':'Клавиша');
      return {feature:u.feature,title:name+' · '+nx[en?1:0],lines:[nx[en?3:2]],
        length:en?'nXDS6i · training model':'nXDS6i · учебная модель'};
    }
    const dial=whole.get(mesh)?.gauge;
    if(dial&&current?.id==='gaugeDrive'){
      const en=window.I18N?.lang==='en';
      return {feature:mesh.userData.gaugeRole,title:dial[en?1:0],lines:[dial[en?3:2]],
        length:(gaugeKind.value==='hp'?'HP':'LP')+(en?' · schematic movement':' · учебный механизм')};
    }
    const he=whole.get(mesh)?.helium;
    if(he&&current?.id==='helium'){
      const en=window.I18N?.lang==='en';
      return {feature:mesh.userData.feature,title:he[en?1:0],lines:[he[en?3:2]],length:en?'He · schematic section':'He · учебный разрез'};
    }
    const ns=whole.get(mesh)?.nitrogen;
    if(ns&&current?.id==='nitrogen'){
      const en=window.I18N?.lang==='en';
      return {feature:mesh.userData.feature,title:ns[en?1:0],lines:[ns[en?3:2]],length:en?'N₂ · schematic section':'N₂ · учебный разрез'};
    }
    const dims=whole.get(mesh);if(!dims)return null;
    const en=window.I18N?.lang==='en',f=dims.feature;
    const mm=value=>value.toLocaleString(en?'en-US':'ru-RU',{maximumFractionDigits:3})+(en?'\u00a0mm':'\u00a0мм');
    const label=(ru,enText)=>en?enText:ru;
    if(dims.plate||dims.control){
      const title=dims.plate?label('Лицевая панель','Front panel'):controlNames[dims.control][en?1:0];
      const size=dims.round?'Ø'+mm(dims.widthMm):mm(dims.widthMm)+' × '+mm(dims.heightMm);
      const lines=dims.plate?[size,label('Вырезов ','Cutouts ')+dims.count]:[label('Вырез ','Cutout ')+size];
      return {...dims,feature:mesh.userData.feature,title,lines,length:label('Толщина панели ','Panel thickness ')+mm(dims.lengthMm)};
    }
    let title=sectionNames[f][en?1:0];
    if(dims.port!=null)title+=' · '+[label('нагрев −','heater −'),label('нагрев +','heater +'),label('термопара','thermocouple')][dims.port];
    const radial=f==='bncNut'||mesh.userData.hexSleeve?label('Под ключ ','Across flats '):
      /^(capillaryExitNozzle|skimmer|thermalCable(?:Cap|Seal))/.test(f)?label('Макс. Ø','Max. Ø'):label('Снаружи Ø','OD Ø');
    const lines=[radial+mm(dims.widthMm)];
    if(dims.layerMm)lines.push(label('Толщина слоя ','Layer thickness ')+mm(dims.layerMm));
    if(dims.boreMm)lines.push(label('Проход Ø','Bore Ø')+mm(dims.boreMm));
    const length=label('Полная длина ','Full length ')+mm(dims.lengthMm);
    return {...dims,title,lines,length};
  }

  const frame=document.getElementById('page-3d');
  const title=document.getElementById('wiringTitle'),caption=document.getElementById('wiringLabel');
  const panel=selector?.closest?.('.viz3d-sidebar');
  // При осмотре на узком экране выбор узла появляется рядом со сценой.
  // Прокрутка меняется только после выбора пользователя, без скачков при вращении.
  function revealPart(){
    if(!frame||!panel||!window.matchMedia?.('(max-width:900px), (max-height:560px) and (orientation:landscape)').matches)return false;
    frame.scrollTop=panel.scrollTop=0;
    return true;
  }
  function showOptions(){
    if(!current||revealPart()||!panel?.getBoundingClientRect||!options?.getBoundingClientRect)return;
    const viewport=panel.getBoundingClientRect(),group=options.getBoundingClientRect();
    const header=selector.getBoundingClientRect();
    const extra=Math.max(0,group.bottom-viewport.bottom+14);
    if(extra>0)panel.scrollTop+=Math.min(extra,Math.max(0,header.top-viewport.top-32));
  }
  let current=null,before=null,available=[],baseVisibility=new Map(),closeSection=null,heldXray=null;
  // Наружная трубка жгута закрывает жилы по всей длине. В режиме проводки оставляем их собственную изоляцию.
  const isLead=o=>!/^(rfComPost|gaugeCable|temperatureControllerCable|standMainsCable|pumpPowerCord)$/.test(o.userData.feature||'')&&!!(o.userData.circuit==='earth'||o.userData.feature==='rfComTail'||o.userData.link||o.userData.wireEnds||o.userData.cableRadius||o.userData.centerline||
    /[Ll]ug|rfRodBand|repellerStem|[Pp]ad|Pin$|Blade|ClampHead|TerminalLink|WindingTab|CoilPost|Ground|SupplyPin|Post$|[Ww]ire|[Ll]ead|Terminal|Connector|[Pp]lug|[Ff]eed|Crimp|Contact|Winding|Grommet|[Ss]leeve|[Ss]ocket|Eyelet/.test(o.userData.feature||''));
  function keep(v,o){
    const p=identify(o),f=o.userData.feature||'';
    if(!v.parts.includes(p)||v.remove?.test(f))return false;
    if(v.only&&o.userData.circuit!==v.only&&!v.extra?.test(f)&&!v.ghost?.test(f))return false;
    if(v.keep&&!v.keep(o,p,f))return false;
    return true;
  }
  function restore(restoreCamera=true){
    if(!current)return;
    resetHighlight();
    if(current.id==='flight'){
      api.flightFocus(false);
      frame?.classList?.remove('flight-mode');
      const caveat=document.getElementById('wiringCaveat');
      if(caveat)caveat.hidden=false;
    }
    closeSection?.();closeSection=null;
    baseVisibility.clear();whole.clear();
    api.inspectionView(null,null);
    if(heldXray){
      const {anim,saved,alpha}=heldXray;
      heldXray=null;
      if(anim===window._qxInletAnim&&anim.saved===saved&&anim.t>=0)anim.applyXray(alpha);
    }
    current=null;explode();cut();
    if(window.QXInlets?.inspectionPaused){
      QXInlets.inspectionPaused=false;
      window.QXSampleUI?.render();
    }
    if(before&&restoreCamera)api.setCamera({...before,snap:true});
    before=null;markDirty();
    if(selector)selector.value='';
    frame?.classList?.remove('wiring-mode');
    if(title){title.hidden=true;if(caption)caption.textContent='';}
    if(toggle)toggle.checked=false;
    if(bare){bare.checked=false;bare.parentElement.hidden=true;}
    if(options)options.hidden=true;
    if(note)note.textContent='';
  }
  function filterWires(){
    if(!current)return;
    resetHighlight();
    const plateOnly=current.id==='panel'&&bare?.checked;
    baseVisibility.forEach((show,o)=>{
      o.visible=show&&(plateOnly?o.userData.feature==='electricalFrontPanel':
        !toggle?.checked||(!current.ghost?.test(o.userData.feature)&&isLead(o)));
    });
    markDirty();
  }
  let fitted=null;
  function fit(v){
    api.fitView({rotY:v.angle[0],rotX:v.angle[1],snap:true,detail:!!v.section,focusFeature:v.focusFeature});
    fitted=JSON.stringify(api.cameraState());
  }
  function resize(){
    // Перевписываем только исходный вид. Если пользователь передвинул
    // камеру или приблизил контакт, сохраняем его точку осмотра.
    if(current&&fitted===JSON.stringify(api.cameraState())){
      fit(current);
      if(!document.activeElement?.matches?.('input:not(#panelBare):not(#wiringOnly),select:not(#wiringView)'))showOptions();
    }
  }
  function needleReading(){
    const en=window.I18N?.lang==='en',meter=window._qxHeSupply.meterValve;
    const mm=(n,d)=>n.toLocaleString(en?'en-US':'ru-RU',{minimumFractionDigits:d,maximumFractionDigits:d})+(en?' mm':' мм');
    const rise=mm(meter.liftMm,2),gap=mm(meter.gapMm,3);
    document.getElementById('heNeedleValue').textContent=rise;
    document.getElementById('heNeedleGap').textContent=gap;
    heInput.setAttribute('aria-valuetext',rise+(en?', radial gap ':', радиальный зазор ')+gap);
  }
  function showHelium(){
    const supply=window._qxHeSupply,prior=supply.meterValve.value;
    const release=supply.meterValve.openSection();
    heControl.hidden=false;
    heInput.value=String(Math.round(prior*100));
    needleReading();
    return ()=>{
      heControl.hidden=true;
      supply.moveMeter(prior);
      release();
    };
  }
  if(heInput)listen(heInput,'input',()=>{
    if(current?.id!=='helium')return;
    resetHighlight();
    window._qxHeSupply.moveMeter(+heInput.value/100);
    needleReading();markDirty();
  });
  function choose(id){
    const v=available.find(row=>row.id===id);
    if(!v){restore();return false;}
    const origin=before||api.cameraState();
    if(current)restore(false);
    before=origin;
    resetHighlight();current=v;explode(0);
    // Внутренние детали не должны наследовать прозрачность всей
    // установки из цикла A. Возвращаем её при продолжении того же цикла.
    const anim=window._qxInletAnim;
    if(anim?.saved&&anim.t>=0&&anim.xray>0){
      heldXray={anim,saved:anim.saved,alpha:anim.xray};
      anim.applyXray(0);
    }
    api.inspectionView(v.parts,null,v.ghost);
    let leads=0;
    api.getAssembly().traverse(o=>{
      if(!o.isMesh)return;
      o.visible=o.visible&&keep(v,o);
      if(o.visible){baseVisibility.set(o,true);if(isLead(o))leads++;}
    });
    if(!baseVisibility.size){restore();return false;}
    // Цикл меняет видимость подвижных деталей. На время осмотра
    // фиксируем его кадр отдельно от ручной паузы оператора.
    if(window.QXInlets&&(QXInlets.scene?.state.t>=0||window._qxInletAnim?.t>=0)){
      QXInlets.inspectionPaused=true;
      window.QXSampleUI?.render();
    }
    if(selector)selector.value=v.id;
    if(v.id==='flight'){
      frame?.classList?.add('flight-mode');
      const caveat=document.getElementById('wiringCaveat');
      if(caveat)caveat.hidden=true;
      api.flightFocus(true);
    }
    if(v.id==='panel')rememberPanel();
    if(v.section||v.id==='pg7')for(const mesh of baseVisibility.keys())rememberSection(mesh);
    if(v.id==='bnc')closeSection=QXConnections.openCoaxSection(baseVisibility.keys());
    else if(v.id==='gaugeDrive')closeSection=showGauge();
    else if(v.id==='helium')closeSection=showHelium();
    else if(v.id==='nitrogen')closeSection=QXInlets.scene.nitrogen.openSection();
    else if(v.section)closeSection=QXInlets.scene.column.openSection(v.id);
    if(note)note.textContent=typeof v.text==='function'?v.text():v.text;
    frame?.classList?.add('wiring-mode');
    if(title){title.hidden=false;if(caption)caption.textContent=v.name;}
    if(options)options.hidden=false;
    if(bare){bare.checked=false;bare.parentElement.hidden=v.id!=='panel';}
    if(toggle){toggle.checked=false;toggle.parentElement.hidden=!!v.mechanical||!leads;}
    fit(v);
    markDirty();return true;
  }
  function refresh(){
    const list=[];api.getAssembly().updateMatrixWorld(true);
    api.getAssembly().traverse(o=>{if(o.isMesh)list.push(o);});
    available=entries.filter(v=>(!v.mode||v.mode===window.QXInlets?.mode)&&list.some(o=>!o.userData.moduleHidden&&o.visible&&keep(v,o)));
    if(selector&&selector.replaceChildren){
      const make=(t,k)=>{const op=document.createElement('option');op.value=k;op.textContent=t;return op;};
      selector.replaceChildren(make('Вся сборка',''),...available.map(v=>make(v.name,v.id)));
      selector.value='';selector.disabled=!available.length;
    }
  }
  if(selector)listen(selector,'change',()=>{if(choose(selector.value))showOptions();else revealPart();});
  if(title)listen(title,'click',e=>{
    restore();
    revealPart();
    selector?.focus?.({preventScroll:e?.detail!==0});
  });
  if(toggle)listen(toggle,'change',filterWires);
  if(bare)listen(bare,'change',filterWires);
  for(const k of ['viewIsoBtn','viewSideBtn','viewFrontBtn','p_cutOn','p_cut','p_explode','detectorShellVisible','bcStart']){
    const el=document.getElementById(k);if(!el)continue;
    listen(el,k==='p_cut'||k==='p_explode'?'input':k==='p_cutOn'||k==='detectorShellVisible'?'change':'click',()=>restore(),true);
  }
  if(document.getElementById('bcSourceHead'))listen(document.getElementById('bcSourceHead'),'change',()=>restore(),true);
  listen(window,'i18n:changed',()=>{
    window.QXInlets?.scene?.column?.localize();
    if(current)resetHighlight();
    if(current?.id==='gaugeDrive')gaugeReading();
    if(current?.id==='helium')needleReading();
    if(current&&note&&typeof current.text==='function')note.textContent=current.text();
  });
  refresh();
  const state=()=>({id:current?.id||'',name:current?.name||'',wiresOnly:!!current&&!!toggle?.checked,barePanel:current?.id==='panel'&&!!bare?.checked,
    views:available.map(v=>v.id),visible:[...baseVisibility].filter(([o])=>o.visible).length});
  // Изменение пробы или остановка меняет саму сборку. Сначала снимаем
  // маску и временный разрез, затем запоминаем уже новую видимость деталей.
  api.withFullAssembly=function(change){
    if(!current)return change();
    const id=current.id,mode=QXInlets.mode,pose=api.cameraState(),wires=toggle?.checked,plate=bare?.checked;
    const lift=id==='helium'?heInput.value:null;
    const reading=id==='gaugeDrive'?{kind:gaugeKind.value,face:gaugeFace.checked,value:gaugeInput.value}:null;
    restore();
    try{return change();}
    finally{
      if(mode===QXInlets.mode&&choose(id)){
        if(lift!==null){
          heInput.value=lift;window._qxHeSupply.moveMeter(+lift/100);
          needleReading();
        }
        if(reading){
          gaugeKind.value=reading.kind;gaugeFace.checked=reading.face;showGaugeParts(true);
          gaugeInput.value=reading.value;showGaugeParts(false);
        }
        api.setCamera({...pose,snap:true});
        if(plate&&!bare.parentElement.hidden){bare.checked=true;filterWires();}
        if(wires&&!toggle.parentElement.hidden){toggle.checked=true;filterWires();}
      }
    }
  };
  api.wiringView=choose;api.wiringState=state;
  api.connectionInfo=connectionInfo;api.sectionInfo=sectionInfo;
  return {active:()=>!!current,cutActive:()=>!!current?.section,restore,refresh,resize,connectionInfo,sectionInfo,isDetail:o=>whole.has(o)||!!scrollDetail(o),isSection:o=>!!current?.section&&whole.has(o)};
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/inspection.js");
