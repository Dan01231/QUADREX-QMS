/* Передняя и задняя панели. Измеряются грани модели после сборки, без чтения проектных
   радиусов из userData. Резьбовой профиль и прочность здесь не проверяются. */
export function checkCabinet(){
  const a=window._qx3d.getAssembly(),T=THREE,issues=[],passages=[],contacts=[],prints=[];
  const tol=.00035,n=96;
  let front;
  const round=x=>Number.isFinite(x)?+x.toFixed(6):null;
  const verify=(ok,label)=>{if(!ok)issues.push(label);};
  const boxes=new Map(),byName=new Map(),sides=new Map();
  const cx=new T.Raycaster(),dirX=new T.Vector3(1,0,0);
  a.updateMatrixWorld(true);
  a.traverseVisible(o=>{
    const f=o.userData.feature;
    verify(f!=='rearPanelPrint'&&f!=='frontPanelPrint','Обнаружена отдельная плоскость печати');
    if(!o.isMesh||!f||!o.userData.panelControl&&!(/^(electricalRearPanel|electricalFrontPanel|regulatorFrontBoard|regulatorSleeve|regulatorSide|temperatureControllerBody|cabinetEarth|cabinetGround|cabinetOutside|cabinetClamp|groundTerminal|rfCom(Flange|Standoff|Post|Retainer))/).test(f))return;
    if(!byName.has(f))byName.set(f,[]);
    byName.get(f).push(o);
    const box=new T.Box3().setFromObject(o);
    boxes.set(o,{x1:box.min.x,x2:box.max.x,center:box.getCenter(new T.Vector3())});
    for(const m of Array.isArray(o.material)?o.material:[o.material])if(!sides.has(m))sides.set(m,m.side);
  });
  function printCoverage(panel,sign){
    const {position,normal,uv}=panel.geometry.attributes;
    const b=new T.Box3().setFromObject(panel),v=new T.Vector3();
    const ranges=b.getSize(new T.Vector3()),at=b.getCenter(new T.Vector3());
    let outside=0,inside=0,maxError=0,open=0;
    verify(panel.material.map?.image?.width===1024&&panel.material.map.image.height===768,'Разметка на материале панели');
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(panel.matrixWorld);
      const u=uv.getX(i),w=uv.getY(i);
      if(normal.getX(i)*sign>.999){
        const du=(.5-u)*ranges.z/sign+at.z-v.z,dv=(w-.5)*ranges.y+at.y-v.y;
        maxError=Math.max(maxError,Math.abs(du),Math.abs(dv));
        outside++;
      }else if(u<.01&&w<.01)inside++;
    }
    verify(outside>0&&inside>0&&inside+outside===position.count&&maxError*10<tol,'Привязка разметки к наружным граням');
    {
      const holes=panel.geometry.parameters.shapes.holes;
      for(const path of holes){
        const c=new T.Box2().setFromPoints(path.getPoints(24)).getCenter(new T.Vector2());
        cx.set(new T.Vector3(b.min.x-.03,c.y,c.x),dirX);cx.far=ranges.x+.06;
        if(!cx.intersectObject(panel,false).length)open++;
      }
      verify(holes.length===(sign<0?13:12)&&open===holes.length,'Открытые отверстия панели '+panel.userData.feature);
    }
    prints.push({panel:panel.userData.feature,outside,inside,open,maxErrorMm:round(maxError*10)});
  }
  function checkFront(panel){
    const lo=info(panel).x1,hi=info(panel).x2;
    const holes=panel.geometry.parameters.shapes.holes;
    const stems=[...byName.values()].flat();
    const get=(key,f)=>stems.filter(o=>o.userData.panelControl===key&&o.userData.feature===f);
    const named=(key,f)=>{
      const all=get(key,f);
      if(all.length!==1)throw Error(key+' / '+f+' '+all.length);
      return all[0];
    };
    const wall=objects('regulatorSide',2).concat(objects('temperatureControllerBody',2));
    const seen=new Set();
    const result={mounts:[],supports:[],samples:0};
    // Сравниваем выходы лучей из корпуса с первым пересечением листа
    // на трёх глубинах. Размеры берём с граней уже собранного прибора.
    const ray=(x,c,v,meshes)=>{
      cx.set(new T.Vector3(x,c.y,c.x),v);cx.far=7;
      return cx.intersectObjects(meshes,false).map(h=>h.distance);
    };
    const ref={
      generatorDisplay:[77.4,22.4],cabinetMainSwitch:[17.4,25.4],temperatureController:[91.4,44.4]
    };
    for(const [j,path] of holes.entries()){
      const key=panel.userData.portKeys[j],led=/Led$/.test(key);
      const shape=new T.Box2().setFromPoints(path.getPoints(24)),c=shape.getCenter(new T.Vector2());
      const w=10*(shape.max.x-shape.min.x),h=10*(shape.max.y-shape.min.y);
      const [width,height]=ref[key]||(led?[8,8]:[22.5,22.5]);
      verify(Math.abs(w-width)+Math.abs(h-height)<tol,'Проём '+key);
      seen.add(key);
      let back,seat,spindle,cap,ring;
      const m=f=>named(key,f);
      if(key==='temperatureController'){
        ring=wall;seat=m('temperatureControllerBezel');
      }else if(key==='cabinetMainSwitch'){
        ring=[m('cabinetMainSwitchBody')];back=m('cabinetMainSwitchBlock');seat=m('cabinetMainSwitchBezel');
        cap=m(key);
      }else if(key==='generatorDisplay'){
        ring=[m('panelDisplayWindow')];back=m('panelDisplayBoard');seat=m('generatorDisplayBezel');
      }else{
        ring=[m(led?'panelLedBushing':'panelOperatorBushing')];cap=m(key);
        spindle=m(led?'panelLedStem':'panelOperatorStem');
        back=m(led?'panelLedBlock':key==='heaterLamp'?'heaterLampBlock':
          key==='heaterEmergencyStop'?'emergencyButtonBlock':'panelButtonBlock');
        seat=key==='heaterEmergencyStop'?m('heaterEmergencyStopPlate'):ring[0];
      }
      let min=Infinity,max=-Infinity,run=Infinity,drift=0,gap=0;
      const checkSeat=(a,b)=>{gap=Math.max(gap,10*Math.abs(a-b));};
      const body=ring[0];
      for(const mesh of ring){
        const u=info(mesh);
        verify(u.x1<=lo+tol*.1&&u.x2>=hi-tol*.1,'Сквозная посадка '+key);
      }
      const testAxial=(part)=>{
        const v=info(part).center;
        drift=Math.max(drift,10*Math.hypot(v.z-c.x,v.y-c.y));
      };
      if(ring.length===1)testAxial(body);
      if(back){
        testAxial(back);checkSeat(info(back).x2,info(body).x1);
      }
      if(spindle){
        testAxial(spindle);testAxial(cap);
        checkSeat(info(back).x2,info(spindle).x1);
        checkSeat(info(spindle).x2,info(cap).x1);
      }else if(cap)checkSeat(info(body).x2,info(cap).x1);
      if(seat!==body){checkSeat(info(seat).x1,hi);testAxial(seat);}
      for(const f of [.12,.5,.88]){
        const x=lo+f*(hi-lo);
        for(let i=0;i<n;i++){
          const dir=radialVector(i),border=ray(x,c,dir,[panel])[0],tube=ray(x,c,dir,ring);
          const delta=10*(border-tube.at(-1));
          min=Math.min(min,delta);max=Math.max(max,delta);
          if(spindle){
            const shaft=ray(x,c,dir,[spindle]).at(-1);
            run=Math.min(run,10*(tube[0]-shaft));
          }
          result.samples++;
          if(f===.5){
            // Между внешней поверхностью листа и опорным буртом нет
            // воздушной прослойки. Четыре оси захватывают и короткие края.
            if(i%(n/4)===0){
              const pos=new T.Vector3(hi-.05,c.y,c.x).addScaledVector(dir,border+.04);
              cx.set(pos,dirX);cx.far=.1;
              checkSeat(cx.intersectObject(seat,false)[0]?.distance,.05);
            }
          }
        }
      }
      const ok=drift<tol&&gap<tol&&min>.15&&min<.27&&max<.91&&(!spindle||run>.08&&run<.22);
      verify(ok,'Посадка '+key+' '+[min,max,drift,gap,run].map(round).join('/'));
      result.mounts.push({key,widthMm:round(w),heightMm:round(h),minClearanceMm:round(min),
        maxRadialGapMm:round(max),shaftClearanceMm:round(run),offsetMm:round(drift),seatErrorMm:round(gap),ok});
    }
    verify(seen.size===12&&result.samples===12*3*n,'Число сквозных посадок');
    // Стойки ЖКИ опираются на металл, стойки регулятора проходят до рамки.
    for(const [name,base,stop,isWall] of [
      ['panelDisplaySupport','panelDisplayBoard','electricalFrontPanel',true],
      ['regulatorSleeve','regulatorFrontBoard','temperatureControllerBezel',false]
    ]){
      const left=one(base),right=one(stop);
      for(const post of objects(name,4)){
        const b=info(post),radius=new T.Box3().setFromObject(post).getSize(new T.Vector3()).z/2;
        const gap=Math.max(Math.abs(b.x1-info(left).x2),Math.abs(b.x2-info(right).x1))*10;
        let hits=0;
        for(let i=0;i<n;i++){
          const v=b.center.clone().addScaledVector(radialVector(i),radius);
          cx.set(v.clone().setX(b.x1-.03),dirX);cx.far=b.x2-b.x1+.06;
          const start=cx.intersectObject(left,false),end=cx.intersectObject(right,false);
          if(start.length&&end.length&&(isWall||!cx.intersectObject(panel,false).length))hits++;
        }
        result.supports.push({name,seatErrorMm:round(gap),hits});
        verify(gap<tol&&hits===n,'Прилегание стойки '+name);
      }
    }
    return result;
  }
  function objects(name,q=1){
    const found=byName.get(name)||[];
    if(found.length!==q)throw Error('Количество '+name+' '+found.length+' вместо '+q);
    return found.sort((a,b)=>boxes.get(a).center.z-boxes.get(b).center.z);
  }
  const one=name=>objects(name)[0];
  const info=o=>boxes.get(o);
  function axis(a,b){
    const u=info(a).center,v=info(b).center;
    verify(Math.hypot(u.y-v.y,u.z-v.z)*10<tol,'Оси '+a.userData.feature+' и '+b.userData.feature);
  }
  function seat(left,right,side=0){
    // Для опоры по плоскости проверяем и осевое совпадение, и величину
    // общего участка опорных колец на двух сторонах стыка.
    const x=info(left).x2,y=info(right).x1;
    const radial=left.userData.feature==='electricalRearPanel'?right:left;
    const center=info(radial).center;
    let overlap=Infinity;
    for(let i=0;i<n;i++){
      const dir=radialVector(i),s=interval(left,center,x-.0001,dir),t=interval(right,center,y+.0001,dir);
      overlap=Math.min(overlap,Math.min(s[1],t[1])-Math.max(s[0],t[0]));
    }
    const name=left.userData.feature+' / '+right.userData.feature;
    const ok=Math.abs((y-x)*10)<tol&&Number.isFinite(overlap)&&overlap>.01;
    contacts.push({name,side,gapMm:round(10*(y-x)),minOverlapMm:round(overlap),ok});
    verify(ok,'Прилегание '+name);
  }
  function radialVector(i){
    const theta=2*Math.PI*(i+.311)/n;
    return new T.Vector3(0,Math.cos(theta),Math.sin(theta));
  }
  function interval(o,center,x,dir){
    cx.set(new T.Vector3(x,center.y,center.z),dir);cx.far=1;
    const dist=cx.intersectObject(o,false).map(h=>10*h.distance);
    // От центра сплошного тела видна только наружная стенка. У панели
    // в пределах 10 мм от оси может оказаться и соседний вырез.
    if(o.userData.feature==='electricalRearPanel'||o.userData.feature==='rfComFlange')
      return [dist[0]??NaN,dist[1]??10];
    return [dist.length>1?dist[0]:0,dist.at(-1)??NaN];
  }
  function passage(pin,outer,fit=false,side=0){
    const c=info(pin).center,x=Math.max(info(pin).x1,info(outer).x1),y=Math.min(info(pin).x2,info(outer).x2);
    let min=Infinity,max=-Infinity;
    for(const f of [.12,.5,.88]){
      const t=x+f*(y-x);
      for(let i=0;i<n;i++){
        const dir=radialVector(i);
        const dr=interval(outer,c,t,dir)[0]-interval(pin,c,t,dir)[1];
        min=Math.min(min,dr);max=Math.max(max,dr);
      }
    }
    cx.set(c.clone().setX(info(outer).x1-.01),dirX);
    cx.far=info(outer).x2-info(outer).x1+.02;
    const clear=cx.intersectObject(outer,false).length===0;
    const full=(Math.abs((y-x)-(info(outer).x2-info(outer).x1))*10)<tol;
    const ok=full&&clear&&y>x&&(fit?Math.max(Math.abs(min),Math.abs(max))<tol:min>.03&&max<.13);
    const name=pin.userData.feature+' / '+outer.userData.feature;
    passages.push({name,side,fit,clear,full,lengthMm:round((y-x)*10),minGapMm:round(min),maxGapMm:round(max),ok});
    verify(ok,'Проход '+name);
  }

  try{
    for(const mat of sides.keys())mat.side=T.DoubleSide;
    const panel=one('electricalRearPanel'),clamp=one('cabinetClampNut'),
      washer=one('cabinetOutsideWasher'),nut=one('cabinetOutsideNut'),
      stud=one('cabinetEarthStud'),post=one('cabinetEarthPost'),inner=one('cabinetGroundWasher'),
      eye=one('cabinetGroundEyelet'),lug=one('cabinetEarthLug'),end=one('groundTerminal');
    printCoverage(one('electricalFrontPanel'),1);
    front=checkFront(one('electricalFrontPanel'));
    printCoverage(panel,-1);
    for(const obj of [clamp,washer,nut,post,inner,eye,lug,end])axis(stud,obj);
    passage(stud,panel);passage(stud,clamp,true);passage(stud,washer);passage(stud,nut,true);
    passage(post,inner);passage(post,eye);passage(post,lug,true);
    const chain=(...links)=>links.slice(1).forEach((o,i)=>seat(links[i],o));
    chain(clamp,washer,nut,panel,inner,eye,lug);chain(stud,post,end);
    const flange=one('rfComFlange'),sockets=objects('rfComStandoff',2),stems=objects('rfComPost',2),backs=objects('rfComRetainer',2);
    verify(Math.abs((info(panel).x1-info(flange).x2)*10)<tol,'Плоскость задней панели и фланца');
    for(const [i,stem] of stems.entries()){
      const socket=sockets[i],cap=backs[i];
      axis(stem,socket);axis(stem,cap);
      passage(stem,panel,false,i+1);passage(stem,flange,false,i+1);
      seat(socket,flange,i+1);seat(socket,stem,i+1);seat(stem,cap,i+1);seat(panel,cap,i+1);
      const origin=info(stem).center.clone().setX(info(socket).x1-.02);
      cx.set(origin,dirX);cx.far=1;
      const hits=cx.intersectObjects([socket,stem,cap],false);
      verify(hits[0]?.object===stem&&Math.abs((hits[0]?.distance-.02)*10-4)<tol,'Глубина стойки ДУ '+(i+1));
    }
    verify(passages.length===11&&contacts.length===16,'Число проходов и опорных стыков');
  }catch(e){issues.push(e.message);}finally{for(const [m,side] of sides)m.side=side;}
  return {issues,passages,contacts,prints,front,toleranceMm:tol,directions:n,sections:3};
}

