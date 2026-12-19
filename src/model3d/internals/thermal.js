/* QUADREX-QMS. Подогрев ввода A. Патрон, спай термопары и компенсирующая пара
   моделируются в одной системе координат с крышкой испарителя. */
QXConnections.filament=function(kit,feature,from,to,points,r,material){
  const g=QXConnections.sweep(points,r,0,0,10),m=kit.mesh(feature,g,material);
  m.userData.closedSweep=true;
  m.userData.link={from,to,route:points.map(p=>[p.x,p.y,p.z]),radius:r,conductor:r};
  return m;
};
QXConnections.cartridge=function(g,y,z0,z1,mat,holedPlate){
  const k=QXConnections.kit(g,'evaporationFurnace','cartridge');
  const {pin,place,tin,ceramic}=k;
  pin('heaterCan',[0,y,z0+.042],[0,y,z1],.2,mat,.173,48);
  pin('heaterCap',[0,y,z0],[0,y,z0+.042],.2,mat,0,48);
  place(holedPlate(.11,[{x:0,y:-.04,r:.019},{x:0,y:.04,r:.019}],z1-z0-.332,ceramic,24),
    'heaterCore',[0,y,z0+.144]);
  const p=(dy,z)=>new THREE.Vector3(0,y+dy,z);
  // Обратный провод расположен в нижнем канале керамики. Оба вывода на одном торце.
  const pts=[p(-.124,z1-.017),p(-.124,z1-.043),p(-.04,z1-.114),
    p(-.04,z0+.116),p(-.061,z0+.091),p(-.119,z0+.091),p(-.13906,z0+.112)];
  for(let i=0;i<=624;i++){
    const u=i/624,a=-Math.PI/2+39*Math.PI*u;
    pts.push(new THREE.Vector3(.13906*Math.cos(a),y+.13906*Math.sin(a),z0+.165+(z1-z0-.36)*u));
  }
  pts.push(p(.13906,z1-.152),p(.124,z1-.085),p(.124,z1-.017));
  QXConnections.filament(k,'heaterCartridgeWinding','Штырь 1 патрона','Штырь 2 патрона',pts,.0065,mat);
  for(const s of [-1,1])pin('heaterCartridgePin',[0,y+s*.124,z1-.017],[0,y+s*.124,z1+.117],.034,tin);
};
QXConnections.heaterPlug=function(g,{htrY,evapEndIn,evapFrontZ,plugZ0,plugL,qxRRect,sockMat,plugMat}){
  const k=QXConnections.kit(g,'evaporationFurnace','cartridge'),{pin,mesh,gold,tin}=k;
  const end=plugZ0+plugL;
  const block=(hx,hy,r,z0,z1,mat,feature)=>{
    const sh=qxRRect(new THREE.Shape(),0,0,hx,hy,r);
    for(const s of [-1,1])sh.holes.push(new THREE.Path().absarc(0,s*.124,.069,0,Math.PI*2,true));
    mesh(feature,new THREE.ExtrudeGeometry(sh,{depth:z1-z0,bevelEnabled:false,curveSegments:16}),mat,[0,htrY,z0]);
  };
  block(.155,.275,.07,evapEndIn,evapFrontZ+.002,sockMat,'heaterSocket');
  block(.215,.335,.09,evapFrontZ+.002,plugZ0,sockMat,'heaterSocketCollar');
  block(.19,.31,.09,plugZ0,end,plugMat,'heaterPlug');
  for(const s of [-1,1]){
    const y=htrY+.124*s;
    pin('heaterSocketCup',[0,y,evapEndIn+.026],[0,y,evapEndIn+.117],.065,gold,.038,24);
    pin('heaterContact',[0,y,evapEndIn+.117],[0,y,plugZ0+.094],.064,gold,0,24);
    pin('heaterCrimp',[0,y,plugZ0+.094],[0,y,end],.064,tin,0,24);
    pin('heaterWireBoot',[0,y,end],[0,y,end+.096],.112,s<0?0x26292d:0xa8241c,.095,32);
  }
};
QXConnections.thermocouple=function(g,{tcPos,tcR,front,inner,tcBendR,tcBendZ,sleeve,runZ,steel}){
  const k=QXConnections.kit(g,'evaporationFurnace','thermocouple');
  const {pin,mesh,ceramic,tin,copper}=k,x=tcPos.x,y=tcPos.y;
  const v=(a,b,c)=>new THREE.Vector3(a,b,c),beg=inner+.039;
  const path=[v(x,y,beg),v(x,y,tcBendZ)];
  for(let i=1;i<=20;i++){
    const a=i*Math.PI/40;path.push(v(x+tcBendR*(1-Math.cos(a)),y,tcBendZ+tcBendR*Math.sin(a)));
  }
  path.push(v(sleeve+.095,y,runZ));
  const tube=mesh('thermocoupleSheathBend',QXConnections.sweep(path,tcR,.032,0,20),steel);
  tube.userData.closedSweep=true;
  pin('thermocoupleTip',[x,y,inner],[x,y,beg],tcR,steel,0,24);
  pin('thermocoupleGlandShank',[x,y,front-.153],[x,y,front],.068,steel,.051,24);
  pin('thermocoupleGlandBody',[x,y,front],[x,y,front+.102],.115,steel,.059,6);
  pin('thermocoupleNut',[x,y,front+.102],[x,y,front+.195],.098,tin,.056,6);
  pin('thermocoupleTransitionSleeve',[sleeve,y,runZ],[sleeve+.5,y,runZ],.095,steel,.056,32);
  pin('thermocoupleInsulator',[sleeve+.095,y,runZ],[sleeve+.243,y,runZ],.052,ceramic,.038,24);
  pin('thermocoupleShrink',[sleeve+.42,y,runZ],[sleeve+.66,y,runZ],.103,0x2f8f4e,.098,32);
  pin('tcJunction',[x,y,beg],[x,y,beg+.024],.028,tin,0,24);
  for(const s of [-1,1]){
    const pts=path.map(p=>v(p.x,p.y+.014*s,p.z));
    pts[0].z+=.024;
    pts.push(v(sleeve+.212,y+.014*s,runZ),v(sleeve+.293,y+.025*s,runZ),v(sleeve+.341,y+.025*s,runZ));
    QXConnections.filament(k,'tcAlloyLead','Горячий спай','Переходник термопары '+(s<0?1:2),pts,.0084,s<0?tin:copper);
    pin('tcCompensationCrimp',[sleeve+.341,y+.025*s,runZ],[sleeve+.55,y+.025*s,runZ],.019,tin);
  }
  return v(sleeve+.55,y,runZ);
};
/* Вводы PG7, зажимы на DIN-рейке и парный вход термопары. */
QXConnections.thermalEntry=function(parent,{panelFaceX,rpI,glandY,glandZ,black,rubber}){
  return glandZ.map((z,i)=>{
    const {pin,place,tin}=QXConnections.kit(parent,'inletController','thermal',m=>{m.userData.glandPort=i;});
    const sleeve=(f,x0,x1,r,ri,mat,n)=>pin(f,[x0,glandY,z],[x1,glandY,z],r,mat,ri,n||32);
    sleeve('thermalCableGland',panelFaceX-.35,panelFaceX,1.5/Math.sqrt(3),.171,black,6);
    sleeve('thermalCableNut',rpI,rpI+.25,1.5/Math.sqrt(3),.171,black,6);
    sleeve('thermalPassage',panelFaceX,rpI,.582,.117,black);
    // Номинальное сечение манжеты вне пояска. В пределах первых
    // 2 мм гайка поджимает резину к оболочке Ø1,8 либо к заглушке.
    // Радиус поджима — из равенства площадей кольца в гладком профиле.
    // Это форма в сборе, без расчёта напряжений, сжатия и герметичности.
    const wireR=.09,inside=.101,outer=.181,grip=Math.sqrt(outer*outer-inside*inside+wireR*wireR);
    const depth=.65,press=.20,release=.42,n=48;
    const loaded=!window.QXInlets||QXInlets.mode==='A';
    const seat=panelFaceX-.35;
    const turn=(name,profile,mat)=>{
      const ring=new THREE.LatheGeometry(profile.map(a=>new THREE.Vector2(...a)),n);
      const m=new THREE.Mesh(ring,mat);
      m.rotation.z=Math.PI/2;place(m,name,[seat,glandY,z]);return ring;
    };
    const points=[[wireR,0],[grip,0],[grip,press],[outer,release],[outer,depth],
      [inside,depth],[inside,release],[wireR,press],[wireR,0]];
    const seal=turn('thermalCableSeal',points,rubber);
    const cap=turn('thermalCableCap',[[grip,0],[.62,0],[.62,press],[.55,release],
      [.36,.62],[.20,.64],[.19,.64],[.19,release],[grip,press],[grip,0]],black);
    // Неиспользуемый канал перекрыт съёмным вкладышем. Наружный конец
    // выступает на один диаметр. Для A вместо него проходит сам кабель.
    if(!loaded)sleeve('thermalBlankingPlug',seat-depth-2*wireR,seat,wireR,0,0x82bfdb,n);
    // Сопрягаем 48 секторов манжеты с последним прямым участком жгута.
    // Каждые четыре вершины ложатся на одну грань оболочки, включая шов.
    function fitEnd(frame){
      if(!loaded)return;
      const pitch=n/frame.length,attr=seal.attributes.position;
      if(!Number.isInteger(pitch))throw Error('Несовместимый шаг оболочки и манжеты');
      const phase=Math.atan2(frame[0].y,frame[0].z);
      for(let j=0;j<=n;j++){
        const t=(j%pitch)/pitch,a=(j-j%pitch)*2*Math.PI/n,b=a+2*Math.PI/frame.length;
        const x=wireR*((1-t)*Math.sin(a)+t*Math.sin(b));
        const z=wireR*((1-t)*Math.cos(a)+t*Math.cos(b));
        for(const k of [0,points.length-2,points.length-1]){
          const idx=j*points.length+k;
          attr.setXYZ(idx,x,attr.getY(idx),z);
        }
      }
      seal.computeVertexNormals();seal.rotateY(phase);cap.rotateY(phase);
    }
    const inner=rpI+.3;
    for(const s of i===2?[-1,1]:[0]){
      const y=glandY+s*.025;pin('thermalCableFerrule',[inner,y,z],[inner+.093,y,z],s?.019:.057,tin);
    }
    return {x:panelFaceX-.99,y:glandY,z,inner,wireR,fitEnd,role:['heaterMinus','heaterPlus','thermocouple'][i]};
  });
};
QXConnections.thermalBlock=function(g,{yB,cY0,glands}){
  const k=QXConnections.kit(g,'inletController','thermal'),{panel,wire,pin,tin,copper,steel}=k;
  const colors=[0x26292d,0xb3261e,0x2f8f4e],tags=['terminalHeaterMinus','terminalHeaterPlus','terminalThermocouple'];
  const y=yB+2.55;
  glands.forEach(({y:gy,z,inner},i)=>{
    const holes=[];
    for(const s of i===2?[-1,1]:[0]){
      const yc=y+s*.131,r=s?.067:.107;
      holes.push([z,yc,r+.012]);
      pin('thermalBridge',[33.3,yc,z],[38.3,yc,z],r,s<0?tin:copper);
      const p=gy+s*.025,c=inner+.093;
      wire('thermalJumper','Втулка ввода PG7','Зажим DIN',
        [[c,p,z],[c+.152,p,z],[33.181,yc,z],[33.3,yc,z]],s?.021:.048,s<0?0xdedccc:colors[i],.083,{strip:s?.029:.052});
      if(!s)continue;
      const dest=s<0?-.9:.5,offset=s<0?-.189:0,exitX=s<0?39.121:38.846;
      wire('thermalSenseWire','Пара на DIN-рейке','Вход терморегулятора',
        [[38.3,yc,z],[exitX,yc,z],[exitX,yB+4.3+offset,3.20+offset],
         [43.586,cY0+4.87,dest],[44.62,cY0+4.87,dest]],.039,s<0?0xe4ddd1:0x328c51,.256);
    }
    const block=panel(tags[i],0,33.3,38.3,[z-.25,yB+.75,.5,3.77],holes,colors[i]);
    block.userData.electricalBay='thermal';
    for(const x of [34.4,37.2])pin('thermalClampBolt',[x,yB+4.52,z],[x,yB+4.60,z],.15,steel,0,10);
  });
};
/* Оболочка кабеля и непрерывные жилы. У пары типа K плоскость на обоих
   обжимах совпадает с осью Y. Промежуточный поворот задаёт параллельный перенос. */
