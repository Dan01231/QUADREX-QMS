/* QUADREX-QMS. Неподвижная печь зонда B. Просвет по оси оставлен свободным
   для полного хода кюветы. Две жилы приходят на разные концы нагревателя. */
QXConnections.probeOven=function(parent,{heater,feed,capOutZ,ovZ0,ovZ1,FX,register}){
  const b=QXConnections.kit(parent,heater,'oven',register),p=QXConnections.kit(parent,feed,'oven',register);
  const zc=(ovZ0+ovZ1)/2,rc=.364,phi=Math.asin(.07/rc),t0=zc-.064,t1=zc+.064;
  b.pin('probeOven',[0,0,ovZ0],[0,0,ovZ1-.01],.331,b.ceramic,.24,64);
  b.pin('probeOvenWasher',[0,0,ovZ1-.01],[0,0,ovZ1+.026],.40,b.ceramic,.25,64);
  // Нагреватель, навитый на керамику. Первый и последний полувитки выходят к выводам.
  const pts=[],N=144;
  for(let i=0;i<=N;i++){
    const a=phi+(8*Math.PI-2*phi)*i/N;
    pts.push([rc*Math.cos(a),rc*Math.sin(a),t0+(t1-t0)*i/N]);
  }
  const g=QXConnections.sweep(pts.map(q=>new THREE.Vector3(...q)),.0125,0,0,8);
  const helix=b.mesh('probeHeaterWinding',g,b.copper);helix.userData.closedSweep=true;
  helix.userData.link={from:'Первый контакт печи',to:'Второй контакт печи',route:pts,radius:.0125,conductor:.0125};
  g._path=pts.map(q=>new THREE.Vector3(...q));g._tubeR=.0125;
  // Опоры витков и две заделки. Кожух с окном оставляет место для клемм.
  for(const z of [ovZ0+.005,ovZ1-.018])b.pin('probeCoilRim',[0,0,z-.005],[0,0,z+.005],.42,b.ceramic,.332,64);
  for(const [i,q] of [pts[0],pts[N]].entries()){
    const [x,y,z]=q;
    b.pin('probeTab',[x,y,z],[.449,y,z],.026,b.tin);
    p.wire('probeFeedLead','Ввод B · '+(i+1),'Контакт печи · '+(i+1),
      [[FX,y,capOutZ+.2],[FX,y,z],[.449,y,z]],.033,i?0x738997:0xc6864e,.133,{core:.02,strip:.065});
  }
  // Гнёзда ответной части вокруг двух штырей. На тыльной плоскости штекера — обжим.
  p.pin('probePlugShell',[FX,0,capOutZ-1.087],[FX,0,capOutZ-.50],.194,p.steel,.145,32);
  for(const y of [-.07,.07]){
    p.pin('probeSocket',[FX,y,capOutZ-.80],[FX,y,capOutZ-.514],.046,p.gold,.034);
    p.pin('probePlugTail',[FX,y,capOutZ-1.04],[FX,y,capOutZ-.8],.046,p.tin);
  }
};
/* QUADREX-QMS. Схематическая разводка внутреннего привода nXDS6i,
   показаны соединения с розетками и проход трех жил к неподвижному статору. */
// Общие оси лицевой панели и контроллера nXDS6i (B и C).
// 1 ед. = 10 мм. u направлена вправо для наблюдателя, v — вверх, локальный z = −u.
// Раскладка по Edwards A73501880, рис. 9. Высота клавиш, ход и плата — учебная реконструкция.
QXConnections.scrollPanel=(()=>{
  const row=['power','run','standby','up','down','auto','service','alarm'];
  const lights=row.map((id,i)=>({id,u:-5.03+1.83*i,v:.06}));
  const keys=[...lights.slice(1,5).map(({id,u})=>({id,u,v:.94})),{id:'stop',u:lights[1].u,v:-.97}];
  return {lights,keys};
})();

QXConnections.scrollDrive=function(parent,part,register){
  const {box,panel,pin,wire,rigid,gold,board,ceramic,carbon,steel,tin,copper}=QXConnections.kit(parent,part,'scroll',register);
  // Начало системы координат в центре корпуса контроллера, ось X к разъёмам.
  const face=-1.04;
  box('nxDrivePCB',[face-.08,0,0],[.16,3.48,16.96],board);
  for(const y of [-1.47,1.47])for(const z of [-8.14,8.14]){
    pin('nxBoardPillar',[-2.25,y,z],[face-.16,y,z],.124,gold);
    pin('nxBoardBolt',[face,y,z],[face+.076,y,z],.159,tin);
  }
  const pad=(y,z)=>pin('nxPad',[face,y,z],[face+.054,y,z],.084,gold);
  const P=[[7,-.18],[6,-.18],[6.50,.42]];
  for(const [i,[z,y]] of P.entries()){
    box('nxPowerTail',[1.558,y,z],[.704,.113,.33],tin);
    box('nxPowerCrimp',[1.05,y,z],[.312,.199,.35],i===2?0x739e48:0x323942);
    const y1=i===2?1.12:-1.116;
    pad(y1,z);
    wire('nxMainsLead','Розетка питания · '+(i+1),'Ввод платы управления',
      [[.894,y,z],[.234,y,z],[-.286,y1,z],[face+.054,y1,z]],.071,[0x865540,0x3564a6,0x85a840][i],.29);
  }
  // Металлические гнёзда и прямые хвостовики интерфейсного разъёма.
  const db=Array.from({length:15},(_,i)=>[-5.5-(i<8?i-3.5:i-11)*.277,-1.1+(i<8?.14:-.14),.051]);
  panel('nxSignalInsert',0,1.26,1.91,[-6.69,-1.415,2.38,.63],db,carbon);
  for(const [i,[z,y]] of db.entries()){
    pin('nxSignalSocket',[1.975,y,z],[2.282,y,z],.039,gold,.024);
    pin('nxSocketTail',[1.91,y,z],[1.975,y,z],.039,tin);
    pad(y,z);
    rigid('nxControlPin','Интерфейс · '+(i+1),'Плата привода',[[1.91,y,z],[face+.054,y,z]],.031,tin);
  }
  panel('nxUSBInsert',0,1.368,1.91,[-1.95,-1.271,1.1,.162],
    Array.from({length:4},(_,i)=>[-1.4+(i-1.5)*.22,-1.19,.041]),ceramic);
  for(let i=0;i<4;i++){
    const z=-1.4+(i-1.5)*.22;
    pad(-1.19,z);
    pin('nxUSBContact',[1.368,-1.19,z],[1.91,-1.19,z],.037,gold);
    box('nxUSBBend',[1.926,-1.1665,z],[.032,.127,.095],gold);
    box('nxUSBPad',[2.067,-1.119,z],[.25,.032,.095],gold);
    rigid('nxUSBTail','Сервисный разъём · '+(i+1),'Контроллер',[[1.368,-1.19,z],[face+.054,-1.19,z]],.033,gold);
  }
  // Наружная втулка в стыке корпуса двигателя и контроллера. Ввод направлен между ребрами.
  const a=Math.SQRT1_2,at=r=>[-11.1+a*r,10.605-a*r,0];
  pin('nxMotorSleeve',at(10.19),at(11.13),.344,steel,.284,36);
  pin('nxCeramicSleeve',[-2.657,1,0],[-2.11,1,0],.366,ceramic,.292,36);
  for(let i=-1;i<=1;i++){
    const z=i*.203,source=at(7.80),neck=at(11.40);
    pin('nxMotorTab',[face-.16,1,z],[-1.361,1,z],.087,tin);
    wire('nxMotorLead','Статор насоса · '+(i+2),'Контакт контроллера',
      [[source[0],source[1],z],[neck[0],neck[1],z],[neck[0],1,z],[-1.361,1,z]],
      .055,[0xd9863b,0xb74a3a,0x4288ba][i+1],.227,{core:.031});
  }
  for(const z of [4.92,3.46,2.0]){
    pin('nxDriveCap',[face,-.336,z],[face+1.874,-.336,z],.601,0x284568,0,24);
    pin('nxCapLid',[face+1.874,-.336,z],[face+1.906,-.336,z],.544,tin,0,24);
  }
  box('nxSpreader',[face+.93,.903,3.55],[1.86,.192,4.73],steel);
  for(let i=0;i<10;i++)box('nxSpreaderFin',[face+.93,1.367,1.423+i*.468],[1.86,.736,.079],tin);
  box('nxMPU',[face+.094,.47,-4.67],[.188,1.109,1.414],carbon);
  for(let k=0;k<7;k++)for(const y of [-.193,1.133])box('nxMpuLead',[face+.03,y,-5.24+k*.189],[.06,.217,.078],tin);
  for(const z of [-6.88,-3.30,-1.32]){
    pin('nxChoke',[face,.59,z],[face+.684,.59,z],.487,copper,.262,24);
    pin('nxChokeCore',[face,.59,z],[face+.734,.59,z],.25,carbon);
  }
  // Плата светодиодов за передней стенкой. Контактная гребёнка приходит прямо
  // на основную плату, минуя конденсаторы и рёбра радиатора. Пайка без проводов.
  const {keys,lights}=QXConnections.scrollPanel;
  box('nxIndicatorBoard',[1.33,.06,-1.375],[.12,.45,13.42],board);
  for(const z of [-7.76,-7.51,-7.26,-7.01])
    pin('nxIndicatorBus',[face,.06,z],[1.27,.06,z],.044,tin);
  for(const {id,u,v} of lights){
    for(const side of [-1,1])
      box('nxLedPad',[1.408,v,-u+side*.077],[.036,.154,.090],tin);
    box('nxLedEmitter',[1.488,v,-u],[.124,.244,.258],ceramic).userData.nxLamp=id;
  }
  // Для клавиш «Пуск», «Стоп» и выбора режима провода огибают радиатор платы.
  for(const {id,u,v:y} of keys){
    const z=-u;
    pin('nxKeySwitch',[1.264,y,z],[1.55,y,z],.227,0x356969).userData.nxKey=id;
    pin('nxKeyLine',[1.114,y,z],[1.264,y,z],.072,tin);
    const y1=id==='run'?.574:id==='stop'?-1.36:id==='standby'?.67:y;
    const pts=[[1.114,y,z],[1.029,y,z]];
    if(y!==y1)pts.push([.94,y1,z]);
    pts.push([face+.054,y1,z]);pad(y1,z);
    wire('nxKeyLead','Клавиатура','Плата управления',pts,.033,0x8aa984,.136);
  }
};

