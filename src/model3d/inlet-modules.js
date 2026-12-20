/* Interchangeable educational inlet assemblies. 1 scene unit = 10 mm.
   Purchased components: interface dimensions verified separately from simplified external shapes.
   QX-* parts are explicitly custom parts, not invented manufacturer SKUs. */
window.QXInlets={mode:'A',head:'ESI',cycle:null,scene:null,
  // Доступ к форме нужен и при незаконченной правке. Проверка значений
  // относится к расчёту и пуску, а не к возможности открыть модуль.
  select(mode,interactive=false){
    if(!['A','B','C','D'].includes(mode))return false;
    if(this.mode===mode){this.sync();return true;}
    this.stop();
    window.QXInletSession?.finish();
    this.mode=mode;
    this.sceneRevision=(this.sceneRevision||0)+1;
    const ready=window._qx3d?.rebuildInlet(interactive);
    document.activeElement?.blur();
    this.sync();
    const focus=()=>{
      if(this.mode!==mode)return;
      this.scene?.updateCaption();
      if(window._qx3d?.restoreCamera?.(mode,true))return;
      if(mode==='D'&&this.scene?.focusCell)this.scene.focusCell();
      else if(mode!=='A'&&window._qx3d?.fitModule)window._qx3d.fitModule(mode,mode==='C'?2.2:.95,.32);
      else window._qx3d?.setCamera({rotY:.95,rotX:.32,dist:35,target:[-3,0,-32],snap:true});
    };
    if(ready)ready.then(focus);else focus();
    return true;
  },
  inspectionPaused:false,manualPause:false,
  get paused(){return this.manualPause||this.inspectionPaused;},
  set paused(value){this.manualPause=!!value;},
  stop(){
    const reset=()=>{
      this.paused=false;
      this.scene?.stop();
      if(window._qxInletAnim?.t>=0){_qxInletAnim.restore();_qxInletAnim.t=-1;}
      this.cycle=null;
      this.scene?.updateCaption();
      window.QXSampleUI?.render();
    };
    if(window._qx3d?.withFullAssembly)_qx3d.withFullAssembly(reset);
    else reset();
  },
  evaluate(){
    if(this.mode==='D')return {withinScenario:true,qualitative:true};
    return this.mode==='B'?QXBCPhysics.evaluateB(this.readB()):this.mode==='C'?QXBCPhysics.api(this.readC()):null;
  },
  number(id){
    const field=document.getElementById(id),s=field.value.trim();
    if(!s||!Number.isFinite(Number(s))||field.validity?.valid===false){
      const err=new RangeError('Invalid input');
      err.field=id;
      throw err;
    }
    return Number(s);
  },
  engineering(){return !!document.getElementById('inletApply3d')?.checked;},
  readB(){
    const base={requiredTravelMm:this.bGeometry?.requiredTravelMm||165};
    if(this.engineering())base.sampleLoadMbarLs=this.number('bcSampleLoad');
    return base;
  },
  readC(){
    if(!this.engineering())return {};
    return {diameterMm:this.number('bcCapillary'),liquidULmin:this.number('bcLiquidFlow'),roughSpeedLs:this.number('bcRoughSpeed')};
  },
  // Диаметр детали не зависит от корректности поля расхода или производительности насоса.
  diameterForModel(){
    if(this.engineering())try{return this.number('bcCapillary');}catch{}
    return QXBCPhysics.defaultsC.diameterMm;
  },
  syncGeometry(){
    if(this.mode==='C')this.scene?.column?.setDiameter(this.diameterForModel());
  },
  start(){
    if(this.mode==='A'){window._qxInletAnim?.start();return;}
    const r=this.report();
    if(this.blocked||!r){
      const el=document.getElementById('bcCycleState');
      if(el)el.textContent=this.blocked||this.t('Параметры не допускают запуск');
      if(typeof showToast==='function')showToast(el?.textContent||this.blocked,'error');
      return false;
    }
    if(!this.scene)window._qx3d?.rebuildInlet();
    this.syncGeometry();
    return this.scene?.start(r);
  },
  t(s){return window.I18N?I18N.t(s):s;},
  report(){
    const el=document.getElementById('bcAssessment'),en=window.I18N?.lang==='en';
    const loc=(ru,eng)=>en?eng:ru;
    const fmt=(n,k=2)=>en?n.toExponential(k):n.toExponential(k).replace('.',',');
    const mbar=loc(' мбар',' mbar'),torr=loc(' Торр',' Torr');
    const fields={bcSampleLoad:['Газовыделение пробы','Sample load'],bcCapillary:['Диаметр канала','Capillary bore'],bcLiquidFlow:['Расход раствора','Solution flow'],bcRoughSpeed:['Эффективная откачка','Pumping speed']};
    for(const id of Object.keys(fields))document.getElementById(id)?.removeAttribute('aria-invalid');
    this.blocked='';
    let r=null,msg='';
    try{
      r=this.evaluate();
      if(this.mode==='B'){
        msg=loc('Зазор кюветы ','Cup clearance ')+r.clearanceMm.toFixed(3).replace('.',en?'.':',')+loc(' мм. Давление при открытии ',' mm. Opening pressure ')+fmt(r.mixingPressureMbar)+mbar+
          loc('. При подаче пробы ','. With sample ')+fmt(r.runPressureMbar)+mbar+'.';
      }else if(this.mode==='C'){
        msg=loc('Ступени откачки и анализатор ','Pumping stages and analyzer ')+[r.p1Mbar,r.p2Mbar,r.analyzerMbar].map(x=>fmt(x)).join(' / ')+mbar+'. '+
          loc('Верхняя оценка газовой нагрузки ','Upper bound on gas load ')+fmt(r.qInMbarLs)+loc(' мбар·л/с.',' mbar·L/s.');
      }
      if(r&&!r.withinScenario){
        const why={
          stage1:loc('давление первой ступени должно быть ниже 10 мбар','first-stage pressure must be below 10 mbar'),
          analyzer:loc('давление анализатора выше 10⁻⁵','analyzer pressure exceeds 10⁻⁵')+torr,
          run:loc('рабочее давление должно быть ниже 10⁻⁵','operating pressure must be below 10⁻⁵')+torr,
          equalization:loc('высокое давление при открытии','excessive opening pressure'),
          lock:loc('шлюз не достигает порога откачки','load lock cannot reach the pressure limit'),
          kn:loc('для выходной диафрагмы требуется Kn ≥ 10','exit aperture requires Kn ≥ 10'),
          heat:loc('недостаточная мощность нагревателя','insufficient heating power'),
          travel:loc('недостаточный ход зонда','insufficient probe travel'),
          cup:loc('размер кюветы превышает просвет','cup exceeds aperture')
        };
        this.blocked=loc('Пуск заблокирован. Причина — ','Start blocked. Check ')+
          [...new Set(r.limits.map(k=>why[k]||loc('пределы оборудования','equipment limits')))].join(', ')+'.';
      }else if(this.mode==='C'&&r.options.liquidULmin===0){
        this.blocked=loc('Рассчитан сухой газ. Для ввода пробы задайте расход выше нуля.','Dry gas only. Enter a positive flow to inject a sample.');
      }
    }catch(e){
      const id=e.field,field=id&&document.getElementById(id);
      if(field){
        field.setAttribute('aria-invalid','true');
        const n=s=>en?s:s.replace('.',',');
        this.blocked=fields[id][en?1:0]+loc(' — введите число от ',' — enter a number from ')+n(field.min)+loc(' до ',' to ')+n(field.max)+
          (field.validity?.stepMismatch?loc(' с шагом ',' in steps of ')+n(field.step):'')+'.';
        if(id==='bcCapillary')this.blocked+=loc(' В разрезе показан номинал 0,15 мм.',' The cutaway shows the nominal 0.15 mm bore.');
      }else this.blocked=this.t('Недопустимые параметры');
    }
    if(el){el.textContent=[msg,this.blocked].filter(Boolean).join(' ');el.dataset.valid=String(!this.blocked);}
    return r;
  },
  sync(){for(const el of document.querySelectorAll('[data-inlet-mode]')){el.setAttribute('aria-pressed',String(el.dataset.inletMode===this.mode));el.classList.toggle('bc-active',el.dataset.inletMode===this.mode);}const sel=document.getElementById('inletModuleSelect');if(sel)sel.value=this.mode;for(const el of document.querySelectorAll('[data-only-inlet]')){const on=el.dataset.onlyInlet.split(' ').includes(this.mode);el.hidden=!on;if('inert'in el)el.inert=!on;}const note=document.getElementById('bcModeCaption');if(note)note.textContent=this.t({A:'A: газы, летучие жидкости и термодесорбируемые твёрдые пробы. Пары поступают в EI-источник через натекатель.',D:'D: лазерная абляция закреплённой твёрдой мишени. Нейтральные продукты отбираются в источник EI; выход абляции и абсолютная интенсивность не рассчитываются.',B:'B: прямой нагреваемый зонд. Проба вводится через откачиваемый шлюз и испаряется у ионного источника.',C:'C: растворы, совместимые с ESI или APCI. Ионы проходят капилляр и две ступени дифференциальной откачки.'}[this.mode]);this.report();},
  exportDatasheets(){return window.QXDatasheets.download(this.mode);},   /* 1.41: файл даташитов агрегатов (src/io/datasheets.js) вместо TSV-описи сцены */
};
function QXBuildInlets(ctx){
  const steps=qxInletSteps(ctx);
  let item;
  do{item=steps.next();}while(!item.done);
  return item.value;
}
function* qxInletSteps(ctx){
  // Программа пробы управляет нагревом, выдержкой и паузой всех ветвей.
  // Общая точка подключения для начальной и повторной сборки, включая D.
  const api=yield* qxInletHardware(ctx);
  if(window.QXSampleUI)window.QXSampleUI.bindScene(ctx,api);
  return api;
}
function* qxInletHardware(ctx){
  const {THREE:T,root,info,annulusPlate,holedPlate,perforatedShell,thickShell,hipace80,hipaceBracket,boltStack,sourceZ,detectorZ,capiZ,sourceRepZ,sourceApertureR,railY,floorY,aObjects,capOutZ,sourceRepBackZ}=ctx,M=.1,mode=QXInlets.mode;
  const metal=new T.MeshStandardMaterial({color:0x9ba7b1,metalness:.8,roughness:.35,side:T.DoubleSide}),dark=new T.MeshStandardMaterial({color:0x333f4c,metalness:.65,roughness:.5,side:T.DoubleSide}),ceramic=new T.MeshStandardMaterial({color:0xe0d5ba,roughness:.72}),copper=new T.MeshStandardMaterial({color:0xc08a4a,metalness:.7,roughness:.4,side:T.DoubleSide}),clear=new T.MeshStandardMaterial({color:0xa1d9e0,transparent:true,opacity:.3,roughness:.2,side:T.DoubleSide,depthWrite:false});
  const nodes=[],inventory=[],catalog={},rotors=[];
  let column=null,nitrogen=null;
  const ease=u=>{u=Math.max(0,Math.min(1,u));return u*u*u*(u*(u*6-15)+10);};
  const motion={speed:0,angle:0},scrollLights={};
  /* 1.36: пояснение «Обучения» — 2–3 предложения о назначении узла; каталожная спецификация остаётся в составе узлов и в справке подсказки */
  const EXPL={bcHardware:'Стыки CF40 стягивают шесть винтов M6 (A2-70) в резьбу корпуса затвора или фланца шлюза; шлюз к затвору — на шпильках M6 с низкими гайками: за фланцем шлюза нет хода, чтобы вставить винт. Фланец DN 63 турбонасоса — восемь болтов M8 с гайками под фланцем насоса, в C — шпильки в резьбе фланца патрубка. Равномерная затяжка по кругу вдавливает ножевые кромки в медную прокладку.',bcGasket:'Кольцо из бескислородной меди ставится между ножевыми кромками двух фланцев CF (DN40 или DN63 у турбонасоса). При затяжке кромки пластически врезаются в медь и образуют металлическое уплотнение, поэтому прокладка одноразовая.',bcFlange:'Фланец ConFlat DN40 по ISO 3669: Ø69,85 × 12,7 мм, шесть отверстий Ø6,6 мм на окружности 58,7 мм. Ножевая кромка на торце даёт металлическое уплотнение, допускающее прогрев.',bcFlange63:'Фланец ConFlat DN63 приварен к патрубку второй ступени C и стянут с входным фланцем турбонасоса восемью болтами M8, гайки — под фланцем насоса. Он стоит сразу за стойкой опоры камеры: ближе фланец Ø114 мм врезался бы в стойку.',bcStand:'Сварная рама из профилей 316L несёт сменный модуль на собственных опорах до пола. Сёдла с разрезными хомутами держат камеры и насосы, поэтому их масса не передаётся на фланцы источника.',bChamber:'Камера шлюза Ø50,8 мм длиной 80 мм отделяет загрузку пробы от вакуума источника; к затвору она сужается горловиной Ø38,1 мм, чтобы за фланцем CF40 поместились головки винтов. Пробу загружают только при закрытом затворе, затем шлюз откачивают до давления, допустимого для открытия.',bLoadPort:'Через боковой канал Ø12 мм пинцет заводит снаряжённую кювету поперёк оси шлюза. Затем гнездо кюветы надевают вдоль оси на конец штока. Крышку с плоским кольцевым уплотнением снимают при закрытом затворе и атмосферном давлении.',bGate:'Нормально закрытый пневматический затвор DN40CF с индикацией положения разделяет шлюз и источник и открывается только после откачки шлюза. Привод стоит над серединой корпуса, а на торцах корпуса — резьбовые отверстия M6: ответные фланцы притянуты к ним винтами без гаек. Конструкция показана функционально, внешний контур не является заводской моделью.',bAdapter:'Переходник — глухой фланец CF40 с приварной трубкой канала Ø6,44 мм к источнику; он притянут шестью винтами к резьбе заднего торца затвора. Кювета Ø4 мм проходит через канал и апертуру репеллера Ø4,96 мм, не касаясь стенок.',bDrive:'Линейный ввод с магнитной связью перемещает шток зонда на ход до 200 мм без скользящего уплотнения. Усилие до 60 Н и прогрев до 200 °C допускают работу в высоком вакууме.',bRod:'Шток Ø2 мм из стали 316L с керамической развязкой из Al₂O₃ переносит кювету из шлюза в источник. Ход задан геометрией источника так, чтобы шток не касался апертур.',bCup:'Платиновая кювета Ø4 × 6 мм в керамическом держателе вмещает пробу. Она подходит для десорбируемых и испаряемых веществ: при нагреве пары выходят из устья прямо в зону ионизации.',bHeater:'Радиационная печь 24 В, 40 Вт за плитой репеллера нагревает основание кюветы до уставки не выше 300 °C. Печь стоит вне зоны ионизации и не перекрывает путь электронов к анодной сетке.',bHeaterFeed:'Двухконтактный металлокерамический гермоввод подаёт питание 24 В на печь зонда через отдельное отверстие в крышке источника. Выводы идут прямо к печи и не пересекают электроды ионной оптики.',bVent:'Ручные клапаны с раздельными каналами откачивают шлюз и напускают в него чистый азот. Напуск разрешён только после извлечения зонда и закрытия затвора.',cChambers:'Две последовательные камеры Ø40 × 90 мм снижают давление от атмосферного у капилляра до высокого вакуума у анализатора. Первая откачивается сухим форвакуумным насосом через порт KF25, вторая — отдельным турбонасосом через фланец CF63.',cSkimmer1:'Полый конус с отверстием Ø0,20 мм на вершине отбирает центральную часть струи газа из капилляра. Течение через отверстие переходное, поэтому газовая нагрузка оценивается консервативной суммой кинетической и критической оценок.',cSkimmer2:'Диафрагма с отверстием Ø0,30 мм отделяет вторую ступень откачки от ионного перехода к анализатору. Её размер проверяется по условию молекулярного течения Kn ≥ 10 при давлении второй ступени.',cAdapter:'Канал Ø6,44 мм ведёт ионы от выходной диафрагмы к общей ионной оптике анализатора. В режиме C катод EI отключён: ионы образуются в атмосферной головке.',cCapillarySeal:'Графитовые уплотнения охватывают кварцевую вставку на обоих концах. Наружная поверхность феррулы опирается на стенку гильзы, а торец — на уступ наконечника или сопла.',cEmitter:'Головка распыляет раствор из эмиттера Ø0,5 мм в коаксиальном потоке азота; в режиме APCI работают испаритель и коронная игла. Источник формирует положительные ионы при напряжении до 5 кВ.',cLiquidPump:'Шаговый привод с ходовым винтом равномерно перемещает поршень газоплотного шприца. Скорость перемещения задаёт расход раствора, подаваемого на эмиттер.',cShroud:'Заземлённая камера из стали 316L со смотровым окном закрывает атмосферную головку. Снизу к ней подведён дренаж, сбоку — азот; открытие кожуха блокирует высокое напряжение и подачу жидкости.',cDrain:'Конденсат и брызги стекают из нижнего порта камеры по трубке PTFE с уклоном в закрытый сборник 250 мл на поддоне. Крышка сборника с двумя портами отводит газ к угольному картриджу.',cN2:'Азот высокой чистоты (0,2 л/мин в сценарии) поступает из баллона через редуктор и сильфонный дозирующий клапан к кольцевому каналу головки. Трубка 1/8″ из стали 316L закреплена колодками на стойке баллона.',cN2Cylinder:'Стальной баллон 2 л, Ø100 мм, рассчитан на давление до 150 бар; окраска для азота — чёрная с жёлтой надписью и коричневой полосой. Геометрия учебная и не заменяет паспорт сосуда.',cN2Valve:'Латунный запорный вентиль ввёрнут в горловину баллона; сбоку — выход к накидной гайке редуктора, с обратной стороны — разрывная предохранительная мембрана. Шпиндель с маховиком открывает и закрывает подачу газа.',cN2Regulator:'Одноступенчатый мембранный редуктор снижает давление баллона до рабочего, около 2,5 бар. Манометр HP (0–315 бар) показывает давление в баллоне, LP (0–10 бар) — давление после редуктора.',cN2Stand:'Стальная плита с упорным кольцом и стойка с двумя ленточными хомутами удерживают баллон от опрокидывания, не нагружая вентиль. Колодки на стойке и плите крепят трубку азота.',cHighVoltage:'Высоковольтный источник (+5 кВ, 10 Вт) питает эмиттер; в сценарии задано +3,5 кВ. Ограничение тока, разрядный резистор и заземлённый экран обеспечивают безопасность.',cOptics:'Три электростатические линзы с отверстиями Ø2 мм на керамических стойках фокусируют ионы из атмосферного интерфейса. Их потенциалы задаются отдельно от напряжений квадруполя; эффективность захвата ионов не рассчитывается.',bcTurbo:'Дополнительный турбомолекулярный насос HiPace 80 (67 л/с по N₂) откачивает шлюз B или вторую ступень C; это тот же каталожный узел, что у анализатора. Эффективная быстрота в сценарии — 10 л/с для B и 30 л/с для C. Выход DN 16 смотрит вверх, прямо под порт коллектора.',bcTurboRotor:'Ротор HiPace 80: вал, ступица, шесть дисков с лопатками и барабан молекулярной ступени. Чередование вращающихся и неподвижных ступеней передаёт молекулам импульс к выходу насоса; профили лопаток не воспроизводят заводские.',bcTurboMotor:'Неподвижные ступени с дистанционными кольцами, гильза молекулярной ступени и статор двигателя показаны функционально. Скрытая конструкция серийного насоса не воспроизводится.',bcReducer:'Переходной патрубок соединяет затвор высоковакуумной ветви B (DN40) с входным фланцем турбонасоса (DN63). Винты фланца DN40 вворачиваются в резьбу корпуса затвора, фланец DN63 стянут с насосом восемью болтами M8; головки винтов и болтов разнесены по радиусу, к ним есть доступ ключом.',bHighVacGate:'Нормально закрытый затвор DN40CF изолирует высоковакуумную ветвь перед турбонасосом. Его открывают только после предварительной откачки шлюза. Корпус с резьбовыми фланцами зажат между фланцем патрубка шлюза и переходным патрубком к насосу.',bRoughValve:'Клапан DN25 ISO-KF с приводом 24 В отсекает форвакуумную ветвь шлюза. Его закрывают перед открытием высоковакуумной ветви.',bcRough:'Сухой спиральный насос nXDS6i (432 × 282 × 302 мм) создаёт форвакуум для модуля без масла в тракте. Газ сжимается между неподвижной и орбитальной спиралями и выходит через закрытую камеру выхлопа к порту NW25.',bcScrollInterior:'Неподвижная и орбитальная спирали с торцевыми уплотнениями образуют серповидные карманы, которые переносят газ от периферии к центру со сжатием. Сильфон отделяет подшипники от вакуума; скрытые размеры реконструированы.',bcHose:'Магистраль из стали 316L с фланцами KF16 и KF25 соединяет модуль с насосами. Сильфонный участок компенсирует несоосность и снимает нагрузку с фланцев.',bcManifold:'Коллектор 33 × 33 × 33 мм со стенкой 2 мм объединяет порты KF16 и KF25. Раздельные каналы исключают наложение стенок двух рукавов.',bcCouplers:'Разъёмные соединения ISO-KF состоят из пары фланцев, центрирующего кольца с уплотнением и хомута. Показано функциональное представление, а не производственный чертёж.'};
  const def=(id,title,spec,kind='Собственная деталь',url='')=>{catalog[id]={title,spec,kind,url};info[id]={title,desc:EXPL[id]||spec};return id;};
  let addTo=null;   /* 1.38: группа, в которую кладутся детали (ветвь ТМН строится в своих осях); null — корень сцены */
  const add=(mesh,id,xyz)=>{mesh.userData.part=id;mesh.userData.bomId=id;mesh.userData.inletModule=mode;if(xyz)mesh.position.set(...xyz);(addTo||root).add(mesh);nodes.push(mesh);return mesh;};
  /* 1.43: группа покупного изделия (QXPurchased): в сцену входит целиком (разнос двигает группу), в списке узлов — её меши (прозрачность, признаки) */
  const addGroup=(g,id,xyz)=>{g.userData.part=id;g.userData.bomId=id;g.userData.inletModule=mode;if(xyz)g.position.set(...xyz);(addTo||root).add(g);g.traverse(m=>{if(m.isMesh){m.userData.part=id;m.userData.bomId=id;m.userData.inletModule=mode;nodes.push(m);}});return g;};
  const box=(w,h,d,x,y,z,id,mat=metal)=>add(new T.Mesh(new T.BoxGeometry(w,h,d),mat),id,[x,y,z]);
  const ring=(ri,ro,l,x,y,z,id,mat=metal,axis='z')=>{const m=annulusPlate(ri,ro,l,mat,96);if(axis==='x')m.rotation.y=Math.PI/2;if(axis==='y')m.rotation.x=-Math.PI/2;return add(m,id,[x,y,z]);};
  const cyl=(r,l,x,y,z,id,mat=metal,axis='y')=>{const m=new T.Mesh(new T.CylinderGeometry(r,r,l,64),mat);if(axis==='z')m.rotation.x=Math.PI/2;if(axis==='x')m.rotation.z=Math.PI/2;return add(m,id,[x,y,z]);};
  /* 1.35: полые детали тракта. Раньше штуцеры, гайки и переходники строились сплошными призмами и
     цилиндрами — трубка заканчивалась в толще металла, канал был «заглушён». Здесь тело со сквозным
     каналом радиуса bore; ось — локальная y (как у CylinderGeometry), центр — в середине длины. */
  const boredGeo=(outline,h,bore,seg=32)=>{const s=outline();const p=new T.Path();p.absarc(0,0,bore,0,Math.PI*2,true);s.holes.push(p);const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:seg});g.rotateX(-Math.PI/2);g.translate(0,-h/2,0);return g;};
  const hexOutline=af=>()=>{const R=af/Math.sqrt(3),s=new T.Shape();for(let k=0;k<6;k++){const a=k*Math.PI/3;k?s.lineTo(R*Math.cos(a),R*Math.sin(a)):s.moveTo(R,0);}s.closePath();return s;};
  const circOutline=r=>()=>{const s=new T.Shape();s.absarc(0,0,r,0,Math.PI*2,false);return s;};
  const plate=(w,h,d,x,y,z,holes,id,mat=metal)=>{const sh=new T.Shape();sh.moveTo(-w/2,-h/2);sh.lineTo(w/2,-h/2);sh.lineTo(w/2,h/2);sh.lineTo(-w/2,h/2);sh.closePath();for(const v of holes){const p=new T.Path();if(v.w){p.moveTo(v.x-v.w/2,v.y-v.h/2);p.lineTo(v.x-v.w/2,v.y+v.h/2);p.lineTo(v.x+v.w/2,v.y+v.h/2);p.lineTo(v.x+v.w/2,v.y-v.h/2);p.closePath();}else p.absarc(v.x,v.y,v.r,0,Math.PI*2,true);sh.holes.push(p);}return add(new T.Mesh(new T.ExtrudeGeometry(sh,{depth:d,bevelEnabled:false,curveSegments:40}),mat),id,[x,y,z]);};
  const hardware=def('bcHardware','Фланцевый крепёж CF40','ISO 4017 M6×16 (шестигранная головка под ключ 10 мм; до 1.40 — ISO 4762), A2-70, шайба ISO 7089-6; гаек нет: винты вворачиваются в резьбу корпуса затвора или фланца шлюза со стороны привода. По 6 винтов на стык.','Стандарт ISO');
  const gasket=def('bcGasket','Медная прокладка CF40','CF DN40, бескислородная медь; одноразовая прокладка. Геометрия ISO 3669.','Стандарт ISO 3669');
  const flange=def('bcFlange','Фланец CF40','ISO 3669, DN40CF, OD69.85 mm, bolt circle58.7 mm, 6×Ø6.6 mm; фланец шлюза со стороны привода — с резьбой M6; проставка ввода зонда — патрубок DN40CF 70 mm с резьбой M6 в заднем фланце.','Стандарт ISO 3669');
  /* 1.37: СТЫКИ CF40 МОДУЛЯ B — по одному комплекту на стык. До 1.37 функция cf(z) ставила фланец, медное кольцо
     на его тыльной стороне и шесть болтов с гайками в расчёте на ответный фланец, которого у стыков затвора не было:
     фланцы шлюза и переходника сидели внутри корпуса затвора, гайки торчали из его гладкого торца, медное кольцо
     выступало над торцом, головки болтов со стороны шлюза висели в воздухе и вместе с гайками стыка привода
     врезались в обечайку Ø50,8 мм (от окружности болтов Ø58,7 до обечайки всего 3,95 мм).
     Теперь у каждого стыка: фланец со сквозными отверстиями Ø6,6 мм, прокладка точно в плоскости стыка (между
     ножевыми кромками, снаружи не видна) и шесть винтов M6 с шайбами ISO 7089 (с 1.40 — ISO 4017), которые вворачиваются в
     резьбу ответной детали — корпуса затвора (VAT CF-F: резьба M6 на обоих торцах) или фланца шлюза со стороны
     привода (между окружностью болтов и обечайкой гайка не помещается). Все зазоры между прилегающими
     плоскостями — 0,02 мм. */
  const CF_BC=2.935;   /* радиус окружности отверстий: Ø58,7 мм */
  const CF_T=1.27;     /* 1.38: толщина фланца DN40CF — 12,7 мм (2,75″ × 0,5″); до 1.38 плиты были 6,46 мм */
  const cfHoles=(rBore,rHole,ph=0)=>{const h=[{x:0,y:0,r:rBore}];for(let i=0;i<6;i++){const a=ph+i*Math.PI/3;h.push({x:CF_BC*Math.cos(a),y:CF_BC*Math.sin(a),r:rHole});}return h;};
  /* плита фланца Ø69,85 × 12,7 мм от z0 в сторону +z; tapped — резьбовые отверстия M6 (Ø5 мм) вместо сквозных Ø6,6 */
  /* 1.40: резьбовые отверстия — глухие на 9,5 мм со стороны z0 (винты M6×20 заходят на 7,1 мм); до 1.40 были сквозными и с другой
     стороны фланца в торце виднелись пустые отверстия */
  function cfFlange(z0,id,rBore=2.0,tapped=false,ph=0){
    const m=tapped?add(window.QXCSG.mesh('qx140-cf40t-'+rBore,()=>{let b=window.QXCSG.lathe([[rBore,0],[3.4925,0],[3.4925,CF_T],[rBore,CF_T]],96,[0,0,0],'z');
        for(let i=0;i<6;i++){const a=i*Math.PI/3,x=CF_BC*Math.cos(a),y=CF_BC*Math.sin(a);b=b.subtract(window.QXCSG.cylinder([x,y,-.01],[x,y,.95],.25,16));}return b;},metal),id,[0,0,z0])
      :add(holedPlate(3.4925,cfHoles(rBore,.33,ph),CF_T,metal,64),id,[0,0,z0]);
    m.userData.feature=tapped?'cfFlangeTapped':'cfFlange';return m;}
  /* медная прокладка в плоскости стыка zj: по 0,1 мм в обе стороны — внутри обеих ответных деталей */
  function cfGasket(zj){const g=ring(2.02,2.42,.02,0,0,zj-.01,gasket,copper);g.userData.feature='cfGasket';return g;}
  /* шесть винтов: шайба и головка у тыльной плоскости фланца zBack, стержень идёт в сторону s (+1 — в +z) на len */
  function cfScrews(zBack,s,len=1.6,ph=0){
    for(let i=0;i<6;i++){const a=ph+i*Math.PI/3,x=CF_BC*Math.cos(a),y=CF_BC*Math.sin(a);
      ring(.32,.6,.16,x,y,s>0?zBack-.162:zBack+.002,hardware,metal).userData.feature='cfWasher';   /* шайба 6,4 / 12 × 1,6 мм */
      const u=s>0?zBack-.164:zBack+.164;                                                           /* плоскость под головкой */
      { const hg=new T.CylinderGeometry(.57735,.57735,.4,6);hg.rotateY(Math.PI/6);const hd=add(new T.Mesh(hg,metal),hardware,[x,y,u-s*.2]);hd.rotation.x=Math.PI/2;hd.userData.feature='cfScrewHead';hd.userData.standard='ISO4017-M6'; }   /* 1.40: шестигранная головка M6 под ключ 10 мм, высота 4 мм */
      const sh=cyl(.3,len,x,y,u+s*len/2,hardware,metal,'z');sh.userData.feature='cfScrewShank';sh.userData.standard='ISO4017-M6';}
  }
  /* 1.42: ШПИЛЬКИ С НИЗКИМИ ГАЙКАМИ — стык шлюза с затвором. Винт M6×20 вставляется в отверстие фланца только при
     свободном ходе 24 мм за ним (стержень 20 мм и головка 4 мм), а за фланцем шлюза через 12,3 мм начинается конус
     его обечайки Ø50,8 — вставить винт нельзя (найдено монтажным аудитом tools/qa/lib/mount.js). Шпилька
     DIN 938 M6×20 (ввинчиваемый конец 6 мм) ставится в резьбу затвора до установки шлюза, шлюз надевается на шпильки,
     гайка заводится на конец шпильки в промежутке фланец — конус: низкой гайке ISO 4035 M6 (высота 3,2 мм, под ключ 10)
     нужно 10,3 мм от фланца (шайба 1,6 + гайка 3,2 + выступ шпильки 2,3 + ход гайки 3,2), свободно 12,3; обычной
     ISO 4032 (5,2 мм) — 14,3 мм, она не помещается. Резьба и окружность болтов — по ISO 3669 (M6, Ø58,7). Низкая гайка
     держит меньшее усилие, чем обычная: класс прочности 05, момент затяжки — по паспорту затвора.
     zBack — тыльная плоскость фланца со сквозными отверстиями, s — направление к ответной детали с резьбой. */
  function cfStuds(zBack,s,ph=0){
    for(let i=0;i<6;i++){const a=ph+i*Math.PI/3,x=CF_BC*Math.cos(a),y=CF_BC*Math.sin(a);
      ring(.32,.6,.16,x,y,s>0?zBack-.162:zBack+.002,hardware,metal).userData.feature='cfWasher';   /* шайба ISO 7089 6,4 / 12 × 1,6 мм */
      const u=s>0?zBack-.164:zBack+.164;                                                           /* опорная плоскость гайки */
      { const ng=new T.CylinderGeometry(.57735,.57735,.32,6);ng.rotateY(Math.PI/6);const nt=add(new T.Mesh(ng,metal),hardware,[x,y,u-s*.16]);nt.rotation.x=Math.PI/2;nt.userData.feature='cfThinNut';nt.userData.standard='ISO4035-M6'; }
      const tip=u-s*(.32+.23),end=zBack+s*(CF_T+.002+.6);                                          /* выступ 2,3 мм; в резьбе затвора 6 мм */
      const sh=cyl(.3,Math.abs(end-tip),x,y,(tip+end)/2,hardware,metal,'z');sh.userData.feature='cfStudShank';sh.userData.standard='DIN938-M6x20';}
  }
  const stand=def('bcStand','Опорная рама сменного модуля','QX-BC-FR: сварные профили 316L, отдельные опоры до пола, седла с разрезными хомутами; турбонасос опирается кронштейном на отверстия M5 своего основания.','Собственные детали QX');
  function support(z,r=2.54,width=1){const top=-r-.15;for(const x of[-3.5,3.5]){box(.8,top-.15-floorY-.3,.8,x,(top-.15+floorY+.3)/2,z,stand,dark);cyl(.65,.3,x,floorY+.15,z,stand,dark);}box(8,.3,Math.min(1,width),0,top-.15,z,stand,dark);ring(r+.01,r+.16,width-.02,0,0,z-width/2+.01,stand,dark);}   /* 1.40: поперечина не шире хомута (узкая опора привода врезалась в муфту) */
  function pipe(points,outer,inner,id,mat=metal,q){
    const bendK=(q&&q.bend)||3;   /* 1.40: радиус колена в долях наружного радиуса (по умолчанию 3) */
    const controls=points.map(v=>new T.Vector3(...v)),pts=[controls[0].clone()], bendRadii=[];
    const straight=p=>{const last=pts[pts.length-1],n=Math.max(2,Math.ceil(last.distanceTo(p)/.1));for(let j=1;j<=n;j++)pts.push(last.clone().lerp(p,j/n));};
    for(let k=1;k<controls.length-1;k++){const a=controls[k-1],b=controls[k],c=controls[k+1],v=b.clone().sub(a),w=c.clone().sub(b),lv=v.length(),lw=w.length();v.normalize();w.normalize();const dot=Math.max(-.999999,Math.min(.999999,v.dot(w))),angle=Math.acos(dot),tan=Math.tan(angle/2),cut=Math.min(outer*bendK*tan,lv*(k===1?.95:.48),lw*(k===controls.length-2?.95:.48));if(angle<1e-4){straight(b);continue;}const radius=cut/tan,p=b.clone().addScaledVector(v,-cut),q=b.clone().addScaledVector(w,cut),n=w.clone().addScaledVector(v,-dot).normalize(),center=p.clone().addScaledVector(n,radius),axis=v.clone().cross(w).normalize(),rad=p.clone().sub(center);bendRadii.push(radius);straight(p);const steps=Math.max(20,Math.ceil(angle/.04));for(let j=1;j<=steps;j++)pts.push(center.clone().add(rad.clone().applyAxisAngle(axis,angle*j/steps)));}
    straight(controls[controls.length-1]);const curve=new T.CatmullRomCurve3(pts,false,'centripetal');// One watertight wall mesh: outer skin, reversed inner skin and annular end faces.
    const seg=(q&&q.seg)||192,sides=(q&&q.sides)||48,frames=[],verts=[],norms=[],uv=[];let normal=null;
    const uvLength=curve.getLength()/(2*Math.PI*outer);
    for(let i=0;i<=seg;i++){const u=i/seg,p=curve.getPointAt(u),t=curve.getTangentAt(u).normalize();if(!normal)normal=new T.Vector3(Math.abs(t.y)<.9?0:1,Math.abs(t.y)<.9?1:0,0);normal.addScaledVector(t,-normal.dot(t)).normalize();const binormal=t.clone().cross(normal).normalize();frames.push({p,t,n:normal.clone(),b:binormal});}
    const point=(i,j,r)=>{const f=frames[i],a=j/sides*Math.PI*2,n=f.n.clone().multiplyScalar(Math.cos(a)).addScaledVector(f.b,Math.sin(a));return {p:f.p.clone().addScaledVector(n,r),n,u:i/seg*uvLength,v:j/sides};};
    const tri=(a,b,c,sign,cap)=>{for(const v of[a,b,c]){verts.push(v.p.x,v.p.y,v.p.z);const n=cap||v.n.clone().multiplyScalar(sign);norms.push(n.x,n.y,n.z);uv.push(v.u,v.v);}};
    for(let i=0;i<seg;i++)for(let j=0;j<sides;j++){for(const [r,sign]of[[outer,1],[inner,-1]]){const a=point(i,j,r),b=point(i,j+1,r),c=point(i+1,j,r),d=point(i+1,j+1,r);if(sign>0){tri(a,b,c,sign);tri(b,d,c,sign);}else{tri(a,c,b,sign);tri(b,c,d,sign);}}}
    for(const i of[0,seg])for(let j=0;j<sides;j++){const a=point(i,j,outer),b=point(i,j+1,outer),c=point(i,j,inner),d=point(i,j+1,inner),n=frames[i].t.clone().multiplyScalar(i===0?-1:1);if(i===0){tri(a,c,b,1,n);tri(b,c,d,1,n);}else{tri(a,b,c,1,n);tri(b,d,c,1,n);}}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('normal',new T.Float32BufferAttribute(norms,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo._path=frames.map(f=>f.p);geo._tubeR=outer;
    geo._qxSweep={rows:seg+1,facets:sides,inner:true,pipe:true,radius:outer};
    const m=add(new T.Mesh(geo,mat),id);m.userData.hollowBox=true;m.userData.wallRole='closedPipe';m.userData.bore={outer,inner,segments:seg,sides};m.userData.bendRadiiMm=bendRadii.map(r=>10*r);m.userData.centerline=frames.map(f=>[f.p.x,f.p.y,f.p.z]);return curve;}
  /* 1.34: ПРИВАРНОЙ ПАТРУБОК С СЕДЛОВЫМ РЕЗОМ.
     Раньше патрубки к камерам были прямыми трубами с плоским торцом в одной точке оси: у трубы
     почти того же диаметра, что и камера, торец касался обечайки только посередине, а по бокам
     оставалась щель-«полумесяц» (у патрубка ТМН ступени 2 C — до 12 мм, у магистрали ступени 1 — 4,4 мм).
     Здесь ось патрубка — радиальное направление ang обечайки (ось обечайки — z через x = y = 0);
     наружная кромка торца вырезана по цилиндру Rc = R − 0,02 (0,2 мм в толще стенки), поэтому наружная
     поверхность входит в обечайку точно по линии пересечения; кромка канала — по самой обечайке R. Канал патрубка ri продолжается сверлёным
     отверстием обечайки (порт saddle:true, r = ri + 0,01 — уступ 0,1 мм, стенка не выступает в канал).
     Сварной шов — валик по линии пересечения наружной поверхности с обечайкой. */
  function saddleStub(id,mat,o){
    const N=o.seg||96,R=o.R,Rc=R-(o.embed!==undefined?o.embed:.02),Ri0=R-(o.embedIn||0),d=new T.Vector3(Math.cos(o.ang),Math.sin(o.ang),0),l=new T.Vector3(-Math.sin(o.ang),Math.cos(o.ang),0),ez=new T.Vector3(0,0,1),c0=new T.Vector3(o.cx||0,o.cy||0,0);   /* 1.35: c0 — ось обечайки (x, y) */
    const P=(s,rho,c,sn)=>d.clone().multiplyScalar(s).addScaledVector(l,rho*c).addScaledVector(ez,o.z0+rho*sn).add(c0);
    const sat=(rho,c,Rx=Rc)=>Math.sqrt(Math.max(0,Rx*Rx-rho*rho*c*c));
    const pos=[],nrm=[],push=(p,n)=>{pos.push(p.x,p.y,p.z);nrm.push(n.x,n.y,n.z);},tri=(a,b,c)=>{push(a[0],a[1]);push(b[0],b[1]);push(c[0],c[1]);};
    const e=v=>new T.Vector3(-v.x,-v.y,0).normalize();
    for(let j=0;j<N;j++){
      const f0=j/N*Math.PI*2,f1=(j+1)/N*Math.PI*2,c0=Math.cos(f0),s0=Math.sin(f0),c1=Math.cos(f1),s1=Math.sin(f1);
      const n0=l.clone().multiplyScalar(c0).addScaledVector(ez,s0),n1=l.clone().multiplyScalar(c1).addScaledVector(ez,s1),m0=n0.clone().negate(),m1=n1.clone().negate();
      const oA=P(sat(o.ro,c0),o.ro,c0,s0),oB=P(sat(o.ro,c1),o.ro,c1,s1),oC=P(o.sEnd,o.ro,c1,s1),oD=P(o.sEnd,o.ro,c0,s0);
      const iA=P(sat(o.ri,c0,Ri0),o.ri,c0,s0),iB=P(sat(o.ri,c1,Ri0),o.ri,c1,s1),iC=P(o.sEnd,o.ri,c1,s1),iD=P(o.sEnd,o.ri,c0,s0);
      tri([oA,n0],[oB,n1],[oD,n0]);tri([oB,n1],[oC,n1],[oD,n0]);              /* наружная поверхность */
      tri([iA,m0],[iD,m0],[iB,m1]);tri([iB,m1],[iD,m0],[iC,m1]);              /* канал */
      tri([oA,e(oA)],[iA,e(iA)],[oB,e(oB)]);tri([oB,e(oB)],[iA,e(iA)],[iB,e(iB)]);   /* седловой торец на цилиндре Rc */
      tri([oD,d],[oC,d],[iD,d]);tri([oC,d],[iC,d],[iD,d]);                    /* плоский торец */
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nrm,3));g.computeBoundingSphere();
    const m=add(new T.Mesh(g,mat),id);m.userData.feature=o.feature||'saddleStub';m.userData.embedded='приварной патрубок: седловой торец в толще стенки обечайки на 0,2 мм, шов — валик';m.userData.saddle={ang:o.ang,z0:o.z0,R,Rc,ri:o.ri,ro:o.ro,sEnd:o.sEnd,cx:o.cx||0,cy:o.cy||0};
    if(o.bead){const pts=[];for(let j=0;j<N;j++){const f=j/N*Math.PI*2,c=Math.cos(f),s=Math.sin(f);pts.push(P(Math.sqrt(Math.max(0,R*R-o.ro*o.ro*c*c)),o.ro,c,s));}
      const w=add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts,true,'centripetal'),N*2,o.bead,10,true),o.beadMat||mat),id);w.userData.feature='portWeldBead';w.userData.weldOf=m.userData.feature;}
    return m;
  }
  // Inventory covers actual geometry. Catalogue label does not assert imported manufacturer CAD.
  const legacy={transferLine:['Swagelok DH / трубка 1/4″','6LVV-DH6BW6-P-C-29938; SS 316L Ø6.35×0.889 mm; QX-A-TL, собственная гибка.','https://www.swagelok.com.cn/downloads/webcatalogs/en/corp-0130.pdf'],aSupport:['Опора линии A','QX-A-SUP: консоль лонжерона рамы тем же профилем, боковые накладки стыка на 2 болтах M3; стойка 316L на опорной пластине (4 × M3) точно под хомутом; хомут с лапкой, Al₂O₃-вкладыш.'],evaporationFurnace:['Печь-десорбер A','QX-H40 Ø4×16 mm, 24 V 40 W; собственный нагреватель NiCr80/MgO/316L; выводы — керамический двухконтактный разъём на переднем торце, гермоввод термопары — обжимной, в резьбовом гнезде крышки.'],leakValve:['Натекатель A','Swagelok SS-4BMG — выбранный регулирующий клапан; функциональная геометрия.'],turbo:['Турбонасос анализатора','Pfeiffer HiPace80 DN63CF PMP03941; He58 / N₂67 L/s; расчёт 1.32: 8,4·10⁻⁶ Торр в источнике при 0,01 sccm He (запас 19 % к 1·10⁻⁵); внешняя форма упрощена.'],backing:['Форвакуумный насос A','Pfeiffer MVP015-2 AC PKT05100; 0,5 м³/ч, 3,5 гПа (4,5 гПа с газобалластом); штатная пара HiPace 80 (HiCube 80 Eco); расчёт 1.32: форвакуум 4,5 гПа при допустимых 22 гПа, откачка до 22 гПа за 34 с при разгоне ТМН 102 с; габарит 286.5×163×154 mm; внутренности функциональные, не заводская CAD.'],gasRegulator:['Редуктор He','GCE DRUVA PUR CSLHESJ: одноступенчатый, нержавеющая сталь, мембрана Hastelloy, седло PCTFE; вход до 300 бар, выход до 6 бар (манометр LP на 10 бар, уставка 2,5 бар), предохранительный клапан и запорный вентиль LP; присоединение баллона — по региональному стандарту.','https://www.gcegroup.com/files/pdf-downloads/DRUVA/DRUVA%20PUR/Datasheets%20EN/CSLHESJ_Stainless_steel.pdf'],inletController:['Электроника A','QX-CTRL-24 в термоотсеке электрического блока: терморегулятор 96×48, закрытый источник 24 В 4,5 А (тип LRS-100-24; расчётная нагрузка 93,5 Вт, запас 15,5 %), DC-SSR на теплоотводе, ограничитель температуры с ручным сбросом.'],mainsCable:['Сетевое подключение','QX-EC: ввод IEC 60320 C14 со встроенным предохранителем T 4 А (ток блока 2,3 А: БП 1,2 А + насос 1,1 А), кабель H05VV-F 3×1,0 мм² к клеммной коробке стенда (ввод PG7); шнур C13/C14 к форвакуумному насосу.']};
  const allLegacy=[];root.traverse(o=>{if(!o.isMesh)return;allLegacy.push(o);});
  const inherited=o=>{for(let p=o;p;p=p.parent)if(p.userData?.part)return p.userData.part;return 'unclassified';};
  let seq=0;for(const o of allLegacy){const tag=inherited(o),key='QX-'+tag+'-'+String(++seq).padStart(4,'0');o.userData.componentId=key;const l=legacy[tag];o.userData.componentText=l?l[1]:'QX-'+tag+': собственная параметрическая деталь. Размеры относятся к выбранной сетке; это не серийный артикул.';}
  aObjects.forEach(o=>{if(mode!=='A'){o.visible=false;o.traverse(n=>{n.visible=false;n.userData.moduleHidden=true;});}});   /* 1.37: метка — сброс анимации A не возвращает видимость скрытым деталям */
  if(mode==='D')return QXBuildRefractory(ctx);
  if(mode==='C')root.traverse(o=>{if(['filament','repeller','anode'].includes(inherited(o)))o.visible=false;});   /* 1.36: и анодная сетка */
  let loader=null,gate=null,gateSpring=null,auxSpring=null,gateStem=null,gateClevis=null,auxClevis=null,auxPlate=null,auxStem=null,roughPlate=null,roughStem=null,roughSpring=null,probe=[],sample=null,homeZ=-37.8,workZ=sourceRepZ+.04,BGZ=-31.426,MANX=mode==='B'?-29.771:-19.021,NXX=mode==='B'?-59.2:-55,HDRZ=mode==='B'?-37.8:-42.5,HDRY=floorY+38.6,flowCurve=null,headMeshes=[],esiMeshes=[],corona=null,gatePiston=null,auxPiston=null,syringeMoving=[],spray=[];
  const state={t:-1,phase:'IDLE',fault:null,gateOpen:false,hvOn:false,probeInserted:false},saved=new Map(),arrows=[];let orbitG=null,orbitFollow=[],orbitBellows=null;
  /* 1.32: эксцентриситет кривошипа постоянен — орбитальная спираль всегда стоит на своей орбите
     (в покое — в последней фазе), а не «выплывает» из центра при пуске и не втягивается при
     остановке. Разгон и выбег задаёт только скорость двигателя (motion.speed). */
  const ORBIT_E=.85;
  function placeOrbit(a){const ex=ORBIT_E*Math.cos(a),ey=ORBIT_E*Math.sin(a);
    if(orbitG)for(const n of orbitG.userData.members){const h=n.userData.orbitHome;if(h)n.position.set(h.x+ex,h.y+ey,h.z);}
    for(const n of orbitFollow){const h=n.userData.orbitHome;n.position.set(h.x+ex,h.y+ey,h.z);}
    if(orbitBellows){const g=orbitBellows.geometry,p=g.attributes.position,o=orbitBellows.userData.rest,z0=orbitBellows.userData.z0,z1=orbitBellows.userData.z1;
      for(let i=0;i<p.count;i++){const t=Math.max(0,Math.min(1,(o[3*i+1]-z0)/(z1-z0))),s=t*t*(3-2*t);p.setXYZ(i,o[3*i]+ex*s,o[3*i+1],o[3*i+2]-ey*s);}
      p.needsUpdate=true;g.computeBoundingSphere();}}
  if(mode==='B'){
    const chamber=def('bChamber','Вакуумный шлюз B','QX-B-LL40: 316L, OD50.8 / ID47.5 mm, к затвору — конический переход и горловина OD38.1 / ID34.8 mm; длина 80 mm; CF40: со стороны привода — резьба M6, со стороны затвора — сквозные Ø6.6. Проба загружается только при закрытом затворе.');
    add(new T.Mesh(thickShell(perforatedShell(2.54,6.0,-38.8,[{theta:0,z:-37.8,r:.61,saddle:true},{theta:Math.PI,z:-37.8,r:1.66,saddle:true},{theta:Math.PI/2,z:-37.8,r:1.06,saddle:true},{theta:0,z:-40.05,r:.2386,saddle:true}],96,60),2.54,.165),metal),chamber);   /* 1.38: порты — за сдвинутыми клапанами */
    /* 1.37: ГОРЛОВИНА ШЛЮЗА К ЗАТВОРУ. Между окружностью болтов CF40 (Ø58,7) и обечайкой Ø50,8 всего 3,95 мм — головка
       винта M6 (Ø10) туда не помещается и врезалась в обечайку. Обечайка Ø50,8 теперь кончается за патрубком ТМН
       (z = −35,8); дальше приварной конический переход и горловина Ø38,1 / 34,8 мм с фланцем CF40 (сквозные отверстия):
       за фланцем свободно садятся шайбы и головки винтов стыка с затвором, ключ подходит по оси винта снаружи обечайки.
       Сварные швы — валики по обоим стыкам горловины. */
    { const P=[[2.37,-35.82],[2.535,-35.82],[2.535,-35.82],[1.905,-35.25],[1.905,-35.25],[1.905,-34.450],[1.905,-34.450],[1.74,-34.450],[1.74,-34.450],[1.74,-35.25],[1.74,-35.25],[2.37,-35.82]].map(([r,z])=>new T.Vector2(r,z));
      const neck=add(new T.Mesh(new T.LatheGeometry(P,96),metal),chamber);neck.rotation.x=Math.PI/2;neck.userData.feature='lockNeck';
      for(const [R,z] of[[2.535,-35.80],[1.95,-34.47]])add(new T.Mesh(new T.TorusGeometry(R,.045,8,96),metal),chamber,[0,0,z]).userData.feature='lockNeckWeld'; }
    /* 1.34: седловые приварные патрубки шлюза: к ТМН (через затвор, до x = −4,0) и к форвакуумному клапану (сверху, до его плиты y = 7,0) */
    saddleStub(chamber,metal,{ang:Math.PI,z0:-37.8,R:2.54,ri:1.65,ro:1.85,sEnd:6.75,bead:.09,feature:'turboWeldStub'});   /* 1.38: конец — в расточке фланца CF40; 1.42: патрубок на 18 мм длиннее (фланец x −6,12…−7,39): винт M6×20 стыка J1 вставляется только при свободном ходе 20 мм за головкой, а у двух винтов со стороны привода его перекрывал фланец шлюза — оставалось 4 мм */
    saddleStub(chamber,metal,{ang:Math.PI/2,z0:-37.8,R:2.54,ri:1.05,ro:1.25,sEnd:4.61,bead:.07,feature:'roughWeldStub'});   /* 1.38: +2,5 мм — за резьбовым фланцем шлюза 12,7 мм; 1.41: над патрубком ТМН (z −37,8) и до y = 8,5 — порт клапана соосен тройнику откачки */

    cfFlange(-41.798,flange,2.0,true);cfGasket(-41.8);   /* 1.37: стык с приводом — фланец шлюза с резьбой M6 */
    cfFlange(-34.448,flange,1.75,false,Math.PI/6);cfGasket(-33.176);cfStuds(-34.448,1,Math.PI/6);   /* стык с затвором (1.38: фланец 12,7 мм, плоскость стыка −33,176); 1.42: шпильки M6 в резьбу переднего торца затвора и низкие гайки — см. cfStuds */
    yield 39;
    const loadId=def('bLoadPort','Загрузочная крышка B','QX-B-LOAD: боковой канал ID12 mm; открытие только при изоляции шлюза.');saddleStub(loadId,metal,{ang:0,z0:-37.8,R:2.54,ri:.6,ro:.85,sEnd:3.0,bead:.05,feature:'loadPortStub'});
    const gateId=def('bGate','Изолирующий затвор B','VAT 01032-CE21: NC, DN40 CF-F (резьба M6 на обоих торцах), 5–7 bar, индикатор положения. Наружный контур — по габаритному чертежу VAT 316619: 35 мм между фланцами, диск корпуса Ø76,5 мм, привод 70 × 70 мм, 265,5 мм от оси прохода до верха. Механизм внутри показан функционально.','Каталожный выбор','https://www.vatgroup.com/series/mini-uhv-gate-valve/01032-CE21');
    /* 1.37: КОРПУС ЗАТВОРА. Торцевые плиты 80 × 140 × 10 мм несут фланцы CF-F (резьба M6 под винты ответных фланцев),
       между ними — проставка 10 мм: щель тарелки, боковые стенки 9 мм со стяжными винтами, дно и крышка. Шток и
       привод — по оси корпуса (z = −32,3; с 1.38 — −31,676: фланцы CF40 толщиной 12,7 мм). До 1.37 ось штока стояла на 11,45 мм ближе к источнику: цилиндр привода
       свисал за задний торец на 10 мм, а поперечная втулка у его основания торчала из торца. Тарелка в закрытом
       положении прижата к седлу на задней плите и связана со штоком серьгой; шток доходит до поршня привода. */
    const GZ=BGZ;   /* 1.38: −31,676 — затвор сдвинут к источнику на 6,24 мм под фланцы CF40 толщиной 12,7 мм */
    /* 1.40: КОРПУС ЗАТВОРА — одно тело (QXCSG) вместо двух плит, трёх проставок, крышки-пластины и «стяжных винтов» (кольца на переднем
       торце, стержни которых оставались внутри корпуса — снаружи кольца «висели»): проход Ø40 по оси линии; полость тарелки 62 × 134 × 10 мм;
       верхняя стенка 3 мм с каналом штока Ø2 и канавкой уплотнительного кольца; на обоих торцах CF-F — по шесть глухих резьбовых отверстий
       M6 глубиной 8,5 мм (винты M6×20 стыков заходят на 7,1 мм, до полости остаётся 1,5 мм). Уплотнение — кольцо FKM на тарелке, прижатое
       к задней стенке полости вокруг прохода. Габарит 80 × 140 × 30 мм — по каталогу VAT 01032; внутренняя форма функциональная. */
    const CSG=window.QXCSG;
    /* 1.43: ЗАТВОР — VAT 01032-CE21 по габаритному чертежу 316619 rev A (QXPurchased.vat010): между плоскостями фланцев 35 мм (было 30), диск корпуса Ø76,5 с шейкой
       60 × 16 мм и фланцем крышки 70 × 45 мм (был брус 80 × 140 × 30), привод 70 × 70 мм высотой до 265,5 мм от оси прохода (был 30 × 30 мм до 167 мм), резьба 6 × M6
       на Ø58,7 с отверстием на оси привода (рисунок повёрнут на 30°), разъём индикатора положения, порт воздуха G1/8″. Плоскость стыка со шлюзом (−33,176) сохранена,
       стык с переходником сдвинут к источнику на 5 мм (−29,676). Тарелка, серьга, шток, поршень и пружина — тела построителя (исходные места в userData). */
    const GV=window.QXPurchased.vat010({});addGroup(GV.group,gateId,[0,0,GZ]);gate=GV.plate;gateClevis=GV.clevis;gateStem=GV.stem;gatePiston=GV.piston;gateSpring=GV.spring;window.QXGateGeometry=Object.assign({centerZmm:GZ*10},GV.dims);
    const adapter=def('bAdapter','Переход зонда к EI-источнику','QX-B-AD: глухой фланец CF40 (сквозные Ø6.6 mm) с приварной трубкой ID6.4428 / OD9.6 mm; 316L. Кювета OD4 mm проходит апертуру репеллера ID4.956 mm.');
    /* 1.37: переходник — глухой фланец CF40 с каналом Ø6,7 мм и приварной трубкой канала; притянут к заднему торцу
       затвора шестью винтами, головки — на тыльной стороне фланца (со стороны источника). До 1.37 фланец переходника
       сидел внутри корпуса затвора, а на гладком торце затвора торчали гайки и медное кольцо. Признак
       adapterReducerDisc сохранён с 1.36: фланец и есть переходной диск. */
    cfFlange(GZ+1.752,adapter,.335,false,Math.PI/6).userData.feature='adapterReducerDisc';cfGasket(GZ+1.75);cfScrews(GZ+1.752+CF_T,-1,2.0,Math.PI/6);   /* 1.38: −30,174…−28,904 */
    ring(.32214,.48,capiZ-(GZ+2.1)-.003,0,0,GZ+2.1,adapter);
    const drive=def('bDrive','Линейный магнитный ввод','Ferrovac MD40HT-0200-0030; DN40CF, stroke200 mm, retracted tip30 mm, 60 N, bakeout≤200 °C; на проставке CF40 70 mm (шток ввода Ø8 mm не доходит до канала переходника).','Каталожный выбор','https://ferrovac.com/solutions/high-torque-linear-rotary-feedthrough');
    /* 1.43: ВВОД — Ferrovac MD40HT-0200-0030 по чертежу MD40HT Rev D (QXPurchased.md40ht): фланец Ø69,5 × 13 мм, направляющая труба, наружная магнитная каретка
       Ø23,7 × 100 мм с ходом 200 мм, в вакууме шток Ø8 с резьбой M4 (втянутая длина 30 мм). До 1.43 — труба Ø22,4 × 235 мм с муфтой Ø31 × 35 мм, шток зонда Ø2 мм
       длиной 260 мм шёл через всю трубу. Каретка и шток двигаются вместе с зондом; труба опирается на стойку хвостовиком за зоной хода каретки. */
    /* 1.43: ПРОСТАВКА CF40 70 мм МЕЖДУ ШЛЮЗОМ И ВВОДОМ. Шток ввода Ø8 мм выступает за фланец на 30 мм во втянутом положении и проходит вместе
       с зондом 150 мм — от загрузочного порта до источника; без проставки он доходил до канала переходника Ø6,7 мм и упирался в него. С проставкой
       шток останавливается в корпусе открытого затвора, за 11 мм до переходника; через канал проходит только шток зонда Ø2 мм. Проставка — одно
       тело QXCSG: два фланца DN40CF и труба Ø38,1 × 1,65 мм; в переднем фланце сквозные отверстия Ø6,6, в заднем — глухие резьбовые M6 под винты ввода. */
    const NIP=7.0,zNF=-41.802,zNR=zNF-NIP;
    { const nip=add(window.QXCSG.mesh('qx143-cf40nipple-'+NIP,()=>{let b=window.QXCSG.lathe([[1.74,zNR],[3.4925,zNR],[3.4925,zNR+CF_T],[1.905,zNR+CF_T],[1.905,zNF-CF_T],[3.4925,zNF-CF_T],[3.4925,zNF],[1.74,zNF]],96,[0,0,0],'z');
        for(let i=0;i<6;i++){const a=i*Math.PI/3,x=CF_BC*Math.cos(a),y=CF_BC*Math.sin(a);b=b.subtract(window.QXCSG.cylinder([x,y,zNR-.01],[x,y,zNR+.95],.25,16)).subtract(window.QXCSG.cylinder([x,y,zNF-CF_T-.01],[x,y,zNF+.01],.33,16));}return b;},metal),flange,[0,0,0]);
      nip.userData.feature='cfNippleTapped';nip.userData.standard='DN40CF, 70 mm'; }
    cfScrews(zNF-CF_T,1,2.0);cfGasket(zNR-.002);   /* винты M6×20 проставки — в резьбу фланца шлюза; прокладка стыка проставка | ввод */
    const MD=window.QXPurchased.md40ht({}),zDF=zNR-.004;addGroup(MD.group,drive,[0,0,zDF]);addGroup(MD.carriage,drive,[0,0,zDF]);addGroup(MD.shaft,drive,[0,0,zDF]);probe.push(MD.carriage,MD.shaft);
    cfScrews(zDF+MD.zBack,1,2.0);window.QXDriveGeometry=Object.assign({flangeFaceMm:zDF*10,endMm:(zDF+MD.zEnd)*10,nippleMm:NIP*10},MD.dims);   /* винты M6×20 — через фланец ввода 13 мм в резьбу фланца шлюза */
    const rodId=def('bRod','Шток зонда B','QX-B-PR: 316L, Ø2 mm, керамическая развязка Al₂O₃; ход по геометрии источника, без касания апертуры.');
    /* 1.43: шток зонда — короткий стержень Ø2 мм с резьбовым хвостовиком M4 в торце штока ввода и керамической втулкой у кюветы */
    /* шток зонда — цилиндр Ø2 мм (канал переходника Ø6,7 мм проходит с зазором) и резьбовой хвостовик M4 в торце штока ввода */
    const zTip=zDF+MD.tipZ,zT0=zTip-MD.threadDepth+.012,zR1=homeZ-.332;
    const rodTh=cyl(.163,zTip+.002-zT0,0,0,(zT0+zTip+.002)/2,rodId,metal,'z');rodTh.userData.feature='probeRodThread';
    const zRod=zTip+.002,rodLength=zR1-zRod;
    // The final 1.78 mm forms a shallow locating taper for the removable cup.
    const rodProfile=[[0,0],[.1,0],[.1,rodLength-.178],[.088,rodLength],[0,rodLength]];
    const rod=add(new T.Mesh(new T.LatheGeometry(rodProfile.map(([r,z])=>new T.Vector2(r,z)),64),metal),rodId,[0,0,zRod]);
    rod.rotation.x=Math.PI/2;rod.userData.feature='probeRod';probe.push(rodTh,rod);
    { const ins=ring(.102,.17,.36,0,0,zR1-.60,rodId,ceramic);ins.userData.feature='probeRodInsulator';probe.push(ins); }
    yield 42;
    const cup=def('bCup','Кювета прямого зонда','QX-B-CUP: платина, OD4 / ID3.4 ×6 mm, дно0.3 mm; Al₂O₃-держатель. Для десорбируемых/испаряемых веществ, не любых твёрдых тел.');
    loader=QXBuildBLoader({T,add,ring,cyl,holedPlate,homeZ,loadId,cup,metal,dark,probe,ease});
    /* 1.36: ПЕЧЬ ЗОНДА — ЗА ПЛИТОЙ РЕПЕЛЛЕРА. До 1.36 кольцевая печь Ø12 × 6,5 мм стояла перед репеллером, в самой
       зоне ионизации: перекрывала путь электронов от катода к оси и подходила к вершине скиммера на 0,1 мм.
       Теперь печь Ø4,8/8,4 × 2 мм охватывает основание кюветы за плитой репеллера и опирается на неё через
       керамическую шайбу; устье кюветы выходит сквозь апертуру репеллера внутрь анодной сетки, на 1 мм
       за плоскость катода. Выводы нагревателя идут от ввода в крышке прямо к печи и плиту репеллера больше
       не пересекают (отверстия и втулки 1.35 в ней не нужны). */
    const heater=def('bHeater','Станция нагрева зонда','QX-B-HT: радиационная печь 24 V 40 W, Al₂O₃ / NiCr80; уставка≤300 °C. Стоит за плитой репеллера на керамической шайбе и греет основание кюветы; устье кюветы — в зоне ионизации. Холодный фланец и привод отделены штоком и экраном.');
    const repBackZ=sourceRepBackZ??(sourceRepZ-.08625),ovZ1=repBackZ-.02,ovZ0=ovZ1-.2,ovMid=(ovZ0+ovZ1)/2;
    const feed=def('bHeaterFeed','Двухконтактный ввод нагревателя','QX-B-EF: Al₂O₃, два Ni-контакта Ø0.5 mm, 24 V. Отдельное отверстие в крышке источника, герметичный металл-керамический узел.');
    /* 1.41: ввод — на x = 20 мм (было 14): между ним и гайкой капилляра на крышке проходят губки рожкового ключа */
    const FX=2.0;add(holedPlate(.21,[{x:0,y:-.07,r:.027},{x:0,y:.07,r:.027}],.8,ceramic,32),feed,[FX,0,capOutZ-.5]);ring(.21,.22,.3,FX,0,capOutZ-.2,feed,copper);ring(.22,.36,.2,FX,0,capOutZ-.2,feed);
    for(const y of [-.07,.07])cyl(.025,1,FX,y,capOutZ-.3,feed,metal,'z').userData.feature='probeFeedPin';
    QXConnections.probeOven(root,{heater,feed,capOutZ,ovZ0,ovZ1,FX,register:m=>{
      m.userData.bomId=m.userData.part;m.userData.inletModule=mode;nodes.push(m);
    }});
    // Gate mass is carried by its own frame, not by the small source adapter.
    box(8,.3,2.9,0,-3.977,GZ,stand,dark);for(const x of[-3.5,3.5])box(.6,-4.127-floorY,.8,x,(-4.127+floorY)/2,GZ,stand,dark);   /* 1.43: плита — под диском корпуса Ø76,5 (низ y = −38,25) */   /* 1.37: плита рамы короче корпуса — фланцы стыков снаружи */
    support(zDF+MD.zEnd+.45,.55,.5);   /* 1.43: опора хвостовика трубы MD40HT за зоной хода каретки (на трубе в зоне хода хомут ставить нельзя) */   /* 1.38: передняя опора привода — за фланцем 12,7 мм */
    /* 1.37: ложемент шлюза под обечайкой Ø50,8 — между патрубком ТМН и переходом к горловине (хомут 1.36 стоял на месте
       горловины, где теперь шайбы и головки винтов стыка с затвором): седло с вырезом R25,42 по обечайке (зазор
       0,02 мм) и две стойки до пола. */
    { const R=2.542,hw=1.7,yb=-3.05,yt=-Math.sqrt(R*R-hw*hw),sh=new T.Shape();sh.moveTo(-hw,yb);sh.lineTo(hw,yb);sh.lineTo(hw,yt);sh.absarc(0,0,R,Math.atan2(yt,hw),Math.atan2(yt,-hw),true);sh.lineTo(-hw,yb);
      add(new T.Mesh(new T.ExtrudeGeometry(sh,{depth:.6,bevelEnabled:false,curveSegments:48}),dark),stand,[0,0,-36.48]).userData.feature='lockSaddle';
      for(const x of[-1.25,1.25]){box(.5,yb-floorY-.3,.5,x,(yb+floorY+.3)/2,-36.18,stand,dark);cyl(.5,.3,x,floorY+.15,-36.18,stand,dark);} }
    const vent=def('bVent','Откачка и напуск шлюза','Swagelok SS-4H-VCR, ручная изоляция; отдельные каналы откачки/чистого N₂. Напуск разрешён только после извлечения зонда и закрытия затвора.','Каталожный выбор','https://products.swagelok.com/en/c/straight-pattern-manual-actuation/p/SS-4H-VCR');
    /* 1.43: КЛАПАН НАПУСКА — Swagelok SS-4H-VCR по каталогу MS-01-36 (QXPurchased.hvcr): 53,8 мм по торцам VCR, корпус 22,3 × 20,6 × 20,3 мм, рукоятка Ø35,1 мм,
       высота 60,5 мм. До 1.43 узел был в четыре раза меньше каталожного (трубка Ø2,6 мм, корпус 7 × 5 × 3 мм). Теперь к обечайке шлюза приварен патрубок 1/4″
       (седловой рез, отверстие Ø4,8 мм в стенке), к нему встык — ниппель VCR; клапан стоит за наружным диаметром фланца шлюза — гайки 3/4″ доступны ключу.
       На свободном конце — ниппель под линию чистого N₂ с транспортным колпачком (линия подводится на месте). */
    { const HV=window.QXPurchased.hvcr({name:'ventValve',tubes:[1.9,.6]}),xS=4.0,xV=xS+.6+HV.zNutBack,zv=-40.05;
      saddleStub(vent,metal,{ang:0,z0:zv,R:2.54,ri:.2286,ro:.3175,sEnd:xS,bead:.04,feature:'ventWeldStub'});
      const gw=add(new T.Mesh(new T.TorusGeometry(.3295,.03,10,48),metal),vent,[xS,0,zv]);gw.rotation.y=Math.PI/2;gw.userData.feature='ventGlandWeld';
      HV.group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0,0,-1),new T.Vector3(0,1,0),new T.Vector3(1,0,0)));addGroup(HV.group,vent,[xV,0,zv]);
      const xT=xV+HV.tubeEnd[0],cap=add(window.QXCSG.mesh('qx143-ventCap',()=>window.QXCSG.lathe([[.3195,-.5],[.42,-.5],[.42,.16],[0,.16],[0,.02],[.3195,.02]],32,[0,0,0],'x'),new T.MeshStandardMaterial({color:0xc23b2e,roughness:.7,metalness:0})),vent,[xT,0,zv]);
      cap.userData.feature='ventLineCap';window.QXVentValveGeometry=Object.assign({centerMm:[xV*10,0,zv*10],portTubeMm:[6.35,.889]},HV.dims); }
    // Symbolic B sample-transfer route (cup travel + release into EI), not a gas flow inside the probe.
    flowCurve=new T.CatmullRomCurve3([new T.Vector3(0,0,workZ+.27),new T.Vector3(0,0,sourceZ)],false,'centripetal');
    QXInlets.bGeometry={requiredTravelMm:(workZ-homeZ)/M,cupDiameterMm:4,apertureMm:sourceApertureR*2/M,probeHomeZmm:homeZ/M,probeWorkZmm:workZ/M,portBoreMm:12,loadingSocketDepthMm:1.8};
  }
  if(mode==='C'){
    const chamber=def('cChambers','Ступени дифференциальной откачки C','QX-C-DP: две камеры 316L ID35 / OD40 mm, длины90+90 mm. Первая — сухая откачка (приварной патрубок KF25 Ø24/21 mm, разъём KF25 к магистрали), вторая — отдельный турбонасос (приварной патрубок Ø37/33 mm до фланца CF63). Патрубки вырезаны по обечайке (седловой рез) и вварены по линии пересечения; отверстия обечайки — сверлёные, по каналу патрубка.');
    /* 1.34: отверстия ступеней — сверлёные (saddle) на 0,1 мм больше канала приварного патрубка; патрубки — седловые, со сварным швом */
    for(const z of[-42.5,-33.5]){const hole=z===-42.5?1.06:1.66;add(new T.Mesh(thickShell(perforatedShell(2,9,z,[{theta:Math.PI,z:z===-42.5?z:-32.0,r:hole,saddle:true},...(z===-33.5?QXConnections.lenses.map(({port})=>({theta:Math.PI/2,z:port,r:.202,saddle:true})):[])],96,60)   /* 1.43: патрубок ТМН — на 15 мм ближе к анализатору (z −32,0): блок TC 110 насоса стоит сбоку (к −z) и не должен доставать до линии ступени 1 */,2,.25),metal),chamber);support(z===-42.5?z+2.7:z-2.7,2);}   /* 1.43: опора ступени 2 — у заднего конца камеры (z −36,2): патрубок ТМН (z −32,0) пересекал бы её хомут */
    saddleStub(chamber,metal,{ang:Math.PI,z0:-42.5,R:2,ri:1.05,ro:1.2,sEnd:3.16,bead:.07,feature:'kf25WeldStub'});     /* до фланца разъёма KF25 (x = −3,16) */
    saddleStub(chamber,metal,{ang:Math.PI,z0:-32.0,R:2,ri:1.65,ro:1.85,sEnd:5.6,bead:.09,feature:'turboWeldStub'});    /* 1.38: конец — в расточке фланца CF63 (x −4,698…−6,448) за стойкой опоры */
    column=QXConnections.transferC({T,M,add,def,info,catalog,inventory,metal,dark,clear,ceramic});
    const adapter=def('cAdapter','Ионный переход к анализатору','QX-C-AD: 316L, ID6.4428 mm. От входа второй диафрагмы до общей вакуумной оптики; EI-катод отключён.');ring(.32214,.48,capiZ+28.925-.003,0,0,-28.925,adapter);
    const emitter=def('cEmitter','Головка ESI / APCI','QX-C-HEAD: эмиттер 316L OD0.5 / ID0.15 mm, кольцевой N₂-канал; сменный испаритель APCI и вольфрамовая коронная игла. Положительные ионы, уставка≤5 kV.');
    const registerC=m=>{m.userData.inletModule=mode;m.userData.bomId=m.userData.part;nodes.push(m);};
    corona=QXConnections.head(root,emitter,registerC,metal,ceramic,headMeshes,esiMeshes);
    /* ---- 1.33: ШПРИЦЕВОЙ ДОЗАТОР C пересобран как открытый привод с реальной кинематикой ----
       Раньше: «шприц» — прозрачная труба с белыми кольцами, ходовой винт — 44 отдельных кольца,
       толкатель — пластина без связи со штоком, держатели — кольца на стойках.
       Теперь (оси: шприц на оси линии y = 0, винт и направляющие ниже, y = −1,25):
         · основание 40 × 129 мм на столе стенда (стол опущен и удлинён под привод);
         · шаговый двигатель NEMA 8 (20 × 20 мм) на торцевой плите, гибкая муфта, ходовой винт
           M4 с шагом 1 мм — непрерывная винтовая нитка, вращается во время цикла;
         · две направляющие Ø3 мм; толкатель на бронзовых втулках с латунной гайкой, стойка
           толкателя и фиксатор кнопки штока (паз под шток);
         · держатель шприца: задняя плита с пазом под шток и опорой винта/направляющих, паз под
           фланец шприца, передняя плита с ложементом и прижимом на двух винтах; ложемент с
           прижимом у наконечника;
         · газоплотный шприц 250 µL: стекло Ø6,8/2,3 мм, шкала 60 мм (риски через 5 мм), фланец,
           PTFE-поршень, шток, кнопка, Luer-lock; жидкость в канале укорачивается по мере подачи;
         · PEEK-переходник (зона клика запуска цикла) у заднего фланца защитной камеры и втулка
           линии сквозь фланец к держателю эмиттера. */
    const pump=def('cLiquidPump','Шприцевой дозатор','QX-C-SYR: открытый привод — шаговый двигатель NEMA 8, гибкая муфта, ходовой винт M4×1, две направляющие Ø3 mm, толкатель на бронзовых втулках с гайкой и фиксатором штока; держатель шприца с пазом фланца и прижимом, ложемент у наконечника. Газоплотный шприц 250 µL (стекло Ø6.8 / канал Ø2.3 mm, шкала 60 mm, Luer-lock), PEEK-переходник к линии эмиттера. Перемещение поршня рассчитывается по расходу и площади канала. Предел хода за показанный цикл — 6 мм.','Собственная деталь QX; шприц — каталожный типоразмер');
    const alu=new T.MeshStandardMaterial({color:0xb9c2ca,metalness:.6,roughness:.38,side:T.DoubleSide}),chrome=new T.MeshStandardMaterial({color:0xd9dee3,metalness:.92,roughness:.18,side:T.DoubleSide}),
      motorDark=new T.MeshStandardMaterial({color:0x23272c,metalness:.35,roughness:.55}),bronze=new T.MeshStandardMaterial({color:0xb08d57,metalness:.75,roughness:.35,side:T.DoubleSide}),
      glass=new T.MeshStandardMaterial({color:0xd8f0f5,transparent:true,opacity:.34,roughness:.05,metalness:0,side:T.DoubleSide,depthWrite:false}),
      liquidMat=new T.MeshStandardMaterial({color:0x5fa8d8,transparent:true,opacity:.6,roughness:.15,metalness:0,depthWrite:false}),
      ptfe=new T.MeshStandardMaterial({color:0xf2f2ee,roughness:.6,metalness:0}),peek=new T.MeshStandardMaterial({color:0xd2b98a,roughness:.5,metalness:.05,side:T.DoubleSide}),
      ink=new T.MeshStandardMaterial({color:0x1c2024,roughness:.7,metalness:0});
    const ext=(sh,depth,x,y,z,mat)=>add(new T.Mesh(new T.ExtrudeGeometry(sh,{depth,bevelEnabled:false,curveSegments:32}),mat),pump,[x,y,z]);
    /* профиль плиты: прямоугольник x ±hw, y [y0, y1] с U-пазом сверху (полуокружность радиуса uR с центром на y = yc) и круглыми отверстиями */
    const uProfile=(hw,y0,y1,uR,yc,holes)=>{const s=new T.Shape();s.moveTo(-hw,y0);s.lineTo(hw,y0);s.lineTo(hw,y1);if(uR>0){s.lineTo(uR,y1);s.lineTo(uR,yc);s.absarc(0,yc,uR,0,-Math.PI,true);s.lineTo(-uR,y1);}s.lineTo(-hw,y1);s.lineTo(-hw,y0);
      for(const h of holes||[]){const p=new T.Path();p.absarc(h.x,h.y,h.r,0,Math.PI*2,true);s.holes.push(p);}return s;};
    const halfRing=(ri,ro)=>{const s=new T.Shape();s.moveTo(ro,0);s.absarc(0,0,ro,0,Math.PI,false);s.lineTo(-ri,0);s.absarc(0,0,ri,Math.PI,0,true);s.lineTo(ro,0);return s;};
    const hexHead=(af,h,x,y,z,axis,mat)=>{const R=af/Math.sqrt(3),m=new T.Mesh(new T.CylinderGeometry(R,R,h,6),mat);if(axis==='z')m.rotation.x=Math.PI/2;return add(m,pump,[x,y,z]);};
    const yS=-1.25,yB=-2.30,xR=1.15;           /* ось винта и направляющих; верх основания */
    /* основание и крепёж к столу */
    box(4,.305,12.9,0,yB-.1525,-69.85,pump,dark);
    for(const x of[-1.75,1.75])for(const z of[-75.95,-63.75])cyl(.13,.07,x,yB+.025,z,pump,metal);
    /* торцевая плита двигателя: отверстия под вал/муфту и направляющие */
    ext(uProfile(1.6,0,2.2,0,0,[{x:0,y:yS-(yB-.01),r:.30},{x:-xR,y:yS-(yB-.01),r:.155},{x:xR,y:yS-(yB-.01),r:.155}]),.5,0,yB-.01,-73.4,alu);
    /* двигатель NEMA 8: передняя и задняя крышки, пакет статора с фасками, винты, разъём */
    for(const sx of[-1,1])for(const sy of[-1,1])cyl(.09,.09,sx*.78,yS+sy*.78,-72.86,pump,metal,'z');
    /* вал двигателя и гибкая муфта (две ступицы, средняя часть с винтовым пропилом, стяжные винты) */
    const shaft=cyl(.1,.75,0,yS,-73.075,pump,chrome,'z');
    const screwG=new T.Group();screwG.position.set(0,yS,0);screwG.userData.rotationAxis='z';screwG.userData.spinRate=4.7;screwG.userData.part=pump;root.add(screwG);rotors.push(screwG);
    const spin=[shaft];
const stepGroup=new T.Group();stepGroup.position.set(0,yS,-74.56);stepGroup.userData.part=pump;root.add(stepGroup);
const motorRotor=new T.Group();motorRotor.position.z=-74.56;motorRotor.userData.part=pump;screwG.add(motorRotor);
QXConnections.stepper(stepGroup,motorRotor,pump,m=>{m.userData.inletModule=mode;m.userData.bomId=pump;nodes.push(m);});
    spin.push(cyl(.32,.26,0,yS,-72.72,pump,alu,'z'),cyl(.30,.28,0,yS,-72.45,pump,alu,'z'),cyl(.32,.26,0,yS,-72.18,pump,alu,'z'));
    { const pts=[];for(let i=0;i<=72;i++){const a=i/72*Math.PI*4;pts.push(new T.Vector3(.302*Math.cos(a),yS+.302*Math.sin(a),-72.58+.26*i/72));}
      const groove=add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),144,.022,8,false),motorDark),pump);spin.push(groove); }
    for(const z of[-72.72,-72.18])spin.push(cyl(.05,.2,.3,yS,z,pump,metal,'x'));
    yield 38;
    /* ходовой винт M4×1: сердечник и непрерывная нитка от муфты до опоры в держателе шприца */
    const scZ0=-72.3,scZ1=-69.42;
    spin.push(cyl(.165,scZ1-scZ0,0,yS,(scZ0+scZ1)/2,pump,metal,'z'));
    { const pts=[],turns=(scZ1-scZ0-.08)/.1;for(let i=0,n=Math.round(turns*24);i<=n;i++){const a=i/24*Math.PI*2;pts.push(new T.Vector3(.18*Math.cos(a),yS+.18*Math.sin(a),scZ0+.04+.1*i/24));}
      const thread=add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),pts.length*2,.042,8,false),metal),pump);thread.userData.feature='syringePumpLeadScrewThread';spin.push(thread); }
    for(const n of spin)if(screwG.attach)screwG.attach(n);
    /* направляющие */
    for(const x of[-xR,xR]){const r=cyl(.15,4.02,x,yS,-71.37,pump,chrome,'z');r.userData.feature='syringePumpGuideRod';}
    /* ТОЛКАТЕЛЬ (движется): корпус на втулках, латунная гайка, стойка, кнопка штока и фиксатор */
    const mv=[];
    const carriage=plate(3,1.1,.6,0,yS,-71.85,[{x:-xR,y:0,r:.275},{x:xR,y:0,r:.275},{x:0,y:0,r:.24}],pump,alu);carriage.userData.feature='syringePumpCarriage';mv.push(carriage);
    for(const x of[-xR,xR])mv.push(ring(.165,.27,.64,x,yS,-71.87,pump,bronze));
    mv.push(ring(.24,.42,.22,0,yS,-71.24,pump,copper));
    for(const x of[-.25,.25])mv.push(cyl(.06,.05,x,yS+.2,-71.0,pump,metal,'z'));
    mv.push(box(1.1,1.27,.24,0,-.085,-71.38,pump,alu));
    const button=cyl(.40,.14,0,0,-71.19,pump,chrome,'z');button.userData.feature='syringePlungerButton';mv.push(button);
    { const sh=uProfile(.55,-.5,.5,.11,0,[]);const ret=ext(sh,.1,0,0,-71.11,alu);ret.userData.feature='syringePlungerRetainer';mv.push(ret);
      for(const x of[-.42,.42])mv.push(cyl(.05,.2,x,.32,-71.16,pump,metal,'z'),cyl(.09,.1,x,.32,-70.965,pump,metal,'z')); }
    /* ДЕРЖАТЕЛЬ ШПРИЦА: задняя плита (паз под шток, опора винта и направляющих), перемычка под
       пазом фланца, передняя плита с ложементом; прижим на двух винтах */
    const hb=y=>y-(yB-.01);
    ext(uProfile(1.45,0,2.41,.14,hb(0),[{x:-xR,y:hb(yS),r:.155},{x:xR,y:hb(yS),r:.155},{x:0,y:hb(yS),r:.17}]),.24,0,yB-.01,-69.55,alu);
    ext(uProfile(1.45,0,hb(-.55),0,0,[]),.18,0,yB-.01,-69.31,alu);
    ext(uProfile(1.45,0,2.41,.36,hb(0),[]),.28,0,yB-.01,-69.13,alu);
    const strap=ext(halfRing(.36,.46),.26,0,0,-69.12,alu);strap.userData.feature='syringeClampStrap';
    for(const sx of[-1,1]){box(.3,.1,.28,sx*.57,.15,-68.99,pump,alu);cyl(.1,.1,sx*.57,.24,-68.99,pump,metal);}
    /* ложемент у наконечника с прижимом */
    ext(uProfile(.7,0,2.31,.36,hb(0),[]),.35,0,yB-.01,-64.40,alu);
    ext(halfRing(.36,.44),.35,0,0,-64.40,alu);
    for(const sx of[-1,1]){box(.22,.08,.35,sx*.55,.04,-64.225,pump,alu);cyl(.07,.08,sx*.55,.11,-64.225,pump,metal);}
    /* ШПРИЦ: стекло с каналом, фланец, риски шкалы, Luer-lock, PTFE-поршень, шток */
    const barrel=ring(.115,.34,6.05,0,0,-69.2,pump,glass);barrel.userData.feature='syringeBarrel';
    { const fl=new T.Shape();for(let i=0;i<=64;i++){const a=i/64*Math.PI*2;i?fl.lineTo(.75*Math.cos(a),.45*Math.sin(a)):fl.moveTo(.75,0);}const fh=new T.Path();fh.absarc(0,0,.09,0,Math.PI*2,true);fl.holes.push(fh);
      const flange=add(new T.Mesh(new T.ExtrudeGeometry(fl,{depth:.14,bevelEnabled:false,curveSegments:32}),chrome),pump,[0,0,-69.29]);flange.userData.feature='syringeFlange'; }
    for(let i=0;i<=11;i++){const L=i%2?.9:1.5,m=new T.Mesh(new T.CylinderGeometry(.343,.343,i%2?.012:.02,48,1,true,2.0-L/2,L),ink);m.rotation.x=Math.PI/2;m.userData.feature='syringeScaleMark';add(m,pump,[0,0,-63.35-i*.5]);}
    ring(.05,.36,.20,0,0,-63.15,pump,chrome);ring(.035,.26,.15,0,0,-62.95,pump,chrome);
    ring(.035,.109,.20,0,0,-62.80,pump,chrome).userData.feature='syringeOutletStem';
    const liqL=3.1,liquid=add(new T.Mesh(new T.ExtrudeGeometry((()=>{const s=new T.Shape();s.absarc(0,0,.113,0,Math.PI*2,false);return s;})(),{depth:liqL,bevelEnabled:false,curveSegments:32}),liquidMat),pump,[0,0,-63.2]);
    liquid.rotation.y=Math.PI;liquid.userData.liquidLen=liqL;liquid.userData.feature='syringeLiquid';
    const tip=cyl(.112,.35,0,0,-66.475,pump,ptfe,'z');tip.userData.feature='syringePlungerTip';mv.push(tip);
    mv.push(cyl(.08,4.53,0,0,-68.885,pump,chrome,'z'));
    /* PEEK-переходник Luer → линия эмиттера (зона клика запуска цикла) и втулка сквозь фланец камеры */
    yield 40;
    const union=ring(.035,.30,.30,0,0,-62.60,pump,peek);union.userData.inletTrigger=true;union.userData.feature='syringeUnion';
    const unionNut=add(new T.Mesh(boredGeo(hexOutline(.56),.19,.11),peek),pump,[0,0,-62.70]);unionNut.rotation.x=Math.PI/2;unionNut.userData.inletTrigger=true;unionNut.userData.feature='syringeUnionNut';   /* 1.35: канал Ø2,2 мм насквозь */
    ring(.026,.08,.30,0,0,-62.30,pump,peek);
    syringeMoving.push(...mv,liquid);
    for(const n of syringeMoving)n.userData.homeZ=n.position.z;
    /* стол стенда: опущен (верх y = −2,60) и удлинён назад под привод; опоры у концов */
    box(5,.3,16.6,0,-2.75,-68.3,stand,dark);for(const x of[-2,2])for(const z of[-75.9,-61])box(.5,-2.9-floorY,.5,x,(-2.9+floorY)/2,z,stand,dark);
    /* ---- 1.34: ЗАЩИТНАЯ КАМЕРА, ДРЕНАЖ/ВЫТЯЖКА И ПОДВОД АЗОТА ----
       Раньше: трубка N₂ начиналась в воздухе (x = 50 мм), игольчатый клапан и его ручка висели без
       опоры, а деталь называлась «Подвод азота и вытяжка», хотя вытяжки не было; дренажная трубка и
       открытый стакан-сборник числились частью защитной камеры (подпись при наведении — «Защитная
       камера атмосферной головки»), стакан стоял в 1,4 мм от шкафа источника ВН.
       Теперь все газовые и жидкостные линии — со стороны −x (шкаф ВН и кабель ВН — со стороны +x):
         · ПОДВОД АЗОТА: баллон 2 л на своей стойке → вентиль → редуктор с манометрами → дозирующий
           клапан SS-4BMG на выходе редуктора → трубка 1/8″ по стойке (три колодки) и опоре на её плите → переход на 1/16″ →
           проходной штуцер на сверлёном порту камеры → трубка 1/16″ к вводу кольцевого N₂-канала головки;
         · ДРЕНАЖ И ВЫТЯЖКА: приварной штуцер нижнего порта → PTFE-трубка с уклоном → закрытый сборник
           на поддоне (сборник в 44 мм, поддон в 42 мм от шкафа ВН) → крышка безопасности: вход дренажа и картридж с
           активированным углём — газ (N₂ + пары растворителя) выходит из камеры только через него. */
    const shroud=def('cShroud','Защитная камера атмосферной головки','QX-C-SH: заземлённый корпус 316L, смотровое боросиликатное окно, входной канал; приварные штуцеры на сверлёных портах: снизу — дренаж, сбоку — подвод N₂ (со стороны газовой стойки, противоположной вводу ВН); блокировка кожуха выключает HV и жидкость.');
    ring(.4,1.12,.2,0,0,-62.298,shroud);ring(.4,1.12,.2,0,0,-57.2,shroud);add(new T.Mesh(thickShell(perforatedShell(1.1,5.1,-59.75,[{theta:Math.PI-.7,z:-61.7,r:.095,saddle:true},{theta:0,z:-61,r:.262,saddle:true},{theta:-Math.PI/2,z:-59,r:.11,saddle:true}],64,64),1.1,.06),clear),shroud);
    {
      const V=(x,y,z)=>new T.Vector3(x,y,z),AY=V(0,1,0),AZ=V(0,0,1),DX=V(1,0,0);
      const orient=(m,dir,at)=>{m.quaternion.setFromUnitVectors(AY,dir.clone().normalize());m.position.copy(at);return m;};
      const cylD=(r1,r2,h,id,mat,dir,at,seg=48)=>add(orient(new T.Mesh(new T.CylinderGeometry(r1,r2,h,seg),mat),dir,at),id);
      const hexDB=(af,h,bore,id,mat,dir,at,feature)=>{const m=add(orient(new T.Mesh(boredGeo(hexOutline(af),h,bore),mat),dir,at),id);if(feature)m.userData.feature=feature;m.userData.bore=bore;m.userData.hollowBox=true;return m;};   /* 1.35: гайка/штуцер со сквозным каналом */
      const cylDB=(r,h,bore,id,mat,dir,at,feature)=>{const m=add(orient(new T.Mesh(boredGeo(circOutline(r),h,bore,48),mat),dir,at),id);if(feature)m.userData.feature=feature;m.userData.bore=bore;m.userData.hollowBox=true;return m;};
      const hexD=(af,h,id,mat,dir,at,hollow)=>{const R=af/Math.sqrt(3),g=new T.CylinderGeometry(R,R,h,6);g.rotateY(Math.PI/6);const m=add(orient(new T.Mesh(g,mat),dir,at),id);if(hollow)m.userData.hollowBox=true;return m;};
      const lathe=(pts,id,mat,at,seg=72)=>{const m=new T.Mesh(new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1])),seg),mat);m.position.copy(at);return add(m,id);};
      const latheD=(pts,id,mat,dir,at,seg=72)=>add(orient(new T.Mesh(new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1])),seg),mat),dir,at),id);
      const tex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext&&c.getContext('2d');if(g&&g.fillRect)draw(g,w,h);const t=new T.CanvasTexture(c);t.anisotropy=8;return t;};
      const knobPl=new T.MeshStandardMaterial({color:0x17191d,roughness:.48,metalness:.08}),rubber=new T.MeshStandardMaterial({color:0x101113,roughness:.92,metalness:0}),
        chromeN=new T.MeshStandardMaterial({color:0xdfe3e8,metalness:.95,roughness:.14,side:T.DoubleSide}),standPaint=new T.MeshStandardMaterial({color:0x34404c,roughness:.55,metalness:.4});

      /* ===== ДРЕНАЖ И ВЫТЯЖКА ===== */
      const drain=def('cDrain','Дренаж и вытяжка камеры','QX-C-DR: приварной штуцер нижнего порта защитной камеры → PTFE-трубка Ø4/2.5 mm с уклоном → закрытый сборник отходов HDPE 250 mL на поддоне (сторона газовой стойки; сборник в 44 mm, поддон в 42 mm от шкафа ВН) → крышка безопасности с двумя портами. Конденсат и аэрозоль стекают в сборник; азот (0.2 L/min) и пары растворителя выходят из камеры только через этот тракт и картридж с активированным углём на крышке — вытяжка без выброса паров в помещение.');
      const hdpe=new T.MeshStandardMaterial({color:0xe2e8e5,transparent:true,opacity:.42,roughness:.55,metalness:0,side:T.DoubleSide,depthWrite:false}),
        waste=new T.MeshStandardMaterial({color:0xc8bb86,transparent:true,opacity:.62,roughness:.2,metalness:0,depthWrite:false}),
        capPP=new T.MeshStandardMaterial({color:0x2d5e8c,roughness:.5,metalness:.05}),carbon=new T.MeshStandardMaterial({color:0x222528,roughness:.62,metalness:.1}),
        tubeW=new T.MeshStandardMaterial({color:0xf0f0ea,roughness:.55,metalness:0,side:T.DoubleSide}),labelW=new T.MeshStandardMaterial({color:0xe9e6dc,roughness:.7,metalness:0});
      const xb=-3.2,zb=-58.4,trayTop=floorY+.12,y0=trayTop-.01;
      saddleStub(drain,metal,{ang:-Math.PI/2,z0:-59,R:1.1,ri:.1,ro:.2,sEnd:1.42,feature:'drainPortStub'});
      hexDB(.5,.26,.2,drain,metal,AY,V(0,-1.53,-59),'drainPortNut');   /* 1.35: канал под трубку Ø4 мм */
      /* поддон с бортиком */
      box(4.02,.12,4.02,xb,floorY+.06,zb,drain,dark).userData.feature='drainTray';
      for(const s of[-1,1]){box(4,.3,.08,xb,floorY+.25,zb+s*1.96,drain,dark);box(.08,.3,3.84,xb+s*1.96,floorY+.25,zb,drain,dark);}
      /* сборник: тонкостенная бутыль (наружный и внутренний контур), отходы на дне, крышка безопасности */
      const bottle=lathe([[0,y0],[1.65,y0],[1.78,y0+.08],[1.8,y0+.25],[1.8,y0+3.55],[1.72,y0+3.85],[1.35,y0+4.2],[.95,y0+4.38],[.78,y0+4.45],[.78,y0+4.95],[.71,y0+4.95],[.71,y0+4.48],[.9,y0+4.31],[1.3,y0+4.13],[1.65,y0+3.8],[1.73,y0+3.55],[1.73,y0+.25],[1.6,y0+.08],[0,y0+.07],[0,y0]],drain,hdpe,V(xb,0,zb),72);bottle.userData.feature='drainWasteBottle';
      lathe([[0,y0+.09],[1.59,y0+.09],[1.72,y0+.25],[1.72,y0+1.55],[0,y0+1.55]],drain,waste,V(xb,0,zb),64).userData.feature='drainWasteLevel';
      for(let i=1;i<=4;i++)box(.02,.05,.5,xb+1.805,y0+.6*i,zb,drain,labelW).userData.feature='drainScaleMark';
      /* 1.35: крышка безопасности — обечайка + верхняя плита с двумя сквозными отверстиями (вход дренажа,
         выход газа к угольному картриджу); раньше верх крышки был сплошным, и трубка упиралась в него */
      const yc0=y0+4.5,cap=lathe([[.79,yc0],[.97,yc0],[.99,yc0+.04],[.99,yc0+.56],[.95,yc0+.6],[.9,yc0+.6],[.9,yc0+.47],[.79,yc0+.47],[.79,yc0]],drain,capPP,V(xb,0,zb),72);cap.userData.feature='drainSafetyCap';
      { const ts=new T.Shape();ts.absarc(0,0,.91,0,Math.PI*2,false);for(const [hx,hr] of[[.42,.205],[-.42,.1]]){const hp=new T.Path();hp.absarc(hx,0,hr,0,Math.PI*2,true);ts.holes.push(hp);}
        const top=add(new T.Mesh(new T.ExtrudeGeometry(ts,{depth:.13,bevelEnabled:false,curveSegments:40}),capPP),drain,[xb,yc0+.595,zb]);top.rotation.x=Math.PI/2;top.userData.feature='drainSafetyCapTop'; }
      const capTop=yc0+.6;
      /* вход дренажа (+x) и выход газа (−x) на крышке */
      cylDB(.3,.32,.2,drain,capPP,AY,V(xb+.42,capTop+.12,zb),'drainInletBoss');
      hexDB(.5,.24,.2,drain,capPP,AY,V(xb+.42,capTop+.38,zb),'drainInletNut');
      cylDB(.18,.26,.1,drain,capPP,AY,V(xb-.42,capTop+.09,zb),'drainGasOutletBoss');
      const cart=cylD(.48,.48,1.42,drain,carbon,AY,V(xb-.42,capTop+.9,zb),40);cart.userData.feature='drainCarbonFilter';
      add(new T.Mesh(new T.CylinderGeometry(.484,.484,.5,40,1,true),labelW),drain,[xb-.42,capTop+.95,zb]);
      cylD(.4,.36,.14,drain,carbon,AY,V(xb-.42,capTop+1.66,zb),40);
      for(let k=0;k<4;k++){const a=k*Math.PI/2+Math.PI/4;box(.05,.04,.22,xb-.42+.26*Math.cos(a),capTop+1.73,zb+.26*Math.sin(a),drain,dark).rotation.y=-a;}
      /* PTFE-трубка: вниз из штуцера, уклон к сборнику, вниз во вход крышки */
      pipe([[0,-1.43,-59],[0,-2.25,-59],[xb+.42,-2.62,zb],[xb+.42,capTop+.38,zb]],.2,.125,drain,tubeW,{seg:96,sides:24});   /* 1.35: от торца штуцера камеры; во входе крышки трубка кончается в гайке, дальше — канал бобышки и отверстие крышки в сборник */

      /* ===== ПОДВОД АЗОТА ===== */
      const n2=def('cN2','Подвод азота','N₂ высокой чистоты (0.2 L/min в сценарии) к кольцевому N₂-каналу головки: баллон → редуктор → дозирующий клапан Swagelok SS-4BMG (сильфонное уплотнение, концы 1/4″) прямо на выходе редуктора → переход 1/4″→1/8″ → трубка 316L 1/8″ по стойке баллона (три колодки) и опоре на плите стойки → переход 1/8″→1/16″ → проходной штуцер на сверлёном порту защитной камеры → трубка 1/16″ к вводу на корпусе головки. Линия идёт со стороны, противоположной вводу ВН.','Каталожный выбор','https://products.swagelok.com/en/c/straight-pattern/p/SS-4BMG');
      const n2Cyl=def('cN2Cylinder','Баллон азота','Стальной баллон 2 L, Ø100 mm, до 150 bar; окраска баллона для азота: чёрная, надпись «АЗОТ» жёлтая, отличительная полоса коричневая. Выпуклое днище в башмаке, эллиптическое плечо, горловина с кольцом под колпак (колпак снят на время работы). Учебная геометрия, не паспорт сосуда.');
      const n2Valve=def('cN2Valve','Вентиль баллона азота','Латунный запорный вентиль: конический хвостовик в горловине, корпус под ключ, боковой выход к накидной гайке редуктора, разрывная мембрана с обратной стороны, сальник, шпиндель и маховик.');
      const n2Reg=def('cN2Regulator','Редуктор азота с манометрами','Одноступенчатый мембранный редуктор (тип GCE DRUVA PUR CSLHESJ, исполнение для N₂) с задним входом: накидная гайка на штуцере вентиля, кованый корпус, крышка пружинной камеры, рукоятка; манометры HP 0–315 bar (давление в баллоне) и LP 0–10 bar (после редуктора, ≈2,5 bar), предохранительный клапан сверху. Выход вниз ведёт к дозирующему клапану. Размеры внутренних деталей и расположение каналов в разрезе условны.','Каталожный выбор','https://www.gcegroup.com/files/pdf-downloads/DRUVA/DRUVA%20PUR/Datasheets%20EN/CSLHESJ_Stainless_steel.pdf');
      const n2Stand=def('cN2Stand','Стойка баллона азота','Стальная плита на резиновых опорах с упорным кольцом под башмак, стойка из трубы 20×20 mm с косынками, два ленточных хомута с натяжителем — баллон не опрокидывается и не нагружает вентиль. Три колодки на стойке и опора с колодкой на плите держат трубку N₂.');
      const paintN2=new T.MeshStandardMaterial({color:0x1b1d20,roughness:.38,metalness:.3}),shoeMat=new T.MeshStandardMaterial({color:0x2a2321,roughness:.6,metalness:.35}),
        brownBand=new T.MeshStandardMaterial({color:0x6e4326,roughness:.45,metalness:.2,polygonOffset:true,polygonOffsetFactor:-1}),
        brass=new T.MeshStandardMaterial({color:0xc9a65a,metalness:.88,roughness:.3,side:T.DoubleSide}),brassDark=new T.MeshStandardMaterial({color:0xa98a45,metalness:.85,roughness:.42}),
        gaugeCase=new T.MeshStandardMaterial({color:0x1d2126,roughness:.42,metalness:.45});
      const xc=-14,zc=-72.5,zL=-61.7,R5=5,plateTop=floorY+1.3,restY=floorY+3.3,domeY=restY+36,neckR=1.8,Yn=domeY+4.3,yO=Yn+2.45,xP=-7.05,xL=-5.6,yL=1.224;   /* ось баллона (zc — плоскость стойки, вентиля и редуктора), ось стойки, вертикаль трубки N₂; zL — плоскость порта N₂ камеры */
      const u=V(Math.cos(Math.PI-.7),Math.sin(Math.PI-.7),0),onPort=r=>V(u.x*r,u.y*r,-61.7);
      /* --- стойка: плита на опорах, упорное кольцо, стойка с косынками и колпаком, хомуты --- */
      box(15.3,.5,12,-12.55,floorY+1.05,zc,n2Stand,standPaint).userData.feature='n2StandPlate';
      for(const x of[-19.4,-5.7])for(const z of[zc-5.3,zc+5.3])cyl(.5,.82,x,floorY+.41,z,n2Stand,rubber);
      ring(5.45,5.8,.45,xc,plateTop,zc,n2Stand,standPaint,'y');
      const postTop=23.2;/* 1.43: стойка кончается под переходом 1/4″ → 1/8″ — гайки клапана SS-4BMG (62,5 мм по торцам) доступны ключу */box(2,postTop-plateTop,2,xP,(postTop+plateTop)/2,zc,n2Stand,standPaint).userData.feature='n2StandPost';
      box(2.12,.2,2.12,xP,postTop+.08,zc,n2Stand,knobPl);
      { const gs=new T.Shape();gs.moveTo(0,0);gs.lineTo(1.5,0);gs.lineTo(0,1.9);gs.closePath();
        for(const s of[1,-1]){const g=add(new T.Mesh(new T.ExtrudeGeometry(gs,{depth:.2,bevelEnabled:false}),standPaint),n2Stand,[xP+s*.1,plateTop,zc+s*1.0]);g.rotation.y=-s*Math.PI/2;g.userData.feature='n2StandGusset';} }   /* косынки на гранях ±z стойки */
      for(const yS of[3,19]){const st=ring(5.03,5.18,.55,xc,yS,zc,n2Stand,standPaint,'y');st.userData.feature='n2CylinderStrap';
        box(.85,.45,1,xP-1.375,yS+.275,zc,n2Stand,standPaint);box(.6,.45,1,xc-5.42,yS+.275,zc,n2Stand,standPaint);box(.12,.75,1.4,xc-5.77,yS+.275,zc,n2Stand,metal);}
      /* колодки трубки N₂ на стойке */
      for(const yb of[3.6,14.5,22]){const cb=plate(.82,.7,.5,xP+1.39,yb,zc,[{x:xL-xP-1.39,y:0,r:.17}],n2Stand,standPaint);cb.rotation.x=-Math.PI/2;cb.userData.feature='n2TubeClamp';
        for(const s of[-1,1])cylD(.12,.12,.12,n2Stand,metal,DX,V(xP+1.85,yb+.25,zc+s*.24),20);}
      /* --- баллон: сосуд (замкнутый профиль со стенкой 3 мм), башмак, кольцо горловины, маркировка --- */
      const outer=[];for(let i=0;i<=8;i++){const t=i/8*Math.PI/2;outer.push([R5*Math.sin(t),restY-1.75*Math.cos(t)]);}
      outer.push([R5,domeY]);for(let i=1;i<=12;i++){const ph=i/12*1.104;outer.push([R5*Math.cos(ph),domeY+2.9*Math.sin(ph)]);}
      outer.push([2.02,domeY+2.73],[1.88,domeY+2.86],[neckR,domeY+3.05],[neckR,Yn-.12],[neckR-.05,Yn-.03],[neckR-.15,Yn]);
      const nb=.95,itp=Math.acos(nb/4.7),inner=[[nb+.07,Yn],[nb,Yn-.07]];for(let i=0;i<=12;i++){const ph=itp*(1-i/12);inner.push([4.7*Math.cos(ph),domeY+2.6*Math.sin(ph)]);}
      inner.push([4.7,restY]);for(let i=1;i<=8;i++){const t=i/8*Math.PI/2;inner.push([4.7*Math.cos(t),restY-1.45*Math.sin(t)]);}
      lathe(outer.concat(inner,[outer[0]]),n2Cyl,paintN2,V(xc,0,zc),128).userData.feature='n2PressureVessel';
      lathe([[5.02,restY+.78],[5.02,plateTop+.34],[5.1,plateTop+.08],[5.3,plateTop+.002],[5.4,plateTop+.002],[5.36,plateTop+.12],[5.2,plateTop+.4],[5.2,restY+.72],[5.15,restY+.82],[5.02,restY+.78]],n2Cyl,shoeMat,V(xc,0,zc),112).userData.feature='n2CylinderShoe';
      { const y1=domeY+3.12,rp=[[neckR+.004,y1],[neckR+.3,y1],[neckR+.37,y1+.07]];for(let k=0;k<6;k++)rp.push([neckR+.37,y1+.12+k*.12],[neckR+.44,y1+.18+k*.12]);rp.push([neckR+.37,y1+.86],[neckR+.3,y1+.92],[neckR+.004,y1+.92],[neckR+.004,y1]);
        lathe(rp,n2Cyl,paintN2,V(xc,0,zc),96).userData.feature='n2NeckRing'; }
      add(new T.Mesh(new T.CylinderGeometry(R5+.004,R5+.004,1.1,128,1,true),brownBand),n2Cyl,[xc,domeY-3.2,zc]).userData.feature='n2StripeBand';
      /* 1.36: трафарет «АЗОТ» — контуры глифов на обечайке (центр надписи — 160°), без текстуры с alphaTest */
      add(new T.Mesh(window.QXVectorGlyphs.cylText(T,'АЗОТ',{R:R5+.006,th0:160/180*Math.PI,size:1.9,sx:.8,track:.35}),new T.MeshStandardMaterial({color:0xe8c21c,roughness:.5,metalness:0})),n2Cyl,[xc,domeY-7,zc]).userData.feature='n2StencilMarking';
      /* --- вентиль баллона (выход +x — к редуктору) --- */
      const gA=42*Math.PI/180,RC=V(xL,yO,zc);
      nitrogen=QXConnections.nitrogenC({T,add,xc,zc,Yn,xL,yO,domeY,gA,n2Valve,n2Reg,brass,brassDark,chromeN,metal,dark,copper,ceramic});
      { const wy=Yn+5.95,rim=add(new T.Mesh(new T.TorusGeometry(1.74,.15,12,80),knobPl),n2Valve,[xc,wy+.08,zc]);rim.rotation.x=Math.PI/2;rim.userData.feature='n2ValveHandwheel';
        lathe([[.24,wy-.05],[.6,wy-.05],[.66,wy+.12],[.55,wy+.36],[.24,wy+.36],[.24,wy-.05]],n2Valve,knobPl,V(xc,0,zc),40);
        for(let k=0;k<5;k++){const a=k/5*Math.PI*2+.3;box(1.25,.14,.16,xc+Math.cos(a)*1.15,wy+.08,zc-Math.sin(a)*1.15,n2Valve,knobPl).rotation.y=a;}
        hexD(.9,.28,n2Valve,metal,AY,V(xc,wy+.5,zc)); }
      /* --- редуктор: задний вход, ось +x, манометры на ±42° в плоскости yz (циферблаты к +x) --- */
      { const lob=new T.Shape(),N=8*24;for(let i=0;i<=N;i++){const a=i/N*Math.PI*2,r=1.55-.3*(1-Math.cos(8*a))/2;i?lob.lineTo(r*Math.cos(a),r*Math.sin(a)):lob.moveTo(r*Math.cos(a),r*Math.sin(a));}
        const kn=add(new T.Mesh(new T.ExtrudeGeometry(lob,{depth:.95,bevelEnabled:true,bevelThickness:.06,bevelSize:.06,bevelSegments:2,curveSegments:24}),knobPl),n2Reg);kn.quaternion.setFromUnitVectors(AZ,DX);kn.position.set(xL+3.532,yO,zc);kn.userData.feature='n2RegulatorKnob'; }
      const n2DialSpec=(kind,rot)=>({feature:'n2GaugeDial',R:1.85,face:0xf6f4ee,a0:225,sweep:270,rot,max:kind==='hp'?315:10,minor:kind==='hp'?10:.5,half:false,
        majors:kind==='hp'?[0,50,100,150,200,250,300]:[0,2,4,6,8,10],arc:{r:1.561,w:.022},red:{from:kind==='hp'?250:8,to:kind==='hp'?315:10,r:1.474,w:.116},
        tick:{r0:1.572,maj:.30,min:.156,wMaj:.0578,wMin:.0231},nums:{r:.92,size:.30},   /* 1.41: цифры отведены от рисок, без «·» */
        labels:[{t:'bar',y:-.434,size:.26,bold:true},{t:kind==='hp'?'HP N₂':'LP N₂',y:-.752,size:.2023,ink:'grey'}]});
      for(const [kind,sg,val] of [['hp',1,150],['lp',-1,2.5]]){
        const dir=V(0,Math.cos(gA),sg*Math.sin(gA)),gc=RC.clone().addScaledVector(dir,5.35),max=kind==='hp'?315:10;
        nitrogen.gauge(sg,gc,gaugeCase);
        { const qd=new T.Quaternion().setFromUnitVectors(AZ,DX),gv=window.QXVectorGlyphs.gauge(T,n2DialSpec(kind,sg*gA));   /* слои — отдельными деталями модуля (прозрачность цикла работает по мешам) */
          for(const m of gv.layers){const z=m.position.z;gv.group.remove(m);m.quaternion.copy(qd);m.position.copy(gc).add(V(.3+z,0,0));add(m,n2Reg);} }
        const psi=(225-270*val/max)*Math.PI/180+sg*gA,nd=V(0,Math.sin(psi),-Math.cos(psi));
        const nm=add(orient(new T.Mesh(new T.BoxGeometry(.02,1.65,.07),knobPl),nd,gc.clone().add(V(.36,0,0)).addScaledVector(nd,.525)),n2Reg);nm.userData.feature='n2GaugeNeedle';
        cylD(.1,.1,.06,n2Reg,knobPl,DX,gc.clone().add(V(.37,0,0)),20);
        const gl=add(new T.Mesh(new T.CircleGeometry(1.86,64),new T.MeshStandardMaterial({color:0xe9f3ff,roughness:.04,metalness:.1,transparent:true,opacity:.14,depthWrite:false})),n2Reg);gl.quaternion.setFromUnitVectors(AZ,DX);gl.position.copy(gc).add(V(.47,0,0));
        latheD([[1.85,.42],[1.98,.42],[2.02,.5],[2,.58],[1.9,.6],[1.85,.56],[1.85,.42]],n2Reg,chromeN,DX,gc).userData.feature='n2GaugeBezel';
      }
      /* --- 1.43: дозирующий клапан Swagelok SS-4BMG по каталогу MS-01-23 (QXPurchased.bm): поток вниз, шпиндель к +x; до 1.43 — брусок 14 × 20 × 14 мм
             с пластмассовой рукояткой. На патрубке редуктора — переходник с хвостовиком 1/4″ в верхний фитинг клапана; из нижнего фитинга — переход
             1/4″ → 1/8″ (хвостовик, шестигранник 7/16″, гайка 7/16″) и трубка 1/8″ --- */
      const n2Line=(()=>{ const C=window.QXCSG,P=window.QXPurchased,yB=yO-2.94,yH0=yB-.35,yH1=yB+.25,yS=yH0-1.75,BM=P.bm({name:'n2MeteringValve'}),yV=yS-BM.tubeEnd,yR=yV-BM.half,yT=yV-BM.tubeEnd,yU1=yR-.9,yU0=yU1-.5,yTh=yU0-.55;
        const ad=add(C.mesh('qx143-n2Adapter',()=>C.cylinder([0,yH0,0],[0,yH1,0],P.hexR(1.43),6).subtract(C.cylinder([0,yB-.1,0],[0,yH1+.01,0],.502,32)).union(C.cylinder([0,yS,0],[0,yH0+.001,0],.3175,32)).subtract(C.cylinder([0,yS-.01,0],[0,yB-.09,0],.2286,24)),chromeN),n2,[xL,0,zc]);
        ad.userData.feature='n2MeteringValveInletNut';ad.userData.bore=.2286;ad.userData.hollowBox=true;nitrogen.includeAdapter(ad);
        BM.group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(0,0,1),V(1,0,0),V(0,1,0)));addGroup(BM.group,n2,[xL,yV,zc]);
        const ru=add(C.mesh('qx143-n2Reducer',()=>C.cylinder([0,yU1-.001,0],[0,yT,0],.3175,32).union(C.cylinder([0,yU0,0],[0,yU1,0],P.hexR(1.11),6)).union(C.cylinder([0,yTh,0],[0,yU0+.001,0],.397,24)).subtract(C.cylinder([0,yTh-.01,0],[0,yT+.01,0],.1,16)).subtract(C.cylinder([0,yTh-.01,0],[0,yTh+.4,0],.16,16)),chromeN),n2,[xL,0,zc]);
        ru.userData.feature='n2ReducingUnion';ru.userData.bore=.1;ru.userData.hollowBox=true;
        const rn=add(C.mesh('qx143-n2ReducerNut',()=>C.cylinder([0,yTh-.67,0],[0,yU0-.1,0],P.hexR(1.11),6).subtract(C.cylinder([0,yTh-.01,0],[0,yU0-.09,0],.40,24)).subtract(C.cylinder([0,yTh-.68,0],[0,yTh,0],.16,16)),chromeN),n2,[xL,0,zc]);
        rn.userData.feature='n2ReducerNut';rn.userData.bore=.16;rn.userData.hollowBox=true;
        window.QXN2ValveGeometry=Object.assign({centerMm:[xL*10,yV*10,zc*10]},BM.dims);return {yPipe:yTh+.39}; })();
      /* --- трубка 1/8″ по стойке, переход 1/8″→1/16″, трубка 1/16″ к проходному штуцеру камеры --- */
      pipe([[xL,n2Line.yPipe,zc],[xL,yL,zc],[xL,yL,zL],[-3.55,yL,zL]],.15875,.1,n2,metal,{seg:256,sides:24});
      /* опора горизонтального участка трубки — на плите стойки: фланец, стержень, колодка */
      { const zs=-68;box(1,.1,1,xL,plateTop+.05,zs,n2Stand,standPaint).userData.feature='n2LineSupportBase';const top=yL-.35,h=top-(plateTop+.1)+.02;cyl(.16,h,xL,plateTop+.1+h/2,zs,n2Stand,standPaint);
        const sb=plate(.8,.7,.5,xL,yL,zs-.25,[{x:0,y:0,r:.17}],n2Stand,standPaint);sb.userData.feature='n2LineSupportClamp';for(const s of[-1,1])cylD(.11,.11,.1,n2Stand,metal,AY,V(xL+s*.27,yL+.39,zs),20);
        for(const s of[-1,1])cylD(.1,.1,.08,n2Stand,metal,AY,V(xL+s*.33,plateTop+.12,zs+s*.33),16); }
      hexDB(.75,.5,.15875,n2,chromeN,DX,V(-3.4,yL,zL),'n2Reducer18');hexDB(.55,.3,.079,n2,chromeN,DX,V(-3.03,yL,zL),'n2Reducer116');   /* 1.35: переход 1/8″ → 1/16″ со сквозным каналом */
      pipe([[-3.05,yL,zL],[-1.453,yL,zL],[onPort(1.43).x,onPort(1.43).y,zL]],.079,.05,n2,metal,{seg:64,sides:24});
      saddleStub(n2,metal,{ang:Math.PI-.7,z0:-61.7,R:1.1,ri:.085,ro:.2,sEnd:1.2,feature:'n2PortBoss'});
      hexDB(.6,.15,.079,n2,metal,u,onPort(1.26),'n2BulkheadBody');hexDB(.55,.18,.082,n2,metal,u,onPort(1.42),'n2BulkheadNut');   /* 1.35: каналы под трубку 1/16″ (у гайки на 0,03 мм шире — стенки каналов не совпадают) */
      pipe([[onPort(1.28).x,onPort(1.28).y,-61.7],[onPort(.36).x,onPort(.36).y,-61.7]],.079,.05,n2,metal,{seg:16,sides:24});
      saddleStub('cEmitter',metal,{ang:Math.PI-.7,z0:-61.7,R:.3,ri:.082,ro:.104,sEnd:.45,bead:.008,feature:'emitterN2Inlet'});
    }
    const hv=def('cHighVoltage','Источник высокого напряжения C','Spellman MPS5P10/24: +5 kV, 10 W, модуль 70 × 130 × 30 mm; сценарий +3.5 kV. Корпус QX-C-HV 130 × 170 × 51 mm: модуль, плата ограничения тока и разрядный резистор, заземлённый экран.','Каталожный выбор','https://www.spellmanhv.com/Products/MPS');
    yield 44;
    /* 1.43: КОРПУС QX-C-HV ПОД МОДУЛЬ В КАТАЛОЖНОМ РАЗМЕРЕ. Модуль Spellman MPS5P10/24 — 70 × 130 × 30 мм (QXPurchased.mps); до 1.43 его изображал брусок
       23 × 37 × 7,5 мм в корпусе 60 × 70 × 18 мм, куда настоящий модуль не помещается. Теперь корпус 130 × 170 × 51 мм из листа 1,2 мм на четырёх ножках:
       модуль на дне, рядом плата защиты (ограничительные резисторы, разрядный резистор), кабельный ввод в крышке, высоковольтный провод к эмиттеру. */
    { const YB=-7,YT=-1.9,cx=9.5,cz=-61,w=13,d=17;
      QXConnections.hvCabinet(root,hv,dark,m=>{m.userData.inletModule=mode;m.userData.bomId=hv;nodes.push(m);},floorY);
      const MP=window.QXPurchased.mps({});addGroup(MP.group,hv,[7.3,YB+.122,-60.6]);window.QXHvModuleGeometry=Object.assign({cabinetMm:[w*10,(YT-YB)*10,d*10]},MP.dims);
      { const QP=window.QXPurchased,lab=QP.sticker('qx143-hvCabinetLabel',7.0,3.6,(c,W,H)=>{QP.plate(c,W,H,'#f4d21f','#1d2126');QP.warnTriangle(c,H*.52,H*.53,H*.70,'volt');/* 1.44: знак — в квадрате H×H слева, текст — справа от него и вписан по ширине (до 1.44 строки наезжали на знак и обрезались краем) */const tx=H*1.0+(W-H*1.0)/2,tw=W-H*1.0-W*.05;QP.text(c,'QX-C-HV',tx,H*.30,H*.19,{align:'center',bold:true,maxW:tw});QP.text(c,'ВЫСОКОЕ НАПРЯЖЕНИЕ 5 кВ',tx,H*.56,H*.12,{align:'center',bold:true,maxW:tw});QP.text(c,'Отключить питание и разрядить',tx,H*.74,H*.085,{align:'center',maxW:tw});QP.text(c,'выход перед вскрытием шкафа',tx,H*.86,H*.085,{align:'center',maxW:tw});},{feature:'hvCabinetWarningLabel',px:512});
        lab.rotation.x=-Math.PI/2;add(lab,hv,[cx+1.6,YT+.003,cz+4.2]); } }
    const optics=def('cOptics','Ионная оптика C','QX-C-LENS: 316L, три электростатические линзы ID2 mm, Al₂O₃-стойки; потенциалы задаются отдельно от RF/DC квадруполя. Эффективность захвата ESI/APCI не вычисляется.');
    for(const {plate} of QXConnections.lenses)
      add(holedPlate(1.25,[{x:0,y:0,r:.1},...[0,2*Math.PI/3,4*Math.PI/3].map(a=>({x:1.1*Math.cos(a),y:1.1*Math.sin(a),r:.095}))],.12,copper,48),optics,[0,0,plate-.06]).userData.feature='cLensElectrode';
    QXConnections.optics(root,optics,registerC);
    for(const a of[0,2*Math.PI/3,4*Math.PI/3])ring(.055,.09,8.85,1.1*Math.cos(a),1.1*Math.sin(a),-37.925,optics,ceramic);
    flowCurve=new T.CatmullRomCurve3([new T.Vector3(0,0,-63.15),new T.Vector3(0,0,-57.5),new T.Vector3(0,0,-47),new T.Vector3(0,0,-38),new T.Vector3(0,0,-29),new T.Vector3(0,0,sourceZ)],false,'centripetal');
  }
    yield 46;
  if(mode!=='A'){
    const pumpZ=mode==='B'?-37.8:-32.0,turbo=def('bcTurbo','Дополнительный турбонасос HiPace 80','Pfeiffer HiPace 80 с TC 110, DN 63 CF-F (PM P03 941), N₂ 67 L/s — тот же каталожный узел, что у анализатора; установленная эффективная быстрота B10 / C30 L/s — отдельные сценарные параметры.','Каталожный выбор','https://www.ajvs.com/library/HiPace_80_with_TC110_PT0208BEN_.pdf');
    /* 1.38: ВЕТВЬ ТМН B/C — каталожный насос и честные стыки. До 1.38 здесь стоял упрощённый насос Ø104 мм: фланец
       DN 63 без ответной детали (восемь «болтов» проходили только сквозь свой фланец), коническая горловина из
       патрубка Ø37 прямо во фланец, у затвора ВВ-ветви B — кольца толщиной 2 мм вместо фланцев, без прокладок и
       крепежа. Ось ветви — −x мира (y = 0, z = pumpZ); построение — в группе hvG (локальная z = −x мира, от камеры).
       B: патрубок шлюза Ø37 → фланец CF40 со сквозными отверстиями → прокладка J1 → затвор ВВ-ветви (CF-F, резьба
          M6, 30 мм) → прокладка J2 →
          переходной патрубок CF40/CF63 (фланец CF40, труба Ø37, фланец CF63 17,5 мм под трубу) → прокладка J3 →
          входной фланец HiPace 80. Винты M6×20 — в резьбу корпуса затвора; на DN 63 восемь болтов M8×40 с шайбами,
          гайки — под фланцем насоса у его шейки.
       C: короткий патрубок ступени 2 Ø37 → фланец CF63 под трубу с резьбой M8 → прокладка J3 → HiPace 80 на шпильках
          M8 с низкими гайками под фланцем насоса; фланец — сразу за стойкой опоры ступени 2 (x −3,9): ближе фланец Ø114
          врезается в стойку. Патрубок Ø33 ≈ 46 мм: проводимость ≈ 44 л/с по N₂ (Клаузинг), с насосом 67 л/с — ≈ 26 л/с
          (сценарная быстрота C — 30).
       1.42 — МОНТАЖНЫЙ ХОД КРЕПЕЖА (tools/qa/lib/mount.js): винт или болт вставляется в отверстие, только если за его
       головкой свободен ход на длину стержня. В 1.41 у B этого не было: за винтами M6×20 стыка J2 до фланца CF63 того же
       патрубка оставалось 3,2 мм (патрубок 39,1 мм), у двух винтов J1 ход перекрывал фланец шлюза со стороны привода
       (4 мм), болтам M8 фланца CF63 мешал корпус затвора (16 мм). Поэтому патрубок шлюза удлинён на 18 мм, переходной
       патрубок — на 24 мм (63,1 мм между плоскостями уплотнения), насос, коллектор и nXDS модуля B сдвинуты на 42 мм.
       Плоскости стыков (x мира): B — J1 −7,391, J2 −10,393, J3 −16,699; C — J3 −6,449. Фланец патрубка шлюза (тыл
       x −6,12) и головки его винтов (до −5,356) — за наружным радиусом торцевых фланцев шлюза (3,4925). Насос — общий
       построитель buildHiPace80 (тот же узел, что у анализатора): лежит горизонтально, выход DN 16 ISO-KF смотрит
       вверх прямо под нижний порт коллектора (центр x: B −27,3, C −17,05), клапан напуска — к −z; опора — хомут на
       корпусе, стойка и плита на полу. */
    const rotorId=def('bcTurboRotor','Ротор ТМН HiPace 80','Учебная реконструкция: вал, ступица, шесть дисков с лопатками и барабан молекулярной ступени, как у насоса анализатора. Не заводская CAD HiPace 80; реальные профили лопаток требуют документации изготовителя.');
    const motorId=def('bcTurboMotor','Статор и привод ТМН','Неподвижные ступени с дистанционными кольцами, гильза молекулярной ступени и статор двигателя; функциональная реконструкция, не заводская CAD.');
    const reducer63=def('bcReducer','Переходной патрубок CF40 / CF63','QX-BC-RN: 316L, фланец DN40CF Ø69,85 × 12,7 мм (6 × Ø6,6 мм) — труба Ø37 × 2 мм — фланец DN63CF Ø114,3 × 17,5 мм под трубу (8 × Ø8,4 мм на Ø92,1); 63,1 мм между плоскостями уплотнения: между фланцами 32,8 мм — винты M6×20 стыка с затвором вставляются и затягиваются, болты M8 фланца CF63 вставляются со стороны патрубка.','Собственная деталь QX');
    const HX=mode==='B'?{J1:7.391,J2:10.893,J3:17.199}:{J3:6.449}   /* 1.43: затвор ВВ-ветви 35 мм между фланцами — J2 и J3 на 5 мм дальше */,hvG=new T.Group();hvG.rotation.y=-Math.PI/2;hvG.position.set(0,0,pumpZ);root.add(hvG);
    const holes63=[{x:0,y:0,r:1.86}];for(let k=0;k<8;k++){const a=Math.PI/8+k*Math.PI/4;holes63.push({x:4.605*Math.cos(a),y:4.605*Math.sin(a),r:.42});}
    addTo=hvG;
    if(mode==='B'){cfFlange(HX.J1-.001-CF_T,flange,1.86,false,0);cfGasket(HX.J1);cfScrews(HX.J1-.001-CF_T,1,2.0,0);   /* J1: патрубок шлюза | затвор ВВ-ветви, винты M6×20 в резьбу корпуса затвора */
      cfGasket(HX.J2);cfFlange(HX.J2+.001,reducer63,1.86,false,0);cfScrews(HX.J2+.001+CF_T,-1,2.0,0);   /* 1.40: рисунок на 30° — под резьбу корпуса затвора ВВ-ветви (он повёрнут в группе gg) */   /* J2: затвор | переходной патрубок */
      ring(1.65,1.85,(HX.J3-.899)-(HX.J2+.607),0,0,HX.J2+.607,reducer63).userData.feature='reducerTube';}   /* 1.42: труба от середины фланца CF40 до середины фланца CF63 */
    const flange63=mode==='C'?def('bcFlange63','Фланец CF63 патрубка ТМН','ISO 3669, DN63CF: Ø113,5 × 17,5 мм, 8 резьбовых отверстий M8 глубиной 12 мм на окружности 92,1 мм — под шпильки; приварен к патрубку ступени 2 (под трубу Ø37).','Стандарт ISO 3669'):null;
    /* B: фланец переходного патрубка со сквозными отверстиями Ø8,4; C: фланец на патрубке ступени 2 — с глухой резьбой M8
       (1.42): болт M8 вставляется со стороны патрубка только при свободном ходе ≈ 44 мм за головкой, а там камеры C, рама
       и стойка опоры (свободно 3…25 мм) — поэтому шпильки, ввёрнутые во фланец до установки насоса */
    const fl63=mode==='B'?add(holedPlate(5.675,holes63,1.75,metal,96),reducer63,[0,0,HX.J3-.001-1.75])
      :add(window.QXCSG.mesh('qx143-cf63t',()=>{let b=window.QXCSG.lathe([[1.86,0],[5.675,0],[5.675,1.75],[1.86,1.75]],96,[0,0,0],'z');for(let k=0;k<8;k++){const a=Math.PI/8+k*Math.PI/4,x=4.605*Math.cos(a),y=4.605*Math.sin(a);b=b.subtract(window.QXCSG.cylinder([x,y,.55],[x,y,1.76],.34,16));}return b;},metal),flange63,[0,0,HX.J3-.001-1.75]);
    fl63.userData.feature='cfFlange63';if(mode==='C')fl63.userData.tapped='M8, глубина 12 мм от плоскости уплотнения';
    ring(3.24,4.13,.02,0,0,HX.J3-.01,gasket,copper).userData.feature='cfGasket63';
    if(mode==='B'){ const bs=boltStack(new T.Vector3(0,0,HX.J3-.001-1.75),new T.Vector3(0,0,-1),4.605,8,{shaftR:.39,acrossFlats:1.30,headThk:.55,nutThk:.65,washR:.80,washThk:.16,headSeat:0,nutSeat:-(1.75+.002+1.75),phase:Math.PI/8,boltMat:metal,nutMat:metal,washMat:metal});
      bs.userData.part=hardware;hvG.add(bs);bs.children.forEach((m,i)=>{m.userData.part=hardware;m.userData.bomId=hardware;m.userData.inletModule=mode;m.userData.feature=['cf63BoltShank','cf63BoltHead','cf63Washer','cf63Nut'][i];nodes.push(m);}); }
    else for(let k=0;k<8;k++){   /* 1.42, C: шпилька DIN 938 M8×20 (ввинчиваемый конец 8 мм), шайба ISO 7089, низкая гайка ISO 4035 M8 (4 мм) под фланцем насоса:
                                    до раструба корпуса Ø86 у шейки 11,6 мм — гайке нужно 1,6 + 4 + 1,5 + 4 = 11,1 мм, обычной (6,5 мм) — 16,1 мм */
      const a=Math.PI/8+k*Math.PI/4,x=4.605*Math.cos(a),y=4.605*Math.sin(a),zb=HX.J3+.001+1.75;
      ring(.43,.8,.16,x,y,zb+.002,hardware,metal).userData.feature='cf63Washer';
      { const ng=new T.CylinderGeometry(.7506,.7506,.40,6);ng.rotateY(Math.PI/6);const nt=add(new T.Mesh(ng,metal),hardware,[x,y,zb+.364]);nt.rotation.x=Math.PI/2;nt.userData.feature='cf63ThinNut';nt.userData.standard='ISO4035-M8'; }
      const tip=zb+.164+.40+.15,end=HX.J3-.001-.80;const sh=cyl(.39,tip-end,x,y,(tip+end)/2,hardware,metal,'z');sh.userData.feature='cf63StudShank';sh.userData.standard='DIN938-M8x20'; }   /* J3: восемь болтов M8×45 ISO 4017, шайбы ISO 7089, гайки ISO 4032 — под фланцем насоса */
    addTo=null;
    /* насос: вход → +x мира, выход DN 16 → +y, блок TC 110 → −z, винт напуска — вверх-назад (30° от оси выхода).
       1.43: в C насос стоит так же, как в B. С 1.41 его выход смотрел на −z, в тройник; у настоящего насоса блок TC 110 стоит сбоку под прямым углом к выходу
       и при таком повороте упирается в пол (89,3 мм от оси при 88,7 мм до пола). Выход вверх — блок TC 110 сзади, в стороне от линий. */
    const tG=new T.Group();tG.rotation.set(0,Math.PI/2,-Math.PI/2);tG.position.set(-(HX.J3+.001),0,pumpZ);tG.userData.part=turbo;root.add(tG);
    const reg=m=>{m.userData.bomId=m.userData.part;m.userData.inletModule=mode;nodes.push(m);};
    const hp=hipace80(tG,{body:turbo,stator:motorId,rotor:rotorId,holePhase:Math.PI/8,labelAngle:Math.PI*1.5},reg);
    hp.rotor.userData.rotationAxis='y';hp.rotor.userData.spinRate=5.5;rotors.push(hp.rotor);
    hipaceBracket(tG,hp,{down:[1,0],drop:-floorY,part:stand,prefix:'bcTurbo',onMesh:reg,mat:dark});   /* 1.43: опора — кронштейн на отверстиях M5 торца корпуса (до 1.43 — хомут на корпусе) */
    if(mode==='B'){
      const high=def('bHighVacGate','Изоляция высоковакуумной ветви B','VAT 01032-CE21, DN40CF NC; отдельный затвор перед турбонасосом. Открывается после предварительной откачки; внешний контур функциональный.','Каталожный выбор','https://www.vatgroup.com/series/mini-uhv-gate-valve/01032-CE21');
      const gg=new T.Group();gg.userData.part=high;gg.rotation.set(-Math.PI/2,-Math.PI/2,0);gg.position.set(-(HX.J1+.001+1.75),0,pumpZ);root.add(gg);   /* 1.43: корпус 35 мм между стыками J1 и J2; затвор — второй экземпляр построителя (до 1.43 — копии мешей затвора шлюза) */
      { const AV=window.QXPurchased.vat010({});gg.add(AV.group);AV.group.traverse(m=>{if(m.isMesh){m.userData.part=high;m.userData.bomId=high;m.userData.inletModule=mode;nodes.push(m);}});auxPlate=AV.plate;auxClevis=AV.clevis;auxStem=AV.stem;auxPiston=AV.piston;auxSpring=AV.spring; }
      const rv=def('bRoughValve','Клапан форвакуумной ветви B','VAT 26428-KA41, DN25 ISO-KF, Al, NC, 24 V, indication, C14 L/s. Закрывается перед открытием высоковакуумной ветви.','Каталожный выбор','https://www.vatgroup.com/series/high-vacuum-angle-valve/26428-KA41');
      /* 1.41: клапан — над патрубком ТМН (z = HDRZ = −37,8, было −39,15) и на 15 мм выше (патрубок шлюза до y = 8,5): его боковой
         порт KF25 (y = 10) соосен порту тройника откачки, линия форвакуумной ветви к тройнику — прямая, без колен.
         RVY — ось бокового порта; тарелка и шток помнят исходную высоту (userData.homeY) для цикла B. */
      const RVZ=HDRZ,RVY=10;
      /* 1.43: КЛАПАН — VAT 26428-KA41 по габаритному чертежу 240055 (QXPurchased.vat264): корпус 48 × 48 мм, фланцы DN 25 ISO-KF Ø40, от оси бокового порта до
         торцов фланцев по 50 мм, до торца привода 60,6 мм, пилотный электроклапан на грани корпуса, ход тарелки 8 мм. До 1.43 — коробка 30 × 30 × 28 мм из пластин
         с цилиндром Ø18 сверху. Привод — вверх, седловой порт — вниз к патрубку шлюза (торец фланца y = 5,0), боковой порт — к тройнику откачки (x = −5,0).
         На патрубке шлюза и на трубе к тройнику — ответные фланцы KF25 Ø40, центрирующие кольца с уплотнением и хомуты. */
      { const RV=window.QXPurchased.vat264({name:'roughValve'}),C=window.QXCSG,alu=new T.MeshStandardMaterial({color:0xb9bec3,metalness:.6,roughness:.45}),fkm=new T.MeshStandardMaterial({color:0x15171a,roughness:.85});
        addGroup(RV.group,rv,[0,RVY,RVZ]);roughPlate=RV.plate;roughStem=RV.stem;roughSpring=RV.spring;roughPlate.userData.homeY=roughPlate.position.y;roughStem.userData.homeY=roughStem.position.y;
        /* ответная часть стыка KF25: местная ось y — ось стыка, y = 0 — торец фланца клапана, ответный фланец и труба — со стороны y < 0 */
        const kfMate=(at,rotZ,key)=>{ const k=new T.Group(),P=(m,f,x)=>{m.userData.feature='roughValve'+key+f;if(x)Object.assign(m.userData,x);k.add(m);return m;};k.rotation.z=rotZ;
          P(C.mesh('qx143-kf25Mate',()=>C.lathe([[1.252,-.393],[2.0,-.393],[2.0,-.69],[1.5,-.84],[1.252,-.84]],48,[0,0,0],'y'),metal),'KfFlange',{standard:'DN 25 ISO-KF'});
          P(C.mesh('qx143-kf25Ring',()=>C.lathe([[1.05,-.385],[1.30,-.385],[1.30,-.30],[1.45,-.30],[1.45,-.09],[1.30,-.09],[1.30,-.005],[1.05,-.005]],48,[0,0,0],'y'),alu),'CenteringRing');
          const og=P(new T.Mesh(new T.TorusGeometry(1.70,.19,12,64),fkm),'ORing');og.rotation.x=Math.PI/2;og.position.y=-.195;
          P(C.mesh('qx143-kf25Clamp',()=>C.lathe([[2.03,-.80],[2.75,-.80],[2.75,.41],[2.03,.41],[2.03,.33],[2.45,.33],[2.45,-.72],[2.03,-.72]],48,[0,0,0],'y').union(C.box([0,-.195,3.1],[.9,1.0,.9])).subtract(C.box([0,-.195,3.25],[.14,1.3,1.3])),alu),'KfClamp');
          P(C.mesh('qx143-kf25Wing',()=>C.cylinder([.452,-.195,3.1],[.75,-.195,3.1],.32,16).union(C.box([.9,-.195,3.1],[.3,.22,1.5])),alu),'ClampKnob');
          addGroup(k,rv,at); };
        kfMate([0,RVY-5.0,RVZ],0,'Inlet');kfMate([-5.0,RVY,RVZ],-Math.PI/2,'Side');
        window.QXRoughValveGeometry=Object.assign({centerMm:[0,RVY*10,RVZ*10]},RV.dims); }
      /* 1.34: патрубок клапана — седловой приварной патрубок шлюза (раздел камеры B) */
    }
    const rough=def('bcRough','Сухой спиральный форвакуумный насос','Edwards nXDS6i: 432 × 282 × 302 мм по таблице 6 руководства A73501880. Ребристый литой корпус на двух седловых лапах, торцевой вентилятор, NW25 на литой бобышке, газобалласт на корпусе спирального блока, рым-проушина; поддон на четырёх резиновых опорах, контроллер на поддоне сбоку. Выхлоп: центр неподвижной спирали → закрытая камера выхлопа под оребрённой крышкой → боковой порт NW25; кожух вентилятора — на стойках над крышкой. В раннем руководстве размеры в таблице 6 и на рисунке 8 расходятся. Для учебной модели приняты размеры из таблицы 6.','Реконструкция по руководствам','https://www.idealvac.com/files/manuals/Edwards-nXDS-Scroll-Vacuum-Pumps_Manual.pdf');
    const nxGrey=new T.MeshStandardMaterial({color:0xc0c4c5,metalness:.51,roughness:.64,side:T.DoubleSide,userData:{finish:"cast"}}),nxBlack=new T.MeshStandardMaterial({color:0x252c32,metalness:.25,roughness:.62,side:T.DoubleSide}),nxSeal=new T.MeshStandardMaterial({color:0x493d33,roughness:.85});
    yield 49;
    const pumpStart=nodes.length,px=NXX,py=floorY+15,pz=HDRZ+9.5;   /* 1.38: на 10 мм к −x — за блоком TC 110 насоса HiPace 80 (длина насоса 155 мм); 1.41: px = −55 — между блоком TC 110 и поддоном nXDS ≥ 129 мм (насосы читаются отдельными агрегатами), вход nXDS (pz − 9,5) — в плоскости магистрали HDRZ */
    /* 1.35: ВИНТ С ПОТАЙНОЙ ГОЛОВКОЙ И ВНУТРЕННИМ ШЕСТИГРАННИКОМ (ISO 10642, M4). Раньше крепёж крышек был
       полыми кольцами, которые выходили из-под плоскости крышки на 0,2 мм, — снаружи это читалось как концы
       трубок или гаек, проходящих сквозь корпус. Теперь головка Ø8 мм утоплена в зенковку заподлицо
       (выступ 0,05 мм), в ней гнездо шестигранника S2,5 глубиной 1,2 мм; дно гнезда — торец стержня винта
       внутри головки. dir = +1 — головка смотрит в +z, −1 — в −z; zFace — плоскость поверхности детали. */
    const csk=(x,y,zFace,dir,feature,R=.4,af=.25)=>{const sh=new T.Shape();sh.absarc(0,0,R,0,Math.PI*2,false);const hx=new T.Path(),hr=af/Math.sqrt(3);for(let k=0;k<6;k++){const a=k*Math.PI/3;k?hx.lineTo(hr*Math.cos(a),hr*Math.sin(a)):hx.moveTo(hr,0);}hx.closePath();sh.holes.push(hx);
      const head=add(new T.Mesh(new T.ExtrudeGeometry(sh,{depth:.2,bevelEnabled:false,curveSegments:24}),metal),rough,[x,y,zFace+dir*.005]);if(dir>0)head.rotation.x=Math.PI;head.userData.feature=feature;head.userData.countersunk=true;   /* 1.38: потайная головка в зенковке крышки */
      const floor=add(new T.Mesh(new T.CylinderGeometry(.16,.16,.077,24),metal),rough,[x,y,zFace+dir*(.005-.1585)]);floor.rotation.x=Math.PI/2;floor.userData.feature=feature+'Socket';return head;};
    // Разнос — по узлам, а не по округлённой координате каждого болта.
    let stageStart=nodes.length;
    const stage=(key,label,offset)=>{for(const n of nodes.slice(stageStart)){n.userData.explodeGroup=key;n.userData.explodeLabel=label;n.userData.explodeOffset=offset;}stageStart=nodes.length;};
    // Housing axis follows Z; fan and fixed-scroll assembly are at +Z (service manual Fig.7).
    const motorWall=add(new T.Mesh(thickShell(perforatedShell(10.8,31,pz-5.5,[{theta:Math.PI/2,z:pz-9.5,r:1.28,saddle:true},{theta:-Math.PI/4,z:pz-3,r:.36,saddle:true}],128,64),10.8,.45),nxGrey),rough,[px,py,0]);   /* 1.40: сверление под впускной канал */
    /* 1.33: над впускной бобышкой верхние рёбра прерываются — бобышка отлита заодно с корпусом */
    for(let k=0;k<28;k++){const ang=k*Math.PI/14,x=px+11.1*Math.cos(ang),y=py+11.1*Math.sin(ang);if(y<floorY+4.2)continue;const xr=x-px,half=y>py&&Math.abs(xr)<2.9?Math.sqrt(2.9*2.9-xr*xr):0;const segs=half?[[pz-20.98,pz-9.5-half],[pz-9.5+half,pz+9.98]]:[[pz-20.98,pz+9.98]];for(const [z0,z1] of segs){const n=box(.22,.85,z1-z0,x,y,(z0+z1)/2,rough,nxGrey);n.rotation.z=ang-Math.PI/2;}}
    for(const z of[pz-21.45,pz+9.8])ring(9.7,11.4,.45,px,py,z,rough,nxGrey);
    /* 1.36: ЗАДНИЙ ЩИТ — литая крышка без наружного крепежа: стянута с фланцем корпуса изнутри, со стороны
       статора. В 1.35 восемь потайных головок с шестигранником на торце снаружи по-прежнему читались как
       гайки, выходящие из корпуса; теперь торец гладкий, на нём нет ни головок, ни колец. */
    cyl(10.8,.35,px,py,pz-21.425,rough,nxGrey,'z').userData.feature='nxdsRearShield';
    stage('housing','Корпус электродвигателя',[0,9,-14]);
    /* 1.33: ШАССИ. Поддон на четырёх резиновых опорах по углам; винт опоры вкручен сверху, его
       головка лежит на поддоне — сквозь поддон ничего не проходит (раньше шпилька опоры торчала из
       него). Корпус стоит на двух литых седловых лапах (дуга по корпусу, по два болта в ушках);
       прежние четыре серые стойки до корпуса не доходили, ещё четыре «стойки» привода выходили
       из корпуса снизу — убраны. */
    box(28.2,.8,30,px,floorY+1.9,pz-2,rough,nxBlack);
    for(const dx of[-12.4,12.4])for(const dz of[-13.3,13.3]){const f=cyl(1.1,1.51,px+dx,floorY+.755,pz-2+dz,rough,nxBlack);f.userData.feature='nxdsRubberFoot';cyl(.32,.26,px+dx,floorY+2.42,pz-2+dz,rough,metal);}
    { const rs=10.75,d=Math.asin(4.3/rs),yA=15-rs*Math.cos(d);
      for(const zc of[pz-12,pz+4]){const s=new T.Shape();s.moveTo(-6.2,2.29);s.lineTo(6.2,2.29);s.lineTo(6.2,2.8);s.lineTo(4.3,2.8);s.lineTo(4.3,yA);s.absarc(0,15,rs,-Math.PI/2+d,-Math.PI/2-d,true);s.lineTo(-4.3,2.8);s.lineTo(-6.2,2.8);s.lineTo(-6.2,2.29);
        const saddle=add(new T.Mesh(new T.ExtrudeGeometry(s,{depth:2,bevelEnabled:false,curveSegments:48}),nxGrey),rough,[px,floorY,zc-1]);saddle.userData.feature='nxdsSaddleFoot';
        for(const sx of[-5.25,5.25]){const R=.55/Math.sqrt(3),h=add(new T.Mesh(new T.CylinderGeometry(R,R,.25,6),metal),rough,[px+sx,floorY+2.915,zc]);h.userData.feature='nxdsFootBolt';}}}
    yield 51;
    /* 1.33: КОНТРОЛЛЕР отодвинут от корпуса: внутренняя грань в 86 мм от оси (было 66 мм — коробка
       входила в корпус и рёбра), верх в 65 мм над полом, зазор до рёбер ≥ 5 мм; габарит насоса
       по X (282 мм по поддону) прежний */
    // Панель nXDS6i. В рисунке 9 руководства Edwards A73501880 показаны
    // расположение кнопок, индикаторов и разъёмов. Рельеф и внутренности условны.
    { const cx=px+11.1,cy=floorY+4.395,cz=pz-3;
      const {lights,keys}=QXConnections.scrollPanel;
      const sockets=[{u:-6.5,v:0,w:2.2,h:1.7},{u:1.4,v:-1.15,w:1.35,h:.52},{u:5.5,v:-1.1,w:2.95,h:.95}];
      const penetrations=keys.map(k=>({...k,r:.166})).concat(lights.map(k=>({...k,r:.145})));
      const C=window.QXCSG;
      const casing=C.mesh('qx148-nxds-panel-bores',()=>{
        let shell=C.box([0,0,0],[5,4.21,18]).subtract(C.box([-.35,0,0],[3.8,3.9,17.6]));
        for(const {u,v,w,h} of sockets) shell=shell.subtract(C.box([2.23,v,-u],[.64,h,w]));
        shell=shell.subtract(C.cylinder([-2.64,1,0],[-2.18,1,0],.376,36));
        for(const [v,z] of [[-.18,7],[-.18,6],[.42,6.50]])
          shell=shell.subtract(C.box([1.77,v,z],[.60,.126,.344]));
        shell=shell.subtract(C.box([1.77,-1.19,-1.4],[.60,.17,1.11]));
        shell=shell.subtract(C.box([1.77,-1.10,-5.5],[.60,.64,2.40]));
        // Каналы толкателей и световодов открыты насквозь до контактной стороны.
        for(const {u,v,r} of penetrations)
          shell=shell.subtract(C.cylinder([1.51,v,-u],[2.54,v,-u],r,24));
        return shell;
      },nxBlack);
      add(casing,rough,[cx,cy,cz]);casing.userData.feature='nxdsController';

      // Краска только на поверхностях деталей. Координаты текстуры проецируются
      // на лицевую сторону отливки, без накладных плоскостей поверх клавиш.
      const mapFront=(g,w,h,round)=>{
        const p=g.attributes?.position,uv=g.attributes?.uv;
        if(!uv?.setXY||!p?.getX)return;
        for(let i=0;i<p.count;i++)uv.setXY(i,.5+(round?-p.getZ(i):p.getX(i))/w,.5+(round?-p.getX(i):p.getY(i))/h);
        uv.needsUpdate=true;
      };
      const screen=window.QXPurchased.labelMaterial('nxds6i-membrane-labels',17.75,4.06,(g,W,H)=>{
        g.fillStyle='#d3d6d5';g.fillRect(0,0,W,H);
        // Сохраняем масштаб, выбранный для всей печати в QXPurchased.
        // Начало локальных координат совпадает с центром лицевой пластины.
        g.translate(W/2,H/2);g.scale(W/17.75,H/4.06);
        g.strokeStyle=g.fillStyle='#242b30';g.lineWidth=.048;
        g.lineCap='round';g.lineJoin='round';g.textAlign='center';g.textBaseline='middle';
        // Для текста задаём реальный кегль в пикселях холста. Шрифт меньше
        // 1 px до масштабирования даёт нестабильные метрики в браузерах.
        const print=(t,u,v,h)=>{
          g.save();
          g.scale(17.75/W,4.06/H);
          g.font='bold '+(h*H/4.06)+'px Arial';
          g.fillText(t,u*W/17.75,-v*H/4.06);
          g.restore();
        };
        const line=(...points)=>{g.beginPath();for(const [x,y] of points)g.lineTo(x,-y);g.stroke();};
        const arc=(u,v,r,a=0,b=Math.PI*2)=>{g.beginPath();g.arc(u,-v,r,a,b);g.stroke();};
        print('nXDS6i',-6.5,1.41,.39);
        print('100–127 V~ 10 A',-6.5,-1.17,.228);
        print('200–240 V~ 6 A',-6.5,-1.46,.228);
        print('50 / 60 Hz',-6.5,-1.75,.228);
        print('STOP',keys[4].u,-1.77,.302);print('USB',.14,-1.17,.266);
        const [pw,,,,,auto,service,alarm]=lights.map(o=>o.u);
        arc(pw,.94,.32);line([pw- .25,.94],[pw-.10,1.09],[pw+.06,.79],[pw+.24,.94]);
        print('AUTO',auto,.94,.253);arc(auto,.94,.469,.26,2.91);arc(auto,.94,.469,3.4,6.05);
        line([auto-.54,.98],[auto-.46,1.09],[auto-.35,.99]);line([auto+.54,.9],[auto+.46,.79],[auto+.35,.89]);
        print('!',service,.94,.904);
        g.beginPath();g.moveTo(alarm-.345,-.75);g.bezierCurveTo(alarm-.19,-.81,alarm-.36,-1.29,alarm,-1.29);
        g.bezierCurveTo(alarm+.36,-1.29,alarm+.19,-.81,alarm+.345,-.75);g.closePath();g.stroke();
        arc(alarm,.715,.111,0,Math.PI);line([alarm,1.29],[alarm,1.37]);
      },{color:0xd3d6d5,px:2048,roughness:.54});
      const panel=plate(17.75,4.06,.015,cx+2.5,cy,cz,
        sockets.map(s=>({x:s.u,y:s.v,w:s.w+.014,h:s.h+.014})).concat(
          penetrations.map(s=>({x:s.u,y:s.v,r:s.r+.006}))),rough,screen);
      panel.rotation.y=Math.PI/2;panel.userData.feature='nxdsControlFace';
      mapFront(panel.geometry,17.75,4.06,false);
      const turn=(profile,mat,f,k,seg=40)=>{
        const shape=new T.LatheGeometry(profile.map(([r,x])=>new T.Vector2(r,x)),seg);
        const obj=add(new T.Mesh(shape,mat),rough,[cx,cy+k.v,cz-k.u]);
        obj.rotation.z=-Math.PI/2;obj.userData.feature=f;
        obj.userData[lights.includes(k)?'nxLamp':'nxKey']=k.id;
        return obj;
      };
      const rubber=new T.MeshStandardMaterial({color:0x24282b,roughness:.51,metalness:.11});
      for(const key of keys){
        const id=key.id;
        turn([[.517,2.515],[.601,2.515],[.601,2.54],[.59,2.566],[.56,2.578],[.534,2.577],[.517,2.559],[.517,2.515]],
          rubber,'nxdsKeyBezel',key,48);
        const cap=window.QXPurchased.labelMaterial('nxds-key-'+id,1.016,1.016,(g,W,H)=>{
          g.fillStyle=id==='run'?'#71b44b':id==='stop'?'#d23f43':'#e2e5e3';
          g.fillRect(0,0,W,H);g.translate(W/2,H/2);g.scale(W/2,H/2);
          g.strokeStyle=g.fillStyle='#20262a';g.lineWidth=.108;g.lineJoin='round';g.lineCap='round';
          const polygon=(...p)=>{g.beginPath();for(const [x,y]of p)g.lineTo(x,y);g.closePath();g.stroke();};
          if(id==='run'){
            polygon([0,-.62],[.61,0],[0,.62],[-.61,0]);
            g.fillRect(-.067,-.49,.134,.98);
          }else if(id==='stop'){
            g.beginPath();g.arc(0,0,.68,0,Math.PI*2);g.stroke();
            polygon([-.435,-.26],[.435,-.26],[0,.485]);
          }else if(id==='standby'){
            g.beginPath();g.arc(0,0,.61,-1.2,2.77);g.quadraticCurveTo(.49,.49,.22,-.57);g.stroke();
          }else{
            const k=id==='up'?1:-1;
            polygon([0,-.61*k],[.64,.47*k],[0,.16*k],[-.64,.47*k]);
          }
        },{px:160,roughness:.48,color:id==='run'?0x71b44b:id==='stop'?0xd23f43:0xe2e5e3});
        // Толкатель образует одно тело с выпуклой клавишей. Он опирается на
        // выключатель, а наружный поясок — на плёнку панели.
        const m=turn([[0,1.55],[.134,1.55],[.134,2.515],[.508,2.515],[.508,2.552],[.496,2.579],
          [.468,2.599],[.421,2.609],[.328,2.614],[.17,2.617],[0,2.618]],cap,'nxdsKeyCap',key,48);
        mapFront(m.geometry,1.016,1.016,true);
      }
      for(const lamp of lights){
        turn([[.14,2.515],[.213,2.515],[.213,2.535],[.198,2.559],[.162,2.566],[.14,2.549],[.14,2.515]],
          rubber,'nxdsLightSeat',lamp,32);
        const color=lamp.id==='alarm'?0x9b2c21:lamp.id==='service'?0xb67618:0x1a693c;
        const lens=new T.MeshStandardMaterial({color,metalness:.14,roughness:.19});
        const m=turn([[0,1.55],[.122,1.55],[.122,2.546],[.115,2.567],[.09,2.581],[.043,2.59],[0,2.592]],
          lens,'nxdsLightPipe',lamp,32);
        if(lamp.id==='power')lens.emissive.set(0x20a739);
        if(lamp.id==='run'){
          lens.userData=Object.assign(lens.userData||{},{liveIndicator:true});
          scrollLights.run=lens;
          scrollLights.reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        }
      }
      // Socket interiors are closed at the rear and the three contact blades point forwards.
      for(const [u,v] of [[-7,-.18],[-6,-.18],[-6.5,.42]])
        box(.38,.12,.34,cx+2.10,cy+v,cz-u,rough,metal).userData.feature='nxdsPowerBlade';
      box(.288,.11,1.08,cx+2.086,cy-1.19,cz-1.4,rough,ceramic).userData.feature='nxdsUsbTongue';
      const db=plate(2.50,.69,.39,cx+1.91,cy-1.1,cz-5.5,Array.from({length:15},(_,i)=>({
        x:(i<8?i-3.5:i-11)*.277,y:i<8?.14:-.14,r:.046})),rough,nxBlack);
      db.rotation.y=Math.PI/2;db.userData.feature='nxdsLogicSocket';
      const boardG=new T.Group();boardG.userData.part=rough;boardG.position.set(cx,cy,cz);root.add(boardG);
      QXConnections.scrollDrive(boardG,rough,m=>{
        m.userData.bomId=rough;m.userData.inletModule=mode;nodes.push(m);
      });
    }
    stage('chassis','Шасси и контроллер',[0,-5,0]);
    // Side inlet and ballast bosses join a bored casting above the motor.
    yield 53;
    /* 1.33: прямоугольные плиты на крыше (бобышка 50 × 70 мм и плита порта) заменены литой круглой
       бобышкой с галтелью — она строится вместе с корпусом (раздел «housing» ниже) */
    ring(1.05,1.5,2.2,px,floorY+27.3,pz-9.5,rough,metal,'y');ring(1.05,2,.4,px,floorY+29.8,pz-9.5,rough,metal,'y');ring(1.05,1.5,.3,px,floorY+29.5,pz-9.5,rough,metal,'y');
    /* 1.33: ручка газобалласта стоит на своей бобышке на корпусе спирального блока (раньше тёмный
       цилиндр висел в 12 мм над рёбрами корпуса двигателя): рифлёная ручка, поперечный упор, риска */
    /* 1.41: ручка и бобышка газобалласта — на верхней образующей корпуса спирального блока: ось бобышки по нормали к
       поверхности, плоский торец бобышки не врезается в кривую стенку (раньше бобышка стояла на склоне в 45 мм от
       верха, её торец наполовину уходил в корпус) */
    { const k=cyl(.7,.45,px,floorY+26.815,pz+12.4,rough,nxBlack);k.userData.feature='nxdsGasBallastKnob';box(.28,.22,1.3,px,floorY+27.14,pz+12.4,rough,nxBlack);box(.1,.04,.5,px,floorY+27.26,pz+12.4,rough,metal); }
    stage('inlet','Впуск и газобалласт',[-7,8,0]);
    // Cast front scroll housing with real side exhaust bore and O-ring joint.
    const scrollId=def('bcScrollInterior','Спирали и герметичный привод nXDS','По руководству замены tip seals A73502840: неподвижная/орбитальная спирали, торцевые уплотнения, O-ring, посадочные торцы. Герметичный сильфон отделяет подшипники от вакуума. Размеры скрытых деталей реконструированы; это не заводской разрез.','Учебная реконструкция','https://www.idealvac.com/files/cataloghelpfiles/Edwards_nXDS_Tip_Seal_Replacement_Manual.pdf');
    /* 1.35: КАМЕРА ВЫХЛОПА. Раньше из центра неподвижной спирали выходила труба: она шла вперёд сквозь
       открытый торец корпуса В КОЖУХ ВЕНТИЛЯТОРА (за лопастями её было видно), поворачивала к стенке и
       через полый фланец порта выходила наружу. Теперь газ из центрального окна неподвижной спирали
       попадает в закрытую камеру выхлопа: дно — тыльная сторона неподвижной спирали, по периметру —
       посадочный бурт корпуса с O-ring, стенка — корпус спирального блока, крышка — оребрённая крышка
       выхлопа, на которую дует вентилятор. Боковой порт NW25 сверлён в стенке ровно по середине камеры
       (канал Ø20,2 мм; камера между плитой и крышкой — 24 мм, корпус для этого удлинён вперёд на 3,5 мм за
       счёт кожуха вентилятора, габарит насоса прежний), на нём приварной патрубок Ø25/20 мм с седловым резом
       и фланец KF25 — внутри порта видна камера, а не труба. Никаких каналов в кожухе вентилятора больше нет. */
    const zX=pz+14.0;
    const shell=add(new T.Mesh(thickShell(perforatedShell(10.8,5.35,pz+12.675,[{theta:0,z:zX,r:1.01,saddle:true}],128,96),10.8,.55),nxGrey),rough,[px,py,0]);shell.userData.feature='nxdsScrollCasing';
    ring(9.72,11.2,.35,px,py,pz+10.05,rough,nxGrey);
    { const seat=ring(9.66,10.27,.45,px,py,pz+12.45,rough,nxGrey);seat.userData.feature='nxdsPlateSeat'; }   /* бурт под плиту неподвижной спирали: отделяет камеру выхлопа от периферии спиралей */
    saddleStub(rough,metal,{ang:0,z0:zX,R:10.8,ri:1.0,ro:1.25,sEnd:12.6,bead:.08,cx:px,cy:py,feature:'nxdsExhaustStub'});
    { const kf=ring(1.005,2.0,.3,px+12.58,py,zX,rough,metal,'x');kf.userData.feature='nxdsExhaustKF25'; }
    { const gb=cyl(.9,1.2,px,floorY+26.0,pz+12.4,rough,nxGrey);gb.userData.feature='nxdsGasBallastBoss';
      const fl=new T.Mesh(new T.TorusGeometry(.9,.1,8,40),nxGrey);fl.rotation.x=Math.PI/2;fl.position.set(px,floorY+25.84,pz+12.4);add(fl,rough);fl.userData.feature='nxdsGasBallastFillet'; }   /* 1.41: бобышка газобалласта на верху корпуса спирального блока, галтель по основанию */
    stage('scrollCasing','Корпус спирального блока',[13,4,0]);
    // Cooling cowl with open grille; curved impeller blades sit behind it, not through a wall.
    /* 1.35: кожух стоит на четырёх шестигранных стойках над крышкой камеры выхлопа; кольцевой зазор 3,8 мм
       между крышкой и кожухом — выход воздуха, обдувающего рёбра крышки и корпус */
    ring(9.3,11.4,5.288,px,py,pz+16.1,rough,nxBlack).userData.feature='nxdsCowl';   /* 1.40: кожух короче на 1,12 мм — решётка на его торце, габарит насоса прежний (432 мм) */
    for(let i=0;i<4;i++){const a=Math.PI/4+i*Math.PI/2,so=add(new T.Mesh(new T.CylinderGeometry(.3,.3,.42,6),metal),rough,[px+10.35*Math.cos(a),py+10.35*Math.sin(a),pz+15.91]);so.rotation.x=Math.PI/2;so.userData.feature='nxdsCowlStandoff';}
    const gz0=pz+21.39;   /* 1.40: решётка лежит на торце кожуха (до 1.40 входила в него), наружная плоскость решётки и головок винтов — на прежнем месте */
    const grille=add(new T.Mesh(window.QXCSG.geometry('qx140-nxdsGrille',()=>{const C=window.QXCSG;let b=C.cylinder([0,0,0],[0,0,.21],11.38,96).subtract(C.cylinder([0,0,-.01],[0,0,.22],9.4,96));for(let i=0;i<4;i++){const a=Math.PI/4+i*Math.PI/2,x=10.35*Math.cos(a),y=10.35*Math.sin(a);b=b.subtract(C.cylinder([x,y,.005],[x,y,.22],.302,20));}return b;}),nxGrey),rough,[px,py,gz0]);grille.userData.feature='nxdsGrille';   /* 1.40: гнёзда потайных головок винтов решётки */
    for(const radius of[2.2,4,6,8])ring(radius-.10,radius+.10,.18,px,py,gz0,rough,nxGrey);
    // Радиальные прутки заканчиваются на ступице: никаких копланарных пересечений в центре.
    cyl(1.15,.18,px,py,gz0+.09,rough,nxGrey,'z');
    for(let k=0;k<12;k++){const ang=k*Math.PI/6,n=box(.18,8.25,.15,px+5.275*Math.cos(ang),py+5.275*Math.sin(ang),gz0+.09,rough,nxGrey);n.rotation.z=ang-Math.PI/2;}
    for(let i=0;i<4;i++){const ang=Math.PI/4+i*Math.PI/2;csk(px+10.35*Math.cos(ang),py+10.35*Math.sin(ang),gz0+.21,1,'nxdsGrilleScrew',.3,.2);}   /* 1.35: винты решётки в стойки кожуха — заподлицо с решёткой */
    stage('cowl','Кожух и защитная решётка',[0,0,30]);
    const fan=new T.Group();fan.position.set(px,py,pz+19.4);fan.userData.rotationAxis='z';fan.userData.spinRate=9;fan.userData.part=scrollId;root.add(fan);rotors.push(fan);
    const hub=cyl(1.4,1.1,px,py,pz+19.4,scrollId,nxBlack,'z');if(fan.attach)fan.attach(hub);
    for(let k=0;k<7;k++){const sh=new T.Shape();sh.moveTo(1,0);sh.quadraticCurveTo(4,-2,8,-1);sh.lineTo(8,1);sh.quadraticCurveTo(3,1.8,1,.7);sh.closePath();const n=add(new T.Mesh(new T.ExtrudeGeometry(sh,{depth:.14,bevelEnabled:false}),nxBlack),scrollId,[px,py,pz+19.4]);n.rotation.z=k*Math.PI*2/7;if(fan.attach)fan.attach(n);}
    stage('fan','Вентилятор охлаждения',[0,0,23]);
    fan.userData.explodeGroup='fan';fan.userData.explodeLabel='Вентилятор охлаждения';fan.userData.explodeOffset=[0,0,23];
    // Two interleaved walls, opposed baseplates, tip seals ending short of the wall end.
    const scrollCurve=phase=>Array.from({length:241},(_,i)=>{const a=i/240*Math.PI*4.6,r=.65+.48*a;return new T.Vector2(r*Math.cos(a+phase),r*Math.sin(a+phase));});
    function spiralMesh(phase,z,depth,width,mat,tip=false){const pts=scrollCurve(phase),sh=new T.Shape(),loop=[];const N=tip?pts.length-22:pts.length;for(let side=0;side<2;side++){const idx=Array.from({length:N},(_,i)=>side?N-1-i:i);for(const i of idx){const prev=pts[Math.max(0,i-1)],next=pts[Math.min(pts.length-1,i+1)],dx=next.x-prev.x,dy=next.y-prev.y,len=Math.hypot(dx,dy)||1,d={x:dx/len,y:dy/len};loop.push([pts[i].x+(side?1:-1)*width*d.y,pts[i].y-(side?1:-1)*width*d.x]);}}loop.forEach((p,i)=>i?sh.lineTo(...p):sh.moveTo(...p));sh.closePath();const n=add(new T.Mesh(new T.ExtrudeGeometry(sh,{depth,bevelEnabled:false}),mat),scrollId,[px,py,pz+z]);n.userData.feature=tip?'scrollTipSeal':'scrollWall';return n;}
    // Орбитальная плита снизу; неподвижная сверху. Осевые зазоры 0.4–0.5 мм.
    spiralMesh(0,10.1,2.15,.18,nxGrey);
    spiralMesh(0,12.25,.06,.12,nxSeal,true);
    ring(.8,8.83,.45,px,py,pz+9.65,scrollId,nxGrey);   /* 1.40: орбитальная плита Ø176,6 — на орбите 8,5 мм не задевает фланцы корпуса (Ø194) */
    // 1.30: орбитальная спираль совершает круговое поступательное движение (без
    // вращения — антиповоротная муфта). Эксцентриситет 8,5 мм меньше зазора 11,4 мм
    // между витками, поэтому стенки не пересекаются ни в одном положении.
    {const orb=nodes.slice(stageStart);orbitG=new T.Group();orbitG.userData.part=scrollId;root.add(orbitG);for(const n of orb){n.userData.orbitHome=n.position.clone();if(orbitG.attach)orbitG.attach(n);}orbitG.userData.members=orb;orbitG.userData.explodeGroup='orbiting';orbitG.userData.explodeLabel='Орбитальная спираль и tip seal';orbitG.userData.explodeOffset=[0,0,0];}
    stage('orbiting','Орбитальная спираль и tip seal',[0,0,0]);
    spiralMesh(Math.PI,10.25,2.15,.18,metal);
    spiralMesh(Math.PI,10.19,.06,.12,nxSeal,true);
    ring(1.05,9.4,.45,px,py,pz+12.45,scrollId,nxGrey);
    stage('fixed','Неподвижная спираль и tip seal',[0,0,8]);
    // O-ring вне плоского торца: нет общей поверхности с плитой.
    ring(9.41,9.65,.12,px,py,pz+12.60,scrollId,nxSeal).userData.feature='nxdsPlateORing';   /* 1.35: кольцо закрывает зазор плита ↔ бурт — камера выхлопа герметична */
    /* 1.35: КРЫШКА КАМЕРЫ ВЫХЛОПА — литой диск Ø220 × 4 мм на торце корпуса (заходит в торец на 0,3 мм),
       снаружи 12 радиальных рёбер охлаждения под вентилятором; шесть винтов с потайной головкой в стенку корпуса */
    { const cover=add(new T.Mesh(window.QXCSG.geometry('qx140-nxdsCover',()=>{const C=window.QXCSG;let b=C.cylinder([0,0,0],[0,0,.4],11.0,96);for(let i=0;i<6;i++){const a=i*Math.PI/3+Math.PI/6,x=10.5*Math.cos(a),y=10.5*Math.sin(a);b=b.subtract(C.cylinder([x,y,.195],[x,y,.41],.402,24));}return b;}),nxGrey),rough,[px,py,pz+15.32]);   /* 1.40: гнёзда потайных головок (стержни винтов скрыты в стенке корпуса) */cover.userData.feature='nxdsExhaustCover';
      for(let k=0;k<12;k++){const a=k*Math.PI/6+Math.PI/12,fin=box(.24,5.0,.42,px+5.9*Math.cos(a),py+5.9*Math.sin(a),pz+15.92,rough,nxGrey);fin.rotation.z=a-Math.PI/2;fin.userData.feature='nxdsCoverFin';}
      for(let i=0;i<6;i++){const a=i*Math.PI/3+Math.PI/6;csk(px+10.5*Math.cos(a),py+10.5*Math.sin(a),pz+15.72,1,'nxdsCoverScrew').userData.wrenchAudit='skip:винты крышки камеры выхлопа — под кожухом вентилятора: при обслуживании кожух снимают первым (четыре винта решётки)';} }
    stage('seal','Крышка камеры выхлопа, уплотнение и крепёж',[0,0,15]);
    // Bearing/drive module and hermetic bellows: no free-floating shaft or motor.
    ring(4,7.8,14.598,px,py,pz-8.598,scrollId,nxBlack).userData.feature='nxMotorStator';cyl(3.6,14.596,px,py,pz-1.3,scrollId,metal,'z');   /* 1.40: статор и ротор между плитами подшипников */
    for(const z of[-9,6]){ring(1.502,7.95,.4,px,py,pz+z,scrollId,metal);ring(.7,1.5,.6,px,py,pz+z+.002,scrollId,nxBlack);}   /* 1.40: подшипник — в расточке плиты */
    cyl(.65,19,px,py,pz+.15,scrollId,metal,'z');const crank=cyl(1.1,.7,px,py,pz+8.6,scrollId,copper,'z');crank.userData.feature='scrollCrankPin';orbitFollow.push(crank);
    // Замкнутая гофрированная стенка вместо набора несвязанных колец.
    const bellowsOuter=Array.from({length:97},(_,i)=>[1.70+.32*(1-Math.cos(i/96*Math.PI*24))/2,6.65+2.65*i/96]);
    yield 54;
    const bellowsProfile=[...bellowsOuter,...bellowsOuter.slice().reverse().map(([r,z])=>[r-.08,z]),bellowsOuter[0]].map(v=>new T.Vector2(...v));
    const bellows=add(new T.Mesh(new T.LatheGeometry(bellowsProfile,64),metal),scrollId,[px,py,pz]);bellows.rotation.x=Math.PI/2;bellows.userData.feature='hermeticScrollBellows';
    { const pa=bellows.geometry.attributes.position,rest=new Float32Array(pa.count*3);for(let i=0;i<pa.count;i++){rest[3*i]=pa.getX(i);rest[3*i+1]=pa.getY(i);rest[3*i+2]=pa.getZ(i);}bellows.userData.rest=rest;bellows.userData.z0=6.65;bellows.userData.z1=9.3;orbitBellows=bellows; }
    ring(1.6,2.1,.4,px,py,pz+6.3,scrollId,metal);orbitFollow.push(ring(1.6,2.1,.4,px,py,pz+9.25,scrollId,metal));   // нижний фланец сильфона неподвижен, верхний — на орбитальной плите
    // Посадочная втулка связывает вал с орбитальной плитой, без осевого разрыва.
    orbitFollow.push(ring(.65,1.35,.35,px,py,pz+9.32,scrollId,metal));
    for(const n of orbitFollow)n.userData.orbitHome=n.position.clone();
    placeOrbit(0);
    /* 1.33: стойки модуля привода — внутри корпуса: низ в толще стенки, верх в модуле; наружу не выходят */
    for(const z of[-7,4])for(const dx of[-6,6]){const st=box(.6,3.9,2,px+dx,floorY+8.25,pz+z,scrollId,nxGrey);st.userData.embedded='литая стойка модуля привода: низ в толще стенки корпуса, верх в обойме статора';}
    stage('drive','Ротор, подшипники и герметичный привод',[-13,0,-5]);
    /* 1.35: ВПУСКНОЙ КАНАЛ. Раньше он опускался внутрь пакета спиралей и заканчивался в стенке
       наружного витка (канал был заглушён спиралью), а его вертикальный участок пересекал орбитальную
       плиту. Теперь литой канал идёт под крышей корпуса (верх заходит в стенку) и открывается за
       орбитальной плитой у её периферии: газ обходит кромку плиты и попадает в наружные карманы спиралей.
       ВЫХЛОП — без трубы: центр неподвижной спирали → камера выхлопа → боковой порт NW25 (см. корпус). */
    { const duct=pipe([[px,floorY+27.297,pz-9.5],[px,py+9.17,pz-9.5],[px,py+9.17,pz+9.0]],1.15,.96,scrollId,metal,{bend:1.04});   /* 1.40: канал Ø23 между плитами подшипников (R 7,95) и стенкой корпуса (R 10,35) с зазорами 0,07 и 0,03 мм·10; колено ниже бобышки */   /* 1.40: колено R13 — изгиб ниже бобышки и стенки корпуса */nodes[nodes.length-1].userData.feature='nxdsInletDuct'; }
    stage('ducts','Внутренние вакуумные каналы',[0,9,0]);
    // Lifting eye on the casting; true hole and load-bearing base.
    /* 1.33: рым-проушина — литой прилив корпуса (низ в толще стенки), а не брусок на рёбрах;
       отверстие Ø9 мм. Впускная бобышка — тело вращения с галтелью, отлита с корпусом;
       патрубок NW25 выходит из её торца, внутренний канал проходит в её расточке. */
    { const es=new T.Shape();es.moveTo(-1.1,-2.2);es.lineTo(1.1,-2.2);es.lineTo(1.1,0);es.absarc(0,0,1.1,0,Math.PI,false);es.lineTo(-1.1,-2.2);const eh=new T.Path();eh.absarc(0,0,.45,0,Math.PI*2,true);es.holes.push(eh);
      const eye=add(new T.Mesh(new T.ExtrudeGeometry(es,{depth:.6,bevelEnabled:false,curveSegments:32}),nxGrey),rough,[px,py+12.6,pz-3.3]);eye.userData.feature='liftingEye';eye.userData.holeRadiusMm=4.5;eye.userData.baseTopY=py+10.8; }
    { const prof=[[1.28,10.40],[2.75,10.40],[2.75,10.6],[2.6,10.95],[2.32,11.15],[2.05,11.3],[2.05,12.32],[1.28,12.32],[1.28,10.40]].map(([r,y])=>new T.Vector2(r,y));
      const boss=add(new T.Mesh(new T.LatheGeometry(prof,64),nxGrey),rough,[px,py,pz-9.5]);boss.userData.feature='nxdsInletBoss'; }
    stage('housing','Корпус электродвигателя',[0,9,-14]);
    for(const n of nodes.slice(pumpStart))n.userData.pumpAssembly='nXDS6i';

    const hose=def('bcHose','Магистраль дополнительной откачки','316L KF16 / KF25, центрирующие кольца FKM, хомуты ISO-KF. Трасса с двумя коленами: тройник у выхода HiPace 80 → подъём → горизонтальный участок над насосами → опуск на вход nXDS; линия форвакуумной ветви и выход HiPace 80 входят в тройник прямыми участками. Опора — стойка с хомутом между насосами.','Стандарт ISO 2861');
    /* 1.41: ТРАССА ДОПОЛНИТЕЛЬНОЙ ОТКАЧКИ — два колена на всю магистраль. До 1.41 линия к nXDS шла петлёй из четырёх
       колен (вверх, назад по z, вбок, вниз), а линия от шлюза B / ступени 1 C — ещё тремя коленами в нижний порт коллектора.
       Теперь тройник (куб 33 мм) стоит у выхода HiPace 80, в него прямыми участками без колен входят выход насоса KF16
       и линия форвакуумной ветви (B — от бокового порта клапана на шлюзе, C — от патрубка ступени 1, обе по −x).
       Из верхнего порта тройника магистраль поднимается до y = HDRY, первым коленом уходит по −x над насосами и вторым
       опускается на вход nXDS, который стоит в плоскости магистрали z = HDRZ (B −37,8 — плоскость ветви ТМН,
       C −42,5 — плоскость патрубка ступени 1). B: выход ТМН — KF16 вверх, тройник над ним (y = 10);
       C: насос повёрнут вокруг оси, выход KF16 смотрит на −z, тройник — в плоскости ступени 1 (y = 0). */
    /* 1.43: выход насоса — на 125,7 мм от плоскости фланца (чертёж), MANX — его ось. B: тройник над выходом, как раньше.
       C: тройник поднят в магистраль (y = HDRY) над осью выхода: линия ступени 1 идёт по −x за блоком TC 110 (зазор 3 мм), одним коленом поднимается
       в нижний порт тройника; выход насоса поднимается к магистрали и одним коленом входит в порт +z. До 1.43 тройник стоял за насосом на высоте оси. */
    const TY=mode==='B'?10:0,TZ=HDRZ,XF=-(HX.J3+.001+12.57);
    const teeBox=(cx,cy,cz,open)=>{for(const s of[-1,1]){const k=s<0?'-':'+',rx=open[k+'x'],ry=open[k+'y'],rz=open[k+'z'];
        if(rx){const p=plate(3.3,3.3,.2,cx+s*1.65-(s>0?.2:0),cy,cz,[{x:0,y:0,r:rx}],joint);p.rotation.y=Math.PI/2;}else box(.2,3.3,3.3,cx+s*1.55,cy,cz,joint);
        if(ry){const p=plate(2.896,3.3,.2,cx,cy+s*1.65-(s>0?.2:0),cz,[{x:0,y:0,r:ry}],joint);p.rotation.x=-Math.PI/2;}else box(2.896,.2,3.3,cx,cy+s*1.55,cz,joint);
        if(rz)plate(2.896,2.896,.2,cx,cy,cz+s*1.648-(s>0?.2:0),[{x:0,y:0,r:rz}],joint);else box(2.896,2.896,.2,cx,cy,cz+s*1.548,joint);}};
    const joint=def('bcManifold','Тройник откачки','QX-BC-MF: 316L, наружный 33 × 33 × 33 mm, стенка 2 mm; порты KF16 (выход HiPace 80) и KF25 (форвакуумная ветвь, магистраль к nXDS), остальные грани глухие. В C тройник стоит в магистрали над выходом HiPace 80.');
    if(mode==='B'){pipe([[MANX,6.5,pumpZ],[MANX,TY-1.65,pumpZ]],.8,.65,hose,metal,{bend:4});pipe([[-5.39,TY,TZ],[MANX+1.65,TY,TZ]],1.25,1.05,hose,metal,{bend:4});   /* выход HiPace 80 → нижний порт тройника; боковой порт клапана → порт +x тройника */
      pipe([[MANX,TY+1.65,TZ],[MANX,HDRY,TZ],[NXX,HDRY,TZ],[NXX,floorY+30.1,TZ]],1.25,1.05,hose,metal,{bend:4});   /* верхний порт тройника → колено → над насосами → колено → вход nXDS */
      teeBox(MANX,TY,TZ,{'-y':.65,'+x':1.05,'+y':1.05});}
    else{pipe([[-3.47,0,TZ],[MANX,0,TZ],[MANX,HDRY-1.65,TZ]],1.25,1.05,hose,metal,{bend:4});   /* патрубок ступени 1 → по −x → колено → нижний порт тройника */
      pipe([[MANX,6.5,pumpZ],[MANX,HDRY,pumpZ],[MANX,HDRY,TZ+1.65]],.8,.65,hose,metal,{bend:4});   /* выход HiPace 80 → вверх → колено → порт +z тройника */
      pipe([[MANX-1.65,HDRY,TZ],[NXX,HDRY,TZ],[NXX,floorY+30.1,TZ]],1.25,1.05,hose,metal,{bend:4});   /* порт −x тройника → над насосами → колено → вход nXDS */
      teeBox(MANX,HDRY,TZ,{'-y':1.05,'-x':1.05,'+z':.65});}
    /* 1.41: ОПОРА МАГИСТРАЛИ — посередине промежутка между блоком TC 110 HiPace 80 и поддоном nXDS: плита на полу,
       стойка Ø6,4 мм, хомут на трубе Ø25 (зазор 0,2 мм: больше огранки трубы и сдвига вершин в скане пересечений). Горизонтальный участок не висит на фланцах насосов. */
    { const sx=(-(HX.J3+.001)-15.5+NXX+14.1)/2,top=HDRY-1.48,bot=floorY+.2;
      ring(1.27,1.5,.8,sx-.4,HDRY,TZ,stand,dark,'x').userData.feature='bcLineClamp';
      cyl(.32,top-bot,sx,(top+bot)/2,TZ,stand,dark).userData.feature='bcLinePost';
      box(2.6,.2,2.6,sx,floorY+.1,TZ,stand,dark).userData.feature='bcLineBase'; }

    // Символические стрелки потока с древком; видны и внутри металла, как в A.
    // Это визуальные указатели направления, а не масштабные частицы вещества.
    const arrowCount=mode==='B'?3:26;
    for(let i=0;i<arrowCount;i++){
      const g=new T.Group(),mat=new T.MeshBasicMaterial({color:mode==='B'?0xffba55:0x65d7ff,depthTest:false,depthWrite:false,transparent:true,opacity:.95});
      const shaft=new T.Mesh(new T.CylinderGeometry(.055,.055,.65,10),mat),head=new T.Mesh(new T.ConeGeometry(.20,.45,16),mat);head.position.y=.50;g.add(shaft);g.add(head);
      g.visible=false;g.userData.visualOnly=true;g.userData.feature='sampleFlowArrow';g.userData.part=null;g.traverse(n=>{n.userData.visualOnly=true;n.renderOrder=1005;n.raycast=()=>{};});root.add(g);arrows.push(g);
    }
  }
  if(mode!=='A'){
    const coupler=def('bcCouplers','Разъёмные соединения форлинии','QX-BC-KF: проходные патрубки, центрирующие кольца и разъёмные хомуты. Функциональное представление, не производственный чертёж.');
    function coupling(x,y,z,ri,axis){for(const d of[-.22,.06])ring(ri+.005,ri+.35,.16,x+(axis==='x'?d:0),y+(axis==='y'?d:0),z+(axis==='z'?d:0),coupler,metal,axis);ring(ri+.35,ri+.49,.30,x+(axis==='x'?-.15:0),y+(axis==='y'?-.15:0),z+(axis==='z'?-.15:0),coupler,dark,axis);}
    const z=mode==='B'?-37.8:-32.0;   /* ось ветви ТМН (pumpZ) */
    /* 1.41: муфты новой трассы — у выхода ТМН, на портах тройника, у клапана B / патрубка ступени 1 C и на входе nXDS */
    if(mode==='B'){coupling(MANX,6.5,z,.8,'y');coupling(MANX,8.35,z,.65,'y');coupling(MANX+1.65,10,HDRZ,1.05,'x');coupling(MANX,11.65,HDRZ,1.05,'y');}
    else{coupling(-3.3,0,HDRZ,1.05,'x');coupling(MANX,HDRY-1.65,HDRZ,1.05,'y');coupling(MANX,6.5,z,.8,'y');coupling(MANX,HDRY,HDRZ+1.65,.65,'z');coupling(MANX-1.65,HDRY,HDRZ,1.05,'x');}
    coupling(NXX,floorY+30.1,HDRZ,1.05,'y');

  }
  if(mode==='C')for(let i=0;i<18;i++){const n=add(new T.Mesh(new T.SphereGeometry(.018,8,6),new T.MeshStandardMaterial({color:0x8cddff,emissive:0x2180b0,emissiveIntensity:.8})), 'cEmitter');n.userData.visualOnly=true;n.userData.feature='sprayDroplet';n.visible=false;n.raycast=()=>{};spray.push(n);}
  function inventoryBuild(){let i=0;root.updateMatrixWorld(true);root.traverse(o=>{if(!o.isMesh||o.userData.visualOnly)return;const tag=inherited(o),d=catalog[tag],b=new T.Box3().setFromObject(o),sz=b.getSize(new T.Vector3());const id=o.userData.componentId||'QX-'+mode+'-'+String(++i).padStart(4,'0');o.userData.componentId=id;if(d)o.userData.componentText=(o.userData.explodeLabel?o.userData.explodeLabel+' — ':'')+d.spec;inventory.push({id,mode:o.userData.inletModule||(['b','c'].includes(tag[0])?mode:'A/shared'),title:d?.title||info[tag]?.title||tag,spec:d?.spec||o.userData.componentText||'Собственная деталь QX',kind:d?.kind||'Собственная геометрия; не серийный артикул',sizeMm:[sz.x,sz.y,sz.z].map(v=>+(v/M).toFixed(4)),url:d?.url||legacy[tag]?.[2]||'',visible:o.visible});});}
  function transparent(on){for(const n of nodes){if(!n.isMesh)continue;if(on){if(n.userData.nxLamp||(n.userData.vacuumEnvelope&&!n.userData.moduleEnvelope)||saved.has(n)||['bcTurboRotor','bcTurboMotor','bcScrollInterior','cOptics','bCup','bHeater','bLoadPort','cLiquidPump'].includes(n.userData.part))continue;saved.set(n,n.material);const clone=m=>{const c=m.clone();c.opacity=Math.min(c.opacity,n.userData.wallRole==='closedPipe'?.28:.20);c.transparent=true;c.depthWrite=false;return c;};n.material=Array.isArray(n.material)?n.material.map(clone):clone(n.material);}else if(saved.has(n)){const temp=Array.isArray(n.material)?n.material:[n.material];n.material=saved.get(n);temp.forEach(m=>m.dispose());}}if(!on){saved.clear();window._qx3d?.applyEnvelope?.();}}
  const envelope=[];root.traverse(o=>{if(o.isMesh&&['sourceChamber','housing'].includes(inherited(o)))envelope.push(o);});nodes.push(...envelope);
  /* 1.35: ВАКУУМНЫЕ ОБОЛОЧКИ МОДУЛЯ — шлюз B, ступени дифференциальной откачки C (обечайки, торцы, патрубки,
     швы) и входная стенка ступени 1 — подчиняются ползунку «Непрозрачность камер» и флажку оболочек, как
     камеры источника, анализатора и детектора: внутри видны скиммер, линзы, сопло капилляра, зонд. */
  for(const n of nodes){if(!n.isMesh||!n.userData.inletModule)continue;const tag=n.userData.part;if(tag==='bChamber'||tag==='cChambers'||n.userData.feature==='stage1EntranceWall'){n.userData.vacuumEnvelope=true;n.userData.moduleEnvelope=true;n.userData.envelopeBaseVisible=n.visible;n.material=Array.isArray(n.material)?n.material.map(m=>m.clone()):n.material.clone();}}
  const api={nodes,inventory,state,rotors,motion,arrows,flowCurve,column,nitrogen,
    tickVisual(dt){dt=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;const target=state.t>=0&&!state.fault?1:0;
      motion.speed+=(target-motion.speed)*(1-Math.exp(-dt/(target>motion.speed?1.6:2.4)));
      if(scrollLights.run){
        // Рис. 9 и описание запуска в руководстве Edwards A73501880. Питание и команда пуска различаются.
        // Пороги 1 % и частота мигания относятся к учебной анимации.
        const ramp=target?motion.speed<.99:motion.speed>.01;
        scrollLights.phase=ramp?((scrollLights.phase||0)+dt)%1:0;
        const lit=ramp?(scrollLights.reduced||scrollLights.phase<.5):!!target;
        scrollLights.run.emissive.set(lit?0x31c949:0);
      }
      motion.angle=(motion.angle+dt*motion.speed)%(Math.PI*200);for(const r of rotors)r.rotation[r.userData.rotationAxis||'x']=(motion.angle*(r.userData.spinRate||2.4))%(Math.PI*2);if(orbitG&&motion.speed>1e-4)placeOrbit(motion.angle*9);},
    start(r){this.stop();this.motionOrigin=null;state.t=0;state.fault=null;state.phase=mode==='B'?'UNFASTEN':'READY';this.assessment=r;this.controller=mode==='B'?new QXBController({...QXInlets.readB(),requiredTravelMm:(workZ-homeZ)/M,apertureMm:sourceApertureR*2/M}):null;if(this.controller&&!this.controller.assessment.withinScenario){this.stop();return false;}transparent(true);
      if(loader){this.controller.vent();loader.pose(0);window._qx3d?.setCamera({rotY:.95,rotX:.22,dist:13,target:[2.8,0,homeZ],snap:true});}
      if(mode==='C')window._qx3d?.setCamera({rotY:1.0,rotX:.30,dist:27,target:[0,0,-63.5],snap:true});
      QXInlets.cycle=this;this.updateCaption();return true;},
    stop(){this.syrD=0;this.flowStart=null;this.cView=0;loader?.reset();transparent(false);state.t=-1;state.gateOpen=false;state.hvOn=false;state.probeInserted=false;for(const a of arrows)a.visible=false;if(gate){gate.position.y=gate.userData.homeY;gate.position.z=gate.userData.homeZ;}if(gateClevis){gateClevis.position.y=gateClevis.userData.homeY;gateClevis.position.z=gateClevis.userData.homeZ;}if(gatePiston)gatePiston.position.y=gatePiston.userData.homeY;if(auxPiston)auxPiston.position.y=auxPiston.userData.homeY;if(gateSpring)gateSpring.scale.y=1;if(auxSpring)auxSpring.scale.y=1;for(const n of syringeMoving){n.position.z=n.userData.homeZ;n.scale.z=1;}for(const n of spray)n.visible=false;if(gateStem){gateStem.position.y=gateStem.userData.homeY;gateStem.position.z=gateStem.userData.homeZ;}if(auxPlate){auxPlate.position.y=auxPlate.userData.homeY;auxPlate.position.z=auxPlate.userData.seatZ;}if(auxClevis){auxClevis.position.y=auxClevis.userData.homeY;auxClevis.position.z=auxClevis.userData.seatZ;}if(auxStem)auxStem.position.y=auxStem.userData.homeY;if(roughPlate)roughPlate.position.y=roughPlate.userData.homeY;if(roughStem)roughStem.position.y=roughStem.userData.homeY;if(roughSpring)roughSpring.scale.y=1;for(const p of probe){if(p.userData.homeZ!==undefined)p.position.z=p.userData.homeZ;}state.phase='IDLE';},
    trip(reason){state.fault=reason;state.hvOn=false;state.phase='FAULT';if(this.controller){this.controller.trip(reason);state.gateOpen=this.controller.state.gateOpen;}else state.gateOpen=false;if(auxPlate)auxPlate.position.y=auxPlate.userData.homeY;if(auxStem)auxStem.position.y=auxStem.userData.homeY;if(roughPlate)roughPlate.position.y=roughPlate.userData.homeY;if(roughStem)roughStem.position.y=roughStem.userData.homeY;if(roughSpring)roughSpring.scale.y=1;for(const a of arrows)a.visible=false;for(const n of spray)n.visible=false;this.updateCaption();},
    updateCaption(){
      const el=document.getElementById('bcCycleState');
      if(!el)return;
      const captions={
        IDLE:'Готов к учебному циклу',
        UNFASTEN:'1. Шлюз изолирован и заполнен газом до атмосферного давления. Отпустить два винта крышки.',
        OPEN_PORT:'2. Снять крышку. В боковом отверстии виден канал Ø12 мм.',
        LOAD_CUP:'3. Пинцет вводит кювету с образцом через боковой канал.',
        SEAT_CUP:'4. Надеть гнездо кюветы на торец штока и разжать пинцет.',
        DOSE_END:'Доза введена. Привод остановлен, напряжение снято.',
        REMOVE_TOOL:'5. Извлечь пинцет. Кювета остаётся на штоке.',
        SEAL_PORT:'6. Установить крышку на уплотнение и затянуть винты.',
        ROUGH:'7. Крышка закрыта. Предварительная откачка шлюза.',
        HIGH_VACUUM:'Высоковакуумная откачка',
        READY:mode==='C'?'1. Проба находится в стеклянном шприце. Поршень подаёт раствор к эмиттеру.':'Давление допускает открытие затвора.',
        INSERT:'8. Открыть затвор и переместить шток с кюветой к ионному источнику.',
        ANALYZE:mode==='B'?'9. Из нагретой кюветы пары поступают в область электронной ионизации.':(state.t<7?'2. Раствор из шприца проходит по переходнику к распылителю.':state.t<11?(QXInlets.head==='APCI'?'3. Капли испаряются. Коронный разряд ионизует молекулы газа.':'3. Из заряженных капель при испарении растворителя образуются газофазные ионы.'):'4. Ионы проходят входной капилляр, скиммеры и оптику к анализатору.'),
        RETRACT:'Извлечение зонда',
        ISOLATE:mode==='C'?'5. Остановить подачу раствора и снять напряжение.':'Закрыть затвор после возвращения штока.',
        FAULT:'Блокировка'
      };
      const text=QXInlets.t(captions[state.phase]||state.phase);
      if(el.textContent!==text)el.textContent=text;
    },
    tick(dt){if(state.t<0)return;if(state.fault){state.hvOn=false;this.updateCaption();return;}state.t+=Math.min(.1,Math.max(0,dt));const t=state.t;if(mode==='B'){
        const c=this.controller;
        if(t<loader.duration){state.phase=loader.pose(t);this.updateCaption();return;}
        if(c.state.doorOpen){loader.pose(loader.duration);if(!c.seal()){this.trip('cover');return;}}
        if(this.motionOrigin===null){c.step(Math.min(60,Math.max(0,dt)*3));state.phase=c.state.phase;if(c.state.phase==='READY'&&t>=3.5){if(!c.openGate()){this.trip('gate');return;}this.motionOrigin=t;window._qx3d?.setCamera({rotY:1.14,rotX:.21,dist:32,target:[0,0,(homeZ+workZ)/2]});}}
        const m=this.motionOrigin===null?-1:t-this.motionOrigin;
        let opening=0;
        if(m>=0&&m<.5){state.phase='INSERT';opening=ease(m/.5);}
        else if(m>=.5&&m<2){state.phase='INSERT';opening=1;const u=ease((m-.5)/1.5);for(const p of probe)p.position.z=p.userData.homeZ+(workZ-homeZ)*u;}
        else if(m>=2&&m<14){opening=1;if(!c.state.probeInserted&&!c.insert()){this.trip('probe');return;}for(const p of probe)p.position.z=p.userData.homeZ+workZ-homeZ;state.phase='ANALYZE';}
        else if(m>=14&&m<16){opening=1;state.phase='RETRACT';const u=ease((m-14)/2);for(const p of probe)p.position.z=p.userData.homeZ+(workZ-homeZ)*(1-u);}
        else if(m>=16){if(c.state.probeInserted)c.retract();opening=1-ease((m-16)/.5);state.phase='ISOLATE';if(m>=16.5)c.closeGate();}
        state.gateOpen=c.state.gateOpen;state.probeInserted=c.state.probeInserted;
        // Retract from the seal before lifting. Close only after full probe withdrawal.
        const lift=ease((opening-.2)/.8),withdraw=ease(opening/.2)*.1;
        if(gatePiston)gatePiston.position.y=gatePiston.userData.homeY+4.5*lift;if(gateSpring)gateSpring.scale.y=1-4.5*lift/gateSpring.userData.restLen;if(gate){gate.position.y=gate.userData.homeY+4.5*lift;gate.position.z=gate.userData.homeZ-withdraw;}if(gateClevis){gateClevis.position.y=gateClevis.userData.homeY+4.5*lift;gateClevis.position.z=gateClevis.userData.homeZ-withdraw;}if(gateStem)gateStem.position.y=gateStem.userData.homeY+4.5*lift;
        if(auxPiston)auxPiston.position.y=auxPiston.userData.homeY+(c.state.turboValveOpen?4.5:0);if(auxSpring)auxSpring.scale.y=1-(c.state.turboValveOpen?4.5:0)/auxSpring.userData.restLen;if(auxPlate){auxPlate.position.y=auxPlate.userData.homeY+(c.state.turboValveOpen?4.5:0);auxPlate.position.z=auxPlate.userData.seatZ-(c.state.turboValveOpen?.1:0);}if(auxClevis){auxClevis.position.y=auxClevis.userData.homeY+(c.state.turboValveOpen?4.5:0);auxClevis.position.z=auxClevis.userData.seatZ-(c.state.turboValveOpen?.1:0);}if(auxStem)auxStem.position.y=auxStem.userData.homeY+(c.state.turboValveOpen?4.5:0);
        if(roughPlate)roughPlate.position.y=roughPlate.userData.homeY+(c.state.roughValveOpen?.8:0);if(roughStem)roughStem.position.y=roughStem.userData.homeY+(c.state.roughValveOpen?.8:0);
        if(roughSpring)roughSpring.scale.y=1-(c.state.roughValveOpen?.8:0)/roughSpring.userData.restLen;
        if(m>=17){this.stop();this.updateCaption();return;}

      }else{state.phase=t<2?'READY':t<18?'ANALYZE':'ISOLATE';state.hvOn=t>=2&&t<18;state.gateOpen=state.hvOn;}
      if(mode==='C'&&state.phase==='ANALYZE'&&(this.syrD||0)>=.6){state.phase='DOSE_END';state.hvOn=false;state.gateOpen=false;}
      const liquidRate=this.assessment?.options?.liquidULmin??1;
      const flow=state.phase==='ANALYZE'&&!state.fault&&(mode!=='C'||liquidRate>0&&(this.syrD||0)<.6);if(flow&&this.flowStart==null)this.flowStart=t;if(!flow)this.flowStart=null;if(mode==='C'){
        if(flow&&this.cView===0&&t>=7){
          window._qx3d?.setCamera({rotY:1.08,rotX:.23,dist:13,target:[0,0,-57.15]});this.cView=1;
        }
        if(flow&&this.cView===1&&t>=11){
          window._qx3d?.setCamera({rotY:1.12,rotX:.21,dist:48,target:[0,0,(-57+sourceZ)/2]});this.cView=2;
        }
        if(flow)this.syrD=Math.max(this.syrD||0,Math.min(.6,(t-this.flowStart)*liquidRate/(10*Math.PI*1.15**2)));const dS=this.syrD||0;for(const n of syringeMoving){if(n.userData.liquidLen)n.scale.z=(n.userData.liquidLen-dS)/n.userData.liquidLen;else n.position.z=n.userData.homeZ+dS;}spray.forEach((n,i)=>{n.visible=flow&&state.hvOn&&t-this.flowStart>=1;if(n.visible){const u=(t*1.4+i/18)%1,a=i*2.39996;n.position.set(Math.cos(a)*.07*Math.sin(Math.PI*u),Math.sin(a)*.07*Math.sin(Math.PI*u),-57.5+.5*u);}});}arrows.forEach((a,i)=>{a.traverse(n=>n.visible=flow);if(flow&&flowCurve){const elapsed=t-this.flowStart,progress=elapsed*.12-i/arrows.length;
          if(progress<0){a.visible=false;return;}
          const u=progress%1;a.position.copy(flowCurve.getPointAt(u));a.scale.setScalar(Math.max(.05,Math.min(1,u/.04,(1-u)/.04,(t-(this.flowStart??t))/.6)));a.userData.flowSpecies=mode==='B'?'neutral':a.position.z<-57.5?'liquid':a.position.z<-57?'spray':'ion';
          if(mode==='B')a.scale.multiplyScalar(Math.min(.22,flowCurve.getLength()/(1.4*arrows.length)));
          const colors={neutral:0xffba55,liquid:0x368bff,spray:0xe7f1ff,ion:0x65d7ff};
          a.traverse(n=>{if(n.material)n.material.color.setHex(colors[a.userData.flowSpecies]);});a.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),flowCurve.getTangentAt(u));}});this.updateCaption();if(mode==='C'&&t>=20){this.stop();this.updateCaption();}
    },
    setHead(head){corona&&(corona.visible=head==='APCI');headMeshes.forEach(m=>m.visible=head==='APCI');esiMeshes.forEach(m=>m.visible=head!=='APCI');}
  };
  for(const p of probe)p.userData.homeZ=p.position.z;api.setHead(QXInlets.head);inventoryBuild();QXInlets.scene=api;QXInlets.sync();return api;
}
/* B loading fixture. Positions are in scene units (10 mm). The side entry is
   radial in x. Only after clearing the chamber wall does the cup move axially
   in z onto the rod. The pressure controller resumes after the lid is seated. */
