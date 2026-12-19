/* QUADREX-QMS. PKR 251. Состав измерительной головки — по составному виду
   Pfeiffer BG 5155 BEN, раздел 9. Расстановка плат и трассы внутри корпуса учебные. */
QXConnections.gauge=function(parent,pos,rotation,{gMag0:m0,gMag1:m1,gEnd:end,holedPlate}){
  const G=new THREE.Group();G.position.copy(pos);G.quaternion.copy(rotation);G.userData.part='gauge';parent.add(G);
  const {mesh,place,box,panel,pin,wire,rigid,board,tin,gold,carbon,steel,ceramic,copper}=QXConnections.kit(G,'gauge','gauge');
  const disc=(f,y,t,r,holes,c,seg=64)=>{
    const m=holedPlate(r,holes.map(([x,z,r])=>({x,y:-z,r})),t,c,seg);
    m.rotation.x=-Math.PI/2;return place(m,f,[0,y,0]);
  };
  const ring=(f,y,t,ri,ro,c,seg=64)=>pin(f,[0,y,0],[0,y+t,0],ro,c,ri,seg);
  const seal=(x,y,r,d)=>{
    const m=mesh('pkrSeal',new THREE.TorusGeometry(r,d,12,48),0x323535,[x,y,0]);m.rotation.x=Math.PI/2;
  };
  // Магнитный кожух отделён от вакуумной камеры массивом кольцевых полюсов.
  const mag=0x495462;
  ring('pkrChamber',m0,m1-m0-.20,1.78,2.05,steel);
  for(const y of [m0,m1-.27])ring('pkrPole',y,.27,2.055,2.959,tin);
  ring('pkrPermanentMagnet',m0+.27,m1-m0-.54,2.061,2.963,mag);
  ring('pkrBaffle',m0+.05,.13,1.027,1.775,steel);
  ring('pkrCirclip',m0-.07,.12,1.567,1.775,carbon);
  const ax=1.294,b=m1-.20;
  disc('pkrFeedPlate',b,.20,2.05,[[0,0,.515],[ax,0,.376]],steel);
  // Коаксиальный анод в керамике, опорная втулка и уплотнение.
  ring('pkrAlumina',m1-.44,1.003,.082,.511,ceramic,48);
  ring('pkrCenterCollar',m1-.62,.18,.084,.278,tin,32);
  seal(0,m1+.089,.630,.089);
  ring('pkrCompressionRing',m1+.178,.196,.515,.713,tin);
  pin('pkrAnodeTip',[0,m0+.152,0],[0,m0+.343,0],.079,gold);
  pin('pkrIgnitionAid',[0,m0+.343,0],[0,m0+.415,0],.226,tin,0,24);
  pin('pkrAnode',[0,m0+.415,0],[0,m1+.858,0],.079,gold);
  for(const s of [-1,1])box('pkrCathodeTab',[0,m0+.379,.344*s],[.079,.072,.24],tin);
  // Измеритель Пирани. Открытый в камеру канал, два штыря, замкнутая нить.
  const glassTop=m1+.386,prx=[ax-.112,ax+.112];
  pin('pkrPiraniShield',[ax,m0+.492,0],[ax,m1-.196,0],.345,tin,.294,40);
  const glass=holedPlate(.367,[-.112,.112].map(x=>({x,r:.05})),glassTop-m1+.196,ceramic,40);
  glass.rotation.x=-Math.PI/2;place(glass,'pkrPiraniSeal',[ax,m1-.196,0]);
  seal(ax,m1+.063,.434,.063);
  pin('pkrPiraniRetainer',[ax,m1+.126,0],[ax,m1+.267,0],.507,tin,.373,48);
  for(const x of prx)pin('pkrPiraniPost',[x,m1-.607,0],[x,m1+.81,0],.047,tin);
  rigid('pkrPiraniFilament','Опора нити','Обратная опора',
    [[prx[0],m1-.607,0],[prx[0],m0+.693,0],[prx[1],m0+.693,0],[prx[1],m1-.607,0]],.0175,copper,.112);
  // Три винта на тыльном фланце. Контуры головки не проникают в магнит.
  for(let j=0;j<3;j++){
    const a=Math.PI+j*2*Math.PI/3;
    pin('pkrClampCap',[1.61*Math.cos(a),m1,1.61*Math.sin(a)],[1.61*Math.cos(a),m1+.13,1.61*Math.sin(a)],.173,tin,.061,16);
  }
  const ya=m1+1.526,yb=end-.954,t=.144;
  disc('pkrInputBoard',ya,t,2.54,[],board);
  disc('pkrSignalBoard',yb,t,2.474,[],board);
  for(let i=0;i<4;i++){
    const a=Math.PI/4+i*Math.PI/2,x=2.229*Math.cos(a),z=2.229*Math.sin(a);
    pin('pkrStandOff',[x,m1,z],[x,ya,z],.104,gold);
    pin('pkrSpacer',[x,ya+t,z],[x,yb,z],.114,tin);
    pin('pkrScrew',[x,yb+t,z],[x,yb+t+.071,z],.143,steel);
  }
  const landing=(x,y,z)=>pin('pkrTerminal',[x,y,z],[x,y-.051,z],.088,gold);
  landing(0,ya,0);
  wire('pkrAnodeLead','Анод','Входная плата',[[0,m1+.858,0],[0,ya-.051,0]],.068,0xc24a35);
  for(const [i,x] of prx.entries()){
    const x1=ax+(i?.274:-.274);
    landing(x1,ya,0);
    wire('pkrPiraniLead','Нить Пирани · '+(i+1),'Измерительный мост',
      [[x,m1+.81,0],[x,m1+1.02,0],[x1,ya-.24,0],[x1,ya-.051,0]],.042,i?0x4176a1:0xe1e1d4,.092);
  }
  const top=ya+t;
  box('pkrConverter',[-.506,top+.653,-.467],[1.55,1.306,1.49],carbon);
  box('pkrCoil',[-.506,top+1.552,-.467],[1.36,.492,1.38],0xd6a23f);
  box('pkrCoilYoke',[-.506,top+1.866,-.467],[1.45,.136,1.415],carbon);
  for(const x of [.822,1.765]){
    pin('pkrFilterCap',[x,top,-.362],[x,top+1.24,-.362],.404,0x25354d,0,24);
    pin('pkrCapVent',[x,top+1.24,-.362],[x,top+1.279,-.362],.35,tin,0,24);
  }
  box('pkrBridge',[.813,top+.112,.998],[.78,.224,.964],carbon);
  for(let k=0;k<4;k++)for(const x of [.303,1.323])box('pkrBridgePin',[x,top+.043,.67+k*.214],[.24,.086,.108],tin);
  for(let k=0;k<7;k++){
    const x=(k-3)*.246;
    landing(x,yb,1.902);
    pin('pkrHeader',[x,top,1.902],[x,top+.27,1.902],.096,ceramic);
    rigid('pkrBoardLink','Измерительная плата','Выходная плата',
      [[x,top+.27,1.902],[x,yb-.051,1.902]],.038,gold);
  }
  const sy=yb+t;
  for(const s of [-1,1]){
    box('pkrTrimmer',[0,sy+.211,s*1.702],[.568,.422,.595],0x30588e);
    pin('pkrTrimScrew',[0,sy+.422,s*1.702],[0,end-.155,s*1.702],.109,tin);
  }
  box('pkrLogic',[-1.65,sy+.091,-.236],[.81,.182,.928],carbon);
  for(const x of [-2.141,-1.159])for(let k=0;k<4;k++)box('pkrLogicPin',[x,sy+.05,-.575+k*.22],[.171,.10,.091],tin);
  // Две половины GO 6. Канал под контакты в задней стенке и гнездо кабеля сбоку.
  const black=0x252830,rows=[-.375,.375],cols=[-.488,0,.488];
  const contactHoles=rows.flatMap(x=>cols.map(z=>[x,z,.108]));
  panel('gaugeConnectorGO6',1,end+.006,end+.406,[-1.15,-1.15,2.30,2.30],contactHoles,black);
  const y0=end+.406,y1=end+2.00,ostat=end+1.205;
  panel('gaugeSocketGO6WF',1,y0,y0+.23,[-1.05,-1.05,2.1,2.1],contactHoles,carbon);
  box('gaugeSocketGO6WF',[0,y1-.075,0],[2.1,.15,2.1],carbon);
  for(const z of [-.985,.985])box('pkrSocketCheek',[0,(y0+.23+y1-.15)/2,z],[2.1,y1-y0-.38,.13],carbon);
  box('pkrSocketWall',[-.982,(y0+.23+y1-.15)/2,0],[.136,y1-y0-.38,1.84],carbon);
  panel('pkrSocketFace',0,.91,1.05,[-.92,y0+.23,1.84,y1-y0-.38],[[0,ostat,.291]],carbon);
  pin('gaugeCableBoot',[.898,ostat,0],[2.00,ostat,0],.278,black,.167,28);
  const positions=contactHoles.map((_,i)=>[(i%3-1)*.101,ostat+(i<3?.055:-.055),.027]);
  panel('pkrCableInsert',0,.902,1.247,[0,ostat,.159],positions,carbon);
  for(const [i,[z,y]] of positions.entries())pin('pkrInsertContact',[.899,y,z],[1.25,y,z],.024,tin).userData.port=i+1;
  const colors=[0x4c7db1,0xad473b,0xc39145,0x4a916e,0xe5e5db,0x825c9a];
  for(const [i,[x,z]] of contactHoles.entries()){
    const k=i%3,l=i<3?1:-1;
    pin('pkrFeedPad',[x,sy,z],[x,sy+.044,z],.124,gold).userData.port=i+1;
    pin('pkrGO6Pin',[x,sy+.044,z],[x,y0+.221,z],.059,gold).userData.port=i+1;
    pin('pkrGO6Socket',[x,y0,z],[x,y0+.231,z],.103,tin,.065);
    pin('pkrCrimp',[x,y0+.221,z],[x,y0+.414,z],.061,tin).userData.port=i+1;
    const y=ostat+l*.055,zz=(k-1)*.101,h=ostat+(l>0?.278:-.178);
    wire('pkrPlugWire','GO 6 · '+(i+1),'Кабель датчика',
      [[x,y0+.414,z],[x,h,z],[.544,h,z],[.801,y,zz],[.899,y,zz]],.034,colors[i],.094,{strip:.031,core:.018});
  }
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/internals/gauge.js");