/* Шаговый привод дозатора C. Статор, магнит и две опоры вала в пределах
   исходной рамки 20 мм. Два вывода каждой обмотки выведены в верхнюю колодку. */
QXConnections.stepper=function(g,rotor,part,register){
  const {box,mesh,pin,wire,panel,rigid,board,ceramic,tin,gold,carbon,copper,steel}=
    QXConnections.kit(g,part,'stepper',register);
  const dyn=QXConnections.kit(rotor,part,'stepper',register);
  const body=(feature,w,c,z0,z1,bore,color,windowCut=false)=>{
    const s=new THREE.Shape();
    s.moveTo(-w+c,-w);s.lineTo(w-c,-w);s.lineTo(w,-w+c);s.lineTo(w,w-c);s.lineTo(w-c,w);
    if(windowCut){s.lineTo(.332,w);s.lineTo(.332,.554);s.lineTo(-.332,.554);s.lineTo(-.332,w);}
    s.lineTo(-w+c,w);s.lineTo(-w,w-c);s.lineTo(-w,-w+c);s.closePath();
    s.holes.push(new THREE.Path().absarc(0,0,bore,0,Math.PI*2,true));
    const b=new THREE.ExtrudeGeometry(s,{depth:z1-z0,bevelEnabled:false,curveSegments:24});
    return mesh(feature,b,color,[0,0,z0]);
  };
  body('stepFrontCover',1,.16,.805,1.16,.234,tin);
  body('stepStator',.97,.14,-.805,.805,.824,carbon);
  body('stepRearCover',1,.16,-1.205,-1.041,.234,tin);
  body('stepHeaderSkirt',1,.16,-1.041,-.805,.234,tin,true);
  pin('stepFluxRing',[0,0,-.597],[0,0,.597],.821,steel,.721,64);
  for(const z of [-1.141,.84])pin('stepBearing',[0,0,z],[0,0,z+.276],.231,gold,.106,28);
  dyn.pin('stepShaft',[0,0,-1.134],[0,0,1.11],.10,tin);
  dyn.pin('stepMagnet',[0,0,-.635],[0,0,.635],.354,steel,.104,48);
  for(const z of [-.693,.635])dyn.pin('stepRotorPack',[0,0,z],[0,0,z+.058],.381,carbon,.106,40);
  // Кольцо распределения на заднем торце принимает оба конца каждой катушки.
  pin('stepDistribution',[0,0,-.805],[0,0,-.735],.819,board,.294,64);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,s=Math.sin(a),c=Math.cos(a);
    const turn=box('stepTooth',[.557*c,.557*s,0],[.318,.151,.94],steel);turn.rotation.z=a;
    const sh=new THREE.Shape();
    sh.moveTo(-.172,-.59);sh.lineTo(.172,-.59);sh.lineTo(.172,.59);sh.lineTo(-.172,.59);sh.closePath();
    const h=new THREE.Path();
    h.moveTo(-.079,-.48);h.lineTo(-.079,.48);h.lineTo(.079,.48);h.lineTo(.079,-.48);h.closePath();
    sh.holes.push(h);
    const coil=new THREE.ExtrudeGeometry(sh,{depth:.223,bevelEnabled:false});
    coil.rotateX(Math.PI/2);coil.rotateZ(Math.PI/2);
    const w=mesh('stepWinding',coil,copper,[.464*c,.464*s,0]);w.rotation.z=a;
    for(const j of [-1,1]){
      const x=.561*c-.104*s*j,y=.561*s+.104*c*j;
      pin('stepLand',[x,y,-.735],[x,y,-.694],.043,gold);
      rigid('stepCoilLead','Обмотка '+(i+1),'Плата двигателя',[[x,y,-.694],[x,y,-.59]],.024,tin);
    }
  }
  const pins=Array.from({length:4},(_,i)=>[(i-1.5)*.143,-.926,.047]);
  panel('stepSocket',1,.822,1.237,[-.31,-1.032,.62,.213],pins,ceramic);
  for(const [i,[x,z]] of pins.entries()){
    pin('stepPlugPin',[x,.817,z],[x,1.235,z],.044,gold);
    wire('stepHarness','Колодка · '+(i+1),'Плата двигателя',[[x,.817,z],[x,.624,z],[x,.624,-.805]],
      .036,[0xc44e36,0x2b486e,0xecbd59,0x3a735d][i],.068,{strip:.02});
  }
};

/* Тракт C. Все размеры профиля в миллиметрах, ось z от эмиттера к анализатору.
   Профиль замкнут обходом по (радиус, z). Рёбра точёной детали не сглаживаются
   с торцами. Разрез строится по тем же координатам и замыкается плоскими гранями. */