QXConnections.thermalCable=function(parent,c,mat,samples,{role,wireR,fitEnd}){
  const k=QXConnections.kit(parent,'inletController','harness');
  const therm=role==='thermocouple';
  const pts=c.getPoints(samples),g=QXConnections.sweep(pts,wireR,.062,0,12,fitEnd);
  const sleeve=k.mesh('temperatureControllerCable',g,mat);
  sleeve.userData.closedSweep=true;sleeve.userData.centerline=pts.map(p=>[p.x,p.y,p.z]);
  sleeve.userData.jacketInner=.062;
  sleeve.userData.wireEnds={from:role,to:'PG7'};sleeve.userData.cableRadius=wireR;
  if(!therm){
    const id=role==='heaterMinus'?1:2;
    QXConnections.filament(k,'temperaturePowerCore','Вилка патрона · '+id,'Ввод питания PG7 · '+id,pts,.047,k.copper);
    return;
  }
  const n=pts.length-1,up=new THREE.Vector3(0,1,0);
  let prev=up.clone();
  const normals=pts.map((p,i)=>{
    const tangent=pts[Math.min(i+1,n)].clone().sub(pts[Math.max(0,i-1)]).normalize();
    const normal=prev.clone().addScaledVector(tangent,-prev.dot(tangent)).normalize();
    prev=normal;return {normal,tangent};
  });
  const end=normals[n],twist=Math.atan2(end.tangent.dot(end.normal.clone().cross(up)),end.normal.dot(up));
  for(const s of [-1,1]){
    const line=pts.map((p,i)=>{
      const {normal,tangent}=normals[i],a=i/n*twist;
      return p.clone().addScaledVector(normal,s*.025*Math.cos(a))
        .addScaledVector(tangent.clone().cross(normal),s*.025*Math.sin(a));
    });
    const id=s<0?1:2;
    k.wire('temperaturePairCore','Муфта термопары · '+id,'Ввод термопары PG7 · '+id,line,.019,
      s<0?0xe9e4ce:0x318979,0,{smooth:true,core:.013,strip:.021,conductor:s<0?k.tin:k.copper});
  }
};

