/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
function __tr(s){ return (typeof window !== "undefined" && window.I18N) ? window.I18N.t(s) : s; }
/* ---- электроника КМС: шум ГРЧ, шум детектора, калибровка шкалы масс ---- */
// Оба ползунка энергии (сайдбар и вкладка «3D») задают НЕ электронвольты, а НОМЕР СТУПЕНИ
// логарифмической шкалы ION_ENERGY_LADDER: линейный ползунок не может пройти диапазон
// 1 эВ … 500 МэВ (девять порядков) с приемлемым шагом у нижнего края. Максимум выставляется
// здесь из самой шкалы, чтобы правка ION_ENERGY_LADDER в physics.js не требовала правки
// index.html (там записано статическое значение 133 — то же, что даёт шкала сейчас).
["ionEnergy","ion_energy"].forEach(id=>{
  const el = document.getElementById(id);
  if(el) el.max = String(ION_ENERGY_LADDER.length-1);
});
function readElectronicsFromUI(){
  return {
    rfNoisePct: +$("rfNoise").value,
    detNoisePct: +$("detNoise").value,
    calibOffset: +$("calibOffset").value,
    calibSlopePpm: +$("calibSlope").value,
    sourceModel: document.getElementById("sourceModel")?.value||"ei-molecular-demo",
    ionEnergyEV: ionEnergyAtIndex(+$("ionEnergy").value)
  };
}
// Электроника влияет только на то, как квадруполь "видит" уже готовое состояние реактора —
// пересчитывать всю кинетику (ODE) ради сдвига ползунка шума не нужно, перерисовываем только спектр.
/* ---- диаграмма устойчивости Матьё (первая зона) ----
   Границы зоны — классические разложения характеристических кривых уравнения Матьё
   (Dawson, "Quadrupole Mass Spectrometry", гл. 2): b₁(q) — граница x-устойчивости,
   −a₀(q) — граница y-устойчивости. Зона симметрична по a (смена знака a меняет
   местами оси x и y). Точность разложений в диапазоне q<0.95 лучше 0.5% — достаточно для графика. */
/* mathieuZoneBoundary(q) перенесена в src/core/engine.js: расчётное ядро не зависит от DOM и тестируется в Node. */
function drawStabilityDiagram(){
  const canvas = $("stabilityChart");
  if(!canvas) return;
  const su = setupCanvas(canvas);
  if(!su){ canvas._needsRedrawStab = true; return; }
  canvas._needsRedrawStab = false;
  const {ctx, w, h} = su;
  const cBorder = themeColor('--border'), cDim = themeColor('--text-dim');
  ctx.clearRect(0,0,w,h);
  const qAxisMax = 1.0, aMin = -0.28, aMax = 0.28;
  const aTicks = [];
  for(let i=0;i<=4;i++) aTicks.push((aMin + (aMax-aMin)*i/4).toFixed(2));
  const pad = chartPad(ctx, w, aTicks);
  const plotW = w-pad.l-pad.r, plotH = h-pad.t-pad.b;
  const X = q => pad.l + q/qAxisMax*plotW;
  const Y = a => pad.t + plotH - (a-aMin)/(aMax-aMin)*plotH;
  // сетка и подписи осей — в стилистике остальных графиков
  ctx.strokeStyle = cBorder; ctx.lineWidth = 1; ctx.font = "11px 'JetBrains Mono', monospace"; ctx.fillStyle = cDim;
  for(let i=0;i<=4;i++){
    const a = aMin + (aMax-aMin)*i/4, py = Y(a);
    ctx.beginPath(); ctx.moveTo(pad.l,py); ctx.lineTo(w-pad.r,py); ctx.stroke();
    ctx.textAlign="right"; ctx.textBaseline="middle"; ctx.fillText(a.toFixed(2), pad.l-pad.tick, py);
  }
  for(let i=0;i<=5;i++){
    const q = qAxisMax*i/5, px = X(q);
    ctx.textAlign="center"; ctx.textBaseline="top"; ctx.fillText(q.toFixed(1), px, h-pad.b+8);
  }
  ctx.strokeStyle = cDim; ctx.globalAlpha = 0.45;
  ctx.beginPath(); ctx.moveTo(pad.l, Y(0)); ctx.lineTo(w-pad.r, Y(0)); ctx.stroke();
  ctx.globalAlpha = 1;
  // зона устойчивости (верх + зеркальный низ)
  const zoneColor = displayColor("#5fd3dc");
  const NB = 160, qZoneMax = 0.908;
  ctx.beginPath();
  for(let i=0;i<=NB;i++){ const q=qZoneMax*i/NB; const p=[X(q),Y(mathieuZoneBoundary(q))]; if(i===0) ctx.moveTo(p[0],p[1]); else ctx.lineTo(p[0],p[1]); }
  for(let i=NB;i>=0;i--){ const q=qZoneMax*i/NB; ctx.lineTo(X(q), Y(-mathieuZoneBoundary(q))); }
  ctx.closePath();
  ctx.fillStyle = zoneColor+"1e"; ctx.fill();
  ctx.strokeStyle = zoneColor; ctx.lineWidth = 1.5; ctx.stroke();
  // вершина зоны
  ctx.fillStyle = zoneColor;
  ctx.beginPath(); ctx.arc(X(MATHIEU_APEX_Q), Y(MATHIEU_APEX_A), 3, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = cDim; ctx.textBaseline="bottom"; ctx.font="10px 'JetBrains Mono', monospace";
  const apexTxt = __tr(`вершина (q=${MATHIEU_APEX_Q.toFixed(3)}, a=${MATHIEU_APEX_A.toFixed(3)})`);
  ctx.fillText(apexTxt, labelSide(ctx, apexTxt, X(MATHIEU_APEX_Q), w, 7), Y(MATHIEU_APEX_A)-3);
  // линия сканирования a = ρ·q (та же ρ, что и в расчёте спектра)
  const scanFrac = (+$("scanFrac").value)/100;
  const rho = Math.min(scanFrac, 0.995)*RHO_APEX;
  const scanColor = accentColor();
  const qEnd = rho>1e-9 ? Math.min(qAxisMax, aMax/rho) : qAxisMax;
  ctx.strokeStyle = scanColor; ctx.lineWidth = 2; ctx.setLineDash([7,4]);
  ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(qEnd), Y(rho*qEnd)); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = scanColor; ctx.textBaseline="top";
  const scanTxt = __tr("линия сканирования U/V"), scanQ = Math.min(qEnd, 0.62);
  ctx.fillText(scanTxt, labelSide(ctx, scanTxt, X(scanQ), w, 6), Y(rho*scanQ)+6);
  // окно пропускания на линии сканирования
  const win = getScanWindow(rho);
  if(win){
    const winColor = displayColor("#ff6b6b");
    ctx.strokeStyle = winColor; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(X(win.qMin), Y(rho*win.qMin)); ctx.lineTo(X(win.qMax), Y(rho*win.qMax)); ctx.stroke();
    ctx.lineCap = "butt";
    const q0 = (win.qMin+win.qMax)/2;
    ctx.fillStyle = winColor;
    ctx.beginPath(); ctx.arc(X(q0), Y(rho*q0), 3.5, 0, Math.PI*2); ctx.fill();
  }
  // подписи осей
  ctx.fillStyle = cDim; ctx.font = "11px 'Space Grotesk', sans-serif";
  ctx.textAlign="center"; ctx.textBaseline="alphabetic";
  ctx.fillText("q = 4eV/(mω²r₀²)", pad.l+plotW/2, h-4);
  ctx.save(); ctx.translate(10, pad.t+plotH/2); ctx.rotate(-Math.PI/2);
  ctx.fillText("a = 8eU/(mω²r₀²)", 0, 0); ctx.restore();
  // текстовая сводка под графиком
  const hintEl = $("stabilityHint");
  if(hintEl){
    if(win){
      const q0 = (win.qMin+win.qMax)/2, dq = win.qMax-win.qMin;
      hintEl.innerHTML = `Линия сканирования a/q = ${rho.toFixed(4)} (${(scanFrac*100).toFixed(1)}% к вершине зоны). Окно пропускания: q ∈ [${win.qMin.toFixed(4)}; ${win.qMax.toFixed(4)}], Δq/q ≈ ${(dq/q0*100).toFixed(2)}%. Развёртка по массам двигает рабочую точку каждого иона вдоль линии: пик регистрируется, пока точка внутри красного окна. Чем ближе линия к вершине — тем уже окно и выше разрешение (ценой чувствительности).`;
    } else {
      hintEl.innerHTML = `Линия сканирования проходит выше вершины зоны устойчивости — окна пропускания нет, ионы не проходят фильтр.`;
    }
  }
  // масштаб для обратного пересчёта пикселей в (q, a) при наведении
  canvas._stabScale = {pad, plotW, plotH, qAxisMax, aMin, aMax};
  /* курсор-перекрестие с показаниями — в том же стиле, что на графиках кинетики и спектра */
  const hq = canvas._hoverQA;
  if(hq && hq.q>=0 && hq.q<=qAxisMax && hq.a>=aMin && hq.a<=aMax){
    const px = X(hq.q), py = Y(hq.a);
    ctx.strokeStyle = cDim; ctx.setLineDash([3,3]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px, pad.t); ctx.lineTo(px, pad.t+plotH); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(pad.l, py); ctx.lineTo(w-pad.r, py); ctx.stroke();
    ctx.setLineDash([]);
    const bx = 1 - hq.q - hq.q*hq.q/8 + Math.pow(hq.q,3)/64 - Math.pow(hq.q,4)/1536;
    const by = hq.q*hq.q/2 - 7*Math.pow(hq.q,4)/128 + 29*Math.pow(hq.q,6)/2304;
    const inside = hq.q>0 && hq.q<=0.908 && Math.abs(hq.a) <= mathieuZoneBoundary(hq.q);
    ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI*2);
    ctx.fillStyle = displayColor(inside ? "#6fdc8c" : "#ff6b6b"); ctx.fill();
    ctx.strokeStyle = themeColor('--bg-deep'); ctx.lineWidth = 1.5; ctx.stroke();
    const rows = [
      {c:themeColor('--text-primary'), t:`q = ${hq.q.toFixed(4)}`},
      {c:themeColor('--text-primary'), t:`a = ${hq.a.toFixed(4)}`},
      {c:cDim, t:`U/V = a/2q = ${hq.q>1e-6 ? (hq.a/(2*hq.q)).toFixed(4) : "—"}`},
      {c:cDim, t:__tr(`граница x (b₁): a = ${bx.toFixed(4)}`)},
      {c:cDim, t:__tr(`граница y (−a₀): a = ${by.toFixed(4)}`)},
      {c:displayColor(inside ? "#6fdc8c" : "#ff6b6b"), t: __tr(inside ? "внутри зоны I — ион устойчив" : "вне зоны I — ион теряется")}
    ];
    /* Плашка показаний: ширина не больше поля графика, положение зажато внутрь холста.
       На телефоне (холст ~300px) прежние постоянные 226px при курсоре у правого края
       уезжали за левый: перенос «влево от курсора» давал отрицательный boxX. */
    const lineH = 16, boxH = 14+rows.length*lineH;
    const boxW = Math.min(226, Math.max(150, w-pad.l-pad.r-8));
    let boxX = px+12, boxY = py-boxH-10;
    if(boxX+boxW > w-pad.r) boxX = px-12-boxW;
    boxX = Math.max(4, Math.min(boxX, w-boxW-4));
    if(boxY < pad.t) boxY = py+12;
    if(boxY+boxH > pad.t+plotH) boxY = pad.t+plotH-boxH-4;
    boxY = Math.max(4, Math.min(boxY, h-boxH-4));
    ctx.fillStyle = themeColor('--overlay-bg'); ctx.strokeStyle = cBorder; ctx.lineWidth = 1;
    ctx.beginPath();
    if(ctx.roundRect) ctx.roundRect(boxX, boxY, boxW, boxH, 6); else ctx.rect(boxX, boxY, boxW, boxH);
    ctx.fill(); ctx.stroke();
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.font = "10.5px 'JetBrains Mono', monospace";
    rows.forEach((r,i)=>{ ctx.fillStyle = r.c; ctx.fillText(r.t, boxX+9, boxY+8+i*lineH); });
  }
  if(!canvas._hoverAttached){
    canvas._hoverAttached = true;
    const setQA = (cx, cy)=>{
      const sc = canvas._stabScale; if(!sc || sc.plotW<2 || sc.plotH<2) return false;
      const rect = canvas.getBoundingClientRect();
      canvas._hoverQA = {
        q: (cx-rect.left-sc.pad.l)/sc.plotW*sc.qAxisMax,
        a: sc.aMin + (1-(cy-rect.top-sc.pad.t)/sc.plotH)*(sc.aMax-sc.aMin)
      };
      return true;
    };
    canvas.addEventListener("mousemove", e=>{
      if(setQA(e.clientX, e.clientY)) drawStabilityDiagram();
    });
    canvas.addEventListener("mouseleave", ()=>{ canvas._hoverQA = undefined; drawStabilityDiagram(); });
    /* Касание ведёт перекрестие так же, как курсор: на телефоне это единственный способ
       прочитать (q, a) и границы зоны в точке. preventDefault не нужен и вреден —
       touch-action:pan-y (см. .chart-wrap canvas в styles.css) уже отдал браузеру
       вертикальный свайп на прокрутку страницы, а горизонтальный оставил графику.
       Показания после отрыва пальца НЕ гасятся (в отличие от mouseleave): палец закрывает
       собой то самое место, которое нужно прочитать. Снимает их двойное касание —
       см. обработчик dblclick на линейных графиках, здесь же достаточно уйти со вкладки. */
    const onTouch = e=>{
      const t = e.touches[0];
      if(t && setQA(t.clientX, t.clientY)) drawStabilityDiagram();
    };
    canvas.addEventListener("touchstart", onTouch, {passive:true});
    canvas.addEventListener("touchmove", onTouch, {passive:true});
  }
}