QXConnections.transferC=function({T,M,add,def,info,catalog,inventory,metal,dark,clear,ceramic}){
  const cfg=QXBCPhysics.defaultsC;
  const inlet=-570,exit=inlet+cfg.lengthMm;             // торцы кварца
  const tubeR=.375/2,seatR=1/2,sheathR=3.175/2,sealL=2;
  const wallL=2, throat=.6/2, outlet=exit+wallL/2;
  const bulkhead=-380.75, stop=.2,baseR=12.4/2,neckR=12/2,coneH=7.5,lip=.3;
  const bore1=cfg.skimmer1Mm/2,bore2=cfg.skimmer2Mm/2;
  const collar=exit-2*sealL;
  const sectionMeshes=[], parts=[], sleeveDesc='QX-C-CAP';
  let diameter=QXInlets.diameterForModel();
  const makeSpec=()=>sleeveDesc+': плавленый кварц, ID '+diameter.toFixed(2)+' / OD 0.375 × '+cfg.lengthMm+' mm. Гильза 316L с керамической втулкой Al₂O₃. С обеих сторон кварц опирается на графитовые уплотнения.';
  const describe=()=>{
    const en=window.I18N?.lang==='en';
    return en
      ? 'The '+diameter.toFixed(2)+' mm bore passes gas and ions into the first pumping stage. The 0.375 mm OD and 100 mm length stay fixed. Gas load is an upper bound.'
      : 'Канал Ø'+diameter.toFixed(2).replace('.',',')+' мм вводит ионы и газ в первую ступень откачки. Наружный диаметр 0,375 мм и длина 100 мм постоянны. Газовая нагрузка оценена сверху.';
  };

  function turn(profile,half=false,pitch=0,slope=1){
    const vertices=[],normals=[],colors=[],uv=[];
    const n=half?48:96;
    const angles=Array.from({length:n+1},(_,i)=>{
      const a=half?Math.PI*(i/n-.5):2*Math.PI*(i%n)/n;
      const zero=v=>Math.abs(v)<1e-12?0:v;
      return [zero(Math.cos(a)),zero(Math.sin(a))];
    });
    // На цилиндре нормаль радиальная, на торце осевая, у конуса — по образующей.
    for(let k=0;k<profile.length;k++){
      const a=profile[k],b=profile[(k+1)%profile.length];
      const dr=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dr,dz);
      if(len<1e-10)continue;
      const corner=(p,i)=>{
        const [c,s]=angles[i];
        vertices.push(M*p[0]*c,M*p[0]*s,M*p[1]);
        normals.push(dz*c/len,dz*s/len,-dr/len);
        if(half){colors.push(.78,.81,.83);uv.push(.5,.5);}
      };
      for(let i=0;i<n;i++){
        corner(a,i);corner(a,i+1);corner(b,i+1);
        corner(a,i);corner(b,i+1);corner(b,i);
      }
    }
    if(half){
      const polygon=profile.map(p=>new T.Vector2(...p));
      const faces=T.ShapeUtils.triangulateShape(polygon,[]);
      for(const side of [-1,1])for(const face of faces){
        const [a,b,c]=face.map(i=>polygon[i]);
        const cross=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
        for(const p of side*cross<0?[a,b,c]:[a,c,b]){
          vertices.push(0,side*p.x*M,p.y*M);
          normals.push(-1,0,0);
          colors.push(1,1,1);
          // Смежные детали на сечении штрихуются в разных направлениях.
          // На исходное тело и в модель для обмера штриховка не попадает.
          uv.push(pitch?(p.y+side*p.x*slope*Math.sign(pitch))/Math.abs(pitch):.5,.5);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    if(half){
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    }
    return g;
  }
  const ring=(ri,ro,length)=>[[ri,0],[ro,0],[ro,length],[ri,length]];
  function body(id,feature,material,z,profile,section){
    const m=add(new T.Mesh(turn(profile),material),id,[0,0,z*M]);
    Object.assign(m.userData,{feature,profileMm:profile,z0Mm:z,section});
    parts.push(m);
    return m;
  }

  const cap=def('cCapillary','Атмосферный капилляр C',makeSpec());
  const seal=def('cCapillarySeal','Уплотнения капилляра C','QX-C-GF: пара графитовых феррул. Каждая опирается на кварц Ø0.375 mm и на гильзу с каналом Ø1 mm. Длина обжатого участка 2 mm.');
  const tube=body(cap,'capillaryQuartz',clear,inlet,ring(diameter/2,tubeR,cfg.lengthMm),'capillary');
  Object.assign(tube.userData,{boreMm:diameter,odMm:2*tubeR});
  body(cap,'capillarySleeve',metal,inlet,ring(seatR,sheathR,cfg.lengthMm),'capillary');
  body(seal,'capillaryEntryFerrule',dark,inlet,ring(tubeR,seatR,sealL));
  body(seal,'capillaryExitFerrule',dark,exit-sealL,ring(tubeR,seatR,sealL),'capillary');
  body(cap,'capillaryInsulator',ceramic,inlet+10,ring(1.6,3,cfg.lengthMm-20));
  body(cap,'stage1EntranceWall',metal,exit-wallL/2,ring(sheathR,17.5,wallL));
  // Сопряжение в торец. Наконечник не врезается в гильзу, бурт выходного
  // сопла входит в расточку стенки до гильзы и удерживает феррулу снаружи.
  body(cap,'capillaryInletCone',metal,inlet-1.4,
    [[1.4,0],[2,0],[2,1.4],[throat,1.4],[throat,1]]);
  body(cap,'capillaryExitNozzle',metal,exit,
    [[throat,0],[sheathR,0],[sheathR,outlet-exit],[2.4,outlet-exit],
     [2.4,outlet-exit+.6],[1.6,outlet-exit+2],[1.2,outlet-exit+2],
     [seatR,outlet-exit+.6],[seatR,outlet-exit],[throat,outlet-exit]],'capillary');
  info[cap].desc=describe();

  // Скиммер. Посадочный поясок Ø12,4 заходит в выборку держателя,
  // проход Ø12 остаётся за его торцом. Корпус и поясок делят одну границу.
  const sk=def('cSkimmer1','Первый скиммер C','QX-C-SK1: 316L, полый конус. Отверстие Ø0.20 mm, вылет 7.5 mm, бурт Ø12.4 mm в расточке держателя. Толщина конической стенки по нормали 0.3 mm.');
  body(sk,'skimmerHolder',metal,bulkhead,
      [[baseR,0],[17.5,0],[17.5,1.5],[neckR,1.5],[neckR,stop],[baseR,stop]],'skimmer');
  // Параллельные образующие с расстоянием lip по нормали. Сопряжение
  // внутреннего конуса с цилиндром бурта (радиальная стенка lip).
  const coneL=coneH-lip,frontR=.35,slope=(baseR-frontR)/coneL;
  const offset=lip*Math.hypot(1,slope);
  const atR=r=>(r+offset-frontR)/slope;
  const cone=body(sk,'skimmerCone',metal,bulkhead-coneH,
      [[bore1,0],[frontR,0],[baseR,coneL],[baseR,coneH+stop],
       [baseR-lip,coneH+stop],[baseR-lip,atR(baseR-lip)],[bore1,atR(bore1)]],'skimmer');
  cone.userData.apertureMm=2*bore1;
  const diaphragm=def('cSkimmer2','Выходная диафрагма C','QX-C-SK2: 316L, апертура Ø0.30 mm. Проверяется Kn≥10 по давлению второй ступени.');
  body(diaphragm,'skimmerDiaphragm',metal,-290.75,ring(bore2,17.5,1.5)).userData.apertureMm=2*bore2;
  function restoreSection(){
    for(const {mesh,geometry,material} of sectionMeshes){
      mesh.geometry.dispose();mesh.material.map?.dispose();mesh.material.dispose();
      mesh.geometry=geometry;mesh.material=material;
    }
    sectionMeshes.length=0;
  }
  function openSection(id){
    restoreSection();
    for(const mesh of parts){
      const u=mesh.userData;
      if(u.section!==id||!mesh.visible)continue;
      // Продольное сечение выходного конца. Из длинных цилиндров
      // оставляем последние две длины уплотнения, сохраняя истинный масштаб.
      let profile=u.profileMm;
      if(id==='capillary'&&u.z0Mm<collar)profile=profile.map(([r,z])=>[r,Math.max(z,collar-u.z0Mm)]);
      const quartz=u.feature==='capillaryQuartz',graphite=u.part===seal;
      const pitch=({skimmerHolder:-1.1,skimmerCone:.38,capillarySleeve:.32,capillaryExitNozzle:-.32})[u.feature]||0;
      let map=null;
      if(pitch){
        const tile=document.createElement('canvas');tile.width=128;tile.height=4;
        const pen=tile.getContext('2d');
        pen.fillStyle='#ffffff';pen.fillRect(0,0,128,4);
        pen.fillStyle='#607182';pen.fillRect(0,0,8,4);
        map=new T.CanvasTexture(tile);
        map.wrapS=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
      }
      const surface=new T.MeshStandardMaterial({
        color:quartz?0x4dc8c5:graphite?0x333c45:0x94a7b6,metalness:quartz?.08:graphite?.18:.4,
        roughness:quartz?.28:.66,map,envMapIntensity:.54,vertexColors:true,side:T.DoubleSide
      });
      sectionMeshes.push({mesh,geometry:mesh.geometry,material:mesh.material});
      // На конусе линия под 45° совпадала с нижней образующей. Изменяем угол
      // штриховки на всём конусе, чтобы обе половины среза читались одинаково.
      mesh.geometry=turn(profile,true,pitch,u.feature==='skimmerCone'?.26:1);mesh.material=surface;
    }
    return restoreSection;
  }
  function setDiameter(d){
    if(!Number.isFinite(d)||d<=0||d>=tubeR*2)throw Error('Invalid capillary bore');
    if(d===diameter)return;
    const api=window._qx3d,active=api?.wiringState?.().id==='capillary',pose=active&&api.cameraState();
    if(active)api.wiringView('');
    diameter=d;
    const profile=ring(d/2,tubeR,cfg.lengthMm);
    tube.geometry.dispose();tube.geometry=turn(profile);
    Object.assign(tube.userData,{boreMm:d,profileMm:profile});
    const detail=catalog[cap].spec=makeSpec();
    info[cap].desc=describe();
    for(const mesh of parts)if(mesh.userData.part===cap){
      mesh.userData.componentText=detail;
      const item=inventory.find(r=>r.id===mesh.userData.componentId);
      if(item)item.spec=detail;
    }
    if(active){
      api.wiringView('capillary');
      api.setCamera({...pose,snap:true});
    }
    api?.columnChanged?.();
  }
  return {get diameterMm(){return diameter;},setDiameter,openSection,
    localize(){info[cap].desc=describe();}};
};

QXConnections.openGasSection=function(T,entries,spacing){
  // Срез по треугольникам уже построенной детали. На плоскости z=0
  // замыкаем каждый оставшийся контур, сохраняя рёбра на границе.
  function half({mesh,stroke}){
    const src=mesh.geometry;
    if(slices.has(src))return slices.get(src);
    const {position:p,normal:n}=src.attributes;
    const position=[],normal=[],uv=[],color=[],edges=new Map();
    const vertex=i=>{
      const v=new T.Vector3().fromBufferAttribute(p,i);
      if(Math.abs(v.z)<1e-7)v.z=0;
      return {v,n:new T.Vector3().fromBufferAttribute(n,i)};
    };
    const key=v=>Math.round(v.x*1e6)+'/'+Math.round(v.y*1e6);
    function put(a){
      const {v,n}=a;
      position.push(v.x,v.y,v.z);
      if(n){
        normal.push(n.x,n.y,n.z);uv.push(.5,.5);color.push(.55,.55,.55);
      }else{
        normal.push(0,0,1);uv.push((v.x+stroke*v.y)/spacing,.5);color.push(1,1,1);
      }
    }
    for(let i=0;i<p.count;i+=3){
      const tri=[vertex(i),vertex(i+1),vertex(i+2)],q=[];
      if(tri.every(a=>a.v.z>=0))continue;
      for(let k=0;k<3;k++){
        const a=tri[k],b=tri[(k+1)%3];
        if(a.v.z<=0)q.push(a);
        if(a.v.z*b.v.z<0){
          const t=a.v.z/(a.v.z-b.v.z);
          q.push({v:a.v.clone().lerp(b.v,t).setZ(0),n:a.n.clone().lerp(b.n,t).normalize()});
        }
      }
      for(let k=1;k<q.length-1;k++){put(q[0]);put(q[k]);put(q[k+1]);}
      for(let k=0;k<q.length;k++){
        const a=q[k].v,b=q[(k+1)%q.length].v;
        if(a.z===0&&b.z===0&&key(a)!==key(b))edges.set(key(b),a);
      }
    }
    while(edges.size){
      const path=[];let start=edges.keys().next().value,cursor=start;
      do{
        const v=edges.get(cursor);edges.delete(cursor);
        if(!v)throw Error('Контур '+mesh.userData.feature+' '+cursor);
        path.push(new T.Vector2(v.x,v.y));
        cursor=key(v);
      }while(cursor!==start);
      if(T.ShapeUtils.area(path)<0)throw Error('Внутренний контур '+mesh.userData.feature);
      for(const face of T.ShapeUtils.triangulateShape(path,[]))for(const i of face)put({v:new T.Vector3(path[i].x,path[i].y,0)});
    }
    const g=new T.BufferGeometry();
    for(const [name,data] of Object.entries({position,normal,uv,color}))g.setAttribute(name,new T.Float32BufferAttribute(data,name==='uv'?2:3));
    slices.set(src,g);
    return g;
  }
  const slices=new WeakMap();
  const saved=[],bodies=entries.map(e=>e.stroke||e.cut?half(e):e.mesh.geometry);
  const tile=document.createElement('canvas');tile.width=128;tile.height=4;
  const pen=tile.getContext('2d');
  pen.fillStyle='#fff';pen.fillRect(0,0,128,4);
  pen.fillStyle='#738293';pen.fillRect(0,0,9,4);
  const map=new T.CanvasTexture(tile);map.wrapS=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
  for(const entry of entries){
    const {mesh,tone,stroke}=entry;
    saved.push({mesh,geometry:mesh.geometry,material:mesh.material});
    mesh.geometry=bodies[saved.length-1];
    mesh.material=new T.MeshStandardMaterial({
      color:tone,map:stroke?map:null,vertexColors:!!mesh.geometry.attributes.color,roughness:stroke ? .67 : .39,
      metalness:stroke ? .28 : .41,envMapIntensity:.63,side:T.DoubleSide
    });
  }
  return ()=>{
    for(const {mesh,geometry,material} of saved){
      mesh.material.dispose();
      if(mesh.geometry!==geometry)mesh.geometry.dispose();
      mesh.geometry=geometry;mesh.material=material;
    }
    map.dispose();
  };
};

/* Манометры A. Вид со стороны шкалы. Положительный угол сектора
   вращает трибку и стрелку по часовой стрелке. Оси штуцеров,
   габариты, шкалы и закон изменения показаний заданы основной сборкой.
   Профиль и ход чувствительного элемента — учебная реконструкция. */
QXConnections.gaugeDriveA=function({T,G,kind,caseMat,brass,bronze,steel,chrome,back=steel}){
  const C=window.QXCSG,hp=kind==='hp',side=hp?'in':'out';
  const pi=Math.PI,d=pi/180,cos=Math.cos,sin=Math.sin;
  const prefix='qx148-gauge-',zero=225*d,max=hp?315:10;
  const xy=(r,a)=>[r*cos(a),r*sin(a)];
  const add=(o,feature,x=0,y=0,z=0)=>{
    Object.assign(o.userData,{part:'gasRegGauge',feature,pressureSide:side});
    o.position.set(x,y,z);o.castShadow=true;G.add(o);
    return o;
  };
  const item=(feature,geo,mat,x,y,z)=>add(new T.Mesh(geo,mat),feature,x,y,z);
  const csg=(name,id,make,material)=>add(C.mesh(prefix+id,make,material),name);
  const plate=(s,h)=>new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:16});
  const hole=(s,x,y,r)=>{
    const path=new T.Path();path.absarc(x,y,r,0,2*pi,true);s.holes.push(path);
  };
  const disk=(name,r,z0,z1,x,y,material=steel)=>{
    const obj=item(name,new T.CylinderGeometry(r,r,z1-z0,32),material,x,y,(z0+z1)/2);
    obj.rotation.x=pi/2;return obj;
  };
  // Чашка Ø50. Штуцер входит в гнездо редуктора в 33 мм от его оси.
  // Отверстие проходит и наружную, и внутреннюю стенку обечайки.
  csg('regulatorGaugeCase','cup',()=>C.lathe([[0,-1.22],[2.3,-1.22],[2.44,-1.14],
    [2.5,-.96],[2.5,.74],[2.4,.74],[2.4,-1.05],[0,-1.05]],72,[0,0,0],'z')
    .subtract(C.cylinder([0,-2.55,0],[0,-2.29,0],.347,48)),caseMat);
  csg('regulatorGaugeConnection','stem',()=>C.lathe([[.1,-3.42],[.34,-3.42],
    [.34,-3.15],[.543,-3.15],[.543,-2.96],[.34,-2.96],[.34,-2.32],[.1,-2.32]],48),brass);
  csg('gaugeStemNut','nut',()=>C.cylinder([0,-2.96,0],[0,-2.6,0],1.2/Math.sqrt(3),6)
    .subtract(C.cylinder([0,-2.98,0],[0,-2.58,0],.34,48)),brass);
  const inletZ=hp?-.69:-.42,tipZ=hp?-.25:-.42;
  const inletX=.25,inletY=-1.915;
  csg('gaugeSocket','socket-'+kind,()=>C.box([0,-2,-.31],[1,.64,1.12])
    .subtract(C.cylinder([0,-2.34,0],[0,-2.17,0],.07,24))
    .subtract(C.cylinder([0,-2.24,0],[inletX,-2,inletZ],.07,24))
    .subtract(C.cylinder([inletX,-2.07,inletZ],[inletX,-1.88,inletZ],.07,24))
    .subtract(C.cylinder([inletX,inletY,inletZ],[inletX,-1.65,inletZ],.11,24)),brass);

  // Прямая передача с отношением 144:12 и межосевым расстоянием 9,75 мм.
  // У сектора сохраняем только рабочую часть колеса. Обе боковые грани
  // зуба строятся по эвольвенте, зазор задан в делительном сечении.
  const cx=-.585,cy=-.78,phi=Math.atan2(-cy,-cx),ratio=12;
  const pressureAngle=20*d,module=.0125,clearance=.00024;
  const inv=a=>Math.tan(a)-a;
  function teeth(count,visible,axis){
    const s=new T.Shape(),step=2*pi/count,pitch=module*count/2,base=pitch*cos(pressureAngle);
    const root=pitch-module*1.25,outer=pitch+module,min=Math.max(root,base);
    const a0=axis-(visible-1)*step/2;
    const flank=r=>step/4+inv(pressureAngle)-inv(Math.acos(Math.min(1,base/r)))-clearance/pitch;
    const polar=(r,a)=>s.lineTo(r*cos(a),r*sin(a));
    const sector=count!==visible;
    s.moveTo(...xy(root,a0-step/2));
    for(let i=0;i<visible;i++){
      const mid=a0+step*i;
      polar(root,mid-flank(min));
      for(let j=0;j<=6;j++){
        const r=min+(outer-min)*j/6;
        if(j||r>root)polar(r,mid-flank(r));
      }
      for(let j=6;j>=0;j--){
        const r=min+(outer-min)*j/6;
        polar(r,mid+flank(r));
      }
      if(min>root)polar(root,mid+flank(min));
      if(i+1<visible||sector)polar(root,mid+step/2);
    }
    if(sector){
      const end=a0+step*(visible-.5);polar(.055,end);
      s.absarc(0,0,.055,end,a0-step/2,true);
    }
    s.closePath();
    return s;
  }
  const pinionShape=teeth(12,12,phi+pi+pi/12);
  hole(pinionShape,0,0,.038);
  const pinion=item('gaugePinion',plate(pinionShape,.062),chrome,0,0,-.311);
  const arm=.60,initial=13*d,ax=arm*cos(initial),ay=arm*sin(initial);
  const sectorShape=teeth(144,31,phi-11.25*d);
  // Монтажный глазок и облегчение в теле сектора.
  hole(sectorShape,ax,ay,.033);
  hole(sectorShape,.462,.423,.136);
  const sector=item('gaugeSector',plate(sectorShape,.062),brass,cx,cy,-.311);
  const washer=new T.Shape();
  washer.absarc(0,0,.126,0,2*pi,false);hole(washer,0,0,.043);
  item('gaugeHub',plate(washer,.062),bronze,cx,cy,-.373);
  disk('gaugeAxis',.043,-.643,.157,cx,cy);
  disk('gaugeSpindle',.038,-.643,.558,0,0);
  const posts=[[-.86,-.84],[.305,-.947]];
  function bridge(front){
    const s=new T.Shape();
    const points=front?[[.39,-1.04],[.39,-.84],[.105,.07],[-.09,.117],[-.7,-.665],[-.94,-.742],[-.952,-.94],[-.835,-.957],[-.49,-.87],[0,-.22],[.204,-.958],[.28,-1.04]]:
      [[-.38,-1.68],[.08,-1.68],[.08,-1.12],[.407,-1.04],[.417,-.825],[.143,.125],[-.124,.136],[-.748,-.594],[-.975,-.72],[-.975,-.95],[-.38,-1.15]];
    // Передняя перемычка связывает втулки, оставляя окно для рычага.
    s.moveTo(...points[0]);for(const v of points.slice(1))s.lineTo(...v);s.closePath();
    for(const [x,y] of posts)hole(s,x,y,.037);
    hole(s,cx,cy,.044);hole(s,0,0,.039);
    return item(front?'gaugeBridge':'gaugeBackplate',plate(s,.052),front?steel:back,0,0,front ? .06:-.62);
  }
  bridge(false);bridge(true);
  for(const [x,y] of posts){
    disk('gaugePost',.037,-.62,.112,x,y);
    disk('gaugePostHead',.066,.112,.143,x,y,chrome);
  }

  // Дуга низкого давления и винтовая трубка высокого давления.
  // Длина средней линии постоянна. При разгибании сохраняются точка
  // присоединения и касательная. Подбор радиуса замыкает тягу
  // между двумя цапфами при заданном положении стрелки.
  const nominal=hp?1.44:1.55,a0=-62*d,arc=(hp?607:247)*d,span=nominal*arc;
  const x0=nominal*cos(a0),y0=nominal*sin(a0),nz=(tipZ-inletZ)/span;
  const endAt=r=>{
    const a=a0+span/r;
    return [x0+r*(cos(a)-cos(a0))-.079*sin(a),y0+r*(sin(a)-sin(a0))+.079*cos(a)];
  };
  const crank=a=>[cx+arm*cos(initial+a),cy+arm*sin(initial+a)];
  const between=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  const length=between(endAt(nominal),crank(0));
  const pin=disk('gaugeLinkPin',.033,-.311,-.063,0,0);
  // Конечный срез трубки уходит внутрь запаянного наконечника.
  const clevis=disk('bourdonTipBlock',.105,tipZ-.103,tipZ+.103,0,0,bronze);
  const eye=disk('bourdonTipPin',.033,tipZ+.103,-.063,0,0,chrome);
  const bar=new T.Shape();
  bar.moveTo(0,-.063);bar.lineTo(length,-.063);
  bar.absarc(length,0,.063,-pi/2,pi/2,false);bar.lineTo(0,.063);
  bar.absarc(0,0,.063,pi/2,1.5*pi,false);bar.closePath();
  hole(bar,0,0,.034);hole(bar,length,0,.034);
  const link=item('gaugeLink',plate(bar,.042),steel,0,0,-.135);

  // В начале круглое сечение плавно переходит в овальное. Внутренняя
  // поверхность идёт от входного штуцера до наконечника. Геометрия
  // переиспользуется при изменении показания и не создаёт мусора в сцене.
  const turns=hp?192:96,bend=12,sides=24,rings=turns+bend+2,step=2*sides;
  const sectionGeometry=new T.BufferGeometry();
  const position=new T.Float32BufferAttribute(new Float32Array(3*rings*step),3);
  const faces=[];
  const quad=(a,b,c,d)=>faces.push(a,b,d,b,c,d);
  for(let i=0;i<rings;i++){
    const slice=i*step;
    for(let k=0;k<sides;k++){
      const a=slice+k,b=slice+(k+1)%sides,u=a+sides,v=b+sides;
      if(i<rings-1){
        quad(a,b,b+step,a+step);
        quad(v,u,u+step,v+step);
      }
      if(i===0)quad(a,u,v,b);
      if(i===rings-1)quad(b,v,u,a);
    }
  }
  if(sectionGeometry.setIndex)sectionGeometry.setIndex(faces);
  const co=[],si=[];
  for(let k=0;k<sides;k++){co.push(cos(2*pi*k/sides));si.push(sin(2*pi*k/sides));}
  const put=(i,x,y,z,angle,pitch,oval)=>{
    const c=cos(angle),s=sin(angle),scale=1/Math.hypot(1,pitch);
    for(let j=0;j<step;j++){
      const inner=j>=sides,k=j%sides,rad=inner ? .07:.11;
      const u=(rad-oval*(inner ? .032:.046))*co[k];
      const v=(rad-oval*(inner ? .01:.017))*si[k]*scale;
      const a=3*(step*i+j);
      position.array[a]=x+c*u-s*pitch*v;
      position.array[a+1]=y+s*u+c*pitch*v;
      position.array[a+2]=z-v;
    }
  };
  put(0,inletX,inletY,inletZ,0,0,0);
  const p0=[inletX,-1.625],p1=[inletX,-1.49],p2=[x0+.195*sin(a0),y0-.195*cos(a0)],p3=[x0,y0];
  for(let i=0;i<bend;i++){
    const t=i/bend,u=1-t;
    const point=k=>u*u*u*p0[k]+3*u*u*t*p1[k]+3*u*t*t*p2[k]+t*t*t*p3[k];
    const tangent=k=>u*u*(p1[k]-p0[k])+2*u*t*(p2[k]-p1[k])+t*t*(p3[k]-p2[k]);
    put(i+1,point(0),point(1),inletZ,Math.atan2(-tangent(0),tangent(1)),nz*t,t);
  }
  function shape(r){
    for(let i=0;i<=turns;i++){
      const t=i/turns,a=a0+t*span/r;
      put(i+bend+1,x0+r*(cos(a)-cos(a0)),y0+r*(sin(a)-sin(a0)),inletZ+t*(tipZ-inletZ),a,nz,1);
    }
    if(!sectionGeometry.attributes?.position)sectionGeometry.setAttribute('position',position);
    position.needsUpdate=true;
    sectionGeometry.computeVertexNormals();
    sectionGeometry.boundingBox=null;sectionGeometry.boundingSphere=null;
  }
  shape(nominal);
  const spring=item('bourdonTube',sectionGeometry,bronze);
  spring.userData.bourdon={span,inletZ,tipZ,turns,bend,sides,nominal};
  let readout=-1;
  function set(value){
    const v=Math.min(1.035,Math.max(0,value/max||0));
    if(readout===v)return;
    readout=v;
    const angle=270*d*v/ratio,q=crank(angle);
    let lo=nominal,hi=nominal+.09;
    if(!v)hi=lo;
    for(let i=0;i<32&&hi>lo;i++){
      const mid=.5*(lo+hi);
      if(between(q,endAt(mid))>length)hi=mid;
      else lo=mid;
    }
    const r=.5*(lo+hi),tip=endAt(r);
    shape(r);
    pinion.rotation.z=-ratio*angle;
    sector.rotation.z=angle;
    pin.position.set(q[0],q[1],pin.position.z);
    for(const o of [clevis,eye,link])o.position.set(tip[0],tip[1],o.position.z);
    link.rotation.z=Math.atan2(q[1]-tip[1],q[0]-tip[0]);
  }
  set(0);
  return {set,max,get bar(){return readout*max;},get pointer(){return zero-270*d*readout;}};
};

