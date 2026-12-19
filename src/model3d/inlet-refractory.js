/* Vacuum laser-ablation cell. All dimensions are scene units (10 mm).
   z = 0 at the exposed target face, +z points at the EI source. */
function QXBuildRefractory(ctx) {
  const {THREE:T, root, capiZ, sourceZ, detectorZ, floorY, info} = ctx;
  const G = window.QXCSG, z0 = capiZ - 7.6;
  const nodes = [], inventory = [], optical = [], neutrals = [], ions = [];
  const cell = new T.Group();
  cell.position.z = z0;
  root.add(cell);
  function metal(color, roughness, metalness = .75) {
    const material = new T.MeshStandardMaterial({color, roughness, metalness, envMap:ctx.studioEnvMap||null, side:T.DoubleSide});
    // Support and grip use a uniform satin finish. Only the steel sidewalls have
    // fine grain, attenuated at grazing angles and below the pixel footprint.
    if(color!==0xb1bdc4)return material;
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec3 qxSurface;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nqxSurface=position;');
      shader.fragmentShader = 'varying vec3 qxSurface;\n' + shader.fragmentShader.replace('#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nfloat s=qxSurface.y*257.0+qxSurface.z*21.1+qxSurface.x*4.2; float grain=sin(s+0.6*sin(s*0.19))*sin(s*.317); float footprint=fwidth(s); float sidewall=1.0-smoothstep(.94,.999,abs(normalize(cross(dFdx(qxSurface),dFdy(qxSurface))).y)); roughnessFactor=clamp(roughnessFactor+0.018*grain*sidewall*(1.0-smoothstep(.4,2.0,footprint)),.05,1.0);');
    };
    material.extensions = {derivatives:true};
    return material;
  }
  const steel = metal(0xb1bdc4,.36), dark = metal(0x475762,.45), grip = metal(0x667a84,.52);
  const ceramic = new T.MeshStandardMaterial({color:0xe3d6bb,roughness:.84});
  const silica = new T.MeshStandardMaterial({color:0x91dfef,metalness:.1,roughness:.12,transparent:true,opacity:.45});
  const holder = new T.Group(), lid = new T.Group(), bolts = new T.Group();
  holder.rotation.y = -Math.PI / 4;
  cell.add(holder,lid);
  lid.add(bolts);
  const definitions = {
    dCell:['Камера абляции','Проектный корпус из стали с тремя сообщающимися отверстиями. Ячейка и источник EI откачиваются вместе.'],
    dSeal:['Уплотнения и крепёж','Эластомерное кольцо в торцевой канавке, съёмная крышка и четыре невыпадающих винта.'],
    dSeat:['Паз держателя мишени','Керамическое основание, задняя опора, направляющие и нижний упор задают положение плоской мишени.'],
    dTarget:['Твёрдая мишень','Сменный купон 8 × 8 × 1 мм. Образец устанавливают сверху, подготовленным участком к оптическому окну.'],
    dOptics:['Боковое оптическое окно','Герметичное окно с оправой и закрытым подводом излучения от внешней оптики.'],
    dTransfer:['Отбор нейтральной фракции','Прямой полый переход к капилляру источника EI. Оседание, ионный выход и состав факела требуют измерений.'],
    dStand:['Опора ячейки','Нагрузка от камеры передаётся через траверсу на стойки и опорные подошвы.']
  };
  Object.entries(definitions).forEach(([id,[title,desc]])=>{info[id]={title,desc};});
  function add(id,feature,geometry,material,position,parent=cell) {
    const mesh=new T.Mesh(geometry,material);
    mesh.userData={part:id,bomId:id,inletModule:'D',feature,componentId:'QX-D-'+String(nodes.length+1).padStart(3,'0'),componentText:info[id].desc};
    mesh.position.set(...position); parent.add(mesh); nodes.push(mesh);
    return mesh;
  }
  function box(id,feature,dimensions,position,mat,parent) {
    return add(id,feature,new T.BoxGeometry(...dimensions),mat,position,parent);
  }
  function revolve(id,feature,profile,axis,material,position,segments=48) {
    const geom=G.geometry('refractory-'+feature,()=>G.lathe(profile,segments,[0,0,0],axis));
    return add(id,feature,geom,material,position);
  }
  const screws=[[-1.52,-1.52],[1.52,-1.52],[-1.52,1.52],[1.52,1.52]];
  const top=1.65, bottom=-1.65, bore=1.25, floor=-1.36;
  const body=add('dCell','cellBody',G.geometry('refractory-chamber-pins',()=>{
    let b=G.prism([[-1.82,-1.65],[1.82,-1.65],[1.9,-1.57],[1.9,1.57],[1.82,1.65],[-1.82,1.65],[-1.9,1.57],[-1.9,-1.57]],-1.9,1.9)
      .subtract(G.cylinder([0,floor,0],[0,top+.01,0],bore,72))
      .subtract(G.cylinder([-1.91,0,0],[0,0,0],.58,48))
      .subtract(G.cylinder([0,0,0],[0,0,1.91],.32,40))
      .subtract(G.lathe([[1.35,top-.082],[1.51,top-.082],[1.51,top+.01],[1.35,top+.01]],72));
    for(const [x,z] of screws)b=b.subtract(G.cylinder([x,top-.66,z],[x,top+.01,z],.15,20));
    // Два глухих установочных отверстия в дне. Координаты перенесены из
    // системы держателя, повернутой относительно камеры на −45°.
    for(const s of [-1,1]){
      const x=(.37*s+.1)*Math.SQRT1_2,z=(.37*s-.1)*Math.SQRT1_2;
      b=b.subtract(G.cylinder([x,floor-.156,z],[x,floor+.01,z],.075,24));
    }
    return b;
  }),steel,[0,0,0]);
  const lidMesh=add('dSeal','loadLid',G.geometry('refractory-lid',()=>{
    let b=G.prism([[-1.82,0],[1.82,0],[1.9,.08],[1.9,.30],[1.82,.38],[-1.82,.38],[-1.9,.30],[-1.9,.08]],-1.9,1.9);
    for(const [x,z] of screws)b=b.subtract(G.cylinder([x,-.01,z],[x,.39,z],.17,20));
    return b;
  }),steel,[0,top,0],lid);

  const gasket=add('dSeal','lidSeal',new T.TorusGeometry(1.43,.064,12,80),dark,[0,top-.041,0]);
  gasket.rotation.x=Math.PI/2; gasket.scale.z=.041/.064;
  for(const [x,z] of screws) {
    add('dSeal','captiveStem',new T.CylinderGeometry(.14,.14,.92,24),steel,[x,top-.08,z],bolts);
    // The serrations form the knob's single machined outer profile.
    const contour=new T.Shape();
    for(let i=0;i<56;i++){
      const a=2*Math.PI*i/56,r=(i%4===1||i%4===2)?.28:.248;
      const x=r*Math.cos(a),y=r*Math.sin(a);
      if(i===0)contour.moveTo(x,y);else contour.lineTo(x,y);
    }
    contour.closePath();
    const geom=new T.ExtrudeGeometry(contour,{depth:.26,bevelEnabled:false});
    geom.rotateX(-Math.PI/2);
    const head=add('dSeal','captiveKnob',geom,grip,[x,top+.38,z],bolts);

  }
  // Welded terminal joins the tube OD and bore at the capillary end plane.
  const terminalR=ctx.srcCapiR??.4602,terminalBore=terminalR-(ctx.srcCapiWall??.13806);
  // The weld and the nipple form one continuous turned profile. The outer lip
  // overlaps the axial seam while clearing the mating capillary by 0.08 mm.
  revolve('dTransfer','vaporDuct',[
    [.32,1.9],[.52,1.9],[.52,2.18],[.44,2.3],[.44,6.95],[terminalR,7.1],
    [terminalR,7.51],[terminalR+.027,7.55],[terminalR+.04,7.60],
    [terminalR+.026,7.65],[terminalR+.008,7.69],[terminalR+.008,7.60],
    [terminalBore,7.60],[.32,7.1]
  ],'z',steel,[0,0,0]);
  // Brazed optical cartridge: silica lies on an annular shoulder.
  revolve('dOptics','windowSeat',[[.58,-1.9],[.81,-1.9],[.81,-2.13],[.91,-2.18],[.91,-2.43],[.73,-2.43],[.73,-2.25],[.58,-2.25]],'x',steel,[0,0,0]);
  const pane=add('dOptics','silicaWindow',new T.CylinderGeometry(.72,.72,.18,64),silica,[-2.34,0,0]);
  pane.rotation.z=Math.PI/2;
  revolve('dOptics','windowRetainer',[[.60,-2.43],[.91,-2.43],[.91,-2.57],[.82,-2.64],[.60,-2.64]],'x',dark,[0,0,0]);
  revolve('dOptics','beamEnclosure',[[.60,-2.64],[.77,-2.64],[.77,-3.92],[.86,-4.02],[.86,-4.23],[.60,-4.23],
    [.60,-3.698],[.537,-3.698],[.537,-3.634],[.60,-3.634],
    [.60,-2.972],[.537,-2.972],[.537,-2.908],[.60,-2.908]],'x',dark,[0,0,0]);
  // Стык кварца с оправой и центрирующие кольца закрытого подвода.
  revolve('dOptics','windowBraze',[[.721,-2.426],[.729,-2.426],[.729,-2.254],[.721,-2.254]],'x',metal(0xc38e56,.35),[0,0,0],96);
  for(const x of [-3.784,-3.058]){
    revolve('dOptics','opticSleeve',[[.523,-.086],[.592,-.086],[.592,.086],[.523,.086],[.491,.021],[.491,-.021]],'x',steel,[x,0,0],72);

  }
  add('dSeat','lowerStop',G.geometry('refractory-stop-pins',()=>{
    let base=G.box([0,0,0],[1.14,.95,.42]);
    for(const s of [-1,1])base=base.subtract(G.cylinder([s*.37,-.49,0],[s*.37,-.18,0],.075,24));
    return base;
  }),ceramic,[0,floor+.475,-.10],holder);
  for(const s of [-1,1])add('dSeat','holderLocatingPin',new T.CylinderGeometry(.071,.071,.43,24),steel,[s*.37,floor+.065,-.10],holder);
  box('dSeat','backFace',[1.14,1.16,.24],[0,.17,-.23],ceramic,holder);
  for(const s of [-1,1]){
    box('dSeat','railWeb',[.14,1.06,.18],[s*.48,.12,-.02],steel,holder);
    box('dSeat','railLip',[.238,1.06,.08],[s*.431,.12,.11],steel,holder);
    // Задняя опора и краевые пружины оставляют центральную часть образца открытой.
    box('dSeat','seatShim',[.12,.73,.01],[s*.301,.01,-.105],grip,holder);
    const spring=new T.Shape();
    spring.moveTo(-.29,-.07);spring.lineTo(-.191,-.07);
    spring.quadraticCurveTo(.05,.045,.298,-.07);spring.lineTo(.398,-.07);spring.lineTo(.398,-.058);
    spring.lineTo(.300,-.058);spring.quadraticCurveTo(.05,.058,-.193,-.058);
    spring.lineTo(-.29,-.058);spring.closePath();
    const strip=new T.ExtrudeGeometry(spring,{depth:.066,bevelEnabled:false,curveSegments:20});
    strip.rotateZ(Math.PI/2);strip.rotateY(-Math.PI/2);
    add('dSeat','holderSpring',strip,metal(0xc79d63,.38),[s*.36+.033,0,0],holder);
  }
  const sampleColor=()=>({au_ionization:0xc99a45,c_ionization:0x514d4b,cu_tio2_overlap:0xac7657})[typeof currentKey==='undefined'?'':currentKey]||0x9e9a92;
  const target=add('dTarget','targetCoupon',new T.BoxGeometry(.8,.8,.1),
    metal(sampleColor(),.6),[0,-.01,-.05],holder);

  // Independent floor support at the cell; no load on the narrow inlet tube.
  // Four contact pads carry the chamber. Avoid coincident faces on the underside.
  const supportTop=bottom-.02;
  box('dStand','crossbar',[9.0,.32,2.6],[0,supportTop-.16,0],dark);
  for(const x of [-1.45,1.45])for(const z of [-.9,.9])
    add('dStand','bearingPad',new T.CylinderGeometry(.14,.14,bottom-supportTop,40,1,true),grip,[x,(bottom+supportTop)/2,z]);
  for(const x of [-4.12,4.12]) {
    const y1=supportTop-.32, y2=floorY+.24;
    box('dStand','post',[.48,y1-y2,.75],[x,(y1+y2)/2,0],grip);
    box('dStand','foot',[1.2,.24,2],[x,floorY+.12,0],dark);
  }
  const blockedParts=[body];
  for(const n of [body,lidMesh]) {
    Object.assign(n.userData,{vacuumEnvelope:true,moduleEnvelope:true,envelopeBaseVisible:true});
    const original=n.material; n.material=original.clone(); n.material.onBeforeCompile=original.onBeforeCompile;
  }
  function tracer(group,color,size) {
    const m=new T.Mesh(new T.SphereGeometry(size,10,8),new T.MeshBasicMaterial({color,depthTest:false,depthWrite:false}));
    m.userData.visualOnly=true;m.raycast=()=>{};m.renderOrder=1003;m.visible=false;cell.add(m);group.push(m);
  }
  for(let i=0;i<7;i++){tracer(optical,0xda79ff,.07);tracer(neutrals,0xfeb95b,.08);tracer(ions,0x68d5ff,.10);}
  const captions=[
    'Подготовка. Вся соединённая система разгерметизирована, оптический источник отключён.',
    '1 / 6. Освободите винты, поднимите и отведите крышку загрузочной камеры.',
    '2 / 6. Опустите твёрдую мишень сверху по направляющим до керамического упора.',
    '3 / 6. Установите крышку на кольцевое уплотнение и затяните винты.',
    '4 / 6. Откачайте общую систему. Переход к анализу предполагает подтверждённый рабочий вакуум.',
    '5 / 6. Луч через боковое окно попадает на мишень. В вакууме образуется факел продуктов абляции.',
    '6 / 6. Янтарные точки — отобранные нейтралы до EI. Голубые — ионы, проходящие масс-фильтр.'
  ];
  const state={t:-1,phase:'IDLE',fault:null,step:0,hvOn:false,gateOpen:false};
  const ease=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);};
  const backups=new Map();
  function cutaway(on) {
    for(const n of blockedParts){
      if(on&&!backups.has(n)){backups.set(n,n.material);n.material=n.material.clone();n.material.transparent=true;n.material.opacity=.16;n.material.depthWrite=false;}
      else if(!on&&backups.has(n)){n.material.dispose();n.material=backups.get(n);backups.delete(n);}
    }
    if(!on)window._qx3d?.applyEnvelope?.();
  }
  function animate(t){
    // Lift the captive screws and the cover BEFORE bringing the coupon through the loading aperture.
    const up=ease((t-.8)/1.0)-ease((t-8.8)/1.0), aside=ease((t-1.8)/1.25)-ease((t-7.55)/1.25);
    bolts.position.y=.575*(ease(t/.8)-ease((t-9.8)/.8));
    lid.position.set(4.5*aside,1.0*up,0);
    const sealHeight=.041+Math.min(.023,up*.5);
    gasket.scale.z=sealHeight/.064;
    gasket.position.y=top-.082+sealHeight;
    target.position.y=-.01+3.95*(1-ease((t-4.4)/2.2));
    target.visible=t>=3.08;

    state.step=t<3.12?1:t<7.55?2:t<10.65?3:t<13.65?4:t<17.2?5:6;
    state.phase=['IDLE','OPEN','LOAD','SEAL','PUMP','ABLATE','TRANSFER'][state.step];

    state.hvOn=state.step>=5;
    for(const [i,m] of optical.entries()){m.visible=state.step>=5;if(m.visible)m.position.set(-4.22+4.22*((t*1.3+i/7)%1),0,0);}
    for(const [i,m] of neutrals.entries()){m.visible=state.step===6;if(m.visible)m.position.set(0,0,(sourceZ-z0)*((t*.4+i/7)%1));}
    for(const [i,m] of ions.entries()){m.visible=state.step===6&&t>=18;if(m.visible)m.position.set(0,0,sourceZ-z0+(detectorZ-sourceZ)*((t*.2+i/7)%1));}
  }
  cell.updateMatrixWorld(true);
  for(const n of nodes){const id=n.userData.part, sz=new T.Box3().setFromObject(n).getSize(new T.Vector3());inventory.push({id:n.userData.componentId,mode:'D',title:info[id].title,spec:info[id].desc,kind:'Проектная деталь',sizeMm:[sz.x,sz.y,sz.z].map(v=>+(v*10).toFixed(3)),visible:true});}
  const focusCell=()=>window._qx3d?.setCamera?.({rotY:-.82,rotX:.53,dist:14,target:[.65,.8,z0],snap:true,noWall:true,settleMs:1400});
  const api={focusCell,nodes,inventory,state,rotors:[],arrows:[...neutrals,...ions],motion:{speed:0,angle:0},
    start(){this.stop();state.t=0;state.fault=null;cutaway(true);animate(0);this.updateCaption();window.QXInlets.cycle=this;return true;},
    stop(){state.t=-1;state.phase='IDLE';state.step=0;state.fault=null;state.hvOn=false;lid.position.set(0,0,0);gasket.scale.z=.041/.064;gasket.position.y=top-.041;bolts.position.y=0;target.position.y=-.01;target.visible=true;for(const m of [...optical,...neutrals,...ions])m.visible=false;cutaway(false);this.updateCaption();},
    tick(dt){if(state.t<0||state.fault)return;state.t+=Math.max(0,Math.min(.1,Number.isFinite(dt)?dt:0));if(state.t>22){this.stop();return;}animate(state.t);this.updateCaption();},
    trip(reason){this.stop();state.fault=reason;state.phase='FAULT';this.updateCaption();},
    updateCaption(){const el=document.getElementById('bcCycleState');if(el)el.textContent=window.QXInlets.t(state.fault?'Цикл остановлен':state.t<0?'D — твёрдая мишень в кассете. Готов к показу загрузки.':captions[state.step]);},
    setHead(){target.material.color.setHex(sampleColor());},
  };
  window.QXInlets.scene=api;
  return api;
}
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/inlet-refractory.js");
