/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ======================================================================
   ВАКУУМНАЯ СИСТЕМА КМС: давление в камере -> рассеяние ионов на остаточном газе
   ====================================================================== */
const P_REF_TORR = 1e-5; // номинальное рабочее давление квадруполя (паспортное значение)
const MEAN_FREE_PATH_CONST_CM_TORR = 5e-3; // λ[см]·P[Торр] ≈ 5·10⁻³ — стандартная инженерная оценка для воздуха/N2 при комнатной T

/* ---- слой физических единиц (СИ): связывает безразмерную модель Матье с реальными
   вольтами, мегагерцами и электронвольтами конкретного прибора (частота f и радиус поля r0 —
   с заводской таблички на 3D-модели, длина стержней L — из настроек геометрии вкладки «3D») ---- */
const ECHARGE = 1.602176634e-19;    // элементарный заряд, Кл (точное значение СИ-2019)
const AMU_KG  = 1.66053906892e-27;  // атомная единица массы, кг (CODATA 2022)
const RF_FREQ_HZ = 1.2e6;           // частота ВЧ-генератора прибора, Гц (см. заводскую табличку)
const RF_V_MAX_0P = 6000;           // предел ВЧ-амплитуды генератора (0-пик), В — типовой для КМФ
// Рабочая точка (a,q) -> реальные напряжения на стержнях:
//   q = 4·e·V / (m·ω²·r0²)  =>  V = q·m·ω²·r0²/(4e)   (ВЧ-амплитуда, 0-пик)
//   a = 8·e·U / (m·ω²·r0²)  =>  U = a·m·ω²·r0²/(8e)   (постоянная составляющая)
function quadOperatingPoint(mAmu, a, q, r0mm, fHz){
  const omega = 2*Math.PI*fHz, r0m = r0mm*1e-3, mkg = mAmu*AMU_KG;
  const k = mkg*omega*omega*r0m*r0m/ECHARGE;
  return {V: q*k/4, U: a*k/8};
}
/* ---- релятивистская кинематика осевого пролёта ---------------------------------------
   Диапазон энергий ввода расширен до 500 МэВ, и на этом краю классическая формула
   v = √(2E/m) уже неверна: у ¹²C⁺ при 500 МэВ она завышает скорость на 3,3 % (β = 0,2895
   против 0,2991), а сама скорость доходит до 0,29 c. Считаем через лоренц-фактор.
   Численно устойчивая форма: β = √(δ(δ+2))/(1+δ), где δ = γ−1 = T/(m·c²).
   Наивное β = √(1−1/γ²) при малых δ (10 эВ у золота -> δ ≈ 5·10⁻¹¹) теряет ~10 из 16
   значащих цифр на вычитании близких единиц, а форма через δ(δ+2) сохраняет полную точность
   double и совпадает с классическим √(2E/m) с относительной ошибкой ≈ 3δ/4 (то есть ≈ 4·10⁻¹¹
   при 10 эВ) — прежние результаты в области электронвольт воспроизводятся до последнего знака. */