/* Гелий A. Ось X совпадает с трубками, направление к маховику — +Y
   в местных координатах клапана. Компоновка условная, габариты заданы
   сборкой. Вход справа под седлом, выход слева над ним. */
QXConnections.heliumValveA=function({T,part,meter,length,metal,steel,seal,polymer}){
  const C=window.QXCSG,group=new T.Group(),parts=[];
  const base=meter?'meteringValve':'regulatorOutlet',top=meter ? .6:.5;
  const ring=.178,bore=.146,shaft=meter ? .11:.094,stemTop=meter?1.66:1.18;
  const turn=profile=>C.lathe(profile,48);
  const tube=(lo,hi,outer,inner)=>turn([[inner,lo],[outer,lo],[outer,hi],[inner,hi]]);
  const hex=(lo,hi,af)=>C.cylinder([0,lo,0],[0,hi,0],af/Math.sqrt(3),6)
    .subtract(C.cylinder([0,lo-.01,0],[0,hi+.01,0],bore,48));
  const port=(a,b)=>C.cylinder(a,b,.1,24);
  const width=length/2;
  const add=(suffix,mat,shape,tone,stroke=1,cut=true)=>{
    const feature=base+suffix;
    const mesh=C.mesh('qx148-'+feature,shape,mat);
    mesh.castShadow=true;
    Object.assign(mesh.userData,{part,feature,heMeterSection:meter});
    parts.push({mesh,tone,stroke,cut});
    group.add(mesh);
    return mesh;
  };
  const gold=0xe2ab4e,blue=0x87a6bd,steelBlue=0x9eb2c1,ivory=0xffedc7;
  const body=add(meter?'Body':'Valve',metal,()=>{
    const channel=turn([[0,-.352],[.145,-.352],[.145,-.09],[ring,-.09],[ring,.374],[bore,.374],[bore,top+.02],[0,top+.02]]);
    let b=C.box([0,0,0],[length,2*top,2*top]).subtract(channel);
    // Оба колена уходят от оси штуцеров. Между каналами остаётся
    // перемычка, поэтому газ проходит только через отверстие седла.
    for(const s of [1,-1]){
      const x=s*(meter ? .424:.338),y=-s*.228;
      b=b.subtract(port([s*(width+.025),0,0],[x-s*.102,0,0]))
        .subtract(port([x,s*.102,0],[x,y-s*.102,0]))
        .subtract(port([x+s*.102,y,0],[0,y,0]));
    }
    return b;
  },meter?blue:gold);
  body.userData.hollowBox=true;
  add('Seat',polymer,()=>tube(-.09,0,ring,.072),ivory,0);
  if(meter){
    add('Bonnet',metal,()=>tube(.60,1.34,.36,bore),steelBlue,-1);
    add('PackingNut',steel,()=>hex(1.34,1.66,.85),blue,1);
  }else{
    add('PackingNut',metal,()=>hex(.50,.77,.8),steelBlue,1);
    add('Bonnet',metal,()=>tube(.77,1.145,.32,bore),gold,-1);
  }
  const guideEnd=meter?1.25:.87;
  add('Guide',steel,()=>tube(.374,guideEnd,bore,shaft),0xc6cbd0,0);
  add('Packing',seal,()=>tube(guideEnd,meter?1.66:1.145,bore,shaft),0x279687,0);
  // Коническая игла шире со стороны штока. В самом нижнем
  // положении остаётся малый зазор. Запирает линию другой клапан.
  const neck=meter ? .187:.09;
  const obturator=meter?
    add('Needle',steel,()=>turn([[0,-.153],[.030,-.153],[.110,neck],[0,neck]]),gold,0,false):
    add('Disc',polymer,()=>turn([[0,0],[.123,0],[.123,.05],[.094,neck],[0,neck]]),ivory,0,false);
  const spindle=add('Spindle',steel,()=>tube(neck,stemTop,shaft,0),gold,0,false);
  if(meter){
    // Концы трубок расположены на 12,7 и 12,5 мм от оси.
    // Ступеньки в гайках и окончания каналов совпадают с этими плоскостями.
    for(const s of [1,-1]){
      const tag=s>0?'In':'Out',tip=s>0?1.27:1.25,od=s>0 ? .15875:.079375;
      const aperture=s>0 ? .100:.052,shoulder=width+.35;
      const profile=[[.1,s*width],[.35,s*width],[.35,s*shoulder],[aperture,s*shoulder],[aperture,s*(width+.18)],[.10,s*(width+.18)]];
      add(tag+'Fitting',metal,()=>C.lathe(s>0?profile.slice(0,4):profile.reverse(),48,[0,0,0],'x'),steelBlue,-s);
      add(tag+'Nut',steel,()=>C.cylinder([s*shoulder,0,0],[s*1.39,0,0],(s>0 ? .95:.72)/Math.sqrt(3),6)
        .subtract(C.cylinder([s*(shoulder-.01),0,0],[s*(tip+.003),0,0],aperture,48))
        .subtract(C.cylinder([s*tip,0,0],[s*1.41,0,0],od,48)),blue,s);
    }
  }
  let fraction=0;
  function set(value){
    fraction=Math.max(0,Math.min(1,Number(value)||0));
    const lift=fraction*(meter ? .10:.09);
    obturator.position.y=spindle.position.y=lift;
    return lift;
  }
  return {group,set,get value(){return fraction;},
    get liftMm(){return spindle.position.y*10;},
    get gapMm(){
      if(!meter)return spindle.position.y*10;
      const radius=.03+(.11-.03)*(.153-obturator.position.y)/(.153+neck);
      return (.072-radius)*10;
    },
    openSection:()=>QXConnections.openGasSection(T,parts,.066)};
};