/* Подпись под ползунком линии сканирования. Причин «разрешение не определено» две, а текст
   раньше был один — про широкую линию сканирования. При высокой осевой энергии виновата не
   линия, а энергия: ион проходит фильтр меньше чем за N_FILTER_MIN периодов ВЧ, секулярное
   колебание не успевает развиться, и масс-фильтра как такового нет (режим ионопровода).
   Поэтому причина выбирается по факту, а не подставляется одна на все случаи. */
function resolutionHintText(res){
  if(res.resolution!==null) return `Измеренное разрешение (M = m/Δm), усреднено по пикам: ≈${Math.round(res.resolution)}`;
  if(res.ions && res.ions.length && res.ions.every(io=>io.guideMode))
    return `Измеренное разрешение (M = m/Δm): не определено — при этой осевой энергии ион проходит фильтр меньше чем за ${N_FILTER_MIN} периода ВЧ, прибор работает ионопроводом и массы не разделяет`;
  return `Измеренное разрешение (M = m/Δm): не определено — при такой линии сканирования прибор работает в широкополосном (RF-only-подобном) режиме без выраженного максимума разрешения`;
}
/* Давление читается ЖИВЬЁМ, а не берётся из lastComputationResult: вакуум влияет только на
   пропускание и форму пиков, то есть ровно на то, что пересчитывает эта функция. До фазы 27
   ползунок давления менял лишь подсказку под собой, а спектр оставался от прежнего прогона —
   настройка выглядела неработающей, хотя расчёт её просто не переспрашивал. */
function currentVacuum(){
  const pressureTorr = Math.pow(10, +$("pressureExp").value);
  const pathLengthCm = (quadConfig ? quadConfig.rodLength : 140)/10;
  return computeVacuumEffects(pressureTorr, pathLengthCm);
}
/* Подпись значения у ползунка: у энергии ионов и давления это span, у всех остальных —
   числовое поле, подставленное вместо span.val при DOMContentLoaded (см. slider-bindings.js).
   Записывать textContent в input бессмысленно — браузер это молча игнорирует, и до фазы 27
   такие строки были мёртвыми. */
function setValLabel(id, text){
  const el = $(id);
  if(!el) return;
  if(el.tagName === "INPUT"){ if(document.activeElement !== el) el.value = text; }
  else el.textContent = text;
}
/* Единственная точка рисования масс-спектра (фаза 28). Раньше спектр рисовали в двух местах, и
   ветка «ионов нет» была только в одном из них: при живой правке настроек (шкала сканирования,
   шумы, калибровка) спектр без ионов оставлял на холсте ПРЕЖНИЕ линии — то есть картинку от
   другого состояния. Вторая беда была в перерисовке при показе вкладки: сообщение о пустом
   спектре рисовалось прямо по холсту, минуя _lastArgs, и на скрытой вкладке терялось совсем.
   Здесь пустой спектр — это честный вызов drawLineChart с пустым рядом: он и сообщение покажет,
   и запомнит аргументы для повторной отрисовки, и снимет чужое окно приближения. */
