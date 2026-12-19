/* QUADREX 1.36 — векторные шкалы и надписи для круглых деталей 3D-сцены.

   Зачем: до 1.36 циферблаты манометров и надпись по кругу на табличке аварийного
   отключения были канвас-текстурами 256–512 px. При приближении камеры край
   нарисованного круга, дуги шкалы и буквы превращались в «лесенку» пикселей.
   Теперь всё это — геометрия: диск циферблата, дуги шкалы и красной зоны —
   кольцевые секторы, риски — прямоугольники, цифры и подписи — контуры глифов,
   триангулированные THREE.ShapeGeometry. Один меш на цвет, слои разнесены по
   нормали на 0,04 мм (логарифмический буфер глубины, см. правило ряби в AGENTS.md).

   Контуры глифов — подмножество шрифтов Liberation Sans Regular и Bold:
   Digitized data copyright (c) 2010 Google Corporation;
   Copyright (c) 2012 Red Hat, Inc.
   Лицензия — SIL Open Font License 1.1 (текст: docs/licenses/OFL-1.1.txt).
   Производная версия (подмножество, формат команд M/L/Q) называется «QX Dial Sans»;
   зарезервированные имена шрифтов в ней не используются.

   API (window.QXVectorGlyphs):
     text(T, out, str, o)  — контуры строки в массив out; o: {x, y, size (кегль = em, ед. сцены),
                             bold, rot (рад), align: 'center'|'left'|'right', base: 'middle'|'alpha', track (доля em)}
     ring(T, out, str, o)  — строка по окружности, буквы равномерно на полный круг; o: {r, size, bold, top (рад, центр строки)}
     band(T, out, r0, r1, a0, a1) — кольцевой сектор (углы в рад, против часовой)
     bar(T, out, x0, y0, x1, y1, w) — прямоугольник по отрезку
     mesh(T, shapes, mat, z, cs) — один меш из набора контуров
     gauge(T, spec)        — циферблат манометра: группа {face, red, grey, ink}
     cylText(T, str, o)    — трафаретная надпись, навёрнутая на цилиндр (обечайка баллона)
     width(str, bold)      — ширина строки в долях em */
