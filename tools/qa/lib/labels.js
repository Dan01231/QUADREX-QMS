/* 1.44. РАСКЛАДКА НАДПИСЕЙ НА ТАБЛИЧКАХ И НАКЛЕЙКАХ — window.__qxLabels
   Надписи изделий рисуются на холсте (CanvasTexture). Проверка перехватывает fillText/strokeText ДО построения сцены
   (подключать через addInitScript) и записывает на холст рамки строк в пикселях холста с учётом текущего преобразования
   (поворот вертикальных надписей, масштаб). Значки знаков безопасности и стрелки (QXPurchased) сами записывают свои рамки
   (canvas.__qxBoxes, kind = 'icon'). Заливка или очистка всего холста сбрасывает записи (табло перерисовываются).
   check() обходит видимые меши сцены, берёт холсты их текстур и находит:
     clipped — строка выходит за край холста (на изделии обрезана);
     overlap — строки или строка и значок перекрываются (больше 4 % площади меньшей рамки).
   Результат: {canvases, texts, icons, findings:[{feature, part, kind, text, other, box, size}]}. */
(function(){
  if(window.__qxLabels) return;
  const P = CanvasRenderingContext2D.prototype;
  const boxesOf = c => c.__qxBoxes || (c.__qxBoxes = []);
  function textBox(g, s, x, y, maxW){
    const m = g.measureText(s); let w = m.width, sx = 1;
    if(maxW !== undefined && maxW > 0 && w > maxW){ sx = maxW/w; }
    const L = (m.actualBoundingBoxLeft || 0)*sx, R = (m.actualBoundingBoxRight || w)*sx, A = m.actualBoundingBoxAscent || 0, D = m.actualBoundingBoxDescent || 0;
    const T = g.getTransform(), pts = [[x - L, y - A], [x + R, y - A], [x + R, y + D], [x - L, y + D]].map(([u, v]) => [T.a*u + T.c*v + T.e, T.b*u + T.d*v + T.f]);
    return {x0: Math.min(...pts.map(p => p[0])), y0: Math.min(...pts.map(p => p[1])), x1: Math.max(...pts.map(p => p[0])), y1: Math.max(...pts.map(p => p[1]))};
  }
  for(const fn of ['fillText', 'strokeText']){
    const orig = P[fn];
    P[fn] = function(s, x, y, maxW){ try{ if(String(s).trim()) boxesOf(this.canvas).push(Object.assign(textBox(this, String(s), x, y, maxW), {kind: 'text', s: String(s)})); }catch(e){} return orig.apply(this, arguments); };
  }
  for(const fn of ['fillRect', 'clearRect']){
    const orig = P[fn];
    P[fn] = function(x, y, w, h){ try{ const T = this.getTransform(), c = this.canvas; if(T.a === 1 && T.d === 1 && !T.b && !T.c && !T.e && !T.f && x <= 0 && y <= 0 && x + w >= c.width && y + h >= c.height) c.__qxBoxes = []; }catch(e){} return orig.apply(this, arguments); };
  }
  function area(b){ return Math.max(0, b.x1 - b.x0)*Math.max(0, b.y1 - b.y0); }
  function inter(a, b){ return Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0))*Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)); }
  function check(opt){
    opt = opt || {};
    const A = window._qx3d && window._qx3d.getAssembly ? window._qx3d.getAssembly() : null; if(!A) return {error: 'no scene'};
    const part = o => { for(let n = o; n; n = n.parent) if(n.userData && n.userData.part) return n.userData.part; return ''; };
    const seen = new Map(); let texts = 0, icons = 0;
    A.traverse(o => { if(!o.isMesh) return; for(let n = o; n; n = n.parent) if(!n.visible) return;
      for(const m of (Array.isArray(o.material) ? o.material : [o.material])){ const t = m && m.map, c = t && t.image;
        if(c && c.getContext && !seen.has(c)) seen.set(c, {feature: o.userData.feature || o.name || '', part: part(o)}); } });
    const findings = [], tol = opt.tol === undefined ? 0.5 : opt.tol;
    for(const [c, who] of seen){
      const bx = (c.__qxBoxes || []).filter(b => b.x1 > b.x0 && b.y1 > b.y0), W = c.width, H = c.height;
      texts += bx.filter(b => b.kind === 'text').length; icons += bx.filter(b => b.kind === 'icon').length;
      for(const b of bx) if(b.kind === 'text' && (b.x0 < -tol || b.y0 < -tol || b.x1 > W + tol || b.y1 > H + tol))
        findings.push({feature: who.feature, part: who.part, kind: 'clipped', text: b.s, box: [b.x0, b.y0, b.x1, b.y1].map(v => Math.round(v)), size: [W, H]});
      for(let i = 0; i < bx.length; i++) for(let j = i + 1; j < bx.length; j++){ const a = bx[i], b = bx[j];
        if(a.kind === 'icon' && b.kind === 'icon') continue;
        if(a.kind === 'text' && b.kind === 'text' && a.s === b.s && inter(a, b) > 0.9*Math.max(area(a), area(b))) continue;   /* та же строка обводкой и заливкой */
        const s = inter(a, b), lim = 0.04*Math.min(area(a), area(b));
        if(s > lim && s > 4) findings.push({feature: who.feature, part: who.part, kind: 'overlap', text: a.s || a.kind, other: b.s || b.kind, share: +(s/Math.min(area(a), area(b))).toFixed(2), size: [W, H]}); }
    }
    return {canvases: seen.size, texts, icons, findings};
  }
  window.__qxLabels = {check, boxesOf};
})();
