/* Детектор z-fighting в браузере (настоящая three.js сцена).
   1) копланарные перекрытия плоских граней разных мешей (ключ плоскости + обрезка треугольников);
   2) соосные поверхности вращения (Cylinder/Lathe) с совпадающим радиусом на общем участке оси. */
window.__qxZF = function(opts){
  opts = opts || {};
  const EPS = opts.eps || 5e-4;           // допуск по расстоянию до плоскости, ед. сцены (0,005 мм)
  const MINA = opts.minArea || 2e-4;      // мин. суммарная площадь пары, ед.² (0,02 мм²)
  const A = _qx3d.getAssembly(); A.updateMatrixWorld(true);
  const vis = o => { for(let n=o;n;n=n.parent) if(!n.visible) return false; return true; };
  const tag = o => { for(let n=o;n;n=n.parent) if(n.userData && n.userData.part) return n.userData.part; return ''; };
  const meshes = [], mats = [], insts = [];
  const SKIP = new Set(opts.skipTypes || []);
  A.traverse(o => { if(o.isMesh && vis(o) && o.geometry && o.geometry.attributes && o.geometry.attributes.position && !SKIP.has(o.geometry.type)){
    if(o.isInstancedMesh){ const im = new THREE.Matrix4(); for(let k=0;k<o.count;k++){ o.getMatrixAt(k, im); meshes.push(o); mats.push(o.matrixWorld.clone().multiply(im)); insts.push(k); } }
    else { meshes.push(o); mats.push(o.matrixWorld); insts.push(-1); } } });
  const desc = (m, mi) => {
    const g = m.geometry, p = g.parameters || {}; if(!g.boundingBox) g.computeBoundingBox();
    const b = (mi !== undefined && insts[mi] >= 0) ? g.boundingBox.clone().applyMatrix4(mats[mi]) : new THREE.Box3().setFromObject(m), c = b.getCenter(new THREE.Vector3());
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    const keep = {}; for(const k of ['radius','radiusTop','radiusBottom','height','radialSegments','tube','tubularSegments','segments','width','depth','innerRadius','outerRadius','thetaSegments','widthSegments']) if(p[k] !== undefined) keep[k] = +(+p[k]).toFixed(4);
    return {inst: mi !== undefined ? insts[mi] : -1, name: m.name || '', part: tag(m), feature: m.userData.feature || '', type: g.type, params: keep,
            center: c.toArray().map(v => +v.toFixed(3)), size: b.getSize(new THREE.Vector3()).toArray().map(v => +v.toFixed(3)),
            color: mat && mat.color ? '#' + mat.color.getHexString() : '', side: mat ? mat.side : -1, opacity: mat ? mat.opacity : 1, transparent: !!(mat && mat.transparent),
            map: !!(mat && mat.map), metal: mat && mat.metalness !== undefined ? +mat.metalness.toFixed(2) : 0, rough: mat && mat.roughness !== undefined ? +mat.roughness.toFixed(2) : 0, matId: mat ? mat.uuid.slice(0,6) : ''};
  };
  // ---------- 1) плоскости ----------
  let nt = 0; const counts = [];
  for(const m of meshes){ const g = m.geometry; const c = g.index ? g.index.count/3 : g.attributes.position.count/3; counts.push(c); nt += c; }
  const TM = new Int32Array(nt), TP = new Float64Array(nt*9), TN = new Float64Array(nt*3), TD = new Float64Array(nt), TS = new Int8Array(nt);
  const buckets = new Map(); let ti = 0;
  const v = new THREE.Vector3();
  meshes.forEach((m, mi) => {
    const g = m.geometry, pos = g.attributes.position, idx = g.index, mw = mats[mi];
    const P = new Float64Array(pos.count*3);
    for(let i=0;i<pos.count;i++){ v.fromBufferAttribute(pos, i).applyMatrix4(mw); P[3*i]=v.x; P[3*i+1]=v.y; P[3*i+2]=v.z; }
    const n = counts[mi];
    for(let t=0;t<n;t++){
      const i0 = idx ? idx.getX(3*t) : 3*t, i1 = idx ? idx.getX(3*t+1) : 3*t+1, i2 = idx ? idx.getX(3*t+2) : 3*t+2;
      const ax=P[3*i0],ay=P[3*i0+1],az=P[3*i0+2],bx=P[3*i1],by=P[3*i1+1],bz=P[3*i1+2],cx=P[3*i2],cy=P[3*i2+1],cz=P[3*i2+2];
      const ux=bx-ax,uy=by-ay,uz=bz-az,wx=cx-ax,wy=cy-ay,wz=cz-az;
      let nx=uy*wz-uz*wy, ny=uz*wx-ux*wz, nz=ux*wy-uy*wx; const L=Math.hypot(nx,ny,nz);
      if(L < 1e-9) continue;
      nx/=L; ny/=L; nz/=L;
      let s = 1; if(Math.abs(nx) > 1e-4 ? nx < 0 : (Math.abs(ny) > 1e-4 ? ny < 0 : nz < 0)) s = -1;
      const cnx=nx*s, cny=ny*s, cnz=nz*s, d = cnx*ax+cny*ay+cnz*az;
      TM[ti]=mi; TP.set([ax,ay,az,bx,by,bz,cx,cy,cz], ti*9); TN[3*ti]=cnx; TN[3*ti+1]=cny; TN[3*ti+2]=cnz; TD[ti]=d; TS[ti]=s;
      const key = Math.round(cnx*400)+','+Math.round(cny*400)+','+Math.round(cnz*400)+','+Math.floor(d/EPS);
      let arr = buckets.get(key); if(!arr){ arr = []; buckets.set(key, arr); } arr.push(ti);
      ti++;
    }
  });
  // 2D-обрезка выпуклых многоугольников (Sutherland–Hodgman)
  const clip = (subj, clipPoly) => {
    let out = subj;
    for(let i=0;i<clipPoly.length;i++){
      const a = clipPoly[i], b = clipPoly[(i+1)%clipPoly.length], inp = out; out = [];
      if(!inp.length) break;
      const side = p => (b[0]-a[0])*(p[1]-a[1]) - (b[1]-a[1])*(p[0]-a[0]);
      for(let j=0;j<inp.length;j++){
        const P = inp[j], Q = inp[(j+1)%inp.length], sp = side(P), sq = side(Q);
        if(sp >= 0) out.push(P);
        if((sp >= 0) !== (sq >= 0)){ const t = sp/(sp-sq); out.push([P[0]+(Q[0]-P[0])*t, P[1]+(Q[1]-P[1])*t]); }
      }
    }
    return out;
  };
  const area2 = poly => { let s=0; for(let i=0;i<poly.length;i++){ const a=poly[i], b=poly[(i+1)%poly.length]; s += a[0]*b[1]-b[0]*a[1]; } return s/2; };
  const pairs = new Map();
  const seen = new Set();
  for(const [key, arr] of buckets){
    const parts = key.split(','), bin = +parts[3];
    let cand = arr.slice();
    for(const db of [-1, 1]){ const k2 = parts[0]+','+parts[1]+','+parts[2]+','+(bin+db); const a2 = buckets.get(k2); if(a2) cand = cand.concat(a2); }
    // все ли треугольники в одном меше?
    let multi = false; for(const t of cand) if(TM[t] !== TM[cand[0]]){ multi = true; break; }
    if(!multi) continue;
    // базис плоскости
    const t0 = arr[0], nx=TN[3*t0], ny=TN[3*t0+1], nz=TN[3*t0+2];
    let ex=[1,0,0]; if(Math.abs(nx) > .9) ex=[0,1,0];
    let e1=[ny*ex[2]-nz*ex[1], nz*ex[0]-nx*ex[2], nx*ex[1]-ny*ex[0]]; const l1=Math.hypot(...e1); e1=e1.map(q=>q/l1);
    const e2=[ny*e1[2]-nz*e1[1], nz*e1[0]-nx*e1[2], nx*e1[1]-ny*e1[0]];
    const proj = t => { const o=t*9, pts=[]; for(let k=0;k<3;k++){ const x=TP[o+3*k],y=TP[o+3*k+1],z=TP[o+3*k+2]; pts.push([x*e1[0]+y*e1[1]+z*e1[2], x*e2[0]+y*e2[1]+z*e2[2]]); } if(area2(pts) < 0) pts.reverse(); return pts; };
    const P2 = cand.map(t => { const p = proj(t); return {t, p, x0: Math.min(p[0][0],p[1][0],p[2][0]), x1: Math.max(p[0][0],p[1][0],p[2][0]), y0: Math.min(p[0][1],p[1][1],p[2][1]), y1: Math.max(p[0][1],p[1][1],p[2][1])}; });
    P2.sort((a,b) => a.x0 - b.x0);
    for(let i=0;i<P2.length;i++){
      const A1 = P2[i];
      for(let j=i+1;j<P2.length && P2[j].x0 <= A1.x1;j++){
        const B1 = P2[j];
        if(TM[A1.t] === TM[B1.t]) continue;
        if(B1.y0 > A1.y1 || B1.y1 < A1.y0) continue;
        if(Math.abs(TD[A1.t] - TD[B1.t]) > EPS) continue;
        const pk = A1.t < B1.t ? A1.t+'_'+B1.t : B1.t+'_'+A1.t; if(seen.has(pk)) continue; seen.add(pk);
        const inter = clip(A1.p, B1.p); if(inter.length < 3) continue;
        const ar = Math.abs(area2(inter)); if(ar < 1e-9) continue;
        const ma = TM[A1.t], mb = TM[B1.t], same = TS[A1.t] === TS[B1.t];
        const k = ma < mb ? ma+'|'+mb : mb+'|'+ma;
        let rec = pairs.get(k); if(!rec){ rec = {a: Math.min(ma,mb), b: Math.max(ma,mb), sameArea: 0, oppArea: 0, plane: [nx,ny,nz,TD[A1.t]].map(q=>+q.toFixed(4))}; pairs.set(k, rec); }
        if(same) rec.sameArea += ar; else rec.oppArea += ar;
      }
    }
  }
  const out = [];
  for(const rec of pairs.values()){
    const ma = meshes[rec.a], mb = meshes[rec.b];
    const sideA = (Array.isArray(ma.material)?ma.material[0]:ma.material).side, sideB = (Array.isArray(mb.material)?mb.material[0]:mb.material).side;
    const ds = sideA === THREE.DoubleSide || sideB === THREE.DoubleSide;
    const area = rec.sameArea + (ds ? rec.oppArea : 0);
    if(area < MINA) continue;
    const da = desc(ma, rec.a), db = desc(mb, rec.b);
    const differs = da.color !== db.color || da.map || db.map || ma.material !== mb.material;
    out.push({kind: 'plane', area: +area.toFixed(5), sameArea: +rec.sameArea.toFixed(5), oppArea: +rec.oppArea.toFixed(5), differs, same: ma === mb, plane: rec.plane, A: da, B: db});
  }
  if(opts.planeOnly){ out.sort((x,y) => y.area - x.area); return {meshes: meshes.length, triangles: ti, planeHits: out.length, coaxHits: 0, plane: out.slice(0, opts.limit || 400), coax: []}; }
  // ---------- 2) соосные поверхности вращения ----------
  const revs = [];
  meshes.forEach((m, mi) => {
    const g = m.geometry, p = g.parameters || {};
    if(g.type === 'CylinderGeometry' || g.type === 'CylinderBufferGeometry'){
      const pos = g.attributes.position, rs = p.radialSegments, row = rs + 1, hs = p.heightSegments || 1;
      if(pos.count < row*(hs+1)) return;
      const top = new THREE.Vector3(), bot = new THREE.Vector3(), q = new THREE.Vector3();
      const MW = mats[mi];
      for(let i=0;i<row-1;i++){ top.add(q.fromBufferAttribute(pos, i).applyMatrix4(MW)); bot.add(q.fromBufferAttribute(pos, hs*row + i).applyMatrix4(MW)); }
      top.multiplyScalar(1/(row-1)); bot.multiplyScalar(1/(row-1));
      const rT = q.fromBufferAttribute(pos, 0).applyMatrix4(MW).distanceTo(top), rB = q.fromBufferAttribute(pos, hs*row).applyMatrix4(MW).distanceTo(bot);
      const ax = top.clone().sub(bot), L = ax.length(); if(L < 1e-6) return; ax.divideScalar(L);
      const full = Math.abs((p.thetaLength ?? Math.PI*2) - Math.PI*2) < 1e-6;
      revs.push({mi, o: bot, ax, prof: [[0, rB], [L, rT]], n: rs, full, theta: [p.thetaStart ?? 0, p.thetaLength ?? Math.PI*2]});
    } else if(g.type === 'LatheGeometry' || g.type === 'LatheBufferGeometry'){
      const pts = p.points; if(!pts || pts.length < 2) return;
      const o = new THREE.Vector3(0,0,0).applyMatrix4(mats[mi]), y1 = new THREE.Vector3(0,1,0).applyMatrix4(mats[mi]);
      const ax = y1.sub(o); const sc = ax.length(); ax.divideScalar(sc);
      const ys = pts.map(pp => pp.y), ymin = Math.min(...ys);
      const full = Math.abs((p.phiLength ?? Math.PI*2) - Math.PI*2) < 1e-6;
      revs.push({mi, o, ax, prof: pts.map(pp => [pp.y*sc, pp.x*sc]), n: p.segments, full, lathe: true});
    }
  });
  const rAt = (prof, t) => { // r(t) по ломаной профиля (участки с монотонным t)
    const res = [];
    for(let i=0;i<prof.length-1;i++){ const [t0,r0] = prof[i], [t1,r1] = prof[i+1]; const lo = Math.min(t0,t1), hi = Math.max(t0,t1);
      if(t >= lo - 1e-9 && t <= hi + 1e-9){ if(Math.abs(t1-t0) < 1e-9) res.push(r0, r1); else res.push(r0 + (r1-r0)*(t-t0)/(t1-t0)); } }
    return res;
  };
  // Совпадение радиусов само по себе не отличает две наложенные
  // оболочки от втулки, обхватывающей штырь. Возможную посадку
  // подтверждаем по всему профилю и по граням двух реальных сеток.
  // Любая неоднозначность оставляет пару в списке дефектов.
  function radialSeat(a,b,pb,lo,hi,perp,dot){
    if(!a.full||!b.full||a.n!==b.n||a.n<6||perp>1e-6||1-Math.abs(dot)>1e-12||
       insts[a.mi]>=0||insts[b.mi]>=0)return null;
    const knots=[lo,hi,...a.prof.map(p=>p[0]),...pb.map(p=>p[0])].filter(t=>t>=lo&&t<=hi).sort((x,y)=>x-y);
    const span=(prof,t)=>{
      const rs=rAt(prof,t);
      if(rs.length===1)return [0,rs[0]];
      return rs.length===2?[Math.min(...rs),Math.max(...rs)]:null;
    };
    let held=null,length=0;
    const stations=[];
    for(let i=1;i<knots.length;i++){
      const t0=knots[i-1],t1=knots[i],d=t1-t0;
      if(d<1e-7)continue;
      const pair=t=>{
        const ra=span(a.prof,t),rb=span(pb,t);
        if(!ra||!rb)return null;
        // Один наружный профиль должен целиком находиться в расточке
        // второго. Между узлами профиля оба радиуса меняются линейно.
        if(ra[1]<=rb[0]+1e-6)return {inner:0,gap:rb[0]-ra[1],r:ra[1]};
        if(rb[1]<=ra[0]+1e-6)return {inner:1,gap:ra[0]-rb[1],r:rb[1]};
        return null;
      };
      const l=pair(t0+d*.25),r=pair(t0+d*.75);
      if(!l||!r||l.inner!==r.inner||held!==null&&held!==l.inner)return null;
      held=l.inner;
      const g0=1.5*l.gap-.5*r.gap,g1=1.5*r.gap-.5*l.gap;
      if(Math.min(g0,g1)<-1e-6)return null;
      if(Math.max(g0,g1)<=1e-6&&Math.min(l.r,r.r)>1e-4){
        stations.push([(t0+t1)/2,(l.r+r.r)/2]);length+=d;
      }
    }
    if(!stations.length)return null;
    const origin=new THREE.Vector3(),dir=new THREE.Vector3(),ray=new THREE.Raycaster();
    const u=new THREE.Vector3().crossVectors(a.ax,Math.abs(a.ax.x)>.91?
      new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0)).normalize(),v=new THREE.Vector3().crossVectors(a.ax,u);
    const mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
    const shells=[a,b].map(({mi})=>{
      const m=new THREE.Mesh(meshes[mi].geometry,mat);
      m.matrixWorld.copy(mats[mi]);return m;
    });
    let gap=0,samples=0;
    try{
      for(const [t,r] of stations){
        origin.copy(a.o).addScaledVector(a.ax,t);
        for(let k=0;k<2*a.n;k++){
          const angle=(k+.327)*Math.PI/a.n;
          dir.copy(u).multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle));
          ray.set(origin,dir);
          const face=(m,outer)=>{
            const hits=ray.intersectObject(m,false);
            const h=outer?hits[hits.length-1]:hits[0];
            if(!h||!h.face||h.distance>r+1e-6||h.distance<r*Math.cos(Math.PI/a.n)-1e-6)return null;
            const normal=h.face.normal.clone().transformDirection(m.matrixWorld);
            if((outer?1:-1)*normal.dot(dir)<.1)return null;
            return {normal,d:h.distance};
          };
          const inFace=face(shells[held],true),outFace=face(shells[1-held],false);
          if(!inFace||!outFace||inFace.normal.dot(outFace.normal)>-.999999)return null;
          gap=Math.max(gap,Math.abs(inFace.d-outFace.d));
          if(gap>1e-6)return null;
          samples++;
        }
      }
    }finally{mat.dispose();}
    return {samples,axialMm:+(length*10).toFixed(6),maxGapMm:+(gap*10).toFixed(8),opposed:true};
  }
  const coax = [];
  for(let i=0;i<revs.length;i++) for(let j=i+1;j<revs.length;j++){
    const a = revs[i], b = revs[j]; if(a.mi === b.mi || (meshes[a.mi] === meshes[b.mi] && insts[a.mi] < 0)) continue;
    const dot = a.ax.dot(b.ax); if(Math.abs(dot) < 0.99995) continue;
    const dv = b.o.clone().sub(a.o), along = dv.dot(a.ax), perp = dv.clone().addScaledVector(a.ax, -along).length();
    if(perp > 2e-3) continue;
    // профиль b в координате оси a
    const pb = b.prof.map(([t,r]) => [along + t*Math.sign(dot), r]);
    const ta = a.prof.map(q=>q[0]), tb = pb.map(q=>q[0]);
    const lo = Math.max(Math.min(...ta), Math.min(...tb)), hi = Math.min(Math.max(...ta), Math.max(...tb));
    if(hi - lo < 0.005) continue;
    const sagA = (a.n ? Math.max(...a.prof.map(q=>q[1]))*(1-Math.cos(Math.PI/a.n)) : 0), sagB = (b.n ? Math.max(...b.prof.map(q=>q[1]))*(1-Math.cos(Math.PI/b.n)) : 0);
    const tol = Math.max(sagA, sagB) + 2e-4;
    let hit = 0, N = 40, rr = 0;
    for(let k=0;k<=N;k++){ const t = lo + (hi-lo)*k/N; const ra = rAt(a.prof, t), rb = rAt(pb, t);
      let best = Infinity; for(const x of ra) for(const y of rb) if(x > 1e-4 && y > 1e-4) best = Math.min(best, Math.abs(x-y));
      if(best < tol){ hit++; rr = ra[0]; } }
    if(hit >= 3) { const da = desc(meshes[a.mi], a.mi), db = desc(meshes[b.mi], b.mi); coax.push({kind: 'coax', seat:radialSeat(a,b,pb,lo,hi,perp,dot), len: +((hi-lo)*hit/(N+1)).toFixed(4), r: +rr.toFixed(4), tol: +tol.toFixed(5), differs: da.color !== db.color || da.map || db.map || meshes[a.mi].material !== meshes[b.mi].material, A: da, B: db}); }
  }
  out.sort((x,y) => y.area - x.area); coax.sort((x,y) => y.len - x.len);
  return {meshes: meshes.length, triangles: ti, planeHits: out.length, coaxHits: coax.length, plane: out.slice(0, opts.limit || 400), coax: coax.slice(0, opts.limit || 400)};
};
