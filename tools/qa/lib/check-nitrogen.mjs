/* Проверка по треугольникам полной сцены C. Оси получаем от сборки.
   Независимые лучи идут и по оси, и около стенок; перепад давления
   и газоплотность этим геометрическим тестом не проверяются. */
export function checkNitrogen(){
  const T=THREE,api=window._qx3d,root=api.getAssembly(),issues=[],routes=[],joints=[];
  const check=(ok,msg)=>{if(!ok)issues.push(msg);};
  const view=document.getElementById?.('wiringView');
  const choose=id=>{view.value=id;view.dispatchEvent(new Event('change',{bubbles:true}));};
  const all=[],get=f=>all.find(o=>o.userData.feature===f);
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(o.isMesh&&(['cN2Valve','cN2Regulator','cN2','cN2Cylinder'].includes(o.userData.part)))all.push(o);
  });
  const slice=all.filter(m=>m.userData.n2Section);
  const f=m=>m?.userData.feature||m?.userData.part||'—';
  const named=['n2ValveShank','n2ShutoffValve','n2RegulatorInletNut','n2RegulatorBody',
    'n2RegulatorSeat','n2RegulatorPoppet','n2RegulatorDiaphragm','n2RegulatorSpring',
    'n2RegulatorPickupHP','n2RegulatorPickupLP','n2RegulatorOutlet','n2RegulatorOutletSeal','n2MeteringValveInletNut'];
  for(const name of named)check(!!get(name),'Нет детали '+name);
  if(issues.length)return {issues};
  const ref=m=>m.getWorldPosition(new T.Vector3());
  const R=ref(get('n2RegulatorBody')),V=ref(get('n2ValveShank')),x=V.x-R.x;
  const at=(xx,yy,zz=0)=>new T.Vector3(xx,yy,zz).add(R);
  check(Math.abs(x+8.4)<1e-5&&Math.abs(V.y+2.45-R.y)<1e-5&&Math.abs(V.z-R.z)<1e-5,'Привязки горловины и редуктора');
  const originals=slice.map(o=>[o,o.geometry,o.material]),sides=new Map();
  for(const o of all)for(const m of [o.material].flat()){
    if(!sides.has(m))sides.set(m,m.side);
    m.side=T.DoubleSide;
  }
  const ray=new T.Raycaster();
  const shoot=(p,d,n)=>{
    ray.near=.000001;ray.far=n;ray.set(p,d);
    return ray.intersectObjects(all,false)[0];
  };
  function sweep(name,p,q,r,limit=null){
    const d=q.clone().sub(p),L=d.length();d.normalize();
    const u=new T.Vector3().crossVectors(d,Math.abs(d.z)>.90?new T.Vector3(1,0,0):new T.Vector3(0,0,1)).normalize();
    const v=new T.Vector3().crossVectors(d,u),bad=[];
    const rays=25;
    for(let i=0;i<rays;i++){
      const a=i*2*Math.PI/(rays-1),rr=i?r:0;
      const o=p.clone().addScaledVector(u,rr*Math.cos(a)).addScaledVector(v,rr*Math.sin(a));
      const h=shoot(o,d,L+(limit?.15:0));
      if(limit?(!h||f(h.object)!==limit||Math.abs(h.distance-L)>.00015):!!h)
        bad.push({i,object:f(h?.object),errorMm:h?+((h.distance-L)*10).toFixed(5):null});
    }
    routes.push({name,rays,radiusMm:+(r*10).toFixed(3),limit,bad:bad.slice(0,3)});
    check(!bad.length,name+' · '+JSON.stringify(bad[0]));
  }
  // С двух сторон находим торцы в одном и том же сечении. Так
  // обнаруживаются и щели, и скрытое проникновение деталей друг в друга.
  function seat(label,fn1,fn2,axis,x0,y0,r1,r2){
    const a=get(fn1),b=get(fn2);
    if(!a||!b){issues.push('Нет пары '+label);return;}
    const u=new T.Vector3(...axis),v=new T.Vector3(u.y,-u.x,0),w=new T.Vector3(0,0,1);
    let worst=0;const rays=48;
    for(let k=0;k<rays;k++){
      const phi=(k+.3)*2*Math.PI/24,rad=k<24?r1:r2;
      const p=at(x0,y0).addScaledVector(v,rad*Math.cos(phi)).addScaledVector(w,rad*Math.sin(phi));
      for(const [m,s] of [[a,-1],[b,1]]){
        ray.near=.000001;ray.far=.21;
        ray.set(p.clone().addScaledVector(u,-s*.10),u.clone().multiplyScalar(s));
        const hit=ray.intersectObject(m,false)[0];
        worst=Math.max(worst,hit?Math.abs(hit.distance-.10)*10:1);
      }
    }
    joints.push({label,from:fn1,to:fn2,rays:2*rays,maxMm:+worst.toFixed(5)});
    check(worst<.001,label+' · отклонение '+worst.toFixed(5)+' мм');
  }
  const radialFits=[];
  // Не ограничиваемся диаметрами в исходном профиле. Даже при их
  // совпадении разное количество граней может дать пересечение сеток.
  function radialFit(a,b,origin,axis,r,nominalMm){
    const inner=get(a),outer=get(b),ax=new T.Vector3(...axis).normalize();
    const u=new T.Vector3().crossVectors(ax,Math.abs(ax.x)>.9?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize();
    const v=new T.Vector3().crossVectors(ax,u);
    const samples=192;
    let lo=Infinity,hi=-Infinity;
    for(let k=0;k<samples;k++){
      const phi=(k+.08)*2*Math.PI/samples;
      const dir=u.clone().multiplyScalar(Math.cos(phi)).addScaledVector(v,Math.sin(phi));
      ray.near=.000001;ray.far=r+.1;ray.set(origin,dir);
      const find=m=>ray.intersectObject(m,false).sort((f,g)=>Math.abs(f.distance-r)-Math.abs(g.distance-r))[0]?.distance;
      const ri=find(inner),ro=find(outer);
      const gap=10*(ro-ri);
      lo=Math.min(lo,gap);hi=Math.max(hi,gap);
    }
    radialFits.push({a,b,samples,nominalMm,minMm:+lo.toFixed(6),maxMm:+hi.toFixed(6)});
    check(lo>=-.0001&&Math.max(Math.abs(lo-nominalMm),Math.abs(hi-nominalMm))<=.001,
      a+' → '+b+' по радиусу, мм '+lo.toFixed(5)+'…'+hi.toFixed(5));
  }
  try{
    sweep('горловина',at(x,-4.72),at(x,0),.154);
    sweep('штуцер и накидная гайка',at(x,0),at(-.824,0),.141);
    sweep('запорный орган',at(x,0),at(x,.305),.13,'n2ValveSeal');
    sweep('к разрывной мембране',at(x,-.83),at(x-1.1,0),.046);
    sweep('разрывная мембрана',at(x-1.1,0),at(x-1.99,0),.061,'n2ValveReliefDisc');
    // Прямой осевой луч заканчивается на клапане. Обход клапана и
    // сквозной кольцевой зазор проверяются в 12 угловых положениях.
    sweep('входной торец клапана',at(-.82,0),at(-.70,0),.080,'n2RegulatorPoppet');
    for(let k=0;k<12;k++){
      const ang=k*Math.PI/6,p=(a,r)=>at(a,r*Math.cos(ang),r*Math.sin(ang));
      sweep('вход '+k,p(-.824,0),p(-.824,.335),.025);
      sweep('вокруг затвора '+k,p(-.824,.335),p(-.514,.335),.028);
      sweep('к седлу '+k,p(-.514,.335),p(-.514,.117),.023);
      sweep('кольцевой зазор '+k,p(-.514,.117),p(.032,.117),.025);
    }
    sweep('выход к SS-4BMG',at(0,-.117),at(0,-4.86),.076);
    sweep('под мембраной',at(.10,.85),at(.90,.85),.07,'n2RegulatorDiaphragm');
    sweep('клапан сброса',at(0,.23),at(0,2.58),.052,'n2RegulatorReliefSeal');
    const ang=42*Math.PI/180,h=(s,r,xx=0)=>at(xx,r*Math.cos(ang),s*r*Math.sin(ang));
    sweep('к HP',at(-.81,0),h(1,1.97,-.81),.047);
    sweep('обход камеры LP',h(1,1.97,-.81),h(1,1.97),.047);
    sweep('манометр HP',h(1,1.97),h(1,3.82),.047,'n2RegulatorPickupHP');
    sweep('манометр LP',h(-1,.27),h(-1,3.82),.047,'n2RegulatorPickupLP');
    const wall=shoot(h(1,1.44),h(1,1).sub(R),.55);
    check(f(wall?.object)==='n2RegulatorBody'&&wall.distance>.13&&wall.distance<.15,'Перегородка между HP и LP');
    const X=[1,0,0],Y=[0,1,0];
    seat('хвостовик','n2ValveShank','n2ValveShoulder',Y,x,-2.45,.31,.83);
    seat('основание','n2ValveShoulder','n2ValveBase',Y,x,-2.15,.35,1.13);
    seat('корпус','n2ValveBase','n2ShutoffValve',Y,x,-1.20,.31,1.21);
    seat('боковой порт','n2ShutoffValve','n2ValveOutletBoss',X,x+1,0,.24,.76);
    seat('штуцер','n2ValveOutletBoss','n2ValveOutletNipple',X,x+2.125,0,.23,.76);
    seat('штуцер и прокладка','n2ValveOutletNipple','n2ValveOutletSeal',X,x+3.275,0,.24,.71);
    seat('входная прокладка','n2ValveOutletSeal','n2RegulatorInletStem',X,x+3.355,0,.28,.74);
    seat('опора гайки','n2RegulatorInletStem','n2RegulatorInletNut',X,x+3.615,0,.55,.75);
    seat('вход в корпус','n2RegulatorInletStem','n2RegulatorBody',X,-1.15,0,.28,.405);
    seat('мембрана и корпус','n2RegulatorBody','n2RegulatorDiaphragm',X,.9,0,1.74,1.97);
    seat('мембрана и крышка','n2RegulatorDiaphragm','n2RegulatorBonnet',X,.94,0,1.74,1.97);
    seat('мембрана и тарелка','n2RegulatorDiaphragm','n2RegulatorPlate',X,.94,0,.36,.79);
    seat('шток','n2RegulatorPoppet','n2RegulatorDiaphragm',X,.9,0,.028,.063);
    seat('выход из корпуса','n2RegulatorOutlet','n2RegulatorBody',Y,0,-2.275,.19,.405);
    seat('выходная прокладка','n2RegulatorOutletSeal','n2RegulatorOutlet',Y,0,-2.94,.18,.46);
    seat('переходник','n2MeteringValveInletNut','n2RegulatorOutletSeal',Y,0,-3.04,.28,.43);
    radialFit('n2ValveSpindle','n2ValvePacking',at(x,1.43),Y,.27,0);
    radialFit('n2ValvePacking','n2ShutoffValve',at(x,.915),Y,.285,0);
    radialFit('n2ValvePacking','n2ValveGland',at(x,1.49),Y,.285,0);
    radialFit('n2ValvePacking','n2ValveGlandNut',at(x,2.17),Y,.285,0);
    radialFit('n2ValveOutletBoss','n2ShutoffValve',at(x+1.015,0),X,.82,0);
    radialFit('n2ValveReliefBase','n2ShutoffValve',at(x-1.128,0),X,.60,0);
    radialFit('n2ValveOutletNipple','n2RegulatorInletNut',at(x+3.15,0),X,1.04,.08);
    radialFit('n2RegulatorInletStem','n2RegulatorBody',at(-1.245,0),X,.50,.02);
    radialFit('n2RegulatorSeat','n2RegulatorBody',at(-.33,0),X,.36,0);
    radialFit('n2RegulatorAdjuster','n2RegulatorBonnet',at(3.285,0),X,.38,0);
    radialFit('n2RegulatorOutlet','n2RegulatorBody',at(0,-2.335),Y,.50,.02);
    radialFit('n2RegulatorRelief','n2RegulatorBody',at(0,2.341),Y,.35,.02);
    for(const [sg,suffix] of [[1,'HP'],[-1,'LP']]){
      const axis=[0,Math.cos(ang),sg*Math.sin(ang)];
      radialFit('n2RegulatorPort'+suffix,'n2RegulatorBody',h(sg,2.339),axis,.50,.02);
      radialFit('n2RegulatorStem'+suffix,'n2RegulatorNut'+suffix,h(sg,3.236),axis,.27,.02);
    }
    radialFit('n2RegulatorOutlet','n2MeteringValveInletNut',at(0,-2.801),Y,.50,.02);
    radialFit('n2RegulatorOutletSeal','n2MeteringValveInletNut',at(0,-2.987),Y,.50,.02);
    const box=m=>new T.Box3().setFromObject(get(m),true);
    const coil=box('n2RegulatorSpring');
    check(Math.abs(coil.min.x-R.x-1.08)<.0001&&Math.abs(coil.max.x-R.x-2.74)<.0001,'Обе опоры пружины');
  }finally{
    for(const [m,side] of sides)m.side=side;
  }
  const sections=[];
  if(view){
    try{
      choose('nitrogen');
      root.traverseVisible(o=>{
        if(!o.isMesh)return;
        const detail=api.sectionInfo(o);
        check(!!detail?.title&&!!detail?.lines[0]&&!!detail.length,'Подсказка '+f(o));
        const {geometry:g}=o,attr=g.attributes.position;
        const point=i=>new T.Vector3().fromBufferAttribute(attr,g.index?g.index.getX(i):i);
        const key=v=>v.toArray().map(t=>Math.round(t*1e6)).join('/');
        const edges=new Map();let cap=0,valid=true;
        const count=g.index?.count||attr.count;
        for(let i=0;i<count;i+=3){
          const p=[point(i),point(i+1),point(i+2)],keys=p.map(key);
          if(g.attributes.color){
            if(p.some(v=>v.z>1e-6))valid=false;
            if(p.every(v=>Math.abs(v.z)<1e-7)){
              const area=(p[1].x-p[0].x)*(p[2].y-p[0].y)-(p[2].x-p[0].x)*(p[1].y-p[0].y);
              if(area< -1e-8)valid=false;
              cap+=area/2;
            }
          }
          for(let j=0;j<3;j++){
            const a=keys[j],b=keys[(j+1)%3],edge=a<b?a+'|'+b:b+'|'+a,s=a<b?1:-1;
            if(!edges.has(edge))edges.set(edge,s);
            else{if(edges.get(edge)!==-s)valid=false;edges.set(edge,0);}
          }
        }
        check(valid&&(!g.attributes.color||cap>0)&&[...edges.values()].every(n=>!n),'Открытые рёбра или ориентация '+f(o));
        sections.push({feature:f(o),title:detail?.title,triangles:count/3,areaMm2:+(cap*100).toFixed(4)});
      });
      check(sections.length===31&&slice.length===31,'Состав сечения N₂');
      check(sections.filter(s=>s.areaMm2>0).length>=20,'Сечения корпуса, гаек и втулок');
    }finally{choose('');}
    check(originals.every(([m,g,mat])=>m.geometry===g&&m.material===mat),'Исходные поверхности N₂ после осмотра');
  }
  const rays=rows=>rows.reduce((n,r)=>n+r.rays,0);
  return {radialFits,routes,routeRays:rays(routes),joints,seatRays:rays(joints),sections,issues};
}