function paintSpectrumChart(mzAxis, spectrum, ions){
  const canvas = $("spectrumChart");
  if(!canvas) return;
  canvas._emptyText = ions.length>0 ? null : "Нет заряженных частиц в этом состоянии";
  drawLineChart(canvas,
    ions.length>0 ? [{data: mzAxis.map((mz,i)=>({x:mz,y:spectrum[i]})), color:"#5fd3dc"}] : [],
    "m/z", "интенсивность", null, true,
    /* Подписи ставим у тех ионов, которые ДОШЛИ до детектора: ion.registered объединяет
       два случая — обычный пик внутри зоны устойчивости и ион в режиме ионопровода
       (n < N_FILTER_MIN), который поле пропускает без разбора масс. Прежняя проверка
       !io.outOfRange подписывала бы и те ионы, у которых линия сканирования не пересекает
       зону устойчивости, то есть пик тождественно нулевой. */
    ions.filter(io=>io.registered).map(io=>({x:io.mzMeasured, label:io.label})));
}
// Спектр и журнал относятся к одному срезу. Состав и отбор берём из
// выполненного прогона, даже когда в форме уже набраны новые параметры реактора.
function recordScan(context, scan, vacuum, electronics, scanFrac){
  const c=lastComputationResult;
  c.vacuum=vacuum;
  c.result.lastSpectrum=scan;
  c.log={...context, scan, pressureTorr:vacuum.pressureTorr, electronics, scanFrac};
  renderScientificLog(c.log);
}
function redrawSpectrumOnlyUnchecked(){
  drawStabilityDiagram();
  if(!lastComputationResult || !lastComputationResult.snap) return;
  const { sys, snap, ionEff } = lastComputationResult;
  const vacuum = currentVacuum();
  const scanFrac = +$("scanFrac").value/100;
  const electronics = readElectronicsFromUI();
  const scan = scanSpectrumGeneric(sys, snap, scanFrac, ionEff, 600, vacuum, electronics);
  const {mzAxis, spectrum, ions} = scan;
  $("measuredResHint").textContent = resolutionHintText(scan);
  recordScan(lastComputationResult.log,scan,vacuum,electronics,scanFrac);
  paintSpectrumChart(mzAxis, spectrum, ions);
}
/* ИСПРАВЛЕНО: live-настройки (шумы, калибровка, шкала сканирования, энергия, давление)
   раньше звали redrawSpectrumOnly() на КАЖДОМ input — то есть на каждом пикселе движения
   ползунка. Перерисовка спектра + диаграммы устойчивости — это тяжёлая работа (scanSpectrumGeneric
   с 600 точек и роем ионов), и при быстром тащении ползунка кадр не успевал за пальцем:
   ползунок «залипал», отпустить и потом поставить нужное значение было проще, чем тащить.
   Теперь перерисовка троттлингуется по времени: минимум 120 мс между пересчётами, промежуточные
   input складываются и отрабатывают ОДИН раз после последнего. Ползунок идёт плавно, а спектр
   доезжает до финального значения сразу после паузы в движении. rAF не хватило: один пересчёт
   на кадр всё равно мог занимать >16 мс и ронял частоту ползунка. */
let _liveRedrawLast = 0;
let _liveRedrawTimer = null;
// Скачивание сразу после движения ползунка не должно застать прежний спектр.
function flushSpectrumRedraw(){
  if(_liveRedrawTimer===null)return;
  clearTimeout(_liveRedrawTimer);
  _liveRedrawTimer=null;
  _liveRedrawLast=Date.now();
  redrawSpectrumOnly();
}
function scheduleLiveRedraw(){
  if(_liveRedrawTimer) return;              // уже запланирован — не плодим
  const elapsed = Date.now() - _liveRedrawLast;
  const delay = elapsed < 120 ? (120 - elapsed) : 0;
  _liveRedrawTimer = setTimeout(flushSpectrumRedraw, delay);
}
["rfNoise","detNoise","calibOffset","calibSlope"].forEach(id=>{
  $(id).addEventListener("input", e=>{
    setValLabel("v_"+id, (+e.target.value).toFixed(id==="calibOffset"?2:(id==="calibSlope"?0:1)));
    scheduleLiveRedraw();
  });
});
$("scanFrac").addEventListener("input", e=>{
  setValLabel("v_scanFrac", (+e.target.value).toFixed(1));
  scheduleLiveRedraw();
});
$("ionEnergy").addEventListener("input", e=>{
  // Значение ползунка — номер ступени шкалы, поэтому в подпись идёт не оно, а сама энергия
  // с автоматической единицей (эВ / кэВ / МэВ): formatIonEnergy из physics.js.
  setValLabel("v_ionEnergy", formatIonEnergy(ionEnergyAtIndex(+e.target.value)));
  scheduleLiveRedraw();
});
/* Вакуум — такая же живая настройка: подсказку обновляет updateVacuumHint (slider-bindings.js),
   спектр — эта строка. Полный прогон реактора давление не затрагивает. */
$("pressureExp").addEventListener("input", scheduleLiveRedraw);
// Диаграмма устойчивости информативна и до первого прогона: она зависит только от линии сканирования
window.addEventListener("load", ()=>{ drawStabilityDiagram(); });
// redraw canvases on language switch so canvas labels are translated too
window.addEventListener("i18n:changed", ()=>{ try{ drawStabilityDiagram(); }catch(e){} try{ redrawSpectrumOnly(); }catch(e){} });

/* ---- canvas-плоттер ---- */
function setupCanvas(canvas){
  const dpr = canvas._exportDpr || window.devicePixelRatio || 1;
  const rect = canvas.parentElement.getBoundingClientRect();
  /* Если вкладка скрыта (display:none), размер равен нулю — не трогаем холст,
     иначе график будет безвозвратно стёрт (баг «пропадают графики при смене темы») */
  if(rect.width < 2 || rect.height < 2) return null;
  canvas.width = rect.width*dpr; canvas.height = rect.height*dpr;
  canvas.style.width = rect.width+"px"; canvas.style.height = rect.height+"px";
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr,0,0,dpr,0,0);
  return {ctx, w:rect.width, h:rect.height};
}

/* Поля холста (адаптив, фаза 21). Широкий холст сохраняет прежнюю раскладку 78/16/14/34 —
   она согласована с видом на мониторе и меняться не должна. Узкий (< 420px CSS-пикселей)
   считает левое поле по факту: полоса под вертикальную подпись оси (16px) + ФАКТИЧЕСКАЯ
   ширина самого длинного числа оси + зазор до оси 8px вместо 16px. Постоянные 78px на холсте
   320px — это 24% ширины под пустое место, а при значениях вида «1500.0» константы наоборот
   не хватает и число заезжает на подпись оси, поэтому ширина измеряется, а не угадывается.
   Верхний предел — 34% холста (109px при 320px): даже на аварийно длинных числах график не
   выродится в поля. tick — зазор от оси до числа, его использует и отрисовка (pad.l − pad.tick). */
function chartPad(ctx, w, tickLabels){
  if(w >= 420) return {l:78, r:16, t:14, b:34, tick:16};
  ctx.font = "11px 'JetBrains Mono', monospace";
  let m = 0;
  for(const s of tickLabels) m = Math.max(m, ctx.measureText(s).width);
  return {l: Math.min(Math.round(16+m+8), Math.round(w*0.34)), r:10, t:12, b:30, tick:8};
}

/* Подпись рядом с точкой: справа от неё, а если справа не влезает в холст — слева.
   На узком холсте подписи вершины зоны и линии сканирования уходили за правый край
   (26 знаков кеглем 10px — это 156px, а до края оставалось 84), и текст просто обрезался. */
function labelSide(ctx, txt, x, w, gap){
  if(x + gap + ctx.measureText(txt).width <= w-4){ ctx.textAlign = "left"; return x+gap; }
  ctx.textAlign = "right"; return x-gap;
}

function redrawLineChart(canvas){
  const a = canvas && canvas._lastArgs;
  if(a) drawLineChart(canvas, a.series, a.xLabel, a.yLabel, a.vLine, a.fillArea, a.markers);
}

/* ---- перерисовка по изменению размера (адаптив, фаза 21) ----
   Холст canvas не «резиновый»: setupCanvas() один раз переводит CSS-пиксели контейнера в
   пиксели растра, и после изменения ширины окна картинка осталась бы прежнего размера —
   растянутой средствами браузера, то есть мутной, а поля и подписи считались бы от старой
   ширины. ResizeObserver ловит все причины сразу: изменение окна, поворот телефона,
   переключение вкладок, раскрытие описания в сайдбаре, включение крупного шрифта.
   Наблюдение ведётся за КОНТЕЙНЕРОМ .chart-wrap, а не за холстом: у контейнера высота задана
   через clamp и от содержимого не зависит, поэтому перерисовка холста не может вызвать новое
   срабатывание наблюдателя (иначе получилась бы бесконечная петля).
   Склейка через requestAnimationFrame: при «резиновом» перетаскивании края окна наблюдатель
   срабатывает десятки раз в секунду, а полная перерисовка трёх графиков стоит дорого — на
   кадр выполняется ровно одна. Это и есть требуемая плавность при сжатии. */
function attachChartAutoResize(){
  const charts = [$("kineticsChart"), $("spectrumChart"), $("stabilityChart")].filter(Boolean);
  if(!charts.length) return;
  let pending = 0;
  const flush = ()=>{
    pending = 0;
    charts.forEach(cv=>{
      if(cv.id === "stabilityChart") drawStabilityDiagram();
      else redrawLineChart(cv);
    });
  };
  const schedule = ()=>{ if(!pending) pending = requestAnimationFrame(flush); };
  if(typeof ResizeObserver === "function"){
    const ro = new ResizeObserver(schedule);
    charts.forEach(cv=>{ if(cv.parentElement) ro.observe(cv.parentElement); });
  } else {
    window.addEventListener("resize", schedule);   // подстраховка для движков без наблюдателя
  }
}
window.addEventListener("load", attachChartAutoResize);

