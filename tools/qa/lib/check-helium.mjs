/* Измерения по поверхностям двух разных клапанов в сборке A.
   Координаты локальные, исходные трубки остаются на своих осях.
   Это тест геометрии и кинематики без оценки действительного расхода. */
export function checkHelium(){
  const T=THREE,api=window._qx3d,root=api.getAssembly(),supply=window._qxHeSupply;
  const issues=[],routes=[],strokes=[],sections=[],saved=new Map();
  const check=(ok,label)=>{if(!ok)issues.push(label);};
  const meter=supply.meterValve,outlet=supply.outletValve;
  const list=meter.group.children.concat(outlet.group.children);
  check(meter.group.children.length===12&&outlet.group.children.length===8,'Состав клапанов He');
  root.updateMatrixWorld(true);
  const originals=list.map(o=>[o,o.geometry,o.material]);
  const byName=f=>list.find(o=>o.userData.feature===f);
  const needle=byName('meteringValveNeedle'),ring=byName('meteringValveSeat'),disc=byName('regulatorOutletDisc');
  const stems=['meteringValveSpindle','regulatorOutletSpindle'].map(byName);
  const ray=new T.Raycaster();
  function shoot(valve,start,end,parts=valve.group.children){
    const p=new T.Vector3(...start).applyMatrix4(valve.group.matrixWorld);
    const v=new T.Vector3(...end).applyMatrix4(valve.group.matrixWorld).sub(p);
    ray.near=1e-7;ray.far=v.length();ray.set(p,v.normalize());
    return ray.intersectObjects(parts,false)[0];
  }
  const isNear=(a,b,eps=.00005)=>Number.isFinite(a)&&Math.abs(a-b)<eps;
  function sweep(valve,name,a,b,r,n=24){
    const d=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const u=new T.Vector3(-d.y,d.x,0).normalize(),v=new T.Vector3().crossVectors(d,u);
    const bad=[];
    for(let i=0;i<=n;i++){
      const t=2*Math.PI*i/n,delta=u.clone().multiplyScalar(i?r*Math.cos(t):0).addScaledVector(v,r*Math.sin(t));
      const at=p=>new T.Vector3(...p).add(delta).toArray();
      const hit=shoot(valve,at(a),at(b));
      if(hit)bad.push(hit.object.userData.feature);
    }
    routes.push({name,rays:n+1,bad});
    check(!bad.length,'Просвет '+name+': '+bad[0]);
  }
  const paths=[];
  function checkCarrier(){
    const f=window._qxInletAnim.flows.carrier.curve;
    const objects=new Set(list);
    root.traverseVisible(o=>{
      if(!o.isMesh||!['gasRegulator','gasCylValve','gasBottleShell'].includes(o.userData.part))return;
      objects.add(o);
      if(!saved.has(o.material))saved.set(o.material,o.material.side);
      o.material.side=T.DoubleSide;
    });
    // Две поверхности пористой вставки должны встретиться ровно по разу.
    // Для треугольников с общей вершиной считаем одно и то же попадание.
    for(const [flow,lp] of [[.16,2.47],[.5,2.38],[1,2.32]]){
      supply.set({open:1,knob:1,hp:150,lp,flow,outlet:1,meter:flow});
      root.updateMatrixWorld(true);
      const boxes=[...objects].map(o=>[o,new T.Box3().setFromObject(o)]);
      const points=f.points,bad=[],filter=[],probe=new T.Box3();
      let dist=0,error=0;
      const total=f.getLength();
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],delta=b.clone().sub(a),d=delta.length();
        const s=(dist+.5*d)/total;
        delta.normalize();
        error=Math.max(error,f.getPointAt(s).distanceTo(a.clone().lerp(b,.5)),f.getTangentAt(s).distanceTo(delta));
        probe.setFromPoints([a,b]);
        ray.set(a,delta);ray.near=1e-9;ray.far=d+1e-8;
        const candidates=boxes.filter(([,box])=>box.intersectsBox(probe)).map(([o])=>o);
        for(const hit of ray.intersectObjects(candidates,false)){
          const u=hit.object.userData;
          if(u.feature==='regulatorInletFilter'){
            const at=dist+hit.distance;
            if(!filter.some(t=>isNear(t,at)))filter.push(at);
          }else if(bad.length<12)bad.push({i,name:u.feature||u.part});
        }
        dist+=d;
      }
      check(filter.length===2&&isNear(filter[1]-filter[0],.75),'Путь через пористую вставку '+flow);
      check(points.length>50&&isNear(dist,total)&&error<1e-7,'Разметка длины трассы '+flow);
      check(!bad.length,'Путь указателей через стенку '+bad[0]?.name);
      paths.push({flow,lp,segments:points.length-1,objects:boxes.length,filterMm:10*(filter[1]-filter[0]),
        lengthMm:10*dist,error,bad});
    }
  }
  // Посадку проверяем непосредственно на гранях деталей. Высоты
  // отсчитываются от верхнего торца горловины. Между показаниями
  // меняем вылет и поворот маховика, а не координаты камеры.
  const spindleFits=[];
  function checkWheel(){
    const tags=new Map();
    root.traverseVisible(o=>{
      if(!o.isMesh||o.userData.part!=='gasCylValve')return;
      const f=o.userData.feature;
      if(f)tags.set(f.replace(/^cylinderValve/,''),o);
    });
    const part=s=>tags.get(s),group=part('Plug').parent.parent;
    const Y=window._qxHeliumAudit.cylinder.neckTop;
    const round=x=>Math.round(x*1e7)/1e7;
    const rayDistance=(s,a,b)=>shoot({group},a,b,[part(s)])?.distance??Infinity;
    for(const open of [0,.137,.25,.5,.75,1]){
      supply.set({open});
      root.updateMatrixWorld(true);
      const up=.12*open;
      const rows=[],angles=48;
      function run(role,s,t,nominal,sample,tolerance){
        let lo=Infinity,hi=-Infinity;
        for(let j=0;j<angles;j++){
          const a=(j+.31)*2*Math.PI/angles;
          const v=sample((r,y)=>[r*Math.cos(a),Y+y,r*Math.sin(a)]);
          lo=Math.min(lo,v);hi=Math.max(hi,v);
        }
        check(Math.max(Math.abs(lo-nominal),Math.abs(hi-nominal))<tolerance,'Баллонный вентиль '+s+' / '+t+' · '+open);
        rows.push({role,first:s,second:t,minMm:round(lo*10),maxMm:round(hi*10),nominalMm:round(nominal*10)});
      }
      function face(s,t,r,y,gap=0){
        run('face',s,t,gap,at=>{
          const below=at(r,y-.18),above=at(r,y+.18);
          return rayDistance(s,above,below)+rayDistance(t,below,above)-.36;
        },.00001);
      }
      function side(s,t,y,gap=0){
        run('radial',s,t,gap,at=>rayDistance(t,at(0,y),at(.60,y))+rayDistance(s,at(.60,y),at(0,y))-.60,gap ? .0007 : .00001);
      }
      face('Thread','Collar',.60,0);
      face('Collar','Base',.64,.30);
      face('Base','cylinderShutoffValve',.60,1.2);
      face('cylinderShutoffValve','Seat',.32,2.098);
      face('Seat','Plug',.32,2.22,up);
      face('cylinderShutoffValve','Bonnet',.86,3.60);
      face('cylinderShutoffValve','Packing',.29,3.60);
      face('Bonnet','Gland',.52,4.4);
      face('Packing','Gland',.32,4.4);
      face('Plug','Spindle',.12,2.54+up);
      face('Spindle','Shoulder',.15,4.555+up);
      face('Shoulder','Square',.11,5.88+up);
      face('Shoulder','WheelHub',.25,5.88+up);
      face('Square','Stud',.11,6.31+up);
      face('WheelHub','WheelWasher',.3,6.31+up);
      face('WheelWasher','WheelNut',.3,6.36+up);
      side('Spindle','Packing',4.0);
      side('Packing','Bonnet',4.0);
      side('Shoulder','Gland',4.8,.01);
      side('Square','WheelHub',6.1+up);
      side('Stud','WheelWasher',6.335+up,.01);
      side('Stud','WheelNut',6.5+up);
      for(const h of [-.060,-.025,.08,.185,.22])side('WheelHub','WheelWeb',5.95+h+up);
      spindleFits.push({open,angles,rows});
    }
  }
  try{
    for(const o of list){
      const m=o.material;
      if(!saved.has(m))saved.set(m,m.side);
      m.side=T.DoubleSide;
    }
    // Нулевой и максимальный подъём, середина и положения вблизи упоров.
    for(const tick of [0,1,5,10,20,30,40,50,60,70,80,90,95,99,100]){
      const t=tick/100;
      supply.set({meter:t,outlet:t});
      root.updateMatrixWorld(true);
      const lifts=[needle,disc].map(m=>m.position.y*10);
      check(isNear(lifts[0],t)&&isNear(lifts[1],.90*t),'Ход запорных элементов '+tick);
      check(stems.every((s,i)=>isNear(s.position.y*10,lifts[i])),'Шпиндель '+tick);
      const gaps=[],heights=[];
      // Из внутренней точки горизонтальный луч пересекает кромку
      // иглы и край седла. По углам используем реальные грани модели.
      for(let j=0;j<48;j++){
        const az=j*2*Math.PI/48,point=r=>[Math.cos(az)*r,-.000001,Math.sin(az)*r];
        const hit=shoot(meter,point(0),point(.1),[needle]);
        const seat=shoot(meter,point(0),point(.1),[ring]);
        const gap=10*(seat?.distance-hit?.distance);
        const x=.05*Math.cos(az),z=.05*Math.sin(az);
        const valveHit=shoot(outlet,[x,-.18,z],[x,.16,z],[disc]);
        const lift=10*(valveHit?.distance-.18);
        if(!isNear(gap,.060+(.80/3.40)*t)||!isNear(gap,meter.gapMm)||!isNear(lift,lifts[1]))issues.push('Положение '+tick+' / '+j);
        gaps.push(gap);heights.push(lift);
      }
      const round=v=>Math.round(v*1e6)/1e6;
      strokes.push({tick,samples:gaps.length,needleLiftMm:round(lifts[0]),minGapMm:round(Math.min(...gaps)),maxGapMm:round(Math.max(...gaps)),
        minSeatLiftMm:round(Math.min(...heights)),maxSeatLiftMm:round(Math.max(...heights))});
      check(!shoot(meter,[.069,-.125,0],[.069,.004,0]),'Дозатор перекрыт '+tick);
      const blocked=shoot(outlet,[0,-.13,0],[0,.0004,0]);
      check(tick===0?blocked?.object===disc:!blocked,'Посадка затвора '+tick);
    }
    for(const [valve,name,x,tip] of [[meter,'Дозатор',.424,1.4],[outlet,'Выходной вентиль',.338,.51]]){
      for(const side of [1,-1]){
        const u=x*side,v=-.228*side,port=name+(side>0?' · вход':' · выход');
        sweep(valve,port,[tip*side,0,0],[u,0,0],.046);
        sweep(valve,port+' · отвод',[u,0,0],[u,v,0],.046);
        sweep(valve,port+' · камера',[u,v,0],[.13*side,v,0],.025);
      }
    }
    // Для открытого вентиля лучи проходят по отверстию и под затвором.
    sweep(outlet,'Выходной вентиль · седло',[0,-.228,0],[0,.04,0],.06);
    sweep(outlet,'Выходной вентиль · под затвором',[0,.04,0],[-.146,.04,0],.018);
    sweep(outlet,'Выходной вентиль · за затвором',[-.146,.04,0],[-.146,.228,0],.016);
    sweep(meter,'Дозатор · кольцевой зазор',[.057,-.22,0],[.057,.012,0],.01);
    sweep(meter,'Дозатор · над седлом',[.057,.012,0],[.14,.012,0],.008);
    sweep(meter,'Дозатор · вдоль направляющей',[.14,.012,0],[.14,.228,0],.02);
    checkCarrier();
    checkWheel();
  } finally{
    for(const [mat,side] of saved)mat.side=side;
    supply.reset();
  }
  const view=document.getElementById?.('wiringView');
  if(view){
    const select=id=>{view.value=id;view.dispatchEvent(new Event('change',{bubbles:true}));};
    const control=document.getElementById('heNeedleControl'),input=document.getElementById('heNeedleStep');
    const set=t=>{input.value=''+t;input.dispatchEvent(new Event('input',{bubbles:true}));};
    const text=id=>parseFloat(document.getElementById(id).textContent.replace(',','.'));
    const camera=()=>JSON.stringify(api.cameraState()),prior=camera();
    try{
      supply.set({meter:.376,outlet:.19});
      select('helium');
      const opened=camera();
      check(!control.hidden&&api.wiringState().id==='helium','Режим разреза He');
      for(const [o,g] of originals.slice(0,12)){
        const info=api.sectionInfo(o),label=o.userData.feature;
        check(info?.title&&info?.lines?.length&&o.visible,'Данные сечения '+label);
        check((g===o.geometry)===(o===needle||o===stems[0]),'Плоскость сечения '+label);
        sections.push({feature:label,name:info?.title});
      }
      for(const row of strokes){
        set(row.tick);
        check(isNear(text('heNeedleValue'),row.needleLiftMm)&&isNear(text('heNeedleGap'),row.minGapMm,.00051),'Значения в интерфейсе '+row.tick);
        check(needle.position.y===stems[0].position.y&&isNear(needle.position.y*10,row.needleLiftMm),'Движение '+row.tick);
        check(isNear(outlet.value,.19),'Самопроизвольное движение вентиля');
      }
      check(camera()===opened,'Смена камеры при перемещении иглы');
      select('');
      check(isNear(meter.value,.376)&&isNear(outlet.value,.19),'Возврат к положению клапанов');
      check(camera()===prior&&control.hidden&&originals.every(([o,g,m])=>o.geometry===g&&o.material===m),'Восстановление деталей и положения камеры');
    }finally{if(view.value)select('');supply.reset();}
  }
  return {issues,strokes,routes,sections,paths,spindleFits,routeRays:routes.reduce((n,r)=>n+r.rays,0)};
}
