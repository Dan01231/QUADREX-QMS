/* 1.40. QXCSG — конструктивная геометрия тел: объединение, вычитание и пересечение замкнутых многогранников на
   BSP-деревьях (алгоритм csg.js, Evan Wallace, 2011, лицензия MIT — здесь своя реализация того же алгоритма).
   Нужна для корпусов с внутренними полостями (каналы и седло клапана, полость затвора, глухие резьбовые
   отверстия): такое тело — одна деталь, а не набор перекрывающихся фигур.
   Тела строятся из примитивов в локальных координатах детали (1 ед. = 10 мм):
     QXCSG.box([cx,cy,cz], [sx,sy,sz])               — параллелепипед (полные размеры);
     QXCSG.cylinder([x,y,z], [x,y,z], r, seg, r2)    — цилиндр или усечённый конус по оси от точки к точке;
     QXCSG.prism(pts2, z0, z1, seg)                  — выпуклая призма по контуру [[x,y],…] вдоль z;
     QXCSG.lathe([[r,h],…], seg, [x,y,z], axis)      — тело вращения замкнутого профиля вокруг оси axis ('x'|'y'|'z').
   Операции a.union(b), a.subtract(b), a.intersect(b) возвращают новое тело; .toGeometry() — BufferGeometry
   без индекса (позиции и нормали). Перед выводом швы «Т» (вершина соседа на ребре грани) вставляются в рёбра,
   многоугольники разбиваются веером от центра — каждое ребро сетки ровно у двух треугольников (замкнутое тело
   для проверок пересечений), нормали наружу. Объём со знаком проверяется: вывернутое тело переворачивается. */