function themeColor(varName){
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
}

/* Акцент хрома интерфейса — прямо из CSS-переменной --amber: янтарь #ffb454 в тёмной теме,
   синий #0f62c8 в светлой. Через displayColor() его гонять НЕЛЬЗЯ: LIGHT_COLOR_MAP описывает
   категориальную палитру серий, где янтарный слот занят цветом вещества и обязан остаться
   отличимым от синей серии #1c5fb2. Служебная разметка графика (линия сканирования U/V) —
   это хром, а не данные, поэтому она берёт цвет из темы напрямую. */
function accentColor(){ return themeColor("--amber") || "#ffb454"; }

/* Палитра графиков подобрана под тёмную тему; на светлой те же логические цвета
   отображаются более тёмными эквивалентами, чтобы сохранить контраст (WCAG AA).
   Неизвестные светлые цвета затемняются по яркости автоматически. */
const LIGHT_COLOR_MAP = {
  "#5fa8ff":"#1c5fb2", "#ffb454":"#a35f00", "#b48cff":"#6d43c8", "#6fdc8c":"#1c7f4b",
  "#ff6b6b":"#c03530", "#5fd3dc":"#0a7a84", "#f2b8ff":"#a2409a", "#d9d15c":"#77700f",
  "#e7edf3":"#1b232e", "#7d8b99":"#57646f"
};
function displayColor(c){
  if(document.documentElement.getAttribute("data-theme")!=="light") return c;
  const key = (c||"").toLowerCase();
  if(LIGHT_COLOR_MAP[key]) return LIGHT_COLOR_MAP[key];
  if(!/^#[0-9a-f]{6}$/.test(key)) return c;
  let r=parseInt(key.slice(1,3),16), g=parseInt(key.slice(3,5),16), b=parseInt(key.slice(5,7),16);
  const lum = 0.2126*r + 0.7152*g + 0.0722*b;
  if(lum>140){ const k=130/lum; r=Math.round(r*k); g=Math.round(g*k); b=Math.round(b*k); }
  return "#"+[r,g,b].map(v=>v.toString(16).padStart(2,"0")).join("");
}

/* ---- окно приближения и сменившиеся под ним данные (фаза 28) ----
   Приближение (canvas._zoomX) живёт на самом холсте и обязано переживать перерисовку: каждое
   движение визира рисует график заново, и окно, сбрасываемое при отрисовке, сделало бы колесо
   и щипок бессмысленными. Но под окном меняются САМИ ДАННЫЕ — другое время реакции, другая
   система, другая шкала m/z. Окно, снятое с прежних данных, к новым может не относиться вовсе:
   приблизишь хвост длинной кинетики (0,270…0,452 с), поставишь систему с t_max = 0,03 с — и все
   кривые целиком остаются левее окна. Холст пуст, ошибки нет, ось честно показывает 0,270…0,452,
   а снаружи это ровно «графики исчезли». То же со спектром: приближение на линии Au⁺ (m/z 197)
   после смены системы на Fe оставляло пустое поле на 192…196.
   Правило: пока диапазон данных тот же — окно не трогаем (глубокое приближение колесом
   разрешено до 1e-6 по оси и должно жить); как только диапазон сменился — пересекаем окно с
   новым и сбрасываем в полный вид, если от окна ничего не осталось. */
function sameXRange(a, b){
  if(!a || !b) return false;
  const scale = Math.max(1e-12, Math.abs(a[0]), Math.abs(a[1]), Math.abs(b[0]), Math.abs(b[1]));
  return Math.abs(a[0]-b[0]) <= scale*1e-9 && Math.abs(a[1]-b[1]) <= scale*1e-9;
}
function clipZoomWindow(z, dMin, dMax){
  if(!z || !(dMax > dMin)) return null;
  const min = Math.max(z.min, dMin), max = Math.min(z.max, dMax);
  const kept = max - min;
  if(!(kept > 0)) return null;                    // окно целиком вне новых данных
  if(kept < (z.max - z.min)*0.5) return null;     // от окна остался край — честнее полный вид
  if(kept >= (dMax - dMin)*0.999) return null;    // окно накрыло всё — это и есть полный вид
  return {min, max};
}
/* Кратность приближения для плашки: 12,4 у неглубокого, 1200 у глубокого — дробная часть
   на больших кратностях не нужна, а на малых как раз и показывает, что окно сдвинуто. */
function zoomFactorLabel(dataSpan, viewSpan){
  const f = viewSpan > 0 ? dataSpan/viewSpan : 0;
  if(!isFinite(f) || f <= 0) return "1";
  return f >= 10 ? String(Math.round(f)) : trimNum(Math.round(f*10)/10);
}
/* Короткое сообщение вместо пустого холста. Без него набор без единой числовой точки давал
   NaN во всех координатах: ни линий, ни подписей, ни причины — тот же симптом «график исчез». */
function drawChartMessage(su, text){
  const {ctx, w, h} = su;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = themeColor("--text-dim") || "#7d8b99";
  ctx.font = "13px 'Space Grotesk', sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(__tr(text), w/2, h/2);
}

/* Подписи осей различают малые и большие значения вместо округления к нулю. */
function chartTickValue(value,span,digits){
  if(value===0)return '0';
  const a=Math.abs(value);if(a<1e-3||a>=1e6||span<1e-3||span>=1e6)return value.toExponential(2);
  return value.toFixed(digits);
}
function drawLineChart(canvas, series, xLabel, yLabel, vLine, fillArea, markers){
  series=Array.isArray(series)?series.filter(s=>s&&Array.isArray(s.data)).map(s=>Object.assign({},s,{data:s.data.map(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?p:{x:NaN,y:NaN})})):[];
  canvas._lastArgs = {series, xLabel, yLabel, vLine, fillArea, markers};
  const su = setupCanvas(canvas);
  if(!su){ canvas._needsRedraw = true; return; } // вкладка скрыта — перерисуем при показе
  canvas._needsRedraw = false;
  const {ctx, w, h} = su;
  const cBorder = themeColor('--border'), cDim = themeColor('--text-dim'),
        cDeep = themeColor('--bg-deep'), cOverlay = themeColor('--overlay-bg'),
        cPrimary = themeColor('--text-primary');
  ctx.clearRect(0,0,w,h);

  /* Домен по X собирается только из ЧИСЛОВЫХ точек: одна NaN-точка превращала Math.min в NaN,
     а с ним NaN становились xMin, xMax, все координаты и подписи — холст оставался чистым
     без единого объяснения, то есть «график исчез». Пустой набор теперь тоже говорит о себе. */
  const xs=[];
  series.forEach(s=> (s.data||[]).forEach(p=>{ if(isFinite(p.x) && isFinite(p.y)) xs.push(p.x); }));
  if(vLine && isFinite(vLine.x)) xs.push(vLine.x);
  if(!xs.length){
    /* Причину пустого холста задаёт вызывающая сторона через canvas._emptyText — свойство живёт
       на холсте, а не в аргументах, потому что перерисовка при показе вкладки и при смене темы
       восстанавливает аргументы из _lastArgs и восьмой параметр туда бы не доехал. */
    drawChartMessage(su, canvas._emptyText || "Нет данных для графика");
    canvas._scale = null; canvas._dataXRange = null; canvas._zoomX = null;
    return;
  }
  let dataXMin=Infinity,dataXMax=-Infinity;for(const x of xs){dataXMin=Math.min(dataXMin,x);dataXMax=Math.max(dataXMax,x);}
  /* Сверка окна приближения с новыми данными — до перезаписи _dataXRange, потому что сравнивать
     надо именно с диапазоном прошлой отрисовки (см. разбор над sameXRange). */
  const prevXRange = canvas._dataXRange;
  canvas._dataXRange = [dataXMin, dataXMax];
  if(canvas._zoomX && !sameXRange(prevXRange, canvas._dataXRange))
    canvas._zoomX = clipZoomWindow(canvas._zoomX, dataXMin, dataXMax);
  let xMin=dataXMin, xMax=dataXMax;
  if(canvas._zoomX){ xMin=canvas._zoomX.min; xMax=canvas._zoomX.max; }

  // ДИНАМИЧЕСКИЙ ПЕРЕСЧЕТ: Ищем максимум Y среди видимых и ближайших смежных точек
  let visibleYs = [];
  series.forEach(s => {
    let lastLeftY = null, firstRightY = null;
    (s.data||[]).forEach(p => {
      if(!(isFinite(p.x) && isFinite(p.y))) return;
      if (p.x >= xMin && p.x <= xMax) {
        visibleYs.push(p.y);
      } else if (p.x < xMin) {
        lastLeftY = p.y;
      } else if (p.x > xMax && firstRightY === null) {
        firstRightY = p.y;
      }
    });
    if (lastLeftY !== null) visibleYs.push(lastLeftY);
    if (firstRightY !== null) visibleYs.push(firstRightY);
  });

  let lo=0,hi=0;for(const y of visibleYs){lo=Math.min(lo,y);hi=Math.max(hi,y);}
  let yMin=lo<0?lo*1.12:0,yMax=hi>0?hi*1.12:0;
  if(!Number.isFinite(yMin)||!Number.isFinite(yMax)||yMax===yMin){yMin=0;yMax=1;}

  if(xMax===xMin){const width=Math.max(1,Math.abs(xMin)*.01);xMin-=width/2;xMax+=width/2;}

  /* Поля считаются здесь, а не в начале функции: левое поле зависит от того, насколько
     широки числа оси Y, а они известны только после пересчёта yMax под текущий зум.
     nY выше расчёта полей по той же причине — по нему строится список подписей. */
  const nY = 5;
  const yDigits = yMax<3 ? 3 : 1;
  const yTicks = [];
  for(let i=0;i<=nY;i++) yTicks.push(chartTickValue(yMin+(yMax-yMin)*i/nY,yMax-yMin,yDigits));
  const pad = chartPad(ctx, w, yTicks);
  const plotW = w-pad.l-pad.r, plotH = h-pad.t-pad.b;

  const X = x => pad.l + (x-xMin)/(xMax-xMin)*plotW;
  const Y = y => pad.t + plotH - (y-yMin)/(yMax-yMin)*plotH;

  ctx.strokeStyle = cBorder; ctx.lineWidth = 1; ctx.font = "11px 'JetBrains Mono', monospace";
  ctx.fillStyle = cDim;
  for(let i=0;i<=nY;i++){
    const py = Y(yMin + (yMax-yMin)*i/nY);
    ctx.beginPath(); ctx.moveTo(pad.l,py); ctx.lineTo(w-pad.r,py); ctx.stroke();
    ctx.textAlign="right"; ctx.textBaseline="middle";
    ctx.fillText(yTicks[i], pad.l-pad.tick, py);
  }
  /* Число подписей по X зависит от ширины: пять делений — это шесть чисел, а числа вида
     «137.938» занимают 46px каждое, то есть 276px на подписи. На поле графика шириной
     253px (холст 320px) они бы слились, поэтому на узком холсте делений три. */
  const nX = w<420 ? 3 : 5;
  for(let i=0;i<=nX;i++){
    const xx = xMin + (xMax-xMin)*i/nX;
    const px = X(xx);
    /* Последняя подпись прижимается правым краем к концу оси, а не центрируется по нему:
       «120.000» кеглем 11px моно — это 46px, половина 23px больше правого поля (16px на
       широком холсте, 10px на узком), и центрированная подпись срезалась бы краем холста. */
    ctx.textAlign = i===nX ? "right" : "center";
    ctx.textBaseline="top";
    ctx.fillText(chartTickValue(xx,xMax-xMin,3),px,h-pad.b+8);
  }

  if(vLine){
    ctx.strokeStyle = displayColor(vLine.color); ctx.setLineDash([6,4]); ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.moveTo(X(vLine.x), pad.t); ctx.lineTo(X(vLine.x), pad.t+plotH); ctx.stroke();
    ctx.setLineDash([]);
  }

  series.forEach(s=>{
    const runs=[];let run=[];for(const p of s.data){if(Number.isFinite(p.x)&&Number.isFinite(p.y)){run.push(p);}else if(run.length){runs.push(run);run=[];}}if(run.length)runs.push(run);
    for(const points of runs){
      if(fillArea){ctx.beginPath();points.forEach((p,i)=>{const px=X(p.x),py=Y(p.y);if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);});ctx.lineTo(X(points.at(-1).x),Y(yMin));ctx.lineTo(X(points[0].x),Y(yMin));ctx.closePath();ctx.fillStyle=displayColor(s.color)+'22';ctx.fill();}
      ctx.beginPath();points.forEach((p,i)=>{const px=X(p.x),py=Y(p.y);if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);});ctx.strokeStyle=displayColor(s.color);ctx.lineWidth=2;ctx.setLineDash(s.dash||[]);ctx.stroke();ctx.setLineDash([]);
    }
  });

  // маркеры пиков: пунктирная отбивка + подпись иона над его измеренной позицией m/z
  // (чередующаяся высота подписей, чтобы близкие пики не накладывались друг на друга)
  if(markers && markers.length){
    ctx.font = "10px 'JetBrains Mono', monospace";
    markers.forEach((mk,mi)=>{
      if(mk.x<xMin || mk.x>xMax) return;
      const px = X(mk.x), labelY = pad.t + (mi%2)*12;
      ctx.strokeStyle = displayColor(mk.color||"#7d8b99"); ctx.globalAlpha = 0.5; ctx.setLineDash([2,3]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px, labelY+12); ctx.lineTo(px, pad.t+plotH); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      ctx.fillStyle = themeColor('--text-primary'); ctx.textAlign="center"; ctx.textBaseline="top";
      ctx.fillText(mk.label, px, labelY);
    });
  }

  ctx.fillStyle = cDim; ctx.font = "11px 'Space Grotesk', sans-serif";
  ctx.textAlign="center"; ctx.textBaseline="alphabetic";
  ctx.fillText(__tr(xLabel), pad.l+plotW/2, h-4);
  ctx.save();
  ctx.translate(10, pad.t+plotH/2); ctx.rotate(-Math.PI/2);
  ctx.fillText(__tr(yLabel), 0, 0);
  ctx.restore();

  canvas._scale = {xMin, xMax, yMin, yMax, pad, plotW, plotH, X, Y};

  /* Плашка приближения (фаза 28). Приближённое состояние ничем не выдавало себя: график с
     окном 0,270…0,452 с выглядел как «другой» график, а не как приближённый участок этого же.
     Сама плашка рисуется в самом конце, поверх линий, но её место считается ЗДЕСЬ — чтобы
     плашка значений под визиром знала, куда не лезть. */
  let zoomBadge = null;
  if(canvas._zoomX){
    const l1 = `${__tr("приближено")} ×${zoomFactorLabel(dataXMax-dataXMin, xMax-xMin)}`;
    const l2 = __tr("сброс: двойной щелчок");
    ctx.font = "10.5px 'JetBrains Mono', monospace";
    const bw = Math.min(Math.max(plotW-8, 40),
                        Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width) + 18);
    zoomBadge = {x: w-pad.r-bw, y: pad.t+6, w: bw, h: 32, l1, l2};
  }

  const hoverX = canvas._hoverX;
  if(hoverX!==undefined && hoverX>=xMin && hoverX<=xMax){
    const px = X(hoverX);
    ctx.strokeStyle = cDim; ctx.setLineDash([3,3]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px, pad.t); ctx.lineTo(px, pad.t+plotH); ctx.stroke();
    ctx.setLineDash([]);

    const rows = [];
    series.forEach(s=>{
      if(!s.data || !s.data.length) return;
      let nearest = s.data[0], minDist = Infinity;
      for(const p of s.data){ if(!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;const dist = Math.abs(p.x-hoverX); if(dist<minDist){ minDist=dist; nearest=p; } }
      if(!Number.isFinite(minDist))return;
      const cx = X(nearest.x), cy = Y(nearest.y);
      ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 2*Math.PI);
      ctx.fillStyle = displayColor(s.color); ctx.fill();
      ctx.strokeStyle = cDeep; ctx.lineWidth = 1.5; ctx.stroke();
      rows.push({color:displayColor(s.color), label:s.label||yLabel, value:nearest.y, x:nearest.x});
    });

    if(rows.length>0){
      /* Плашка значений: узкий холст может быть уже прежних постоянных 168px, а перенос
         «влево от визира» у правого края давал отрицательный boxX — плашка уезжала за
         холст. Ширина ограничена полем графика, положение зажато внутрь холста. */
      const lineH = 16, boxH = 26+rows.length*lineH;
      const boxW = Math.min(168, Math.max(120, w-pad.l-pad.r-8));
      let boxX = px+12, boxY = pad.t+6;
      if(boxX+boxW > w-pad.r) boxX = px-12-boxW;
      boxX = Math.max(4, Math.min(boxX, w-boxW-4));
      if(boxY+boxH > h-pad.b) boxY = h-pad.b-boxH;
      boxY = Math.max(4, boxY);
      /* Плашка приближения стоит в правом верхнем углу поля — там же, где по умолчанию
         оказывается плашка значений. При наложении значения уходят под плашку, а если по
         высоте не влезают — влево от неё. */
      if(zoomBadge && boxX < zoomBadge.x+zoomBadge.w && boxX+boxW > zoomBadge.x
         && boxY < zoomBadge.y+zoomBadge.h && boxY+boxH > zoomBadge.y){
        const below = zoomBadge.y+zoomBadge.h+6;
        if(below+boxH <= h-pad.b) boxY = below;
        else boxX = Math.max(4, zoomBadge.x-6-boxW);
      }
      ctx.fillStyle = cOverlay; ctx.strokeStyle = cBorder; ctx.lineWidth = 1;
      ctx.beginPath();
      if(ctx.roundRect) ctx.roundRect(boxX, boxY, boxW, boxH, 6); else ctx.rect(boxX, boxY, boxW, boxH);
      ctx.fill(); ctx.stroke();
      ctx.textAlign = "left"; ctx.textBaseline = "top";
      ctx.fillStyle = cDim; ctx.font = "10.5px 'JetBrains Mono', monospace";
      /* Заголовок плашки — имя оси без единицы: «время, с» → «время». Через __tr, иначе в
         английском режиме подпись оси читалась «time», а плашка над ней — «время». */
      ctx.fillText(`${__tr(xLabel.split(",")[0].trim())}=${rows[0].x.toFixed(4)}`, boxX+9, boxY+8);
      rows.forEach((r,i)=>{
        const ry = boxY+26+i*lineH;
        ctx.fillStyle = r.color; ctx.fillRect(boxX+9, ry+2, 8, 8);
        ctx.fillStyle = cPrimary; ctx.font = "10.5px 'JetBrains Mono', monospace";
        ctx.fillText(`${r.label}: ${r.value.toFixed(4)}`, boxX+23, ry);
      });
    }
  }

  if(zoomBadge){
    ctx.fillStyle = cOverlay; ctx.strokeStyle = cBorder; ctx.lineWidth = 1;
    ctx.beginPath();
    if(ctx.roundRect) ctx.roundRect(zoomBadge.x, zoomBadge.y, zoomBadge.w, zoomBadge.h, 6);
    else ctx.rect(zoomBadge.x, zoomBadge.y, zoomBadge.w, zoomBadge.h);
    ctx.fill(); ctx.stroke();
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.font = "10.5px 'JetBrains Mono', monospace";
    ctx.fillStyle = accentColor();
    ctx.fillText(zoomBadge.l1, zoomBadge.x+9, zoomBadge.y+6);
    ctx.fillStyle = cDim;
    ctx.fillText(zoomBadge.l2, zoomBadge.x+9, zoomBadge.y+19);
  }

  if(!canvas._hoverAttached){
    canvas._hoverAttached = true;
    canvas.addEventListener("mousemove", e=>{
      const sc = canvas._scale; if(!sc) return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX-rect.left;
      if(canvas._isPanning){
        const dxPx = mx - canvas._panStartPx;
        const dataDx = -dxPx/sc.plotW*(canvas._panStartRange.max-canvas._panStartRange.min);
        const [dMin,dMax] = canvas._dataXRange;
        const span = canvas._panStartRange.max-canvas._panStartRange.min;
        let nMin = canvas._panStartRange.min+dataDx, nMax = canvas._panStartRange.max+dataDx;
        if(nMin<dMin){ nMin=dMin; nMax=dMin+span; }
        if(nMax>dMax){ nMax=dMax; nMin=dMax-span; }
        /* Та же оговорка, что у колеса: окно, растянутое протяжкой на весь диапазон, снимается.
           Иначе на полном виде висела бы плашка «приближено ×1». */
        canvas._zoomX = (nMin<=dMin && nMax>=dMax) ? null : {min:nMin, max:nMax};
        const a = canvas._lastArgs;
        drawLineChart(canvas, a.series, a.xLabel, a.yLabel, a.vLine, a.fillArea, a.markers);
        return;
      }
      canvas._hoverX = sc.xMin + (mx-sc.pad.l)/sc.plotW*(sc.xMax-sc.xMin);
      const a = canvas._lastArgs;
      drawLineChart(canvas, a.series, a.xLabel, a.yLabel, a.vLine, a.fillArea, a.markers);
    });
    canvas.addEventListener("mousedown", e=>{
      const sc = canvas._scale; if(!sc) return;
      /* Протяжка — только по приближённому графику, как и на тачскрине (фаза 21): на полном
         диапазоне тянуть некуда, а зажатая кнопка отбирала бы у мыши визир. */
      if(!canvas._zoomX) return;
      const rect = canvas.getBoundingClientRect();
      canvas._isPanning = true;
      canvas._panStartPx = e.clientX-rect.left;
      canvas._panStartRange = {min:sc.xMin, max:sc.xMax};
      canvas.style.cursor = "grabbing";
    });
    window.addEventListener("mouseup", ()=>{
      if(canvas._isPanning){ canvas._isPanning = false; canvas.style.cursor = "crosshair"; }
    });
   canvas.addEventListener("mouseleave", ()=>{
      canvas._hoverX = undefined;
      const a = canvas._lastArgs;
      if(a) drawLineChart(canvas, a.series, a.xLabel, a.yLabel, a.vLine, a.fillArea, a.markers);
    });
    canvas.addEventListener("wheel", e=>{
      /* Приближение — только с модификатором (фаза 28). Прежде колесо над графиком безусловно
         вызывало preventDefault и приближало: человек листал страницу, курсор проходил над
         холстом — и страница замирала, а график незаметно оказывался приближённым. Ctrl/⌘ —
         общепринятый модификатор масштаба, Shift оставлен для тачпадов, где Ctrl+колесо
         перехватывает сам браузер. Без модификатора событие не гасится и страница листается. */
      if(!(e.ctrlKey || e.metaKey || e.shiftKey)) return;
      e.preventDefault();
      const sc = canvas._scale; if(!sc) return;
      const rect = canvas.getBoundingClientRect();
      let mx = e.clientX - rect.left - sc.pad.l;
      mx = Math.max(0, Math.min(mx, sc.plotW)); // Защита: зумим только внутри осей
      const cx = sc.xMin + mx / sc.plotW * (sc.xMax - sc.xMin);
      const f = e.deltaY>0 ? 1.15 : 1/1.15;
      const [dMin,dMax] = canvas._dataXRange || [sc.xMin, sc.xMax];
      let nMin = Math.max(dMin, cx-(cx-sc.xMin)*f);
      let nMax = Math.min(dMax, cx+(sc.xMax-cx)*f);
      // Уменьшен лимит блокировки, чтобы позволить глубокое приближение
      if(nMax-nMin < 1e-6) return;
      /* Отдаление до полного диапазона снимает окно совсем, а не оставляет копию границ данных:
         иначе плашка «приближено ×1» висела бы на полном виде, а sameXRange продолжал бы
         сравнивать окно с данными при каждой смене системы. */
      if(nMin<=dMin && nMax>=dMax) canvas._zoomX = null;
      else canvas._zoomX = {min:nMin, max:nMax};
      const a = canvas._lastArgs;
      drawLineChart(canvas, a.series, a.xLabel, a.yLabel, a.vLine, a.fillArea, a.markers);
    }, {passive:false});
    /* ------------------------- ЖЕСТЫ (фаза 21) -------------------------
       На тачскрине нет ни колеса, ни кнопки мыши, поэтому те же три действия
       раздаются жестам: палец — визир, палец на приближённом графике —
       протяжка, два пальца — щипок вместо колеса.
       Почему протяжка включается только при _zoomX: на полном диапазоне
       тянуть некуда — сдвиг всё равно зажимается в _dataXRange и возвращает
       те же границы, палец «залипал» бы без результата. Пока не приближено,
       палец полезнее как визир.
       preventDefault() вызывается ТОЛЬКО для двух пальцев. Одним пальцем
       вертикальную прокрутку страницы отбирать нельзя: на узком экране
       график занимает почти всю ширину, и страница перестала бы скроллиться
       от пальца, попавшего на холст. Горизонтальные жесты нам и так отданы
       через touch-action:pan-y (styles.css), а для щипка отмена нужна —
       иначе браузер начнёт масштабировать саму страницу. */
    let pinchD = 0;
    const touchX = e =>{
      return e.touches[0].clientX - canvas.getBoundingClientRect().left;
    };
    const pinchOf = e =>{
      const rect = canvas.getBoundingClientRect();
      const x0 = e.touches[0].clientX, y0 = e.touches[0].clientY;
      const x1 = e.touches[1].clientX, y1 = e.touches[1].clientY;
      return {d: Math.hypot(x1-x0, y1-y0), mx: (x0+x1)/2 - rect.left};
    };
    canvas.addEventListener("touchstart", e=>{
      const sc = canvas._scale; if(!sc) return;
      if(e.touches.length >= 2){ pinchD = pinchOf(e).d; canvas._isPanning = false; return; }
      pinchD = 0;
      const mx = touchX(e);
      if(canvas._zoomX){
        canvas._isPanning = true;
        canvas._panStartPx = mx;
        canvas._panStartRange = {min:sc.xMin, max:sc.xMax};
      }
      canvas._hoverX = sc.xMin + (mx-sc.pad.l)/sc.plotW*(sc.xMax-sc.xMin);
      redrawLineChart(canvas);
    }, {passive:true});
    canvas.addEventListener("touchmove", e=>{
      const sc = canvas._scale; if(!sc) return;
      if(e.touches.length >= 2){
        e.preventDefault();
        const p = pinchOf(e);
        if(!pinchD || p.d < 1){ pinchD = p.d; return; }
        const f = pinchD/p.d;   // пальцы разводят → p.d > pinchD → f < 1 → окно сужается
        pinchD = p.d;
        const mx = Math.max(0, Math.min(p.mx - sc.pad.l, sc.plotW));
        const cx = sc.xMin + mx/sc.plotW*(sc.xMax-sc.xMin);
        const [dMin,dMax] = canvas._dataXRange || [sc.xMin, sc.xMax];
        const nMin = Math.max(dMin, cx-(cx-sc.xMin)*f);
        const nMax = Math.min(dMax, cx+(sc.xMax-cx)*f);
        if(nMax-nMin < 1e-6) return;
        canvas._zoomX = (nMin<=dMin && nMax>=dMax) ? null : {min:nMin, max:nMax};
        redrawLineChart(canvas);
        return;
      }
      const mx = touchX(e);
      if(canvas._isPanning){
        const dataDx = -(mx - canvas._panStartPx)/sc.plotW
                       *(canvas._panStartRange.max-canvas._panStartRange.min);
        const [dMin,dMax] = canvas._dataXRange || [sc.xMin, sc.xMax];
        const span = canvas._panStartRange.max-canvas._panStartRange.min;
        let nMin = canvas._panStartRange.min+dataDx, nMax = canvas._panStartRange.max+dataDx;
        if(nMin<dMin){ nMin=dMin; nMax=dMin+span; }
        if(nMax>dMax){ nMax=dMax; nMin=dMax-span; }
        canvas._zoomX = (nMin<=dMin && nMax>=dMax) ? null : {min:nMin, max:nMax};
      }else{
        canvas._hoverX = sc.xMin + (mx-sc.pad.l)/sc.plotW*(sc.xMax-sc.xMin);
      }
      redrawLineChart(canvas);
    }, {passive:false});
    /* Палец подняли — визир НЕ гасим (в отличие от mouseleave): на тачскрине снятие
       пальца это конец жеста, а не уход курсора, и последнее прочитанное значение
       должно остаться на экране. pinchD сбрасывается, чтобы щипок пересеялся
       заново, когда второй палец вернётся. */
    const touchEnd = ()=>{ pinchD = 0; canvas._isPanning = false; };
    canvas.addEventListener("touchend", touchEnd, {passive:true});
    canvas.addEventListener("touchcancel", touchEnd, {passive:true});
    canvas.addEventListener("dblclick", ()=>{
      // двойным щелчком (двойным касанием — тоже) сбрасывается и зум, и визир
      canvas._zoomX = null;
      canvas._hoverX = undefined;
      redrawLineChart(canvas);
    });
  }
}

