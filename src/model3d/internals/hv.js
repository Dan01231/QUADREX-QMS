/* QUADREX-QMS, ввод C. Каталожный контур модуля 70 × 30 × 130 мм.
   Внутренняя компоновка учебная. Залитый преобразователь оставлен цельным блоком.
   Номера контактов служат только для различения геометрических трасс. */
QXConnections.mps=function(g,caseM){
  const {box,pin,wire,rigid,panel,board,carbon,tin,gold,ceramic,steel,copper}=QXConnections.kit(g,'cHighVoltage','mps');
  box('hvModuleCover',[0,2.925,0],[6.668,.15,12.668],caseM);
  const pins=[];
  for(let i=0;i<15;i++){
    const top=i<8;
    const x=((top?i:i-8)-(top?3.5:3))*.277;
    const y=1.5+(top?.142:-.142),z=top?-5.074:-5.709;
    pins.push([x,y,.069]);
    pin('hvControlSocket',[x,y,-7.10],[x,y,-6.65],.064,gold,.044);
    pin('hvControlTail',[x,y,-6.65],[x,y,-6.221],.064,tin).userData.port=i+1;
    pin('hvControlPad',[x,.862,z],[x,.917,z],.091,copper).userData.port=i+1;
    rigid('hvControlLink','Контакт D-Sub '+(i+1),'Плата MPS',[[x,y,-6.221],[x,y,z],[x,.917,z]],.041,tin,.16);
  }
  const face=(w,h,cut)=>QXConnections.dSub(0,1.5,w,h,.804,cut);
  const j=panel('hvModuleControlConnector',2,-7.119,-6.23,face(2.552,.804),pins,carbon);
  j.userData.standard='D-Sub 15';
  panel('hvDSubShield',2,-7.135,-6.5,face(2.8,1.05),[face(2.57,.814,true)],tin);
  for(const x of [-1.665,1.665])pin('hvDSubNut',[x,1.5,-7.18],[x,1.5,-6.5],.213,steel,.132,6);
  for(const x of [-2.93,2.93])for(const z of [-5.81,5.81]){
    pin('hvBoardSpacer',[x,.54,z],[x,.702,z],.185,steel);
    pin('hvBoardFix',[x,.862,z],[x,.956,z],.153,tin,0,6);
  }
  box('hvMainBoard',[0,.782,0],[6.324,.16,12.244],board);
  box('hvControlIC',[-.2,.999,-3.34],[1.53,.274,1.049],carbon);
  for(const side of [-1,1])for(let i=0;i<8;i++){
    const x=-.2+(i-3.5)*.183;
    rigid('hvControlICPin','Драйвер','Плата MPS',[[x,1,-3.34+side*.5245],[x,1,-3.34+side*.694],[x,.862,-3.34+side*.694]],.03,tin,.061);
  }
  for(const x of [-2.22,1.96])for(const z of [-4.12,-2.84]){
    pin('hvCapacitor',[x,.862,z],[x,2.206,z],.465,0x233749,0,24);
    pin('hvCapTop',[x,2.206,z],[x,2.225,z],.421,tin,0,24);
  }
  // Залитая часть. Линия от проходного изолятора подходит к торцевой втулке.
  box('hvPottedConverter',[0,1.822,1.701],[5.76,1.92,6.948],0x353e43);
  pin('hvConverterInsulator',[0,1.5,5.175],[0,1.5,5.725],.501,ceramic,.149,32);
  pin('hvConverterPin',[0,1.5,5.175],[0,1.5,5.809],.131,gold);
  pin('hvOutputStud',[0,1.5,6.211],[0,1.5,7.376],.134,gold);
  wire('hvInternalLink','Залитый модуль','Выходная втулка',[[0,1.5,5.809],[0,1.5,6.211]],.129,0xd76641,.18,{core:.069,strip:.035});
  for(const s of [-1,1])for(let n=0;n<3;n++){
    const x=s*(.398+n*.278);
    rigid('hvConverterTail','Плата MPS','Вход залитого блока',[[x,.862,-2.172],[x,1.229,-2.172],[x,1.229,-1.773]],.048,gold,.153);
  }
};
// Монтажная плита, плата ограничения и разъём на задней стенке QX-C-HV.
QXConnections.hvCabinet=function(g,hv,dark,register,floorY){
  const {box,pin,wire,panel,rigid,board,carbon,tin,gold,ceramic,steel,copper}=QXConnections.kit(g,hv,'hv',register);
  const X0=3,X1=16,Z0=-69.5,Z1=-52.5,YB=-7,YT=-1.9,cx=9.5,cz=-61,w=13,d=17;
  const ax=7.3,ay=YB+.122+1.5,base=YB+.12,gx=4.6,gz=-61;
  const holes=[],corners=[],pcbHoles=[];
  for(const x of [ax-3,ax+3])for(const z of [-66.6,-54.6]){
    holes.push([x,z,.151]);
    pin('hvModuleScrew',[x,YB-.004,z],[x,base+.466,z],.117,steel);
    pin('hvModuleScrewHead',[x,YB-.134,z],[x,YB-.004,z],.237,tin,0,6);
  }
  for(const x of [3.4,15.6])for(const z of [-69,-53]){
    corners.push([x,z,.088]);
    pin('hvFoot',[x,floorY,z],[x,YB,z],.25,dark);
    pin('hvCoverColumn',[x,base,z],[x,YT-.12,z],.153,steel,.08);
    pin('hvCoverScrew',[x,YT-.62,z],[x,YT,z],.069,tin);
    pin('hvCoverHead',[x,YT,z],[x,YT+.094,z],.144,tin,0,6);
  }
  panel('hvCabinetFloor',1,YB,base,[X0,Z0,w,d],holes,dark);
  panel('hvCover',1,YT-.12,YT,[X0,Z0,w,d],[[gx,gz,.187],...corners],dark);
  pin('hvCableGland',[gx,YT-.39,gz],[gx,YT+.21,gz],.18,ceramic,.09,32);
  pin('hvGlandNut',[gx,YT,gz],[gx,YT+.16,gz],.29,steel,.23,6);
  pin('hvGlandRetainer',[gx,YT-.306,gz],[gx,YT-.12,gz],.259,carbon,.23,6);
  for(const x of[X0+.06,X1-.06])box('hvSideWall',[x,-4.45,cz],[.12,4.86,d],dark);
  box('hvFrontWall',[cx,-4.45,Z1-.06],[w-.24,4.86,.12],dark);
  panel('hvRearWall',2,Z0,Z0+.12,[X0+.12,base,w-.24,4.86],[[ax,ay,2.876,1.106],...[ax-1.665,ax+1.665].map(x=>[x,ay,.112])],dark);
  // Проходная ответная часть соединяет внешнюю колодку и внутренний разъём.
  const dp=[];
  for(let i=0;i<15;i++){
    const x=ax+((i<8?i:i-8)-(i<8?3.5:3))*.277,y=ay+(i<8?.142:-.142);
    dp.push([x,y,.071]);
    pin('hvThroughSocket',[x,y,-69.89],[x,y,-69.42],.066,gold,.043);
    pin('hvThroughStem',[x,y,-69.42],[x,y,-67.775],.066,tin).userData.port=i+1;
    pin('hvMatingPin',[x,y,-67.775],[x,y,-67.25],.039,gold).userData.port=i+1;
  }
  panel('hvBulkhead',2,-69.898,-67.783,[ax-1.29,ay-.402,2.58,.804],dp,carbon);
  panel('hvThroughShell',2,-69.951,-67.8,[ax-1.41,ay-.516,2.82,1.032],[[ax,ay,2.593,.815]],tin);
  for(const x of [ax-1.665,ax+1.665]){
    pin('hvRetainer',[x,ay,-69.512],[x,ay,-67.464],.099,tin);
    pin('hvFastener',[x,ay,-69.782],[x,ay,-69.512],.206,tin,.09,6);
    pin('hvSpacer',[x,ay,-69.38],[x,ay,-67.78],.193,steel,.111);
  }
  const bx=13.45,bz=-61,y=-6.24;
  for(const x of [bx-1.9,bx+1.9])for(const z of [bz-4.7,bz+4.7]){
    pcbHoles.push([x,z,.077]);
    pin('hvPcbPillar',[x,base,z],[x,-6.59,z],.14,steel);
    pin('hvPcbThread',[x,-6.59,z],[x,-6.51,z],.068,steel);
    pin('hvPcbBolt',[x,-6.51,z],[x,-6.41,z],.141,tin,0,6);
  }
  panel('hvProtectionBoard',1,-6.59,-6.51,[bx-2.15,bz-5,4.3,10],pcbHoles,board);
  for(let i=0;i<=5;i++){
    const z=bz-2.35+i*.7;
    pin('hvResistorPad',[bx,-6.51,z],[bx,-6.468,z],.113,copper);
    pin('hvResistorPost',[bx,-6.468,z],[bx,y-.055,z],.05,tin);
    box('hvTerminal',[bx,y,z],[.11,.11,.097],gold);
    if(i===5)break;
    pin('hvLimitResistor',[bx,y,z+.081],[bx,y,z+.619],.111,ceramic,0,24);
    for(const s of [-1,1]){
      const u=z+.35+s*.213;
      pin('hvResistorBand',[bx,y,u-.021],[bx,y,u+.021],.122,0x9f4736,.114,24);
    }
    pin('hvTinLead',[bx,y,z+.0485],[bx,y,z+.081],.03,tin);
    pin('hvTinLead',[bx,y,z+.619],[bx,y,z+.6515],.03,tin);
  }
  for(const z of [-59.85,-63.35])pin('hvCableLug',[bx,y+.055,z],[bx,-5.899,z],.115,gold);
  wire('hvToProtection','Штырь модуля MPS','Плата ограничения',
    [[ax,ay,-53.224],[ax,ay,-52.918],[bx,ay,-52.918],[bx,ay,-59.85],[bx,-5.899,-59.85]],
    .103,0xcd623a,.49,{core:.052,strip:.098});
  // Разрядная ветвь заканчивается на площадке с креплением к шасси.
  pin('hvBleederResistor',[14.619,y,-63.036],[14.619,y,-58.53],.182,0x8d5445,0,24);
  rigid('hvBleederTail','Контакт цепочки','Разрядная ветвь',
    [[bx+.055,y,-63.35],[14.619,y,-63.35],[14.619,y,-63.036]],.033,tin,.154);
  pin('hvGroundPad',[15.35,-6.51,-57.851],[15.35,-6.418,-57.851],.164,gold);
  rigid('hvChassisLead','Разрядная ветвь','Контакт шасси',
    [[14.619,y,-58.53],[14.619,y,-57.851],[15.35,y,-57.851],[15.35,-6.418,-57.851]],.034,tin,.109);
  // Жила непрерывна от последнего вывода до проходной клеммы головки.
  wire('hvHeadCable','Контакт платы ограничения','Проходной контакт головки C',
    [[bx,-5.899,-63.35],[bx,-2.84,-63.35],[gx,-2.84,-63.35],[gx,-2.84,gz],[gx,0,gz],[1.662,0,gz]],
    .076,0x323c45,.683,{core:.033,strip:.05});
};
// Два сменных контакта за проходным изолятором. При смене режима
// открытый тракт со стороны жидкостного эмиттера сохраняет сквозной просвет.
QXConnections.head=function(parent,part,register,metal,ceramic,apci,esi){
  const C=window.QXCSG;
  const {pin,wire,rigid,place,gold,tin,copper}=QXConnections.kit(parent,part,'nozzle',register);
  pin('cEmitterTube',[0,0,-62],[0,0,-57.5],.025,metal,.0075,48);
  const tube=(feature,z0,z1,r,ri,port,mat)=>{
    const m=C.mesh('qx146-head-'+feature,()=>C.cylinder([0,0,z0],[0,0,z1],r,48)
      .subtract(C.cylinder([0,0,z0-.01],[0,0,z1+.01],ri,48))
      .subtract(C.cylinder(...port,24)),mat);
    m.userData.bore=ri;m.userData.hollowBox=true;return place(m,feature);
  };
  tube('cEmitterCeramic',-61.998,-59.998,.2,.03,[[.013,0,-61],[.246,0,-61],.042],ceramic);
  const a=Math.PI-.7;
  tube('cNozzleShell',-62,-61.153,.3,.21,[[.183*Math.cos(a),.183*Math.sin(a),-61.7],[.335*Math.cos(a),.335*Math.sin(a),-61.7],.088],metal);
  pin('cNozzleSeat',[0,0,-62],[0,0,-61.914],.209,ceramic,.201,48);
  // Цельный штырь в ступенчатом изоляторе с упорным буртом по обе стороны кожуха.
  pin('cHeadFeedPin',[.673,0,-61],[1.662,0,-61],.069,gold);
  const feed=C.mesh('qx146-head-bushing',()=>C.lathe([[.079,.779],[.194,.779],[.194,.866],
    [.276,.866],[.276,.995],[.247,.995],[.247,1.138],[.307,1.138],[.307,1.247],
    [.179,1.247],[.179,1.341],[.239,1.341],[.239,1.41],[.17,1.41],[.17,1.602],[.079,1.602]],40,[0,0,-61],'x'),ceramic);
  feed.userData.hollowBox=true;feed.userData.bore=.079;place(feed,'headFeedInsulator');
  esi.push(pin('esiSleeve',[.224,0,-61],[.612,0,-61],.092,ceramic,.036,24));
  esi.push(rigid('esiContact','Эмиттер ESI','Колодка головки',[[.025,0,-61],[.673,0,-61]],.024,tin));
  // Ответная вставка APCI с токовводом к игле и отдельным испарителем.
  apci.push(pin('apciVaporizer',[0,0,-59.998],[0,0,-58.498],.35,copper,.03,48));
  apci.push(pin('apciVaporizerNose',[0,0,-58.498],[0,0,-58.391],.253,ceramic,.03,40));
  apci.push(pin('apciStandoff',[.607,0,-58.7],[.607,0,-58.001],.163,ceramic,.061,24));
  apci.push(pin('apciNeedleHolder',[.607,0,-58.797],[.607,0,-58],.052,gold));
  apci.push(pin('apciNeedleMount',[.77,0,-58.35],[1.038,0,-58.35],.086,ceramic,0,24));
  const needle=pin('apciCoronaNeedle',[.607,0,-58],[.607,0,-57.224],.012,metal,0,16);
  const lead=wire('apciContact','Колодка головки','Держатель иглы APCI',
    [[.673,0,-61],[.391,0,-61],[.391,0,-60.381],[.607,0,-60.165],[.607,0,-58.797]],
    .06,0xce765e,.128,{core:.029,strip:.066});
  apci.push(lead.lead,lead.sleeve,needle);
  return needle;
};
// Согласованные осевые координаты отверстий камеры, керамических изоляторов
// и контактов линз. Первый ввод обходит опорный хомут со стороны источника.
QXConnections.lenses=[
  {plate:-36.44,port:-35.31},{plate:-33.94,port:-33.94},{plate:-31.44,port:-31.44}
];
QXConnections.optics=function(g,id,register){
  const {pin,rigid,ceramic,steel,gold,tin}=QXConnections.kit(g,id,'optics',register);
  QXConnections.lenses.forEach(({plate,port},i)=>{
    const trace=[[0,1.25,plate]];
    if(plate!==port)trace.push([0,1.448,plate],[0,1.448,port]);
    trace.push([0,1.628,port]);
    rigid('cLensLead','Линза '+(i+1),'Ввод '+(i+1),trace,.039,tin,.091);
    pin('cLensFeedPin',[0,1.628,port],[0,2.826,port],.051,gold);
    pin('cLensCeramic',[0,1.67,port],[0,2.584,port],.158,ceramic,.058,32);
    pin('cLensFerrule',[0,1.774,port],[0,2.029,port],.194,steel,.163,32);
    pin('cLensFeedCollar',[0,2.002,port],[0,2.176,port],.254,steel,.198,24);
    pin('cLensTopCollar',[0,2.176,port],[0,2.326,port],.213,ceramic,.164,24);
    pin('cLensSocket',[0,2.591,port],[0,2.887,port],.096,tin,.056,24);
    pin('cLensPlugPin',[0,2.826,port],[0,2.887,port],.053,gold);
    pin('cLensTip',[0,2.887,port],[0,3.159,port],.097,gold);
    pin('cLensSleeve',[0,2.38,port],[0,3.174,port],.202,0x394c56,.171,24);
    pin('cLensPlugLiner',[0,2.589,port],[0,3.167,port],.166,ceramic,.104,24);
  });
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/internals/hv.js");