window.QXCSG = (function(){
  const EPS = 1e-6;
  class V {
    constructor(x, y, z){ this.x = x; this.y = y; this.z = z; }
    clone(){ return new V(this.x, this.y, this.z); }
    neg(){ return new V(-this.x, -this.y, -this.z); }
    plus(a){ return new V(this.x + a.x, this.y + a.y, this.z + a.z); }
    minus(a){ return new V(this.x - a.x, this.y - a.y, this.z - a.z); }
    times(k){ return new V(this.x*k, this.y*k, this.z*k); }
    dot(a){ return this.x*a.x + this.y*a.y + this.z*a.z; }
    cross(a){ return new V(this.y*a.z - this.z*a.y, this.z*a.x - this.x*a.z, this.x*a.y - this.y*a.x); }
    lerp(a, t){ return new V(this.x + (a.x - this.x)*t, this.y + (a.y - this.y)*t, this.z + (a.z - this.z)*t); }
    len(){ return Math.sqrt(this.dot(this)); }
    unit(){ const l = this.len() || 1; return new V(this.x/l, this.y/l, this.z/l); }
  }
  class Vert {
    constructor(p, n){ this.p = p; this.n = n; }
    clone(){ return new Vert(this.p.clone(), this.n.clone()); }
    flip(){ this.n = this.n.neg(); }
    interp(o, t){ return new Vert(this.p.lerp(o.p, t), this.n.lerp(o.n, t)); }
  }
  const COP = 0, FR = 1, BK = 2, SP = 3;
  class Plane {
    constructor(n, w){ this.n = n; this.w = w; }
    clone(){ return new Plane(this.n.clone(), this.w); }
    flip(){ this.n = this.n.neg(); this.w = -this.w; }
    static of(pts){   /* плоскость по Ньюэллу — устойчиво для вытянутых многоугольников */
      let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0;
      for(let i = 0; i < pts.length; i++){ const a = pts[i], b = pts[(i + 1) % pts.length];
        nx += (a.y - b.y)*(a.z + b.z); ny += (a.z - b.z)*(a.x + b.x); nz += (a.x - b.x)*(a.y + b.y); cx += a.x; cy += a.y; cz += a.z; }
      const n = new V(nx, ny, nz).unit(), c = new V(cx/pts.length, cy/pts.length, cz/pts.length);
      return new Plane(n, n.dot(c));
    }
    split(poly, cf, cb, f, b){
      let pt = 0; const ty = new Array(poly.v.length);
      for(let i = 0; i < poly.v.length; i++){ const t = this.n.dot(poly.v[i].p) - this.w, k = t < -EPS ? BK : t > EPS ? FR : COP; pt |= k; ty[i] = k; }
      if(pt === COP){ (this.n.dot(poly.plane.n) > 0 ? cf : cb).push(poly); return; }
      if(pt === FR){ f.push(poly); return; }
      if(pt === BK){ b.push(poly); return; }
      const fv = [], bv = [];
      for(let i = 0; i < poly.v.length; i++){
        const j = (i + 1) % poly.v.length, ti = ty[i], tj = ty[j], vi = poly.v[i], vj = poly.v[j];
        if(ti !== BK) fv.push(vi);
        if(ti !== FR) bv.push(ti !== BK ? vi.clone() : vi);
        if((ti | tj) === SP){ const t = (this.w - this.n.dot(vi.p))/this.n.dot(vj.p.minus(vi.p)), v = vi.interp(vj, t); fv.push(v); bv.push(v.clone()); }
      }
      if(fv.length >= 3) f.push(new Poly(fv, poly.plane));
      if(bv.length >= 3) b.push(new Poly(bv, poly.plane));
    }
  }
  class Poly {
    constructor(v, plane){ this.v = v; this.plane = plane ? plane.clone() : Plane.of(v.map(q => q.p)); }
    clone(){ return new Poly(this.v.map(q => q.clone()), this.plane); }
    flip(){ this.v.reverse(); for(const q of this.v) q.flip(); this.plane.flip(); }
  }
  /* габарит набора многоугольников: многоугольник вне габарита тела целиком снаружи тела — его не нужно резать
     плоскостями дерева (иначе бесконечные плоскости дальних цилиндров дробят большие грани) */
  const bboxOf = polys => { const b = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30]; for(const p of polys) for(const q of p.v){ const P = q.p;
    if(P.x < b[0]) b[0] = P.x; if(P.y < b[1]) b[1] = P.y; if(P.z < b[2]) b[2] = P.z; if(P.x > b[3]) b[3] = P.x; if(P.y > b[4]) b[4] = P.y; if(P.z > b[5]) b[5] = P.z; } return b; };
  const apart = (p, b) => { let x0 = 1e30, y0 = 1e30, z0 = 1e30, x1 = -1e30, y1 = -1e30, z1 = -1e30; for(const q of p.v){ const P = q.p;
    if(P.x < x0) x0 = P.x; if(P.y < y0) y0 = P.y; if(P.z < z0) z0 = P.z; if(P.x > x1) x1 = P.x; if(P.y > y1) y1 = P.y; if(P.z > z1) z1 = P.z; }
    const e = 1e-5; return x1 < b[0] - e || y1 < b[1] - e || z1 < b[2] - e || x0 > b[3] + e || y0 > b[4] + e || z0 > b[5] + e; };
  class Node {
    constructor(polys){ this.plane = null; this.front = null; this.back = null; this.polys = []; this.inv = false; this.box = null; if(polys){ this.box = bboxOf(polys); this.build(polys); } }
    invert(){ this.inv = !this.inv; for(const p of this.polys) p.flip(); if(this.plane) this.plane.flip(); if(this.front) this.front.invert(); if(this.back) this.back.invert(); const t = this.front; this.front = this.back; this.back = t; }
    /* отсечение по корню bsp с учётом габарита: дальние многоугольники — снаружи тела bsp (у вывернутого — внутри) */
    clipFast(polys, bsp){ if(!bsp.box) return bsp.clipPolys(polys); const near = [], far = []; for(const p of polys) (apart(p, bsp.box) ? far : near).push(p);
      return (bsp.inv ? [] : far).concat(near.length ? bsp.clipPolys(near) : []); }
    clipPolys(polys){
      if(!this.plane) return polys.slice();
      let f = [], b = [];
      for(const p of polys) this.plane.split(p, f, b, f, b);
      if(this.front) f = this.front.clipPolys(f);
      b = this.back ? this.back.clipPolys(b) : [];
      return f.concat(b);
    }
    clipTo(bsp){ this.polys = this.clipFast(this.polys, bsp); if(this.front) this.front.clipTo(bsp); if(this.back) this.back.clipTo(bsp); }
    all(){ let p = this.polys.slice(); if(this.front) p = p.concat(this.front.all()); if(this.back) p = p.concat(this.back.all()); return p; }
    build(polys){
      if(!polys.length) return;
      if(!this.plane) this.plane = polys[0].plane.clone();
      const f = [], b = [];
      for(const p of polys) this.plane.split(p, this.polys, this.polys, f, b);
      if(f.length){ if(!this.front) this.front = new Node(); this.front.build(f); }
      if(b.length){ if(!this.back) this.back = new Node(); this.back.build(b); }
    }
  }
  class Solid {
    constructor(polys){ this.polys = polys || []; }
    clone(){ return new Solid(this.polys.map(p => p.clone())); }
    union(o){ const a = new Node(this.clone().polys), b = new Node(o.clone().polys);
      a.clipTo(b); b.clipTo(a); b.invert(); b.clipTo(a); b.invert(); a.build(b.all()); return new Solid(a.all()); }
    subtract(o){ const a = new Node(this.clone().polys), b = new Node(o.clone().polys);
      a.invert(); a.clipTo(b); b.clipTo(a); b.invert(); b.clipTo(a); b.invert(); a.build(b.all()); a.invert(); return new Solid(a.all()); }
    intersect(o){ const a = new Node(this.clone().polys), b = new Node(o.clone().polys);
      a.invert(); b.clipTo(a); b.invert(); a.clipTo(b); b.clipTo(a); a.build(b.all()); a.invert(); return new Solid(a.all()); }
    unionAll(list){ let s = this; for(const o of list) s = s.union(o); return s; }
    subtractAll(list){ let s = this; for(const o of list) s = s.subtract(o); return s; }
    /* сдвиг/поворот: f(V) → V для точек, g(V) → V для нормалей */
    map(f, g){ return new Solid(this.polys.map(p => new Poly(p.v.map(q => new Vert(f(q.p), g ? g(q.n) : q.n.clone()))))); }
    translate(dx, dy, dz){ return this.map(p => new V(p.x + dx, p.y + dy, p.z + dz)); }
    volume(){ let v = 0; for(const p of this.polys){ const a = p.v[0].p; for(let i = 1; i + 1 < p.v.length; i++) v += a.dot(p.v[i].p.cross(p.v[i + 1].p))/6; } return v; }
    toGeometry(opt = {}){
      const T = opt.THREE || (typeof THREE !== 'undefined' ? THREE : window.THREE);
      /* 1) слияние совпадающих вершин (решётка 1e-6 с соседними ячейками) — общие рёбра становятся точно общими */
      const Q = 1e-6, CS = 4*Q, cells = new Map(), canon = [];
      const keyOf = (x, y, z) => x + ',' + y + ',' + z;
      const snap = p => {
        const ix = Math.floor(p.x/CS), iy = Math.floor(p.y/CS), iz = Math.floor(p.z/CS);
        for(let dx = -1; dx <= 1; dx++) for(let dy = -1; dy <= 1; dy++) for(let dz = -1; dz <= 1; dz++){
          const c = cells.get(keyOf(ix + dx, iy + dy, iz + dz)); if(!c) continue;
          for(const k of c){ const q = canon[k]; if(Math.abs(q.x - p.x) <= 2*Q && Math.abs(q.y - p.y) <= 2*Q && Math.abs(q.z - p.z) <= 2*Q) return k; } }
        const k = canon.length; canon.push(p.clone()); const kk = keyOf(ix, iy, iz); if(!cells.has(kk)) cells.set(kk, []); cells.get(kk).push(k); return k;
      };
      let polys = this.polys.map(p => ({ids: p.v.map(q => snap(q.p)), n: p.v.map(q => q.n.unit()), plane: p.plane}))
        .map(p => { const ids = [], n = []; for(let i = 0; i < p.ids.length; i++){ if(p.ids[i] !== p.ids[(i + p.ids.length - 1) % p.ids.length]){ ids.push(p.ids[i]); n.push(p.n[i]); } } return {ids, n, plane: p.plane}; })
        .filter(p => p.ids.length >= 3);
      /* 2) швы «Т»: вершины, лежащие на ребре многоугольника, вставляются в это ребро */
      for(let pass = 0; pass < 4; pass++){
        const edges = new Map(); for(const p of polys) for(let i = 0; i < p.ids.length; i++){ const a = p.ids[i], b = p.ids[(i + 1) % p.ids.length]; edges.set(a + '_' + b, (edges.get(a + '_' + b) || 0) + 1); }
        const used = new Set(); for(const p of polys) for(const k of p.ids) used.add(k);
        let gx0 = 1e30, gy0 = 1e30, gz0 = 1e30, gx1 = -1e30, gy1 = -1e30, gz1 = -1e30;
        for(const k of used){ const P = canon[k]; gx0 = Math.min(gx0, P.x); gy0 = Math.min(gy0, P.y); gz0 = Math.min(gz0, P.z); gx1 = Math.max(gx1, P.x); gy1 = Math.max(gy1, P.y); gz1 = Math.max(gz1, P.z); }
        const G = Math.max(gx1 - gx0, gy1 - gy0, gz1 - gz0)/48 || 1, grid = new Map(), gk = (i, j, k) => i + '|' + j + '|' + k;
        for(const k of used){ const P = canon[k], c = gk(Math.floor((P.x - gx0)/G), Math.floor((P.y - gy0)/G), Math.floor((P.z - gz0)/G)); if(!grid.has(c)) grid.set(c, []); grid.get(c).push(k); }
        const near = (A, B) => { const out = [], i0 = Math.floor((Math.min(A.x, B.x) - gx0)/G - 1e-9), i1 = Math.floor((Math.max(A.x, B.x) - gx0)/G + 1e-9),
          j0 = Math.floor((Math.min(A.y, B.y) - gy0)/G - 1e-9), j1 = Math.floor((Math.max(A.y, B.y) - gy0)/G + 1e-9), k0 = Math.floor((Math.min(A.z, B.z) - gz0)/G - 1e-9), k1 = Math.floor((Math.max(A.z, B.z) - gz0)/G + 1e-9);
          for(let i = i0; i <= i1; i++) for(let j = j0; j <= j1; j++) for(let k = k0; k <= k1; k++){ const c = grid.get(gk(i, j, k)); if(c) for(const q of c) out.push(q); } return out; };
        let changed = false;
        for(const p of polys){
          const ids = [], n = [];
          for(let i = 0; i < p.ids.length; i++){
            const a = p.ids[i], b = p.ids[(i + 1) % p.ids.length]; ids.push(a); n.push(p.n[i]);
            if(edges.has(b + '_' + a)) continue;
            const A = canon[a], B = canon[b], AB = B.minus(A), L2 = AB.dot(AB); if(L2 < 1e-18) continue;
            const ins = [];
            for(const k of near(A, B)){ if(k === a || k === b) continue; const P = canon[k], t = P.minus(A).dot(AB)/L2; if(t <= 1e-9 || t >= 1 - 1e-9) continue;
              const d = P.minus(A.plus(AB.times(t))); if(d.dot(d) < 4*Q*Q) ins.push([t, k]); }
            if(ins.length){ ins.sort((u, w) => u[0] - w[0]); const nb = p.n[(i + 1) % p.ids.length]; for(const [t, k] of ins){ ids.push(k); n.push(p.n[i].lerp(nb, t).unit()); } changed = true; }
          }
          p.ids = ids; p.n = n;
        }
        if(!changed) break;
      }
      /* 3) треугольники: тройки — как есть, остальное — веер от центра (без вырожденных треугольников) */
      const pos = [], nrm = [];
      const put = (P, N) => { pos.push(P.x, P.y, P.z); nrm.push(N.x, N.y, N.z); };
      for(const p of polys){
        const m = p.ids.length;
        if(m === 3){ for(let i = 0; i < 3; i++) put(canon[p.ids[i]], p.n[i]); continue; }
        /* строго выпуклый многоугольник без точек на рёбрах — веер от первой вершины (m − 2 треугольника) */
        let convex = true; const pn = p.plane.n;
        for(let i = 0; i < m && convex; i++){ const a = canon[p.ids[i]], b = canon[p.ids[(i + 1) % m]], c = canon[p.ids[(i + 2) % m]], cr = b.minus(a).cross(c.minus(b));
          if(cr.dot(pn) <= 1e-12*(1 + b.minus(a).len()*c.minus(b).len()*1e6)) convex = false; }
        if(convex){ for(let i = 1; i + 1 < m; i++){ put(canon[p.ids[0]], p.n[0]); put(canon[p.ids[i]], p.n[i]); put(canon[p.ids[i + 1]], p.n[i + 1]); } continue; }
        let C = new V(0, 0, 0), CN = new V(0, 0, 0); for(let i = 0; i < m; i++){ C = C.plus(canon[p.ids[i]]); CN = CN.plus(p.n[i]); }
        C = C.times(1/m); CN = CN.len() > 1e-9 ? CN.unit() : p.plane.n;
        for(let i = 0; i < m; i++){ const j = (i + 1) % m; put(C, CN); put(canon[p.ids[i]], p.n[i]); put(canon[p.ids[j]], p.n[j]); }
      }
      /* 4) объём со знаком: отрицательный — перевернуть обход */
      let vol = 0; for(let i = 0; i < pos.length; i += 9){ const a = new V(pos[i], pos[i+1], pos[i+2]), b = new V(pos[i+3], pos[i+4], pos[i+5]), c = new V(pos[i+6], pos[i+7], pos[i+8]); vol += a.dot(b.cross(c))/6; }
      if(vol < 0){ for(let i = 0; i < pos.length; i += 9) for(let k = 0; k < 3; k++){ const t = pos[i+3+k]; pos[i+3+k] = pos[i+6+k]; pos[i+6+k] = t; const u = nrm[i+3+k]; nrm[i+3+k] = nrm[i+6+k]; nrm[i+6+k] = u; }
        for(let i = 0; i < nrm.length; i++) nrm[i] = -nrm[i]; }
      const g = new T.BufferGeometry();
      // Texture coordinates for machined and cast faces, including the walls of drilled holes.
      // Project each triangle onto its dominant plane; the same local position always has
      // the same scale, even where a boolean operation has subdivided a face.
      const uv = [];
      for(let i=0;i<pos.length;i+=9){
        const a = new V(pos[i+3]-pos[i], pos[i+4]-pos[i+1], pos[i+5]-pos[i+2]);
        const b = new V(pos[i+6]-pos[i], pos[i+7]-pos[i+1], pos[i+8]-pos[i+2]);
        const n = a.cross(b), axes = [Math.abs(n.x),Math.abs(n.y),Math.abs(n.z)];
        const dominant = axes.indexOf(Math.max(...axes));
        for(let k=i;k<i+9;k+=3) uv.push(pos[k+(dominant+1)%3]/5, pos[k+(dominant+2)%3]/5);
      }
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
      if(typeof g.tri === 'function') for(let i = 0; i < pos.length/3; i += 3) g.tri(i, i + 1, i + 2);   /* стаб проверок (verify3d): треугольники для растра */
      if(g.computeBoundingBox) g.computeBoundingBox(); if(g.computeBoundingSphere) g.computeBoundingSphere();
      g.userData = Object.assign(g.userData || {}, {csg: true, volume: Math.abs(vol)});
      return g;
    }
  }
  const v3 = a => new V(a[0], a[1], a[2]);
  const poly = (pts, nrm) => new Poly(pts.map((p, i) => new Vert(p, Array.isArray(nrm) ? nrm[i] : nrm)));
  /* ориентация: многоугольники примитивов обходятся против часовой стрелки при взгляде снаружи */
  function orient(polys){ const s = new Solid(polys); if(s.volume() < 0) for(const p of s.polys){ p.v.reverse(); p.plane.flip(); }
    for(const p of s.polys){ const n0 = p.plane.n; for(const q of p.v) if(q.n.dot(n0) < 0) q.n = q.n.neg(); }   /* нормали вершин — наружу */
    return s; }
  function box(c, s){
    const [cx, cy, cz] = c, hx = s[0]/2, hy = s[1]/2, hz = s[2]/2, P = (i, j, k) => new V(cx + i*hx, cy + j*hy, cz + k*hz), out = [];
    out.push(poly([P(-1,-1,-1), P(-1,-1,1), P(-1,1,1), P(-1,1,-1)], new V(-1,0,0)));
    out.push(poly([P(1,-1,-1), P(1,1,-1), P(1,1,1), P(1,-1,1)], new V(1,0,0)));
    out.push(poly([P(-1,-1,-1), P(1,-1,-1), P(1,-1,1), P(-1,-1,1)], new V(0,-1,0)));
    out.push(poly([P(-1,1,-1), P(-1,1,1), P(1,1,1), P(1,1,-1)], new V(0,1,0)));
    out.push(poly([P(-1,-1,-1), P(-1,1,-1), P(1,1,-1), P(1,-1,-1)], new V(0,0,-1)));
    out.push(poly([P(-1,-1,1), P(1,-1,1), P(1,1,1), P(-1,1,1)], new V(0,0,1)));
    return orient(out);
  }
  const basis = ax => { const a = ax.unit(), t = Math.abs(a.x) < .9 ? new V(1,0,0) : new V(0,1,0), u = a.cross(t).unit(), w = a.cross(u).unit(); return [a, u, w]; };
  function cylinder(A, B, r, seg = 32, r2){
    const a = v3(A), b = v3(B), [ax, u, w] = basis(b.minus(a)), R2 = r2 === undefined ? r : r2, out = [];
    const L = b.minus(a).len(), slope = (r - R2)/L;   /* нормаль боковой поверхности конуса */
    const rim = (c, rr, k) => { const t = k/seg*Math.PI*2; return c.plus(u.times(Math.cos(t)*rr)).plus(w.times(Math.sin(t)*rr)); };
    const sn = k => { const t = k/seg*Math.PI*2; return u.times(Math.cos(t)).plus(w.times(Math.sin(t))).plus(ax.times(slope)).unit(); };
    for(let k = 0; k < seg; k++){
      out.push(poly([a, rim(a, r, k + 1), rim(a, r, k)], ax.neg()));
      out.push(poly([b, rim(b, R2, k), rim(b, R2, k + 1)], ax));
      out.push(poly([rim(a, r, k), rim(a, r, k + 1), rim(b, R2, k + 1), rim(b, R2, k)], [sn(k), sn(k + 1), sn(k + 1), sn(k)]));
    }
    return orient(out.filter(p => p.v.length >= 3));
  }
  /* выпуклая призма: контур в плоскости xy, выдавливание по z от z0 до z1 */
  function prism(pts, z0, z1){
    const out = [], n = pts.length, P = (i, z) => new V(pts[i % n][0], pts[i % n][1], z);
    out.push(poly(pts.map((_, i) => P(n - 1 - i, z0)), new V(0,0,-1)));
    out.push(poly(pts.map((_, i) => P(i, z1)), new V(0,0,1)));
    for(let i = 0; i < n; i++){ const a = P(i, z0), b = P(i + 1, z0), e = b.minus(a), nn = new V(e.y, -e.x, 0).unit(); out.push(poly([a, b, P(i + 1, z1), P(i, z1)], nn)); }
    return orient(out);
  }
  /* тело вращения: профиль [[r, h], …] (замкнутый, r ≥ 0), ось — 'x' | 'y' | 'z' через точку o */
  function lathe(profile, seg = 48, o = [0, 0, 0], axis = 'y', relief){
    const O = v3(o), A = axis === 'x' ? new V(1,0,0) : axis === 'z' ? new V(0,0,1) : new V(0,1,0);
    const U = axis === 'x' ? new V(0,1,0) : axis === 'z' ? new V(1,0,0) : new V(0,0,1), W = A.cross(U);
    const pr = profile.slice(); if(pr[0][0] === pr[pr.length - 1][0] && pr[0][1] === pr[pr.length - 1][1]) pr.pop();
    const P = (r, h, k) => { const t = k/seg*Math.PI*2; if(relief)r=relief(r,h,k%seg); return O.plus(A.times(h)).plus(U.times(Math.cos(t)*r)).plus(W.times(Math.sin(t)*r)); };
    const out = [];
    for(let i = 0; i < pr.length; i++){
      const [r0, h0] = pr[i], [r1, h1] = pr[(i + 1) % pr.length]; if(r0 < 1e-12 && r1 < 1e-12) continue;
      const dr = r1 - r0, dh = h1 - h0;   /* нормаль образующей в плоскости (r, h): (dh, −dr) — знак уточняет orient() */
      const nn = k => { const t = k/seg*Math.PI*2, l = Math.hypot(dh, dr) || 1; return U.times(Math.cos(t)*dh/l).plus(W.times(Math.sin(t)*dh/l)).plus(A.times(-dr/l)); };
      for(let k = 0; k < seg; k++){
        const q = [];
        q.push([P(r0, h0, k), nn(k)]); if(r0 > 1e-12) q.push([P(r0, h0, k + 1), nn(k + 1)]);
        q.push([P(r1, h1, k + 1), nn(k + 1)]); if(r1 > 1e-12) q.push([P(r1, h1, k), nn(k)]);
        if(relief&&q.length===4){
          // У насечки торец зуба может быть неплоским. Две грани с собственными
          // нормалями дают замкнутый контур вплоть до границы фаски.
          const [a,b,c,d]=q.map(v=>v[0]);
          const triangle=(a,b,c)=>poly([a,b,c],b.minus(a).cross(c.minus(a)).unit());
          out.push(triangle(a,b,c),triangle(a,c,d));
        }else if(q.length>=3)out.push(new Poly(q.map(([p,n])=>new Vert(p,n))));
      }
    }
    return orient(out);
  }
  /* геометрия неизменных тел строится один раз за сеанс (пересборка сцены и смена модуля её переиспользуют) */
  const cache = new Map();
  /* Для постоянных тел конфигураций A–D автономный выпуск может содержать точный
     результат этого же алгоритма. Любой сбой распаковки возвращает обычный
     построитель. Копия кэша существует только в памяти текущей страницы. */
  const preparedKeys = [];
  let preparing = null;
  async function readPrepared(row){
    const {key,vertices:n,unique:u,volume,sha256,blob} = row;
    if(!Number.isInteger(n)||n<3||n>500000||n%3||!Number.isInteger(u)||u<1||u>65535||
       !Number.isFinite(volume)||volume<=0||cache.has(key))return;
    const packed = typeof Uint8Array.fromBase64 === 'function'
      ? Uint8Array.fromBase64(blob) : Uint8Array.from(atob(blob), c=>c.charCodeAt(0));
    const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
    const binary = await new Response(stream).arrayBuffer();
    if(binary.byteLength!==32*u+2*n)return;
    const table = new Uint32Array(binary,0,8*u), deltas = new Uint16Array(binary,32*u,n);
    const out = new Uint32Array(n*8);
    let id = 0;
    for(let i=0;i<n;i++){
      id = (id+deltas[i])&65535;
      if(id>=u)return;
      for(let k=0;k<3;k++){
        out[3*i+k] = table[u*k+id];
        out[3*n+3*i+k] = table[u*(k+3)+id];
      }
      out[6*n+2*i] = table[6*u+id];
      out[6*n+2*i+1] = table[7*u+id];
    }
    const hash = await crypto.subtle.digest('SHA-256',out);
    const hex = Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
    if(hex!==sha256||cache.has(key))return;
    const geometry = new THREE.BufferGeometry();
    const attr = (start,size)=>new THREE.BufferAttribute(new Float32Array(out.buffer,start*n*4,size*n),size);
    geometry.setAttribute('position',attr(0,3));
    geometry.setAttribute('normal',attr(3,3));
    geometry.setAttribute('uv',attr(6,2));
    geometry.computeBoundingBox();geometry.computeBoundingSphere();
    geometry.userData={csg:true,volume};
    cache.set(key,geometry);
    return key;
  }
  function prepareFixed(){
    if(preparing)return preparing;
    const source = document.getElementById('qx-prepared-solids');
    if(!source||!window.THREE||!window.DecompressionStream||!window.crypto?.subtle)return null;
    preparing = (async()=>{
      try{
        const rows=JSON.parse(source.content.textContent);
        source.remove();
        // Пакеты небольшими группами, с передачей управления браузеру между ними.
        // Порядок ключей не зависит от очередности завершения распаковки.
        for(let i=0;i<rows.length;i+=8){
          const ready=await Promise.all(rows.slice(i,i+8).map(r=>readPrepared(r).catch(()=>null)));
          preparedKeys.push(...ready.filter(Boolean));
        }
      }catch{ /* Обычная сборка доступна без подготовленных данных. */ }
    })();
    return preparing;
  }

  return {Solid, V, box, cylinder, prism, lathe,prepareFixed,prepared:()=>preparedKeys.slice(),
    geometry(key, build){ let g = cache.get(key); if(!g){ g = build().toGeometry(); cache.set(key, g); } return g; },
    /* меш из тела: QXCSG.mesh(key, () => solid, material) */
    mesh(key, build, mat){ const T = typeof THREE !== 'undefined' ? THREE : window.THREE, m = new T.Mesh(this.geometry(key, build), mat); m.userData.csg = key; return m; }};
})();
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/csg.js");