function renderLegend(container, items){
  container.innerHTML = items.map(it=>`
    <div class="legend-item"><span class="legend-dot" data-c="${it.color}" style="background:${displayColor(it.color)}"></span>${flowEsc(it.label)}</div>
  `).join("");
}

function fmt(x){ return x.toFixed(4); }

let pendingComputation=0;
function run(){
  $("statusBox").classList.remove("done", "stale");
  $("statusBox").classList.add("running");
  $("statusText").textContent = "расчёт...";
  $("exportCsvBtn").style.display = "none";
  if($("exportKineticsPngBtn")) $("exportKineticsPngBtn").style.display = "none";
  if($("exportSpectrumPngBtn")) $("exportSpectrumPngBtn").style.display = "none";
  // Если быстро сменили несколько систем, интегрируем только последнюю.
  const id=++pendingComputation;
  requestAnimationFrame(()=>{
    if(id===pendingComputation)setTimeout(()=>{if(id===pendingComputation)doRunComputation();},260);
  });
}

/* ---- «параметры изменены»: показанное больше не отвечает настройкам ----
   Настройки делятся на две группы, и это не произвол: вакуум, шкала сканирования, шумы,
   калибровка и энергия ввода ионов влияют ТОЛЬКО на спектр, поэтому применяются мгновенно
   (redrawSpectrumOnly); всё реакторное — состав, концентрации, константы, температура, время,
   отбор — требует заново интегрировать систему, то есть нажатия «Запустить расчёт». Раньше эта
   разница ничем не показывалась: человек двигал время реакции, ничего не менялось, и настройка
   казалась неработающей. Теперь состояние в шапке прямо говорит, что расчёт устарел. */
