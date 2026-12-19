/* QUADREX-QMS. Условная компоновка контроллера в каталожной огибающей TC 110.
   X3 и CAN строятся со стороны разъёмов и со стороны пайки. Проход из статора
   в контроллер не пересекает шахту ротора. Все координаты в осях насоса. */
QXConnections.tc110=function(G,parts,onMesh,holedPlate,tGray,tZinc,tBlack,feedZ){
  const id=parts.body==='turbo'?'drive':'moduleDrive';
  const {mesh,place,box,panel,pin,wire,rigid,board,ceramic,tin,gold,carbon,copper,steel}=
    QXConnections.kit(G,parts.body,id,onMesh);
  const shape=new THREE.Shape(), z0=-10.52;
  shape.moveTo(-2.75,-4.65);
  shape.absarc(-2.4,-4.65,.35,Math.PI,1.5*Math.PI,false);
  shape.lineTo(2.4,-5);shape.absarc(2.4,-4.65,.35,-Math.PI/2,0,false);
  shape.lineTo(2.75,4.65);shape.absarc(2.4,4.65,.35,0,Math.PI/2,false);
  shape.lineTo(-2.4,5);shape.absarc(-2.4,4.65,.35,Math.PI/2,Math.PI,false);
  shape.lineTo(-2.75,4.60);shape.lineTo(-2.55,4.60);shape.lineTo(-2.55,4.76);
  shape.lineTo(2.55,4.76);shape.lineTo(2.55,-4.76);shape.lineTo(-2.55,-4.76);
  shape.lineTo(-2.55,-4.60);shape.lineTo(-2.75,-4.60);shape.closePath();
  const rim=new THREE.ExtrudeGeometry(shape,{depth:3.75,bevelEnabled:false,curveSegments:10});
  rim.rotateX(-Math.PI/2);
  mesh('turboControllerTC110',rim,tGray,[0,5.18,z0]);
  const mounts=[-2.27,2.27].flatMap(x=>[-6.055,-14.985].map(z=>[x,z,.094]));
  const rect=[-2.55,-15.28,5.10,9.52];
  panel('tcBase',1,5.18,5.34,rect,[[0,feedZ,.342]],tGray);
  panel('tcCover',1,8.75,8.93,rect,mounts,tGray);
  const y=7.055, ledZ=[-13.45,-13.95,-14.45];
  panel('tcFace',0,-2.75,-2.55,[-15.12,5.18,9.20,3.75],
    [[-10.35,y,2.65,.87],[-6.95,y,.482],...ledZ.map(z=>[z,y,.13])],tGray);
  const cb=6.01,ct=6.17;
  panel('tcLogicBoard',1,cb,ct,[-2.44,-15.18,4.88,9.32],mounts,board);
  for(const [x,z] of mounts){
    pin('tcSupport',[x,5.34,z],[x,cb,z],.145,steel);
    pin('tcTower',[x,ct,z],[x,8.75,z],.152,steel,.095);
    pin('tcCoverStud',[x,cb,z],[x,8.93,z],.085,tZinc);
    pin('turboControllerCoverSocket',[x,8.93,z],[x,8.95,z],.159,tBlack,.061);
  }
  // Настоящие проходы через металлическую площадку и керамическую вставку.
  const phases=[-.165,0,.165];
  pin('tcDriveFerrule',[0,3.87,feedZ],[0,5.49,feedZ],.337,tZinc,.292,32);
  const bead=holedPlate(.29,phases.map(x=>({x,r:.039})),1.62,ceramic,32);
  bead.rotation.x=-Math.PI/2;place(bead,'tcDriveSeal',[0,3.87,feedZ]);
  phases.forEach((x,i)=>{
    const u=(i-1)*.101;
    pin('tcPhasePin',[x,3.73,feedZ],[x,cb,feedZ],.038,gold);
    wire('turboMotorLead','Статор '+(i+1),'Проходной контакт '+(i+1),
      [[u,1.023,-10.30],[u,1.023,feedZ],[u,2.16,feedZ],[x,3.01,feedZ],[x,3.73,feedZ]],.0315,
      [0xcd613c,0xe4bd54,0x4b85ae][i],.24,{core:.018,strip:.047});
  });
  const dsub=[];
  for(let j=0;j<2;j++)for(let i=0;i<8-j;i++)dsub.push([-10.35+(j?-.83:-.97)+i*.277,y+(j?-.14:.14),.046]);
  panel('turboConnectorX3Flange',0,-2.83,-2.75,[-12.30,y-.625,3.9,1.25],[[-10.35,y,2.55,.80]],tZinc);
  panel('tcX3Carrier',0,-2.83,-2.24,[-11.62,y-.397,2.54,.794],dsub,tBlack);
  // Два ряда впаянных Г-образных выводов. Латунные гнёзда спереди полые.
  const termination=(feature,z,sy,sx,dx,from)=>{
    pin('tcContactPad',[dx,ct,z],[dx,ct+.04,z],.075,gold);
    rigid(feature,from,'Плата управления',[[sx,sy,z],[dx,sy,z],[dx,ct+.04,z]],.032,tin,.125);
  };
  dsub.forEach(([z,sy],i)=>{
    pin('tcX3Contact',[-3.28,sy,z],[-2.892,sy,z],.039,gold,.028);
    pin('tcX3Stem',[-2.892,sy,z],[-2.83,sy,z],.039,tin);
    termination('tcX3Tail',z,sy,-2.83,i<8?-1.33:-1.83,'X3 · '+(i+1));
  });
  const pv=Array.from({length:4},(_,k)=>{
    const a=k*Math.PI/2+Math.PI/4;
    return [-6.95+Math.sin(a)*.25,y+Math.cos(a)*.25,.042];
  });
  panel('turboPvCanFlange',0,-2.81,-2.75,[-7.6,y-.65,1.3,1.3],[[-6.95,y,.488]],tZinc);
  const can=holedPlate(.48,pv.map(([z,sy,r])=>({x:z+6.95,y:sy-y,r})),.97,tBlack,36);
  can.rotation.y=-Math.PI/2;place(can,'turboPvCanInsulator',[-2.24,y,-6.95]);
  pv.forEach(([z,sy],i)=>{
    pin('turboPvCanPin',[-3.33,sy,z],[-3.21,sy,z],.04,tZinc);
    termination('tcCanTail',z,sy,-3.21,sy>y?-1.33:-1.83,'PV.can · '+(i+1));
  });
  for(const z of ledZ){
    pin('tcLedLightPipe',[-2.75,y,z],[-2.32,y,z],.124,ceramic);
    box('tcLedDriver',[-2.15,y,z],[.34,.36,.31],carbon);
    for(const d of [-.08,.08])termination('tcLedTail',z+d,y,-1.98,-1.67,'Индикатор');
  }
  // Силовой мост, накопительные ёмкости, дроссель, цепи управления и разъём отладки.
  const smd=(x,z,w,d,h,feature,color)=>box(feature,[x,ct+h/2,z],[w,h,d],color);
  for(const x of [.14,1.06,1.98]){
    pin('tcCapacitor',[x,ct,-6.94],[x,ct+1.6,-6.94],.405,0x284466,0,24);
    pin('tcCapacitorVent',[x,ct+1.6,-6.94],[x,ct+1.63,-6.94],.357,tin);
  }
  for(const z of [-10.73,-11.78,-12.83]){
    smd(1.78,z,1.04,.91,.12,'tcThermalPad',steel);
    for(const x of [1.51,2.05]){
      box('tcBridge',[x,ct+.235,z],[.45,.23,.65],carbon);
      for(const d of [-.21,0,.21])smd(x<2?1.17:2.39,z+d,.17,.085,.09,'tcBridgePin',tin);
    }
    smd(.69,z,.55,.107,.023,'tcPhaseBus',copper);
    smd(.28,z,.22,.36,.18,'tcSenseResistor',ceramic);
  }
  smd(.18,-9.16,1.24,1.24,.18,'tcProcessor',carbon);
  for(let i=0;i<9;i++)for(const sign of [-1,1]){
    const d=(i-4)*.128;
    smd(.18+sign*.73,-9.16+d,.22,.062,.061,'tcProcessorPin',tin);
    smd(.18+d,-9.16+sign*.73,.062,.22,.061,'tcProcessorPin',tin);
  }
  smd(1.70,-8.24,.97,.46,.21,'tcCrystal',tin);
  smd(-.22,-13.96,1.59,.67,.24,'tcGateDriver',carbon);
  for(let i=0;i<6;i++)for(const z of [-13.52,-14.40])smd(-.82+i*.24,z,.105,.21,.079,'tcGateDriverPin',tin);
  for(let j=0;j<4;j++)for(let i=0;i<2;i++){
    const x=1.31+i*.44,z=-14.76+.262*j;
    smd(x,z,.216,.116,.087,'tcResistor',0xc6a174);
    for(const s of [-1,1])smd(x+s*.138,z,.06,.116,.098,'tcSolderPad',tin);
  }
  for(const [x,z] of [[-.86,-11.16],[-.6,-12.5],[1.73,-9.41]]){
    pin('tcChoke',[x,ct,z],[x,ct+.38,z],.266,carbon);
    pin('tcChokeTurns',[x,ct+.38,z],[x,ct+.65,z],.26,copper,.101);
    pin('tcChokeFerrite',[x,ct+.38,z],[x,ct+.67,z],.099,carbon);
  }
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/internals/tc110.js");
