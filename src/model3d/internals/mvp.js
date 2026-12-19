/* QUADREX-QMS. Съемная коробка MVP 015-2 и вывод концов статора.
   Местные оси те же, что у двигателя. В этой группе нет ни одной вращающейся детали. */
QXConnections.mvp=function(G,red,black,rubber,ax){
  const {mesh,box,pin,wire,rigid,panel,tin,gold,copper,carbon,steel,ceramic}=QXConnections.kit(G,'backing','backing');
  const rc=0xc34430,bc=0x3e69a3,brown=0x784936,grey=0xd5d9da,green=0x9abe48;
  // Кожух. Настоящие вырезы вокруг контактных колодок, углы литые с радиусом 5 мм.
  const cy=13.75;
  panel('pumpTerminalBox',0,-1.80,-1.64,[-2.9,12.6,5.8,2.3],[[.9,cy,.494],[-.9,cy,.428]],red);
  box('pumpTerminalBox',[5.72,cy,0],[.16,2.3,5.8],red);
  panel('pumpTerminalBox',2,-3.40,-3.24,[-1.30,12.6,6.6,2.3],[[2.0,13.6,2.30,1.54]],red);
  panel('pumpTerminalBox',2,3.24,3.40,[-1.30,12.6,6.6,2.3],[[.4,13.7,1.83,1.21]],red);
  for(let i=0;i<4;i++){
    const z=i<2?2.9:-2.9,x=i===0||i===3?5.3:-1.3;
    const s=new THREE.Shape(),a=i*Math.PI/2,b=(i+1)*Math.PI/2;
    s.absarc(x,z,.5,a,b,false);s.absarc(x,z,.34,b,a,true);s.closePath();
    const g=new THREE.ExtrudeGeometry(s,{depth:2.30,bevelEnabled:false,curveSegments:12});
    g.rotateX(Math.PI/2);g.translate(0,14.9,0);mesh('pumpCorner',g,red);
  }
  for(const x of [-1.2,5.2])for(const z of [-2.8,2.8]){
    pin('mvpCoverPillar',[x,12.6,z],[x,14.9,z],.293,red,.118);
    pin('mvpScrewThread',[x,13.96,z],[x,15.25,z],.11,steel);
  }
  const angle=[-2,-1,1,2].map(k=>k*Math.PI/24);
  const radius=3.30+.54*Math.cos(Math.PI/6);
  const exits=angle.map(a=>[5.48,radius*Math.sin(a),.095]);
  panel('mvpMotorGrommet',1,11.71,12.95,[5.31,-1.157,.31,2.314],exits,rubber);
  // Две обмотки, четыре конца. Берём точки с параметрической поверхности тора,
  // а не с окружности статора. Жилы неподвижны при вращении вала.
  box('mvpTerminalRail',[3.57,12.742,0],[1.32,.284,2.684],steel);
  for(let i=0;i<4;i++){
    const [x,z]=exits[i],y=ax+radius*Math.cos(angle[i]),zt=(i-1.5)*.637;
    box('mvpStrip',[3.57,13.192,zt],[1.18,.616,.595],ceramic);
    // Плоская перемычка замыкает пару под шляпками. Для отвёртки оставлено место над винтами.
    box('mvpTerminalLink',[3.57,13.567,zt],[1.018,.134,.322],gold);
    for(const tx of [3.22,3.92]){
      pin('mvpBindingPost',[tx,13.634,zt],[tx,13.65,zt],.149,gold);
      pin('mvpBindingScrew',[tx,13.65,zt],[tx,13.73,zt],.115,tin,0,10);
    }
    wire('mvpStatorLead','Лобовая часть обмотки '+(i+1),'Клемма двигателя '+(i+1),
      [[x,y,z],[x,13.54,z],[5.08,14.25,z],[4.641,14.25,zt],[4.492,13.567,zt],[4.079,13.567,zt]],
      .065,[rc,grey,bc,brown][i],.24,{strip:.092});
  }
  // Сетевой ввод, держатель плавкой вставки, поворотный селектор и контактная группа качающейся клавиши.
  const blades=[1.35,2,2.65].map(x=>[x,x===2?14.05:13.6]);
  panel('mvpApplianceInlet',2,-3.4,-2.64,[.858,12.844,2.284,1.512],
    blades.map(([x,y])=>[x,y,.226,.090]),black);
  for(const [i,[x,y]] of blades.entries())box('mvpBlade',[x,y,-3.005],[.217,.081,1.33],tin).userData.port=2-i;
  // Клавиша показана в положении I. Пары неподвижных контактов замкнуты
  // раздельными пластинами, общая траверса выполнена из изолятора.
  const tabs=[];
  for(const x of [.07,.73])for(const y of [13.43,14.01]){
    tabs.push([x,y,.224,.112]);
    box('mvpSwitchBlade',[x,y,2.44],[.214,.103,.576],tin);
  }
  panel('mvpSwitchBase',2,2.42,2.565,[-.503,13.109,1.806,1.182],tabs,black);
  panel('mvpSwitchWalls',2,2.565,3.4,[-.503,13.109,1.806,1.182],[[.4,13.70,1.642,1.021]],black);
  for(const x of [.07,.73])box('mvpSwitchBridge',[x,13.72,2.774],[.224,.735,.092],gold);
  box('mvpSwitchYoke',[.4,13.72,2.889],[1.02,.218,.138],ceramic);
  pin('mvpSwitchPlunger',[.4,13.72,2.958],[.4,13.72,3.39],.092,carbon);
  pin('mvpSelector',[-1.80,cy,.90],[-.75,cy,.90],.482,carbon,0,28);
  pin('mvpSelectorBack',[-.75,cy,.90],[-.564,cy,.90],.534,ceramic,0,28);
  // У контактного стакана есть донце. Торец колпачка опирается именно на металл.
  const socket=mesh('mvpFuseSleeve',new THREE.LatheGeometry([[0,0],[.417,0],[.417,.583],[.279,.583],[.279,.015],[0,.015],[0,0]]
    .map(t=>new THREE.Vector2(...t)),28),gold,[-1.80,cy,-.9]);
  socket.rotation.z=-Math.PI/2;
  pin('mvpFuseGlass',[-1.22,cy,-.90],[.29,cy,-.90],.246,new THREE.MeshStandardMaterial({
    color:0xb5c3cb,transparent:true,opacity:.33,roughness:.23,depthWrite:false}),.194,28);
  rigid('mvpFuseWire','Колпачок предохранителя 1','Колпачок предохранителя 2',[[-1.22,cy,-.90],[.29,cy,-.90]],.023,tin);
  for(const [a,b] of [[-1.785,-1.22],[.29,.795]])pin('mvpFuseCap',[a,cy,-.90],[b,cy,-.90],.267,tin);
  box('mvpFuseClip',[.526,13.365,-.9],[.337,.236,.293],gold);
  box('mvpCradle',[.526,12.9235,-.9],[.50,.647,.413],black);
  pin('mvpGroundBoss',[3.91,12.52,-2.244],[3.91,12.846,-2.244],.24,steel);
  pin('mvpGroundTerminal',[3.91,12.846,-2.244],[3.91,12.97,-2.244],.176,gold);
  wire('mvpProtectiveBond','Защитный контакт','Опора двигателя',
    [[2,14.05,-2.34],[2,14.05,-1.88],[3.39,13.6,-1.88],[3.91,13.55,-2.244],[3.91,12.97,-2.244]],.055,green,.18);
  wire('mvpFuseLine','Ввод','Держатель вставки',
    [[1.35,13.6,-2.34],[1.35,13.6,-1.747],[-1.364,cy,-1.747],[-1.364,cy,-1.317]],.057,brown,.216);
  wire('mvpSwitchPhase','Держатель вставки','Выключатель',
    [[.536,cy,-.633],[.536,cy,-.255],[.07,cy,.126],[.07,13.43,1.304],[.07,13.43,2.152]],.056,brown,.186);
  wire('mvpSwitchReturn','Ввод','Выключатель',
    [[2.65,13.6,-2.34],[2.65,13.6,-2.097],[2.367,14.118,-1.903],[2.367,14.118,1.548],[.73,13.43,1.548],[.73,13.43,2.152]],.057,bc,.172);
  for(const [i,s] of [-1,1].entries()){
    const x=i?.73:.07,z=.9-s*.20;
    pin('mvpSelectorLug',[-.564,14.04,z],[-.421,14.04,z],.098,tin);
    wire('mvpSelectorSupply','Выключатель','Селектор',
      [[x,14.01,2.152],[x,14.01,z],[-.421,14.04,z]],.053,i?bc:brown,.17);
  }
  for(let i=0;i<4;i++){
    const z=.90+(i-1.5)*.201,zt=(i-1.5)*.637;
    pin('mvpSelectorLug',[-.564,13.469,z],[-.419,13.469,z],.073,tin);
    wire('mvpSelectorTail','Селектор · '+(i+1),'Клемма двигателя '+(i+1),
      [[-.419,13.469,z],[-.232,13.469,z],[.896,12.877,z],[1.536,12.877,zt],
       [2.326,12.877,zt],[2.643,13.567,zt],[3.061,13.567,zt]],.049,[rc,grey,bc,brown][i],.154);
  }
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/internals/mvp.js");
