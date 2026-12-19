/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- самодиагностика: встроенные модульные тесты расчётного ядра ---- */
/* Каждый тест описывает ЦЕЛЬ (что проверяется), МЕТОД (как именно) и выполняет набор
   численных сверок «ожидание/получено/допуск». Результаты раскрываются в интерфейсе
   и выгружаются автономным HTML-протоколом. */
function stCheck(t, label, expected, actual, tol){
  const pass = (typeof expected === "number" && typeof actual === "number")
    ? (isFinite(actual) && Math.abs(actual - expected) <= tol)
    : expected === actual;
  t.checks.push({label, expected, actual, tol, pass});
  if(!pass) t.failed = true;
}
function stFmt(v){
  if(typeof v === "boolean") return v ? "да" : "нет";
  if(typeof v !== "number") return String(v);
  if(v === 0) return "0";
  return (Math.abs(v) < 1e-3 || Math.abs(v) >= 1e5) ? v.toExponential(4) : (+v.toPrecision(6)).toString();
}
const SELF_TESTS = [
  {name:"Интегратор РК4: распад первого порядка A→B",
   goal:"Убедиться, что численный интегратор химической кинетики воспроизводит точное аналитическое решение.",
   method:"Система A→B с k = 2 с⁻¹ интегрируется методом Рунге—Кутты 4-го порядка (200 шагов, отрезок 0…1 с); конечные концентрации сверяются с точным решением [A](t) = e⁻ᵏᵗ, [B](t) = 1 − e⁻ᵏᵗ.",
   run:(t)=>{
    const r = integrateRK4Generic([1,0], 0, 1, ["A","B"], [{reactants:{A:1}, products:{B:1}, k:2.0}], 200, 298.15, null);
    const last = r.y[r.y.length-1];
    stCheck(t, "[A](1 с), моль/л", Math.exp(-2), last[0], 1e-4);
    stCheck(t, "[B](1 с), моль/л", 1 - Math.exp(-2), last[1], 1e-4);
   }},
  {name:"Сохранение вещества и равновесие A⇌B",
   goal:"Проверить баланс массы и корректный выход на химическое равновесие в обратимой системе.",
   method:"Система A⇌B (k₁ = 3, k₋₁ = 1) интегрируется до t = 10 с (400 шагов); проверяются сумма A+B (закон сохранения вещества) и равновесное отношение B/A = K = k₁/k₋₁.",
   run:(t)=>{
    const rxns = [{reactants:{A:1}, products:{B:1}, k:3.0}, {reactants:{B:1}, products:{A:1}, k:1.0}];
    const r = integrateRK4Generic([1,0], 0, 10, ["A","B"], rxns, 400, 298.15, null);
    const last = r.y[r.y.length-1];
    stCheck(t, "Баланс массы A+B", 1, last[0]+last[1], 1e-6);
    stCheck(t, "Равновесное отношение B/A", 3, last[1]/last[0], 0.06);
   }},
  {name:"Уравнение Аррениуса",
   goal:"Проверить температурную зависимость констант скоростей реакций.",
   method:"k(T) = k_ref·exp[−Eₐ/R·(1/T − 1/T_ref)]: при T = T_ref константа равна опорной; при Eₐ > 0 растёт с температурой; стадия без Eₐ температурно-независима.",
   run:(t)=>{
    stCheck(t, "k(T_ref) при Eₐ = 50 кДж/моль", 1, effectiveK({k:1, ea:50}, REF_TEMPERATURE), 0);
    stCheck(t, "k(340 К) > k(T_ref)", true, effectiveK({k:1, ea:50}, 340) > 1, 0);
    stCheck(t, "k без Eₐ при 500 К", 2.5, effectiveK({k:2.5}, 500), 0);
   }},
  {name:"Граница зоны устойчивости Матьё",
   goal:"Проверить аппроксимацию границ первой зоны устойчивости уравнений Матьё.",
   method:"Граница a(q) вычисляется разложением по степеням q и сверяется с канонической вершиной зоны (q = 0,70600; a = 0,23699) и с началом координат.",
   run:(t)=>{
    stCheck(t, "a(q = 0,70600)", MATHIEU_APEX_A, mathieuZoneBoundary(MATHIEU_APEX_Q), 0.005);
    stCheck(t, "a(0)", 0, mathieuZoneBoundary(0), 0);
   }},
  {name:"Обратимость расчёта рабочей точки V ↔ q",
   goal:"Проверить согласованность прямого и обратного пересчёта амплитуды ВЧ в параметр Матьё q.",
   method:"Для m = 100 а.е.м., r₀ = 4 мм, f = 1,2 МГц вычисляется V(q = 0,706), затем q восстанавливается по формуле q = 4eV/(mω²r₀²) в единицах СИ.",
   run:(t)=>{
    const m = 100, q = 0.706, r0mm = 4, f = RF_FREQ_HZ;
    const V = quadOperatingPoint(m, 0.2, q, r0mm, f).V;
    const w = 2*Math.PI*f;
    const qBack = 4*ECHARGE*V/(m*AMU_KG*w*w*Math.pow(r0mm*1e-3, 2));
    stCheck(t, "Восстановленный q", q, qBack, 1e-9);
   }},
  {name:"Теоретический предел разрешения",
   goal:"Проверить формулу предела разрешающей способности квадруполя M = n²/12,25.",
   method:"Для n = 35 ВЧ-периодов предел должен составлять ровно 35²/12,25 = 100.",
   run:(t)=>{
    stCheck(t, "M(теор.) при n = 35", 100, theoreticalResolutionLimit(35), 1e-9);
   }},
  {name:"Кинематика пролёта: n ∝ √m",
   goal:"Проверить, что число ВЧ-периодов, проводимых ионом в фильтре, растёт как √m при фиксированной энергии ввода.",
   method:"n(m) вычисляется для m = 10 и m = 100 а.е.м. (E = 5 эВ, L = 140 мм, f = 1,2 МГц); отношение n(100)/n(10) сверяется с √10, поскольку v_z ∝ m⁻¹ᐟ².",
   run:(t)=>{
    const n10 = rfCyclesInFilter(10, 5, 140, RF_FREQ_HZ), n100 = rfCyclesInFilter(100, 5, 140, RF_FREQ_HZ);
    stCheck(t, "n(10 а.е.м.) > 0", true, n10 > 0, 0);
    stCheck(t, "Отношение n(100)/n(10)", Math.sqrt(10), n100/n10, 0.02);
   }},
  {name:"Релятивистская кинематика осевого пролёта",
   goal:"Проверить релятивистскую формулу осевой скорости, введённую ради диапазона ввода 200…500 МэВ, и сохранение классического предела в паспортной области единиц электронвольт.",
   method:"β = √(δ(δ+2))/(1+δ), где δ = γ−1 = T/(m·c²). При 10 эВ (m = 100 а.е.м.) скорость сверяется с классической v = √(2E/m), собранной из независимых констант СИ (e, а.е.м. в кг); при 500 МэВ — с ручным расчётом для ¹²C (δ = 0,0446900; γ = 1,044690; β = 0,289355) и с обратным пересчётом энергии по β через лоренц-фактор. Отдельно проверяется, что даже у самого лёгкого иона β остаётся меньше единицы, тогда как классическая формула даёт нефизичное β = 1,036.",
   run:(t)=>{
    const vClassic10 = Math.sqrt(2*10*ECHARGE/(100*AMU_KG));
    stCheck(t, "v(рел.)/v(класс.) при 10 эВ, m = 100 а.е.м.", 1, ionAxialSpeed(100, 10)/vClassic10, 1e-6);
    const bC = ionBeta(12.011, 500e6);
    stCheck(t, "β(¹²C, 500 МэВ)", 0.289355, bC, 1e-4);
    stCheck(t, "γ(¹²C, 500 МэВ)", 1.044690, ionGamma(12.011, 500e6), 1e-4);
    // Обратный ход: β -> γ = 1/√(1−β²) -> T = (γ−1)·m·c². Должен вернуть исходные 500 МэВ.
    const tBack = (1/Math.sqrt(1 - bC*bC) - 1)*12.011*AMU_MEV*1e6;
    stCheck(t, "Обратный пересчёт T(β)/T при 500 МэВ", 1, tBack/500e6, 1e-9);
    const bClassic = Math.sqrt(2*500e6/(12.011*AMU_MEV*1e6)); // √(2δ) — классический предел
    stCheck(t, "Завышение скорости классической формулой при 500 МэВ, %", 3.32, (bClassic/bC - 1)*100, 0.05);
    const b1 = ionBeta(1, 500e6);
    stCheck(t, `β(m = 1 а.е.м., 500 МэВ) = ${b1.toFixed(4)} < 1 (классическая формула даёт ${Math.sqrt(2*500e6/(AMU_MEV*1e6)).toFixed(3)})`, true, b1 < 1, 0);
   }},
  {name:"Вырождение фильтра масс в ионопровод при высокой энергии",
   goal:"Проверить критерий n < 3,5 периода ВЧ, по которому квадруполь перестаёт разделять массы, и согласованность порога с формулой предела разрешения.",
   method:"n = f·L/v_z считается для ¹²C при 10 эВ и при 200 МэВ (L = 140 мм, f = 1,2 МГц) и сверяется с ручным расчётом (13,25 и 3,003·10⁻³ периода). Проверяется, что на пороге N_FILTER_MIN предел разрешения равен ровно 1 (масса m и 2m неразличимы), и что выводимые в журнал требования к прибору (частота ВЧ ≈ 1,4 ГГц либо стержни ≈ 163 м) действительно недостижимы.",
   run:(t)=>{
    const nLow = rfCyclesInFilter(12.011, 10, 140, RF_FREQ_HZ);
    const nHigh = rfCyclesInFilter(12.011, 200e6, 140, RF_FREQ_HZ);
    stCheck(t, "n(¹²C, 10 эВ)", 13.25, nLow, 0.05);
    stCheck(t, `n(¹²C, 10 эВ) = ${formatCycles(nLow)} ≥ 3,5 — режим фильтра масс`, true, nLow >= N_FILTER_MIN, 0);
    stCheck(t, "n(¹²C, 200 МэВ)", 3.003e-3, nHigh, 1e-5);
    stCheck(t, `n(¹²C, 200 МэВ) = ${formatCycles(nHigh)} < 3,5 — режим ионопровода`, true, nHigh < N_FILTER_MIN, 0);
    stCheck(t, "M(теор.) на пороге N_FILTER_MIN", 1, theoreticalResolutionLimit(N_FILTER_MIN), 1e-9);
    stCheck(t, "Требуемая частота ВЧ при 200 МэВ, МГц", 1398, RF_FREQ_HZ*N_FILTER_MIN/nHigh/1e6, 5);
    stCheck(t, "Требуемая длина стержней при 200 МэВ, м", 163, 140*N_FILTER_MIN/nHigh/1000, 1);
    stCheck(t, "Формат n: 1520,4 периода", "1520", formatCycles(1520.4), 0);
    stCheck(t, "Формат n: 13,254 периода", "13.3", formatCycles(13.254), 0);
    stCheck(t, "Формат n: 0,0030033 периода", "0.0030", formatCycles(0.0030033), 0);
   }},
  {name:"Вакуумная модель: рассеяние на остаточном газе",
   goal:"Проверить физичность модели пропускания ионов через остаточный газ (длина свободного пробега).",
   method:"Пропускание T = e⁻ᴺ вычисляется для давлений 10⁻⁶ и 10⁻³ Торр на пути 30 см; проверяются принадлежность диапазону (0;1] и монотонное убывание с ростом давления.",
   run:(t)=>{
    const t1 = computeVacuumEffects(1e-6, 30).transmission, t2 = computeVacuumEffects(1e-3, 30).transmission;
    stCheck(t, `T(10⁻⁶ Торр) = ${t1.toFixed(4)} — в диапазоне (0;1]`, true, t1 > 0 && t1 <= 1, 0);
    stCheck(t, `T(10⁻³ Торр) = ${t2.toFixed(4)} < T(10⁻⁶ Торр)`, true, t2 > 0 && t2 < t1, 0);
   }},
  {name:"Изотопное распределение Cl₂",
   goal:"Проверить генератор изотопных распределений на классическом примере молекулы хлора.",
   method:"Биномиальное распределение ³⁵Cl/³⁷Cl (75,76 % / 24,24 %) для Cl₂ должно давать три линии M/M+2/M+4 с шагом 2 m/z, суммой интенсивностей 1 и отношением крайних линий (75,76/24,24)² ≈ 9,77.",
   run:(t)=>{
    const pat = isotopePattern({Cl:2}, 1);
    stCheck(t, "Число линий", 3, pat ? pat.length : 0, 0);
    if(pat && pat.length === 3){
      stCheck(t, "Сумма интенсивностей", 1, pat.reduce((s,p)=>s+p.ab, 0), 1e-6);
      stCheck(t, "Отношение M/(M+4)", 9.77, pat[0].ab/pat[2].ab, 0.5);
      stCheck(t, "Шаг M → M+2, m/z", 2, pat[1].dmz - pat[0].dmz, 0.05);
    }
   }},
  {name:"Прогон спектра при наложении TiO⁺ на Cu⁺",
   goal:"Проверить сквозной расчёт спектра на верхнем краю диапазона осевой энергии ввода, зазор между почти совпадающими линиями и устойчивость расчёта к неполному срезу концентраций.",
   method:"scanSpectrumGeneric вызывается для системы «Cu и TiO₂» со срезом, в котором присутствуют все три иона. Для линий ⁴⁷Ti¹⁶O⁺ и ⁶³Cu⁺ проверяется интервал 0,017076 по шкале m/z. При 500 МэВ каждый ион обязан попасть в режим ионопровода: разрешение не определено (null, а не NaN), все линии зарегистрированы (ни окно устойчивости, ни предел ВЧ-генератора их не гасят), а спектр — строго плоская полка без ложных пиков. Затем тот же расчёт запускается со срезом из одного иона: отсутствующие в срезе виды не должны порождать линий с NaN.",
   run:(t)=>{
    const sys = REACTION_DB.cu_tio2_overlap;
    const snap = {"Cu":0.2,"TiO2":0.2,"O":0.1,"Cu+":0.3,"TiO+":0.2,"Ti+":0.2};
    // 500 МэВ: все пики — полки, роя RK4 не будет, поэтому тест остаётся быстрым.
    const hi = scanSpectrumGeneric(sys, snap, 0.98, {}, 120, null, {ionEnergyEV:5e8});
    stCheck(t, "Число линий в спектре", 3, hi.ions.length, 0);
    stCheck(t, "Все линии зарегистрированы", 3, hi.ions.filter(io=>io.registered).length, 0);
    const oxide = hi.ions.find(io=>io.name === "TiO+"), copper = hi.ions.find(io=>io.name === "Cu+");
    const ti47 = oxide?.iso?.find(line => Math.abs(oxide.mz + line.dmz - 62.946125) < 1e-6);
    stCheck(t, "Зазор ⁴⁷Ti¹⁶O⁺ − ⁶³Cu⁺, m/z", 0.01707569, ti47 && copper ? oxide.mz + ti47.dmz - copper.mz : NaN, 1e-7);
    stCheck(t, "Все ионы в режиме ионопровода", true, hi.guideMode && hi.ions.every(io=>io.guideMode), 0);
    stCheck(t, "Измеренное разрешение не определено", null, hi.resolution, 0);
    const mn = Math.min(...hi.spectrum), mx = Math.max(...hi.spectrum);
    stCheck(t, `Спектр — плоская полка (размах ${stFmt(mx-mn)})`, 0, mx-mn, 1e-12);
    stCheck(t, "Полка не нулевая и без NaN", true, isFinite(mx) && mx > 0, 0);
    const part = scanSpectrumGeneric(sys, {"Cu+":0.4}, 0.98, {}, 60, null, {ionEnergyEV:5e8});
    stCheck(t, "Неполный срез концентраций: число линий", 1, part.ions.length, 0);
    stCheck(t, "Неполный срез концентраций: спектр без NaN", true, part.spectrum.every(v=>isFinite(v)), 0);
   }},
  {name:"Целостность автосохраняемого сеанса",
   goal:"Проверить структуру данных, которую формирует модуль автосохранения эксперимента.",
   method:"Функция сбора сеанса опрашивает элементы управления всех страниц и должна вернуть маркированную структуру с полным набором полей и номером схемы полей (по нему при восстановлении решается, нужен ли перенос старых значений).",
   run:(t)=>{
    const s = collectSession();
    stCheck(t, "Маркер структуры kind", "session", s ? s.kind : "—", 0);
    stCheck(t, "Номер схемы полей", SESSION_SCHEMA, s ? s.version : -1, 0);
    const n = s && s.fields ? Object.keys(s.fields).length : 0;
    stCheck(t, `Число собранных полей (${n}) ≥ 10`, true, n >= 10, 0);
   }},
  {name:"Лестница осевых энергий ввода и перенос старых сеансов",
   goal:"Проверить логарифмическую шкалу энергии ввода (1 эВ … 500 МэВ), по которой двигаются оба ползунка энергии, и перенос сеансов, записанных до перехода ползунков на номер ступени.",
   method:"Проверяются края шкалы, строгое возрастание, паспортный шаг 1 эВ в области 1…50 эВ и шаг не грубее ×4/3 выше 3 эВ, точная обратимость индекс → эВ → индекс на всех 134 ступенях, положение штатных 10 эВ, подписи единиц и работа migrateSessionFields: значение в эВ из сеанса схемы 1 переходит в номер ступени, а сеанс текущей схемы остаётся без изменений.",
   run:(t)=>{
    const L = ION_ENERGY_LADDER;
    stCheck(t, "Число ступеней", 134, L.length, 0);
    stCheck(t, "Первая ступень, эВ", 1, L[0], 0);
    stCheck(t, "Последняя ступень, эВ", 5e8, L[L.length-1], 0);
    let mono = true, maxRatio = 1, gridOk = true;
    for(let i=1;i<L.length;i++){
      if(!(L[i] > L[i-1])) mono = false;
      if(i <= 49 && L[i] !== i+1) gridOk = false;      // 1…50 эВ — целая сетка шагом 1 эВ
      if(i >= 3 && L[i]/L[i-1] > maxRatio) maxRatio = L[i]/L[i-1]; // выше 3 эВ шаг логарифмический
    }
    stCheck(t, "Шкала строго возрастает", true, mono, 0);
    stCheck(t, "Область 1…50 эВ — целая сетка шагом 1 эВ", true, gridOk, 0);
    stCheck(t, `Максимальный шаг выше 3 эВ (×${maxRatio.toFixed(4)}) ≤ ×4/3`, true, maxRatio <= 4/3 + 1e-9, 0);
    let bad = 0;
    for(let i=0;i<L.length;i++) if(ionEnergyIndex(ionEnergyAtIndex(i)) !== i) bad++;
    stCheck(t, "Ступеней без обратимости индекс → эВ → индекс", 0, bad, 0);
    stCheck(t, "Индекс штатных 10 эВ", 9, ION_ENERGY_DEFAULT_INDEX, 0);
    stCheck(t, "Энергия ступени 9", 10, ionEnergyAtIndex(9), 0);
    stCheck(t, "Индекс за пределами шкалы прижимается к краю", 5e8, ionEnergyAtIndex(999), 0);
    stCheck(t, "Подпись верхней ступени", "500 МэВ", formatIonEnergy(5e8), 0);
    stCheck(t, "Подпись ступени 1500 эВ", "1.5 кэВ", formatIonEnergy(1500), 0);
    stCheck(t, "Подпись ступени 25 эВ", "25 эВ", formatIonEnergy(25), 0);
    const mig = migrateSessionFields({ionEnergy:"25", ion_energy:"5", scanFrac:"90"}, 1);
    stCheck(t, "Сеанс схемы 1: 25 эВ → номер ступени", "24", mig.ionEnergy, 0);
    stCheck(t, "Сеанс схемы 1: 5 эВ → номер ступени", "4", mig.ion_energy, 0);
    stCheck(t, "Сеанс схемы 1: посторонние поля не тронуты", "90", mig.scanFrac, 0);
    stCheck(t, "Сеанс текущей схемы не переносится повторно", "120", migrateSessionFields({ionEnergy:"120"}, SESSION_SCHEMA).ionEnergy, 0);
    stCheck(t, "Сеанс схемы 2: номер ступени не переносится повторно", "24", migrateSessionFields({ionEnergy:"24"}, 2).ionEnergy, 0);
    stCheck(t, "Сеанс схемы 2: цвет стержней не переносится на провода фаз", true, migrateSessionFields({p_colorA:"#d8b45a", p_colorB:"#c9a447", scanFrac:"90"}, 2).p_colorA === undefined, 0);
   }},
  {name:"Возвратные линии технологической схемы",
   goal:"Проверить пунктирный возврат в реактор: он должен появляться только там, где частица правой колонки действительно расходуется в реакции, иметь неиспорченные скругления, не пересекаться с соседями и участвовать в подсветке прохода.",
   method:"Разметка renderFlowDiagram разбирается как текст. Число возвратов в каждой встроенной системе сверяется с ручным разбором её уравнений: у четырёх одиночных прогонов ионизации возврата нет вовсе, у «Cu и TiO₂» (расходуется TiO⁺), «Fe²⁺/Ce⁴⁺» (интермедиат) и осаждения AgCl (растворение) — один, у этерификации — два (обратный гидролиз расходует и эфир, и воду). Из каждого пути извлекаются все числа команд M/H/A/V: четыре прямых участка обязаны быть не короче радиуса скругления 6 px (иначе дуга вырождается), у всех трёх дуг радиусы 6 6 и флаги 0 0 1 — обход по часовой стрелке. Непересечение проверяется правилом расстановки: чем выше блок, тем глубже его дорожка и тем правее коридор. Ступень 5 (подсветка возврата при демонстрации), бегущие точки трубы 4, стрелки и подпись-легенда обязаны присутствовать тогда и только тогда, когда возвраты есть.",
   run:(t)=>{
    const expect = {fe_ce_redox:1, ag_cl_precipitation:1, esterification:2, fe_ionization:0,
      n2_ionization:0, c_ionization:0, au_ionization:0, cu_tio2_overlap:1};
    let badRun = 0, badArc = 0, badOrder = 0, badStage = 0, minRun = Infinity;
    Object.keys(expect).forEach(key=>{
      const sys = REACTION_DB[key];
      if(!sys) return;                                   // системы могли быть переопределены сеансом
      const svg = renderFlowDiagram(sys);
      const ds = [...svg.matchAll(/<path class="flow-recycle" d="([^"]+)"/g)].map(m=>m[1]);
      stCheck(t, `Возвратов в системе «${key}»`, expect[key], ds.length, 0);
      const cnt = rx => (svg.match(rx) || []).length;
      // ступень 5, точки, стрелки и легенда — ровно по числу возвратов (легенда одна на схему)
      if(cnt(/data-flow-stage="5"/g) !== (ds.length ? 1 : 0)
        || cnt(/data-flow-pipe="4"/g) !== ds.length
        || cnt(/class="flow-recycle-arrow"/g) !== ds.length
        || cnt(/class="flow-recycle-label"/g) !== (ds.length ? 1 : 0)) badStage++;
      let prevLane = Infinity, prevCorr = Infinity;
      ds.forEach(d=>{
        const n = (d.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
        // M x y H x A rx ry rot laf sf x y V y A ... H x A ... V y — ровно 27 чисел
        if(n.length !== 27){ badArc++; return; }
        [n[3],n[4],n[5],n[6],n[7], n[11],n[12],n[13],n[14],n[15], n[19],n[20],n[21],n[22],n[23]]
          .forEach((v,i)=>{ if(v !== [6,6,0,0,1][i%5]) badArc++; });
        // прямые участки: до коридора, спуск на дорожку, ход по дорожке, подъём в донце реактора
        [n[2]-n[0], n[10]-n[9], n[16]-n[18], n[25]-n[26]].forEach(len=>{
          if(!(len >= 6)) badRun++;
          if(len < minRun) minRun = len;
        });
        if(!(n[10] < prevLane && n[8] < prevCorr)) badOrder++;
        prevLane = n[10]; prevCorr = n[8];
      });
    });
    stCheck(t, "Прямых участков короче радиуса скругления", 0, badRun, 0);
    stCheck(t, `Самый короткий прямой участок — ${stFmt(minRun)} px ≥ 6 px`, true, minRun >= 6, 0);
    stCheck(t, "Дуг с неверным радиусом или направлением обхода", 0, badArc, 0);
    stCheck(t, "Нарушений правила «выше блок → глубже дорожка»", 0, badOrder, 0);
    stCheck(t, "Систем с рассогласованием ступени 5, точек, стрелок и легенды", 0, badStage, 0);
   }}
];
let lastSelfTestReport = null;
function runSelfTests(){
  const box = document.getElementById("selfTestResults");
  const t0 = performance.now();
  const results = SELF_TESTS.map(tt=>{
    const t = {checks:[], failed:false, error:null};
    try{ tt.run(t); }catch(err){ t.failed = true; t.error = String(err && err.message || err); }
    return {name:tt.name, goal:tt.goal, method:tt.method, checks:t.checks, failed:t.failed, error:t.error};
  });
  const dt = Math.max(1, Math.round(performance.now()-t0));
  const pass = results.filter(r=>!r.failed).length;
  const ok = pass === results.length;
  box.style.display = "block";
  box.innerHTML = results.map(r=>{
    const col = r.failed ? "var(--red)" : "var(--green)";
    const rows = r.checks.map(c=>
      `<tr><td style="padding:2px 12px 2px 0;">${c.label}</td>`+
      `<td style="padding:2px 12px 2px 0; white-space:nowrap;">${stFmt(c.expected)}</td>`+
      `<td style="padding:2px 12px 2px 0; white-space:nowrap;">${stFmt(c.actual)}</td>`+
      `<td style="padding:2px 12px 2px 0; white-space:nowrap;">${(typeof c.expected==="number" && c.tol>0)?("±"+stFmt(c.tol)):"—"}</td>`+
      `<td style="color:${c.pass?"var(--green)":"var(--red)"};">${c.pass?"✔":"✘"}</td></tr>`).join("");
    return `<details style="margin:2px 0;"><summary style="cursor:pointer; color:${col};">${r.failed?"✘":"✔"} ${r.name} <span style="color:var(--text-dim);">(${r.checks.filter(c=>c.pass).length}/${r.checks.length} сверок)</span></summary>`+
      `<div style="margin:6px 0 12px 18px; color:var(--text-dim);">`+
      `<div><b>Цель:</b> ${r.goal}</div><div><b>Метод:</b> ${r.method}</div>`+
      (r.error ? `<div style="color:var(--red);"><b>Ошибка выполнения:</b> ${r.error}</div>` : "")+
      `<table style="border-collapse:collapse; margin-top:6px; font-size:11px;"><thead><tr style="text-align:left; color:var(--text-dim);"><th style="padding:2px 12px 2px 0;">Сверка</th><th style="padding:2px 12px 2px 0;">Ожидание</th><th style="padding:2px 12px 2px 0;">Получено</th><th style="padding:2px 12px 2px 0;">Допуск</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
  }).join("");
  document.getElementById("selfTestSummary").innerHTML =
    `пройдено <b style="color:${ok?"var(--green)":"var(--red)"}">${pass}/${results.length}</b> за ${dt} мс; раскройте тест, чтобы увидеть метод и сверки`;
  lastSelfTestReport = buildSelfTestReport(results, pass, dt);
  document.getElementById("selfTestReportBtn").disabled = false;
  showToast(ok ? `Самодиагностика: все ${pass} тестов пройдены` : `Самодиагностика: не пройдено тестов — ${results.length-pass}`);
}
function buildSelfTestReport(results, pass, dt){
  const esc = s=> String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;");
  const now = new Date();
  const sect = results.map((r,i)=>{
    const rows = r.checks.map(c=>`<tr><td>${esc(c.label)}</td><td>${stFmt(c.expected)}</td><td>${stFmt(c.actual)}</td><td>${(typeof c.expected==="number" && c.tol>0)?("±"+stFmt(c.tol)):"—"}</td><td class="${c.pass?"ok":"fail"}">${c.pass?"пройдена":"НЕ пройдена"}</td></tr>`).join("");
    return `<section><h2><span class="${r.failed?"fail":"ok"}">${r.failed?"✘":"✔"}</span> ${i+1}. ${esc(r.name)}</h2>`+
      `<p><b>Цель:</b> ${esc(r.goal)}</p><p><b>Метод:</b> ${esc(r.method)}</p>`+
      (r.error?`<p class="fail"><b>Ошибка выполнения:</b> ${esc(r.error)}</p>`:"")+
      `<table><thead><tr><th>Сверка</th><th>Ожидание</th><th>Получено</th><th>Допуск</th><th>Статус</th></tr></thead><tbody>${rows}</tbody></table></section>`;
  }).join("");
  return `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>Протокол самодиагностики — квадрупольный масс-фильтр</title><style>
body{font-family:'Segoe UI',Arial,sans-serif; margin:40px auto; max-width:900px; padding:0 16px; color:#1c2530; line-height:1.55;}
h1{font-size:22px;} h2{font-size:15px; margin:26px 0 6px;} p{margin:4px 0; font-size:13px;}
table{border-collapse:collapse; font-size:12px; margin-top:8px; width:100%;}
th,td{border:1px solid #c8d0da; padding:5px 9px; text-align:left;}
th{background:#eef1f5;} .ok{color:#177245;} .fail{color:#b3261e;}
.meta{font-size:12px; color:#5a6673; border:1px solid #c8d0da; border-radius:6px; padding:10px 14px; margin:14px 0;}
</style></head><body>
<h1>Протокол самодиагностики расчётного ядра</h1>
<div class="meta">Симулятор «Реактор — квадрупольный масс-фильтр». Дата: ${now.toLocaleString("ru-RU")}. Среда: ${esc(navigator.userAgent)}<br>Итог: <b class="${pass===results.length?"ok":"fail"}">${pass}/${results.length} тестов пройдено</b>, длительность ${dt} мс</div>
${sect}
</body></html>`;
}
function downloadSelfTestReport(){
  if(!lastSelfTestReport){ showToast("Сначала запустите тесты"); return; }
  const blob = new Blob([lastSelfTestReport], {type:"text/html;charset=utf-8"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `quadrex_selftest_${new Date().toISOString().slice(0,19).replace(/[:T]/g,"-")}.html`;
  document.body.appendChild(a); a.click();
  setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 500);
  showToast("HTML-протокол сформирован и скачан");
}

document.getElementById("runSelfTestsBtn").addEventListener("click",runSelfTests);
document.getElementById("selfTestReportBtn").addEventListener("click",downloadSelfTestReport);