// Уклон и зазор определяем по треугольникам обоих экранов. Радиальные
// измерения берутся из центра в пределах общей длины охвата изолятора.
export function checkDSub(){
  const scene=window._qx3d.getAssembly(),T=THREE,issues=[],faces=[];
  const ray=new T.Raycaster(),targets=new Map();
  scene.updateMatrixWorld(true);
  scene.traverseVisible(o=>{if(o.isMesh&&o.userData.feature)targets.set(o.userData.feature,o);});
  function inspect(outer,inner,component){
    const shield=targets.get(outer),insert=targets.get(inner);
    if(!shield||!insert){issues.push('Нет лицевой части '+outer);return;}
    const mat=new Map([shield,insert].map(o=>[o.material,o.material.side]));
    try{
      for(const m of mat.keys())m.side=T.DoubleSide;
      const center=new T.Box3().setFromObject(shield).getCenter(new T.Vector3());
      let gap=Infinity,wall=Infinity;
      function section(a,offset=0){
        const dir=new T.Vector3(0,Math.sin(a),0);
        dir[component]=Math.cos(a);
        ray.set(center.clone().setY(center.y+offset),dir);
        const shell=ray.intersectObject(shield,false),body=ray.intersectObject(insert,false);
        if(!shell.length||!body.length)throw Error('разрыв');
        const last=shell.at(-1).distance;
        gap=Math.min(gap,10*(shell[0].distance-body.at(-1).distance));
        wall=Math.min(wall,10*(last-shell[0].distance));
        return last;
      }
      const slopes=[];
      for(const a of [0,Math.PI]){
        const dx=section(a,.03)-section(a,-.03);
        slopes.push(+((180/Math.PI)*Math.atan(dx/.06)).toFixed(4));
      }
      for(let i=0;i<360;i++)section((i+.37)*Math.PI/180);
      const ok=gap>.03&&wall>.25&&slopes.every(v=>Math.abs(v-10)<.003);
      faces.push({outer,inner,minimumGapMm:+gap.toFixed(5),minimumWallMm:+wall.toFixed(5),slopesDeg:slopes,ok});
      if(!ok)issues.push('Сечение '+outer);
    }catch(e){issues.push(outer+' '+e.message);}finally{for(const [m,side] of mat)m.side=side;}
  }
  inspect('rfComShield','rfComHeader','z');
  if(window.QXInlets.mode==='C')inspect('hvDSubShield','hvModuleControlConnector','x');
  return {issues,faces};
}
