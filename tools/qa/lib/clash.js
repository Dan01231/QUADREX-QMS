/* 1.38. Пересечения деталей: вершины мешей выбранных деталей, лежащие внутри других замкнутых мешей.
   window.__qxClash(parts, {max, allow}) → [{a, b, k, at}]
   parts — метки деталей-источников (их вершины проверяются против всех видимых замкнутых мешей сцены);
   max — сколько вершин меша брать (равномерная выборка, по умолчанию 160); вершины сдвигаются на 0,01 внутрь
   габарита, чтобы касание поверхностей не считалось пересечением; внутренность — чётность пересечений по трём лучам
   (2 из 3); allow(partA, partB) → true — пара законно входит друг в друга (сварной шов, резьба, муфта ISO-KF);
   пары внутри одной детали не проверяются. Находка — пара, у которой внутри ≥ 3 вершин. Видит то, чего не видят
   SOLID-SOLID (погружение ≥ 65 %) и аудит стыков (только крепёж и фланцы): частичные пересечения любых тел. */
(function(){
  const T = THREE;
  const shown = o => { for(let n = o; n; n = n.parent) if(!n.visible) return false; return true; };
  const partOf = o => { for(let n = o; n; n = n.parent) if(n.userData && n.userData.part) return n.userData.part; return '?'; };
  const closed = o => { const g = o.geometry, t = g.type, p = g.parameters || {};
    if(t === 'CylinderGeometry') return !p.openEnded; if(t === 'BoxGeometry' || t === 'ExtrudeGeometry') return true;
    if(t === 'LatheGeometry'){ const q = p.points || []; return q.length > 2 && q[0].distanceTo(q[q.length - 1]) < 1e-6; }
    if(t === 'SphereGeometry' || t === 'TorusGeometry') return true;
    return !!(o.userData.wallRole === 'closedPipe' || o.userData.saddle); };
  const rc = new T.Raycaster(), dirs = [new T.Vector3(.577, .577, .577), new T.Vector3(-.6, .3, .74).normalize(), new T.Vector3(.2, -.9, .39).normalize()];
  function inside(m, p){
    const mats = Array.isArray(m.material) ? m.material : [m.material], keep = mats.map(x => x.side);
    mats.forEach(x => x.side = T.DoubleSide);
    let odd = 0;
    try{
      for(const d of dirs){ rc.set(p, d); rc.near = 0; rc.far = 1e5; const h = rc.intersectObject(m, false); let n = 0, last = -1;
        for(const x of h){ if(Math.abs(x.distance - last) > 1e-6){ n++; last = x.distance; } } if(n % 2) odd++; }
    } finally { mats.forEach((x, i) => x.side = keep[i]); }
    return odd >= 2;
  }
  window.__qxClash = function(parts, opt = {}){
    const A = _qx3d.getAssembly(); A.updateMatrixWorld(true);
    const all = []; A.traverse(o => { if(o.isMesh && !o.isInstancedMesh && shown(o) && !o.userData.visualOnly) all.push(o); });
    const boxes = new Map(all.map(o => [o, new T.Box3().setFromObject(o)]));
    const allow = opt.allow || (() => false), out = [];
    for(const s of all.filter(o => parts.includes(partOf(o)))){
      const ps = partOf(s), pos = s.geometry.attributes.position, n = pos.count, step = Math.max(1, Math.floor(n/(opt.max || 160)));
      const sb = boxes.get(s), c = sb.getCenter(new T.Vector3()), pts = [];
      for(let i = 0; i < n; i += step){ const v = new T.Vector3().fromBufferAttribute(pos, i).applyMatrix4(s.matrixWorld), d = c.clone().sub(v), L = d.length(); if(L > 1e-6) v.addScaledVector(d, Math.min(.01, L*.5)/L); pts.push(v); }
      for(const o of all){
        if(o === s || !closed(o)) continue;
        const po = partOf(o); if(po === ps || allow(ps, po) || allow(po, ps)) continue;
        const ob = boxes.get(o); if(!ob.intersectsBox(sb)) continue;
        let k = 0; for(const v of pts){ if(ob.containsPoint(v) && inside(o, v)){ if(++k >= 3) break; } }
        if(k >= 3) out.push({a: ps + '/' + (s.userData.feature || s.geometry.type.replace('Geometry', '')), b: po + '/' + (o.userData.feature || o.geometry.type.replace('Geometry', '')), k,
          at: ob.clone().intersect(sb).getCenter(new T.Vector3()).toArray().map(x => +x.toFixed(2))});
      }
    }
    return out;
  };
})();
