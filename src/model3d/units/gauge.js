/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «gauge» — вакуумметр PKR 251 на корпусе фильтра и его кабель к блоку ---- 1.39: код перенесён без
   изменений из buildAssembly (src/model3d/assembly.js); вызов — QXUnits.run('gauge', K) при cfg.visHousing и
   cfg.visPeriph. Первая строка функции берёт из общего набора K только нужные узлу имена (размеры, материалы,
   генераторы деталей buildAssembly); auxEndX, auxLen, auxY, auxZ, bendRoute, panelFaceX — от предыдущих узлов. */
QXUnits.register('gauge', function(K){
  const {annulusPlate, assemblyGroup, auxEndX, auxLen, auxY, auxZ, bendRoute, boltMat, boltStack, flangeMat,
    gaugeBaseZ, gDir, holedPlate, hR, metalMat, nutMat, panelFaceX, pumpPortLen, pumpPortR} = K;
  /* ======= 1.36: ВАКУУММЕТР — Pfeiffer PKR 251 (Пирани + холодный катод), DN 40 CF-F (PT R26 002 —
     кандидат паспорта, 5·10⁻⁹…1000 мбар) =======
     До 1.36 здесь стояла стеклянная лампа Байарда–Альперта Ø7,7 мм на минифланце Ø13 мм — в пять раз
     меньше настоящей лампы и другого типа, чем в паспорте вакуумной системы (QXReferenceData:
     PKR 251). Теперь узел в каталожных размерах (мм): приварной патрубок 1,5″ (Ø38,1 × 1,65) с седловым
     резом по обечайке и швом, фланец DN 40 CF Ø69,85 × 12,7, медная прокладка Ø48,3/37,1, шесть
     болтов M6 на окружности Ø58,7 с шайбами и гайками, головка PKR 251: шейка измерительной камеры
     Ø40, корпус с магнитом Ø63,5, крышка электроники, разъём Hirschmann GO 6 и угловая розетка
     GO 6 WF, из которой кабель уходит вбок к разъёму «ВАКУУММЕТР» на тыле блока. Внутренние соединения
     головки и разъёма собраны в internals/gauge.js. Отверстие в обечайке — сверлёное (saddle), Ø35. */
  currentPart = "gauge";
  const gA = gDir.clone().normalize(), gU = new THREE.Vector3(0,0,1), gV = new THREE.Vector3().crossVectors(gA, gU).normalize();
  const gQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), gA);
  const gAt = s=> new THREE.Vector3(0, 0, gaugeBaseZ).addScaledVector(gA, s);
  /* 1.42: ПАТРУБОК НА 18 мм ДЛИННЕЕ (GL), КРЕПЁЖ ПЕРЕВЁРНУТ. Головки болтов M6 стояли со стороны головки PKR 251: её корпус
     Ø63,5 начинается через 5 мм за ними, а болту нужен ход 33 мм — вставить его было нельзя (монтажный аудит
     tools/qa/lib/mount.js). Теперь болты вставляются со стороны корпуса фильтра (до обечайки — 35 мм хода), гайки —
     в промежутке 8,7 мм между фланцем головки и её корпусом (рожковый ключ 10). Всё, что за патрубком, сдвинуто на GL
     вдоль оси головки: фланцы, прокладка, крепёж, головка, разъём, держатель и начало кабеля. Фланцы — со сквозными
     отверстиями Ø6,6 под болты (до 1.42 — сплошные кольца, болты шли сквозь металл). */
  const GL = 1.8;
  const gLathe = (pts, mat, seg)=>{ const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(v=> new THREE.Vector2(v[0], v[1])), seg || 64), mat); m.quaternion.copy(gQuat); m.position.copy(gAt(GL)); assemblyGroup.add(m); return m; };
  const gPlate = (ri, ro, thk, s0, mat, seg)=>{ const m = annulusPlate(ri, ro, thk, mat, seg || 64); m.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), gA); m.position.copy(gAt(s0 + GL)); assemblyGroup.add(m); return m; };
  /* крепёж M6: ось стека −gA (головка — на тыльной стороне фланца патрубка), угол раскладки — так, чтобы болты стояли,
     как в 1.41, на 30° + k·60° в осях фланца; отверстия фланцев берутся из тех же положений болтов */
  const gBoltAx = gA.clone().negate(), gBq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), gBoltAx);
  const gBu = new THREE.Vector3(1,0,0).applyQuaternion(gBq), gBv = new THREE.Vector3(0,0,1).applyQuaternion(gBq);
  const gPq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1), gA), gPx = new THREE.Vector3(1,0,0).applyQuaternion(gPq), gPy = new THREE.Vector3(0,1,0).applyQuaternion(gPq);
  const gDet = gBu.dot(gPx)*gBv.dot(gPy) - gBu.dot(gPy)*gBv.dot(gPx), gPhi = Math.atan2(gBu.dot(gPy), gBu.dot(gPx)), gBoltPh = gDet > 0 ? Math.PI/6 - gPhi : gPhi - Math.PI/6;
  const gHoles = rb=> [{x:0, y:0, r:rb}].concat(Array.from({length: 6}, (_, k)=>{ const a = gBoltPh + k*Math.PI/3, o = gBu.clone().multiplyScalar(2.935*Math.cos(a)).addScaledVector(gBv, 2.935*Math.sin(a)); return {x: o.dot(gPx), y: o.dot(gPy), r: 0.33}; }));
  const gHoledPlate = (rb, ro, thk, s0, mat)=>{ const m = holedPlate(ro, gHoles(rb), thk, mat, 64); m.quaternion.copy(gPq); m.position.copy(gAt(s0 + GL)); assemblyGroup.add(m); return m; };
  const gSteel = metalMat(0xaeb7c0, {roughness:0.32, metalness:0.85, side:THREE.DoubleSide});
  // приварной патрубок: нижняя кромка — по обечайке (наружная на R − 0,02, канал — ровно на R), верх в теле фланца
  const gNipRi = 1.74, gNipRo = 1.905, gNipTop = 5.95 + GL;
  { const P = (r, f, s)=> gAt(s).addScaledVector(gV, r*Math.cos(f)).addScaledVector(gU, r*Math.sin(f));
    const sB = (r, f, Rc)=> Math.sqrt(Math.max(Rc*Rc - Math.pow(r*Math.cos(f), 2), 0));
    const pos = [], N = 72, quad = (a, b, c, d)=>{ for(const q of [a, b, c, a, c, d]) pos.push(q.x, q.y, q.z); };   /* без toArray: стаб проверок его не знает */
    for(let i=0;i<N;i++){ const f0 = i/N*Math.PI*2, f1 = (i+1)/N*Math.PI*2;
      quad(P(gNipRo, f0, sB(gNipRo, f0, hR - 0.02)), P(gNipRo, f1, sB(gNipRo, f1, hR - 0.02)), P(gNipRo, f1, gNipTop), P(gNipRo, f0, gNipTop));
      quad(P(gNipRi, f1, sB(gNipRi, f1, hR)), P(gNipRi, f0, sB(gNipRi, f0, hR)), P(gNipRi, f0, gNipTop), P(gNipRi, f1, gNipTop));
      quad(P(gNipRo, f0, gNipTop), P(gNipRo, f1, gNipTop), P(gNipRi, f1, gNipTop), P(gNipRi, f0, gNipTop));
      quad(P(gNipRi, f0, sB(gNipRi, f0, hR)), P(gNipRi, f1, sB(gNipRi, f1, hR)), P(gNipRo, f1, sB(gNipRo, f1, hR - 0.02)), P(gNipRo, f0, sB(gNipRo, f0, hR - 0.02))); }
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ng.computeVertexNormals();
    const nip = new THREE.Mesh(ng, gSteel); nip.userData.feature = 'gaugePortNipple'; nip.userData.saddle = {R: hR, ri: gNipRi, ro: gNipRo, sTop: gNipTop}; assemblyGroup.add(nip);
    const bead = [], bR = 0.085; for(let i=0;i<64;i++){ const f = i/64*Math.PI*2, rb = gNipRo + bR*0.35; bead.push(P(rb, f, sB(rb, f, hR) + bR*0.55)); }
    const wb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bead, true), 160, bR, 8, true), metalMat(0x7d8896, {roughness:0.85, metalness:0.55}));
    wb.userData.feature = 'gaugePortWeld'; assemblyGroup.add(wb); }
  // фланец DN 40 CF на патрубке, медная прокладка, фланец головки (поворотный), сквозной крепёж M6
  gHoledPlate(1.90, 3.4925, 1.27, 5.13, flangeMat).userData.feature = 'gaugePortFlangeCF40';
  gPlate(1.855, 2.415, 0.075, 6.3925, new THREE.MeshStandardMaterial({color:0xb87333, metalness:0.9, roughness:0.32})).userData.feature = 'gaugeGasketCF40';
  gHoledPlate(1.80, 3.4925, 1.27, 6.46, flangeMat).userData.feature = 'gaugeFlangeCF40';
  assemblyGroup.add(boltStack(gAt(0), gBoltAx, 2.935, 6, {shaftR: 0.27, acrossFlats: 1.0, headThk: 0.40, nutThk: 0.50, washR: 0.55, washThk: 0.12,
    headSeat: -(5.13 + GL), nutSeat: -(7.73 + GL), phase: gBoltPh, boltMat: boltMat, nutMat: nutMat, washMat: metalMat(0x6b7683, {roughness:0.5})}));
  /* 1.43: ГОЛОВКА PKR 251 ПО ЧЕРТЕЖУ РУКОВОДСТВА BG 805 155 BE (с. 8, исполнение DN 40 CF-F): от плоскости фланца 24 мм до магнитного блока,
     магнитный блок Ø63,5 × 28 мм, блок электроники 55 мм (слегка конический), всего 107 мм; разъём Hirschmann GO 6 с розеткой — ещё 20 мм.
     До 1.43 головка была на 33 мм короче (корпус 37 мм и чёрная крышка 15 мм), без наклеек. На магнитном блоке — наклейки предупреждения о
     сильном магнитном поле (расстояние 10 см, запрет для людей с кардиостимулятором), на блоке электроники — обозначение прибора,
     на торце — табличка (Typ, No, F-No, V, W), подстроечные резисторы <HV> и <ATM>, зелёная лампа. Товарный знак изготовителя не воспроизводится. */
  /* размеры по руководству — от уплотняющей плоскости фланца датчика (s = 6,46): шейка 24, магнитный блок 28, блок электроники 55, всего 107 мм */
  const gFace = 6.46, gMag0 = gFace + 2.40, gMag1 = gMag0 + 2.80, gEnd = gFace + 10.70, P = window.QXPurchased;
  gLathe([[1.78, 7.70], [2.05, 7.70], [2.05, gMag0], [1.78, gMag0], [1.78, 7.70]], gSteel).userData.feature = 'gaugeHeadNeck';
  { const body = gLathe([[2.974, gMag0], [3.05, gMag0], [3.175, gMag0 + 0.12], [3.175, gMag1 - 0.12], [3.05, gMag1], [2.974, gMag1], [2.974, gMag0]], metalMat(0xc5ccd3, {roughness:0.36, metalness:0.7}), 96); body.userData.feature = 'gaugePKR251Body'; }
  gLathe([[2.9, gMag1 + 0.002], [3.19, gMag1 + 0.002], [3.19, gMag1 + 0.17], [2.9, gMag1 + 0.17], [2.9, gMag1 + 0.002]], metalMat(0x15181c, {roughness:0.8, metalness:0.05})).userData.feature = 'gaugeHousingSeam';
  const gEl0 = gMag1 + 0.172, gElR = s=> 3.175 - (3.175 - 2.88)*(s - gEl0)/(gEnd - 0.58 - gEl0);     /* образующая блока электроники */
  gLathe([[2.973, gEl0], [3.175, gEl0], [2.88, gEnd - 0.58], [2.80, gEnd - 0.23], [2.55, gEnd], [2.365,gEnd],[2.365,gEnd-.155],[2.43,gEnd-.155], [2.68,gEnd-.42], [2.973,gEl0]], new THREE.MeshStandardMaterial({color:0xd6d9dc, roughness:0.72, metalness:0.05}), 96).userData.feature = 'gaugeElectronicsCap';
  /* угол вокруг оси головки, при котором наклейка смотрит вверх (ось головки горизонтальна) */
  const gSpinUp = (()=>{ let best = 0, by = -2; for(let k=0;k<360;k++){ const a = k*Math.PI/180, y = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).applyQuaternion(gQuat).y; if(y > by){ by = y; best = a; } } return best; })();
  const gWrapAt = (m, s, spin)=>{ m.quaternion.copy(gQuat).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), spin)); m.position.copy(gAt(s + GL)); assemblyGroup.add(m); return m; };
  if(P){
    for(const side of [-1, 1]) gWrapAt(P.wrap('qx143-pkrWarn', 3.179, 1.15, 1.9, (c, W, H)=>{ P.plate(c, W, H, '#f1f2f3', '#3a4047'); P.warnTriangle(c, W*0.12, H*0.52, H*0.78, 'magnet');
        P.text(c, '10 cm', W*0.335, H*0.40, H*0.26, {align:'center', bold:true}); P.arrow(c, W*0.25, W*0.42, H*0.58, H*0.045, '#15191d'); P.arrow(c, W*0.42, W*0.25, H*0.58, H*0.045, '#15191d'); P.text(c, '4″', W*0.335, H*0.90, H*0.22, {align:'center'});
        c.fillStyle = '#15191d'; c.beginPath(); c.arc(W*0.535, H*0.24, H*0.09, 0, 2*Math.PI); c.fill(); c.fillRect(W*0.505, H*0.36, W*0.06, H*0.34); c.fillRect(W*0.508, H*0.68, W*0.022, H*0.24); c.fillRect(W*0.54, H*0.68, W*0.022, H*0.24);
        P.prohibit(c, W*0.70, H*0.52, H*0.80, 'pacemaker'); P.warnTriangle(c, W*0.90, H*0.52, H*0.78, 'magnet'); }, {feature:'gaugeMagnetWarningLabel', px:768}), gMag0 + 0.95, gSpinUp + side*1.25);
    /* 1.44: надпись вдоль оси блока электроники, как на приборе: слева — обозначение модели (вместо знака изготовителя),
       справа — три строки курсивом; наклейка 42 мм вдоль оси (до 1.44 — 34 мм, и строки обрезались краем: «mbination Gau…») */
    { const s0 = gEl0 + 0.25, s1 = gEl0 + 4.45;
      gWrapAt(P.wrap('qx144-pkrType', gElR(s0) + 0.005, s1 - s0, 1.9, (c, W, H)=>{ c.fillStyle = '#d6d9dc'; c.fillRect(0, 0, W, H); c.save(); c.translate(W/2, H/2); c.rotate(-Math.PI/2);
        const L = H*0.86, ink = '#20252b';
        P.text(c, 'PKR 251', 0, -W*0.20, W*0.15, {align:'center', bold:true, color:ink, maxW:L});
        P.text(c, 'Compact', 0, W*0.04, W*0.105, {align:'center', italic:true, color:ink, maxW:L}); P.text(c, 'Combination', 0, W*0.17, W*0.105, {align:'center', italic:true, color:ink, maxW:L});
        P.text(c, 'Gauge', 0, W*0.30, W*0.105, {align:'center', italic:true, color:ink, maxW:L}); c.restore(); },
        {feature:'gaugeTypeLabel', px:640, rTop: gElR(s1) + 0.005, roughness:0.72}), (s0 + s1)/2, gSpinUp + 1.25); }
    // Вид со стороны GO 6. Конфигурация для осмотра по BG 5155 BEN.
    // Шлицы открыты. Размещение деталей и световод реконструированы.
    const lampX=-1.702,lampY=.88;
    const ports=[{x:0,y:0,r:1.02},{x:lampX,y:lampY,r:.124}];
    for(const x of [-1.702,1.702])ports.push({x,y:0,r:.175});
    const face=(part,z,f)=>{
      part.quaternion.copy(gPq);part.position.copy(gAt(gEnd+GL+z));
      part.userData.feature=f;assemblyGroup.add(part);return part;
    };
    const matte=new THREE.MeshStandardMaterial({color:0x899298,metalness:.34,roughness:.51});
    face(holedPlate(2.364,ports,.122,matte,48),-.155,'gaugeCapInsert');
    face(annulusPlate(1.02,1.145,.039,matte,64),-.033,'gaugeGO6Shoulder');
    const mask=new THREE.Shape();
    mask.absarc(0,0,2.30,0,Math.PI*2,false);
    for(const {x,y,r} of ports){
      const cut=new THREE.Path();
      cut.absarc(x,y,r===1.02?1.17:r+.009,0,Math.PI*2,true);
      mask.holes.push(cut);
    }
    const material=P.labelMaterial('pkr251-plate',4.6,4.6,(c,W,H)=>{
      const ink='#161d24';
      c.fillStyle='#d7dde1';c.fillRect(0,0,W,H);
      const rule=(x,y,r,w)=>{
        c.beginPath();c.strokeStyle='#535c62';c.lineWidth=W*w;
        c.arc(W*(.5+x/4.6),H*(.5-y/4.6),W*r/4.6,0,Math.PI*2);c.stroke();
      };
      rule(0,0,2.234,.005);rule(lampX,lampY,.165,.006);
      P.text(c,'PKR 251',W*.5,H*.12,H*.058,{align:'center',bold:true,color:ink});
      P.text(c,'PT R26 002',W*.5,H*.173,H*.039,{align:'center',color:ink});
      for(const [x,label] of [[-1.702,'HV'],[1.702,'ATM']]){
        rule(x,0,.206,.007);
        P.text(c,label,W*(.5+x/4.6),H*.607,H*.044,{align:'center',bold:true,color:ink});
      }
      P.text(c,'15–30 V',W*.148,H*.67,H*.033,{align:'center',color:ink});
      P.text(c,'DC',W*.155,H*.713,H*.033,{align:'center',color:ink});
      P.text(c,'2 W',W*.852,H*.67,H*.039,{align:'center',bold:true,color:ink});
    },{px:768,roughness:.57,metalness:.18});
    const rear=face(new THREE.Mesh(P.faceGeometry(mask,4.6,4.6,.036,36),material),-.032,'gaugeRatingLabel');
    rear.userData.label=true;
  }
  // разъём GO 6 на торце блока электроники и угловая розетка GO 6 WF (ещё 20 мм по чертежу): кабель выходит вбок — вправо-вниз, к блоку
  const gC = new THREE.Vector3(gA.y, -gA.x, 0).normalize();            // ⊥ оси головки, к блоку
  QXConnections.gauge(assemblyGroup,gAt(GL),gQuat,{gMag0,gMag1,gEnd,holedPlate});
  const gSockC = gAt(gEnd + 1.205 + GL), gExit = gSockC.clone().addScaledVector(gC, 1.05 + 0.55);
  window.QXGaugeGeometry = {source: 'Pfeiffer Vacuum, BG 805 155 BE, с. 8', part: 'PT R26 002', flangeToMagnetMm: (gMag0 - gFace)*10, magnetUnitMm: [63.5, (gMag1 - gMag0)*10], lengthMm: (gEnd - gFace)*10, connectorMm: 20, massG: 950};
  /* 1.41: ДЕРЖАТЕЛЬ ВАКУУММЕТРА. Ось PKR 251 теперь горизонтальна (в плоскости осей насосов, y = 0), и головка массой
     около 0,8 кг — консоль 150 мм на патрубке Ø38,1. Её держит стойка: разъёмный хомут на корпусе Ø63,5 (между
     цветной полосой и фаской крышки, зазор 0,05 мм), стойка Ø12 мм строго под осью хомута и плита 30 × 30 мм на полу. */
  { const floorY = -(hR + pumpPortLen) - (pumpPortR*2.6)*1.15 - hR*0.30, sC = 10.6, cW = 0.9, cRi = 3.18, cRo = 3.48   /* 1.43: хомут — за наклейками магнитного блока */;
    const hMat = metalMat(0x66727f, {roughness:0.5}), hDark = metalMat(0x232a33, {roughness:0.65});
    const cl = gPlate(cRi, cRo, cW, sC, hMat, 64); cl.userData.feature = 'gaugeHolderClamp';
    const c = gAt(sC + GL + cW/2), top = c.y - cRo + 0.02, bot = floorY + 0.20;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, top - bot, 32), hMat); post.position.set(c.x, (top + bot)/2, c.z); post.userData.feature = 'gaugeHolderPost'; assemblyGroup.add(post);
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.20, 3.0), hDark); base.position.set(c.x, floorY + 0.10, c.z); base.userData.feature = 'gaugeHolderBase'; assemblyGroup.add(base); }
  // кабель к разъёму «ВАКУУММЕТР»: выход розетки вбок, провис под весом, последние 12 мм — по оси разъёма
  currentPart = "cable";
  const gCabR = 0.16;                      /* по сечению разъёма «ВАКУУММЕТР» блока (Ø3,1 мм у ствола) */
  const gStart = gSockC.clone().addScaledVector(gC, 1.05 + 0.20);
    const matingX=panelFaceX-.384;
    const gRun0=gStart.clone().addScaledVector(gC,1.6),gRun1=new THREE.Vector3(matingX-1.2,auxY,auxZ);
    const gPts=bendRoute([gStart,gRun0,gRun1,new THREE.Vector3(matingX,auxY,auxZ)],[.9,.9],gCabR*.6);
  // Провис только на пролёте. На вертикальном выходе из GO 6 все точки
  // имеют одинаковую X, поэтому положение обжимов не смещается под действием провиса.
  gPts.forEach(p=>{
    const t=(p.x-gRun0.x)/(gRun1.x-gRun0.x);
    if(t>0&&t<1)p.y-=1.2*Math.pow(Math.sin(Math.PI*t),2);
  });
  const gCableCurve = new THREE.CatmullRomCurve3(gPts, false, "catmullrom", 0.5);
    QXConnections.gaugeSignal(assemblyGroup,gCableCurve,gA);
  currentPart = "gauge";
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/gauge.js");