const LIVE_CONTROLS = ["scanFrac","rfNoise","detNoise","calibOffset","calibSlope","ionEnergy","pressureExp","sourceModel"];
function isLiveControl(el){
  if(!el || !el.id) return false;
  const id = el.id.indexOf("v_") === 0 ? (el.dataset.slider || el.id.slice(2)) : el.id;
  return LIVE_CONTROLS.indexOf(id) >= 0;
}
function markStale(){
  if(window._sessionApplying) return;      // восстановление сеанса заканчивается своим прогоном
  if(!lastComputationResult) return;       // до первого расчёта устаревать нечему
  const box = $("statusBox");
  if(!box || box.classList.contains("running")) return;
  box.classList.remove("done");
  box.classList.add("stale");
  $("statusText").textContent = "параметры изменены";
}
(function bindStaleWatch(){
  const panel = document.querySelector(".sidebar");
  if(!panel) return;
  /* Слушаем на перехвате: часть событий рассылается программно без bubbles, а фаза перехвата
     идёт от корня к цели независимо от всплытия. */
  ["input","change"].forEach(ev=> panel.addEventListener(ev, e=>{
    if(!isLiveControl(e.target)) markStale();
  }, true));
})();

function doRunComputationUnchecked(){
  if(_liveRedrawTimer!==null){clearTimeout(_liveRedrawTimer);_liveRedrawTimer=null;}
  const sys = REACTION_DB[currentKey];
  const order = Object.keys(sys.species);
  const y0 = {};
  document.querySelectorAll(".init-slider").forEach(sl=> y0[sl.dataset.species] = +sl.value);

  const tmax = +$("tmax").value;
  const extractOn = $("extractOn").checked;
  const text_ = +$("text").value, species = $("species").value, fraction = +$("fraction").value;
  const scanFrac = +$("scanFrac").value/100;
  const temperature = +$("temperature").value;
  const continuous = $("extractContinuous").checked;
  const extractDuration = +$("extractDuration").value;
  /* Отбор выполняется, только если момент лежит СТРОГО внутри интервала расчёта — это то же
     условие, по которому решает ядро (runReactorGeneric в src/core/engine.js: extractTime>0 и
     extractTime<tMax, иначе интегрирование идёт без отбора и snapshot остаётся пустым).
     До фазы 27 журнал печатал «Извлечено квадруполем» по одному флажку и сам сочинял пару
     «до/после», хотя расчёт отбора не делал, а красная отметка стояла вне графика. Теперь
     признак один и тот же для расчёта, отметки, легенды и журнала. Пределы ползунков окно уже
     удерживают (syncExtractWindow), но проверка остаётся: значения приходят и из
     восстановленного сеанса, и из импортированного файла настроек. */
  const extractApplied = extractOn && text_ > 0 && text_ < tmax;
  /* Фактическая длительность непрерывного отбора — ровно та, что применит ядро. */
  const durApplied = continuous ? Math.max(1e-6, Math.min(extractDuration || 0.005, tmax - text_)) : 0;
  const pressureTorr = Math.pow(10, +$("pressureExp").value);
  const pathLengthCm = quadConfig.rodLength/10;
  const vacuum = computeVacuumEffects(pressureTorr, pathLengthCm);
  updateVacuumHint();

  // Схема перерисовывается статичной, затем один раз проходит подсветка по цепочке.
  // Анимация привязана к нажатию кнопки, а не к факту перерисовки узла.
  stopFlowDiagramSequence();
  $("flowDiagram").innerHTML = renderFlowDiagram(sys);
  runFlowDiagramSequence();

  const result = runReactorGeneric(sys, y0, tmax, extractApplied?text_:null, species, fraction, temperature, continuous, extractDuration);
  if(result.stiff){
    if(result.method === "rosenbrock"){
      showToast("Жёсткая система: включён неявный метод Розенброка (L-устойчивый РК2) — локальная ошибка и положительность контролируются адаптивным шагом", "info");
    } else {
      showToast("Обнаружена жёсткая система — шаг интегрирования адаптивно уменьшен (РК4), накопление ошибки ограничено", "error");
    }
  }
  if(extractOn && !extractApplied){
    showToast(`Извлечение не выполнено: момент извлечения ${trimNum(text_)} с должен быть внутри интервала 0 … ${trimNum(tmax)} с`, "error");
  }
 window.QXLastComputationError=null;
 lastComputationResult = { sys, result };
  $("exportCsvBtn").style.display = "inline-block";
  if($("exportKineticsPngBtn")) $("exportKineticsPngBtn").style.display = "inline-block";
  if($("exportSpectrumPngBtn")) $("exportSpectrumPngBtn").style.display = "inline-block";

  const DASH_PATTERNS = [[], [6,4], [2,3], [8,3,2,3], [1,3]];
  const kineticsSeries = order.map((name,i)=>({
    label: sys.species[name].display,
    data: result.t.map((tt,i)=>({x:tt, y:result.y[name][i]})),
    color: colorOf[name],
    dash: DASH_PATTERNS[i%DASH_PATTERNS.length]
  }));

  drawLineChart($("kineticsChart"), kineticsSeries, "время, с", "конц., моль/л",
    extractApplied ? {x:text_, color:"#ff6b6b"} : null, false);
  const legendItems = kineticsSeries.map(s=>({label:s.label, color:s.color}));
  if(extractApplied) legendItems.push({label:"момент извлечения", color:"#ff6b6b"});
  renderLegend($("kineticsLegend"), legendItems);

  const snap = result.snapshot || (()=>{const s={}; order.forEach(n=>s[n]=result.y[n][result.y[n].length-1]); return s;})();
  const ionEff = {};
  document.querySelectorAll(".ion-slider").forEach(sl=> ionEff[sl.dataset.species] = +sl.value);
  const electronics = readElectronicsFromUI();
  lastComputationResult.snap = snap;
  lastComputationResult.ionEff = ionEff;
  const scan = scanSpectrumGeneric(sys, snap, scanFrac, ionEff, 600, vacuum, electronics);
  const {mzAxis, spectrum, ions, resolution} = scan;
  $("measuredResHint").textContent = resolutionHintText(scan);
  if(vacuum.transmission < 0.2){
    showToast(`Плохой вакуум (${formatSci(pressureTorr)} Торр) — пропускание квадруполя всего ${(vacuum.transmission*100).toFixed(1)}%. Проверьте напускной клапан / насос.`, "error");
  }
  // Вне диапазона генератора считаются только те ионы, которым настройка вообще нужна:
  // в режиме ионопровода пик берётся полкой без рабочей точки, и предел ВЧ-генератора
  // такой ион не гасит (ion.registered в physics.js это учитывает).
  const ionsOutOfRange = ions.filter(io=>io.outOfRange && !io.guideMode);
  if(ionsOutOfRange.length){
    showToast(`Ионы ${ionsOutOfRange.map(io=>io.label).join(", ")} вне диапазона ВЧ-генератора (требуется > ${RF_V_MAX_0P} В) — их пики не зарегистрированы`, "error");
  }
  const guideIons = ions.filter(io=>io.guideMode);
  if(guideIons.length){
    // Требование к прибору диктует САМЫЙ БЫСТРЫЙ ион (у него меньше всех периодов ВЧ за пролёт,
    // значит наибольшие fReqHz и lReqMm): выполнив его, фильтр вернётся в строй для всех.
    const need = guideIons.reduce((a,b)=> a.fReqHz>=b.fReqHz ? a : b);
    const lReqStr = need.lReqMm>=1000 ? `${(need.lReqMm/1000).toFixed(1)} м` : `${need.lReqMm.toFixed(0)} мм`;
    const lbl = guideIons.slice(0,4).map(io=>io.label).join(", ") + (guideIons.length>4 ? ", …" : "");
    /* Порядок слов подобран под перевод: перечисление ионов уехало в конец, в скобки. Иначе
       фрагменту словаря пришлось бы начинаться с «: ионы » — всего 7 символов, и такой обрывок
       рано или поздно съел бы начало более длинной записи (см. правило сортировки SUBST). */
    showToast(`Режим ионопровода при E = ${formatIonEnergy(electronics.ionEnergyEV)}: ион проходит фильтр меньше чем за ${N_FILTER_MIN} периода ВЧ — массы не разделяются (затронуты ионы ${lbl}). Для фильтрации нужна частота ВЧ ≥ ${(need.fReqHz/1e6).toFixed(0)} МГц либо стержни ≥ ${lReqStr}`, "info");
  }
  paintSpectrumChart(mzAxis, spectrum, ions);
  drawStabilityDiagram();

  $("readouts").innerHTML = order.map(n=>{
    const sp = sys.species[n];
    const mzStr = sp.charge!==0 ? `m/z=${mzOf(sp).toFixed(2)}` : "нейтрален, см. ионизацию";
    return `<div class="readout">
      <div class="name">${flowEsc(sp.display)}</div>
      <div class="num" data-c="${colorOf[n]}" style="color:${displayColor(colorOf[n])}">${fmt(snap[n])}</div>
      <div class="mz">${mzStr}</div>
    </div>`;
  }).join("");

  let before=null,after=null;
  if(extractApplied){before=snap[species];if(continuous){const t2=Math.min(tmax,text_+durApplied);let idx=0,best=Infinity;result.t.forEach((tt,i)=>{if(Math.abs(tt-t2)<best){best=Math.abs(tt-t2);idx=i;}});after=result.y[species][idx];}else after=before*(1-fraction);}
  recordScan({sys,order,snap,temperature,result,extractApplied,extractOn,continuous,species,fraction,text_,tmax,durApplied,before,after},scan,vacuum,electronics,scanFrac);


  $("statusBox").classList.remove("running", "stale");
  $("statusBox").classList.add("done");
  $("statusText").textContent = "готово";
}

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */


