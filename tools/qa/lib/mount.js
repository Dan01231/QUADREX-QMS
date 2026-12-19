/* 1.42. Монтажный ход крепежа: каждый винт и болт можно вставить в отверстие (и вынуть), каждую гайку — завести на
   конец стержня. Аудит доступа ключа (wrench.js) смотрит только на затяжку собранного крепежа; винты M6×20 стыка J2
   переходного патрубка B (1.41) проходили его, хотя вставить их было нельзя: за головкой до фланца CF63 того же
   патрубка оставалось 3,2 мм при длине стержня 20 мм.
   window.__qxMount(opt) → {stats, byKind, findings:[{kind, part, feature, p, axis, needMm, freeMm, by}], allowed}
   Крепёж — пакеты аудита стыков (tools/qa/lib/joints.js, подключать раньше): стержень и головки или гайки на его оси,
   в том числе экземпляры InstancedMesh. Правила:
     noInsert   — винт или болт нельзя вставить: вдоль оси за головкой нет хода на длину стержня под головкой
                  (головка проходит путь от отверстия до своего места — ровно длину стержня под ней);
     noNutStart — гайку нельзя завести: за гайкой нет хода на выступ стержня и её высоту (гайка начинает ход за
                  концом стержня), и болт пакета нельзя оттянуть на столько же со стороны головки (тогда гайку
                  наживляют у самой опоры и болт втягивается при затяжке — так ставят гайки под фланцем насоса).
   Ход — цилиндр радиуса головки (гайки) по вершинам: при заворачивании шестигранник вращается. Лучи вдоль оси от
   наружного торца: центр, 0,5·R и 0,97·R через 30°. Препятствия — все видимые детали, кроме самого пакета (и гнезда
   под ключ в его головке), прокладок, кабелей, проводов и шлангов (их отводят рукой) и меток.
   Метки (userData детали или группы, наследуются): mountAudit = 'skip:<причина>' — не проверять крепёж;
   mountOrder = '<причина>' на детали-препятствии — её ставят после этого крепежа; mountWith = {parts:[…], why} на
   крепеже — его ставят в узле на верстаке, где есть только перечисленные детали. Пересечения хода с такими деталями —
   в allowed с причиной, а не находки.
   opt: {parts — только крепёж с головкой или гайкой из этих деталей, patternOnly — только фланцевые круги и ряды
   (≥ 3 одинаковых болта в одной плоскости), list — вернуть все проверенные элементы (checked) с ходом и препятствием} */
