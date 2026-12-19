/* QUADREX-QMS. Сервисные узлы пневмоприводов B.
   Корпуса и ход определены в purchased.js. Под кожухом показан принцип
   передачи движения и обратной связи, без заводской распиновки. */
QXConnections.gateIO=function(g,piston,part){
  const {box,pin,wire,panel,board,steel,tin,carbon,gold,ceramic}=QXConnections.kit(g,part,'gateIO');
  const moving=QXConnections.kit(piston,part,'gateIO');
  moving.pin('gateMagnet',[0,-.118,0],[0,.118,0],2.826,steel,2.732,96);
  moving.pin('gatePistonSeal',[0,-.103,0],[0,.103,0],2.893,carbon,2.83,96);
  pin('gateVentPort',[-3.5,8.566,0],[-2.954,8.566,0],.369,tin,.132,32);
  pin('gateAirBody',[-4.17,8.566,0],[-3.5,8.566,0],.426,steel,.132,32);
  pin('gateAirSocket',[-4.642,8.566,0],[-4.17,8.566,0],.398,carbon,.209,32);
  pin('gateAirCollet',[-4.798,8.566,0],[-4.642,8.566,0],.349,0x347da6,.205,32);
  box('gateSensorBoard',[-3.924,18.3,0],[.102,1.83,2.64],board);
  box('gateSensorLid',[-4.098,18.3,1.445],[.95,1.937,.11],steel);
  const contact=[];
  for(let j=0;j<7;j++){
    const t=j*Math.PI/3,y=18.3+(j?.397:0)*Math.cos(t),z=(j?.397:0)*Math.sin(t);
    contact.push([z,y,.086]);
    pin('gateConnectorPin',[-6.827,y,z],[-6.04,y,z],.069,gold);
    pin('gateSignalTab',[-4.044,y,z],[-3.975,y,z],.113,gold);
    wire('gateSignalLead','Контакт индикатора '+(j+1),'Плата концевиков',
      [[-6.04,y,z],[-4.044,y,z]],.077,[0x355a89,0xbb6347,0xccae5a,0x317b75,0x3e4247,0xa7b6bb,0x733f4a][j],.195,{strip:.095});
  }
  panel('gateConnectorInsert',0,-6.477,-6.064,[0,18.3,.589],contact,ceramic);
  // Пары датчиков у крайних положений поршня, четыре жилы в продольном пазу.
  for(const s of [-1,1]){
    const yc=s<0?9.622:13.8;
    box('gateEndSensor',[-3.456,yc,s*.119],[.067,.331,.232],0x224859);
    for(const z of [s*.063,s*.174]){
      pin('gateSensorTail',[-3.456,yc+.1655,z],[-3.456,yc+.227,z],.035,tin);
      pin('gateSensorPad',[-3.873,17.724,z],[-3.804,17.724,z],.043,gold);
      wire('gateSensorLead',s<0?'Датчик закрытия':'Датчик открытия','Плата индикатора',
        [[-3.456,yc+.227,z],[-3.456,17.724,z],[-3.804,17.724,z]],.024,
        s<0?0x425f93:0xb97936,.116,{strip:.043});
    }
  }
  for(const z of [-.981,.981]){
    box('gateSensorIC',[-4.08,18.3,z],[.21,.709,.383],carbon);
    for(let i=-1;i<=1;i++)for(const d of [-1,1])
      box('gateSensorICLead',[-4.021,18.3+i*.199,z+d*.248],[.092,.087,.113],tin);
  }
};

