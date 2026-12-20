/* 1.43. ПОКУПНЫЕ ИЗДЕЛИЯ ПО ЧЕРТЕЖАМ ИЗГОТОВИТЕЛЕЙ: window.QXPurchased
   Наружный контур и присоединительные размеры каждого изделия взяты из габаритного чертежа или каталога изготовителя
   (источник и размеры — в поле dims построителя и в src/io/datasheets.js). Внутренние каналы и механизм — функциональная
   реконструкция: чертежи изготовителей их не раскрывают. Печать на пластинах и криволинейных наклейках:
   обозначение модели простым шрифтом, стрелка потока, знаки предупреждения общего вида; товарные знаки не воспроизводятся.
   Построитель возвращает {group, dims, …}: группа в местных осях изделия (единица сцены = 10 мм), тела — замкнутые
   (QXCSG), стыкуются с зазором 0,02 мм; признаки (userData.feature) задают имена деталей для подсказок и проверок. */
window.QXPurchased = (function(){
  const CS = () => window.QXCSG;
  const hexR = af => af/Math.sqrt(3);                       /* радиус описанной окружности шестигранника с размером под ключ af */
  const hexPts = af => { const R = hexR(af), p = []; for(let k = 0; k < 6; k++){ const a = k*Math.PI/3 + Math.PI/6; p.push([R*Math.cos(a), R*Math.sin(a)]); } return p; };
  const std = (color, o) => new THREE.MeshStandardMaterial(Object.assign({color, metalness: 0.65, roughness: 0.4}, o || {}));
  const feat = (m, name, extra) => { m.userData.feature = name; if(extra) Object.assign(m.userData, extra); m.castShadow = true; return m; };
  const texCache=new Map();
  let detail=1,anisotropy=4,sideLimit=2048;
  function printing(profile){
    const tier=profile.detail,an=profile.anisotropy,max=Math.min(profile.deck||2048,[1024,2048,2048,3072][tier]);
    if(tier===detail&&an===anisotropy&&max===sideLimit)return;
    // Один набор этикеток на активную сцену. При смене профиля предыдущий
    // контекст уже освобождён. Повторные сборки в нём используют те же текстуры.
    for(const tex of texCache.values())tex?.dispose?.();
    texCache.clear();
    detail=tier;anisotropy=an;sideLimit=max;
  }
  function printed(w,h,draw){
    const cv=document.createElement('canvas');
    // Масштаб меняется целиком. Метрики шрифта, поля, символы и координаты
    // отверстий на панели остаются привязаны к одному логическому холсту.
    const k=Math.min([.8,1,1.5,2][detail],sideLimit/Math.max(w,h));
    cv.width=Math.round(w*k);cv.height=Math.round(h*k);
    const g=cv.getContext?.('2d');
    if(!g?.fillRect||!THREE.CanvasTexture)return null;
    g.scale(cv.width/w,cv.height/h);
    draw(g,w,h);
    const tex=new THREE.CanvasTexture(cv);
    tex.anisotropy=anisotropy;
    return tex;
  }
  function labelMaterial(key,w,h,draw,o={}){
    const px=o.px||512,py=Math.max(8,Math.round(px*h/w));
    const id=key+'@'+px+'x'+py;
    if(!texCache.has(id)){
      const tex=typeof document!=='undefined'&&document.createElement?printed(px,py,draw):null;
      if(tex)tex.qxKeep=true;
      texCache.set(id,tex);
    }
    const tex=texCache.get(id);
    return new THREE.MeshStandardMaterial({map:tex,color:tex?0xffffff:(o.color||0xe6e8ea),
      roughness:o.roughness??.62,metalness:o.metalness??.05});
  }
  // Надпись только на лицевой стороне штампованной пластины. Вырезы под
  // настоящий крепёж, лампы и разъёмы относятся к геометрии, а не к текстуре.
  function faceGeometry(shape,w,h,thickness,segments=24){
    const g=new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false,curveSegments:segments});
    const p=g.attributes.position,uv=g.attributes.uv,n=g.attributes.normal;
    if(uv?.setXY&&n?.getZ){
      for(let i=0;i<p.count;i++){
        if(n.getZ(i)>.99)uv.setXY(i,.5+p.getX(i)/w,.5+p.getY(i)/h);
        else uv.setXY(i,.013,.013);
      }
    }
    return g;
  }
  /* плоская наклейка w × h; лицевая сторона — местная +z */
  function sticker(key, w, h, draw, o){ return feat(new THREE.Mesh(o && o.round ? new THREE.CircleGeometry(w/2, 64) : new THREE.PlaneGeometry(w, h), labelMaterial(key, w, h, draw, o)), (o && o.feature) || 'productLabel', {label: true}); }   /* round — круглая наклейка Ø w */
  /* наклейка на цилиндре радиуса r: высота h по оси y, дуга arc (рад) с серединой по направлению +z */
  function wrap(key, r, h, arc, draw, o){
    const m = new THREE.Mesh(new THREE.CylinderGeometry((o && o.rTop) || r, r, h, Math.max(24,Math.ceil(arc*46)), 1, true, -arc/2, arc), labelMaterial(key, r*arc, h, draw, o));   /* rTop — наклейка на конусе */
    return feat(m, (o && o.feature) || 'productLabel', {label: true});
  }
  /* общие элементы рисунков */
  const plate = (g, W, H, bg, edge) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); if(edge){ g.strokeStyle = edge; g.lineWidth = Math.max(2, W/160); g.strokeRect(g.lineWidth, g.lineWidth, W - 2*g.lineWidth, H - 2*g.lineWidth); } };
  const arrow = (g, x0, x1, y, t, color) => { note(g, Math.min(x0, x1), y - 1.7*t, Math.max(x0, x1), y + 1.7*t); g.strokeStyle = g.fillStyle = color; g.lineWidth = t; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1 - 2.2*t*Math.sign(x1 - x0), y); g.stroke();
    g.beginPath(); g.moveTo(x1, y); g.lineTo(x1 - 3.2*t*Math.sign(x1 - x0), y - 1.7*t); g.lineTo(x1 - 3.2*t*Math.sign(x1 - x0), y + 1.7*t); g.closePath(); g.fill(); };
  /* 1.44: рамка значка в пикселях холста (с учётом поворота) — для проверки раскладки tools/qa/lib/labels.js: строка не должна
     наезжать на знак; в работе программы это короткий список на элементе холста */
  function note(g, x0, y0, x1, y1){ try{ const c = g.canvas; if(!c || !g.getTransform) return; const T = g.getTransform(), pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([u, v]) => [T.a*u + T.c*v + T.e, T.b*u + T.d*v + T.f]);
    (c.__qxBoxes || (c.__qxBoxes = [])).push({kind: 'icon', x0: Math.min(...pts.map(q => q[0])), y0: Math.min(...pts.map(q => q[1])), x1: Math.max(...pts.map(q => q[0])), y1: Math.max(...pts.map(q => q[1]))}); }catch(e){} }
  /* знак предупреждения: жёлтый треугольник с чёрной каймой и значком */
  function warnTriangle(g, cx, cy, s, glyph){
    note(g, cx - s*0.62, cy - s*0.62, cx + s*0.62, cy + s*0.46);
    g.fillStyle = '#f5c400'; g.strokeStyle = '#111'; g.lineWidth = s*0.08; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(cx, cy - s*0.58); g.lineTo(cx + s*0.58, cy + s*0.42); g.lineTo(cx - s*0.58, cy + s*0.42); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#111'; g.strokeStyle = '#111';
    if(glyph === 'magnet'){ g.lineWidth = s*0.10; g.beginPath(); g.arc(cx, cy + s*0.02, s*0.17, Math.PI, 0); g.lineTo(cx + s*0.17, cy + s*0.26); g.moveTo(cx - s*0.17, cy + s*0.02); g.lineTo(cx - s*0.17, cy + s*0.26); g.stroke(); }
    else if(glyph === 'hot'){ g.lineWidth = s*0.05; for(const dx of [-0.14, 0, 0.14]){ g.beginPath(); g.moveTo(cx + s*dx, cy + s*0.10); g.bezierCurveTo(cx + s*(dx + 0.07), cy, cx + s*(dx - 0.07), cy - s*0.10, cx + s*dx, cy - s*0.20); g.stroke(); } g.fillRect(cx - s*0.24, cy + s*0.18, s*0.48, s*0.06); }
    else if(glyph === 'volt'){ g.beginPath(); g.moveTo(cx + s*0.06, cy - s*0.28); g.lineTo(cx - s*0.12, cy + s*0.04); g.lineTo(cx - s*0.01, cy + s*0.04); g.lineTo(cx - s*0.08, cy + s*0.30); g.lineTo(cx + s*0.13, cy - s*0.04); g.lineTo(cx + s*0.02, cy - s*0.04); g.closePath(); g.fill(); }
    else { g.font = 'bold ' + Math.round(s*0.6) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', cx, cy + s*0.06); }
  }
  /* запрещающий знак: красный круг с перечёркнутым значком */
  function prohibit(g, cx, cy, s, glyph){
    note(g, cx - s*0.5, cy - s*0.5, cx + s*0.5, cy + s*0.5);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, s*0.5, 0, 2*Math.PI); g.fill();
    g.fillStyle = '#111'; g.strokeStyle = '#111'; g.lineWidth = s*0.05;
    if(glyph === 'pacemaker'){ g.beginPath(); g.moveTo(cx, cy + s*0.22); g.bezierCurveTo(cx - s*0.42, cy - s*0.05, cx - s*0.18, cy - s*0.34, cx, cy - s*0.12); g.bezierCurveTo(cx + s*0.18, cy - s*0.34, cx + s*0.42, cy - s*0.05, cx, cy + s*0.22); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = s*0.04; g.beginPath(); g.moveTo(cx - s*0.2, cy); g.lineTo(cx - s*0.07, cy); g.lineTo(cx - s*0.02, cy - s*0.1); g.lineTo(cx + s*0.04, cy + s*0.08); g.lineTo(cx + s*0.09, cy); g.lineTo(cx + s*0.2, cy); g.stroke(); }
    g.strokeStyle = '#d0191f'; g.lineWidth = s*0.09; g.beginPath(); g.arc(cx, cy, s*0.455, 0, 2*Math.PI); g.stroke();
    g.beginPath(); g.moveTo(cx - s*0.32, cy - s*0.32); g.lineTo(cx + s*0.32, cy + s*0.32); g.stroke();
  }
  /* 1.44: СТРОКА ВПИСЫВАЕТСЯ. Шрифт уменьшается, пока строка не войдёт в холст с полем 3 % (с учётом поворота — вертикальные
     надписи вдоль оси изделия) и в o.maxW (ширина в единицах строки, например до значка). До 1.44 длинная строка выходила за край
     наклейки и обрезалась («mbination Gau…» на PKR 251, «ВЫСОКОЕ НАПРЯЖЕНИЕ 5» на шкафе ВН, «HiPace 80» поверх «DN 63»).
     o: bold, italic, color, align, base, maxW, family. Возвращает итоговый размер шрифта. */
  function text(g, s, x, y, px, o){
    o = o || {}; g.fillStyle = o.color || '#15191d'; g.textAlign = o.align || 'left'; g.textBaseline = o.base || 'alphabetic';
    const font = v => (o.italic ? 'italic ' : '') + (o.bold ? 'bold ' : '') + Math.max(4, Math.round(v)) + 'px ' + (o.family || 'Arial');
    let p = px;
    for(let k = 0; k < 8; k++){
      g.font = font(p); if(!g.measureText) break;
      const m = g.measureText(s), w = m.width || 0; let f = 1;
      if(o.maxW && w > o.maxW) f = Math.min(f, o.maxW/w);
      const c = g.canvas;
      if(c && g.getTransform && m.actualBoundingBoxAscent !== undefined){
        const L = m.actualBoundingBoxLeft || 0, R = m.actualBoundingBoxRight || w, A = m.actualBoundingBoxAscent || 0, D = m.actualBoundingBoxDescent || 0, T = g.getTransform();
        const P = (u, v) => [T.a*u + T.c*v + T.e, T.b*u + T.d*v + T.f], a0 = P(x, y), pts = [P(x - L, y - A), P(x + R, y - A), P(x + R, y + D), P(x - L, y + D)];
        const mx = 0.03*c.width, my = 0.03*c.height, lim = [[0, mx, c.width - mx], [1, my, c.height - my]];
        for(const [i, lo, hi] of lim) for(const q of pts){ const d = q[i] - a0[i];
          if(q[i] > hi && d > 0) f = Math.min(f, (hi - a0[i])/d); if(q[i] < lo && d < 0) f = Math.min(f, (lo - a0[i])/d); }
      }
      if(f >= 0.999) break; p *= Math.max(0.2, f*0.98);
    }
    g.fillText(s, x, y); return p;
  }

  /* обжимное соединение 1/4″ на резьбовом конце изделия: гайка 9/16″ и два кольца; торец фитинга в z = s·zN, гайка наружу до s·(zN + 0,35) */
  function tubeNut(g, key, s, zN, mat, name){
    const C = CS(), rT = 0.3195, a = s*(zN - 0.548), b = s*(zN + 0.35);
    g.add(feat(C.mesh(key + 'nut' + (s > 0 ? 'P' : 'M'), () => C.prism(hexPts(1.43), Math.min(a, b), Math.max(a, b))
      .subtract(C.cylinder([0, 0, s*(zN - 0.55)], [0, 0, s*(zN + 0.002)], 0.557, 40))
      .subtract(C.cylinder([0, 0, s*(zN + 0.001)], [0, 0, s*(zN + 0.20)], 0.402, 32))
      .subtract(C.cylinder([0, 0, s*(zN + 0.199)], [0, 0, s*(zN + 0.36)], rT, 32)), mat), name + 'Nut', {bore: rT, hollowBox: true, standard: 'Swagelok SS-402-1'}));
    g.add(feat(C.mesh(key + 'ferF' + (s > 0 ? 'P' : 'M'), () => C.lathe([[rT, s*(zN - 0.08)], [0.3336, s*(zN - 0.08)], [0.398, s*zN], [0.398, s*(zN + 0.07)], [rT, s*(zN + 0.07)]], 32, [0, 0, 0], 'z'), mat), name + 'FerruleFront'));
    g.add(feat(C.mesh(key + 'ferB' + (s > 0 ? 'P' : 'M'), () => C.lathe([[rT, s*(zN + 0.072)], [0.398, s*(zN + 0.072)], [0.398, s*(zN + 0.198)], [rT, s*(zN + 0.198)]], 32, [0, 0, 0], 'z'), mat), name + 'FerruleBack'));
  }

  /* ---------- Swagelok BM, SS-4BMG: дозирующий сильфонный клапан (каталог MS-01-23, с. 4) ----------
     Местные оси: начало — пересечение оси трубок и оси шпинделя; поток по −z (вход с +z); шпиндель по +y. */
  function bm(o){
    o=o||{};const C=CS(),key='qx146-bm-',name=o.name||'leakValve';
    const steel = o.steel || std(0xb7bec5, {roughness: 0.3}), fit = o.fit || std(0xa7b0b8, {roughness: 0.35}), knobMat = o.knob || std(0xc3c9cf, {roughness: 0.46, metalness: 0.5});
    const g = new THREE.Group(), zN = 2.775, half = 3.125;
    g.add(feat(C.mesh(key + 'body', () => {
      let b = C.box([0, -0.15, 0], [2.54, 2.54, 2.69])                              /* корпус 25,4 × 25,4 × 26,9 (D); ось трубок 14,2 мм над основанием (C) */
        .union(C.cylinder([0, 1.119, 0], [0, 2.26, 0], hexR(2.22), 6))             /* шестигранник крышки; верх — 36,8 мм от основания (B) */
        .union(C.cylinder([0, 2.259, 0], [0, 3.20, 0], 0.95, 40))                  /* резьба под панель (отверстие в панели Ø19,6) */
        .union(C.cylinder([0, 2.45, 0], [0, 2.85, 0], hexR(2.38), 6))              /* панельная гайка */
        .union(C.cylinder([0, 3.199, 0], [0, 7.60, 0], 0.635, 40))                 /* гильза шпинделя со шкалой */
        .union(C.cylinder([-0.62, 5.6, 0], [-0.71, 5.6, 0], 0.13, 16));            /* стопор шпинделя */
      /* Вход и выход разделены седлом. Входная сверловка с +z подводит
         газ под дозирующую иглу, выходная открывается над седлом. */
      b=b.subtract(C.cylinder([0,0,-1.35],[0,0,-.116],.232,32))
        .subtract(C.cylinder([0,0,1.35],[0,0,1.011],.232,32))
        .subtract(C.cylinder([0,.014,1.181],[0,-.78,-.015],.149,24))
        .subtract(C.cylinder([0,-.803,0],[0,-.438,0],.156,24))
        .subtract(C.cylinder([0,-.447,0],[0,-.122,0],.07,32))
        .subtract(C.cylinder([0,-.147,0],[0,2.008,0],.55,48))
        .subtract(C.cylinder([0,1.98,0],[0,7.612,0],.35,48));
      for(const [x, z] of [[0.898, 0.898], [-0.898, -0.898]]) b = b.subtract(C.cylinder([x, -1.421, z], [x, -0.78, z], 0.205, 16));   /* 2 отв. 10-32 UNF × 6,4 на Ø25,4 */
      return b; }, steel), name + 'Body', {bore: 0.232, hollowBox: true, standard: 'Swagelok SS-4BMG'}));
    /* концы корпуса с резьбой под гайку 9/16″: конус под переднее кольцо, гнездо трубки 1/4″, канал (в изделии — одно целое с корпусом) */
    for(const s of [-1, 1]){
      g.add(feat(C.mesh(key + 'end' + (s > 0 ? 'P' : 'M'), () => C.lathe([[0.232, s*1.347], [0.555, s*1.347], [0.555, s*zN], [0.4008, s*zN], [0.3195, s*(zN - 0.10)], [0.3195, s*(zN - 0.50)], [0.232, s*(zN - 0.50)]], 40, [0, 0, 0], 'z'), steel),
        name + (s > 0 ? 'InletEnd' : 'OutletEnd'), {bore: 0.232, hollowBox: true}));
      tubeNut(g, key, s, zN, fit, name + (s > 0 ? 'Inlet' : 'Outlet'));
    }
    /* рукоятка: барабан с нониусом и накатанная головка Ø25,9; верх — 133 мм от основания (A, клапан открыт) */
    // Реконструкция накатки микрометрического барабана. Зубья и риски
    // вырезаны внутрь Ø25,9. Посадка на шпиндель и ход иглы прежние.
    const grip=C.mesh(key+'ribbed',()=>C.lathe([
      [.655,7],[.74,7],[.8,7.1],[.8,7.77],[.777,7.795],[.8,7.82],[.8,9.2],
      [1.19,9.2],[1.265,9.275],[1.265,9.37],[1.295,9.42],[1.295,11.66],
      [1.265,11.71],[1.265,11.83],[1.215,11.88],[1.057,11.88],[1.034,11.862],
      [.998,11.88],[.5,11.88],[.45,11.83],[.45,11.606],[0,11.606],[0,10.434],[.284,10.434],
      [.284,7.75],[.655,7.75]
    ],192,[0,0,0],'y',(r,h,i)=>r===1.295&&i%4>=2?r-.036:r),knobMat);
    g.add(feat(grip,name+'Knob',{knurl:true}));
    const slotted=C.mesh(key+'drive-slot',()=>C.lathe([[0,11.606],[.447,11.606],[.447,11.844],
      [.414,11.88],[0,11.88]],48,[0,0,0],'y').subtract(C.box([0,11.875,0],[1.02,.245,.122])),fit);
    g.add(feat(slotted,name+'DriveSlot'));
    QXConnections.metering(g,name);
    /* шкалы: продольная на гильзе, круговая на барабане; стрелка потока и обозначение на грани корпуса */
    // Каталог MS-01-23 указывает шесть оборотов и цену деления 0,001″.
    // Развёртка и число промежуточных рисок условны, это учебная модель.
    const turns=6,divisions=25;
    const scale=wrap(key+'scale',.639,1.50,1.50,(c,W,H)=>{
      plate(c,W,H,'#ccd1d5');
      c.strokeStyle='#1a1e22';c.lineWidth=W*.009;
      for(let i=0;i<=turns;i++){
        const y=H*(.91-.82*i/turns);
        c.beginPath();c.moveTo(W*.5,y);c.lineTo(W*(i%2?.69:.84),y);c.stroke();
        if(i%2===0)text(c,String(i),W*.30,y,H*.104,{align:'center',base:'middle'});
      }
      c.beginPath();c.moveTo(W*.5,0);c.lineTo(W*.5,H*.94);c.stroke();
    },{feature:name+'ScaleLabel',px:288,metalness:.26});
    scale.position.set(0,6.244,0);scale.rotation.y=Math.PI/2;g.add(scale);
    const vern=wrap(key+'vernier',.804,.55,2*Math.PI,(c,W,H)=>{
      plate(c,W,H,'#c6ccd1');
      c.strokeStyle='#131920';c.lineWidth=W*.0021;
      for(let i=-12;i<=12;i++){
        const x=W*(.5+i/divisions);
        c.beginPath();c.moveTo(x,H);c.lineTo(x,H*(i%5?.63:.42));c.stroke();
        if(i%5===0)text(c,String((i+divisions)%divisions),x,H*.34,H*.31,{align:'center'});
      }
    },{feature:name+'VernierLabel',px:1536,metalness:.29});
    vern.position.set(0,7.388,0);vern.rotation.y=scale.rotation.y;
    g.add(vern);
    const flow = sticker(key + 'flow', 2.2, 1.5, (c, W, H) => { plate(c, W, H, '#bcc3c9'); text(c, 'SS-4BMG', W/2, H*0.36, H*0.24, {align: 'center', bold: true}); arrow(c, W*0.2, W*0.8, H*0.62, H*0.07, '#15191d'); text(c, '316 SS   BM', W/2, H*0.92, H*0.14, {align: 'center'}); },
      {feature: name + 'FlowLabel', px: 384, metalness: 0.45, roughness: 0.4});
    flow.position.set(1.274, -0.2, 0); flow.rotation.y = Math.PI/2; g.add(flow);
    return {group: g, zN, half, tubeEnd: zN - 0.498,
      dims: {source: 'Swagelok MS-01-23 rev K, p. 4', part: 'SS-4BMG', A_heightOpenMm: 133, B_bonnetTopMm: 36.8, C_axisMm: 14.2, D_bodyMm: 26.9, lengthMm: 62.5, handleDiaMm: 25.9, panelHoleMm: 19.6, orificeMm: 1.4, mounting: '2 × 10-32 UNF × 6,4 на Ø25,4'}};
  }

  /* ---------- Swagelok DH, 6LVV-DH6BW6-P-C: диафрагменный клапан с пневмоприводом NC (габаритный чертёж изготовителя) ----------
     Местные оси: начало — на оси патрубков в центре корпуса; патрубки по ±z (вход с −z), привод по +y.
     Высоты от основания (y = −1,13): корпус 31,8 × 31,8 × 23; гайка крышки 24,6…46,6; привод 46,6…81,9 (шестигранник 1-1/16″, выше
     цилиндр Ø28,3); штуцер воздуха 1/8″ с гайкой 7/16″ до 102 мм. Патрубки под сварку 3/8″, длина по торцам 57,2 мм. */
  function dh(o){
    o = o || {}; const C = CS(), key = 'qx143-dh-';
    const body = o.body || std(0xb4bbc2, {roughness: 0.3}), act = o.act || std(0x9aa1a8, {roughness: 0.42, metalness: 0.7}), fit = o.fit || std(0xa7b0b8, {roughness: 0.35}),
      dia = o.dia || std(0xc2c8cd, {metalness: 0.9, roughness: 0.2}), ring = o.oring || new THREE.MeshStandardMaterial({color: 0x15171a, roughness: 0.85}), spring = o.spring || std(0xa3acb5, {roughness: 0.28, metalness: 0.92}), weld = o.weld || std(0x8d949b, {roughness: 0.82, metalness: 0.55});
    const g = new THREE.Group(), rS = 0.47625, riS = 0.3874, rT = o.tubeR || 0.3175, riT = o.tubeRi || 0.2286, zS = 2.86, zR = 4.10, M5 = [[0.898, 0.898], [-0.898, 0.898], [0.898, -0.898], [-0.898, -0.898]];
    g.add(feat(C.mesh(key + 'body', () => {
      let b = C.box([0, 0.02, 0], [3.18, 2.30, 3.18]).union(C.cylinder([0, 1.169, 0], [0, 1.90, 0], 1.45, 48))                     /* корпус и резьбовая бобышка под гайку крышки */
        .union(C.cylinder([0, 0, -zS], [0, 0, -1.58], rS, 32)).union(C.cylinder([0, 0, 1.58], [0, 0, zS], rS, 32));                /* патрубки 3/8″ под сварку встык */
      b = b.subtract(C.cylinder([0, 0, -zS - 0.01], [0, 0, 0], riS, 24)).subtract(C.cylinder([0, 0, 0], [0, 1.76, 0], 0.20, 24))  /* вход: канал к седлу */
        .subtract(C.cylinder([0, 1.75, 0], [0, 1.91, 0], 1.0, 48))                                                                 /* полость под мембраной */
        .subtract(C.cylinder([0, 0, 0.7], [0, 1.76, 0.7], 0.20, 24)).subtract(C.cylinder([0, 0, 0.7], [0, 0, zS + 0.01], riS, 24)) /* выход из полости */
        .union(C.lathe([[0.20, 1.75], [0.32, 1.75], [0.32, 1.875], [0.20, 1.875]], 32, [0, 0, 0], 'y'));                           /* седло */
      for(const [x, z] of M5) b = b.subtract(C.cylinder([x, -1.131, z], [x, -0.49, z], 0.21, 16));                                 /* 4 × M5×0,8-6H глубиной 6,4 на Ø25,4 */
      return b; }, body), 'hotValveBody', {bore: riS, hollowBox: true, standard: 'Swagelok 6LVV-DH6BW6-P-C'}));
    { const d = feat(new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.025, 64), dia), 'hotValveDiaphragm'); d.position.y = 1.9145; g.add(d); }
    /* гайка крышки: нижнее кольцо Ø34,8 и пояс с лысками; затянута на заводе */
    g.add(feat(C.mesh(key + 'bonnet', () => C.lathe([[1.452, 1.33], [1.74, 1.33], [1.74, 2.77], [1.50, 2.77], [1.50, 3.53], [0.16, 3.53], [0.16, 2.06], [0.34, 2.06], [0.34, 1.929], [1.452, 1.929]], 64, [0, 0, 0], 'y')
      .union(C.cylinder([0, 2.769, 0], [0, 3.53, 0], hexR(2.90), 6).subtract(C.cylinder([0, 2.70, 0], [0, 3.60, 0], 1.0, 32))), act), 'hotValveBonnet'));
    /* пневмопривод: шестигранник 1-1/16″ (27,0) и цилиндр Ø28,3; внутри поршень, кольцо и пружина */
    g.add(feat(C.mesh(key + 'act', () => C.cylinder([0, 3.532, 0], [0, 3.64, 0], 1.25, 48).union(C.cylinder([0, 3.639, 0], [0, 5.20, 0], hexR(2.70), 6)).union(C.cylinder([0, 5.199, 0], [0, 6.90, 0], 1.415, 64))
      .subtract(C.cylinder([0, 5.20, 0], [0, 6.91, 0], 1.30, 64)).subtract(C.cylinder([0, 3.83, 0], [0, 5.21, 0], 1.0, 48)).subtract(C.cylinder([0, 3.52, 0], [0, 3.84, 0], 0.16, 24)), act), 'hotValveActuator'));
    g.add(feat(C.mesh(key + 'cap', () => C.lathe([[0.137, 6.75], [1.298, 6.75], [1.298, 6.902], [1.415, 6.902], [1.415, 7.06], [0.137, 7.06]], 64, [0, 0, 0], 'y'), act), 'hotValveActuatorCap'));
    g.add(feat(C.mesh(key + 'piston', () => C.lathe([[0, 1.932], [0.30, 1.932], [0.30, 1.992], [0.14, 1.992], [0.14, 5.30], [1.295, 5.30], [1.295, 5.345], [1.198, 5.345], [1.198, 5.435], [1.295, 5.435], [1.295, 5.48], [0, 5.48]], 64, [0, 0, 0], 'y'), body), 'hotValvePistonRod'));
    { const r = feat(new THREE.Mesh(new THREE.TorusGeometry(1.2485, 0.0475, 12, 72), ring), 'hotValvePistonORing'); r.rotation.x = Math.PI/2; r.position.y = 5.39; g.add(r); }
    { const pts = [], turns = 3.5, y0 = 5.542, y1 = 6.688; for(let i = 0; i <= turns*24; i++){ const a = i/24*Math.PI*2; pts.push(new THREE.Vector3(0.90*Math.cos(a), y0 + (y1 - y0)*i/(turns*24), 0.90*Math.sin(a))); }
      g.add(feat(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.ceil(turns*48), 0.06, 8, false), spring), 'hotValveSpring')); }
    /* штуцер воздуха 1/8″ Swagelok: корпус с шестигранником 7/16″ в крышке привода, гайка 7/16″; верх — 102 мм от основания */
    g.add(feat(C.mesh(key + 'airFit', () => C.cylinder([0, 6.76, 0], [0, 7.063, 0], 0.135, 16).union(C.cylinder([0, 7.062, 0], [0, 7.56, 0], hexR(1.11), 6)).union(C.cylinder([0, 7.559, 0], [0, 8.40, 0], 0.397, 24))
      .subtract(C.cylinder([0, 6.75, 0], [0, 8.41, 0], 0.08, 16)).subtract(C.cylinder([0, 8.0, 0], [0, 8.41, 0], 0.16, 16)), fit), 'hotValveAirFitting', {bore: 0.08}));
    g.add(feat(C.mesh(key + 'airNut', () => C.cylinder([0, 7.85, 0], [0, 9.07, 0], hexR(1.11), 6).subtract(C.cylinder([0, 7.84, 0], [0, 8.42, 0], 0.40, 24)).subtract(C.cylinder([0, 8.41, 0], [0, 9.08, 0], 0.16, 16)), fit), 'hotValveAirNut', {bore: 0.16, hollowBox: true}));
    /* переходы 3/8″ → 1/4″ под сварку встык и швы */
    for(const s of [-1, 1]){
      g.add(feat(C.mesh(key + 'red' + (s > 0 ? 'P' : 'M'), () => C.lathe([[riS, s*(zS + 0.002)], [rS, s*(zS + 0.002)], [rS, s*3.10], [rT, s*3.80], [rT, s*zR], [riT, s*zR], [riT, s*3.80], [riS, s*3.10]], 32, [0, 0, 0], 'z'), body), 'hotValveReducer', {bore: riT, hollowBox: true, standard: 'переход 3/8″ → 1/4″ под сварку встык'}));
      const w1 = feat(new THREE.Mesh(new THREE.TorusGeometry(rS + 0.012, 0.03, 10, 48), weld), 'hotValveStubWeld'); w1.position.z = s*(zS + 0.001); g.add(w1);
      const w2 = feat(new THREE.Mesh(new THREE.TorusGeometry(rT + 0.012, 0.03, 10, 48), weld), s < 0 ? 'hotValveInletWeld' : 'hotValveOutletWeld'); w2.position.z = s*zR; g.add(w2);
    }
    /* наклейки: обозначение на приводе, стрелка потока на корпусе */
    const tag = wrap(key + 'tag', 1.419, 1.25, 1.9, (c, W, H) => { plate(c, W, H, '#eef0f1', '#30363c'); text(c, 'DH   N.C.', W/2, H*0.30, H*0.20, {align: 'center', bold: true}); text(c, '6LVV-DH6BW6-P-C', W/2, H*0.56, H*0.15, {align: 'center'}); text(c, 'AIR 4.2–8.2 bar   MAX 220 °C', W/2, H*0.82, H*0.12, {align: 'center'}); }, {feature: 'hotValveTypeLabel', px: 512});
    tag.position.set(0, 6.0, 0); tag.rotation.y = o.labelTurn === undefined ? -Math.PI/2 : o.labelTurn; g.add(tag);
    const side = o.flowSide === 1 ? 1 : -1;     /* грань корпуса с наклейкой: +x или −x; стрелка — по ходу потока (к +z) */
    const flow = sticker(key + 'flow' + side, 2.4, .52, (c, W, H) => { plate(c, W, H, '#bcc3c9'); if(side > 0) arrow(c, W*0.86, W*0.14, H*0.5, H*0.11, '#15191d'); else arrow(c, W*0.14, W*0.86, H*0.5, H*0.11, '#15191d'); }, {feature: 'hotValveFlowLabel', px: 256, metalness: 0.45, roughness: 0.4});
    // Между верхом крышки клемм и бобышкой свободно 6,66 мм.
    flow.position.set(side*1.594,.837,0); flow.rotation.y = side*Math.PI/2; g.add(flow);
    return {group: g, zTube: zR, baseY: -1.13, topY: 9.07, mountHoles: M5,
      dims: {source: 'Swagelok, габаритный чертёж 6LVV-DH6BW6-P-C-29938', heightMm: 102, endToEndMm: 57.2, bodyMm: [31.8, 31.8], axisAboveBaseMm: 11.3, actuatorDiaMm: 28.3, actuatorFlatsMm: 27.0, airFitting: '1/8″ Swagelok, шестигранник 7/16″', ends: '2 × 3/8″ под сварку встык', mounting: '4 × M5×0,8-6H × 6,4 на Ø25,4'}};
  }

  /* ---------- Swagelok H, SS-4H-VCR: ручной сильфонный клапан с наружными концами VCR 1/4″ (каталог MS-01-36, с. 3) ----------
     Местные оси: начало — на оси концов в центре корпуса; концы по ±z; рукоятка по +y. Размеры каталога: A = 53,8 мм по торцам VCR,
     корпус 22,3 (B) × 20,6 × 20,3 мм, ось — 10,4 мм над основанием, высота 60,5 мм, рукоятка Ø35,1 мм, отверстие в панели Ø16,3 мм.
     К каждому концу — ответная часть VCR: прокладка, ниппель под сварку и накидная гайка 3/4″ (стандартные детали соединения). */
  function hvcr(o){
    o = o || {}; const C = CS(), key = 'qx143-h-', name = o.name || 'ventValve';
    const steel = o.steel || std(0xb7bec5, {roughness: 0.3}), fit = o.fit || std(0xa7b0b8, {roughness: 0.35}), hand = o.handle || std(0x25613d, {roughness: 0.42, metalness: 0.52}), silver = o.gasket || std(0xd9dde0, {metalness: 0.9, roughness: 0.25});
    const g = new THREE.Group(), zE = 2.69, zG = 2.76, tubes = o.tubes || [1.9, 1.9];     /* торец конца VCR, торец ниппеля (прокладка 0,7 мм), длина трубки ниппеля за гайкой: [вход (+z), выход (−z)] */
    g.add(feat(C.mesh(key + 'body', () => {
      let b = C.box([0, -0.025, 0], [2.06, 2.03, 2.23])                              /* корпус: ось в 10,4 мм над основанием */
        .union(C.cylinder([0, 0.989, 0], [0, 1.70, 0], hexR(1.905), 6))             /* шестигранник крышки */
        .union(C.cylinder([0, 1.699, 0], [0, 2.75, 0], 0.795, 40))                  /* резьба под панель (отверстие Ø16,3) */
        .union(C.cylinder([0, 1.95, 0], [0, 2.30, 0], hexR(2.06), 6))               /* панельная гайка */
        .union(C.cylinder([0, 2.749, 0], [0, 3.42, 0], 0.50, 32));                  /* втулка шпинделя */
      for(const s of [-1, 1]) b = b.subtract(C.cylinder([0, 0, s*1.12], [0, 0, s*0.10], 0.20, 24));    /* каналы Ø4,0 к седлу */
      b = b.subtract(C.cylinder([0, 0, -0.11], [0, 0, 0.11], 0.12, 20));                /* отверстие седла (клапан показан без механизма) */
      for(const [x, z] of [[0.672, 0.672], [-0.672, -0.672]]) b = b.subtract(C.cylinder([x, -1.041, z], [x, -0.40, z], 0.205, 16));   /* 2 отв. 10-32 UNF × 6,4 */
      return b; }, steel), name + 'Body', {bore: 0.20, hollowBox: true, standard: 'Swagelok SS-4H-VCR'}));
    for(const s of [-1, 1]){
      const sfx = s > 0 ? 'P' : 'M', side = s > 0 ? 'Inlet' : 'Outlet', tl = tubes[s > 0 ? 0 : 1], zNutBack = zE + 0.92, zT = zNutBack + tl;   /* поток — к −z (стрелка на корпусе) */
      /* конец корпуса: шейка, резьба 9/16-18, уплотнительный валик на торце */
      g.add(feat(C.mesh(key + 'end' + sfx, () => C.lathe([[0.20, s*1.117], [0.52, s*1.117], [0.52, s*1.55], [0.714, s*1.55], [0.714, s*(zE - 0.06)], [0.36, s*(zE - 0.06)], [0.33, s*zE], [0.27, s*zE], [0.20, s*(zE - 0.06)]], 40, [0, 0, 0], 'z'), steel), name + side + 'End', {bore: 0.20, hollowBox: true}));
      g.add(feat(C.mesh(key + 'gasket' + sfx, () => C.lathe([[0.235, s*(zE + 0.001)], [0.60, s*(zE + 0.001)], [0.60, s*(zG - 0.001)], [0.235, s*(zG - 0.001)]], 32, [0, 0, 0], 'z'), silver), name + side + 'Gasket', {standard: 'VCR 1/4″, Ni'}));
      g.add(feat(C.mesh(key + 'gland' + sfx + tl, () => C.lathe([[0.2286, s*zG], [0.27, s*zG], [0.33, s*(zG + 0.06)], [0.60, s*(zG + 0.06)], [0.60, s*(zG + 0.24)], [0.3175, s*(zG + 0.24)], [0.3175, s*zT], [0.2286, s*zT]], 32, [0, 0, 0], 'z'), steel), name + side + 'Gland', {bore: 0.2286, hollowBox: true, standard: 'Swagelok SS-4-VCR-3 (ниппель под сварку)'}));
      const a = s*(zE - 1.14), b2 = s*zNutBack;
      g.add(feat(C.mesh(key + 'nut' + sfx, () => C.prism(hexPts(1.905), Math.min(a, b2), Math.max(a, b2))
        .subtract(C.cylinder([0, 0, s*(zE - 1.15)], [0, 0, s*(zG + 0.26)], 0.716, 40))
        .subtract(C.cylinder([0, 0, s*(zG + 0.25)], [0, 0, s*(zNutBack + 0.01)], 0.33, 32)), fit), name + side + 'Nut', {bore: 0.33, hollowBox: true, standard: 'Swagelok SS-4-VCR-1 (гайка 3/4″)'}));
    }
    /* рукоятка: ступица и круглая головка Ø35,1 с накаткой; верх — 60,5 мм от основания */
    // Наружный диаметр 35,1 мм и высота прежние. Рисунок накатки
    // и риски на лицевой фаске условны, все канавки направлены внутрь.
    const handle=C.mesh(key+'fluted-wheel',()=>C.lathe([
      [.52,3.30],[.80,3.30],[.80,3.86],[1.60,3.86],[1.755,3.96],[1.755,4.86],
      [1.62,5.01],[1.536,5.01],[1.512,4.995],[1.488,5.01],[0,5.01],[0,3.46],[.52,3.46]
    ],256,[0,0,0],'y',(r,h,i)=>r===1.755&&i%4>=2?r-.023:r),hand);
    g.add(feat(handle,name+'Handle',{knurl:true,handleDiaMm:35.1}));
    // Трафаретная печать на круглой площадке. Основа у букв прозрачная.
    const top=sticker(key+'opening',2.83,2.83,(c,W,H)=>{
      const ink='#f1f5ef',x=W/2,y=H/2,r=W*.354;
      const end=-Math.PI*1.09,tx=x+r*Math.cos(end),ty=y+r*Math.sin(end);
      c.strokeStyle=c.fillStyle=ink;c.lineWidth=W*.031;c.lineCap='round';
      c.beginPath();c.arc(x,y,r,.19*Math.PI,end,true);c.stroke();
      // Стрелка касается окружности по касательной, надпись остаётся в центре.
      const dx=Math.sin(end),dy=-Math.cos(end),a=W*.056;
      c.beginPath();c.moveTo(tx+dx*a*1.6,ty+dy*a*1.6);
      c.lineTo(tx-dy*a-dx*a*.55,ty+dx*a-dy*a*.55);
      c.lineTo(tx+dy*a-dx*a*.55,ty-dx*a-dy*a*.55);
      c.closePath();c.fill();
      text(c,'OPEN',x,y+H*.013,H*.145,{align:'center',base:'middle',bold:true,maxW:W*.5,color:ink});
    },{feature:name+'HandleLabel',px:512,round:true,roughness:.59,metalness:.03});
    top.material.alphaTest=.34;top.material.depthWrite=true;
    top.rotation.x=-Math.PI/2;top.position.set(0,5.014,0);g.add(top);
    const flow = sticker(key + 'flow', 1.8, 1.5, (c, W, H) => { plate(c, W, H, '#bcc3c9'); text(c, 'SS-4H-VCR', W/2, H*0.36, H*0.22, {align: 'center', bold: true}); arrow(c, W*0.2, W*0.8, H*0.62, H*0.07, '#15191d'); text(c, '316 SS', W/2, H*0.92, H*0.14, {align: 'center'}); },
      {feature: name + 'FlowLabel', px: 320, metalness: 0.45, roughness: 0.4});
    flow.position.set(1.034, -0.1, 0); flow.rotation.y = Math.PI/2; g.add(flow);      /* грань +x; стрелка — к −z */
    return {group: g, zE, zG, zNutBack: zE + 0.92, tubeEnd: [zE + 0.92 + tubes[0], zE + 0.92 + tubes[1]],
      dims: {source: 'Swagelok MS-01-36 rev O, p. 3', part: 'SS-4H-VCR', A_endToEndMm: 53.8, B_bodyMm: 22.3, bodyHeightMm: 20.3, bodyDepthMm: 20.6, axisAboveBaseMm: 10.4, heightMm: 60.5, handleDiaMm: 35.1, panelHoleMm: 16.3, cv: 0.28, orificeMm: 4.0, mounting: '2 × 10-32 UNF × 6,4 на 19,0 мм под 45°'}};
  }

  /* брус со скруглёнными рёбрами вдоль y: квадрат 2·half со скруглением r, от y0 до y1 */
  function roundBar(half, r, y0, y1){ const C = CS(), yc = (y0 + y1)/2, h = y1 - y0, k = half - r;
    let b = C.box([0, yc, 0], [2*half, h, 2*k]).union(C.box([0, yc, 0], [2*k, h - 0.0016, 2*half]));          /* торцы частей не в одной плоскости (0,008 мм): объединение без совпадающих граней */
    for(const sx of [-1, 1]) for(const sz of [-1, 1]) b = b.union(C.cylinder([sx*k, y0 + 0.0016, sz*k], [sx*k, y1 - 0.0016, sz*k], r, 16));
    return b; }
  /* винт с цилиндрической головкой и внутренним шестигранником (ISO 4762): головка — тело QXCSG, ось +y, опорная плоскость y = 0 */
  function capScrew(g, key, at, rHead, hHead, af, rShank, lShank, mat, name){
    const C = CS(), h = feat(C.mesh(key + 'sh' + rHead + '-' + hHead, () => C.cylinder([0, 0, 0], [0, hHead, 0], rHead, 24).subtract(C.cylinder([0, hHead*0.45, 0], [0, hHead + 0.01, 0], hexR(af), 6)), mat), name + 'ScrewHead');
    h.position.set(at[0], at[1], at[2]); g.add(h);
    const sh = feat(new THREE.Mesh(new THREE.CylinderGeometry(rShank, rShank, lShank, 16), mat), name + 'ScrewShank'); sh.position.set(at[0], at[1] - lShank/2, at[2]); g.add(sh);
  }

  /* ---------- VAT 264, 26428-KA41: угловой клапан DN 25 ISO-KF с пневмоприводом NC (габаритный чертёж 240055 rev B) ----------
     Местные оси: начало — пересечение оси привода и оси бокового порта; привод по +y, седловой порт по −y (торец KF в y = −5,0),
     боковой порт по −x (торец KF в x = −5,0). По чертежу: корпус 48 × 48 мм, от оси бокового порта до торца привода 60,6 мм,
     фланцы Ø40 с проходом Ø25, пилотный клапан на грани, противоположной боковому порту (ось катушки — 34,6 мм от оси порта),
     ход тарелки 8 мм. Тарелка и шток с поршнем — отдельные тела (plate, stem) для анимации открытия. */
  function vat264(o){
    o = o || {}; const C = CS(), key = 'qx146-v264-', name = o.name || 'roughValve';
    const al = o.body || std(0xc6cacd, {roughness: 0.42, metalness: 0.6}), al2 = o.act || std(0xb3b8bd, {roughness: 0.46, metalness: 0.6}), black = o.black || std(0x1d2126, {roughness: 0.6, metalness: 0.2}),
      steel = o.steel || std(0xa9b1b8, {roughness: 0.35}), bolt = o.bolt || std(0x7d858d, {roughness: 0.4, metalness: 0.8}), fkm = o.seal || new THREE.MeshStandardMaterial({color: 0x15171a, roughness: 0.85}), red = o.red || new THREE.MeshStandardMaterial({color: 0xc23b2e, roughness: 0.6});
    const g = new THREE.Group(), SC = [[1.85, 1.85], [-1.85, 1.85], [1.85, -1.85], [-1.85, -1.85]];
    g.add(feat(C.mesh(key + 'body', () => roundBar(2.4, 0.5, -2.49, 2.11)
      .union(C.cylinder([0, -4.56, 0], [0, -2.48, 0], 1.43, 48)).union(C.lathe([[1.0, -5.0], [2.0, -5.0], [2.0, -4.70], [1.43, -4.55], [1.0, -4.55]], 48, [0, 0, 0], 'y'))       /* седловой порт: шейка и фланец KF25 Ø40 */
      .union(C.cylinder([-4.56, 0, 0], [-2.39, 0, 0], 1.39, 48)).union(C.lathe([[1.0, -5.0], [2.0, -5.0], [2.0, -4.70], [1.39, -4.55], [1.0, -4.55]], 48, [0, 0, 0], 'x'))      /* боковой порт */
      .subtract(C.cylinder([0, -5.01, 0], [0, -2.0, 0], 1.25, 40)).subtract(C.cylinder([0, -2.1, 0], [0, 1.7, 0], 1.9, 48))                                                  /* проход Ø25 и камера клапана */
      .subtract(C.cylinder([-5.01, 0, 0], [0, 0, 0], 1.25, 40)).subtract(C.cylinder([0, 1.69, 0], [0, 2.12, 0], 0.32, 24)), al), name + 'Body', {bore: 1.25, hollowBox: true, standard: 'VAT 26428-KA41'}));
    g.add(feat(C.mesh(key + 'act', () => { let b = roundBar(2.4, 0.5, 2.112, 4.69).subtract(C.cylinder([0, 2.4, 0], [0, 4.45, 0], 1.75, 48)).subtract(C.cylinder([0, 2.10, 0], [0, 2.41, 0], 0.32, 24)).subtract(C.cylinder([0, 4.44, 0], [0, 4.70, 0], 0.36, 24))
      .subtract(C.cylinder([1.53,2.69,.422],[2.415,2.69,.422],.104,16));
      for(const [x, z] of SC) b = b.subtract(C.cylinder([x, 3.7, z], [x, 4.70, z], 0.21, 12)); return b; }, al2), name + 'Actuator'));
    g.add(feat(C.mesh(key + 'cap', () => { let b = roundBar(2.4, 0.5, 4.692, 6.06).subtract(C.cylinder([0, 4.68, 0], [0, 6.07, 0], 0.36, 24));
      for(const [x, z] of SC) b = b.subtract(C.cylinder([x, 4.68, z], [x, 5.55, z], 0.275, 12)).subtract(C.cylinder([x, 5.54, z], [x, 6.07, z], 0.46, 20)); return b; }, al), name + 'ActuatorCap'));
    for(const [x, z] of SC) capScrew(g, key, [x, 5.542, z], 0.425, 0.50, 0.40, 0.25, 1.35, bolt, name + 'Cap');
    /* тарелка с уплотнением и шток с поршнем: в закрытом положении тарелка на седле (y = −2,1) */
    const plateM = feat(C.mesh(key + 'plate', () => C.lathe([[0, -0.125], [1.6, -0.125], [1.6, 0.125], [0, 0.125]], 48, [0, 0, 0], 'y'), black), name + 'Plate'); plateM.position.y = -1.955; g.add(plateM);
    const stemM = feat(C.mesh(key + 'stem', () => C.lathe([[0, -1.828], [0.30, -1.828], [0.30, 3.0], [1.72, 3.0], [1.72, 3.3], [0.30, 3.3], [0.30, 5.90], [0, 5.90]], 40, [0, 0, 0], 'y'), steel), name + 'Stem'); g.add(stemM);     /* верх штока — указатель положения: у открытого клапана выступает из крышки на 6,4 мм */
    /* Два ступенчатых канала внутри пилота. Верхняя полость принимает провода катушки. */
    g.add(feat(C.mesh(key+'pilot',()=>C.box([3.351,3.46,1.2],[1.898,2.5,2.4])
      .subtract(C.cylinder([3.351,3,2.01],[3.351,3,2.41],.21,24))
      .subtract(C.cylinder([3.351,3,.395],[3.351,3,2.03],.107,16))
      .subtract(C.cylinder([3.351,3.46,-.01],[3.351,3.46,.555],.243,24))
      .subtract(C.cylinder([3.351,2.629,.422],[3.351,3.458,.422],.103,20))
      .subtract(C.cylinder([3.362,2.69,.422],[2.39,2.69,.422],.104,16))
      .subtract(C.box([3.618,3.987,.815],[1.024,.514,1.65]))
      .subtract(C.cylinder([4.03,3.9,1.2],[4.31,3.9,1.2],.258,24)),al2),
      name+'Pilot',{airPort:'M5, 4–8 bar',hollowBox:true}));
    g.add(feat(C.mesh(key+'coil',()=>C.lathe([[0,-2.5],[.55,-2.5],[.85,-2.2],[.85,-.002],
      [.736,-.002],[.736,-2.182],[.232,-2.182],[.232,-2.399],[0,-2.399]],40,[3.351,3.46,0],'z'),black),name+'Coil'));
    g.add(feat(C.mesh(key+'gland',()=>C.lathe([[.256,4.302],[.32,4.302],[.32,4.75],[.256,4.75]],32,[0,3.9,1.2],'x'),black),name+'CableGland'));
    const spring=QXConnections.pilot(g,stemM);
    /* таблички: обе метки обращены к проходу, соседний затвор стоит по +z */
    const tag = sticker(key + 'tag', 3.6, 1.9, (c, W, H) => { plate(c, W, H, '#eef0f1', '#30363c'); text(c, 'HV ANGLE VALVE', W/2, H*0.26, H*0.17, {align: 'center', bold: true}); text(c, '26428-KA41', W/2, H*0.52, H*0.19, {align: 'center', bold: true});
      text(c, 'DN 25 ISO-KF   N.C.   24 V DC', W/2, H*0.74, H*0.12, {align: 'center'}); text(c, 'AIR 4–8 bar   M5', W/2, H*0.91, H*0.12, {align: 'center'}); }, {feature: name + 'TypeLabel', px: 512});
    tag.rotation.y=Math.PI;tag.position.set(0,3.4,-2.404); g.add(tag);
    const seat = sticker(key + 'seat', 1.6, 1.0, (c, W, H) => { plate(c, W, H, '#c6cacd'); c.fillStyle = '#15191d'; c.beginPath(); c.moveTo(W*0.16, H*0.2); c.lineTo(W*0.44, H*0.2); c.lineTo(W*0.30, H*0.8); c.closePath(); c.fill(); text(c, 'SEAT', W*0.72, H*0.62, H*0.34, {align: 'center', bold: true}); },
      {feature: name + 'SeatLabel', px: 256, metalness: 0.4, roughness: 0.45});
    seat.rotation.y=Math.PI;seat.position.set(0,-1.6,-2.404); g.add(seat);
    return {group: g, plate: plateM, stem: stemM, spring, strokeMm: 8, seatFaceY: -5.0, sideFaceX: -5.0, topY: 6.06,
      dims: {source: 'VAT, чертёж 240055 rev B (HV angle valve, 26428-KA41)', bodyMm: [48, 48], seatFaceToAxisMm: 50, sideFaceToAxisMm: 50, axisToActuatorEndMm: 60.6, flangeDiaMm: 40, boreMm: 25, pilotCoilAxisMm: 34.6, strokeMm: 8, air: 'M5, 4–8 bar', massKg: 0.5}};
  }

  /* ---------- Ferrovac MD40HT-0200-0030: магнитный линейно-поворотный ввод DN40CF (чертёж MD40HT Rev D) ----------
     Местные оси: ось ввода — z; z = 0 — уплотняемая плоскость фланца, вакуум — в сторону +z, воздух — в сторону −z.
     По чертежу: фланец Ø69,5 × 13 мм, 6 × Ø6,6 на Ø58,7; за фланцем 13,6 мм до зоны хода X (здесь 200 мм); наружная магнитная каретка
     Ø23,7 × 100 мм с буртиками по торцам и стопорным винтом (верх головки ≈ 17,75 мм от оси); хвостовик трубы ≈ 9 мм за кареткой;
     в вакууме — шток Ø8 h8 с резьбой M4 в торце, втянутая длина Y = 30 мм. group — неподвижные детали, carriage и shaft — подвижные
     (построены во втянутом положении, двигаются вместе вдоль z). Диаметр направляющей трубы на чертеже не указан — принят 11 мм. */
  function md40ht(o){
    o = o || {}; const C = CS(), key = 'qx143-md-', X = o.travel === undefined ? 20.0 : o.travel, Y = o.retracted === undefined ? 3.0 : o.retracted, BC = 2.935;
    const steel = o.steel || std(0xb9c0c6, {roughness: 0.3}), dark = o.carriage || std(0x33383e, {roughness: 0.5, metalness: 0.55}), weld = o.weld || std(0x8d949b, {roughness: 0.82, metalness: 0.55});
    const zB = -1.3, z0 = zB - 1.36 - X, z1 = z0 - 10.0, zEnd = z1 - 0.9;     /* тыл фланца, каретка (втянута), конец трубы */
    const g = new THREE.Group(), car = new THREE.Group(), sh = new THREE.Group();
    g.add(feat(C.mesh(key + 'flange', () => { let b = C.lathe([[0.552, zB], [3.475, zB], [3.475, 0], [2.1, 0], [2.1, -0.06], [0.552, -0.06]], 96, [0, 0, 0], 'z');
      for(let i = 0; i < 6; i++){ const a = i*Math.PI/3; b = b.subtract(C.cylinder([BC*Math.cos(a), BC*Math.sin(a), zB - 0.01], [BC*Math.cos(a), BC*Math.sin(a), 0.01], 0.33, 16)); }
      return b.subtract(C.box([0, 3.36, zB/2], [0.16, 0.5, 0.3])); }, steel), 'driveFlange', {standard: 'DN40CF, Ø69,5 × 13'}));
    g.add(feat(C.mesh(key + 'tube' + X, () => C.lathe([[0, zEnd], [0.55, zEnd], [0.55, -0.062], [0.45, -0.062], [0.45, zEnd + 0.36], [0, zEnd + 0.36]], 40, [0, 0, 0], 'z'), steel), 'driveGuideTube', {bore: 0.45, hollowBox: true}));
    { const w = feat(new THREE.Mesh(new THREE.TorusGeometry(0.575, 0.04, 10, 48), weld), 'driveTubeWeld'); w.position.z = zB - 0.005; g.add(w); }
    g.add(feat(C.mesh(key + 'collar', () => C.lathe([[0.552, zB - 1.36], [1.1, zB - 1.36], [1.1, zB - 0.86], [0.552, zB - 0.86]], 40, [0, 0, 0], 'z'), steel), 'driveStopCollar'));
    /* каретка с наружными магнитами */
    car.add(feat(C.mesh(key + 'car' + X, () => C.lathe([[0.56, z1], [1.35, z1], [1.35, z1 + 0.55], [1.185, z1 + 0.55], [1.185, z0 - 0.55], [1.35, z0 - 0.55], [1.35, z0], [0.56, z0]], 48, [0, 0, 0], 'z')
      .union(C.cylinder([0, 1.34, z0 - 0.275], [0, 1.576, z0 - 0.275], 0.2, 16)).union(C.cylinder([0, 1.575, z0 - 0.275], [0, 1.775, z0 - 0.275], 0.58, 24)), dark), 'driveMagnetCarriage', {knurl: true}));
    const tag = wrap(key + 'tag', 1.189, 5.2, 1.3, (c, W, H) => { plate(c, W, H, '#e9ecee', '#30363c'); c.save(); c.translate(W/2, H/2); c.rotate(-Math.PI/2);
      text(c, 'MD40HT-0200-0030', 0, -W*0.10, W*0.20, {align: 'center', bold: true}); text(c, 'LINEAR / ROTARY   DN40CF   200 mm   60 N', 0, W*0.24, W*0.125, {align: 'center'}); c.restore(); }, {feature: 'driveTypeLabel', px: 256});
    tag.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI/2).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI/2));   /* ось наклейки — вдоль z, середина дуги — к +x */
    tag.position.set(0, 0, (z0 + z1)/2); car.add(tag);
    /* шток с внутренними магнитами: в торце резьба M4 глубиной 8 мм */
    sh.add(feat(C.mesh(key + 'shaft' + X + '-' + Y, () => C.lathe([[0, z1 + 0.15], [0.44, z1 + 0.15], [0.44, z0 - 0.15], [0.40, z0 - 0.15], [0.40, Y], [0.165, Y], [0.165, Y - 0.8], [0, Y - 0.8]], 32, [0, 0, 0], 'z'), steel), 'driveShaft', {standard: 'Ø8 h8, M4'}));
    return {group: g, carriage: car, shaft: sh, zBack: zB, zEnd, tipZ: Y, threadDepth: 0.8, travel: X,
      dims: {source: 'Ferrovac, чертёж MD40HT Rev D', part: 'MD40HT-0200-0030', flangeDiaMm: 69.5, flangeThkMm: 13, holes: '6 × Ø6,6 на Ø58,7', travelMm: X*10, retractedMm: Y*10, carriageMm: [23.7, 100], shaftDiaMm: 8, tipThread: 'M4 × 8', lengthBehindFlangeMm: -(zEnd - zB)*10}};
  }

  /* ---------- VAT 010, 01032-CE21: шиберный затвор Mini UHV DN 40 CF-F с пневмоприводом NC (габаритный чертёж 316619 rev A) ----------
     Местные оси: начало — на оси прохода посередине корпуса; ось прохода — z; привод — по +y. По чертежу: между плоскостями фланцев 35 мм,
     диск корпуса Ø76,5, торцы Ø71,8, проход Ø40,1, на каждом торце 6 × M6 глубиной 7 мм на Ø58,7 (одно отверстие — на оси привода),
     шейка 16 мм, фланец крышки 45 мм, от оси прохода до основания привода 81,3 мм, привод 70 × 70,2 мм, верх колпака — 265,5 мм от оси,
     сбоку разъём индикатора положения и порт воздуха G1/8″. Тарелка, серьга, шток, поршень и пружина — отдельные тела для анимации
     (plate, clevis, stem, piston, spring; исходные места — в userData.homeY / homeZ), ход 45 мм. Седло — на стенке +z. */
  function vat010(o){
    o = o || {}; const C = CS(), key = 'qx143-v010-', ph = o.phase === undefined ? Math.PI/6 : o.phase, BC = 2.935, STROKE = 4.5;
    const steel = o.body || std(0xb4bbc2, {roughness: 0.33}), al = o.act || std(0xc3c7cb, {roughness: 0.45, metalness: 0.6}), al2 = std(0xaeb4ba, {roughness: 0.48, metalness: 0.6}), dark = o.plate || std(0x333f4c, {roughness: 0.5, metalness: 0.6}),
      bolt = o.bolt || std(0x7d858d, {roughness: 0.4, metalness: 0.8}), fkm = new THREE.MeshStandardMaterial({color: 0x1b1d20, roughness: 0.85}), spr = o.spring || std(0xa3acb5, {roughness: 0.28, metalness: 0.92}), black = std(0x1d2126, {roughness: 0.6, metalness: 0.2});
    const g = new THREE.Group(), BS = [[2.9, 1.75], [-2.9, 1.75], [2.9, -1.75], [-2.9, -1.75]], TS = [[2.9, 2.9], [-2.9, 2.9], [2.9, -2.9], [-2.9, -2.9]], yA = 8.13, yCav0 = 9.0, yCav1 = 21.0;
    g.add(feat(C.mesh(key + 'body' + ph.toFixed(3), () => {
      let b = C.lathe([[2.005, -1.75], [3.59, -1.75], [3.825, -1.5], [3.825, 1.5], [3.59, 1.75], [2.005, 1.75]], 96, [0, 0, 0], 'z')          /* диск Ø76,5 × 35, торцы Ø71,8, проход Ø40,1 */
        .union(C.box([0, 4.4, 0], [6.0, 6.0, 1.6])).union(C.box([0, 7.73, 0], [7.0, 0.8, 4.5]))                                              /* шейка 60 × 16 мм и фланец крышки 70 × 45 × 8 мм (верх — 81,3 мм от оси) */
        .subtract(C.cylinder([0, 0, -0.5], [0, 0, 0.5], 2.45, 64)).subtract(C.box([0, 3.6, 0], [4.9, 7.2, 1.0]))                             /* полость тарелки и щель её хода */
        .subtract(C.cylinder([0, 7.19, 0], [0, yA + 0.01, 0], 0.10, 24)).subtract(C.cylinder([0, 7.93, 0], [0, 8.03, 0], 0.17, 24));         /* канал штока и канавка уплотнения */
      for(let i = 0; i < 6; i++){ const a = ph + i*Math.PI/3, x = BC*Math.cos(a), y = BC*Math.sin(a); b = b.subtract(C.cylinder([x, y, -1.76], [x, y, -1.05], 0.25, 16)).subtract(C.cylinder([x, y, 1.76], [x, y, 1.05], 0.25, 16)); }   /* M6 × 7 */
      for(const [x, z] of BS) b = b.subtract(C.cylinder([x, 7.32, z], [x, yA + 0.01, z], 0.275, 12));
      return b; }, steel), 'gateBody', {bore: 2.005, halfThickness: 1.75, holePhase: ph, standard: 'VAT 01032-CE21'}));
    { const r = feat(new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.045, 10, 32), fkm), 'gateStemORing'); r.rotation.x = Math.PI/2; r.position.y = 7.98; g.add(r); }
    /* тарелка с кольцом FKM, серьга, шток, поршень, пружина */
    const pg = new THREE.CylinderGeometry(2.25, 2.25, 0.18, 64); pg.rotateX(Math.PI/2);
    const plateM = feat(new THREE.Mesh(pg, dark), 'gatePlate'); plateM.position.set(0, 0, 0.395); g.add(plateM);
    { const sg = feat(new THREE.Mesh(new THREE.TorusGeometry(2.125, 0.03, 8, 96), fkm), 'gateSealFKM'); sg.position.z = 0.073; plateM.add(sg); }     /* вулканизированное кольцо FKM: выступает над тарелкой на 0,13 мм */
    const clevisM = feat(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.425), steel), 'gateClevis'); clevisM.position.set(0, 2.35, 0.0925); g.add(clevisM);
    const yP = yCav0 + 0.30, stemLen = (yP - 0.127) - 2.6;     /* шток — от серьги до нижнего торца поршня */
    const stemM = feat(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, stemLen, 16), steel), 'gateStem'); stemM.position.set(0, 2.6 + stemLen/2, 0); g.add(stemM);
    const pistonM=feat(new THREE.Mesh(new THREE.CylinderGeometry(2.726,2.726,.25,96),al2),'actuatorPiston');pistonM.position.set(0,yP,0);g.add(pistonM);
    const L = yCav1 - (yP + 0.145), pts = [], turns = 8; for(let i = 0; i <= turns*24; i++){ const a = i/24*Math.PI*2; pts.push(new THREE.Vector3(2.3*Math.cos(a), -(0.08 + (L - 0.16)*i/(turns*24)), 2.3*Math.sin(a))); }
    const springM = feat(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns*48, 0.08, 8, false), spr), 'gateActuatorSpring'); springM.position.set(0, yCav1 - 0.002, 0); springM.userData.restLen = L; g.add(springM);
    for(const m of [plateM, clevisM, stemM, pistonM]){ m.userData.homeY = m.position.y; m.userData.homeZ = m.position.z; m.userData.seatZ = m.position.z; }
    /* привод: основание с портом воздуха G1/8″, гильза-профиль 70 × 70, верхняя плита на четырёх винтах, колпак */
    g.add(feat(C.mesh(key + 'actBase', () => { let b = C.box([0, (yA + 0.002 + yCav0)/2, 0], [7.0, yCav0 - yA - 0.002, 7.02]).subtract(C.cylinder([0, yA, 0], [0, yCav0 + 0.01, 0], 0.10, 24))
        .subtract(C.cylinder([-3.51, 8.566, 0], [-2.6, 8.566, 0], 0.38, 20)).subtract(C.cylinder([-2.7, 8.566, 0], [-2.7, yCav0 + 0.01, 0], 0.15, 12));   /* порт не касается верхней грани основания (касание давало незамкнутые рёбра CSG) */
      for(const [x, z] of BS) b = b.subtract(C.cylinder([x, yA, z], [x, 8.76, z], 0.21, 12)); return b; }, al), 'gateActuatorBase', {airPort: 'G1/8″, 5–7 bar'}));
    g.add(feat(C.mesh(key + 'actCyl', () => { let b = roundBar(3.5, 0.4, yCav0 + 0.002, 21.2).subtract(C.cylinder([0, yCav0, 0], [0, 21.21, 0], 2.9, 72));
      for(const sx of [-1, 1]) b = b.subtract(C.box([sx*3.5, 15.1, 0], [0.16, 11.4, 0.5])); for(const sz of [-1, 1]) b = b.subtract(C.box([1.9, 15.1, sz*3.5], [0.5, 11.4, 0.16]));
      for(const [x, z] of TS) b = b.subtract(C.cylinder([x, 20.3, z], [x, 21.21, z], 0.21, 12)); return b; }, al), 'gateActuatorCylinder'));
    g.add(feat(C.mesh(key + 'actTop', () => { let b = roundBar(3.5, 0.4, 21.202, 22.2); for(const [x, z] of TS) b = b.subtract(C.cylinder([x, 21.19, z], [x, 22.21, z], 0.275, 12)); return b; }, al2), 'gateActuatorTopPlate'));
    for(const [x, z] of TS) capScrew(g, key, [x, 22.202, z], 0.425, 0.50, 0.40, 0.25, 1.80, bolt, 'gateActuatorTop');
    g.add(feat(C.mesh(key + 'cap', () => { let b = C.lathe([[0, 22.202], [3.0, 22.202], [3.0, 26.25], [2.7, 26.55], [0, 26.55]], 64, [0, 0, 0], 'y'); for(let i = 0; i < 3; i++){ const a = i*Math.PI*2/3 + 0.5; b = b.subtract(C.cylinder([1.2*Math.cos(a), 26.2, 1.2*Math.sin(a)], [1.2*Math.cos(a), 26.56, 1.2*Math.sin(a)], 0.13, 12)); } return b; }, al), 'gateActuatorCap'));
    /* винты крышки: головки под фланцем корпуса, резьба — в основании привода */
    for(const [x, z] of BS){ const hg = new THREE.CylinderGeometry(hexR(0.8), hexR(0.8), 0.35, 6), h = feat(new THREE.Mesh(hg, bolt), 'gateBonnetScrewHead', {standard: 'ISO4017-M5'}); h.position.set(x, 7.33 - 0.002 - 0.175, z); g.add(h);
      const sh = feat(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1.40, 16), bolt), 'gateBonnetScrewShank', {standard: 'ISO4017-M5'}); sh.position.set(x, 7.33 - 0.002 + 0.70, z); g.add(sh); }
    /* Индикатор на грани −x. Закрытый корпус с пазом под жгут и проходным разъёмом. */
    g.add(feat(C.mesh('qx146-v010-indicator',()=>C.box([-4.101,18.3,0],[1.198,2.2,3])
      .union(C.cylinder([-4.69,18.3,0],[-6.9,18.3,0],.75,32))
      .union(C.cylinder([-5.2,18.3,0],[-5.6,18.3,0],.9,32))
      .subtract(C.cylinder([-6.91,18.3,0],[-4.5,18.3,0],.6,32))
      .subtract(C.box([-4.098,18.3,.096],[.978,1.961,2.84]))
      .subtract(C.box([-3.54,17.724,0],[.256,.271,.481])),black),
      'gatePositionIndicator',{connector:'7 pin',clearanceMm:131.5,hollowBox:true}));
    QXConnections.gateIO(g,pistonM,o.part||'bGate');
    /* таблички */
    const tag = sticker(key + 'tag', 4.5, 2.25, (c, W, H) => { plate(c, W, H, '#eef0f1', '#30363c'); text(c, 'MINI UHV GATE VALVE', W/2, H*0.24, H*0.15, {align: 'center', bold: true}); text(c, '01032-CE21', W/2, H*0.50, H*0.20, {align: 'center', bold: true});
      text(c, 'DN 40 CF-F   N.C.   ≤ 250 °C', W/2, H*0.72, H*0.115, {align: 'center'}); text(c, 'AIR 5–7 bar   G 1/8″', W/2, H*0.90, H*0.115, {align: 'center'}); }, {feature: 'gateTypeLabel', px: 640});
    // От R4 до продольного паза свободно 47,5 мм. Оставляем по 1,25 мм.
    tag.position.set(-.725,14.6,3.505); g.add(tag);
    const seat = sticker(key + 'seat', 2.4, 0.9, (c, W, H) => { plate(c, W, H, '#b4bbc2'); c.fillStyle = '#15191d'; c.beginPath(); c.moveTo(W*0.08, H*0.2); c.lineTo(W*0.30, H*0.2); c.lineTo(W*0.19, H*0.82); c.closePath(); c.fill(); text(c, 'SEAT SIDE', W*0.66, H*0.64, H*0.36, {align: 'center', bold: true}); },
      {feature: 'gateSeatLabel', px: 320, metalness: 0.4, roughness: 0.45});
    seat.position.set(0, 5.6, 0.804); g.add(seat);
    return {group: g, plate: plateM, clevis: clevisM, stem: stemM, piston: pistonM, spring: springM, stroke: STROKE, half: 1.75, bottomY: -3.825, topY: 26.55,
      dims: {source: 'VAT, чертёж 316619 rev A (Mini UHV gate valve, 01032-CE21)', faceToFaceMm: 35, bodyDiaMm: 76.5, flangeFaceDiaMm: 71.8, boreMm: 40.1, threads: '6 × M6 × 7 на Ø58,7', neckMm: 16, bonnetMm: 45, axisToActuatorMm: 81.3, actuatorMm: [70, 70.2], axisToTopMm: 265.5, air: 'G1/8″, 5–7 bar', connector: '7 pin', massKg: 4.2}};
  }

  /* ---------- Spellman MPS5P10/24: модуль высокого напряжения 10 Вт (страница изделия spellmanhv.com/Products/MPS) ----------
     Габарит исполнения 1–10 кВ: 30 (высота) × 70 (ширина) × 130 (глубина) мм, масса 420 г. Местные оси: начало — центр основания; ширина по x,
     глубина по z, высота по y. Расположение разъёмов изготовитель на странице изделия не приводит: разъём управления и питания показан на торце −z,
     высоковольтный вывод — на торце +z (условно). */
  function mps(o){
    o = o || {}; const C = CS(), key = 'qx146-mps-';
    const caseM=o.body||std(0x8f969d,{roughness:.5,metalness:.7}),white=new THREE.MeshStandardMaterial({color:0xe8e6df,roughness:.5});
    const g = new THREE.Group();
    g.add(feat(C.mesh(key+'case',()=>{
      let b=C.box([0,1.5,0],[7,3,13])
        .subtract(C.box([0,1.85,0],[6.68,2.62,12.68]))
        .subtract(C.cylinder([0,1.5,6.25],[0,1.5,6.6],.158,28))
        .subtract(C.box([0,1.5,-6.4],[2.65,.88,.6]));
      for(const sx of [-1,1])for(const sz of [-1,1])
        b=b.subtract(C.cylinder([sx*3,-.01,sz*6],[sx*3,.5,sz*6],.125,16));
      return b;
    },caseM),'hvModuleCase',{standard:'Spellman MPS5P10/24',sizeMm:[70,30,130],hollowBox:true}));
    QXConnections.mps(g,caseM);
    g.add(feat(C.mesh(key + 'hvout', () => C.lathe([[0.15, 6.502], [0.55, 6.502], [0.55, 6.9], [0.40, 7.3], [0.15, 7.3]], 24, [0, 1.5, 0], 'z'), white), 'hvModuleOutputBushing', {bore: 0.15, hollowBox: true}));
    const tag = sticker(key + 'tag', 6.0, 8.0, (c, W, H) => { plate(c, W, H, '#eef0f1', '#30363c'); warnTriangle(c, W*0.5, H*0.17, W*0.34, 'volt'); text(c, 'MPS5P10/24', W/2, H*0.40, H*0.07, {align: 'center', bold: true});
      text(c, 'OUTPUT  +5 kV  2 mA  10 W', W/2, H*0.50, H*0.042, {align: 'center'}); text(c, 'INPUT  +24 V DC', W/2, H*0.57, H*0.042, {align: 'center'}); text(c, 'HIGH VOLTAGE', W/2, H*0.72, H*0.06, {align: 'center', bold: true, color: '#b3261e'});
      text(c, 'Разрядить перед обслуживанием', W/2, H*0.80, H*0.036, {align: 'center'}); text(c, 'S/N  000000', W/2, H*0.92, H*0.036, {align: 'center'}); }, {feature: 'hvModuleTypeLabel', px: 384});
    tag.rotation.x = -Math.PI/2; tag.position.set(0, 3.004, 0.8); g.add(tag);
    return {group: g, size: [7.0, 3.0, 13.0], outZ: 7.3, outY: 1.5,
      dims: {source: 'Spellman High Voltage, страница изделия MPS (исполнение 1–10 кВ)', part: 'MPS5P10/24', sizeMm: [70, 30, 130], massG: 420, output: '+5 кВ, 2 мА, 10 Вт', input: '+24 В'}};
  }

  return {hexPts, hexR, printed, printing, faceGeometry, sticker, wrap, labelMaterial, plate, arrow, text, warnTriangle, prohibit, tubeNut, roundBar, capScrew, bm, dh, hvcr, vat264, md40ht, vat010, mps};
})();
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/purchased.js");
