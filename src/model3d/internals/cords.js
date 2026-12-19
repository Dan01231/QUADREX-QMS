/* QUADREX-QMS. Учебный разрез питания стенда. Сопрягаемые поверхности
   разъёмов и направления взяты из сборки, внутренние контакты условны.
   Это не монтажная документация и не воспроизведение распиновки IEC. */
QXConnections.cordInlet=function(parent,{acZ:z,acY:y,rpI:x,panelFaceX,cBlack}){
  const k=QXConnections.kit(parent,'electricalCabinet','inletFeed');
  const {pin,box,panel,wire,steel,tin,gold,ceramic,carbon}=k;
  const sockets=[[-.60,0],[0,.45],[.60,0]];
  const bores=sockets.map(([u,v])=>[z+u,y+1.1+v,.115]);
  const face=panelFaceX-.25;
  // Через лицевую рамку и отверстие в стальном тылу проходит одна колодка.
  const drawer=[z,y-1.35,1.41,.86];
  const fl=panel('electricalAcInput',0,face,panelFaceX,[z-1.45,y-2.3,2.9,4.6],[...bores,drawer],cBlack);
  fl.userData.hollowBox=true;
  panel('inletInsulator',0,panelFaceX,x,[z-1.254,y-1.915,2.508,3.83],[...bores,drawer],carbon);
  panel('inputCase',0,x,x+2.068,[z-1.4,y-2.10,2.8,4.2],[[z,y,2.53,3.91]],cBlack);
  panel('inputBack',0,x+2.068,x+2.25,[z-1.4,y-2.10,2.8,4.2],
    [.8,0,-.8].map(dy=>[z,y+dy,.072,.417]),carbon);
  for(const [i,[u,v]] of sockets.entries()){
    const sy=y+1.1+v,sz=z+u;
    const m=pin('standSocketPin',[face,sy,sz],[x+.28,sy,sz],.108,tin,0,24);
    m.userData.port=i;
  }
  for(const dy of [.8,0,-.8])box('acInputBlade',[x+2.415,y+dy,z],[.87,.4,.06],steel).userData.chassis=dy===-.8;
  // Разрез выдвижной кассеты с торцевыми контактами.
  box('fuseDrawer',[face-.10,y-1.35,z],[.20,1,2],carbon);
  box('fuseDrawerGrip',[face-.23,y-1.35,z],[.06,.12,1.2],cBlack);
  box('fuseDrawerStem',[(face+x)/2,y-1.35,z],[x-face,.84,1.382],carbon);
  const fy=y-1.35;
  const glass=k.mat(0x96b4cb,.08,.22);glass.transparent=true;glass.opacity=.25;glass.depthWrite=false;
  for(const [a,b]of [[0,.35],[1.65,2]])pin('standFuseCap',[x+a,fy,z],[x+b,fy,z],.26,gold,0,28);
  pin('standFuseTube',[x+.35,fy,z],[x+1.65,fy,z],.243,glass,.19,28);
  k.rigid('standFuseElement','Колпачок вставки 1','Колпачок вставки 2',[[x+.35,fy,z],[x+1.65,fy,z]],.020,tin);
  for(const dx of [.182,1.81]){
    box('standFuseCradle',[x+dx,fy-.338,z],[.238,.156,.34],gold);
    box('standFuseSupport',[x+dx,(fy-.416+y-1.955)/2,z],[.264,fy-.416-y+1.955,.387],ceramic);
  }
  wire('standFuseIn','Контакт ввода 1','Колпачок вставки 1',
    [[x+.28,y+1.1,z-.6],[x+.51,y+1.1,z-.6],[x+.51,fy+.24,z-.66],[x+.21,fy,z-.56],[x+.21,fy,z-.26]],.041,0x915635,.16);
  wire('standFuseOut','Колпачок вставки 2','Вывод кассеты 1',
    [[x+1.84,fy,z+.26],[x+1.84,fy,z+.88],[x+1.84,y+.8,z+.88],[x+1.72,y+.8,z],[x+1.98,y+.8,z]],.041,0x915635,.16);
  wire('standInputJoin','Контакт ввода 2','Вывод кассеты 2',
    [[x+.28,y+1.1,z+.6],[x+1.34,y+1.1,z+.6],[x+1.34,y,z+.294],[x+1.72,y,z],[x+1.98,y,z]],.041,0x396eab,.174);
  wire('standEarthJoin','Контакт корпуса','Вывод кассеты 3',
    [[x+.28,y+1.55,z],[x+.921,y+1.55,z],[x+.921,y-.8,z-.369],[x+1.72,y-.8,z],[x+1.98,y-.8,z]],.041,0x90b548,.16);
};