function QXBuildBLoader({T,add,ring,cyl,holedPlate,homeZ,loadId,cup,metal,dark,probe,ease}){
  const platinum=new T.MeshStandardMaterial({color:0xd0cfc8,metalness:.86,roughness:.28,side:T.DoubleSide});
  const sampleMat=new T.MeshStandardMaterial({color:0xd8a661,roughness:.9});
  const capParts=[],screws=[],cartridge=[],tool=[];
  function feature(n,name,members){
    n.userData.feature=name;
    n.userData.loadHome=n.position.clone();
    members?.push(n);
    return n;
  }
  const screwHoles=[-1.05,1.05].map(y=>({x:0,y,r:.16}));
  function face(radius,holes,depth,x,mat,name,members){
    const n=add(holedPlate(radius,holes,depth,mat,40),loadId,[x,0,homeZ]);
    n.rotation.y=Math.PI/2;
    return feature(n,name,members);
  }
  face(1.36,[{x:0,y:0,r:.60},...screwHoles],.30,3,metal,'loadingFlange');
  const cap=face(1.36,screwHoles,.22,3.332,metal,'loadingCover',capParts);
  cap.userData.inletTrigger=true;
  feature(ring(.603,.83,.032,3.30,0,homeZ,loadId,dark,'x'),'loadingFaceSeal',capParts);
  for(const y of [-1.05,1.05]){
    const shank=cyl(.149,.50,3.302,y,homeZ,loadId,metal,'x');
    feature(shank,'coverCaptiveScrew',screws);
    const head=new T.Mesh(new T.CylinderGeometry(.226,.226,.16,6),metal);
    head.rotation.z=Math.PI/2;
    feature(add(head,loadId,[3.632,y,homeZ]),'coverScrewHead',screws);
  }

  // Parking saddle for the removed disk. Two welded arms are attached to the
  // fixed flange, behind its sealing face, leaving the loading bore accessible.
  const parkY=-2.95, seatRadius=1.368, halfSeat=.80;
  const seat=new T.Shape(),angle=Math.acos(halfSeat/seatRadius);
  seat.moveTo(-halfSeat,-1.62);
  seat.lineTo(halfSeat,-1.62);
  seat.absarc(0,.008,seatRadius,-angle,-Math.PI+angle,true);
  seat.closePath();
  const cradle=add(new T.Mesh(new T.ExtrudeGeometry(seat,{depth:.32,bevelEnabled:false,curveSegments:30}),dark),loadId,[4.39,parkY,homeZ]);
  cradle.rotation.y=Math.PI/2;
  feature(cradle,'coverParkingSaddle');
  for(const offset of [-.53,.53]){
    const arm=new T.Shape();
    arm.moveTo(3.13,-1.21);
    arm.lineTo(3.27,-1.21);
    arm.lineTo(3.27,parkY-1.62);
    arm.lineTo(4.71,parkY-1.62);
    arm.lineTo(4.71,parkY-1.76);
    arm.lineTo(3.13,parkY-1.76);
    arm.closePath();
    feature(add(new T.Mesh(new T.ExtrudeGeometry(arm,{depth:.12,bevelEnabled:false}),metal),loadId,[0,0,homeZ+offset-.06]),'coverParkingBracket');
  }

  // Split socket behind the floor. The sample is a coherent micro-pellet
  // retained by a perforated insert; the open front admits evolved vapour.
  feature(ring(.17,.20,.57,0,0,homeZ-.30,cup,platinum),'sampleCupWall',cartridge);
  feature(cyl(.20,.03,0,0,homeZ-.315,cup,platinum,'z'),'sampleCupFloor',cartridge);
  const a0=.085,a1=Math.PI*2-a0,profile=new T.Shape();
  profile.absarc(0,0,.15,a0,a1,false);
  profile.absarc(0,0,.10,a1,a0,true);
  profile.closePath();
  const socketGeometry=new T.ExtrudeGeometry(profile,{depth:.18,bevelEnabled:false,curveSegments:40});
  const verts=socketGeometry.attributes.position;
  // Match the male taper over its full seat. The slit allows the collet to flex.
  for(let i=0;i<verts.count;i++){
    const x=verts.getX(i),y=verts.getY(i);
    if(Math.abs(Math.hypot(x,y)-.10)>.00001)continue;
    const k=1-.12*Math.min(1,verts.getZ(i)/.178);
    verts.setXYZ(i,x*k,y*k,verts.getZ(i));
  }
  socketGeometry.computeVertexNormals();
  const socket=add(new T.Mesh(socketGeometry,platinum),cup,[0,0,homeZ-.51]);
  feature(socket,'cupSpringSocket',cartridge);
  const pellet=add(new T.Mesh(new T.SphereGeometry(.137,8,6),sampleMat),cup,[0,-.031,homeZ-.159]);
  feature(pellet,'retainedSpecimen',cartridge);
  const grid=[{x:0,y:0,r:.034}];
  for(let i=0;i<6;i++){const a=i*Math.PI/3;grid.push({x:.095*Math.cos(a),y:.095*Math.sin(a),r:.030});}
  feature(add(holedPlate(.1698,grid,.022,platinum,16),cup,[0,0,homeZ+.19]),'sampleRetainer',cartridge);
  probe.push(...cartridge);

  // Removable parallel-jaw loading forceps. Thin tips surround the 4 mm cup;
  // only these two slender blades enter the port. The joined handle stays outside.
  for(const side of [-1,1]){
    const jaw=add(new T.Mesh(new T.BoxGeometry(4.88,.038,.10),metal),loadId,[2.36,side*.219,homeZ-.07]);
    jaw.userData.jawSide=side;
    feature(jaw,'loadingForcepsBlade',tool);
  }
  const joint=add(new T.Mesh(new T.BoxGeometry(.34,.68,.16),dark),loadId,[4.97,0,homeZ-.07]);
  feature(joint,'loadingForcepsHandle',tool);
  for(const n of tool){n.userData.serviceTool=true;n.visible=false;}
  function place(nodes,dx,dy,dz,visible=true){
    for(const n of nodes){
      const h=n.userData.loadHome;
      n.position.set(h.x+dx,h.y+dy,h.z+dz);
      n.visible=visible;
    }
  }
  const fade=(t,a,b)=>ease((t-a)/(b-a));
  const duration=9.5;
  const api={
    duration,
    pose(t){
      const screw=fade(t,0,1)-fade(t,8.5,duration);
      const lift=fade(t,1,1.7)-fade(t,7.85,8.5);
      const park=fade(t,1.7,2.4)-fade(t,7.2,7.85);
      // The disk is clear of the flange before it moves aside.
      place(capParts,1.1*lift,parkY*park,0);
      place(screws,1.1*lift+.37*screw,parkY*park,0);
      for(const n of screws)if(n.userData.feature==='coverScrewHead')n.rotation.x=screw*6*Math.PI;
      const radial=5.55*(1-fade(t,2.65,4.75));
      const axial=.215*(1-fade(t,4.75,5.35));
      place(cartridge,radial,0,axial,t>=2.4);
      const withdraw=5.65*fade(t,5.8,7.1);
      place(tool,radial+withdraw,0,axial,t>=2.4&&t<7.2);
      for(const jaw of tool)if(jaw.userData.jawSide)jaw.position.y+=jaw.userData.jawSide*.070*fade(t,5.35,5.8);
      if(t<1)return 'UNFASTEN';
      if(t<2.65)return 'OPEN_PORT';
      if(t<4.75)return 'LOAD_CUP';
      if(t<5.8)return 'SEAT_CUP';
      if(t<7.2)return 'REMOVE_TOOL';
      return 'SEAL_PORT';
    },
    reset(){
      place(capParts,0,0,0);place(screws,0,0,0);
      for(const n of screws)if(n.userData.feature==='coverScrewHead')n.rotation.x=0;
      place(cartridge,0,0,0,false);place(tool,0,0,0,false);
    }
  };
  api.reset();
  return api;
}

window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/inlet-modules.js");
