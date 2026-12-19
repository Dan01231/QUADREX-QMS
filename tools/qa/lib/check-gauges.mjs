/* Проверяем рабочие меши внутри приборов, оси трубок и движение механизма.
   Показания задаёт учебный цикл. Здесь нет калибровки или расчёта прочности. */
export function checkGauges(){
  const T=THREE,api=window._qx3d,root=api.getAssembly(),supply=window._qxHeSupply;
  const V=(...a)=>new T.Vector3(...a),issues=[],routes=[],scales=[],regulator=[];
  const check=(ok,what)=>{if(!ok&&issues.length<50)issues.push(what);};
  const near=(a,b,tol=1e-5)=>Math.abs(a-b)<tol;
  const rad=Math.PI/180,round=x=>Math.round(x*1e8)/1e8;
  const ray=new T.Raycaster(),parts=[],saved=new Map();
  root.updateMatrixWorld(true);
  root.traverseVisible(o=>{
    if(!o.isMesh||!['gasRegGauge','gasRegulator','gasCylValve'].includes(o.userData.part))return;
    parts.push(o);
    for(const m of [o.material].flat()){
      if(!saved.has(m))saved.set(m,m.side);
      m.side=T.DoubleSide;
    }
  });
  const feat=(name,parent)=>parts.find(o=>o.userData.feature===name&&(!parent||parent===o.parent));
  const feature=h=>h?.object.userData.feature||h?.object.userData.part;
  const body=feat('regulatorBody'),frame=body.parent;
  const cast=(origin,from,to,list)=>{
    ray.set(V(...from).applyMatrix4(origin.matrixWorld),V());
    const delta=V(...to).applyMatrix4(origin.matrixWorld).sub(ray.ray.origin);
    ray.near=1e-7;ray.far=delta.length();ray.ray.direction.copy(delta.normalize());
    return ray.intersectObjects(list,false)[0];
  };
  const fixed=parts.filter(o=>o===body||o.userData.heGauge&&['regulatorGaugeCase','regulatorGaugeConnection',
    'gaugeStemNut','gaugeSocket','bourdonTube','bourdonTipBlock','gaugeBackplate'].includes(o.userData.feature));
  function sweep(origin,name,from,to,r,list=fixed,stop=null){
    const axis=V(...to).sub(V(...from)).normalize();
    const u=V().crossVectors(axis,Math.abs(axis.z)>.95?V(0,1,0):V(0,0,1)).normalize();
    const v=V().crossVectors(axis,u),bad=[];
    for(let i=0;i<=24;i++){
      const a=i*Math.PI/12,d=u.clone().multiplyScalar(i?r*Math.cos(a):0).addScaledVector(v,r*Math.sin(a));
      const at=p=>V(...p).add(d).toArray(),hit=cast(origin,at(from),at(to),list);
      if(stop?feature(hit)!==stop:!!hit)bad.push(feature(hit)||'open');
    }
    check(!bad.length,name+' '+bad[0]);routes.push({name,rays:25,bad});
  }
  try{
    for(const [kind,max] of [['lp',10],['hp',315]]){
      const g=supply.gauges[kind],G=g.group,hp=kind==='hp',part=key=>feat(key,G);
      const tube=part('bourdonTube'),sector=part('gaugeSector'),gear=part('gaugePinion');
      const arm=part('gaugeLink'),crank=part('gaugeLinkPin'),eye=part('bourdonTipPin');
      const cap=part('bourdonTipBlock'),socket=part('gaugeSocket'),shaft=part('gaugeSpindle');
      const ref=G.getWorldPosition(V()),O=frame.getWorldPosition(V());
      check(near(ref.z-O.z,-.25)&&near(Math.hypot(ref.x-O.x,ref.y-O.y),6.72),kind+' · положение манометра');
      const z=hp?-.69:-.42;
      if(!hp)sweep(G,'lp · от мембраны',[0,-5.52,1],[0,-5.52,0],.052);
      sweep(G,kind+' · отвод и штуцер',[0,hp?-6.32:-5.52,0],[0,-2.24,0],.045);
      sweep(G,kind+' · канал держателя',[0,-2.24,0],[.25,-2,z],.038);
      sweep(G,kind+' · посадка трубки',[.25,-2,z],[.25,-1.63,z],.045);
      check(near(part('regulatorGaugeConnection').position.y,0)&&socket&&g.max===max,kind+' · шкала');
      const p=tube.geometry.attributes.position,sides=24,step=2*sides,n=p.count/step;
      check(Number.isInteger(n)&&n===(hp?206:110),kind+' · кольца трубки');
      const center=i=>{
        const p0=i*step+sides;
        return V().fromBufferAttribute(p,p0).add(V().fromBufferAttribute(p,p0+sides/2)).multiplyScalar(.5);
      };
      // Свободное поле разметки в проекции на циферблат. Ближайшая
      // точка каждого треугольника учитывает и кромку контура букв.
      const zero=V(),tri=new T.Triangle(),vertex=V(),nearest=V();
      let minInk=Infinity,maxTail=0,lower=Infinity,upper=-Infinity,labels=0;
      const balance=feat('gaugeBalance',g.pivot);
      const c=balance.geometry.parameters;
      const moment=c.radiusTop**2*c.height*Math.abs(balance.position.x);
      check(near(moment,.15**2*.08*.5,1e-8),kind+' · первый момент противовеса');
      g.dial.traverse(o=>{
        if(!o.isMesh||o.userData.feature==='gaugeDial')return;
        labels++;
        const v=o.geometry.attributes.position,index=o.geometry.index;
        const at=(q,i)=>{
          q.fromBufferAttribute(v,index?index.getX(i):i).applyMatrix4(o.matrix);
          q.z=0;
        };
        for(let i=0;i<(index?.count||v.count);i+=3){
          at(tri.a,i);at(tri.b,i+1);at(tri.c,i+2);
          tri.closestPointToPoint(zero,nearest);minInk=Math.min(minInk,nearest.length());
        }
      });
      for(const mesh of g.pivot.children){
        const v=mesh.geometry.attributes.position;
        for(let j=0;j<v.count;j++){
          vertex.fromBufferAttribute(v,j).applyMatrix4(mesh.matrix);
          if(vertex.x<=0)maxTail=Math.max(maxTail,Math.hypot(vertex.x,vertex.y));
          if(mesh===balance){
            const z=g.pivot.position.z+vertex.z;
            lower=Math.min(lower,z-g.dial.position.z-.008);
            upper=Math.max(upper,z);
          }
        }
      }
      const clearance={inkMm:round(minInk*10),radiusMm:round(maxTail*10),marginMm:round((minInk-maxTail)*10),
        dialMm:round(10*lower),glassMm:round(10*(g.glass.position.z-upper))};
      check(labels===3&&minInk-maxTail>.08&&lower>.02&&g.glass.position.z-upper>.02,kind+' · противовес перекрывает шкалу');
      const first=center(0),inner=V();
      check(first.distanceTo(V(.25,-1.915,z))<1e-5,kind+' · вход пружины');
      let startLength=0;
      const tubeLength=()=>{let L=0;for(let i=1;i<n;i++)L+=center(i).distanceTo(center(i-1));return L;};
      let tip0,deflection,maxLink=0,maxPin=0,maxArc=0,maxAngle=0,maxSeal=0,maxGap=0,pathChecks=0;
      const samples=[],steps=hp?315:100;
      const polar=(r,a)=>V(r*Math.cos(a),r*Math.sin(a),0);
      arm.geometry.computeBoundingBox();
      const length=arm.geometry.boundingBox.max.x-.063;
      check(near(shaft.position.x,0)&&near(shaft.position.y,0)&&near(gear.position.x,0)&&near(gear.position.y,0),kind+' · соосность стрелки');
      for(let i=0;i<=steps;i++){
        const bar=max*i/steps;
        g.show(bar);G.updateMatrixWorld(true);
        const q=bar/max,pointer=(225-270*q)*rad;
        const pin=polar(.6,13*rad).applyMatrix4(sector.matrix);
        const end=V(length,0,0).applyMatrix4(arm.matrix);
        const diff=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
        maxLink=Math.max(maxLink,diff(arm.position,eye.position),diff(end,crank.position),Math.abs(diff(eye.position,crank.position)-length));
        maxPin=Math.max(maxPin,diff(pin,crank.position),diff(eye.position,cap.position));
        maxAngle=Math.max(maxAngle,Math.abs(pointer-g.pivot.rotation.z),Math.abs(gear.rotation.z+12*sector.rotation.z),
          Math.abs(g.pivot.rotation.z-gear.rotation.z-225*rad));
        check(center(0).distanceTo(first)<1e-7,kind+' · подвижный вход');
        if(!i){tip0=eye.position.clone();startLength=tubeLength();}
        const moved=eye.position.distanceTo(tip0);
        if(i)check(moved>deflection,kind+' · ход наконечника на делении '+i);
        deflection=moved;
        if(i===0||i===Math.floor(steps/2)||i===steps){
          const L=tubeLength();
          maxArc=Math.max(maxArc,Math.abs(L-startLength));
          for(let k=0;k<sides;k++){
            const off=(n-1)*step+sides+k;
            inner.fromBufferAttribute(p,off);
            maxSeal=Math.max(maxSeal,Math.hypot(inner.x-cap.position.x,inner.y-cap.position.y)-.105,Math.abs(inner.z-cap.position.z)-.103);
          }
          for(let k=0;k<n-1;k++){
            const u=center(k),v=center(k+1),hit=cast(G,u.toArray(),v.toArray(),[tube,cap,socket]);
            pathChecks++;
            if(k===n-2)check(hit?.object===cap,kind+' · запаянный торец');
            else check(!hit,kind+' · трубка '+k+', препятствие '+feature(hit));
          }
          const tip=center(n-1);maxGap=Math.max(maxGap,Math.abs(diff(tip,cap.position)-.079));
          samples.push({bar,tipTravelMm:round(moved*10),tubeLengthMm:round(L*10),
            sectorDeg:round(sector.rotation.z/rad),pointerDeg:round(g.pivot.rotation.z/rad)});
        }
      }
      check(maxLink<1e-5&&maxPin<1e-6&&maxGap<1e-5,kind+' · замыкание рычага и тяги');
      check(maxSeal<.0001&&maxAngle<1e-8&&maxArc<.0005,kind+' · ход механизма');
      scales.push({kind,clearance,settings:steps+1,maxLinkMm:round(10*maxLink),maxPinMm:round(10*maxPin),
        maxTipGapMm:round(10*maxGap),maxAngleDeg:round(maxAngle/rad),maxLengthChangeMm:round(maxArc*10),
        maxUncoveredMm:round(maxSeal*10),pathChecks,samples});
      g.show(0);
    }
    const seat=feat('regulatorPoppetSeat'),poppet=feat('regulatorPoppet'),stem=feat('regulatorPoppetStem');
    const diaphragm=feat('regulatorDiaphragm'),plate=feat('regulatorLowerPlate');
    const high=feat('regulatorHPInlet'),filter=feat('regulatorInletFilter'),nut=feat('regulatorInletUnion');
    const positive=[body,high,filter,nut];
    sweep(frame,'До фильтра',[7.815,0,0],[4.69,0,0],.112,positive,'regulatorInletFilter');
    sweep(frame,'После фильтра',[3.96,0,0],[.30,0,0],.098,positive);
    const downstream=[body,seat,poppet,stem,diaphragm,plate];
    for(const t of [0,.1,.25,.5,.75,1]){
      supply.set({knob:t,lp:2.5,flow:t});
      root.updateMatrixWorld(true);
      let rimError=0,centerError=0,discError=0,maxHole=0,seatError=0;
      for(let j=0;j<48;j++){
        const a=j*Math.PI/24;
        const at=(r,z)=>[r*Math.cos(a),r*Math.sin(a),z];
        const level=(o,r,z)=>z+cast(frame,at(r,z),at(r,1.55),[o])?.distance;
        const rim=level(diaphragm,2.55,.9);
        const center=level(diaphragm,.025,.9);
        const seal=level(seat,.131,0);
        const cone=.5-cast(frame,at(.13,.5),at(.13,-.2),[poppet])?.distance;
        rimError=Math.max(rimError,Math.abs(rim-1.12));
        centerError=Math.max(centerError,Math.abs(center-(1.12-.06*t)),Math.abs(level(plate,.15,.93)-center-.054));
        discError=Math.max(discError,Math.abs(seal-cone-t*.06));
        const top=1.4-cast(frame,at(.024,1.4),at(.024,.3),[stem])?.distance;
        const bottom=level(stem,.024,0);
        maxHole=Math.max(maxHole,Math.abs(top-center),Math.abs(bottom-cone));
        const out=cast(frame,at(.15,.366),at(.61,.366),[seat])?.distance;
        const wall=cast(frame,at(.15,.366),at(.61,.366),[body])?.distance;
        seatError=Math.max(seatError,Math.abs(out-wall));
      }
      check([rimError,centerError,discError,maxHole,seatError].every(x=>x<.0001),'Мембрана и клапан '+t);
      regulator.push({load:t,rays:48,rimMm:round(rimError*10),diaphragmMm:round(centerError*10),poppetMm:round(discError*10),
        gapMm:round(maxHole*10),seatMm:round(seatError*10)});
    }
    sweep(frame,'Под седлом',[.25,0,.27],[.10,0,.27],.012,downstream);
    sweep(frame,'Вокруг штока',[.10,0,.27],[.10,0,.60],.012,downstream);
    sweep(frame,'К выходу',[-.10,0,.6],[-1.20,0,.6],.012,downstream);
  }finally{
    supply.reset();
    for(const [m,s] of saved)m.side=s;
  }
  return {issues,scales,routes,regulator,rays:routes.reduce((n,v)=>n+v.rays,0)};
}