QXConnections.pumpOutlet=function(parent,{cIZ1:z,cZ1,cBlack,rpI,cY0}){
  const k=QXConnections.kit(parent,'inletController','pumpCord');
  const {box,panel,steel,ceramic}=k;
  const rows=[[36.4,-6],[37,-5.55],[37.6,-6]],holes=rows.map(([x,y])=>[x,y,.071,.419]);
  panel('pumpOutletBody',2,z-1.3,z,[35.7,-7.1,2.6,2.2],holes,cBlack);
  panel('pumpSocketInsert',2,z,cZ1-.05,[35.87,-6.87,2.26,1.74],holes,ceramic);
  panel('electricalAcOutput',2,cZ1-.05,cZ1+.2,[35.55,-7.15,2.9,2.3],holes,cBlack);
  for(const [i,[x,y]] of rows.entries()){
    const start=z-1.8,end=cZ1+.2;
    const m=box('pumpOutletBlade',[x,y,(start+end)/2],[.06,.4,end-start],steel);
    m.userData.port=i;m.userData.chassis=i===1;
  }
  const cy=cY0+1.25;
  k.wire('pumpCaseBond','Контакт корпуса','Средний контакт розетки',
    [[rpI+.237,cy-.129,11.6],[rpI+.237,cy-.491,11.6],[35.59,cy-.49,11.287],
     [37,cy-.49,11.287],[37,-5.75,11.287]],.04,0x97bb37,.24);
};
// Оба конца ориентированы относительно плоскостей соответствующих гнезд.
// Направление жил переносится вдоль касательной без скачков на изгибах.
QXConnections.cords=function(parent,{cZ1,cabFloorY,acZ,acY,panelFaceX,chamberR,hR,
    bendRoute,cRR,cRRPath,cHole,cBlack,cSteel,metalMat}){
  const V=(...a)=>new THREE.Vector3(...a),X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1);
  const kit=key=>QXConnections.kit(parent,'mainsCable',key);
  const on=(p,u,x,v,y,n,z)=>p.clone().addScaledVector(u,x).addScaledVector(v,y).addScaledVector(n,z);
  const length=2.51,bootL=1.6;
  const rubber=metalMat(0x15171a,{metalness:.04,roughness:.75});
  function connector(id,circuit,p,u,v,rad,step){
    const n=u.clone().cross(v),G=new THREE.Group();G.userData.part='mainsCable';
    G.position.copy(p);G.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u,v,n));parent.add(G);
    const k=QXConnections.kit(G,'mainsCable',circuit);
    const body=(feature,shape,from,depth)=>{
      const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:8});
      return k.mesh(feature,g,cBlack,[0,0,from]);
    };
    const slots=[[-step,0],[0,.45],[step,0]];
    const plug=cRR(2.2,1.75,.22,0,0);
    for(const [x,y]of slots)plug.holes.push(cHole(.119,x,y));
    body(id+'Insert',plug,0,.31);
    const shell=cRR(2.5,2.05,.32,0,0);shell.holes.push(cRRPath(2.23,1.78,.21,0,0));
    const collar=cRR(2.5,2.05,.32,0,0);
    for(const [x,y]of slots)collar.holes.push(cHole(.119,x,y));
    body(id+'Collar',collar,.31,.10);
    body(id,shell,.41,1.966);
    const tail=cRR(2.5,2.05,.32,0,0);tail.holes.push(cHole(rad+.021,0,0));
    body(id+'End',tail,length-.134,.134);
    const points=rad>.26?[[.74,0],[.72,.3],[.6,.7],[.48,1.1],[.4,1.45],[.36,bootL]]:
      [[.64,0],[.62,.3],[.52,.7],[.42,1.1],[.34,1.45],[.30,bootL]];
    const liner=rad+.015;
    const boot=k.mesh(id+'Boot',new THREE.LatheGeometry([...points,[liner,bootL],[liner,0],points[0]]
      .map(t=>new THREE.Vector2(...t)),40),rubber,[0,0,length]);
    boot.rotation.x=Math.PI/2;
    for(const side of [-1,1])k.box(id+'Grip',[side*1.269,0,1.36],[.038,.057,1.538],cBlack);
    for(const [i,[x,y]] of slots.entries()){
      const profile=[[0,0],[.108,0],[.108,.41],[.148,.41],[.148,.658],[0,.658],[0,0]];
      const pin=k.mesh(id+'Contact',new THREE.LatheGeometry(profile.map(q=>new THREE.Vector2(...q)),24),k.gold,[x,y,0]);
      pin.rotation.x=Math.PI/2;pin.userData.port=i;
    }
    const axis=p.clone().addScaledVector(n,length);
    return {u,axis,
      fan(i,end){
        const [x,y]=slots[i],tip=on(p,u,x,v,y,n,.658);
        return QXConnections.route([tip,tip.clone().addScaledVector(n,.32),end.clone().addScaledVector(n,-.573),end],.355);
      }};
  }
  function cable(circuit,feature,r,from,to,corners,radii,names){
    const k=kit(circuit);
    const p=bendRoute([from.axis,...corners,to.axis],radii,Math.max(.20,r*.95));
    const hose=k.mesh(feature,QXConnections.sweep(p,r,r*.868,0,16),rubber);
    Object.assign(hose.userData,{closedSweep:true,cableRadius:r,jacketInner:r*.868,centerline:p.map(q=>[q.x,q.y,q.z]),
      wireEnds:{from:names[0],to:names[1]}});
    const last=p.length-1,frame=[];let total=0,u=from.u.clone();
    for(let i=0;i<=last;i++){
      if(i)total+=p[i-1].distanceTo(p[i]);
      const t=p[Math.min(last,i+1)].clone().sub(p[Math.max(0,i-1)]).normalize();
      u=u.clone().addScaledVector(t,-u.dot(t)).normalize();
      frame.push({u,v:t.clone().cross(u),at:total});
    }
    const twist=Math.atan2(frame[last].v.dot(to.u),frame[last].u.dot(to.u));
    const body=feature==='pumpPowerCord';
    for(const i of [0,1,2]){
      const color=i===1?0x94bc41:(i===0)===body?0x2f6bb9:0x975430;
      const a=(i-1)*r*.38,b=(i===1?.451:-.23)*r;
      const centerline=p.map((q,j)=>{
        const e=frame[j],th=e.at/total*twist,c=Math.cos(th),s=Math.sin(th);
        return q.clone().addScaledVector(e.u,a*c-b*s).addScaledVector(e.v,b*c+a*s);
      });
      const path=from.fan(i,centerline[0]).slice(0,-1).concat(centerline,to.fan(i,centerline[last]).slice(0,-1).reverse());
      const number=i===1?'корпус':(i===0)===body?'2':'1';
      k.wire(feature+'Core',names[0]+' · '+number,names[1]+' · '+number,path,r*.30,color,0,
        {strip:.09,core:r*.183,smooth:true});
    }
  }
  // Монтажная коробка на боковине рамы. Углубление и уплотнённый ввод кабеля
  // остаются видимыми в режиме осмотра после снятия крышки.
  const x0=chamberR*.675-.02,x1=x0+1.8,top=-(chamberR+hR*.35)+.34,
    y0=top-2,ym=top-1,gx=x0+.90,gz=acZ;
  const b=kit('standPower'),shell=metalMat(0x313943,{roughness:.56});
  b.box('standMainsBox',[x0+.058,ym,gz],[.116,2,3],shell);
  for(const s of [-1,1])b.box('standBoxSide',[x0+.958,ym,gz+s*1.439],[1.684,2,.122],shell);
  b.box('standBoxRoof',[x0+.958,top-.057,gz],[1.684,.114,2.756],shell);
  b.panel('standBoxBase',1,y0,y0+.142,[x0+.116,gz-1.378,1.684,2.756],[[gx,gz,.34]],shell);
  const bores=[[gz+.60,ym+.45,.108]];
  for(const dy of [-.74,.74])for(const dz of [-1.235,1.235]){
    const y=ym+dy,z=gz+dz;
    bores.push([z,y,.062]);
    b.pin('standBoxPillar',[x0+.116,y,z],[x1,y,z],.113,shell,.065,20);
    b.pin('standBoxThread',[x1-.415,y,z],[x1+.12,y,z],.054,cSteel);
    b.pin('standBoxHead',[x1+.12,y,z],[x1+.16,y,z],.09,cSteel);
  }
  b.panel('standBoxCover',0,x1,x1+.12,[gz-1.55,y0-.05,3.1,2.1],bores,shell);
  const led=new THREE.MeshStandardMaterial({color:0x329773,metalness:.1,roughness:.3,emissive:0x126d5b});
  b.pin('standIndicator',[x1-.25,ym+.45,gz+.60],[x1+.125,ym+.45,gz+.6],.101,led);
  const hex=new THREE.Shape();
  for(let j=0;j<6;j++){
    const a=j*Math.PI/3;
    hex[j?'lineTo':'moveTo'](.853*Math.cos(a),.853*Math.sin(a));
  }
  hex.closePath();hex.holes.push(cHole(.344,0,0));
  const nut=b.mesh('standGland',new THREE.ExtrudeGeometry(hex,{depth:.30,curveSegments:16,bevelEnabled:false}),cBlack,[gx,y0,gz]);
  nut.rotation.x=Math.PI/2;
  const skirt=b.mesh('standGlandBoot',new THREE.LatheGeometry([[.7,0],[.7,.16],[.64,.32],[.50,.46],
    [.36,.56],[.337,.58],[.30,.58],[.30,0],[.70,0]].map(a=>new THREE.Vector2(...a)),40),cBlack,[gx,y0-.30,gz]);
  skirt.rotation.z=Math.PI;
  b.pin('standBoxFerrule',[gx,y0-.30,gz],[gx,y0+.142,gz],.329,b.ceramic,.292,28);
  b.pin('standBoxSeat',[gx,y0+.142,gz],[gx,y0+.18,gz],.438,b.ceramic,.296,28);
  b.box('standJunctionBoard',[x0+.76,y0+1.488,gz],[.222,.744,2.17],b.board);
  b.box('standBoardBack',[x0+.3825,y0+1.488,gz],[.533,.626,2.01],b.carbon);
  const vss=[];
  for(const [i,z] of [gz-.698,gz,gz+.698].entries()){
    b.box('standTerminalBlock',[x0+.977,y0+1.35,z],[.212,.466,.466],b.ceramic);
    const m=b.pin('standTerminalPost',[gx,y0+.991,z],[gx,y0+1.117,z],.103,b.gold);
    m.userData.port=i;
    b.pin('standTerminalButton',[x0+1.083,y0+1.35,z],[x0+1.135,y0+1.35,z],.118,b.tin);
    vss.push(V(gx,y0+.991,z));
  }
  for(const i of [-1,1]){
    const z=gz+.60+i*.049;
    b.pin('standIndicatorPost',[x1-.421,ym+.45,z],[x1-.25,ym+.45,z],.021,b.tin);
    const p=V(x0+.871,y0+1.724,gz+.42+i*.113);
    b.wire('standLampLead','Плата коробки','Индикатор стенда '+(i===1?'2':'1'),
      [p,V(x0+1.132,p.y,p.z),V(x1-.529,ym+.45,z),V(x1-.421,ym+.45,z)],.027,i===1?0xe3e2dc:0xbb4638,.106);
  }
  const jb={axis:V(gx,y0+.158,gz),u:Z,fan:(i,end)=>{
    const pin=vss[i];
    return QXConnections.route([pin,pin.clone().addScaledVector(Y,-.147),end.clone().addScaledVector(Y,.156),end],.141);
  }};
  const r=.28,fy=cabFloorY+r+.01,stand=connector('mainsPlugC13','standPower',V(panelFaceX-.25,acY+1.1,gz),Z,Y,r,.60);
  const drop=stand.axis.x-bootL-2;
  cable('standPower','standMainsCable',r,stand,jb,[V(drop,stand.axis.y,gz),V(drop,fy,gz),V(gx,fy,gz)],
    [1.6,1.6,1.45],['Вилка шкафа','Коробка стенда']);
  const ox=37,oy=-6,pr=.238,fp=cabFloorY+pr+.01;
  const port=connector('pumpCordPlugC14','pumpCord',V(ox,oy,cZ1+.20),X,Y,pr,.6);
  const at=V(...(window.QXBackingPump?.c14||[ox,4.78,28.3]));
  const rotated=window.QXBackingPump?.c14Dir?.[0]>.5;
  const pump=connector('pumpPlugC13','pumpCord',at,rotated?Z.clone().negate():X.clone().negate(),Y,pr,.65);
  const za=port.axis.z+bootL+.4+1.3;
  const knees=[V(ox,oy,za),V(ox,fp,za)];
  if(rotated){
    const x=pump.axis.x+bootL+.4+1.4;
    bushingClamp([at.x+1.3,at.y+1.085,at.z],[2.6,.12,3.2]);
    knees.push(V(ox,fp,at.z),V(x,fp,at.z),V(x,at.y,at.z));
  }else{
    const z=pump.axis.z-bootL-.4-1.4;
    bushingClamp([at.x,at.y+1.085,at.z-1.3],[3.2,.12,2.6]);
    knees.push(V(at.x,fp,z),V(at.x,at.y,z));
  }
  function bushingClamp(at,size){kit('pumpCord').box('pumpPlugLockingPlate',at,size,cSteel)}
  cable('pumpCord','pumpPowerCord',pr,port,pump,knees,knees.map((_,i)=>i<2?1.3:1.4),['Вилка розетки шкафа','Вилка насоса']);
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/internals/cords.js");

