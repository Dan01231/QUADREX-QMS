/* QUADREX-QMS. Общие детали внутренних соединений. Длины — в единицах сцены (0,1 на мм).
   Трасса идёт от плоскости первого контакта до плоскости второго. Концы прямые.
   Жила и изоляция — два замкнутых объёма с разными радиусами и отдельными торцами.
   Разводка внутри покупных устройств иллюстрирует устройство, это не заводская распиновка. */
var QXConnections = (function(){
  const V = (p)=>Array.isArray(p) ? new THREE.Vector3(p[0], p[1], p[2]) : p.clone();
  const tuple = p=>[p.x,p.y,p.z];
  const diff = (a,b)=>a.clone().sub(b).normalize();
  const axis = (i,n=1)=>{const p=[0,0,0];p[i]=n;return V(p);};
  function route(points, radius){
    const pts=points.map(V), out=[pts[0]], last=pts.length-1;
    if(last<1 || pts.some((p,i)=>i>0 && p.distanceTo(pts[i-1])<1e-5))throw new Error('Совпали точки трассы '+points);
    for(let i=1;i<last;i++){
      const p=pts[i],a=pts[i-1],b=pts[i+1],u=diff(p,a),v=diff(b,p);
      if(u.dot(v)>.99999)continue;
      const h=Math.min(Array.isArray(radius)?radius[i-1]:radius,p.distanceTo(a)*.455,p.distanceTo(b)*.455);
      const start=p.clone().addScaledVector(u,-h),end=p.clone().addScaledVector(v,h);
      const n=Math.ceil(Math.acos(Math.max(-1,u.dot(v)))*4)+1;
      for(let j=0;j<=n;j++){
        const t=j/n, s=1-t;
        out.push(start.clone().multiplyScalar(s*s).addScaledVector(p,2*t*s).addScaledVector(end,t*t));
      }
    }
    out.push(pts[last]);return out;
  }
  // Параллельный перенос нормали. Изоляция по 12 граням, жила по 10.
  // Внутренний радиус с учетом апофемы (1/cos(π/12) < 1,055) и технологического зазора.
  function sweep(points,r,jacket,strip,facets=10,fitEnd){
    const L=points.length-1, p=points.map(V);
    const tangents=p.map((pt,i)=>i===0 ? diff(p[1],pt) : i===L ? diff(pt,p[i-1]) :
      diff(pt,p[i-1]).add(diff(p[i+1],pt)).normalize());
    if(jacket){
      p[0].addScaledVector(tangents[0],Math.min(strip,p[0].distanceTo(p[1])*.38));
      p[L].addScaledVector(tangents[L],-Math.min(strip,p[L].distanceTo(p[L-1])*.38));
    }
    let u=axis(Math.abs(tangents[0].y)>.82?0:1);
    const frames=tangents.map(t=>{
      u=u.clone().addScaledVector(t,-t.dot(u)).normalize();
      const v=t.clone().cross(u);
      return Array.from({length:facets},(_,j)=>{
        const theta=2*Math.PI*j/facets;
        return u.clone().multiplyScalar(Math.cos(theta)).addScaledVector(v,Math.sin(theta));
      });
    });
    if(fitEnd)fitEnd(frames[L]);
    const pos=[],norm=[],index=[];
    const vertex=(x,n)=>{pos.push(x.x,x.y,x.z);norm.push(n.x,n.y,n.z);return pos.length/3-1;};
    const ring=(i,R,side,face)=>frames[i].map(n=>vertex(p[i].clone().addScaledVector(n,R),face||n.clone().multiplyScalar(side)));
    const stripRings=(a,b,flip)=>{
      for(let j=0;j<facets;j++){const k=(j+1)%facets;
        if(flip)index.push(a[j],b[j],a[k],a[k],b[j],b[k]);
        else index.push(a[j],a[k],b[j],a[k],b[k],b[j]);
      }
    };
    const skin=(R,sgn)=>{let prev=ring(0,R,sgn);for(let i=1;i<=L;i++){
      const next=ring(i,R,sgn);stripRings(prev,next,sgn<0);prev=next;
    }};
    skin(r,1);if(jacket)skin(jacket,-1);
    for(const i of [0,L]){
      const t=tangents[i].clone().multiplyScalar(i===0?-1:1),edge=ring(i,r,1,t);
      if(jacket)stripRings(edge,ring(i,jacket,1,t),i===0);
      else{
        const c=vertex(p[i],t);
        for(let j=0;j<facets;j++){const k=(j+1)%facets;index.push(c,edge[i?j:k],edge[i?k:j]);}
      }
    }
    const g=new THREE.BufferGeometry();
    g._qxSweep={rows:p.length,facets,inner:!!jacket,pipe:false,radius:r};
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));
    if(g.setIndex)g.setIndex(index);
    else for(let i=0;i<index.length;i+=3)g.tri(index[i],index[i+1],index[i+2]);
    // Используется также независимым анализатором tools/vision.
    if(jacket){g._path=p;g._tubeR=r;g._jacketBore=jacket*Math.cos(Math.PI/facets);}
    return g;
  }
  // У исходного шестигранного кольца inner задан до вершины. Сохраняем
  // минимальный свет между гранями при переходе на круглую расточку.
  function hexBore(inner){
    const segments=48;
    return {segments,radius:inner*Math.cos(Math.PI/6)/Math.cos(Math.PI/segments)};
  }
  // Замыкаем окружность исходной вершиной. Повторный расчёт sin(2π)
  // давал на шве почти совпадающие точки и нулевые треугольники.
  function roundHole(radius,segments=48){
    const path=new THREE.Path();
    path.moveTo(radius,0);
    for(let i=1;i<segments;i++){
      const a=-2*Math.PI*i/segments;
      path.lineTo(radius*Math.cos(a),radius*Math.sin(a));
    }
    path.closePath();
    return path;
  }
  // Контур ответной части D-Sub. Угол стенки и шаг 2,77 мм —
  // Amphenol L177SDXHXXSOL2RM5, лист 1. Габариты ниши и центры контактов
  // задаёт компоновка каждого блока. Скругление и толщина стенки проектные.
  function dSub(cx,cy,width,height,bodyHeight,cut=false){
    const p=cut?new THREE.Path():new THREE.Shape(),pts=[];
    const rad=Math.PI/180,tilt=10,corner=(.277+height-bodyHeight)/2;
    const top=height/2-corner,upper=width/2-corner;
    const lower=upper-2*top*Math.tan(tilt*rad);
    if(!(top>0&&lower>0&&corner>0))throw Error('Габарит D-Sub');
    const arc=(x,y,a,b)=>{
      const n=(b-a)/10;
      for(let i=0;i<=n;i++){
        const u=(a+10*i)*rad;
        pts.push([cx+x+corner*Math.cos(u),cy+y+corner*Math.sin(u)]);
      }
    };
    arc(lower,-top,-90,-tilt);arc(upper,top,-tilt,90);
    arc(-upper,top,90,180+tilt);arc(-lower,-top,180+tilt,270);
    if(cut)pts.reverse();
    p.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)p.lineTo(...pts[i]);
    p.closePath();return p;
  }
  function kit(parent,part,circuit,onMesh){
    const mats=new Map();
    function mat(color,m=.06,rough=.58){
      if(typeof color!=='number')return color;
      const k=[color,m,rough].join('.');
      if(!mats.has(k))mats.set(k,new THREE.MeshStandardMaterial({color,metalness:m,roughness:rough}));
      return mats.get(k);
    }
    const copper=mat(0xd48c4d,.74,.28),tin=mat(0xd2d5da,.75,.32),gold=mat(0xe0b654,.63,.3),
      board=mat(0x136557),carbon=mat(0x20262d),ceramic=mat(0xe2d8c2),steel=mat(0x8695a4,.6,.38);
    function tag(o,feature){
      o.userData.part=part;o.userData.circuit=circuit;
      if(feature)o.userData.feature=feature;
      if(onMesh)onMesh(o);
      return o;
    }
    function place(m,feature,center){
      if(center)m.position.copy(V(center));tag(m,feature);parent.add(m);return m;
    }
    const mesh=(feature,geometry,color,center)=>place(new THREE.Mesh(geometry,mat(color)),feature,center);
    const box=(feature,center,size,color)=>mesh(feature,new THREE.BoxGeometry(...size),color,center);
    function pin(feature,a,b,r,color,inner=0,seg=16){
      const p=V(a),q=V(b),len=p.distanceTo(q);
      if(!(len>0))throw new Error('Длина контакта '+feature);
      if(inner&&seg===6){
        const {radius,segments}=hexBore(inner);
        if(!(radius<r*Math.cos(Math.PI/6)))throw new Error('Тонкая стенка '+feature);
        // Внешние вершины и исходная ориентация граней остаются на месте.
        const profile=new THREE.Shape();
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3,x=r*Math.sin(a),y=-r*Math.cos(a);
          if(i)profile.lineTo(x,y);else profile.moveTo(x,y);
        }
        profile.closePath();
        profile.holes.push(roundHole(radius,segments));
        const g=new THREE.ExtrudeGeometry(profile,{depth:len,bevelEnabled:false,curveSegments:segments/2});
        g.rotateX(-Math.PI/2);
        const m=mesh(feature,g,color,p);
        m.quaternion.setFromUnitVectors(axis(1),diff(q,p));
        m.userData.hexSleeve={acrossFlats:r*Math.sqrt(3),clearance:inner*Math.sqrt(3),segments};
        return m;
      }
      const g=inner ?
        new THREE.LatheGeometry([[inner,0],[r,0],[r,len],[inner,len],[inner,0]].map(([x,y])=>new THREE.Vector2(x,y)),seg):
        new THREE.CylinderGeometry(r,r,len,seg);
      const m=mesh(feature,g,color,inner?p:p.clone().lerp(q,.5));
      m.quaternion.setFromUnitVectors(axis(1),diff(q,p));
      return m;
    }
    // Выдавленная панель с отверстиями. Координаты отверстий для нормалей X,Y,Z соответственно (z,y), (x,z), (x,y).
    function panel(feature,i,start,end,rect,holes,color){
      const s=Array.isArray(rect)?new THREE.Shape():rect;
      if(Array.isArray(rect)){
        const [u,v,w,h]=rect;
        if(h===undefined)s.absarc(u,v,w,0,Math.PI*2,false);
        else {s.moveTo(u,v);s.lineTo(u+w,v);s.lineTo(u+w,v+h);s.lineTo(u,v+h);s.closePath();}
      }
      for(const hole of holes||[]){
        if(!Array.isArray(hole)){s.holes.push(hole);continue;}
        const [x,y,r,b]=hole;
        const p=new THREE.Path();
        if(b){p.moveTo(x-r/2,y-b/2);p.lineTo(x-r/2,y+b/2);p.lineTo(x+r/2,y+b/2);p.lineTo(x+r/2,y-b/2);p.closePath();}
        else p.absarc(x,y,r,0,Math.PI*2,true);
        s.holes.push(p);
      }
      const g=new THREE.ExtrudeGeometry(s,{depth:end-start,bevelEnabled:false,curveSegments:10});
      if(i===0){g.rotateY(-Math.PI/2);g.translate(end,0,0);}
      if(i===1){g.rotateX(Math.PI/2);g.translate(0,end,0);}
      if(i===2)g.translate(0,0,start);
      return mesh(feature,g,color);
    }
    // Действительные контакты — площадки, штыри и заделки на концах трассы.
    function wire(feature,from,to,corners,r,color,bend,opts={}){
      const path=opts.smooth?corners.map(V):route(corners,bend||6*r),rc=opts.core||r*.51;
      const lead=mesh(feature,sweep(path,rc,0,0),opts.conductor||copper);
      const sleeve=mesh(feature+'Insulation',sweep(path,r,rc*1.055,opts.strip??r*1.65,12),color);
      const link={from,to,route:path.map(tuple),radius:r,conductor:rc};
      lead.userData.link=link;lead.userData.closedSweep=true;
      sleeve.userData.wireEnds=link;
      sleeve.userData.closedSweep=true;sleeve.userData.cableRadius=r;
      sleeve.userData.centerline=sleeve.geometry._path.map(tuple);
      return {lead,sleeve,link};
    }
    function rigid(feature,from,to,corners,r,color,bend){
      const path=route(corners,bend||4*r),g=sweep(path,r,0,0);
      g._path=path;g._tubeR=r;
      const m=mesh(feature,g,color||tin);
      m.userData.closedSweep=true;m.userData.link={from,to,route:path.map(tuple),radius:r,conductor:r};
      return m;
    }
    return {place,mesh,tag,box,pin,panel,wire,rigid,mat,copper,tin,gold,board,carbon,ceramic,steel};
  }
  return {kit,route,sweep,hexBore,roundHole,dSub};
})();
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/connections.js");