// Две секции греющей линии. Обе ветви каждой спирали приходят к одному
// торцу. На дальнем торце жила огибает трубу по дуге с осевым смещением.
QXConnections.traceHeater=function(parent,{sA,sB,tag,roSh,frameAtS,htrMat,bootMat,holedPlate}){
  const k=QXConnections.kit(parent,'transferLine','trace'),{pin,place,wire,ceramic,tin}=k;
  const rear=tag==='Rear',d=rear?1:-1,s0=rear?sB:sA,L=sB-sA;
  const start=frameAtS(s0).p;
  const x=start.x-.38,z=start.z;
  const holes=[{r:.32},...[-1,1].map(s=>({x:-.38,y:s*.179,r:.059}))];
  place(holedPlate(roSh+.05,holes,.1,bootMat,32),'transferBoot'+tag,[start.x,0,z-(rear?.1:0)]);
  const T=.351,alpha=Math.acos(.179/T),nturn=Math.max(2,Math.round((L-.78)/.9));
  const pt=(s,angle,r=T)=>{
    const f=frameAtS(s0-d*s);
    return f.p.clone().addScaledVector(f.n,r*Math.cos(angle)).addScaledVector(f.b,r*Math.sin(angle));
  };
  const paths=[];
  for(const s of [1,-1]){
    const y=.179*s,zc=z-d*.186,chan=rear?'Задняя':'Передняя';
    const angle=s>0?alpha:Math.PI-alpha;
    pin('traceFeedPin',[x,y,zc],[x,y,z+d*.032],.033,tin);
    pin('traceCeramic',[x,y,z-d*.18],[x,y,z+d*.026],.056,ceramic,.036,24);
    wire('traceHarness',chan+' манжета','Колодка обогрева',
      [[x,y,z+d*.032],[x,y,z+d*.129],[-6.941,y,z+d*.129],[-6.941,y,-33.35-d*.923]],
      .046,s>0?0xb95441:0x414957,.29,{core:.024,strip:.043});
    const line=[new THREE.Vector3(x,y,zc),new THREE.Vector3(x,y,z-d*.238),
      new THREE.Vector3(start.x-.357,y,z-d*.304),pt(.338,angle)];
    const span=L-.797,N=nturn*42;
    for(let j=0;j<=N;j++){
      const t=j/N;
      const a=angle+2*Math.PI*nturn*(t-.27*Math.sin(t*2*Math.PI)/(2*Math.PI));
      line.push(pt(.395+span*t,a));
    }
    paths.push(line);
  }
  const pts=paths[0];
  for(let j=1;j<16;j++){
    const a=Math.PI*j/16;
    pts.push(pt(L-.402+.194*Math.sin(a),Math.PI/2-(Math.PI/2-alpha)*Math.cos(a)));
  }
  pts.push(...paths[1].reverse());
  QXConnections.filament(k,'transferHeaterWire'+tag,'Контакт 1 манжеты','Контакт 2 манжеты',pts,.0208,htrMat);
};
QXConnections.traceTerminal=function(parent,z){
  const k=QXConnections.kit(parent,'transferLine','trace');
  const {panel,pin,box,wire,tin,ceramic,steel,carbon,gold}=k;
  // Консоль на торце седла клапана. Зазоры по сторонам оставлены под втулки.
  box('traceBracket',[-7.156,-1.281,z],[1.112,.298,1.724],steel);
  box('traceBracketFoot',[-7.156,-.771,z],[1.112,.722,1.724],steel);
  box('traceTerminalDeck',[-7.156,.43675,z],[1.112,.1335,1.724],steel);
  box('traceTerminalCover',[-6.67,-.02,z],[.14,.78,1.499],carbon);
  const ports=[];
  for(const s of [-1,1])for(const d of [-1,1]){
    const cy=s*.179;
    const zp=z+d*.923,zd=z+d*.333;
    ports.push([zd,cy,.093]);
    pin('traceTerminalPin',[-6.941,cy,zp],[-6.941,cy,z+d*.668],.062,tin);
    pin('traceSocketPin',[-7.999,cy,zd],[-7.339,cy,zd],.085,gold);
    wire('traceConnectorLead','Зажим греющей линии','Контакт разъёма',
      [[-6.941,cy,z+d*.668],[-6.941,cy,zd],[-7.339,cy,zd]],.047,
      s>0?0xb95441:0x414957,.132);
  }
  panel('traceConnector',0,-7.712,-7.394,[z-.75,-.41,1.50,.78],ports,ceramic);
  panel('traceSocketFlange',0,-8.076,-7.712,[z-.749,-.39,1.498,.759],
    [[z,0,1.126,.607]],carbon);
  for(const d of [-1,1]){
    const zp=z+d*.805;
    panel('traceTerminalWall',2,zp-.055,zp+.055,[-7.712,-.41,1.112,.78],
      [-1,1].map(s=>[-6.941,s*.179,.077]),ceramic);
  }
};

