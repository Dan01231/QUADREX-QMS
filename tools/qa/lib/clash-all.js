/* 1.40. Полный скан пересечений тел по всей сцене: window.__qxClashAll(opt) → {stats, findings, allowed}
   Для каждой пары видимых мешей с пересекающимися габаритами проверяются вершины одного меша внутри другого —
   в обе стороны, в том числе внутри одной детали (part): гайка в шейке насоса и разъём в корпусе блока — тоже части
   одного узла. «Внутри» имеет смысл только для замкнутых мешей: замкнутость проверяется по рёбрам (каждое ребро
   ровно у двух треугольников после сварки вершин по положению), а не по типу геометрии. Лучи ищутся по дереву
   габаритов (BVH) треугольников меша в мировых координатах. Вершина сдвигается внутрь своего тела по нормали на
   opt.touch (0,004 = 0,04 мм) — касание поверхностей пересечением не считается. Внутри — нечётное число пересечений
   по двум из трёх косых лучей. Глубина — расстояние от вершины до ближайшего треугольника тела (по тому же дереву).
   Законные вхождения (не находки, а allowed с причиной): сварные швы и валики (weld/bead/seam), прокладки и уплотнения
   (gasket/ORing/seal/ferrule), резьба (thread/tapped), крепёж с крепежом (стержень в гайке), метка userData.embedded
   на детали или её группе (запрессовка, заливка, вварка — с причиной в метке; объект {why, with:[...]} — только с
   перечисленными деталями: подстрока «деталь/признак» партнёра). Слияние тел одной детали из одного
   материала (бобышка в корпусе) — тоже allowed ('fused'), но с глубиной: глубокое слияние разных материалов — находка.
   opt: {modes, maxVerts=160, touch=0.004, minDepth=0.002, minVerts=3, parts=null (только эти детали-источники),
   allow=window.__QX_CLASH_ALLOW (реестр законных вхождений tools/qa/lib/clash-allow.js: пара, предел глубины, причина)} */
