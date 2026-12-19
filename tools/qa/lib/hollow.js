/* 1.35. Аудит «сплошное там, где должна быть полость»: концы и тела трубок внутри замкнутых тел.
   window.__qxHollow({mode}) → {tubes, findings:[{kind, tube, tubePart, end, container, containerPart, p}]}
   kind: plugged  — сразу за торцом трубки по её оси лежит материал замкнутого тела (канал заглушён);
         embedded — внутри трубки у торца по оси — материал тела (у фитинга нет расточки под трубку);
         through  — средние точки оси трубки внутри замкнутого тела (труба проходит сквозь сплошную деталь). */
(function(){
  const T = THREE;
  function shown(o){ for(let n=o;n;n=n.parent) if(!n.visible) return false; return true; }
  function partOf(o){ for(let n=o;n;n=n.parent) if(n.userData && n.userData.part) return n.userData.part; return '?'; }
  function closedKind(m){
    const g = m.geometry, t = g && g.type, p = (g && g.parameters) || {};
    if(t === 'CylinderGeometry') return p.openEnded ? null : 'cyl';
    if(t === 'BoxGeometry') return 'box';
    if(t === 'ExtrudeGeometry') return 'extrude';
    if(t === 'SphereGeometry') return (p.phiLength >= 2*Math.PI - 1e-6 && p.thetaLength >= Math.PI - 1e-6) ? 'sphere' : null;
    if(t === 'TorusGeometry') return (p.arc >= 2*Math.PI - 1e-6) ? 'torus' : null;
    if(t === 'LatheGeometry'){ const pts = p.points || []; if(pts.length > 2 && pts[0].distanceTo(pts[pts.length-1]) < 1e-6 && (p.phiLength ?? 2*Math.PI) >= 2*Math.PI - 1e-6) return 'lathe'; return null; }
    if(m.userData && m.userData.wallRole === 'closedPipe') return 'pipe';
    if(g && g.userData && g.userData.csg) return 'csg';                 /* 1.40: тела QXCSG замкнуты по построению */
    if(m.userData && m.userData.closedSweep) return 'sweep';            /* 1.40: тела вращения вокруг изогнутой оси (переход A) */
    if(m.userData && m.userData.saddle) return 'saddle';
    return null;
  }
  /* 1.38: тонкий соосный стержень в канале (зонд в трубке переходника) канал не заглушает — вокруг остаётся кольцевой
     зазор. Цилиндр радиуса ≤ 0,8·ri с осью вдоль трубки, лежащий целиком внутри канала, пропускается. */
  function rodInBore(m, P, dir, ri){
    const g = m.geometry; if(!g || g.type !== 'CylinderGeometry') return false;
    const e = m.matrixWorld.elements, ax = new T.Vector3(e[4], e[5], e[6]), sc = ax.length(), sx = Math.hypot(e[0], e[1], e[2]);
    const R = Math.max(g.parameters.radiusTop, g.parameters.radiusBottom)*sx;
    if(!(R <= 0.8*ri) || Math.abs(ax.normalize().dot(dir)) < 0.995) return false;
    const c = new T.Vector3(e[12], e[13], e[14]), d = P.clone().sub(c), off = d.addScaledVector(ax, -d.dot(ax)).length();
    return off + R <= ri && sc > 0;
  }
  const rc = new T.Raycaster();
  const dirs = [new T.Vector3(.577,.577,.577), new T.Vector3(-.6,.3,.74).normalize(), new T.Vector3(.2,-.9,.39).normalize(), new T.Vector3(.83,-.2,-.52).normalize(), new T.Vector3(-.31,-.44,-.84).normalize()];
  function inside(m, p){
    const mats = Array.isArray(m.material) ? m.material : [m.material], keep = mats.map(x => x.side);
    mats.forEach(x => x.side = T.DoubleSide);
    let odd = 0;
    for(const d of dirs){
      rc.set(p, d); rc.near = 0; rc.far = 1e5;
      const h = rc.intersectObject(m, false); let n = 0, last = -1;
      for(const x of h){ if(Math.abs(x.distance - last) > 1e-6){ n++; last = x.distance; } }
      if(n % 2 === 1) odd++;
    }
    mats.forEach((x, i) => x.side = keep[i]);
    return odd >= 3;
  }
  function tubesOf(meshes){
    const out = [];
    for(const m of meshes){
      const g = m.geometry, mw = m.matrixWorld;
      if(m.userData.centerline && m.userData.bore){
        const pts = m.userData.centerline.map(a => new T.Vector3(...a).applyMatrix4(mw));
        const {outer:ro,inner:ri}=m.userData.bore;
        if(!(ro>ri&&ri>0&&Number.isFinite(ro)))throw new Error('Не заданы радиусы канала '+(m.userData.feature||partOf(m)));
        out.push({m, kind:'pipe', pts, ro, ri});
      } else if(g && g.type === 'TubeGeometry'){
        if(g.parameters.closed) continue;   /* замкнутые кольца-швы и тороидальные валики — без торцов */
        const path = g.parameters.path, n = 40, pts = [];
        for(let i = 0; i <= n; i++) pts.push(path.getPointAt(i/n).clone().applyMatrix4(mw));
        const s = new T.Vector3(); mw.decompose(new T.Vector3(), new T.Quaternion(), s);
        out.push({m, kind:'tubeGeo', pts, ro:g.parameters.radius*s.x, ri:g.parameters.radius*s.x*.999});
      } else if(g && g.type === 'ExtrudeGeometry'){
        const sh = (g.parameters.shapes && (Array.isArray(g.parameters.shapes) ? g.parameters.shapes[0] : g.parameters.shapes));
        const depth = g.parameters.options && g.parameters.options.depth;
        if(!sh || !depth || !sh.holes || sh.holes.length !== 1) continue;
        const bo = new T.Box2(); sh.getPoints(24).forEach(v => bo.expandByPoint(v));
        const bi = new T.Box2(); sh.holes[0].getPoints(24).forEach(v => bi.expandByPoint(v));
        const ro = (bo.max.x - bo.min.x)/2, ri = (bi.max.x - bi.min.x)/2, c = bo.getCenter(new T.Vector2()), ci = bi.getCenter(new T.Vector2());
        if(c.length() > 1e-4 || ci.length() > 1e-4 || Math.abs((bo.max.y-bo.min.y)/2 - ro) > 1e-3) continue;   /* только соосные круглые кольца */
        const s = new T.Vector3(); mw.decompose(new T.Vector3(), new T.Quaternion(), s);
        if(depth*s.z < 2.2*ro*s.x) continue;                      /* короткие кольца — шайбы и фланцы, не трубки */
        /* 1.40: ось — по габариту геометрии (у части деталей поворот и сдвиг «запечены» в вершины: rotateX/translate),
           а не всегда локальная z от 0 до depth */
        if(!g.boundingBox) g.computeBoundingBox();
        const gb = g.boundingBox, gs = gb.getSize(new T.Vector3()), gc = gb.getCenter(new T.Vector3());
        const ax = [0, 1, 2].reduce((best, k) => Math.abs(gs.getComponent(k) - depth) < Math.abs(gs.getComponent(best) - depth) ? k : best, 2);
        const e = new T.Vector3(); e.setComponent(ax, 1);
        const pts = []; for(let i = 0; i <= 20; i++) pts.push(gc.clone().addScaledVector(e, depth*(i/20 - .5)).applyMatrix4(mw));
        out.push({m, kind:'ringTube', pts, ro:ro*s.x, ri:ri*s.x});
      }
    }
    return out;
  }
  window.__qxHollow = function(opt = {}){
    const A = _qx3d.getAssembly(); A.updateMatrixWorld(true);
    const meshes = []; A.traverse(o => { if(o.isMesh && shown(o)) meshes.push(o); });
    /* 1.40: пористые элементы (userData.porous — спечённые фильтры, фритты) газ пропускают и каналы не заглушают */
    const solids = meshes.filter(m => closedKind(m) && !(m.userData && m.userData.porous)).map(m => ({m, kind:closedKind(m), b:new T.Box3().setFromObject(m)}));
    const tubes = tubesOf(meshes);
    const findings = [];
    const near = (p, eps) => solids.filter(s => s.b.containsPoint(p) || s.b.distanceToPoint(p) < eps);
    for(const tb of tubes){
      const n = tb.pts.length;
      for(const end of [0, 1]){
        const P = end ? tb.pts[n-1] : tb.pts[0], Q = end ? tb.pts[n-2] : tb.pts[1];
        const out = P.clone().sub(Q).normalize();
        const d = Math.min(.03, Math.max(.004, tb.ri*.5));
        const ahead = P.clone().addScaledVector(out, d), behind = P.clone().addScaledVector(out, -d);
        for(const s of near(P, .01)){
          if(s.m === tb.m || rodInBore(s.m, P, out, tb.ri)) continue;
          const pl = inside(s.m, ahead), em = inside(s.m, behind);
          if(pl || em) findings.push({kind: pl && em ? 'plugged+embedded' : pl ? 'plugged' : 'embedded', tube: tb.kind, tubePart: partOf(tb.m), tubeFeature: tb.m.userData.feature || '', ro: +tb.ro.toFixed(4), ri: +tb.ri.toFixed(4), end, container: s.kind + '/' + (s.m.geometry.type), containerPart: partOf(s.m), containerFeature: s.m.userData.feature || '', p: P.toArray().map(v => +v.toFixed(3))});
        }
      }
      if(opt.through !== false){
        const i0 = Math.ceil(n*.15), i1 = Math.floor(n*.85);
        const axis = tb.pts[n-1].clone().sub(tb.pts[0]).normalize();
        for(const s of solids){
          if(s.m === tb.m || rodInBore(s.m, tb.pts[Math.floor(n/2)], axis, tb.ri)) continue;
          let hit = null;
          for(let i = i0; i <= i1; i++){ const p = tb.pts[i]; if(!s.b.containsPoint(p)) continue; if(inside(s.m, p)){ hit = p; break; } }
          if(hit) findings.push({kind:'through', tube: tb.kind, tubePart: partOf(tb.m), tubeFeature: tb.m.userData.feature || '', ro: +tb.ro.toFixed(4), ri: +tb.ri.toFixed(4), container: s.kind + '/' + s.m.geometry.type, containerPart: partOf(s.m), containerFeature: s.m.userData.feature || '', p: hit.toArray().map(v => +v.toFixed(3))});
        }
      }
    }
    /* 1.40: законные классы (реестр __QX_HOLLOW_ALLOW) переносятся в allowed с причиной */
    const allowList = opt.allow === false ? [] : (opt.allow || window.__QX_HOLLOW_ALLOW || []), allowed = [], left = [];
    for(const f of findings){
      const t = f.tubePart + ':' + f.tubeFeature, b = f.containerPart + ':' + f.containerFeature;
      const e = allowList.find(x => x.tube.test(t) && (!x.box || x.box.test(b)));
      if(e){ f.why = e.why; allowed.push(f); } else left.push(f);
    }
    return {tubes: tubes.length, solids: solids.length, findings: left, allowed};
  };
})();
/* Аудит №2: отверстия колец/фланцев (ExtrudeGeometry с одним соосным круглым отверстием, ri ≥ rMin),
   заполненные сплошным телом по оси (заглушённые порты, «сплошные» штуцеры в фланцах). */