/* Ввод C. Продольное сечение проходит через обе оси и нижний отвод.
   Это учебная кинематика одноступенчатого редуктора, внутренние профили
   условны. Наружные привязки заданы сборкой. Единица сцены — 10 мм. */
QXConnections.nitrogenC=function({T,add,xc,zc,Yn,xL,yO,domeY,gA,n2Valve,n2Reg,brass,brassDark,chromeN,metal,dark,copper,ceramic}){
  const C=window.QXCSG,entries=[],y=yO-Yn;
  const V=[xc,Yn,zc],O=[xc,yO,zc],R=[xL,yO,zc];
  const turn=(axis,profile,seg=48)=>C.lathe(profile,seg,[0,0,0],axis);
  // Одинаковое число граней в паре сохраняет посадку на реальных
  // треугольниках. Уплотнения вентиля и шпиндель имеют 48 секторов.
  const tube=(axis,a,b,r,hole=0,seg=40)=>turn(axis,[[hole,a],[r,a],[r,b],[hole,b]],seg);
  const hex=(axis,a,b,af,hole)=>{
    const pt=d=>axis==='y'?[0,d,0]:[d,0,0];
    return C.cylinder(pt(a),pt(b),af/Math.sqrt(3),6).subtract(C.cylinder(pt(a-.02),pt(b+.02),hole,48));
  };
  // В продольном сечении шпиндель и пружина показаны целиком.
  function item(part,origin,feature,mat,make,tone,stroke=1){
    const key='qx148-'+feature;
    const mesh=add(C.mesh(key,make,mat),part,origin);
    mesh.userData.feature=feature;
    if(tone){
      mesh.userData.n2Section=true;
      entries.push({mesh,tone,stroke,cut:/Seal$|Packing$|Disc$|Diaphragm$/.test(feature)});
    }
    return mesh;
  }
  const gold=0xe0ad5c,grey=0x91a8ba,blue=0x6b87a0,ink=0x34495a,amber=0xff7726,ivory=0xf9e5b3;
  const valve=(origin,name,mat,make,tone=gold,stroke)=>item(n2Valve,origin,'n2'+name,mat,make,tone,stroke);
  const reg=(name,mat,make,tone=grey,stroke)=>item(n2Reg,R,'n2Regulator'+name,mat,make,tone,stroke);
  const flank=(name,mat,make,tone=gold,stroke)=>valve(O,name,mat,make,tone,stroke);
  // Вентиль. Отбор под разрывную мембрану идёт от горловины до седла.
  valve(V,'ValveShank',brass,()=>turn('y',[[.21,domeY+2.75-Yn],[.86,domeY+2.75-Yn],[.935,0],[.21,0]]));
  valve(V,'ValveShoulder',brass,()=>tube('y',0,.3,1.55,.21),gold,-1);
  valve(V,'ValveBase',brass,()=>hex('y',.3,1.25,2.7,.21));
  valve(V,'ShutoffValve',brass,()=>turn('y',[
    [.21,1.25],[1.32,1.25],[1.32,3.45],[1.22,3.6],[.285,3.6],
    [.285,3.20],[.48,3.20],[.48,2.09],[.21,2.09]
  ],48).subtractAll([
    C.cylinder([1,y,0],[1.40,y,0],.82,48),
    C.cylinder([.3,y,0],[1.03,y,0],.18,32),
    C.cylinder([-1.10,y,0],[-1.40,y,0],.60,48),
    C.cylinder([0,1.62,0],[-1.20,y+.10/1.10*(y-1.62),0],.098,24)
  ]),gold,-1);
  flank('ValveOutletBoss',brass,()=>tube('x',1,2.125,.82,.18,48));
  flank('ValveOutletNipple',brassDark,()=>tube('x',2.125,3.275,1.04,.18,48),0xbe8c4b,-1);
  flank('ValveReliefBase',brass,()=>tube('x',-1.99,-1.1,.60,.16,48));
  flank('ValveReliefDisc',copper,()=>tube('x',-2.035,-1.99,.52),amber,0);
  flank('ValveReliefCap',brass,()=>hex('x',-2.41,-2.035,1.4,.205),gold,-1);
  valve(V,'ValveGland',brass,()=>hex('y',3.6,4.4,2.4,.285));
  valve(V,'ValvePacking',dark,()=>tube('y',3.2,4.9,.285,.27,48),ink,0);
  valve(V,'ValveGlandNut',brassDark,()=>hex('y',4.4,4.9,1.4,.285),0xbe8c4b,-1);
  valve(V,'ValveSpindle',metal,()=>turn('y',[
    [0,2.84],[.33,2.84],[.37,2.89],[.37,3.06],[.27,3.06],[.27,5.90],[.24,5.9],[.24,6.31],[0,6.31]
  ]),grey,0);
  valve(V,'ValveSeal',dark,()=>tube('y',2.755,2.84,.33),ink,0);
  // Торцевое уплотнение и заплечик хвостовика под гайкой.
  flank('ValveOutletSeal',ceramic,()=>tube('x',3.275,3.355,.78,.18),ivory,0);
  item(n2Reg,O,'n2RegulatorInletNut',chromeN,()=>hex('x',3.05,4.25,2.3,.506)
    .subtract(C.cylinder([3.04,0,0],[3.615,0,0],1.048,48)),blue,-1);
  reg('InletStem',chromeN,()=>turn('x',[
    [.18,xc+3.355-xL],[.84,xc+3.355-xL],[.84,xc+3.615-xL],[.50,xc+3.615-xL],[.50,-1.15],[.18,-1.15]
  ]));
  // Седло разделяет вход и выход. Канал HP обходит выходную полость
  // по периферии корпуса. Каналы LP, предохранительного клапана и
  // нижнего патрубка выходят в одну полость под мембраной.
  const radial=(s,r,x=0)=>[x,r*Math.cos(gA),s*r*Math.sin(gA)];
  const tap=(s,a,b,r,x=0,n=20)=>C.cylinder(radial(s,a,x),radial(s,b,x),r,n);
  const up=(s,axial)=>{
    const rotate=p=>new C.V(p.x,p.y*Math.cos(gA)-s*p.z*Math.sin(gA),s*p.y*Math.sin(gA)+p.z*Math.cos(gA));
    return axial.map(rotate,rotate);
  };
  const port=(s,start)=>up(s,turn('y',[
    [0,start],[.086,start],[.086,2.275],[.502,2.275],[.502,2.6],[0,2.6]
  ],32));
  const holes=()=>new C.Solid([
    turn('y',[[0,-2.54],[.502,-2.54],[.502,-2.275],[.10,-2.275],[.10,-1.4],[0,-1.4]],32),
    turn('y',[[0,1.4],[.09,1.4],[.09,2.3],[.352,2.3],[.352,2.49],[0,2.49]],32),
    port(-1,1.4),
    port(1,1.90).union(C.cylinder(radial(1,1.97,-.88),radial(1,1.97,.07),.086,16))
      .union(tap(1,.28,2.04,.086,-.81,16))
  ].flatMap(h=>h.polys));
  reg('Body',chromeN,()=>turn('x',[
    [.502,-1.39],[.96,-1.38],[1.76,-1.28],[2.2,-1.14],[2.38,-.93],[2.42,-.72],
    [2.42,.69],[2.36,.83],[2.18,.9],[1.68,.9],[1.68,.18],[1.48,-.19],
    [.36,-.19],[.36,-.47],[.45,-.47],[.45,-.96],[.18,-.96],[.18,-1.15],[.502,-1.15]
  ],48).subtract(holes()),grey,-1);
  reg('Seat',ceramic,()=>tube('x',-.47,-.19,.36,.16,48),ivory,1);
  reg('Poppet',brass,()=>turn('x',[
    [0,-.70],[.135,-.70],[.26,-.626],[.26,-.559],[.076,-.559],[.076,.90],[0,.90]
  ]),gold,0);
  reg('Diaphragm',copper,()=>tube('x',.90,.94,2.06),amber,0);
  reg('Bonnet',chromeN,()=>turn('x',[
    [1.68,.94],[2.48,.94],[2.51,.99],[2.51,1.3],[2.42,1.36],[2.06,1.42],[1.78,2.04],[1.42,2.76],
    [1.09,3.1],[.82,3.15],[.82,3.47],[.38,3.47],[.38,3.0],[.99,3.0],[1.24,2.70],[1.68,1.50]
  ],64),grey,1);
  reg('Plate',metal,()=>turn('x',[[0,.94],[.93,.94],[.93,1.08],[.51,1.08],[.51,1.20],[0,1.20]]),blue,-1);
  reg('Adjuster',metal,()=>turn('x',[
    [0,2.62],[.51,2.62],[.51,2.74],[.93,2.74],[.93,2.89],[.38,2.89],[.38,3.472],[0,3.472]
  ],64),blue,-1);
  // Четыре активных витка с плоскими концами опираются на обе тарелки.
  const turns=Array.from({length:181},(_,i)=>{
    const t=i/180,a=t*10*Math.PI,u=Math.max(0,Math.min(1,(t-.05)/.9));
    return [1.154+1.512*u,.713*Math.cos(a),.713*Math.sin(a)];
  });
  const spring=QXConnections.sweep(turns,.074,0,0,12);
  // Дискретная огранка круглой проволоки может не попасть вершиной
  // на ось X. Выравниваем опорные витки по плоскостям обеих тарелок.
  const pos=spring.attributes.position;
  let left=Infinity,right=-Infinity;
  for(let i=0;i<pos.count;i++){left=Math.min(left,pos.getX(i));right=Math.max(right,pos.getX(i));}
  for(let i=0;i<pos.count;i++)pos.setXYZ(i,1.08+1.66*(pos.getX(i)-left)/(right-left),pos.getY(i),pos.getZ(i));
  const coil=add(new T.Mesh(spring,brass),n2Reg,R);
  Object.assign(coil.userData,{feature:'n2RegulatorSpring',n2Section:true});
  entries.push({mesh:coil,tone:gold,stroke:0});
  reg('Outlet',chromeN,()=>tube('y',-2.94,-2.275,.50,.10,32),blue,1);
  reg('OutletSeal',ceramic,()=>tube('y',-3.04,-2.94,.50,.10,32),ivory,0);
  reg('Relief',chromeN,()=>turn('y',[
    [.09,2.3],[.35,2.3],[.35,2.875],[.20,2.875],[.20,2.58],[.09,2.58]
  ],32),blue,1);
  reg('ReliefSeal',dark,()=>tube('y',2.58,2.875,.195),ink,0);
  reg('ReliefCap',chromeN,()=>turn('y',[[0,2.875],[.25,2.875],[.3,3.125],[0,3.125]]),grey,-1);
  // Штуцеры проходят сквозь чашки. Концы чувствительных элементов
  // представлены глухими капсулами. Стрелочный механизм не моделируется.
  for(const [sg,suffix] of [[1,'HP'],[-1,'LP']]){
    const stub=(a,b,r,bore,n=32)=>tap(sg,a,b,r,0,n).subtract(tap(sg,a-.03,b+.03,bore,0,32));
    reg('Port'+suffix,chromeN,()=>stub(2.275,3.025,.50,.086),null);
    reg('Stem'+suffix,brass,()=>stub(3.025,3.61,.27,.086),null);
    reg('Nut'+suffix,brass,()=>stub(3.10,3.40,.95/Math.sqrt(3),.272,6),null);
    reg('Pickup'+suffix,brass,()=>tap(sg,3.61,3.96,.30,0,32)
      .subtract(tap(sg,3.57,3.82,.086,0,32)),null);
  }
  // Положение чашки относительно местной системы манометра.
  function gauge(sg,at,mat){
    const key='qx148-n2Gauge'+(sg>0?'HP':'LP');
    const body=add(C.mesh(key,()=>turn('x',[
      [0,-.95],[1.82,-.95],[1.9,-.85],[1.95,-.7],[1.95,.418],[1.87,.418],[1.87,-.8],[0,-.8]
    ],72).subtract(tap(sg,-2.08,-1.75,.276,0,32)),mat),n2Reg,[at.x,at.y,at.z]);
    body.userData.feature='n2GaugeCase';
  }
  function openSection(){
    return QXConnections.openGasSection(T,entries,.226);
  }
  function includeAdapter(mesh){
    mesh.userData.n2Section=true;
    entries.push({mesh,tone:grey,stroke:-1});
  }
  return {openSection,gauge,includeAdapter};
};

window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/internals/inlets.js");
