/* 1.41. Доступ инструмента к крепежу: каждую гайку, головку болта или винта в сборке можно затянуть настоящим ключом.
   window.__qxWrench(opt) → {stats, byKind, findings:[{kind, part, feature, p, detail}]}
   Крепёж берётся из аудита стыков (tools/qa/lib/joints.js, подключать раньше): шестигранники, головки, гайки, шайбы и
   стержни, собранные в пакеты по общей оси. Модели инструмента — от размера под ключ S (у шестигранника — расстояние
   между гранями, у круглой головки — её диаметр), в единицах сцены (1 = 10 мм):
     торцевая головка   — цилиндр R = 0,8·S + 0,03 от середины высоты элемента и ещё на 1,5·S (не менее 10 мм)
                          по оси наружу: головка надевается на элемент и уходит вдоль оси;
     накидной ключ      — кольцо R = 0,9·S + 0,03 на высоте элемента и рукоятка шириной 0,6·S длиной 5·S в его плоскости
                          или со смещением 0,35·S наружу (изогнутый ключ); нужны два соседних свободных положения
                          рукоятки через 30° — ключ поворачивается;
     рожковый ключ      — губки толщиной 0,4·S у двух граней и рукоятка: одно свободное направление — удержание,
                          два соседних через 30° — поворот с перехватом (единственный ключ для гайки фитинга на трубке
                          и гайки на шпинделе: торцевая головка и накидной ключ через трубку не надеваются);
     шестигранный ключ  — круглые головки (внутренний шестигранник, потайные): свободная ось на 1,5·S (не менее 10 мм);
     рука               — барашковые и накатные гайки (признак wing/knurl/thumb).
   Правила: noWrench — элемент нельзя повернуть ни одним ключом (одиночная гайка, винт в резьбу, гайка фитинга);
   noWrenchPair — в пакете болт + гайка нет пары «один элемент вращается, другой удерживается».
   Препятствия — все видимые детали, кроме самого пакета крепежа, кабелей и проводов (их отводят рукой) и меток.
   Метка на детали или группе wrenchAudit = 'skip:<причина>' снимает проверку (например, крепёж под заводским кожухом,
   который затягивают до сборки узла). */