(function(){
  'use strict';
  const F = __FONT__;
  const parse = (T, str, tf, hole)=>{
    const P = hole ? new T.Path() : new T.Shape(), re = /([MLQ])([^MLQ]+)/g; let m;
    while((m = re.exec(str))){
      const v = m[2].trim().split(/\s+/).map(Number);
      if(m[1] === 'Q'){ const c = tf(v[0], v[1]), p = tf(v[2], v[3]); P.quadraticCurveTo(c[0], c[1], p[0], p[1]); }
      else { const p = tf(v[0], v[1]); if(m[1] === 'M') P.moveTo(p[0], p[1]); else P.lineTo(p[0], p[1]); }
    }
    return P;
  };
  const glyph = (ch, bold)=> (bold ? F.B : F.R)[ch];
  const adv = (ch, bold)=>{ const g = glyph(ch, bold); return g ? g[0] : F.upm*.28; };
  /* один глиф: (X, Y) в единицах шрифта → точка плоскости через tf */
  const put = (T, out, ch, bold, tf)=>{
    const g = glyph(ch, bold); if(!g) return;
    for(const grp of g[1]){ const sh = parse(T, grp[0], tf, false); for(let k = 1; k < grp.length; k++) sh.holes.push(parse(T, grp[k], tf, true)); out.push(sh); }
  };
  function width(str, bold, track){ const cs = [...str]; let w = 0; cs.forEach(ch=>{ w += adv(ch, bold); }); w += (track || 0)*F.upm*Math.max(0, cs.length - 1); return w/F.upm; }
  function text(T, out, str, o){
    const s = o.size/F.upm, sx = o.sx || 1, cs = [...str], tr = (o.track || 0)*F.upm, w = width(str, o.bold, o.track)*F.upm;
    const x0 = o.align === 'left' ? 0 : o.align === 'right' ? -w : -w/2, y0 = o.base === 'alpha' ? 0 : -F.cap/2;
    const c = Math.cos(o.rot || 0), sn = Math.sin(o.rot || 0); let pen = x0;
    for(const ch of cs){ const ox = pen;
      put(T, out, ch, o.bold, (X, Y)=>{ const lx = (X + ox)*s*sx, ly = (Y + y0)*s; return [o.x + lx*c - ly*sn, o.y + lx*sn + ly*c]; });
      pen += adv(ch, o.bold) + tr; }
    return out;
  }
  function ring(T, out, str, o){
    const cs = [...str], n = cs.length, s = o.size/F.upm, top = o.top === undefined ? Math.PI/2 : o.top;
    cs.forEach((ch, i)=>{
      const th = top - (i - n/2 + .5)*(Math.PI*2/n), phi = th - Math.PI/2, c = Math.cos(phi), sn = Math.sin(phi);
      const cx = o.r*Math.cos(th), cy = o.r*Math.sin(th), hw = adv(ch, o.bold)/2;
      put(T, out, ch, o.bold, (X, Y)=>{ const lx = (X - hw)*s, ly = (Y - F.cap/2)*s; return [cx + lx*c - ly*sn, cy + lx*sn + ly*c]; });
    });
    return out;
  }
  function band(T, out, r0, r1, a0, a1){
    const lo = Math.min(a0, a1), hi = Math.max(a0, a1), n = Math.max(8, Math.ceil((hi - lo)/.012)), sh = new T.Shape();
    for(let i = 0; i <= n; i++){ const a = lo + (hi - lo)*i/n; i ? sh.lineTo(r1*Math.cos(a), r1*Math.sin(a)) : sh.moveTo(r1*Math.cos(a), r1*Math.sin(a)); }
    for(let i = n; i >= 0; i--){ const a = lo + (hi - lo)*i/n; sh.lineTo(r0*Math.cos(a), r0*Math.sin(a)); }
    out.push(sh); return out;
  }
  function bar(T, out, x0, y0, x1, y1, w){
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy/L*w/2, ny = dx/L*w/2, sh = new T.Shape();
    sh.moveTo(x0 + nx, y0 + ny); sh.lineTo(x1 + nx, y1 + ny); sh.lineTo(x1 - nx, y1 - ny); sh.lineTo(x0 - nx, y0 - ny);
    out.push(sh); return out;
  }
  function mesh(T, shapes, mat, z, cs){
    const m = new T.Mesh(new T.ShapeGeometry(shapes, cs || 5), mat); m.position.z = z || 0; m.castShadow = false; m.receiveShadow = true; return m;
  }
  /* Плоская надпись (u — дуга по окружности, v — высота) → поверхность цилиндра радиуса R вокруг
     локальной оси y; th0 — угол центра надписи (как thetaStart у CylinderGeometry: x = R·sin, z = R·cos).
     Треугольники делятся пополам по самой длинной по u стороне, пока хорда не станет ≤ step:
     прогиб хорды step²/(8R) много меньше зазора над обечайкой, буквы не уходят в стенку. */
  function wrap(T, g, R, th0, step){
    const pos = g.attributes && g.attributes.position;
    if(!pos || !T.BufferGeometry || !T.Float32BufferAttribute) return g;
    const idx = g.index, n = idx ? idx.count : pos.count, P = [], N = [], st = step || .15;
    const out = p=>{ const th = th0 + p[0]/R, s = Math.sin(th), c = Math.cos(th); P.push(R*s, p[1], R*c); N.push(s, 0, c); };
    const mid = (a, b)=> [(a[0] + b[0])/2, (a[1] + b[1])/2];
    const tri = (a, b, c, d)=>{
      const ab = Math.abs(a[0] - b[0]), bc = Math.abs(b[0] - c[0]), ca = Math.abs(c[0] - a[0]), m = Math.max(ab, bc, ca);
      if(m <= st || d >= 14){ out(a); out(b); out(c); return; }
      if(m === ab){ const q = mid(a, b); tri(a, q, c, d + 1); tri(q, b, c, d + 1); }
      else if(m === bc){ const q = mid(b, c); tri(a, b, q, d + 1); tri(a, q, c, d + 1); }
      else { const q = mid(c, a); tri(a, b, q, d + 1); tri(q, b, c, d + 1); }
    };
    const v = i=> [pos.getX(i), pos.getY(i)];
    for(let t = 0; t < n; t += 3){ const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2; tri(v(i0), v(i1), v(i2), 0); }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    if(g.dispose) g.dispose();
    return G;
  }
  /* Трафаретная надпись по обечайке баллона: o = {R, th0, size, sx, track, bold, cs} → геометрия */
  function cylText(T, str, o){
    const flat = new T.ShapeGeometry(text(T, [], str, {x: 0, y: 0, size: o.size, sx: o.sx, track: o.track, bold: o.bold !== false}), o.cs || 6);
    return wrap(T, flat, o.R, o.th0 || 0, o.step);
  }
  /* Циферблат: значение v → угол a0 − sweep·v/max (по часовой от a0), все размеры — в ед. сцены;
     sp.rot — поворот всей разметки вокруг оси циферблата (рад, против часовой). Возвращает группу
     из мешей-слоёв (диск z = 0, красная зона и серые подписи z = lift, чёрная разметка z = 2·lift)
     без вложенных групп: модули B/C переносят меши в свой корень поштучно. */
  function gauge(T, sp){
    const G = new T.Group(), D = Math.PI/180, lift = sp.lift || .004, rot = sp.rot || 0, cr = Math.cos(rot), sr = Math.sin(rot);
    const A = v=> (sp.a0 - sp.sweep*v/sp.max)*D + rot, P = (v, r)=> [r*Math.cos(A(v)), r*Math.sin(A(v))], Rt = (x, y)=> [x*cr - y*sr, x*sr + y*cr];
    /* диск: кольцевая сетка с затемнением к ободу (вершинные цвета; в стабе проверок — просто диск) */
    const fg = new T.RingGeometry(0, sp.R, 128, 6);
    const pos = fg.attributes && fg.attributes.position;
    let vc = false;
    if(pos && fg.setAttribute && T.Float32BufferAttribute){
      const col = new Float32Array(pos.count*3);
      for(let i = 0; i < pos.count; i++){ const r = Math.hypot(pos.getX(i), pos.getY(i) - .18*sp.R)/sp.R, k = 1 - .11*Math.pow(Math.min(1, r), 2.4); col[3*i] = col[3*i+1] = col[3*i+2] = k; }
      fg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); vc = true;
    }
    const face = new T.Mesh(fg, new T.MeshStandardMaterial({color: sp.face || 0xf7f5ef, vertexColors: vc, roughness: .62, metalness: 0}));
    face.receiveShadow = true; face.userData.feature = sp.feature; G.add(face);
    const ink = [], red = [], grey = [];
    if(sp.red) band(T, red, sp.red.r - sp.red.w/2, sp.red.r + sp.red.w/2, A(sp.red.to), A(sp.red.from));
    if(sp.arc) band(T, ink, sp.arc.r - sp.arc.w/2, sp.arc.r + sp.arc.w/2, A(sp.max), A(0));
    const t = sp.tick, nT = Math.floor(sp.max/sp.minor + 1e-6);
    for(let i = 0; i <= nT; i++){
      const v = i*sp.minor, maj = sp.majors.some(m=> Math.abs(m - v) < 1e-6), half = !maj && sp.half && i%5 === 0;
      const [x0, y0] = P(v, t.r0 - (maj ? t.maj : half ? t.half : t.min)), [x1, y1] = P(v, t.r0);
      bar(T, ink, x0, y0, x1, y1, maj ? t.wMaj : t.wMin);
    }
    for(const v of sp.majors){ const [x, y] = P(v, sp.nums.r); text(T, ink, String(v), {x, y, rot, size: sp.nums.size, bold: sp.nums.bold !== false}); }
    if(sp.sub) for(const v of sp.sub.values){ const [x, y] = P(v*sp.sub.k, sp.sub.r); text(T, red, String(v).replace('.', ','), {x, y, rot, size: sp.sub.size, bold: !!sp.sub.bold}); }
    for(const l of sp.labels || []){ const [x, y] = Rt(l.x || 0, l.y); text(T, l.ink === 'red' ? red : l.ink === 'grey' ? grey : ink, l.t, {x, y, rot, size: l.size, bold: !!l.bold}); }
    const mk = (shapes, color, z, name)=>{ if(!shapes.length) return null; const m = mesh(T, shapes, new T.MeshStandardMaterial({color, roughness: .5, metalness: 0}), z, sp.cs || 5); m.userData.feature = name; G.add(m); return m; };
    const R = mk(red, sp.redColor || 0xc0261d, lift, sp.feature + 'RedZone'), Gr = mk(grey, 0x3c3c3c, lift, sp.feature + 'Legend'), I = mk(ink, 0x161616, 2*lift, sp.feature + 'Scale');
    return {group: G, face, red: R, grey: Gr, ink: I, layers: [face, R, Gr, I].filter(Boolean)};
  }
  window.QXVectorGlyphs = {text, ring, band, bar, mesh, gauge, wrap, cylText, width, font: {upm: F.upm, cap: F.cap, xh: F.xh}};
})();
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/vector-glyphs.js");