const C_LIGHT = 299792458;        // скорость света в вакууме, м/с (точное значение СИ-2019)
const AMU_MEV = 931.49410372;     // энергетический эквивалент а.е.м., МэВ (CODATA 2022)
const ION_ENERGY_FLOOR_EV = 0.5;  // нижняя отсечка энергии: ниже ион считается неускоренным (защита от деления на нуль)
function ionGamma(mAmu, energyEV){
  return 1 + Math.max(ION_ENERGY_FLOOR_EV, energyEV)/(mAmu*AMU_MEV*1e6);
}
function ionBeta(mAmu, energyEV){
  const d = Math.max(ION_ENERGY_FLOOR_EV, energyEV)/(mAmu*AMU_MEV*1e6); // δ = γ − 1
  return Math.sqrt(d*(d+2))/(1+d);
}
function ionAxialSpeed(mAmu, energyEV){ return ionBeta(mAmu, energyEV)*C_LIGHT; }
// Число периодов ВЧ, которые ион массы m с осевой энергией E успевает провести в фильтре
// длины L: n = f·L/v<sub>z</sub>. Именно n ограничивает разрешение реального прибора.
function rfCyclesInFilter(mAmu, energyEV, rodLengthMm, fHz){
  return fHz*(rodLengthMm*1e-3)/ionAxialSpeed(mAmu, energyEV);
}
// Единый шаг интегрирования для спектра, одиночного иона и пучка.
// За полный ВЧ-период ξ увеличивается на π. Для коротких пролётов
// дополнительно ограничиваем шаг одной сороковой их длительности.
function ionFlightStep(xiMax){
  return Math.min(.04,Math.max(1e-6,xiMax/40));
}
// Классическая инженерная оценка предела разрешающей способности КМФ: M_max ≈ n²/12.25
function theoreticalResolutionLimit(nCycles){ return nCycles*nCycles/12.25; }
// Ниже этого числа периодов ВЧ квадруполь перестаёт быть ФИЛЬТРОМ и работает как ионопровод:
// n = 3,5 даёт M_max = 3,5²/12,25 = 1,00 ровно, то есть прибор уже не отличает массу m от 2m.
const N_FILTER_MIN = 3.5;
// Профиль пропускания в режиме ионопровода: полка по всей оси масс. Ион доходит до детектора при
// ЛЮБОЙ настройке прибора, поэтому окно ±maxFrac вокруг истинной массы нарисовало бы ложную линию
// там, где отбора по массе нет вообще. Верхняя граница 10⁹ заведомо выше любой оси m/z.
const GUIDE_MODE_PLATEAU = [{m:0, t:1}, {m:1e9, t:1}];

/* ---- лестница осевых энергий ввода ---------------------------------------------------
   Слайдеры энергии двигают ИНДЕКС ступени, а не электронвольты: диапазон 1 эВ … 500 МэВ —
   это 8,7 декады, линейный слайдер по эВ дал бы шаг в единицы МэВ и полностью уничтожил бы
   рабочую область прибора (единицы-десятки эВ), а слайдер по показателю степени давал бы
   «некруглые» значения вида 3,16 кэВ. Паспортная область 1…50 эВ идёт целой сеткой шагом 1 эВ
   (прежний диапазон прибора сохранён ступень в ступень), а выше 3 эВ относительный шаг шкалы
   нигде не превышает ×4/3 — значит, к любой энергии диапазона найдётся ступень, отличающаяся
   не более чем в √(4/3) = 1,155 раза (то есть на 16 %).
   Мантиссы целые, умножение идёт на целую степень десяти — иначе 1,2·100 в double дало бы
   120,00000000000001 и подпись, и ключ кэша пиков «поехали» бы. */