(function(){
  const L = window.__qxJointsLib;
  if(!L){ window.__qxMount = () => { throw new Error('mount.js: сначала подключить joints.js'); }; return; }
  const {T, elements, grid, ray, perp, stacks, tagOf, partOf, DECOR} = L;
  const SOFT_PART = /^(cable|mainsCable|detectorWire|sourceWire|hose)$/, SOFT_FEAT = /cable|wire|cord|lead(?!Screw)/i;
  const GASKET = /[Gg]asket|ORing|oRing|O-ring|[Ss]eal(?!ed)/;
  const soft = o => o.geometry.type === 'TubeGeometry' || SOFT_PART.test(partOf(o)) || SOFT_FEAT.test(o.userData.feature || '') || !!tagOf(o, 'visualOnly');
  const label = o => partOf(o) + '/' + (o.userData.feature || o.name || o.geometry.type.replace('Geometry', ''));
  function audit(opt){
    opt = opt || {};
    const A = _qx3d.getAssembly(); A.updateMatrixWorld(true);
    const {els, objs} = elements(A);
    const sides = new Map();
    for(const o of objs){ const ms = Array.isArray(o.material) ? o.material : [o.material]; for(const m of ms) if(m && !sides.has(m)){ sides.set(m, m.side); m.side = T.DoubleSide; } }
    const G = grid(objs.filter(o => !soft(o))), sockets = els.filter(e => /socket/i.test(e.feature + ' ' + e.name));
    const findings = [], allowed = [], checked = [], stats = {stacks:0, bolts:0, nuts:0, drawIn:0, skipped:0, minMarginMm:null};
    const mm = x => +(x*10).toFixed(2);
    try{
      for(const st of stacks(els)){
        if(!st.shank || (opt.patternOnly && !st.pattern)) continue;
        const heads = st.heads.filter(e => !DECOR.test(e.feature + ' ' + e.name));
        if(!heads.length) continue;
        if(opt.parts && !heads.some(e => opt.parts.includes(e.part))) continue;
        if(st.list.some(e => { const s = tagOf(e.o, 'mountAudit'); return e.skip || (typeof s === 'string' && s.startsWith('skip')); })){ stats.skipped++; continue; }
        stats.stacks++;
        const own = new Set(st.list.map(x => x.o.uuid + ':' + x.i));
        /* гнездо под ключ в головке (признак socket) — часть головки, а не препятствие */
        for(const h of heads) for(const q of sockets){ const d = q.c.clone().sub(h.c), t = d.dot(h.axis); if(Math.abs(t) < h.h/2 + .1 && d.addScaledVector(h.axis, -t).length() < .5*h.R) own.add(q.o.uuid + ':' + q.i); }
        const mw = st.list.map(e => tagOf(e.o, 'mountWith')).find(x => x && x.parts);
        const later = new Map();
        const exF = (o, i) => {
          if(own.has(o.uuid + ':' + (o.isInstancedMesh ? i : -1)) || GASKET.test(o.userData.feature || '')) return true;
          const why = tagOf(o, 'mountOrder'); if(why){ later.set(label(o), why); return true; }
          if(mw && !mw.parts.includes(partOf(o))){ later.set(label(o), mw.why); return true; }
          return false;
        };
        const sh = st.shank, a = sh.axis.clone().normalize();
        const res = heads.map(e => {
          const t = e.c.clone().sub(sh.c).dot(a), out = a.clone().multiplyScalar(t >= 0 ? 1 : -1);
          const outer = e.c.clone().addScaledVector(out, e.h/2), inner = e.c.clone().addScaledVector(out, -e.h/2);
          const near = sh.c.clone().addScaledVector(out, sh.h/2), far = sh.c.clone().addScaledVector(out, -sh.h/2);
          const protr = near.clone().sub(outer).dot(out), nm = e.feature + ' ' + e.name;
          /* гайка: признак nut или конец стержня выходит за наружный торец (у головки торец стержня спрятан в ней) */
          const isNut = /nut(?!rient)/i.test(nm) || (!/head|screw|bolt/i.test(nm) && protr > 0.15*e.h);
          const need = isNut ? Math.max(0, protr) + e.h : inner.clone().sub(far).dot(out);
          const [u, v] = perp(out), starts = [outer.clone()];
          for(const r of [0.5*e.R, 0.97*e.R]) for(let k = 0; k < 12; k++){ const ang = k*Math.PI/6; starts.push(outer.clone().addScaledVector(u, r*Math.cos(ang)).addScaledVector(v, r*Math.sin(ang))); }
          /* лучи — на 20 мм дальше нужного хода: запас хода (free − need) виден и там, где ход свободен */
          let free = need + 2, by = '';
          for(const p0 of starts){
            const h = ray(G, p0.clone().addScaledVector(out, -0.003), out, need + 2.003, exF);
            if(h && h.distance - 0.003 < free){ free = Math.max(0, h.distance - 0.003); by = label(h.object); }
          }
          return {e, out, isNut, need, free, by};
        }).filter(r => r.need > 0.05);
        const headFree = Math.max(-1, ...res.filter(r => !r.isNut).map(r => r.free));
        for(const r of res){
          r.isNut ? stats.nuts++ : stats.bolts++;
          const rec = {kind: r.isNut ? 'noNutStart' : 'noInsert', part: r.e.part, feature: r.e.feature || r.e.name, p: r.e.c.toArray().map(x => +x.toFixed(3)),
                       axis: r.out.toArray().map(x => +x.toFixed(3)), needMm: mm(r.need), freeMm: mm(r.free), by: r.by};
          let ok = r.free >= r.need - 0.01, margin = r.free - r.need;
          if(opt.list) checked.push(rec);
          if(!ok && r.isNut && headFree >= r.need - 0.01){ ok = true; margin = headFree - r.need; stats.drawIn++; allowed.push({...rec, why: 'гайку наживляют у опоры, болт оттягивают со стороны головки на ' + mm(r.need) + ' мм (свободно ' + mm(headFree) + ')'}); }
          else if(ok && later.size) allowed.push({...rec, later: [...later.entries()].map(([k, w]) => k + ': ' + w)});
          if(!ok){ findings.push(r.isNut ? {...rec, boltFreeMm: headFree >= 0 ? mm(headFree) : null} : rec); continue; }
          stats.minMarginMm = stats.minMarginMm === null ? mm(margin) : Math.min(stats.minMarginMm, mm(margin));   /* наименьший запас хода (до 20 мм) */
        }
      }
    } finally {
      for(const [m, sd] of sides) m.side = sd;
    }
    const byKind = {}; for(const f of findings) byKind[f.kind] = (byKind[f.kind] || 0) + 1;
    return {stats, byKind, findings, allowed, checked: opt.list ? checked : undefined};
  }
  window.__qxMount = audit;
})();