(function(){
  const L = window.__qxJointsLib;
  if(!L){ window.__qxWrench = () => { throw new Error('wrench.js: сначала подключить joints.js'); }; return; }
  const {T, elements, grid, ray, perp, stacks, contact, tagOf, partOf, DECOR} = L;
  const SOFT_PART = /^(cable|mainsCable|detectorWire|sourceWire|hose)$/, SOFT_FEAT = /cable|wire|cord|lead(?!Screw)/i;
  const soft = o => o.geometry.type === 'TubeGeometry' || SOFT_PART.test(partOf(o)) || SOFT_FEAT.test(o.userData.feature || '') || !!tagOf(o, 'visualOnly');
  function audit(opt){
    opt = opt || {};
    const A = _qx3d.getAssembly(); A.updateMatrixWorld(true);
    const {els, objs} = elements(A);
    const sides = new Map();
    for(const o of objs){ const ms = Array.isArray(o.material) ? o.material : [o.material]; for(const m of ms) if(m && !sides.has(m)){ sides.set(m, m.side); m.side = T.DoubleSide; } }
    const G = grid(objs.filter(o => !soft(o))), Gall = grid(objs), sockets = els.filter(e => /socket/i.test(e.feature + ' ' + e.name));
    const findings = [], stats = {stacks:0, elements:0, socket:0, ring:0, open:0, key:0, hold:0, skipped:0}, checked = [];
    const mm = x => +(x*10).toFixed(2);
    const rec = (kind, e, detail) => findings.push({kind, part:e.part, feature:e.feature || e.name, p:e.c.toArray().map(v => +v.toFixed(3)), detail});
    try{
      for(const st of stacks(els)){
        const heads = st.heads.filter(e => !DECOR.test(e.feature + ' ' + e.name));
        if(!heads.length) continue;
        if(heads.some(e => e.skip) || heads.some(e => { const s = tagOf(e.o, 'wrenchAudit'); return typeof s === 'string' && s.startsWith('skip'); })){ stats.skipped++; continue; }
        stats.stacks++;
        const own = new Set(st.list.map(x => x.o.uuid + ':' + x.i)), exF = (o, i) => own.has(o.uuid + ':' + (o.isInstancedMesh ? i : -1));
        /* гнездо под ключ (тёмный шестигранник в головке, признак socket) — часть головки, а не препятствие */
        for(const h of heads) for(const q of sockets){ const d = q.c.clone().sub(h.c), t = d.dot(h.axis); if(Math.abs(t) < h.h/2 + .1 && d.addScaledVector(h.axis, -t).length() < .5*h.R) own.add(q.o.uuid + ':' + q.i); }
        let lastHit = '';
        const hit = (p, d, len) => { const h = ray(G, p, d, len, exF); if(h){ lastHit = partOf(h.object) + '/' + (h.object.userData.feature || h.object.name || h.object.geometry.type.replace('Geometry', '')); return true; } return false; };
        const res = heads.map(e => {
          stats.elements++;
          /* шестигранник — по геометрии или по признаку (гайки QXCSG — призма с каналом, её тип геометрии не виден) */
          const isHex = e.gi.hex || /nut|hex/i.test(e.feature + ' ' + e.name), S = isHex ? 1.7320508*e.R : 2*e.R, a = e.axis.clone().normalize();
          /* наружу — от середины стержня; без стержня — сторона торца без опоры */
          let out = a.clone();
          if(st.shank){ if(e.c.clone().sub(st.shank.c).dot(a) < 0) out.negate(); }
          else {
            const [u, v] = perp(a), face = sg => { let n = 0; for(let k = 0; k < 6; k++){ const ang = k*Math.PI/3 + .3, p = e.c.clone().addScaledVector(a, sg*(e.h/2 - .003)).addScaledVector(u, .6*e.R*Math.cos(ang)).addScaledVector(v, .6*e.R*Math.sin(ang)); if(contact(Gall, p, a.clone().multiplyScalar(sg), .04, exF)) n++; } return n; };
            if(face(1) > face(-1)) out.negate();
          }
          const [u, v] = perp(out), dirAt = k => u.clone().multiplyScalar(Math.cos(k*Math.PI/6)).addScaledVector(v, Math.sin(k*Math.PI/6));
          const seat = e.c.clone().addScaledVector(out, -e.h/2 + .01), top = e.c.clone().addScaledVector(out, e.h/2 + .003), Lx = Math.max(1.5*S, 1.0);
          const socket = () => {
            const Rs = .8*S + .03;
            for(const r of [e.R*1.03 + .01, (e.R*1.03 + .01 + Rs)/2, Rs]) for(let k = 0; k < 12; k++){ const d = dirAt(k), p = e.c.clone().addScaledVector(d, r); if(hit(p, out, e.h/2 + Lx)) return false; }   /* головка надета хотя бы на внешнюю половину высоты элемента (утопленная гайка) */
            if(hit(top, out, Lx)) return false;
            for(let k = 0; k < 6; k++){ const p = top.clone().addScaledVector(dirAt(2*k), .55*e.R); if(hit(p, out, Lx)) return false; }
            return true;
          };
          const handle = (k, r0, half, len) => {
            const d = dirAt(k), w = out.clone().cross(d).normalize();
            for(const lift of [0, .35*S]){
              let ok = true;
              for(const off of [-half, 0, half]){ const p = e.c.clone().addScaledVector(out, lift).addScaledVector(d, r0).addScaledVector(w, off); if(hit(p, d, len)){ ok = false; break; } }
              if(ok) return true;
            }
            return false;
          };
          const ring = () => {
            const Rr = .9*S + .03;
            for(const z of [-.25*e.h, .25*e.h]) for(let k = 0; k < 12; k++){ const d = dirAt(k), p = e.c.clone().addScaledVector(out, z).addScaledVector(d, e.R*1.02); if(hit(p, d, Math.max(.01, Rr - e.R*1.02))) return false; }
            const free = []; for(let k = 0; k < 12; k++) free.push(handle(k, Rr, .3*S, 5*S - Rr));
            for(let k = 0; k < 12; k++) if(free[k] && free[(k + 1) % 12]) return true;
            return false;
          };
          const open = swing => {
            const free = [];
            for(let k = 0; k < 12; k++){
              const d = dirAt(k), w = out.clone().cross(d).normalize();
              let ok = true;
              for(const s of [-1, 1]) for(const t of [-.4*S, 0, .4*S]){ const p = e.c.clone().addScaledVector(d, t).addScaledVector(w, s*(.5*S + .01)); if(hit(p, w.clone().multiplyScalar(s), .4*S)){ ok = false; break; } }
              free.push(ok && handle(k, .6*S, .35*S, 5*S - .6*S));
            }
            if(!swing) return free.some(Boolean);
            for(let k = 0; k < 12; k++) if(free[k] && free[(k + 1) % 12]) return true;
            return false;
          };
          const key = () => { if(hit(top, out, Lx)) return false; for(let k = 0; k < 6; k++){ const p = top.clone().addScaledVector(dirAt(2*k), .45*e.R); if(hit(p, out, Lx)) return false; } return true; };
          const bored = e.rIn > 0 || e.bored;
          let turn, hold, how = '';
          const why = {};
          const tryT = (name, f) => { lastHit = ''; const ok = f(); if(!ok) why[name] = lastHit || 'нет места для рукоятки'; return ok; };
          /* поворот: торцевая головка, накидной ключ или рожковый с перехватом через 30°; у гайки фитинга на трубке
             и у гайки на шпинделе (стержень пакета — не болт) головка и накидной не надеваются — только рожковый */
          const through = bored || (st.shank && !/screw|bolt|stud/i.test(st.shank.feature + ' ' + st.shank.name));
          if(/wing|knurl|thumb/i.test(e.feature + ' ' + e.name)){ turn = hold = true; how = 'hand'; stats.hand = (stats.hand || 0) + 1; }   /* барашковая и накатная гайки — рукой */
          else if(!isHex){ turn = hold = tryT('key', key); how = turn ? 'key' : ''; if(turn) stats.key++; }
          else {
            if(!through && tryT('socket', socket)){ turn = true; how = 'socket'; stats.socket++; }
            else if(!through && tryT('ring', ring)){ turn = true; how = 'ring'; stats.ring++; }
            else if(tryT('open30', () => open(true))){ turn = true; how = 'open'; stats.open++; }
            else turn = false;
            hold = turn || tryT('open', () => open(false)); if(!turn && hold){ how = 'hold'; stats.hold = (stats.hold || 0) + 1; }
          }
          return {e, S, turn, hold, how, why};
        });
        if(opt.list) checked.push(res.map(r => [r.e.part + '/' + (r.e.feature || r.e.name), mm(r.S), r.how || '—']));
        if(res.length >= 2 && st.shank){
          const ok = res.some(r => r.turn && res.some(q => q !== r && q.hold));
          if(!ok) rec('noWrenchPair', res[0].e, {elements:res.map(r => ({el:r.e.part + '/' + (r.e.feature || r.e.name), Smm:mm(r.S), turn:r.turn, hold:r.hold, blocked:r.why}))});
        } else for(const r of res) if(!r.turn) rec('noWrench', r.e, {Smm:mm(r.S), hold:r.hold, axis:r.e.axis.toArray().map(x => +x.toFixed(3)), blocked:r.why});
      }
    } finally {
      for(const [m, sd] of sides) m.side = sd;
    }
    const byKind = {}; for(const f of findings) byKind[f.kind] = (byKind[f.kind] || 0) + 1;
    return {stats, byKind, findings, checked: opt.list ? checked : undefined};
  }
  window.__qxWrench = audit;
})();
