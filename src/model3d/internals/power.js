/* QUADREX-QMS. Внутренние детали термоотсека. Размеры заданы относительно дна
   прибора и плоскостей панелей. Принципиальная компоновка, без заводской разводки. */
QXConnections.lineFilter=function(parent,yB){
  const k=QXConnections.kit(parent,'inletController','lineFilter');
  const {box,mesh,panel,pin,steel,tin,ceramic,carbon}=k;
  const y=yB+1.60,zc=8.9,xc=36.4;
  // Съёмный экран охватывает двухобмоточный дроссель. У каждой шины свой
  // изолированный проход в стенке и своя непрерывная обмотка.
  box('mainsFilter',[xc,yB+.046,zc],[3.4,.092,2.6],steel);
  box('filterCover',[xc,yB+1.954,zc],[3.4,.092,2.6],steel);
  for(const side of [-1,1]){
    const start=xc+1.7*side,back=start-.13*side;
    box('filterWall',[xc,yB+1,zc+1.255*side],[3.14,1.816,.09],steel);
    panel('filterEnd',0,Math.min(start,back),Math.max(start,back),[7.6,yB+.092,2.6,1.816],
      [[8.4,y,.23],[9.4,y,.23]],steel);
    for(const z of [8.4,9.4]){
      panel('filterBushing',0,Math.min(start,back),Math.max(start,back),[z,y,.222],[[z,y,.071,.359]],ceramic);
      box('filterBlade',[start+.05*side,y,z],[.5,.35,.06],tin);
    }
  }
  const ferrite=new THREE.TorusGeometry(.777,.259,14,72);
  ferrite.rotateX(Math.PI/2);
  mesh('filterCore',ferrite,carbon,[xc,yB+.928,zc]);
  for(const side of [-1,1]){
    const z=zc+.5*side;
    const path=[new THREE.Vector3(34.9,y,z),new THREE.Vector3(35.145,y,z)];
    const turns=6;
    for(let j=0;j<=24*turns;j++){
      const t=j/(24*turns),th=.62+(Math.PI-1.24)*t,beta=t*turns*2*Math.PI;
      const r=.777+.346*Math.cos(beta);
      path.push(new THREE.Vector3(xc-r*Math.cos(th),yB+.928+.346*Math.sin(beta)*side,zc+side*r*Math.sin(th)));
    }
    path.push(new THREE.Vector3(37.655,y,z),new THREE.Vector3(37.9,y,z));
    QXConnections.filament(k,'filterWinding','Вход фильтра','Выход фильтра',path,.031,side<0?0xc67e49:0x517493);
    const x=xc+1.276*side;
    box('filterCoreFoot',[x,yB+.293,zc],[.30,.402,.60],ceramic);
    pin('filterClamp',[x,yB+.494,zc],[x,yB+1.37,zc],.087,tin,0,12);
    box('filterBridge',[x-.235*side,yB+1.457,zc],[.749,.174,.352],carbon);
    box('filterSpacer',[x-.499*side,yB+1.2785,zc],[.174,.183,.347],ceramic);
  }
};
// Одна ось на деталь. Ø2,6 мм взят с наружной шпильки, Ø2,76 мм с
// внутренней шайбы. Посадки учебные, резьба показана без винтового профиля.
QXConnections.cabinetPorts=function(front,inside,floor){
  const comZ=10.4,comY=7;
  return {front,inside,comZ,comY,bore:.138,stud:.13,
    earth:{y:floor+1.25,z:11.6},posts:[-1,1].map(s=>({y:comY,z:comZ+s*1.25}))};
};
QXConnections.cabinetEarth=function(parent,{front,inside,earth,stud,bore}){
  const {pin,steel,gold}=QXConnections.kit(parent,'electricalCabinet','earth');
  const pos=x=>[x,earth.y,earth.z];
  const build=(name,x1,x2,r,mat,inner=0,n=48)=>pin(name,pos(x1),pos(x2),r,mat,inner,n);
  // Для посадки по общей окружности пересчитываем радиус в исходную
  // меру шестигранной заготовки. Грани стержня и отверстия совпадают.
  const fit=r=>r*Math.cos(Math.PI/48)/Math.cos(Math.PI/6);
  const nut=.22,washer=.05,af=.55,thread=.129;
  const seat=front-nut,stop=seat-washer;
  build('cabinetEarthStud',front-.75,inside,stud,steel);
  build('cabinetOutsideNut',seat,front,af/Math.sqrt(3),steel,fit(stud),6);
  build('cabinetOutsideWasher',stop,seat,.32,gold,bore);
  build('cabinetClampNut',stop-nut,stop,af/Math.sqrt(3),steel,fit(stud),6);
  const ring=(key,a,b,...args)=>build(key,inside+a,inside+b,...args);
  ring('cabinetEarthPost',0,.186,thread,steel);
  ring('cabinetGroundWasher',0,.052,.308,steel,bore);
  ring('cabinetGroundEyelet',.052,.134,.246,gold,.136);
  ring('cabinetEarthLug',.134,.186,.236,steel,fit(thread),6);
  ring('groundTerminal',.186,.30,thread,steel);
};
QXConnections.rfSupplyPlug=function(parent,pTop){
  const k=QXConnections.kit(parent,'generator','rf');
  const {pin,rigid,panel,tin,gold}=k;
  const holes=[];
  for(const [i,x] of [40.4,40.8].entries()){
    const y=pTop+(i?.5:.3);
    holes.push([x,y,.078]);
    pin('rfSupplyPin',[x,y,9.665],[x,y,10.60],.06,tin);
    pin('rfSupplyPad',[x,pTop,9.475],[x,pTop+.042,9.475],.112,gold);
    rigid('rfSupplyTail','Ввод 24 В','Площадка ВЧ-платы',[[x,y,9.665],[x,y,9.475],[x,pTop+.042,9.475]],.04,tin,.09);
  }
  panel('rfSupplyPlug',2,9.75,10.55,[40,pTop,1.2,.6],holes,0x2c7a3f);
};
// Силовой модуль с тепловой подошвой и четырьмя врезными выводами.
// Внутри условно показаны силовой кристалл, развязка и токоведущие шины.
QXConnections.solidStateRelay=function(parent,yB,T){
  const k=QXConnections.kit(parent,'inletController','relay'),{pin,box,panel,rigid,tin,copper,ceramic,carbon}=k;
  const base=yB+.30;
  box('heaterSolidStateRelay',[43.25,base+.104,-6.15],[5.5,.208,4.5],ceramic);
  box('ssrSubstrate',[43.25,base+.29,-6.15],[5.15,.164,4.16],0x627d74);
  for(const s of [-1,1]){
    box('ssrWall',[43.25,base+1.284,-6.15+s*2.19],[5.5,2.152,.12],carbon);
    box('ssrWall',[43.25+s*2.69,base+1.284,-6.15],[.12,2.152,4.26],carbon);
  }
  const holes=[];
  for(const [i,[x,z]] of Object.values(T).entries()){
    const pos=i%2===0?-5.42:-6.88,inside=i<2?41.742:43.667;
    holes.push([x,z,.152]);
    pin('ssrClampStud',[x,base+1.361,z],[x,base+2.5,z],.138,tin);
    box('ssrContactLand',[inside,base+.435,pos],[.402,.126,.465],copper);
    rigid('ssrContactLead','Винт реле '+(i+1),'Контактная площадка',[
      [x,base+1.361,z],[x,base+.916,z],[inside,base+.916,pos],[inside,base+.498,pos]
    ],i<2?.088:.057,tin,.215);
  }
  box('ssrPowerDie',[41.742,base+.504,-6.15],[.86,.264,.82],0x293641);
  box('ssrIsolator',[43.667,base+.515,-6.15],[.824,.286,.836],0xe4e0cf);
  for(const [x,edge] of [[41.742,.41],[43.667,.418]]){
    for(const s of [-1,1])box('ssrChipTab',[x,base+.414,-6.15+s*(edge+.4975)/2],[.185,.084,.4975-edge],tin);
  }
  panel('ssrCover',1,base+2.36,base+2.5,[40.5,-8.4,5.5,4.5],holes,carbon);
};
// Съёмный кожух электромеханического реле. Контактные ножки опираются на плату.
// Показано одно положение якоря, без расчёта динамики срабатывания.
QXConnections.interlockRelay=function(parent,y,z){
  const k=QXConnections.kit(parent,'inletController','interlock'),{pin,box,panel,rigid,carbon,copper,tin,gold,steel,ceramic}=k;
  box('interlockRelay',[48.6,y+1.448,z],[2.6,.104,1.9],0x3266a6);
  for(const s of [-1,1]){
    box('relayHood',[48.6,y+.773,z+s*.90],[2.6,1.246,.10],0x3266a6);
    box('relayHood',[48.6+s*1.25,y+.773,z],[.10,1.246,1.70],0x3266a6);
  }
  const holes=[];
  for(const s of [-1,1]){
    const X=48.82,Z=z+s*.582,ZX=z+s*.45;
    holes.push([X,Z,.082],[49.504,ZX,.082]);
    pin('relayCoilPost',[X,y,Z],[X,y+.34,Z],.073,gold);
    pin('relayContactPost',[49.504,y,ZX],[49.504,y+.886,ZX],.074,tin);
    pin('relayContactDisc',[49.504,y+.886,ZX],[49.504,y+.961,ZX],.119,gold);
    pin('relayWindingTab',[48.15,y+.37,Z],[48.15,y+.477,Z],.064,tin);
    rigid('relayCoilLead','Вывод реле','Катушка реле',[[X,y+.34,Z],[X,y+.58,Z],[48.15,y+.58,Z],[48.15,y+.477,Z]],.026,copper,.10);
  }
  panel('relayBase',1,y,y+.15,[47.3,z-.95,2.6,1.9],holes,carbon);
  pin('relayCore',[48.15,y+.15,z],[48.15,y+1.075,z],.191,steel);
  pin('relayBobbin',[48.15,y+.15,z],[48.15,y+1.028,z],.25,ceramic,.197,24);
  pin('relayWinding',[48.15,y+.19,z],[48.15,y+.979,z],.518,copper,.263,32);
  box('relayHinge',[48.996,y+.649,z],[.17,.998,.28],steel);
  box('relayArmature',[48.826,y+1.207,z],[1.736,.118,.289],steel);
  box('relayBar',[49.504,y+1.089,z],[.257,.118,1.207],tin);
};

window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/internals/power.js");