// Пилот углового клапана шлюза. Порт выходит в полость под поршнем.
QXConnections.pilot=function(g,stem){
  const part='bRoughValve';
  const {pin,mesh,panel,wire,steel,ceramic,copper,gold,tin,carbon}=QXConnections.kit(g,part,'pilot');
  const x=3.351,y=3.46;
  pin('pilotSpool',[x,y,-2.366],[x,y,.285],.221,steel,0,32);
  pin('pilotBobbin',[x,y,-2.172],[x,y,-.14],.314,ceramic,.231,32);
  pin('pilotWinding',[x,y,-2.101],[x,y,-.18],.68,copper,.319,48);
  pin('pilotCoilRim',[x,y,-2.171],[x,y,-2.101],.706,carbon,.323,32);
  pin('pilotCableInsert',[4.267,3.9,1.2],[4.761,3.9,1.2],.247,ceramic,.201,32);
  const contacts=[];
  for(const s of [-1,1]){
    const yc=3.9+s*.092;
    contacts.push([1.2,yc,.063]);
    pin('pilotPin',[4.182,yc,1.2],[4.73,yc,1.2],.058,gold);
    pin('pilotCoilLug',[x,yc,-.18],[x,yc,-.087],.071,tin);
    wire('pilotLead','Колодка пилота','Катушка электроклапана',
      [[4.182,yc,1.2],[x,yc,1.2],[x,yc,-.087]],.053,s<0?0x2c444d:0xb75a39,.221,{strip:.062});
  }
  panel('pilotSocketInsert',0,4.231,4.599,[1.2,3.9,.196],contacts,ceramic);
  pin('pilotInlet',[x,3,2.029],[x,3,2.4],.199,tin,.109,24);
  // До корпуса соседнего затвора 4,74 мм. Угловой штуцер выводит магистраль вправо, в свободный проход.
  pin('pilotAirNut',[x,3,2.4],[x,3,2.453],.211,steel,.109,6);
  const s=Array.from({length:19},(_,i)=>{const a=i*Math.PI/36;
    return new THREE.Vector3(x+.21*(1-Math.cos(a)),3,2.453+.21*Math.sin(a));});
  s.push(new THREE.Vector3(4.367,3,2.663));
  const elbow=mesh('pilotElbow',QXConnections.sweep(s,.136,.092,0,20),tin);
  elbow.userData.closedSweep=true;elbow.userData.bore={outer:.136,inner:.092};
  elbow.userData.centerline=s.map(p=>[p.x,p.y,p.z]);
  pin('pilotAirSocket',[4.367,3,2.663],[4.712,3,2.663],.302,steel,.111,6);
  pin('pilotAirCollet',[4.712,3,2.663],[4.915,3,2.663],.287,0x377ca1,.174,24);
  QXConnections.kit(stem,part,'pilot').pin('pilotSealRing',[0,3.055,0],[0,3.246,0],1.744,carbon,1.725,64);
  pin('pilotShaftSeal',[0,1.706,0],[0,2.397,0],.317,carbon,.304,40);
  // Возвратная пружина сжимается вслед за ходом штока.
  const points=[],L=1.15;
  for(let i=0;i<=144;i++){
    const a=i/144*6*Math.PI;
    points.push(new THREE.Vector3(.998*Math.cos(a),-.032-(L-.064)*i/144,.998*Math.sin(a)));
  }
  const spring=mesh('pilotSpring',QXConnections.sweep(points,.032,0,0,10),tin,[0,4.45,0]);
  spring.userData.restLen=L;spring.userData.closedSweep=true;return spring;
};
// Дозирующий клапан семейства BM. Материалы и состав узла — Swagelok,
// MS-01-23, с. 2, наружные размеры — с. 4. Посадки, ход и профиль гофр
// внутри габарита воссозданы для демонстрации. Изображено открытое положение.
QXConnections.metering=function(g,name){
  const k=QXConnections.kit(g,name,'metering'),{pin,mesh,tin,steel,carbon}=k;
  const s=k.mat(0x8395a8,.72,.32),tip=k.mat(0xd3b77b,.77,.32);
  const turn=(feature,p,mat)=>mesh(name+feature,new THREE.LatheGeometry([...p,p[0]].map(q=>new THREE.Vector2(...q)),56),mat);
  turn('MeteringTip',[[0,-.322],[.018,-.322],[.051,-.11],[.071,-.027],[.117,.118],[.117,.217],[0,.217]],tip);
  turn('BellowsFlange',[[0,.217],[.39,.217],[.39,.299],[.222,.299],[.222,.393],[.155,.458],[.155,2.781],[.206,2.815],[.206,2.881],[0,2.881]],tin);
  // Гофрированный герметичный металл между торцом штока и кольцом крышки.
  const section=[[.323,.299]],N=10;
  for(let i=0;i<N;i++){
    const t=.324+i*.149;
    section.push([.323,t],[.342,t+.018],[.471,t+.048],[.488,t+.065],[.488,t+.086],
      [.471,t+.103],[.342,t+.13],[.323,t+.144]);
  }
  section.push([.323,1.866]);
  turn('Bellows',section.concat(section.slice().reverse().map(([r,h])=>[r+.025,h])).reverse(),s);
  pin(name+'SealRing',[0,1.866,0],[0,1.945,0],.54,tin,.173,48);
  pin(name+'BonnetGasket',[0,1.945,0],[0,2.008,0],.541,tip,.356,48);
  pin(name+'Guide',[0,2.008,0],[0,2.65,0],.342,s,.166,48);
  mesh(name+'Ball',new THREE.SphereGeometry(.147,32,20),steel,[0,3.028,0]);
  for(const side of [-1,1]){
    pin(name+'DrivePin',[side*.265,2.765,0],[side*.265,3.175,0],.047,steel);
    pin(name+'Catch',[side*.265,2.717,0],[side*.265,2.765,0],.073,tip);
  }
  turn('Spindle',[[0,3.175],[.324,3.175],[.324,3.532],[.247,3.532],[.247,6.988],[.328,6.988],[.328,7.156],[.22,7.156],[.22,10.434],[0,10.434]],s);
  pin(name+'BarrelStop',[0,7.156,0],[0,7.592,0],.342,tin,.231,48);
  pin(name+'HandleBush',[0,7.75,0],[0,10.434,0],.278,steel,.225,48);
  const path=[];
  for(let j=0;j<=512;j++){
    const t=j/512,angle=t*32*Math.PI;
    path.push(new THREE.Vector3(.283*Math.cos(angle),3.625+t*3.276,.283*Math.sin(angle)));
  }
  mesh(name+'SpindleThread',QXConnections.sweep(path,.036,0,0,10),tin).userData.closedSweep=true;
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/internals/valves.js");