const ION_ENERGY_LADDER = (function(){
  const v = [];
  for(let e=1; e<=50; e++) v.push(e);                       // 1…50 эВ шагом 1 эВ — прежний паспортный диапазон
  for(const e of [60,70,80,90]) v.push(e);                  // 60…90 эВ
  const MANT = [10,12,15,20,25,30,40,50,60,70,80,90];
  for(let k=2; k<=7; k++){                                  // 100 эВ … 90 МэВ, по 12 ступеней на декаду
    const dec = Math.pow(10, k-1);
    for(const m of MANT) v.push(m*dec);
  }
  for(const m of [10,12,15,20,25,30,40,50]) v.push(m*1e7);  // 100…500 МэВ — целевой диапазон задачи
  return v;                                                 // 50 + 4 + 72 + 8 = 134 ступени
})();
const ION_ENERGY_DEFAULT_EV = 10;                                           // штатная энергия ввода прибора
const ION_ENERGY_DEFAULT_INDEX = ION_ENERGY_LADDER.indexOf(ION_ENERGY_DEFAULT_EV); // = 9
function ionEnergyAtIndex(i){
  const k = Math.round(+i||0);
  return ION_ENERGY_LADDER[Math.max(0, Math.min(ION_ENERGY_LADDER.length-1, k))];
}
// Обратное преобразование эВ -> индекс: ближайшая ступень по ЛОГАРИФМУ энергии. По разности
// в эВ «ближайшей» к 30 эВ оказалась бы та же ступень, что и к 30 МэВ, — сравнивать абсолютные
// отклонения на 8,7 декады нельзя. Нужно для восстановления сессий, сохранённых до фазы 23:
// каждое старое значение 1…50 эВ само является ступенью, поэтому перенос точный.
function ionEnergyIndex(energyEV){
  const e = Math.max(ION_ENERGY_LADDER[0], +energyEV || ION_ENERGY_DEFAULT_EV);
  let best = 0, bestD = Infinity;
  for(let i=0;i<ION_ENERGY_LADDER.length;i++){
    const d = Math.abs(Math.log(ION_ENERGY_LADDER[i]/e));
    if(d < bestD){ bestD = d; best = i; }
  }
  return best;
}
// Единица подписи выбирается по величине: разряд подписи всегда 3 значащие цифры или меньше.
function formatIonEnergy(energyEV){
  const e = +energyEV || 0;
  if(e >= 1e6) return `${+(e/1e6).toFixed(1)} МэВ`;
  if(e >= 1e3) return `${+(e/1e3).toFixed(1)} кэВ`;
  return `${+e.toFixed(1)} эВ`;
}
// Число периодов ВЧ за пролёт меняется на девять порядков вместе с энергией (тысячи у медленных
// ионов, тысячные доли у релятивистских), поэтому фиксированное число знаков после запятой не
// годится: 1520.4 — лишняя точность, 0.0 — потерянная величина. Одна функция на все три места
// вывода (журнал спектра, показания вкладки «3D», подсказки), чтобы формат не разъезжался.
function formatCycles(n){
  const x = +n || 0;
  if(x >= 100) return x.toFixed(0);
  if(x >= 1) return x.toFixed(1);
  return x.toPrecision(2);
}
function computeVacuumEffects(pressureTorr, pathLengthCm){
  const p = Math.max(pressureTorr, 1e-9);
  const lambdaCm = MEAN_FREE_PATH_CONST_CM_TORR / p;               // средняя длина свободного пробега
  const nColl = pathLengthCm / lambdaCm;                            // среднее число столкновений иона на длине пролёта
  const transmission = Math.exp(-nColl);                           // доля ионов, не потерянных на столкновениях (закон Бугера-Ламберта для рассеяния)
  const resolutionFactor = 1/(1+nColl);                            // столкновения размывают энергию/угол иона -> добавочный джиттер в рое ионов при расчёте пропускания по массе
  return {pressureTorr:p, lambdaCm, nColl, transmission, resolutionFactor};
}
const SUPERSCRIPT_DIGITS = {'-':'⁻','0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹'};
function formatSci(x){
  if(!(x>0)) return "0";
  const exp = Math.floor(Math.log10(x));
  const mant = x/Math.pow(10,exp);
  const expStr = String(exp).split('').map(c=>SUPERSCRIPT_DIGITS[c]||c).join('');
  return `${mant.toFixed(1)}×10${expStr}`;
}

