/* Обмер вершин фактической сцены C в миллиметрах. Профили генератора при
   проверке не читаются. Выполняется в браузере на автономной странице. */
export function checkColumn(){
  const a=window._qx3d,root=a.getAssembly(),current=QXInlets.scene;
  const issues=[],checks=[],parts=new Map(),diameters=[],sections=[];
  const verify=(ok,label)=>{if(!ok)issues.push(label);else checks.push(label);};
  const nearly=(a,b)=>Number.isFinite(a)&&Math.abs(a-b)<.00012;
  const feature=o=>o.userData.feature;
  const matching=/^(capillary(Quartz|Sleeve|EntryFerrule|ExitFerrule|Insulator|InletCone|ExitNozzle)|stage1EntranceWall|skimmer(Cone|Holder|Diaphragm))$/;
  root.updateMatrixWorld(true);
  root.traverse(o=>{if(o.isMesh&&matching.test(feature(o)))parts.set(feature(o),o);});
  verify(parts.size===11,'11 тел на оси ввода C');
  function measure(o){
    const xyz=o.geometry.getAttribute('position'),p=new THREE.Vector3(),points=[];
    let ri=Infinity,ro=-Infinity,z0=Infinity,z1=-Infinity;
    for(let i=0;i<xyz.count;i++){
      p.fromBufferAttribute(xyz,i).applyMatrix4(o.matrixWorld).multiplyScalar(10);
      const r=Math.hypot(p.x,p.y);
      ri=Math.min(ri,r);ro=Math.max(ro,r);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z);
      points.push([+r.toFixed(4),+p.z.toFixed(4)]);
    }
    const rz=[...new Set(points.map(v=>v.join('/')))].map(v=>v.split('/').map(Number));
    return {ri,ro,z0,z1,rz};
  }
  function closed(o){
    // Половинки не должны терять грани сечения. Каждое ориентированное
    // ребро ровно один раз встречается в противоположном направлении.
    const geo=o.geometry,v=geo.getAttribute('position'),edges=new Map();
    const key=i=>{
      const k=geo.index?geo.index.getX(i):i;
      return [v.getX(k),v.getY(k),v.getZ(k)].map(x=>Math.round(x*1e6)).join(',');
    };
    const N=geo.index?.count||v.count;
    for(let i=0;i<N;i+=3){
      const ids=[key(i),key(i+1),key(i+2)];
      if(new Set(ids).size!==3)return false;
      for(let j=0;j<3;j++){
        const a=ids[j],b=ids[(j+1)%3],k=a<b?a+' '+b:b+' '+a;
        const edge=edges.get(k)||[0,0];
        edge[0]++;edge[1]+=a<b?1:-1;edges.set(k,edge);
      }
    }
    return [...edges.values()].every(([n,balance])=>n===2&&balance===0);
  }
  const obj=Object.fromEntries([...parts].map(([name,o])=>[name,measure(o)]));
  const {capillaryQuartz:q,capillarySleeve:s,capillaryExitFerrule:e,capillaryEntryFerrule:i,
    capillaryInletCone:input,capillaryExitNozzle:output,stage1EntranceWall:wall,
    skimmerHolder:holder,skimmerCone:cone,skimmerDiaphragm:disc}=obj;
  verify([...parts.values()].every(closed),'Замкнутые внешние и внутренние грани всех одиннадцати деталей');
  verify(nearly(q.z1-q.z0,100)&&nearly(q.ri*2,.15)&&nearly(q.ro*2,.375),'Кварц 0,15 × 0,375 × 100 мм');
  verify(nearly(input.z1,s.z0)&&nearly(q.z0,s.z0)&&nearly(q.z1,s.z1)&&nearly(output.z0,q.z1),'Торцы верхнего наконечника, гильзы, кварца и сопла совпадают');
  verify([i,e].every(v=>nearly(v.ri,q.ro)&&nearly(v.ro,s.ri)&&nearly(v.z1-v.z0,2))&&nearly(i.z0,q.z0)&&nearly(e.z1,q.z1),'Посадка двух уплотнений по внутренней и наружной границам');
  verify(nearly(s.ro,wall.ri)&&output.rz.some(([r,z])=>nearly(r,wall.ri)&&nearly(z,wall.z1)),'Бурт выходного сопла входит в расточку входной стенки');
  verify(nearly(cone.ri*2,.2)&&nearly(disc.ri*2,.3)&&nearly(holder.z0-cone.z0,7.5)&&nearly(cone.ro,6.2),'Апертура скиммера 0,20 и диафрагмы 0,30 мм');
  verify(holder.rz.some(([r,z])=>nearly(r,cone.ro)&&nearly(z,cone.z1))&&nearly(holder.ri,6),'Уступ скиммера опирается на дно выборки, Ø12 мм на выходе');
  const original=new Map([...parts.values()].map(o=>[o,[o.geometry,o.material]]));
  for(const key of ['capillary','skimmer']){
    const ok=a.wiringView(key),active=[];
    root.traverseVisible(o=>{if(o.isMesh)active.push(o);});
    const solid=active.every(closed);
    verify(ok&&solid&&active.length===(key==='capillary'?4:2),'Разрез '+key+' закрыт и содержит только входящие детали');
    sections.push({key,count:active.length,solid});
    a.wiringView('');
    verify([...original].every(([o,[g,m]])=>g===o.geometry&&m===o.material),'Восстановление тел и материалов '+key);
  }
  const set=(id,value)=>{
    const el=document.getElementById(id);
    if(el.type==='checkbox')el.checked=value;else el.value=value;
    for(const ev of ['input','change'])el.dispatchEvent(new Event(ev,{bubbles:true}));
  };
  const field=document.getElementById('bcCapillary'),initial=field.value;
  const checked=document.getElementById('inletApply3d').checked;
  const start=document.getElementById('bcStart');
  set('inletApply3d',true);
  a.wiringView('capillary');
  const pose=JSON.stringify(a.cameraState());
  set('bcCapillary','.21');
  verify(a.wiringState().id==='capillary'&&JSON.stringify(a.cameraState())===pose&&document.getElementById('wiringNote').textContent.includes('0,21'),'Ракурс разреза сохранён при изменении прохода');
  a.wiringView('');
  for(const d of [.05,.15,.21,.30]){
    set('bcCapillary',d);
    const mesh=parts.get('capillaryQuartz'),v=measure(mesh),r=QXInlets.evaluate();
    const spec=current.inventory.find(row=>row.id===mesh.userData.componentId).spec;
    verify(nearly(v.ri*2,d)&&nearly(v.ro*2,.375)&&closed(mesh)&&nearly(r.options.diameterMm,d)&&spec.includes('ID '+d.toFixed(2)+' / OD 0.375')&&mesh.userData.componentText===spec,'Совпадение геометрии, расчёта и спецификации при '+d+' мм');
    verify(start.disabled===!r.withinScenario,'Блокировка пуска при '+d+' мм');
    diameters.push({idMm:+(v.ri*2).toFixed(4),odMm:+(v.ro*2).toFixed(4),load:r.qInMbarLs,allowed:r.withinScenario});
  }
  set('bcCapillary','');
  verify(start.disabled&&field.getAttribute('aria-invalid')==='true'&&QXInlets.start()===false&&current.state.t<0,'Пустое поле оставляет цикл выключенным');
  set('bcCapillary','.08');set('bcLiquidFlow',0);
  verify(start.disabled&&QXInlets.evaluate().qLiquidMbarLs===0,'Сухой режим рассчитывает откачку без подачи пробы');
  set('bcLiquidFlow',1);set('inletApply3d',false);
  verify(!start.disabled&&nearly(measure(parts.get('capillaryQuartz')).ri*2,.15),'Отключённые настройки возвращают номинал');
  set('inletApply3d',true);
  verify(!start.disabled&&nearly(measure(parts.get('capillaryQuartz')).ri*2,.08),'Повторное включение восстанавливает проход');
  set('bcCapillary',initial);set('inletApply3d',checked);
  verify(a.getAssembly()===root&&QXInlets.scene===current,'Сборка и камера не пересозданы при изменении диаметра');
  return {issues,checks,sections,diameters};
}