window.__qxRingPlugs = function(opt = {}){
  const T = THREE, rMin = opt.rMin ?? .25, A = _qx3d.getAssembly(); A.updateMatrixWorld(true);
  const shown = o => { for(let n=o;n;n=n.parent) if(!n.visible) return false; return true; };
  const partOf = o => { for(let n=o;n;n=n.parent) if(n.userData && n.userData.part) return n.userData.part; return '?'; };
  const meshes = []; A.traverse(o => { if(o.isMesh && shown(o)) meshes.push(o); });
  const kind = m => { const g = m.geometry, t = g.type, p = g.parameters || {};
    if(t === 'CylinderGeometry') return p.openEnded ? null : 'cyl'; if(t === 'BoxGeometry') return 'box'; if(t === 'SphereGeometry') return 'sphere';
    if(t === 'ExtrudeGeometry') return 'extrude'; if(t === 'LatheGeometry'){ const q = p.points || []; return q.length > 2 && q[0].distanceTo(q[q.length-1]) < 1e-6 ? 'lathe' : null; }
    if(g.userData && g.userData.csg) return 'csg'; if(m.userData && m.userData.closedSweep) return 'sweep'; return null; };
  const solids = meshes.filter(m => kind(m)).map(m => ({m, b:new T.Box3().setFromObject(m)}));
  const rc = new T.Raycaster(), dirs = [new T.Vector3(.577,.577,.577), new T.Vector3(-.6,.3,.74).normalize(), new T.Vector3(.2,-.9,.39).normalize(), new T.Vector3(.83,-.2,-.52).normalize(), new T.Vector3(-.31,-.44,-.84).normalize()];
  const inside = (m, p) => { const mats = Array.isArray(m.material) ? m.material : [m.material], keep = mats.map(x => x.side); mats.forEach(x => x.side = T.DoubleSide); let odd = 0;
    for(const d of dirs){ rc.set(p, d); rc.near = 0; rc.far = 1e5; const h = rc.intersectObject(m, false); let n = 0, last = -1; for(const x of h){ if(Math.abs(x.distance - last) > 1e-6){ n++; last = x.distance; } } if(n % 2) odd++; }
    mats.forEach((x, i) => x.side = keep[i]); return odd >= 3; };
  const out = [];
  for(const m of meshes){
    const g = m.geometry; if(g.type !== 'ExtrudeGeometry') continue;
    const sh = g.parameters.shapes && (Array.isArray(g.parameters.shapes) ? g.parameters.shapes[0] : g.parameters.shapes), depth = g.parameters.options && g.parameters.options.depth;
    if(!sh || !depth || !sh.holes || sh.holes.length < 1) continue;
    const s = new T.Vector3(); m.matrixWorld.decompose(new T.Vector3(), new T.Quaternion(), s);
    for(const hole of sh.holes){
      const bi = new T.Box2(); hole.getPoints(24).forEach(v => bi.expandByPoint(v));
      const ri = (bi.max.x - bi.min.x)/2*s.x, c = bi.getCenter(new T.Vector2());
      if(ri < rMin || Math.abs((bi.max.y - bi.min.y)/2*s.y - ri) > 1e-3) continue;
      const P = new T.Vector3(c.x, c.y, depth/2).applyMatrix4(m.matrixWorld);
      for(const so of solids){ if(so.m === m || !so.b.containsPoint(P)) continue;
        if(inside(so.m, P)) out.push({ring: partOf(m) + (m.userData.feature ? ':' + m.userData.feature : ''), ri: +ri.toFixed(3), depth: +(depth*s.z).toFixed(3), plug: partOf(so.m) + (so.m.userData.feature ? ':' + so.m.userData.feature : ''), plugGeo: so.m.geometry.type + (so.m.geometry.type === 'CylinderGeometry' ? '/r' + so.m.geometry.parameters.radiusTop.toFixed(3) + '/h' + so.m.geometry.parameters.height.toFixed(3) + '/s' + so.m.geometry.parameters.radialSegments : ''), p: P.toArray().map(v => +v.toFixed(3))}); }
    }
  }
  return out;
};
/* Аудит №3: сплошные цилиндры с открытым торцом (кандидаты «глухой штуцер/порт»). */
window.__qxOpenCyl = function(opt = {}){
  const T = THREE, A = _qx3d.getAssembly(); A.updateMatrixWorld(true);
  const shown = o => { for(let n=o;n;n=n.parent) if(!n.visible) return false; return true; };
  const partOf = o => { for(let n=o;n;n=n.parent) if(n.userData && n.userData.part) return n.userData.part; return '?'; };
  const meshes = []; A.traverse(o => { if(o.isMesh && shown(o) && !o.userData.visualOnly) meshes.push(o); });
  const boxes = meshes.map(m => new T.Box3().setFromObject(m));
  const rc = new T.Raycaster(), dirs = [new T.Vector3(.577,.577,.577), new T.Vector3(-.6,.3,.74).normalize(), new T.Vector3(.2,-.9,.39).normalize(), new T.Vector3(.83,-.2,-.52).normalize(), new T.Vector3(-.31,-.44,-.84).normalize()];
  const inside = (m, p) => { const mats = Array.isArray(m.material) ? m.material : [m.material], keep = mats.map(x => x.side); mats.forEach(x => x.side = T.DoubleSide); let odd = 0;
    for(const d of dirs){ rc.set(p, d); rc.near = 0; rc.far = 1e5; const h = rc.intersectObject(m, false); let n = 0, last = -1; for(const x of h){ if(Math.abs(x.distance - last) > 1e-6){ n++; last = x.distance; } } if(n % 2) odd++; }
    mats.forEach((x, i) => x.side = keep[i]); return odd >= 3; };
  const out = [];
  meshes.forEach((m, i) => {
    const g = m.geometry; if(g.type !== 'CylinderGeometry' || g.parameters.openEnded) return;
    const p = g.parameters, r = Math.max(p.radiusTop, p.radiusBottom);
    if(r < (opt.rMin ?? .04) || r > (opt.rMax ?? 1.6)) return;
    if(opt.parts && !opt.parts.includes(partOf(m))) return;
    const free = [];
    for(const s of [1, -1]){
      const c = new T.Vector3(0, s*(p.height/2 + .012), 0).applyMatrix4(m.matrixWorld);
      let covered = false;
      for(let j = 0; j < meshes.length && !covered; j++){ if(j === i || !boxes[j].containsPoint(c)) continue; const q = meshes[j], gt = q.geometry.type;
        if(gt === 'TubeGeometry' || (gt === 'CylinderGeometry' && q.geometry.parameters.openEnded)) { covered = true; break; }
        if(inside(q, c)) covered = true; }
      if(!covered) free.push(s);
    }
    if(free.length){ const a = new T.Vector3(0,1,0).transformDirection(m.matrixWorld); const w = new T.Vector3().setFromMatrixPosition(m.matrixWorld);
      out.push({part: partOf(m), feature: m.userData.feature || '', r: +r.toFixed(3), h: +p.height.toFixed(3), seg: p.radialSegments, freeEnds: free.length, axis: a.toArray().map(v => +v.toFixed(2)), p: w.toArray().map(v => +v.toFixed(2))}); }
  });
  return out;
};