if(document.getElementById("sourceModel"))document.getElementById("sourceModel").addEventListener("change",()=>{document.getElementById("rfNoise").dispatchEvent(new Event("input"));});

function computationFailed(e){
  lastComputationResult=null;
  document.getElementById('statusBox').classList.remove('running','done');
  document.getElementById('statusText').textContent='ошибка расчёта';
  window.QXLastScientificLog=null;
  window.QXLastComputationError={message:String(e.message),stack:e.stack||null};
  const tr=s=>window.I18N?I18N.t(s):s;
  const message=/бюджет|budget/i.test(e.message)?'Вычислительный бюджет исчерпан. Результат не опубликован.':/шаг|step/i.test(e.message)?'Требуемая точность недостижима при допустимом шаге. Результат не опубликован.':'Расчёт остановлен: недопустимые параметры или численное состояние. Результат не опубликован.';
  document.getElementById('log').textContent=tr(message);showToast(tr(message),'error');
  for(const id of ['exportCsvBtn','exportKineticsPngBtn','exportSpectrumPngBtn']){const e=document.getElementById(id);if(e)e.style.display='none';}
  for(const id of ['kineticsChart','spectrumChart']){const e=document.getElementById(id);if(e&&typeof e.getContext==='function'){e._emptyText=tr(message);drawLineChart(e,[],'','');}}

}
function doRunComputation(){try{doRunComputationUnchecked();}catch(e){computationFailed(e);}}
function updateInletEstimate(){
  const el=document.getElementById('inletEstimate');if(!el)return;
  const tr=ru=>window.I18N?window.I18N.t(ru):ru;
  el.replaceChildren();
  try{const f=document.getElementById('inletFlow').value,p=document.getElementById('inletPump').value;if(document.getElementById('inletApply3d').checked&&(!f.trim()||!p.trim()))throw new Error('empty');
    const options=window.QXNetworkSession?QXNetworkSession.options():{flowSccm:Number(f),pumpHeLs:Number(p)};
    const model=QXInletEvidence.build(options),steady=QXVacuumNetwork.steady(model.config),regime=QXVacuumNetwork.regime(model.config,steady.pressuresMbar),pressure=Math.max(...steady.pressuresMbar.slice(1))/1.333223684;
    const lang=window.I18N?.lang==='en'?'en-US':'ru-RU';const n=(v,d)=>v.toLocaleString(lang,{minimumFractionDigits:d,maximumFractionDigits:d});
    const r={withinScenarioTarget:pressure<=1e-5&&regime.every(x=>x.molecular)};
    const items=[['C линии, л/с',n(model.conductanceLineLs,4)],['Sэфф',n(model.effectivePumpLs,2)+' '+tr('л/с')],['Давление',pressure.toExponential(2)+' '+tr('Торр')],['Мин. Kn',n(Math.min(...regime.map(x=>x.knudsen)),2)]];
    items.forEach(([label,value])=>{const cell=document.createElement('div'),name=document.createElement('span'),val=document.createElement('strong');name.textContent=label==='Sэфф'?(window.I18N?.lang==='en'?'Seff':'Sэфф'):tr(label);val.textContent=value;cell.append(name,val);el.append(cell);});
    const status=document.createElement('p');status.className='inlet-estimate-status';status.textContent=tr(r.withinScenarioTarget?'Параметры соответствуют расчётным ограничениям':'Расчётные ограничения нарушены');status.dataset.warning=r.withinScenarioTarget?'false':'true';el.append(status);
  }catch(e){el.textContent=tr('Недопустимые параметры');}
}
['inletFlow','inletPump','inletTotalFlow','inletVolume','networkConductance','networkLineFactor','networkBackground'].forEach(id=>document.getElementById(id)?.addEventListener('input',updateInletEstimate));updateInletEstimate();

function redrawSpectrumOnly(){try{redrawSpectrumOnlyUnchecked();}catch(e){computationFailed(e);paintSpectrumChart([],[],[]);}}
window.__QX_DONE = (window.__QX_DONE || []).concat("src/viz/charts.js");