(function(){
  const T = THREE;
  const shown = o => { for(let n = o; n; n = n.parent) if(!n.visible) return false; return true; };
  const tagOf = (o, k) => { for(let n = o; n; n = n.parent) if(n.userData && n.userData[k] !== undefined) return n.userData[k]; return undefined; };
  const partOf = o => tagOf(o, 'part') || '?';
  const featOf = o => o.userData.feature || o.name || '';
  const label = o => partOf(o) + '/' + (featOf(o) || o.geometry.type.replace('Geometry', ''));
  const HARDWARE = /screw|bolt|stud|nut(?!rient)|washer|rivet|cfScrew|Head\b|shank/i, NOT_HARDWARE = /thread(ed)?Rod|lead ?screw|crank|guide/i;
  const WELD = /weld|bead|seam|fillet|braze|solder/i, SEAL = /gasket|o-?ring|seal(?!ed)|ferrule|liner/i, THREAD = /thread|tapped/i;
  /* ---------- замкнутость: ребро — ровно у двух треугольников (вершины свариваются по положению) ---------- */
  const closedCache = new Map();
  function isClosed(g){
    if(closedCache.has(g.uuid)) return closedCache.get(g.uuid);
    const pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count;
    /* 1.40: сварка вершин кластеризацией с допуском 2·10⁻⁶ (соседние ячейки сетки), а не округлением: округление
       разносило по разным ячейкам две копии вершины у границы ячейки, и замкнутое тело (QXCSG) считалось открытым */
    const TOL = 2e-6, cells = new Map(), reps = [], memo = new Map();
    const id = i => { if(memo.has(i)) return memo.get(i);
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), cx = Math.floor(x/TOL), cy = Math.floor(y/TOL), cz = Math.floor(z/TOL);
      let f = -1;
      for(let dx = -1; dx <= 1 && f < 0; dx++) for(let dy = -1; dy <= 1 && f < 0; dy++) for(let dz = -1; dz <= 1 && f < 0; dz++){
        const l = cells.get((cx + dx) + ',' + (cy + dy) + ',' + (cz + dz)); if(!l) continue;
        for(const j of l){ const q = reps[j]; if(Math.abs(q[0] - x) <= TOL && Math.abs(q[1] - y) <= TOL && Math.abs(q[2] - z) <= TOL){ f = j; break; } } }
      if(f < 0){ f = reps.length; reps.push([x, y, z]); const k = cx + ',' + cy + ',' + cz; (cells.get(k) || cells.set(k, []).get(k)).push(f); }
      memo.set(i, f); return f; };
    const edges = new Map(); let ok = n > 0 && n % 3 === 0;
    for(let t = 0; ok && t < n; t += 3){
      const a = id(idx ? idx.getX(t) : t), b = id(idx ? idx.getX(t + 1) : t + 1), c = id(idx ? idx.getX(t + 2) : t + 2);
      if(a === b || b === c || a === c) continue;   // вырожденный треугольник
      for(const [u, v] of [[a, b], [b, c], [c, a]]){ const k = u < v ? u + '_' + v : v + '_' + u; edges.set(k, (edges.get(k) || 0) + 1); }
    }
    if(ok) for(const c of edges.values()) if(c !== 2){ ok = false; break; }
    closedCache.set(g.uuid, ok); return ok;
  }
  /* ---------- BVH треугольников меша в мировых координатах ---------- */
  function buildBVH(mesh){
    const g = mesh.geometry, pos = g.attributes.position, idx = g.index, M = mesh.matrixWorld;
    const nTri = (idx ? idx.count : pos.count)/3 | 0, tri = new Float32Array(nTri*9), v = new T.Vector3();
    for(let t = 0; t < nTri; t++) for(let j = 0; j < 3; j++){ const i = idx ? idx.getX(t*3 + j) : t*3 + j; v.fromBufferAttribute(pos, i).applyMatrix4(M); tri.set([v.x, v.y, v.z], t*9 + j*3); }
    const ids = new Int32Array(nTri); for(let t = 0; t < nTri; t++) ids[t] = t;
    const cen = new Float32Array(nTri*3); for(let t = 0; t < nTri; t++) for(let k = 0; k < 3; k++) cen[t*3 + k] = (tri[t*9 + k] + tri[t*9 + 3 + k] + tri[t*9 + 6 + k])/3;
    const nodes = [];   // {min:[3], max:[3], l, r, s, e}
    function bounds(s, e){ const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for(let q = s; q < e; q++){ const t = ids[q]; for(let j = 0; j < 3; j++) for(let k = 0; k < 3; k++){ const x = tri[t*9 + j*3 + k]; if(x < mn[k]) mn[k] = x; if(x > mx[k]) mx[k] = x; } } return [mn, mx]; }
    function build(s, e){
      const [mn, mx] = bounds(s, e), node = {mn, mx, l: -1, r: -1, s, e}; nodes.push(node); const me = nodes.length - 1;
      if(e - s <= 6) return me;
      const ext = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]], ax = ext.indexOf(Math.max(...ext));
      const sub = Array.from(ids.subarray(s, e)).sort((a, b) => cen[a*3 + ax] - cen[b*3 + ax]); ids.set(sub, s);
      const m = (s + e) >> 1; node.l = build(s, m); node.r = build(m, e); return me;
    }
    build(0, nTri);
    return {tri, ids, nodes, nTri};
  }
  function rayHits(B, o, d, wantFirst){
    // все пересечения луча o + t·d (t > 1e-7) с треугольниками; возвращает {n (уникальных по t), first}
    const ts = [], inv = [1/d.x, 1/d.y, 1/d.z], O = [o.x, o.y, o.z], D = [d.x, d.y, d.z];
    const stack = [0];
    while(stack.length){
      const node = B.nodes[stack.pop()];
      let t0 = 0, t1 = 1e9;
      for(let k = 0; k < 3; k++){ let a = (node.mn[k] - O[k])*inv[k], b = (node.mx[k] - O[k])*inv[k]; if(a > b){ const c = a; a = b; b = c; } if(a > t0) t0 = a; if(b < t1) t1 = b; if(t0 > t1) break; }
      if(t0 > t1) continue;
      if(node.l < 0){
        for(let q = node.s; q < node.e; q++){ const t = B.ids[q], p = B.tri, i = t*9;
          const e1x = p[i + 3] - p[i], e1y = p[i + 4] - p[i + 1], e1z = p[i + 5] - p[i + 2], e2x = p[i + 6] - p[i], e2y = p[i + 7] - p[i + 1], e2z = p[i + 8] - p[i + 2];
          const px = D[1]*e2z - D[2]*e2y, py = D[2]*e2x - D[0]*e2z, pz = D[0]*e2y - D[1]*e2x, det = e1x*px + e1y*py + e1z*pz;
          if(Math.abs(det) < 1e-14) continue;
          const id = 1/det, sx = O[0] - p[i], sy = O[1] - p[i + 1], sz = O[2] - p[i + 2], u = (sx*px + sy*py + sz*pz)*id;
          if(u < 0 || u > 1) continue;
          const qx = sy*e1z - sz*e1y, qy = sz*e1x - sx*e1z, qz = sx*e1y - sy*e1x, w = (D[0]*qx + D[1]*qy + D[2]*qz)*id;
          if(w < 0 || u + w > 1) continue;
          const tt = (e2x*qx + e2y*qy + e2z*qz)*id; if(tt > 1e-7) ts.push(tt);
        }
      } else { stack.push(node.l, node.r); }
    }
    ts.sort((a, b) => a - b); let n = 0, last = -1;
    for(const t of ts){ if(t - last > 1e-6){ n++; last = t; } }
    return {n, first: ts.length ? ts[0] : Infinity};
  }
  /* расстояние от точки до ближайшего треугольника (Ericson, RTCD 5.1.5) — глубина внедрения вершины */
  function triDist2(p, t, i){
    const ax = t[i], ay = t[i+1], az = t[i+2], bx = t[i+3], by = t[i+4], bz = t[i+5], cx = t[i+6], cy = t[i+7], cz = t[i+8];
    const abx = bx-ax, aby = by-ay, abz = bz-az, acx = cx-ax, acy = cy-ay, acz = cz-az, apx = p[0]-ax, apy = p[1]-ay, apz = p[2]-az;
    const d1 = abx*apx+aby*apy+abz*apz, d2 = acx*apx+acy*apy+acz*apz;
    const sq = (x, y, z) => x*x+y*y+z*z;
    if(d1 <= 0 && d2 <= 0) return sq(apx, apy, apz);
    const bpx = p[0]-bx, bpy = p[1]-by, bpz = p[2]-bz, d3 = abx*bpx+aby*bpy+abz*bpz, d4 = acx*bpx+acy*bpy+acz*bpz;
    if(d3 >= 0 && d4 <= d3) return sq(bpx, bpy, bpz);
    const vc = d1*d4 - d3*d2;
    if(vc <= 0 && d1 >= 0 && d3 <= 0){ const v = d1/(d1-d3); return sq(apx-v*abx, apy-v*aby, apz-v*abz); }
    const cpx = p[0]-cx, cpy = p[1]-cy, cpz = p[2]-cz, d5 = abx*cpx+aby*cpy+abz*cpz, d6 = acx*cpx+acy*cpy+acz*cpz;
    if(d6 >= 0 && d5 <= d6) return sq(cpx, cpy, cpz);
    const vb = d5*d2 - d1*d6;
    if(vb <= 0 && d2 >= 0 && d6 <= 0){ const w = d2/(d2-d6); return sq(apx-w*acx, apy-w*acy, apz-w*acz); }
    const va = d3*d6 - d5*d4;
    if(va <= 0 && (d4-d3) >= 0 && (d5-d6) >= 0){ const w = (d4-d3)/((d4-d3)+(d5-d6)); return sq(bpx-w*(cx-bx), bpy-w*(cy-by), bpz-w*(cz-bz)); }
    const den = 1/(va+vb+vc), v = vb*den, w = vc*den;
    return sq(apx-abx*v-acx*w, apy-aby*v-acy*w, apz-abz*v-acz*w);
  }
  function closestDist(B, o){
    const p = [o.x, o.y, o.z]; let best = Infinity; const stack = [0];
    const boxD2 = n => { let d = 0; for(let k = 0; k < 3; k++){ const v = p[k] < n.mn[k] ? n.mn[k]-p[k] : p[k] > n.mx[k] ? p[k]-n.mx[k] : 0; d += v*v; } return d; };
    while(stack.length){
      const node = B.nodes[stack.pop()]; if(boxD2(node) >= best) continue;
      if(node.l < 0){ for(let q = node.s; q < node.e; q++){ const d = triDist2(p, B.tri, B.ids[q]*9); if(d < best) best = d; } }
      else { const L = B.nodes[node.l], R = B.nodes[node.r], dl = boxD2(L), dr = boxD2(R); if(dl < dr){ stack.push(node.r, node.l); } else { stack.push(node.l, node.r); } }
    }
    return Math.sqrt(best);
  }
  const DIRS = [new T.Vector3(.577, .577, .577), new T.Vector3(-.6, .3, .74).normalize(), new T.Vector3(.2, -.9, .39).normalize()];
  /* ---------- образцы вершин меша: мировые точки, сдвинутые внутрь тела по нормали ---------- */
  function samples(mesh, max, touch){
    const g = mesh.geometry, pos = g.attributes.position, nrm = g.attributes.normal, M = mesh.matrixWorld, N = new T.Matrix3().getNormalMatrix(M);
    const seen = new Set(), out = [], step = Math.max(1, Math.floor(pos.count/(max*2)));
    for(let i = 0; i < pos.count && out.length < max; i += step){
      const k = Math.round(pos.getX(i)*1e4) + ',' + Math.round(pos.getY(i)*1e4) + ',' + Math.round(pos.getZ(i)*1e4); if(seen.has(k)) continue; seen.add(k);
      const p = new T.Vector3().fromBufferAttribute(pos, i).applyMatrix4(M);
      const n = nrm ? new T.Vector3().fromBufferAttribute(nrm, i).applyMatrix3(N).normalize() : null;
      if(n && n.lengthSq() > .5) p.addScaledVector(n, -touch);
      out.push({p, n});
    }
    /* точки поверхности по площади (детерминированно): длинный стержень, прошедший сквозь плиту, вершинами только на
       торцах — их глубина мала; точки на боковой поверхности середины стержня глубоко в плите */
    const idx = g.index, nT = (idx ? idx.count : pos.count)/3 | 0, A3 = [new T.Vector3(), new T.Vector3(), new T.Vector3()], cum = [];
    let tot = 0; for(let t = 0; t < nT; t++){ for(let j = 0; j < 3; j++) A3[j].fromBufferAttribute(pos, idx ? idx.getX(t*3 + j) : t*3 + j).applyMatrix4(M);
      tot += A3[1].clone().sub(A3[0]).cross(A3[2].clone().sub(A3[0])).length()/2; cum.push(tot); }
    let seed = 12345; const rnd = () => (seed = (seed*1103515245 + 12345) % 2147483648)/2147483648;
    for(let k = 0; k < max && tot > 0; k++){
      const r = rnd()*tot; let lo = 0, hi = nT - 1; while(lo < hi){ const mid = (lo + hi) >> 1; if(cum[mid] < r) lo = mid + 1; else hi = mid; }
      for(let j = 0; j < 3; j++) A3[j].fromBufferAttribute(pos, idx ? idx.getX(lo*3 + j) : lo*3 + j).applyMatrix4(M);
      let u = rnd(), v = rnd(); if(u + v > 1){ u = 1 - u; v = 1 - v; }
      const p = A3[0].clone().addScaledVector(A3[1].clone().sub(A3[0]), u).addScaledVector(A3[2].clone().sub(A3[0]), v);
      const n = A3[1].clone().sub(A3[0]).cross(A3[2].clone().sub(A3[0])).normalize();
      if(n.lengthSq() > .5) p.addScaledVector(n, -touch);
      out.push({p, n});
    }
    return out;
  }
  /* вывернутые тела: у замкнутого меша со стороной FrontSide объём по формуле Гаусса должен быть положительным (нормали
     наружу). Отрицательный — тело «вывернуто»: снаружи видны его внутренние грани, через лицевые просвечивает фон
     (так выглядели токарные профили, обойдённые по часовой стрелке: у LatheGeometry наружная образующая идёт вверх) */
  function signedVolume(g){
    const pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    let v = 0; for(let t = 0; t < n; t += 3){ a.fromBufferAttribute(pos, idx ? idx.getX(t) : t); b.fromBufferAttribute(pos, idx ? idx.getX(t + 1) : t + 1); c.fromBufferAttribute(pos, idx ? idx.getX(t + 2) : t + 2); v += a.dot(b.clone().cross(c))/6; }
    return v;
  }
  window.__qxInverted = function(){
    const A = _qx3d.getAssembly(); A.updateMatrixWorld(true); const out = [];
    A.traverse(o => { if(!o.isMesh || !shown(o) || tagOf(o, 'visualOnly') || !o.geometry || !o.geometry.attributes.position) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material]; if(mats.every(m => m && m.side === T.DoubleSide)) return;
      if(!isClosed(o.geometry)) return;
      const det = o.matrixWorld.determinant(), v = signedVolume(o.geometry)*Math.sign(det);
      if(v < 0) out.push({mesh: label(o), type: o.geometry.type, volume: +v.toFixed(5), src: o.userData.__src});
    });
    return out;
  };
  window.__qxClashAll = function(opt = {}){
    const t0 = performance.now(), A = _qx3d.getAssembly(); A.updateMatrixWorld(true);
    const max = opt.maxVerts || 160, touch = opt.touch ?? .004, minDepth = opt.minDepth ?? .002, minVerts = opt.minVerts || 3;
    const allowList = opt.allow || window.__QX_CLASH_ALLOW || [];
    const meshes = []; A.traverse(o => { if(o.isMesh && !o.isInstancedMesh && shown(o) && !tagOf(o, 'visualOnly') && o.geometry && o.geometry.attributes.position) meshes.push(o); });
    const box = new Map(meshes.map(o => [o, new T.Box3().setFromObject(o)])), closed = new Map(meshes.map(o => [o, isClosed(o.geometry)]));
    const bvh = new Map(), getB = m => { let b = bvh.get(m); if(!b){ b = buildBVH(m); bvh.set(m, b); } return b; };
    const samp = new Map(), getS = m => { let s = samp.get(m); if(!s){ s = samples(m, max, touch); samp.set(m, s); } return s; };
    const srcOK = o => !opt.parts || opt.parts.includes(partOf(o));
    // широкая фаза: сортировка по min.x
    const order = meshes.slice().sort((a, b) => box.get(a).min.x - box.get(b).min.x);
    const findings = [], allowed = [], stats = {meshes: meshes.length, closed: [...closed.values()].filter(Boolean).length, pairs: 0, tested: 0};
    const inside = (B, p) => { let odd = 0; for(const d of DIRS){ if(rayHits(B, p, d).n % 2) odd++; if(odd >= 2) return true; } return false; };
    const depthAt = (B, p) => closestDist(B, p);   /* точная глубина: расстояние до ближайшей стенки тела */
    function test(a, b){   // вершины a внутри b
      if(!closed.get(b)) return null;
      const bb = box.get(b), B = getB(b); let k = 0, dmax = 0, at = null;
      for(const s of getS(a)){ if(!bb.containsPoint(s.p)) continue; if(!inside(B, s.p)) continue; k++; const d = depthAt(B, s.p); if(d > dmax && d < 1e8){ dmax = d; at = s.p; } }
      return k ? {k, depth: dmax, at} : null;
    }
    for(let i = 0; i < order.length; i++){
      const a = order[i], ba = box.get(a);
      for(let j = i + 1; j < order.length; j++){
        const b = order[j], bb = box.get(b); if(bb.min.x > ba.max.x) break;
        if(!ba.intersectsBox(bb)) continue;
        if(!srcOK(a) && !srcOK(b)) continue;
        stats.pairs++;
        const fa = featOf(a), fb = featOf(b), why = [];
        const hwA = HARDWARE.test(fa) && !NOT_HARDWARE.test(fa), hwB = HARDWARE.test(fb) && !NOT_HARDWARE.test(fb);
        if(WELD.test(fa) || WELD.test(fb)) why.push('weld');
        if(SEAL.test(fa) || SEAL.test(fb)) why.push('seal');
        if(THREAD.test(fa) || THREAD.test(fb)) why.push('thread');
        if(hwA && hwB) why.push('fastenerPair');
        const emb = (o, other) => { const e = tagOf(o, 'embedded'); if(!e) return null; if(typeof e === 'string') return e;   /* 1.40: {why, with:[...]} — законно только с этими деталями */
          const pf = partOf(other) + '/' + featOf(other); return (e.with || []).some(x => pf.includes(x)) ? e.why : null; };
        const ea = emb(a, b), eb = emb(b, a); if(ea || eb) why.push('embedded:' + (ea || eb));
        if(/shank/i.test(fa) || /shank/i.test(fb)) why.push('shank');   // стержни крепежа проверяет аудит стыков (резьба, концы)
        const r1 = test(a, b), r2 = test(b, a); stats.tested++;
        const k = (r1 ? r1.k : 0) + (r2 ? r2.k : 0); if(k < minVerts) continue;
        const depth = Math.max(r1 ? r1.depth : 0, r2 ? r2.depth : 0); if(depth < minDepth) continue;
        const at = (r1 && (!r2 || r1.depth >= r2.depth) ? r1.at : r2.at);
        const sameMat = a.material === b.material || (a.material && b.material && a.material.color && b.material.color && a.material.color.getHex() === b.material.color.getHex());
        const samePart = partOf(a) === partOf(b);
        const rec = {a: label(a), b: label(b), kAB: r1 ? r1.k : 0, kBA: r2 ? r2.k : 0, depth: +depth.toFixed(4), at: at ? [at.x, at.y, at.z].map(x => +x.toFixed(3)) : null, hwA, hwB, samePart, sameMat};
        if(a.userData.__src || b.userData.__src){ rec.srcA = a.userData.__src; rec.srcB = b.userData.__src; }   /* место создания (отладочный перехват add) */
        if(why.length){ rec.why = why.join(','); allowed.push(rec); continue; }
        if(samePart && sameMat && !hwA && !hwB){ rec.why = 'fused'; allowed.push(rec); continue; }
        /* 1.40: реестр законных вхождений (tools/qa/lib/clash-allow.js) — пара деталей, предел глубины, причина */
        const reg = allowList.find(e => e.max >= depth && ((e.a.test(rec.a) && e.b.test(rec.b)) || (e.a.test(rec.b) && e.b.test(rec.a))));
        if(reg){ rec.why = 'allow:' + reg.why; allowed.push(rec); continue; }
        findings.push(rec);
      }
    }
    stats.ms = Math.round(performance.now() - t0); stats.findings = findings.length; stats.allowed = allowed.length;
    findings.sort((x, y) => y.depth - x.depth);
    return {stats, findings, allowed};
  };
})();
