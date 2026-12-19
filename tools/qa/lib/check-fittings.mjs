/* Контроль реально построенных граней. Сеть контактов проверяется отдельно.
   Размеры и допуски в отчёте — в мм. Выполняется на странице модели. */
export function checkFittings(){
  const scene=window._qx3d.getAssembly(),mode=window.QXInlets.mode;
  const fittings=[],issues=[],find=name=>items.find(o=>o.userData.feature===name);
  const items=[],round=x=>+x.toFixed(6);
  const toleranceMm=.0001;
  const near=(a,b)=>Number.isFinite(a)&&Math.abs(a-b)<toleranceMm;
  scene.updateMatrixWorld(true);
  scene.traverseVisible(o=>{if(o.isMesh)items.push(o);});
  function verify(ok,detail){if(!ok)issues.push(detail);}
  function analyze(o){
    const g=o.geometry,v=g.attributes.position,meta=o.userData.hexSleeve;
    const ends=new Map(),ids=[],edges=new Map();
    for(let i=0;i<v.count;i++){
      const x=round(v.getX(i)*10),y=round(v.getY(i)*10),z=round(v.getZ(i)*10);
      const key=x+','+z;
      ids.push(key+','+y);
      if(!ends.has(y))ends.set(y,new Map());
      ends.get(y).set(key,Math.hypot(x,z));
    }
    const count=g.index?.count??ids.length;
    for(let i=0;i<count;i+=3)for(let j=0;j<3;j++){
      const name=k=>ids[g.index?g.index.getX(i+k):i+k];
      const a=name(j),b=name((j+1)%3),key=a<b?a+' '+b:b+' '+a;
      const e=edges.get(key)||{n:0,dir:0};
      e.n++;e.dir+=a<b?1:-1;edges.set(key,e);
    }
    const closed=[...edges.values()].every(e=>e.n===2&&!e.dir);
    const rings=[...ends.values()];
    const valid=rings.length===2&&rings[0].size===rings[1].size&&[...rings[0].keys()].every(pt=>rings[1].has(pt));
    const radii=[...rings[0].values()],max=Math.max(...radii),min=Math.min(...radii);
    const inner=radii.filter(r=>near(r,min)).length,outer=radii.filter(r=>near(r,max)).length;
    const acrossFlats=max*Math.sqrt(3),free=2*min*Math.cos(Math.PI/inner);
    const ok=closed&&valid&&outer===6&&inner===48&&radii.length===54&&min<acrossFlats/2&&
      near(acrossFlats,10*meta.acrossFlats)&&near(free,10*meta.clearance);
    const row={name:o.userData.feature,closed,outer,inner,acrossFlatsMm:round(acrossFlats),freeMm:round(free),ok};
    fittings.push(row);
    verify(ok,'Грани и проходное сечение '+row.name);
  }
  for(const o of items)if(o.userData.hexSleeve)analyze(o);
  const quantity=key=>fittings.filter(f=>f.name===key).length;
  verify(quantity('cabinetEarthLug')===1,'Наконечник защитного заземления');
  if(mode==='C')verify(quantity('hvDSubNut')===2,'Обе стойки разъёма D-Sub');
  const nut=find('vacuumSignalNut'),plug=find('vacuumSignalConnector'),boot=find('gaugeHarnessBoot');
  if(!nut||!plug||!boot||quantity('vacuumSignalNut')!==1)return {fittings,issues:[...issues,'Не найден разъём вакуумметра']};
  const axis=new THREE.Vector3(0,1,0).transformDirection(nut.matrixWorld);
  const origin=nut.getWorldPosition(new THREE.Vector3());
  const bounds=o=>{
    const v=o.geometry.attributes.position,a=[];
    for(let i=0;i<v.count;i++)a.push(new THREE.Vector3().fromBufferAttribute(v,i).applyMatrix4(o.matrixWorld).sub(origin).dot(axis));
    return [Math.min(...a),Math.max(...a)];
  };
  const [min,max]=bounds(nut),[face,end]=bounds(plug),bootEnd=bounds(boot)[1];
  const ray=new THREE.Raycaster();
  const range=(o,x,direction)=>{
    ray.set(origin.clone().addScaledVector(axis,x),direction);
    const d=ray.intersectObject(o,false).map(h=>10*h.distance);
    return [Math.min(...d),Math.max(...d)];
  };
  // С обеих сторон плеча измеряем общую ширину опорных колец.
  const overlap=(a,b)=>Math.min(a[1],b[1])-Math.max(a[0],b[0]);
  const sides=new Map([nut,plug,boot].map(o=>[o.material,o.material.side]));
  let worst=0,seat=Infinity,rim=Infinity;
  const directions=480,delta=.0001;
  try{
    for(const m of sides.keys())m.side=THREE.DoubleSide;
    for(let j=0;j<directions;j++){
      const t=Math.PI*2*(j+.37)/directions;
      const dir=new THREE.Vector3(Math.cos(t),0,Math.sin(t)).transformDirection(nut.matrixWorld);
      for(const f of [.1,.5,.9]){
        const x=min+f*(max-min);
        worst=Math.max(worst,Math.abs(range(nut,x,dir)[0]-range(plug,x,dir)[1]));
      }
      seat=Math.min(seat,overlap(range(plug,min-delta,dir),range(nut,min+delta,dir)));
      rim=Math.min(rim,overlap(range(boot,bootEnd-delta,dir),range(plug,face+delta,dir)));
    }
  }finally{for(const [material,side] of sides)material.side=side;}
  verify(face<min&&max<end&&near((bootEnd-face)*10,0),'Осевые плоскости разъёма');
  verify(Number.isFinite(worst)&&worst<toleranceMm,'Посадка гайки на корпус разъёма');
  verify(Number.isFinite(seat)&&Number.isFinite(rim)&&seat>0&&rim>0,'Опора гайки и манжеты на буртик');
  function inspectRepeller(){
    const T=THREE,v=(...x)=>new T.Vector3(...x),size=o=>new T.Box3().setFromObject(o);
    const seat=find('repellerNutSeat'),nut=find('repellerLeadNut'),body=find('repellerBush');
    const cover=find(mode==='C'?'repellerBlankHead':'repellerBoot');
    const shaft=find(mode==='C'?'repellerBlankPlug':'repellerStem');
    const sleeve=find('repellerSleeve'),all=[seat,nut,body,cover,shaft,sleeve];
    if(!all.every(Boolean)){issues.push('Отсутствует опора контакта отражателя');return null;}
    const axis=size(nut).getCenter(v()),x0=size(seat).min.z,x1=size(seat).max.z;
    const ray=new T.Raycaster(),sides=new Map(all.map(o=>[o.material,o.material.side]));
    const range=(o,z,dir)=>{
      axis.z=z;ray.set(axis,dir);
      const h=ray.intersectObject(o,false);
      if(!h.length)throw Error('Пропуск грани '+o.userData.feature);
      return [h[0].distance*10,h.at(-1).distance*10];
    };
    let mismatch=0,shoulder=Infinity,free=Infinity,shank=Infinity,furthest=0;
    const n=360,planes=[.1,.5,.9];
    try{
      for(const mat of sides.keys())mat.side=T.DoubleSide;
      for(let i=0;i<n;i++){
        const t=(i+.231)*2*Math.PI/n,dir=v(Math.cos(t),Math.sin(t),0);
        for(const f of planes){
          const z=x0+f*(x1-x0),[r,R]=range(seat,z,dir);
          mismatch=Math.max(mismatch,Math.abs(R-range(nut,z,dir)[0]),Math.abs(r-range(cover,z,dir)[1]));
        }
        const [inR,outR]=range(seat,x1-.0001,dir),[inB,outB]=range(body,x1+.0001,dir);
        shoulder=Math.min(shoulder,Math.min(outR,outB)-Math.max(inR,inB));
        free=Math.min(free,range(nut,x1+.0001,dir)[0]-outB);
        for(const tube of [body,sleeve]){
          const z=size(tube).getCenter(v()).z;
          const gap=range(tube,z,dir)[0]-range(shaft,z,dir)[1];
          shank=Math.min(shank,gap);furthest=Math.max(furthest,Math.abs(gap));
        }
      }
    }finally{for(const [m,s] of sides)m.side=s;}
    const axial=10*Math.max(Math.abs(x0-size(nut).min.z),Math.abs(x1-size(body).min.z),Math.abs(x1-size(cover).max.z));
    const ok=near(axial,0)&&near(mismatch,0)&&shoulder>0&&free>0&&(mode==='C'?near(furthest,0):shank>0);
    verify(ok,'Посадка контакта отражателя');
    return {ok,insert:shaft.userData.feature,directions:n,sections:planes.length,
      maxRingGapMm:round(mismatch),axialGapMm:round(axial),minShoulderMm:round(shoulder),
      radialClearanceMm:round(free),shankMinMm:round(shank),shankMaxAbsMm:round(furthest)};
  }
  return {fittings,issues,repeller:inspectRepeller(),gauge:{directions,sections:3,toleranceMm,maxDistanceMm:round(worst),
    shoulderWidthMm:round(seat),bootSeatMm:round(rim),axialGapMm:round((face-bootEnd)*10)}};
}
