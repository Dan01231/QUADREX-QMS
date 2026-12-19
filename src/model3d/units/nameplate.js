/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «nameplate» — заводская табличка на корпусе фильтра ---- 1.39: код перенесён без изменений из
   функции addNameplate (create3DScene, src/model3d/assembly.js); вызов — QXUnits.run('nameplate', K) при
   cfg.visHousing. Первая строка функции берёт из общего набора K только нужные узлу имена. */
/* ---- заводская табличка на корпусе фильтра: обозначение и назначение прибора и предупреждающий знак,
   сгенерированные на canvas (не текстовый DOM-элемент) — часть геометрии 3D-сцены. Видимость привязана к
   переключателю «Корпус вакуумной камеры фильтра»: без корпуса табличке физически не на чем крепиться.
   1.39: вместе с функцией сюда перенесены её помощники fitFontSize и drawWarningTriangle (больше ими никто не
   пользуется); неиспользуемые серийный номер instrumentSerial и hashStr удалены — табличка их не печатала. ---- */
QXUnits.register('nameplate', function(K){
  const {assemblyGroup, cfg} = K;
  /* Логическая раскладка — 480×240 (ИСПРАВЛЕНО: в комментарии было «700×240»,
     что не совпадало с фактическими размерами и сбивало расчёт полей при правках);
     вся геометрия/шрифты считаются в этих координатах, а фактический холст
     рендерится с суперсэмплингом ×3.2 (≈1536×768 px) для чёткой текстуры без
     размытия при близком осмотре в 3D.
     Раскладка текста — по единой сетке с равными полями pad со всех сторон:
     заголовок и подзаголовок центрированы, паспортные данные — двумя колонками
     «параметр слева — значение справа», предупреждение — в нижней плашке.
     ИСПРАВЛЕНО: поле pad увеличено с 28 до 40, потому что по углам таблички теперь
     стоят НАСТОЯЩИЕ (объёмные) винты крепления; их проекция на текстуру — круг
     радиусом ~12 логических единиц с центром в 22 px от края, поэтому вся типографика
     уложена в прямоугольник 40…440 × 40…200 и головки винтов ничего не закрывают. */
  const w = 480, h = 240, pad = 40;
  // положение осей крепежа в координатах текстуры — по ним же строятся объёмные винты
  const boltInset = 22;
  const SS = 3.2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w*SS); canvas.height = Math.round(h*SS);
  const ctx = canvas.getContext("2d");
  ctx.scale(SS, SS);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  const maxW = w - pad*2;

  /* ---- полированная алюминиевая подложка: вертикальный градиент + шум "щётки" ---- */
  const bgGrad = ctx.createLinearGradient(0,0,0,h);
  bgGrad.addColorStop(0,"#e2e7ec"); bgGrad.addColorStop(0.12,"#cfd6dd");
  bgGrad.addColorStop(0.5,"#c3cad2"); bgGrad.addColorStop(0.88,"#ccd3da"); bgGrad.addColorStop(1,"#dde2e7");
  ctx.fillStyle = bgGrad; ctx.fillRect(0,0,w,h);
  ctx.save();
  ctx.globalAlpha = 0.35;
  for(let i=0;i<160;i++){
    const y = Math.random()*h;
    ctx.strokeStyle = Math.random()>0.5 ? "rgba(255,255,255,.5)" : "rgba(90,100,110,.35)";
    ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y+((Math.random()-0.5)*1.2)); ctx.stroke();
  }
  ctx.restore();

  /* ---- штампованная рамка: внешняя тёмная + внутренняя светлая (эффект гравировки) ---- */
  ctx.strokeStyle = "#8a94a0"; ctx.lineWidth = 1; ctx.strokeRect(6.5,6.5,w-13,h-13);
  ctx.strokeStyle = "#4b5560"; ctx.lineWidth = 3.5; ctx.strokeRect(5,5,w-10,h-10);
  ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1; ctx.strokeRect(8,8,w-16,h-16);

  /* ИСПРАВЛЕНО: по углам рисовались декоративные «заклёпки» (radial-gradient круги).
     Это была имитация крепежа прямо в текстуре — вместе с объёмными лапками получалось
     по две головки на каждый угол, причём нарисованные наползали на плашку
     предупреждения. Рисованный крепёж убран полностью: табличка держится настоящими
     объёмными винтами (см. ниже — головка + подкладка в каждом углу), а на текстуре
     остаётся только гравировка. */

  /* ---- текст с лёгким эффектом гравировки (светлый оффсет под тёмным основным слоем) ---- */
  function engravedText(text, x, y, font, color, align){
    ctx.font = font;
    ctx.textAlign = align || "left";
    ctx.fillStyle = "rgba(255,255,255,.65)";
    ctx.fillText(text, x+0.6, y+0.8);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  ctx.textBaseline = "alphabetic";

  const title = "QUADREX";
  engravedText(title,w/2,62,"700 36px Arial","#171d24","center");
  const subtitle = "Квадрупольный масс-спектрометр";
  const px = fitFontSize(ctx,subtitle,maxW,17,500,"Arial");
  engravedText(subtitle,w/2,92,`500 ${px}px Arial`,"#3a4048","center");
  engravedText("Электронная ионизация",w/2,132,"500 15px Arial","#3a4048","center");
  window.QXNameplateLayout={width:w,height:h,textRows:[{top:28,bottom:64},{top:74,bottom:96},{top:115,bottom:136}],warning:{top:168,bottom:226},text:[title,subtitle,"Электронная ионизация","Высокое напряжение","Не открывать под вакуумом"]};
  /* ---- предупреждающий блок: жёлтая подложка-плашка + векторный знак + текст ----
     Плашка прижата к нижней ленте (зазор 11px), НЕ пересекается со строками
     спецификации (последняя строка — y=188, плашка начинается на y=191). */
  const bandH = 58, bandY = 168, bandX = pad, bandW = w - pad*2;
  const bandGrad = ctx.createLinearGradient(0,bandY,0,bandY+bandH);
  bandGrad.addColorStop(0,"#fff3c4"); bandGrad.addColorStop(1,"#ffe08a");
  ctx.fillStyle = bandGrad;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(bandX, bandY, bandW, bandH, 5) : ctx.rect(bandX, bandY, bandW, bandH);
  ctx.fill();
  ctx.strokeStyle = "#c99a1f"; ctx.lineWidth = 1; ctx.stroke();

  /* знак выровнен по визуальному центру плашки, с отступом от её левого края */
  const triSize = 21;
  const triCx = bandX + 12 + triSize*0.98;
  drawWarningTriangle(ctx, triCx, bandY + bandH/2 + 3, triSize);

  /* текст предупреждения: вертикальное центрирование строк внутри плашки,
     зазор от знака и правого края — по 12 px */
  const textX = triCx + triSize*0.98 + 12;
  const warnMaxW = bandX + bandW - 12 - textX;
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  const warn1 = "Высокое напряжение";
  const wpx = fitFontSize(ctx, warn1, warnMaxW, 16, 700, "Arial");
  ctx.font = `700 ${wpx}px Arial`; ctx.fillStyle = "#7a1010";
  ctx.fillText(warn1, textX, bandY + bandH*0.34);
  const warn2 = "Не открывать под вакуумом";
  const wpx2 = fitFontSize(ctx, warn2, warnMaxW, 13, 500, "Arial");
  ctx.font = `500 ${wpx2}px Arial`; ctx.fillStyle = "#5c4106";
  ctx.fillText(warn2, textX, bandY + bandH*0.72);
  ctx.textBaseline = "alphabetic";

  /* ---- узкая диагональная чёрно-жёлтая лента понизу — как на реальных знаках опасности ---- */
  ctx.save();
  ctx.beginPath(); ctx.rect(0,h-9,w,9); ctx.clip();
  ctx.fillStyle = "#1a1a1a"; ctx.fillRect(0,h-9,w,9);
  ctx.fillStyle = "#ffc400";
  const stripe = 12;
  for(let x=-h; x<w+h; x+=stripe*2){
    ctx.beginPath();
    ctx.moveTo(x,h-9); ctx.lineTo(x+stripe,h-9); ctx.lineTo(x+stripe-9,h); ctx.lineTo(x-9,h);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  window.QXNameplateCanvas=canvas;
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  if(THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  // ИСПРАВЛЕНО: размер и посадка таблички считались от «сырого» cfg.housingRadius*MM,
  // тогда как сама обечайка строится по ЗАЖАТОМУ радиусу hR (он не может быть меньше
  // габарита стержней). При малом housingRadius табличка оказывалась внутри корпуса.
  // Здесь повторяется тот же зажим, а вынос доведён до 1.012·hR — центр таблички
  // (плоская пластина на круглой обечайке) больше не утопает в стенке.
  const nR0 = cfg.r0*MM, nRodR = cfg.rodRadius*MM;
  const plateHR = Math.max(cfg.housingRadius*MM, (nR0 + 2*nRodR)*1.28 + nRodR*0.4);
  const plateW = plateHR*1.05;
  /* ИСПРАВЛЕНО (у таблички были винты разной длины: верхние заметно длиннее нижних):
     табличка была смещена вверх по y на 0.15·plateHR. Плоская пластина на круглой
     обечайке прилегает симметрично только тогда, когда её центр лежит НА ОБРАЗУЮЩЕЙ, —
     при смещении верхние углы уходят от цилиндра на 0.081·plateHR, а нижние всего на
     0.014·plateHR, то есть подкладки различались почти в шесть раз. Теперь центр
     таблички лежит на горизонтальной оси корпуса (plateYc = 0): все четыре отверстия
     равноудалены от стенки, и крепёж — четыре ОДИНАКОВЫХ винта с подкладками одной
     длины (в реальной сборке на табличку идёт один типоразмер крепежа). */
  const plateYc = 0;
  const plateGeo = new THREE.PlaneGeometry(plateW, plateW*(h/w));
  const plateMat = new THREE.MeshStandardMaterial({map:tex, roughness:0.42, metalness:0.28});
  const plate = new THREE.Mesh(plateGeo, plateMat);
  plate.position.set(plateHR*1.012, plateYc, 0);
  plate.rotation.y = Math.PI/2;
  plate.castShadow = false; plate.receiveShadow = true;
  assemblyGroup.add(plate);
  /* Настоящий крепёж таблички: винт с шестигранной головкой в каждом углу + подкладка
     (стойка) от обечайки до тыльной стороны — табличка прилегает через подкладки, а не
     «парит» над цилиндром.
     ИСПРАВЛЕНО: раньше «лапки» стояли на радиусе 1.0·plateHR при табличке на 1.012, то
     есть их торцы выглядывали перед пластиной серыми пятаками в произвольных местах
     (в том числе прямо на плашке предупреждения), а по углам ещё и дублировались
     нарисованными заклёпками. Теперь позиции крепежа заданы через ту же сетку, что и
     текстура: центр головки — в boltInset (22 px) от края таблички, то есть внутри
     гравированной рамки и вне поля текста (pad = 40). */
  const padMat = new THREE.MeshStandardMaterial({color:0x8a94a0, metalness:0.65, roughness:0.5});
  // головки винтов строятся здесь локально: hexNut/boltMat объявлены внутри buildAssembly
  // и в этой функции не видны
  const screwMat = new THREE.MeshStandardMaterial({color:0x515c68, metalness:0.8, roughness:0.38});
  const plateFrontX = plateHR*1.012;                 // лицевая плоскость таблички
  const plateH = plateW*(h/w);
  const fz = 0.5 - boltInset/w, fy = 0.5 - boltInset/h;
  const headAF = plateW*0.042;                       // размер головки «под ключ»
  // одна длина подкладки на все четыре угла: точка выхода на обечайку считается по
  // |y| крепёжного отверстия, а он у симметричной таблички одинаков для всех углов
  const boltOffY = fy*plateH;
  const xSeat = Math.sqrt(Math.max(plateHR*plateHR - boltOffY*boltOffY, plateHR*plateHR*0.25));
  const spacerLen = Math.max(plateFrontX - xSeat, plateHR*0.008);
  [[-1,-1],[-1,1],[1,-1],[1,1]].forEach(([sy,sz])=>{
    const by = plateYc + sy*boltOffY;
    const bz = sz*fz*plateW;
    const spacer = new THREE.Mesh(
      new THREE.CylinderGeometry(plateW*0.02, plateW*0.02, spacerLen, 12), padMat);
    spacer.rotation.z = Math.PI/2;
    spacer.position.set(plateFrontX - spacerLen/2 - 0.003, by, bz);   // 1.32: торец подкладки за пластиной
    assemblyGroup.add(spacer);
    // головка винта: прижимает табличку снаружи, ось — по нормали пластины (+X)
    const headGeo = new THREE.CylinderGeometry(headAF/Math.sqrt(3), headAF/Math.sqrt(3),
      plateW*0.016, 6);
    headGeo.rotateY(Math.PI/6);
    const head = new THREE.Mesh(headGeo, screwMat);
    head.rotation.z = Math.PI/2;
    head.position.set(plateFrontX + plateW*0.008, by, bz);
    assemblyGroup.add(head);
  });

  function fitFontSize(ctx, text, maxWidth, startPx, weight, family){
    let px = startPx;
    ctx.font = `${weight} ${px}px '${family}'`;
    while(px>9 && ctx.measureText(text).width>maxWidth){
      px -= 1;
      ctx.font = `${weight} ${px}px '${family}'`;
    }
    return px;
  }
  /* Векторный треугольный знак "Внимание" — рисуется контурами, а не эмодзи-глифом ⚠,
     чтобы одинаково чётко выглядеть в любом браузере/ОС и при печати текстуры на высоком
     разрешении. Скруглённые углы + внутренняя обводка + мягкая тень имитируют штампованную
     эмалированную наклейку. */
  function drawWarningTriangle(ctx, cx, cy, size){
    const r = size*0.14; // радиус скругления вершин
    const h2 = size*0.93; // высота от центра до вершины
    const half = size*0.98;
    ctx.save();
    ctx.translate(cx, cy);

    function roundedTriPath(scale){
      const pts = [ [0,-h2*scale], [half*scale, h2*0.62*scale], [-half*scale, h2*0.62*scale] ];
      ctx.beginPath();
      for(let i=0;i<3;i++){
        const p0 = pts[i], p1 = pts[(i+1)%3], pPrev = pts[(i+2)%3];
        const v1x=p0[0]-pPrev[0], v1y=p0[1]-pPrev[1], len1=Math.hypot(v1x,v1y);
        const v2x=p1[0]-p0[0], v2y=p1[1]-p0[1], len2=Math.hypot(v2x,v2y);
        const rr = r*scale;
        const inX = p0[0]-v1x/len1*rr, inY = p0[1]-v1y/len1*rr;
        const outX = p0[0]+v2x/len2*rr, outY = p0[1]+v2y/len2*rr;
        if(i===0) ctx.moveTo(inX,inY); else ctx.lineTo(inX,inY);
        ctx.quadraticCurveTo(p0[0],p0[1], outX, outY);
      }
      ctx.closePath();
    }
    // мягкая тень под знаком
    ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = size*0.10; ctx.shadowOffsetY = size*0.035;
    roundedTriPath(1);
    ctx.fillStyle = "#1a1a1a"; ctx.fill();
    ctx.shadowColor = "transparent";
    // жёлтая заливка с лёгким градиентом (эффект выпуклой эмали)
    const grad = ctx.createLinearGradient(0,-h2,0,h2*0.62);
    grad.addColorStop(0, "#ffd84d"); grad.addColorStop(0.55, "#ffc400"); grad.addColorStop(1, "#e6a800");
    roundedTriPath(0.90);
    ctx.fillStyle = grad; ctx.fill();
    ctx.lineWidth = size*0.035; ctx.strokeStyle = "#1a1a1a"; ctx.stroke();
    // тонкий блик сверху для объёма
    ctx.save();
    roundedTriPath(0.90); ctx.clip();
    ctx.globalAlpha = 0.25;
    const gloss = ctx.createLinearGradient(0,-h2,0,0);
    gloss.addColorStop(0,"#ffffff"); gloss.addColorStop(1,"rgba(255,255,255,0)");
    ctx.fillStyle = gloss; ctx.fillRect(-half,-h2,half*2,h2*0.9);
    ctx.restore();
    // восклицательный знак — отрисован фигурами, не текстом
    ctx.fillStyle = "#1a1208";
    const exW = size*0.075, exX = -exW/2;
    ctx.beginPath();
    ctx.moveTo(exX, -h2*0.42); ctx.lineTo(-exW/2+exW, -h2*0.42);
    ctx.lineTo(exW*0.62, h2*0.14); ctx.lineTo(-exW*0.62, h2*0.14);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(0, h2*0.34, exW*0.62, 0, Math.PI*2); ctx.fill();
    ctx.restore();
  }
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/nameplate.js");