// Пневмолиния DH идет от верхней гайки до проходного блока на кронштейне.
// Снаружи остаётся разъём подводящей линии стенда.
QXConnections.valveAir=function(g,x,z){
  const k=QXConnections.kit(g,'transferLine','trace'),{pin,place,mesh,steel,tin,carbon}=k;
  const C=window.QXCSG,x0=-7.156,h=.941,R=1.055,y=9.657;
  const p=(u,v)=>new THREE.Vector3(u,v,z);
  const pts=[p(x,8.002)];
  for(let i=0;i<=24;i++){const a=i*Math.PI/48;pts.push(p(x-R*(1-Math.cos(a)),y+R*Math.sin(a)));}
  for(let i=0;i<=24;i++){const a=i*Math.PI/48;pts.push(p(x0+R*(1-Math.sin(a)),y+R*Math.cos(a)));}
  pts.push(p(x0,1.738));
  const hose=mesh('hotValveAirLine',QXConnections.sweep(pts,.149,.083,0,20),0x415e71);
  hose.userData.bore={inner:.083,outer:.149};hose.userData.centerline=pts.map(p=>[p.x,p.y,p.z]);
  hose.userData.closedSweep=true;
  const b=C.mesh('qx146-air-elbow',()=>C.box([x0,h,z],[.977,.875,.983])
    .subtract(C.cylinder([x0,h-.052,z],[x0,h+.451,z],.114,24))
    .subtract(C.cylinder([x0-.50,h,z],[x0+.052,h,z],.114,24)),steel);
  place(b,'hotValveServiceElbow');
  pin('hotValveUnion',[x0,1.3785,z],[x0,1.738,z],.351,tin,.114,6);
  pin('hotValveTubeNut',[x0,1.738,z],[x0,2.157,z],.333,steel,.184,6);
  pin('hotValveAirSocket',[x0-.4885,h,z],[x0-.975,h,z],.328,carbon,.169,32);
  pin('hotValveAirCollet',[x0-.975,h,z],[x0-1.157,h,z],.283,0x447b94,.166,32);
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/internals/thermal.js");