// Детерминированный RNG для шума детектора: одно и то же зерно даёт воспроизводимый спектр,
// пока сами параметры шума не меняются (иначе график "дрожал" бы при каждой перерисовке).
const DETECTOR_NOISE_SEED = 4242;
// Опорные начальные условия входного пучка ионов для расчёта формы пика: центрированный,
// умеренно сфокусированный источник (в отличие от демонстрационного офсетного иона на вкладке
// "3D", который специально выбран далеко от оси, чтобы наглядно показать траекторию).
const SPECTRUM_ION_BASE_OPTS = {x0:0, y0:0, vx0:0, vy0:0}; // длина пролёта xiMax вычисляется физически (масса, энергия, L, f) для каждого иона
// Наклон a/q = 2U/V — это и есть физический смысл "линии сканирования" квадруполя (фиксированное
// отношение DC/RF, полностью определяющее прибор при данной настройке). MATHIEU_APEX_A/Q задают
// МАКСИМАЛЬНЫЙ наклон, при котором зона устойчивости ещё не схлопнулась в точку.
const RHO_APEX = MATHIEU_APEX_A/MATHIEU_APEX_Q;
// Тестовые условия для калибровки границы устойчивости: маленький ион почти на оси, достаточно
// длинный пролёт (в единицах ξ), чтобы отличить настоящую секулярную неустойчивость от переходных
// колебаний — иначе граница окажется завышенной.
const BOUNDARY_TEST_OPTS = {x0:0.05, y0:0.05, vx0:0, vy0:0, xiMax:100, dxi:0.025, fringeFieldsOn:false};
// Две противоположные полярности ВЧ в момент входа.
const BOUNDARY_TEST_PHASES = [0, 180];
function isStableAtRhoQ(rho, q){
  const a = rho*q;
  for(const th of BOUNDARY_TEST_PHASES){
    if(!computeIonTrajectory(a, q, Object.assign({}, BOUNDARY_TEST_OPTS, {theta0: th,stabilityOnly:true})).stable) return false;
  }
  return true;
}
// Находит окно q, в котором точка (a,q)=(rho·q, q) лежит внутри первой зоны устойчивости диаграммы
// Матьё — то есть диапазон масс, которые одновременно проходят через квадруполь при заданном
// отношении DC/RF. При rho=0 (чистый ВЧ) окно широкое (q от ~0 до ~0.908, RF-only режим с низким
// разрешением); при rho→RHO_APEX окно стягивается в точку (максимальное разрешение, нулевое
// пропускание) — это именно то, как в реальном приборе разрешение обменивается на чувствительность.
function findStableQWindow(rho){
  const qs = [];
  for(let q=0.02; q<=0.95; q+=0.03) qs.push(q);
  // Дополнительный мелкий скан у вершины — иначе узкое окно при высоком разрешении проваливается
  // между грубыми точками сетки и алгоритм решает, что устойчивого окна вообще нет.
  for(let q=Math.max(0.02,MATHIEU_APEX_Q-0.1); q<=Math.min(0.95,MATHIEU_APEX_Q+0.1); q+=0.003) qs.push(q);
  const stableQs = qs.filter(q=>isStableAtRhoQ(rho,q));
  if(stableQs.length===0) return null;
  let qLo = Math.min(...stableQs), qHi = Math.max(...stableQs);
  let loA = Math.max(0.001, qLo-0.03), hiA = qLo;
  for(let i=0;i<18;i++){ const mid=(loA+hiA)/2; if(isStableAtRhoQ(rho,mid)) hiA=mid; else loA=mid; }
  const qMin = hiA;
  let loB = qHi, hiB = qHi+0.03, guard=0;
  while(isStableAtRhoQ(rho,hiB) && guard<10){ hiB+=0.03; guard++; }
  for(let i=0;i<18;i++){ const mid=(loB+hiB)/2; if(isStableAtRhoQ(rho,mid)) loB=mid; else hiB=mid; }
  const qMax = loB;
  return {qMin, qMax};
}
// Кэш последнего вычисленного окна: наклон rho — общий параметр прибора для всего спектра сразу
// (одна настройка ГРЧ на все массы), поэтому окно ищем один раз на весь спектр, а не на каждый ион,
// и не пересчитываем повторно, если пользователь двигает только шум/калибровку, а не саму линию.
let _scanWindowCache = {rho: null, window: null};
function getScanWindow(rho){
  if(_scanWindowCache.rho!==null && Math.abs(_scanWindowCache.rho-rho)<1e-6) return _scanWindowCache.window;
  const w = findStableQWindow(rho);
  _scanWindowCache = {rho, window: w};
  return w;
}
// Пропускание квадруполя для иона массы mSample, когда прибор "настроен" на массу m0 (рабочая точка
// (a0,q0) — центр найденного окна устойчивости — соответствует истинной массе m0). Считается честным
// прогоном роя ионов через RK4-интегратор уравнений Матьё (функция computeIonTrajectory) — то есть
// тем же кодом, что и на вкладке "3D", а не отдельной формулой.
function transmissionAtMass(m0, mSample, a0, q0, rfNoiseFrac, jitterExtra, swarmN, seed, xiMax){
  const ratio = m0/mSample;
  const rnd = mulberry32(seed);
  const flight = xiMax ?? 26;
  const dxi = ionFlightStep(flight);
  let arrived = 0;
  for(let i=0;i<swarmN;i++){
    // Шум ГРЧ (нестабильность амплитуды RF/DC от импульса к импульсу) сдвигает рабочую точку иона.
    const nA = 1+(rnd()-0.5)*2*rfNoiseFrac, nQ = 1+(rnd()-0.5)*2*rfNoiseFrac;
    const a = a0*ratio*nA, q = q0*ratio*nQ;
    // Столкновения с остаточным газом (плохой вакуум) добавляют дополнительный разброс пучка на входе.
    // Базовый разброс соответствует хорошо сколлимированному источнику (единицы % от апертуры) —
    // тем не менее не нулевой, иначе рой ионов вырождается в одну детерминированную траекторию.
    const jScale = 0.06 + jitterExtra;
    const opts = Object.assign({}, SPECTRUM_ION_BASE_OPTS, {
      x0: (SPECTRUM_ION_BASE_OPTS.x0||0) + (rnd()-0.5)*jScale,
      y0: (SPECTRUM_ION_BASE_OPTS.y0||0) + (rnd()-0.5)*jScale,
      theta0: rnd()*360,
      xiMax: flight,
      dxi,stabilityOnly:true
    });
    if(computeIonTrajectory(a, q, opts).stable) arrived++;
  }
  return arrived/swarmN;
}
// Строит профиль пика T(m) вокруг истинной массы m0, прогоняя рой ионов в наборе точек по массе.
// Диапазон сканирования по массе выводится из реальной ширины найденного окна устойчивости
// (Δq/q0 ≈ Δm/m0 для небольших отклонений), с запасом на пологие "плечи" пика.
function buildTrajectoryPeak(m0, a0, q0, windowHalfWidthFrac, rfNoiseFrac, jitterExtra, seedBase, xiMax){
  const N_SAMPLES = 61, SWARM_N = 32;
  // Множитель x6, а не x2-3: граница устойчивости несимметрична относительно рабочей точки
  // (см. комментарий выше про хвост в сторону тяжёлых масс), поэтому диапазон выборки должен быть
  // существенно шире половинной ширины самого окна устойчивости, иначе половина пика "не влезет".
  const maxFrac = Math.min(0.6, Math.max(0.0002, windowHalfWidthFrac*6));
  const pts = [];
  for(let i=0;i<N_SAMPLES;i++){
    const frac = -maxFrac + (2*maxFrac)*i/(N_SAMPLES-1);
    const mSample = m0*(1+frac);
    const T = transmissionAtMass(m0, mSample, a0, q0, rfNoiseFrac, jitterExtra, SWARM_N, seedBase + i*97, xiMax);
    pts.push({m:mSample, t:T});
  }
  return pts;
}
// Линейная интерполяция профиля пика в произвольной точке массы (вне диапазона выборки -> 0).
function interpPeak(pts, m){
  if(m<=pts[0].m || m>=pts[pts.length-1].m) return 0;
  for(let i=1;i<pts.length;i++){
    if(m<=pts[i].m){
      const p0=pts[i-1], p1=pts[i];
      const f = (m-p0.m)/(p1.m-p0.m);
      return p0.t + (p1.t-p0.t)*f;
    }
  }
  return 0;
}
// Оценка разрешающей способности M=m/Δm по построенному профилю (ширина на полувысоте) —
// величина не задаётся, а измеряется по факту на смоделированном пике, для информационного вывода.
function estimateResolutionFromPeak(m0,pts){
  if(!pts||pts.length<3||!(m0>0))return null;
  const max=Math.max(...pts.map(p=>p.t));if(!(max>0)||!Number.isFinite(max))return null;
  const k=pts.findIndex(p=>p.t===max),half=max/2;
  const crossing=(a,b)=>a.m+(b.m-a.m)*(half-a.t)/(b.t-a.t);
  let left=null,right=null;
  for(let i=k;i>0;i--)if(pts[i-1].t<half&&pts[i].t>=half){left=crossing(pts[i-1],pts[i]);break;}
  for(let i=k;i<pts.length-1;i++)if(pts[i].t>=half&&pts[i+1].t<half){right=crossing(pts[i],pts[i+1]);break;}
  return left!==null&&right!==null&&right>left?m0/(right-left):null;
}
// Форма пика зависит только от линии сканирования (rho), шума ГРЧ и вакуумного джиттера — она
// НЕ зависит от шума детектора и калибровки шкалы (это чисто постобработка сигнала). Кэшируем,
// чтобы перетаскивание слайдеров детектора/калибровки не гоняло рой RK4-траекторий заново.
const _peakCache = new Map();
function getCachedPeak(ionName, m0, a0, q0, halfWidthFrac, rfNoiseFrac, jitterExtra, seedBase, xiMax){
  const key = `${ionName}|${m0}|${a0.toFixed(5)}|${q0.toFixed(5)}|${rfNoiseFrac.toFixed(4)}|${jitterExtra.toFixed(4)}|${(xiMax||26).toFixed(1)}`;
  if(_peakCache.has(key)) return _peakCache.get(key);
  const peak = buildTrajectoryPeak(m0, a0, q0, halfWidthFrac, rfNoiseFrac, jitterExtra, seedBase, xiMax);
  if(_peakCache.size>200) _peakCache.clear(); // защита от неограниченного роста при долгой сессии
  _peakCache.set(key, peak);
  return peak;
}
function scanSpectrumGeneric(sysDef, state, scanFrac, ionEff, nPoints=600, vacuum=null, electronics=null){
  const order = Object.keys(sysDef.species);
  const transmission = vacuum ? vacuum.transmission : 1;
  const jitterExtra = vacuum ? Math.max(0, (1/Math.max(vacuum.resolutionFactor,0.02))-1)*0.05 : 0;
  const rfNoiseFrac = electronics ? (electronics.rfNoisePct||0)/100 : 0;
  const detNoiseFrac = electronics ? (electronics.detNoisePct||0)/100 : 0; // доля от высоты самого сильного пика
  const calibOffset = electronics ? (electronics.calibOffset||0) : 0;     // сдвиг измеренной шкалы m/z
  const calibSlopePpm = electronics ? (electronics.calibSlopePpm||0) : 0; // наклон измеренной шкалы m/z, ppm
  // Осевая энергия ввода читается ДО ветки «ионов нет»: её возвращают наружу для отчёта и подсказок,
  // и вызывающий код не должен разбираться, была ли проба пустой.
  const ionEnergyEV = (electronics && electronics.ionEnergyEV) ? electronics.ionEnergyEV : ION_ENERGY_DEFAULT_EV;
  // Наклон линии сканирования — общая для всего спектра настройка прибора (DC/RF), не зависящая от массы иона.
  const rho = Math.min(scanFrac, 0.995) * RHO_APEX;
  const win = getScanWindow(rho);
  const ions = [];
  const sourceModel=electronics&&electronics.sourceModel||"demo-protonation";
  const warnings=[];
  if(sourceModel!=="provided")warnings.push("Модель ионизации иллюстративна; выход ионов и фрагментация не калиброваны");
  order.forEach(n=>{
    const sp = sysDef.species[n];
    const conc = state[n];
    // Проверка записана как !(conc>1e-6), а не conc<=1e-6: сравнение undefined <= x даёт false,
    // и вид, которого в срезе концентраций нет вообще (сокращённый срез, вид добавлен в систему
    // после расчёта), проходил дальше и давал линию с inten = NaN — одна такая линия обращала
    // в NaN весь спектр, потому что интенсивности складываются в общий массив.
    if(!(conc>1e-6)) return;
    if(sp.charge!==0){
      ions.push({name:n, mz:mzOf(sp), inten:conc*transmission, label:sp.display,
        iso: isotopePattern(sp.formula, Math.abs(sp.charge))});
    } else {
      const eff = (ionEff && ionEff[n]!==undefined) ? ionEff[n] : (sp.ionization_efficiency||0);
      if(eff>0){
        if(sourceModel==='provided'){
          warnings.push('Для '+n+' не задан экспериментальный спектр источника; нейтральная линия исключена');return;
        }
        const protonated=sourceModel!=='ei-molecular-demo';
        const fMH=sp.formula?Object.assign({},sp.formula,protonated?{H:(sp.formula.H||0)+1}:{}):null;
        ions.push({name:n+(protonated?'_MH':'_M'),mz:sp.mass+(protonated?PROTON_MASS:-0.000548579909),inten:conc*eff*transmission,
          label:protonated?`[${sp.display}+H]⁺`:`[${sp.display}]⁺ (условный M⁺)`,iso:isotopePattern(fMH,1),sourceValidated:false});
      }
    }
  });
  ions.forEach(io=>{io.isotopeMetadata=io.iso?io.iso.metadata:null;
    if(io.iso?.metadata?.budgetReached)warnings.push('Изотопный бюджет исчерпан для '+io.name+'; потеря вероятности '+io.iso.metadata.lostProbability);
    if(!io.iso)warnings.push('Изотопная модель не задана для '+io.name);
  });
  if(ions.length===0) return {mzAxis:[0,1], spectrum:[0,0], ions:[], resolution:null, ionEnergyEV, guideMode:false,sourceModel,warnings};
  // Калибровка шкалы: измеренная позиция пика отличается от истинной m/z (сдвиг + линейный наклон).
  const q0 = win ? (win.qMin+win.qMax)/2 : null;
  const a0 = win ? rho*q0 : null;
  const halfWidthFrac = win ? (win.qMax-win.qMin)/(2*q0) : 0;
  const rodLenMm = (typeof quadConfig!=="undefined" && quadConfig) ? quadConfig.rodLength : 140;
  const r0mm = (typeof quadConfig!=="undefined" && quadConfig) ? quadConfig.r0 : 4.0;
  ions.forEach((ion,idx)=>{
    ion.mzMeasured = ion.mz*(1+calibSlopePpm/1e6) + calibOffset;
    // Реальная длина пролёта: сколько периодов ВЧ ион этой массы проведёт в фильтре при заданной
    // осевой энергии ввода. Тяжёлые (медленные) ионы живут в поле дольше -> разрешение выше.
    ion.beta = ionBeta(ion.mz, ionEnergyEV);
    ion.gamma = ionGamma(ion.mz, ionEnergyEV);
    ion.nCycles = rfCyclesInFilter(ion.mz, ionEnergyEV, rodLenMm, RF_FREQ_HZ);
    ion.rTheor = theoreticalResolutionLimit(ion.nCycles);
    ion.guideMode = ion.nCycles < N_FILTER_MIN;
    // Чем вернуть фильтру работоспособность при этой энергии: во сколько раз поднять частоту ВЧ
    // либо удлинить стержни (n ∝ f·L, поэтому оба требования считаются одним отношением).
    ion.fReqHz = RF_FREQ_HZ*N_FILTER_MIN/ion.nCycles;
    ion.lReqMm = rodLenMm*N_FILTER_MIN/ion.nCycles;
    // Требуемые напряжения на стержнях для настройки на эту массу — проверка физической
    // реализуемости: реальный генератор ограничен по ВЧ-амплитуде, и слишком тяжёлая масса
    // просто недостижима для прибора (верхняя граница диапазона масс).
    ion.op = win ? quadOperatingPoint(ion.mz, a0, q0, r0mm, RF_FREQ_HZ) : null;
    ion.outOfRange = !!(ion.op && ion.op.V > RF_V_MAX_0P);
    if(ion.guideMode){
      // Ион уходит из поля раньше, чем поле успевает совершить 3,5 колебания: секулярная амплитуда
      // не успевает нарасти, и рой доходит до детектора при любой настройке (a,q). Полка вместо пика.
      // Попутно экономятся 61·32 = 1952 прогона RK4 на ион — они всё равно дали бы t ≡ 1.
      ion.peak = GUIDE_MODE_PLATEAU;
    } else {
      // Честная длина пролёта в ξ (один период ВЧ = π), без выдуманного нижнего порога:
      // прежнее Math.max(12, …) подставляло ~3,8 периода ВЧ там, где ион проводил в поле
      // тысячные доли периода, — прибор «фильтровал» массы, которых физически не различал.
      const xiMaxIon = Math.PI*ion.nCycles;
      if(xiMaxIon>6000) throw new Error("Спектр: физический пролёт превышает вычислительный бюджет; укороченный результат не выдаётся");
      ion.peak = (win && !ion.outOfRange)
        ? getCachedPeak(ion.name, ion.mz, a0, q0, halfWidthFrac, rfNoiseFrac, jitterExtra, DETECTOR_NOISE_SEED + idx*7919, xiMaxIon)
        : [{m:ion.mz-1,t:0},{m:ion.mz,t:0},{m:ion.mz+1,t:0}]; // нет окна устойчивости, либо масса вне диапазона ВЧ-генератора — ничего не проходит
    }
    // Ион дошёл до детектора и попал в спектр. В режиме ионопровода настройка прибора не имеет
    // значения, поэтому ни отсутствие окна устойчивости, ни предел ВЧ-генератора ион не гасят.
    ion.registered = ion.guideMode || !!(win && !ion.outOfRange);
    ion.resolvedM = estimateResolutionFromPeak(ion.mz, ion.peak);
  });
  const isoOffsets = ions.flatMap(x=>(x.iso&&x.iso.length)?x.iso.map(p=>p.dmz):[0]);
  const isoLo = Math.min(0, ...isoOffsets), isoHi = Math.max(0, ...isoOffsets);
  const mzMin = Math.min(...ions.map(x=>x.mzMeasured))+isoLo-5, mzMax = Math.max(...ions.map(x=>x.mzMeasured))+isoHi+5;
  const mzAxis = Array.from({length:nPoints}, (_,i)=>mzMin+(mzMax-mzMin)*i/(nPoints-1));
  const spectrum = new Array(nPoints).fill(0);
  ions.forEach(ion=>{
    const invSlope = 1/(1+calibSlopePpm/1e6);
    // изотопная картина: копия окна пропускания на каждом изотопологе с его долей тока;
    // при низком разрешении линии сливаются в огибающую, при высоком — разрешаются, как в реальном приборе
    const iso = (ion.iso && ion.iso.length) ? ion.iso : [{dmz:0, ab:1}];
    for(let i=0;i<nPoints;i++){
      const trueMz = (mzAxis[i]-calibOffset)*invSlope; // обратная калибровка: измеренная ось -> истинная масса
      let s = 0;
      for(const ip of iso) s += ip.ab*interpPeak(ion.peak, trueMz - ip.dmz);
      spectrum[i] += ion.inten*s;
    }
  });
  if(detNoiseFrac>0){
    const rnd = mulberry32(DETECTOR_NOISE_SEED);
    const peakMax = Math.max(...spectrum, 1e-12);
    for(let i=0;i<nPoints;i++){
      // Реалистичная модель шума тракта регистрации: постоянная электронная базовая линия +
      // дробовой (пуассоновский) шум, растущий как корень из сигнала — как у реального ВЭУ.
      const shot = Math.sqrt(Math.max(spectrum[i],0)/peakMax);
      spectrum[i] = Math.max(0, spectrum[i] + (rnd()-0.5)*2*detNoiseFrac*peakMax*(0.35 + 0.65*shot));
    }
  }
  const resolvedList = ions.map(io=>io.resolvedM).filter(x=>x!==null);
  const resolution = resolvedList.length ? resolvedList.reduce((a,b)=>a+b,0)/resolvedList.length : null;
  return {mzAxis, spectrum, ions, resolution, ionEnergyEV, guideMode: ions.some(io=>io.guideMode),sourceModel,warnings, numericalSettings:{samples:61,swarmN:32,dxiMax:0.04,fullFlight:true,seed:DETECTOR_NOISE_SEED,isotopeBinU:1e-6}};
}

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/core/physics.js");
