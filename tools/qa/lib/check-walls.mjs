// Проверка поверхностей в реальной сборке. Функция передаётся Playwright
// целиком, без доступа к исходным координатам построителя.
export function checkChamberWalls(mode){
  const T=THREE,group=_qx3d.getAssembly(),all=[],issues=[],walls=[];
  const check=(test,message)=>{if(!test)issues.push(message)};
  const vec=(...v)=>new T.Vector3(...v),mm=x=>+(10*x).toFixed(6);
  group.updateMatrixWorld(true);
  group.traverseVisible(o=>{if(o.isMesh)all.push(o)});
  const list=all.filter(o=>o.geometry.userData?.feature==='closedPerforatedWall');
  const geom=o=>o.geometry.attributes.position;
  const id=o=>o.userData.feature||o.userData.part||'';
  // Проверяются ориентация каждой грани относительно трёх вершинных
  // нормалей и попарная встречная укладка рёбер, включая границы портов.
  function verify(o){
    const p=geom(o),norm=o.geometry.attributes.normal;
    const seen=new Map(),edges=new Map(),tri=new T.Triangle(),dir=vec(),normal=vec();
    const xyz=t=>Math.round(t*1e5);
    let flipped=0,degenerate=0,invalid=0,missing=0;
    const point=v=>{
      const key=xyz(v.x)+','+xyz(v.y)+','+xyz(v.z);
      if(!seen.has(key))seen.set(key,seen.size+1);
      return seen.get(key);
    };
    function edge(a,b){
      const key=Math.min(a,b)*1000000+Math.max(a,b),sign=a<b?1:-1;
      if(!edges.has(key))edges.set(key,sign);
      else{
        if(edges.get(key)!==-sign)invalid++;
        edges.set(key,0);
      }
    }
    for(let i=0;i<p.count;i+=3){
      tri.a.fromBufferAttribute(p,i);tri.b.fromBufferAttribute(p,i+1);tri.c.fromBufferAttribute(p,i+2);
      const a=point(tri.a),b=point(tri.b),c=point(tri.c);
      edge(a,b);edge(b,c);edge(c,a);
      if(!(tri.getArea()>1e-10))degenerate++;
      tri.getNormal(dir);
      for(let j=i;j<i+3;j++)if(!(normal.fromBufferAttribute(norm,j).dot(dir)>0)){
        flipped++;break;
      }
    }
    for(const flag of edges.values())if(flag)missing++;
    // Замкнутая стенка без боковых отверстий топологически эквивалентна
    // тору. Каждый дополнительный проход уменьшает V − E + F на два.
    const faces=p.count/3,euler=seen.size-edges.size+faces,ports=-euler/2;
    const ok=seen.size<1000000&&!o.geometry.index&&ports>0&&Number.isInteger(ports)&&
       !invalid&&!missing&&!flipped&&!degenerate;
    const row={part:o.userData.part,feature:id(o),faces,vertices:seen.size,ports,invalid,missing,flipped,degenerate,ok};
    check(ok,'Нарушение сетки '+id(o));walls.push(row);
  }
  for(const o of list)verify(o);
  const ports=walls.map(r=>r.ports).sort().join(',');
  check(ports===({A:'3,3,4',B:'1,2,3,3,4,4',C:'1,1,2,3,3,3,4,4',D:'3,3,4'})[mode],'Число проёмов '+ports);

  // Радиальные сечения и прижимная плоскость сигнального разъёма.
  const single=key=>all.find(o=>o.userData.feature===key);
  const shell=list.find(o=>o.userData.detectorEnvelope),nut=single('bncNut');
  if(!nut||!shell)throw Error('Не удалось найти камеру и разъём детектора');
  const layered=['bncSignalPin','bncInnerBraze','bncDielectric','bncOuterBraze','bncNeck'].map(single);
  const stops=all.filter(o=>o.userData.feature==='bncBayonet'),barrel=single('bncBarrel');
  const bounds=o=>new T.Box3().setFromObject(o),center=o=>bounds(o).getCenter(vec());
  const at=center(nut),r0=bounds(nut).min.x,wall=r0-bounds(layered[4]).min.x;
  const pos=geom(shell),small=[];
  const evaluate=v=>v.applyMatrix4(shell.matrixWorld);
  // Для лучей нужна только область отверстия. Оставляем все треугольники,
  // чья проекция пересекает контрольное окно 16 × 16 мм.
  const windowBox=new T.Box3(vec(r0-2*wall,at.y-.8,at.z-.8),vec(r0+.1,at.y+.8,at.z+.8));
  const triangle=new T.Triangle(),box=new T.Box3();
  for(let i=0;i<pos.count;i+=3){
    const a=evaluate(triangle.a.fromBufferAttribute(pos,i)),b=evaluate(triangle.b.fromBufferAttribute(pos,i+1)),
      c=evaluate(triangle.c.fromBufferAttribute(pos,i+2));
    if(box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c).intersectsBox(windowBox))
        small.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(small,3));
  const temp=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));
  const signs=new Map(),ray=new T.Raycaster();
  const hit=(o,start,dir)=>{
    ray.set(start,dir);ray.far=1.5;
    const list=ray.intersectObject(o,false);
    if(!list.length)throw Error('Пропуск поверхности '+id(o));
    return [list[0].distance,list.at(-1).distance];
  };
  let bearing=0,gap=Infinity,maximum=0,inner=Infinity,outer=Infinity,landing=0;
  const count=360,tracks=[.01,.10,.30,.50,.80,1],levels=[.01,.2,.5,.7,.95];
  const baseR=3.8232/10,padR=5.31/10;
  const along=vec(1,0,0),back=vec(-1,0,0),c=vec();
  try{
    for(const o of [nut,...layered,barrel,...stops]){
      const mat=o.material;if(!signs.has(mat))signs.set(mat,mat.side);mat.side=T.DoubleSide;
    }
    for(let i=0;i<count;i++){
      const a=(i+.271)*Math.PI*2/count,rad=vec(0,Math.cos(a),Math.sin(a));
      for(const f of tracks){
        c.copy(at).addScaledVector(rad,baseR+f*(padR-baseR));
        c.x=r0-.01;const face=hit(nut,c,along)[0];
        c.x=r0+.01;const body=hit(temp,c,back)[0];
        bearing=Math.max(bearing,Math.abs(face+body-.02));
      }
      for(const f of levels){
        c.set(r0-wall+wall*f,at.y,at.z);
        const spans=layered.map(o=>hit(o,c,rad));
        for(let k=1;k<spans.length;k++)maximum=Math.max(maximum,Math.abs(spans[k][0]-spans[k-1][1]));
        inner=Math.min(inner,spans[1][1]-spans[1][0]);
        outer=Math.min(outer,spans[3][1]-spans[3][0]);
        gap=Math.min(gap,hit(temp,c,rad)[0]-spans[4][1]);
      }
    }
    for(const stop of stops){
      const mid=center(stop),dir=vec(0,Math.sign(mid.y-at.y),0),radius=bounds(stop).getSize(vec()).x/2;
      for(let i=0;i<96;i++){
        const a=(i+.13)*Math.PI/48;
        for(const r of [.3,.68,.98]){
          c.set(mid.x+radius*r*Math.cos(a),at.y,at.z+radius*r*Math.sin(a));
          const base=hit(stop,c,dir)[0],wall=hit(barrel,c,dir)[1];
          landing=Math.max(landing,Math.abs(base-wall));
        }
      }
    }
  }finally{
    for(const [mat,side] of signs)mat.side=side;
    g.dispose();temp.material.dispose();
  }
  check(bearing<1e-5&&gap>.01,'Опора или отверстие сигнального разъёма');
  check(maximum<1e-5&&inner>.0029&&outer>.0039,'Сопряжение штыря, керамики и наружного экрана');
  check(stops.length===2&&landing<1e-5,'Посадка байонетных упоров');
  check(Math.abs(bounds(layered[0]).max.x-bounds(single('bncSocket')).min.x)<1e-5,'Торцы штыря и гнезда');
  for(const ix of [1,3]){
    const b=bounds(layered[ix]);
    check(Math.abs(b.min.x-r0+wall)<1e-5&&Math.abs(b.max.x-r0)<1e-5,'Границы пояска припоя');
  }
  const bnc={bearingPoints:count*tracks.length,maxSeatGapMm:mm(bearing),radialPoints:count*levels.length,
    minBoreClearanceMm:mm(gap),maxLayerGapMm:mm(maximum),minInnerBrazeMm:mm(inner),minOuterBrazeMm:mm(outer),
    lugPoints:stops.length*96*3,maxLugGapMm:mm(landing)};
  return {ok:!issues.length,walls,bnc,issues};
}
