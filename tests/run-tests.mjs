/**
 * Модульные тесты расчётного ядра для Node.js (без браузера).
 * Ядро (src/core/*) не зависит от DOM и исполняется в изолированном vm-контексте
 * с минимальными заглушками браузерного окружения.
 * Геометрия границы Матьё и DOM-зависимые подсистемы покрываются встроенной
 * самодиагностикой в браузере (вкладка «Настройки» -> «Самодиагностика»).
 *
 * Запуск: npm test   (или node tests/run-tests.mjs)
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { modelSources } from "../tools/qa/lib/model-sources.mjs";   // 1.39: assembly.js + файлы узлов src/model3d/units/

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const stubStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const sandbox = {
  console, Math, Date, JSON, performance,
  localStorage: stubStorage,
  navigator: { userAgent: "node-test" },
  setTimeout, clearTimeout,
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

/* Порядок как в index.html. src/ui/periodic-table.js попал сюда (фаза 28) не ради интерфейса:
   118 элементов, готовый список для <select>, формулы и подписи зарядов — это данные и чистые
   функции, и проверять их надо расчётом, а не глазами. То же с src/ui/builder-check.js (фаза 29):
   правила «реакция невозможна» — вход состояние конструктора, выход массив замечаний, ни одного
   обращения к DOM. Оба файла специально не трогают document при загрузке (обращения к document и
   window.addEventListener защищены typeof), а ISOTOPE_TABLE и elementBySymbol им нужны из
   engine.js и periodic-table.js — отсюда порядок. */
for (const p of ["src/core/reaction-db.js", "src/core/engine.js", "src/core/physics.js",
  "src/model3d/assembly-config.js", "src/model3d/scene.js",
  "src/ui/periodic-table.js", "src/ui/builder-check.js"]) {
  vm.runInContext(readFileSync(join(ROOT, p), "utf-8"), sandbox, { filename: p });
}

let passed = 0, failed = 0;
function check(label, expected, actual, tol = 0) {
  const ok = typeof expected === "number" && typeof actual === "number"
    ? Number.isFinite(actual) && Math.abs(actual - expected) <= tol
    : expected === actual;
  if (ok) { passed += 1; console.log(`  \u2714 ${label}`); }
  else {
    failed += 1;
    console.error(`  \u2718 ${label}: ожидалось ${expected}±${tol}, получено ${actual}`);
  }
}
// const/let в vm не становятся свойствами песочницы — читаем символы выражением в контексте
const S = new Proxy({}, { get: (_t, name) => vm.runInContext(String(name), sandbox) });

console.log("1. Интегратор РК4: распад первого порядка A\u2192B (k = 2 с\u207b\u00b9)");
{
  const r = S.integrateRK4Generic([1, 0], 0, 1, ["A", "B"], [{ reactants: { A: 1 }, products: { B: 1 }, k: 2 }], 200, 298.15, null);
  const last = r.y[r.y.length - 1];
  check("[A](1 с) = e\u207b\u00b2", Math.exp(-2), last[0], 1e-4);
  check("[B](1 с) = 1 \u2212 e\u207b\u00b2", 1 - Math.exp(-2), last[1], 1e-4);
}

console.log("2. Сохранение вещества и равновесие A\u21ccB (K = 3)");
{
  const rxns = [
    { reactants: { A: 1 }, products: { B: 1 }, k: 3 },
    { reactants: { B: 1 }, products: { A: 1 }, k: 1 }
];
  const r = S.integrateRK4Generic([1, 0], 0, 10, ["A", "B"], rxns, 400, 298.15, null);
  const last = r.y[r.y.length - 1];
  check("баланс массы A+B", 1, last[0] + last[1], 1e-6);
  check("равновесное B/A", 3, last[1] / last[0], 0.06);
}

console.log("3. Уравнение Аррениуса");
{
  check("k(T_ref) при Eₐ = 50 кДж/моль", 1, S.effectiveK({ k: 1, ea: 50 }, S.REF_TEMPERATURE), 1e-12);
  check("k(340 К) > k(T_ref)", true, S.effectiveK({ k: 1, ea: 50 }, 340) > 1);
  check("стадия без Eₐ температурно-независима", 2.5, S.effectiveK({ k: 2.5 }, 500), 0);
}

console.log("3б. Неявный метод Розенброка (L-устойчивый РК2) для жёстких систем");
{
  // 1. Точность на гладкой линейной задаче: A→B, k = 2 с⁻¹ — 2-й порядок должен
  //    дать ошибку O(h²): при 200 шагах на [0,1] допуск 1e-3.
  const r = vm.runInContext(`
    (() => {
      const order = ["A","B"];
      const rxns = [{ reactants: { A: 1 }, products: { B: 1 }, k: 2 }];
      let y = [1, 0]; const tArr=[0], yArr=[[1,0]];
      let t = 0; const N = 200; const dt = 1/N;
      for(let i=0;i<N;i++){ y = rosenbrockStep(y, t, dt, order, rxns, 298.15, null); t += dt; tArr.push(t); yArr.push(y.slice()); }
      return {t:tArr, y:yArr};
    })()`, sandbox);
  const last = r.y[r.y.length - 1];
  check("Розенброк: [A](1 с) = e⁻² (2-й порядок)", Math.exp(-2), last[0], 1e-3);
  check("Розенброк: [A]+[B] = 1 (сохранение вещества)", 1, last[0] + last[1], 1e-9);

  // 2. L-устойчивость: сверхжёсткая стадия k = 1e5 с⁻¹, шаг dt = 0.05 (λh = 5000).
  //    Явный РК4 на таком шаге взрывается (модуль решения > 1e3), Розенброк обязан
  //    держать решение в физичном коридоре: все значения конечны, |y| ≤ ~1+ε,
  //    продукт монотонно не убывает, реагент экспоненциально гасится.
  const rStiff = vm.runInContext(`
    (() => {
      const order = ["A","B"];
      const rxns = [{ reactants: { A: 1 }, products: { B: 1 }, k: 1e5 }];
      let y = [1, 0]; const out = [[1,0]];
      let t = 0; const N = 20; const dt = 0.05;   // t до 1.0, λ·h = 5000
      for(let i=0;i<N;i++){ y = rosenbrockStep(y, t, dt, order, rxns, 298.15, null); t += dt; out.push(y.slice()); }
      return out;
    })()`, sandbox);
  const flat = rStiff.flat();
  const finite = flat.every(v => Number.isFinite(v));
  const bounded = flat.every(v => Math.abs(v) < 1.001);
  // жёсткая мода обязана затухать (|A| строго убывает от шага к шагу по модулю)
  const decays = rStiff.every((row, i) => i === 0 || Math.abs(row[0]) < Math.abs(rStiff[i-1][0]));
  check("Розенброк: жёсткий распад ограничен при λh = 5000", true, finite && bounded);
  check("Розенброк: жёсткая мода монотонно гасится (L-устойчивость)", true, decays);
  check("Розенброк: жёсткая мода погашена, |[A]| < 1e-30", true, Math.abs(rStiff[rStiff.length-1][0]) < 1e-30);

  // 3. Явный РК4 на том же шаге теряет коридор физичности — контраст, ради которого
  //    метод добавлен (без защиты зажима решение уходило бы в 10²⁵).
  const r4 = vm.runInContext(`
    (() => {
      const order = ["A","B"];
      const rxns = [{ reactants: { A: 1 }, products: { B: 1 }, k: 1e5 }];
      let y = [1, 0];
      const dt = 0.05;
      for(let i=0;i<20;i++){ y = rk4Step(y, 0, dt, order, rxns, 298.15, null); }
      return y;
    })()`, sandbox);
  check("РК4 на том же шаге теряет физичность (контроль контраста)", true,
    !r4.every(v => Number.isFinite(v) && Math.abs(v) < 1.001));

  // 4. Интеграция в движок: runReactorGeneric на жёсткой системе обязан завершиться
  //    конечным решением и пометить метод "rosenbrock".
  const sysStiff = {
    species: { A: { mass: 50, charge: 1, role: "reactant" }, B: { mass: 50, charge: 1, role: "product" } },
    reactions: [ { reactants: { A: 1 }, products: { B: 1 }, k: 5e4 } ]
  };
  const res = vm.runInContext(`
    runReactorGeneric(${JSON.stringify(sysStiff)}, { A: 1, B: 0 }, 1.0, null, "A", 0, 298.15, false, 0)`,
    sandbox);
  const lastVals = Object.keys(res.y).map(k => res.y[k][res.y[k].length - 1]);
  check("runReactorGeneric: жёсткая система даёт конечное решение", true,
    lastVals.every(v => Number.isFinite(v) && v >= 0 && v < 1e6));
  check("runReactorGeneric: равновесие жёсткого распада [A]→0, [B]→1", true,
    lastVals[0] < 1e-6 && Math.abs(lastVals[1] - 1) < 1e-3);
  check("runReactorGeneric: метод помечен как rosenbrock", "rosenbrock", res.method);
}

console.log("4. Изотопное распределение Cl\u2082");
{
  const pat = S.isotopePattern({ Cl: 2 }, 1);
  check("число линий M/M+2/M+4", 3, pat.length, 0);
  check("сумма интенсивностей", 1, pat.reduce((s, p) => s + p.ab, 0), 1e-6);
  check("отношение M/(M+4) \u2248 9,77", 9.77, pat[0].ab / pat[2].ab, 0.5);
  check("шаг M \u2192 M+2 по m/z", 2, pat[1].dmz - pat[0].dmz, 0.05);
}

console.log("5. Обратимость рабочей точки V \u2194 q (СИ)");
{
  const m = 100, q = 0.706, r0mm = 4, f = S.RF_FREQ_HZ;
  const V = S.quadOperatingPoint(m, 0.2, q, r0mm, f).V;
  const w = 2 * Math.PI * f;
  const qBack = (4 * S.ECHARGE * V) / (m * S.AMU_KG * w * w * (r0mm * 1e-3) ** 2);
  check("восстановленный q", q, qBack, 1e-9);
}

console.log("6. Теоретический предел разрешения M = n\u00b2/12,25");
check("M(n = 35) = 100", 100, S.theoreticalResolutionLimit(35), 1e-9);

console.log("7. Кинематика пролёта: n \u221d \u221am");
{
  const n10 = S.rfCyclesInFilter(10, 5, 140, S.RF_FREQ_HZ);
  const n100 = S.rfCyclesInFilter(100, 5, 140, S.RF_FREQ_HZ);
  check("n(10 а.е.м.) > 0", true, n10 > 0);
  check("n(100)/n(10) = \u221a10", Math.sqrt(10), n100 / n10, 0.02);
}

console.log("8. Вакуумная модель: пропускание T = e\u207b\u1d3a");
{
  const t1 = S.computeVacuumEffects(1e-6, 30).transmission;
  const t2 = S.computeVacuumEffects(1e-3, 30).transmission;
  check("T(10\u207b\u2076 Торр) \u2208 (0;1]", true, t1 > 0 && t1 <= 1);
  check("T(10\u207b\u00b3) < T(10\u207b\u2076) — монотонность по давлению", true, t2 > 0 && t2 < t1);
}

console.log("9. Граница первой зоны устойчивости Матьё");
{
  check("a(q = 0,70600) = вершина зоны", S.MATHIEU_APEX_A, S.mathieuZoneBoundary(S.MATHIEU_APEX_Q), 0.005);
  check("a(0) = 0", 0, S.mathieuZoneBoundary(0), 0);
  check("сужение зоны к q = 0,9", true, S.mathieuZoneBoundary(0.9) < S.mathieuZoneBoundary(S.MATHIEU_APEX_Q));
}

console.log("10. Целостность базы химических систем");
{
  const db = S.REACTION_DB;
  const systems = Object.keys(db);
  check("в базе не менее 3 систем", true, systems.length >= 3);
  let refsOk = true, valsOk = true, initOk = true;
  for (const id of systems){
    const sys = db[id];
    for (const rxn of sys.reactions){
      for (const s of [...Object.keys(rxn.reactants), ...Object.keys(rxn.products)])
        if (!(s in sys.species)) refsOk = false;
      if (!(rxn.k > 0) || rxn.ea < 0) valsOk = false;
    }
    for (const s of Object.keys(sys.default_init)) if (!(s in sys.species)) initOk = false;
    for (const sp of Object.values(sys.species)) if (!(sp.mass > 0)) valsOk = false;
  }
  check("реакции ссылаются только на объявленные частицы", true, refsOk);
  check("k > 0, Eₐ ≥ 0, массы > 0", true, valsOk);
  check("начальные условия ссылаются на существующие частицы", true, initOk);
}

console.log("11. Статические проверки v1.4.0 (разрез/разнесение, настройки, i18n; импорт моделей убран в 1.37)");
{
  const html = readFileSync(join(ROOT, "index.html"), "utf-8");
  check("index.html: разрез и разнесение (p_cutOn/p_cut/p_explode)", true,
    html.includes('id="p_cutOn"') && html.includes('id="p_cut"') && html.includes('id="p_explode"'));
  check("index.html: экспорт/импорт настроек и выбор языка", true,
    !html.includes('id="exportSettingsBtn"') && !html.includes('id="importSettingsFile"') && html.includes('id="p_lang"'));
  check("index.html: высота разреза задаётся в миллиметрах (1.37)", true, html.includes("Высота секущей плоскости, мм"));

  const i18nSandbox = { console, JSON, Object, localStorage: stubStorage,
    document: { readyState: "loading", addEventListener: () => {}, getElementById: () => null,
      documentElement: { setAttribute: () => {} } } };
  i18nSandbox.window = i18nSandbox; i18nSandbox.globalThis = i18nSandbox;
  vm.createContext(i18nSandbox);
  vm.runInContext(readFileSync(join(ROOT, "src/ui/i18n.js"), "utf-8"), i18nSandbox, { filename: "src/ui/i18n.js" });
  const dictSize = i18nSandbox.I18N ? Object.keys(i18nSandbox.I18N.dict).length : 0;
  check("i18n: словарь RU→EN содержит не менее 120 строк", true, dictSize >= 120);

  const asm = modelSources(ROOT);
  check("1.37: импорт 3D-модели убран — нет парсера и его подключения", true,
    !existsSync(join(ROOT, "src/model3d/obj-parser.js")) && !html.includes("obj-parser.js") && !html.includes('id="objDropzone"'));
  check("1.37: в сцене нет веток переноса и выделения импортированных моделей", true,
    !/importedMesh|isObjDrag|objGrabAllowed|wouldCollide/.test(asm));
}

console.log("12. Фаза 23: релятивистский пролёт, лестница энергий, вырождение в ионопровод");
{
  // Ladder: 50 steps of 1 eV + 4 (60...90 eV) + 6 decades x 12 mantissas + 8 (100...500 MeV) = 134.
  check("лестница энергий: 134 ступени", 134, S.ION_ENERGY_LADDER.length);
  check("нижняя ступень — 1 эВ", 1, S.ION_ENERGY_LADDER[0]);
  check("верхняя ступень — 500 МэВ", 5e8, S.ION_ENERGY_LADDER[133]);
  check("штатные 10 эВ — ступень 9", 9, S.ION_ENERGY_DEFAULT_INDEX);
  check("миграция сеанса: 10 эВ → ступень 9", 9, S.ionEnergyIndex(10));
  check("миграция сеанса: 50 эВ → ступень 49", 49, S.ionEnergyIndex(50));
  check("индекс за краем шкалы прижимается к 500 МэВ", 5e8, S.ionEnergyAtIndex(999));

  // Relativity: delta = T/(mc^2) = 500 MeV / (12 x 931.49410372 MeV) = 0.0447310;
  // beta = sqrt(delta(delta+2))/(1+delta) = 0.289480, classical sqrt(2 delta) = 0.299102,
  // i.e. 3.32 % higher - exactly the figure quoted in index.html and CHANGELOG.
  const bC = S.ionBeta(12, 5e8);
  const dC = 5e8 / (12 * S.AMU_MEV * 1e6);
  check("β(¹²C⁺, 500 МэВ) = 0,2895", 0.289480, bC, 2e-4);
  check("классическая формула завышает β на 3,3 %", 0.0332, Math.sqrt(2 * dC) / bC - 1, 5e-4);
  // At eV energies the relativistic branch must reproduce sqrt(2E/m) to the last digits.
  const vClAu = Math.sqrt(2 * 10 * S.ECHARGE / (197 * S.AMU_KG));
  check("10 эВ (Au⁺): релятивистская скорость = классической", 1, S.ionAxialSpeed(197, 10) / vClAu, 1e-8);

  // Guide mode: n = 3.5 gives M = 1.00 exactly (mass m is no longer told apart from 2m).
  // v_z = f L / 3.5 = 48000 m/s => E = m v^2 / 2 = 143.276 eV for 12 amu and 2352.11 eV for
  // 197 amu - the two thresholds quoted in the docs (index.html, group-desc of the energy slider).
  check("предел M(3,5) = 1,00", 1, S.theoreticalResolutionLimit(S.N_FILTER_MIN), 1e-12);
  check("порог ионопровода у ¹²C⁺ — 143,3 эВ", 3.5, S.rfCyclesInFilter(12, 143.276, 140, S.RF_FREQ_HZ), 0.002);
  check("порог ионопровода у Au⁺ — 2,35 кэВ", 3.5, S.rfCyclesInFilter(197, 2352.11, 140, S.RF_FREQ_HZ), 0.002);
  check("500 МэВ — режим ионопровода", true, S.rfCyclesInFilter(12, 5e8, 140, S.RF_FREQ_HZ) < S.N_FILTER_MIN);
  check("полка ионопровода перекрывает всю ось m/z", true,
    S.GUIDE_MODE_PLATEAU.every(p => p.t === 1)
    && S.GUIDE_MODE_PLATEAU[S.GUIDE_MODE_PLATEAU.length - 1].m >= 1e9);

  check("подпись верхней ступени", "500 МэВ", S.formatIonEnergy(5e8));
  check("подпись 1500 эВ", "1.5 кэВ", S.formatIonEnergy(1500));
  check("подпись 25 эВ без дробной части", "25 эВ", S.formatIonEnergy(25));
  check("формат n: 1520,4 → 1520", "1520", S.formatCycles(1520.4));
  check("формат n: 0,0030033 → 0.0030", "0.0030", S.formatCycles(0.0030033));
  /* Разделение сборного прогона (фаза 24). Проверяем три вещи: пять новых систем на месте,
     старый ключ six_element_ionization убран целиком (иначе в списке остался бы забракованный
     прогон), и ни в одной системе базы частиц не больше, чем цветов в PALETTE — при переполнении
     buildSidebarForSystem берёт цвета по кругу (PALETTE[i % PALETTE.length]) и две кривые на
     графике кинетики становятся одного цвета. Последние две проверки держат смысл системы
     Cu + TiO₂: зазор между линиями и требуемое для их разделения разрешение M = m/Δm. */
  ["fe_ionization", "n2_ionization", "c_ionization", "au_ionization", "cu_tio2_overlap"]
    .forEach(k => check(`система ${k} в базе`, true, k in S.REACTION_DB));
  check("сборный прогон шести веществ убран", false, "six_element_ionization" in S.REACTION_DB);
  const tooWide = Object.keys(S.REACTION_DB)
    .filter(k => Object.keys(S.REACTION_DB[k].species).length > S.PALETTE.length);
  check("частиц в системе не больше цветов палитры", "", tooWide.join(", "));
  const scan = S.scanSpectrumGeneric(S.REACTION_DB.cu_tio2_overlap, {"Cu+":1,"TiO+":1}, .98, {}, 80, null, {ionEnergyEV:5e8});
  const copper = scan.ions.find(ion => ion.name === "Cu+");
  const oxide = scan.ions.find(ion => ion.name === "TiO+");
  const ti47 = oxide.iso.find(line => Math.abs(oxide.mz + line.dmz - 62.946125) < 1e-6);
  const gap = oxide.mz + ti47.dmz - copper.mz;
  check("⁶³Cu⁺, m/z", 62.92904914, copper.mz, 1e-7);
  check("⁴⁸Ti¹⁶O⁺, m/z", 63.94230802, oxide.mz, 1e-7);
  check("доля ⁴⁷Ti¹⁶O⁺", .0744 * .99757, ti47.ab, 1e-10);
  check("⁴⁷Ti¹⁶O⁺ − ⁶³Cu⁺, m/z", .01707569, gap, 1e-7);
  check("m/Δm оксидного наложения", 3685.3, copper.mz / gap, 0.05);
  check("¹⁴N₂⁺, m/z", 28.00559943, S.mzOf(S.REACTION_DB.n2_ionization.species["N2+"]), 1e-7);
}

// --- 1.37: импорт 3D-моделей убран — в стилях не осталось зоны загрузки и значка поворота модели ---
{
  const css = readFileSync(join(ROOT, "assets/css/styles.css"), "utf8");
  check("1.37: стилей зоны загрузки и значка поворота модели нет", false, /\.dropzone|\.import-status|viz3d-rotate-cursor/.test(css));
}

// --- Полнота локализации: все кириллические тексты/атрибуты index.html переводятся движком ---
{
  const htmlSrc = readFileSync(join(ROOT, "index.html"), "utf8");
  const dictSrc = readFileSync(join(ROOT, "src/ui/i18n.js"), "utf8")
    + readFileSync(join(ROOT, "src/ui/i18n-docs.js"), "utf8");
  const keys = new Set();
  for (const m of dictSrc.matchAll(/"((?:[^"\\]|\\.)*)"\s*:\s*"(?:[^"\\]|\\.)*"/g)) {
    keys.add(m[1].replace(/\\"/g, '"'));
  }
  // Словарных ключей мало для полной картины: у движка есть второй механизм — подстановка
  // фрагментов (SUBST) и правила единиц (UNIT_RX). Подписи с подставленным числом («10 эВ»
  // в спане ползунка) ключом быть не могут: в рантайме там «2,35 кэВ» или «500 МэВ».
  // Поэтому текстовые узлы прогоняем через настоящий I18N.t в песочнице и требуем, чтобы
  // кириллицы не осталось. Порядок загрузки повторяет index.html: i18n-docs → extra2 → i18n
  // (MAP и SUBST_ALL собираются в момент загрузки i18n.js из уже готовых window.__I18N_*).
  const trBox = { console, JSON, Object, localStorage: stubStorage,
    document: { readyState: "loading", addEventListener: () => {}, getElementById: () => null,
      documentElement: { setAttribute: () => {} } } };
  trBox.window = trBox; trBox.globalThis = trBox;
  vm.createContext(trBox);
  for (const f of ["src/ui/i18n-docs.js", "src/ui/i18n-extra2.js", "src/ui/i18n.js"]) {
    vm.runInContext(readFileSync(join(ROOT, f), "utf8"), trBox, { filename: f });
  }
  trBox.I18N.apply("en");
  const tr = (s) => { try { return trBox.I18N.t(s); } catch (e) { return String(s); } };
  const hasRu = (s) => /[Ѐ-ӿ]/.test(s);
  check("i18n: единица в динамической подписи (10 эВ)", "10 eV", tr("10 эВ"));
  check("i18n: сообщение о режиме ионопровода переведено целиком", false,
    hasRu(tr("Режим ионопровода при E = 500 МэВ")));
  const normKey = (s) => s.replace(/\s+/g, " ").trim();
  const unesc = (s) => s
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_m, d) => String.fromCharCode(+d))
    .replace(/&amp;/g, "&");
  const body = htmlSrc
    .replace(/<!--[\s\S]*?-->/gi, "")                                   // HTML-комментарии: не интерфейс
    .replace(/<script\b[\s\S]*?<\/script>/gi, "<script><\/script>")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "<style></style>");
  const missing = [];
  // Text node: covered by a dictionary key OR finished off by SUBST fragments / UNIT_RX units.
  for (const m of body.matchAll(/>([^<>]+)</g)) {
    const k = normKey(unesc(m[1]));
    if (k && hasRu(k) && !keys.has(k) && hasRu(tr(k))) missing.push(k);
  }
  // Attributes: the engine translates them through lookup() only, without UNIT_RX - a key is required.
  for (const m of body.matchAll(/(placeholder|title|aria-label|data-tooltip|value|alt)="([^"]+)"/g)) {
    const k = normKey(unesc(m[2]));
    if (hasRu(k) && !keys.has(k)) missing.push(k);
  }
  if (missing.length) console.log("  Непереведено:", missing.slice(0, 5).join(" | "));
  check("Локализация: непереведённых строк интерфейса", 0, missing.length);

  /* Разметку сайдбара и конструктора строит JS шаблонными литералами, поэтому в index.html
     её нет и до фазы 24 она не проверялась ВООБЩЕ — так и жили русские title у двух кнопок
     списка сохранённых систем («Открыть эту систему», «Удалить систему»): ключей к ним не
     было ни в одном словаре, а движок для атрибутов применяет только lookup(), без
     фрагментов SUBST и правил UNIT_RX. Отсюда и разделение ниже: тексту достаточно любого
     пути перевода (ключ ИЛИ фрагменты), атрибуту нужен именно ключ.
     Регулярки намеренно узкие: кандидатом считается только СТАТИЧЕСКАЯ разметка внутри ОДНОЙ
     строки файла — класс [^<>{}$`\n] обрывает совпадение на подстановке ${...}, на границе
     литерала и на переводе строки. Перевод строки исключён не для красоты: без него в
     кандидаты попадает сам JS — стрелка `=>` даёт открывающий «>», а сравнение `length<`
     на следующей строке закрывающий «<», и между ними оказывается русский комментарий
     (проверено: три таких ложных совпадения в reaction-builder.js). Цена — узел с
     переносом внутри («Скорость k =», «Eₐ, кДж/моль =») не проверяется; оба и так лежат
     точными ключами в i18n-extra2.js.
     Смеси вида «Fe (доля)» здесь тоже не проверяются: в рантайме на месте подстановки стоит
     имя частицы, ключом такая строка быть не может, её добивают фрагменты — и проверить это,
     не запуская браузер, можно только гаданием, что дало бы ложные падения на пустом месте.
     keysAll = ключи из keys плюс ключи i18n-extra2.js, декодированные из \uXXXX: этот
     словарь хранит кириллицу эскейпами, поэтому обычный разбор его записи не видит. */
  const deEsc = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_m, h) => String.fromCharCode(parseInt(h, 16)));
  const keysAll = new Set(keys);
  {
    const extraSrc = readFileSync(join(ROOT, "src/ui/i18n-extra2.js"), "utf8");
    for (const m of extraSrc.matchAll(/"((?:[^"\\]|\\.)*)"\s*:\s*"(?:[^"\\]|\\.)*"/g)) {
      keysAll.add(normKey(deEsc(m[1]).replace(/\\"/g, '"')));
    }
  }
  const missingJs = [];
  for (const f of ["src/ui/slider-bindings.js", "src/ui/reaction-builder.js"]) {
    const src = readFileSync(join(ROOT, f), "utf8");
    for (const m of src.matchAll(/>([^<>{}$`\n]*[А-Яа-яЁё][^<>{}$`\n]*)</g)) {
      const k = normKey(unesc(m[1]));
      if (!keysAll.has(k) && hasRu(tr(k))) missingJs.push(`${f}: ${k}`);
    }
    for (const m of src.matchAll(/(placeholder|title|aria-label|data-tooltip|alt)="([^"$]*[А-Яа-яЁё][^"$]*)"/g)) {
      const k = normKey(unesc(m[2]));
      if (!keysAll.has(k)) missingJs.push(`${f}: ${k}`);
    }
  }
  if (missingJs.length) console.log("  Непереведено (разметка из JS):", missingJs.slice(0, 5).join(" | "));
  check("Локализация: непереведённых строк в разметке, собираемой JS", 0, missingJs.length);
}

console.log("13. Оболочка страницы: порядок подключения, вкладки, верхнеуровневые ссылки");
/* Раздел появился после жалобы «после твоих правок все вкладки не работают». Причина такого
   отказа никогда не видна в диффе: двадцать один классический скрипт живут в ОДНОЙ области
   имён и в одном документе, поэтому страницу убивает не опечатка в разметке вкладок, а
   (1) блокирующий разбор документа тег в head, (2) обращение на верхнем уровне к id, которого
   в разметке уже нет, (3) второе объявление того же имени const в другом файле — браузер даёт
   всем классическим скриптам ОДНУ лексическую область, поэтому это SyntaxError, гасящий
   файл-нарушитель целиком (в dist каждый файл тоже остаётся отдельным тегом script, но область
   имён у них общая, так что опасность та же). Ни одна из трёх причин не требует браузера для
   обнаружения: достаточно прочитать index.html и файлы src как текст. Проверки ниже — именно
   про это, а не про поведение интерфейса. Разбор файлов настоящим компилятором — в разделе 14. */
{
  const html = readFileSync(join(ROOT, "index.html"), "utf8");
  const headEnd = html.indexOf("</head>");
  const tags = [...html.matchAll(/<script src="(src\/[^"]+)"><\/script>/g)];
  const order = tags.map((m) => m[1]);
  const headScripts = tags.filter((m) => m.index < headEnd).map((m) => m[1]);
  const bodyScripts = tags.filter((m) => m.index > headEnd).map((m) => m[1]);
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const srcOf = (p) => readFileSync(join(ROOT, p), "utf8");

  check("Оболочка: все подключённые файлы src существуют", 0,
    order.filter((p) => !existsSync(join(ROOT, p))).length);
  /* В head допустимы только два файла, и оба обязаны работать до появления разметки: тема
     (иначе первый кадр мигает светлым) и перехват ошибок (иначе сбой самого раннего скрипта
     останется невидимым). Всё остальное в head отодвигает появление интерфейса. */
  check("Оболочка: в head ровно загрузчик темы и перехват ошибок",
    "src/boot/theme-boot.js,src/boot/error-guard.js", headScripts.join(","));
  check("Оболочка: первым в теле подключён переключатель вкладок",
    "src/ui/tabs.js", bodyScripts[0]);
  /* document.write из встроенного скрипта ОСТАНАВЛИВАЕТ разбор документа до ответа сети:
     именно так пустел весь интерфейс, когда подстраховка библиотек стояла в head. Ищем в коде,
     а не в тексте: в комментариях этот запрет как раз объясняется словами. */
  const code = html.replace(/<!--[\s\S]*?-->/g, "");
  check("Оболочка: document.write не используется", false, /document\.write/.test(code));
  const mThree = html.indexOf("<!-- vendor:THREE -->");
  const mXlsx = html.indexOf("<!-- vendor:XLSX -->");
  check("Сборка: маркеры vendor на месте (контракт tools/build.mjs)", true,
    mThree > 0 && mXlsx > 0 &&
    html.includes("<!-- /vendor:THREE -->") && html.includes("<!-- /vendor:XLSX -->"));
  check("Оболочка: библиотеки подключены после всех файлов src", true,
    mThree > tags[tags.length - 1].index && mXlsx > tags[tags.length - 1].index);

  const pages = [...html.matchAll(/data-page="([^"]+)"/g)].map((m) => m[1]);
  check("Вкладки: пять кнопок", 5, pages.length);
  check("Вкладки: у каждой кнопки есть своя страница", 0, pages.filter((p) => !ids.has(p)).length);
  check("Вкладки: число страниц равно числу кнопок",
    pages.length, (html.match(/class="page[ "]/g) || []).length);
  const tabsSrc = srcOf("src/ui/tabs.js");
  check("Вкладки: переключатель живёт в src/ui/tabs.js", true,
    /querySelectorAll\("\.tab-btn"\)/.test(tabsSrc));
  check("Вкладки: переключатель не вернулся в reaction-builder.js", false,
    /querySelectorAll\("\.tab-btn"\)/.test(srcOf("src/ui/reaction-builder.js")));
  /* Модуль вкладок не имеет права зависеть ни от $ (объявлен в конце flow-diagram.js), ни от
     чего-либо ещё: он подключается первым и должен переживать поломку любого другого файла. */
  check("Вкладки: модуль не пользуется $ из flow-diagram.js", false, /[^\w.]\$\(/.test(tabsSrc));
  check("Вкладки: переключение доступно из кода (switchTab)", true,
    /window\.switchTab\s*=/.test(tabsSrc));
  /* Один проход по всем файлам src. Собираем: верхнеуровневые объявления (все файлы делят одну
     область имён, и второе объявление того же имени гасит файл-нарушитель целиком), обращения
     к id в нулевой колонке (они выполняются в момент разбора файла, поэтому переименованный в
     разметке id обрывает файл целиком) и запрещённую в сборке последовательность. Шаблон видит
     только нулевую колонку — вложенные блоки закрывает компилятором раздел 14. */
  const declaredIn = new Map();
  const dupes = [];
  const badClose = [];
  const usedIds = new Map();
  const needsDollar = [];
  order.forEach((p) => {
    const text = srcOf(p);
    if (text.includes("</scr" + "ipt")) badClose.push(p);
    for (const m of text.matchAll(/^(?:const|let|class)\s+([A-Za-z_$][\w$]*)/gm)) {
      const prev = declaredIn.get(m[1]);
      if (prev && prev !== p) dupes.push(`${m[1]}: ${prev} и ${p}`);
      else declaredIn.set(m[1], p);
    }
    for (const m of text.matchAll(/^(?:\$|document\.getElementById)\("([^"]+)"\)/gm)) {
      if (!usedIds.has(m[1])) usedIds.set(m[1], p);
    }
    if (/^\$\(/m.test(text)) needsDollar.push(p);
  });
  check("Область имён: повторных объявлений const/let/class между файлами нет", 0, dupes.length);
  if (dupes.length) console.log("   " + dupes.join("; "));
  check("Сборка: запрещённой последовательности закрытия тега в файлах src нет", 0, badClose.length);
  const lostIds = [...usedIds.keys()].filter((id) => !ids.has(id));
  check("Оболочка: все id, к которым обращаются при загрузке, есть в разметке", 0, lostIds.length);
  if (lostIds.length) console.log("   " + lostIds.map((id) => `${id} (${usedIds.get(id)})`).join("; "));
  const dollarAt = order.indexOf("src/ui/flow-diagram.js");
  check("Оболочка: $ объявлен раньше всех, кто им пользуется при загрузке", 0,
    needsDollar.filter((p) => order.indexOf(p) < dollarAt).length);
  /* Запуск приложения обязан идти по шагам. Раньше четыре вызова стояли одной строкой в
     обработчике load: падение первого из них оставляло пустой сайдбар и ни одного слова на
     экране. Плюс подстраховка по таймеру — load ждёт КАЖДЫЙ файл, включая зависший запрос к
     сети, и без таймера приложение может остаться разобранным, но незаполненным. */
  const bootSrc = srcOf("src/boot/startup.js");
  check("Запуск: шаги выполняются по отдельности, сбой одного не гасит остальные", true,
    /steps\.forEach/.test(bootSrc) && /try\{ fn\(\); \}/.test(bootSrc));
  check("Запуск: повторный вход защищён флагом", true, /let booted = false/.test(bootSrc));
  check("Запуск: есть подстраховка по таймеру, если load не наступит", true,
    /setTimeout\(boot, 1500\)/.test(bootSrc));
  /* Полоса ошибок печатает внешний текст (сообщение движка, путь к файлу), поэтому только DOM
     API. И слушатель обязан стоять в режиме перехвата: ошибки загрузки файлов не всплывают. */
  const guardSrc = srcOf("src/boot/error-guard.js");
  check("Перехват ошибок: разметка не собирается через innerHTML", false,
    /\.innerHTML\s*=/.test(guardSrc));
  check("Перехват ошибок: слушатель в режиме перехвата (иначе 404 файлов не видно)", true,
    /addEventListener\("error"[\s\S]*?\}, true\)/.test(guardSrc));
}

console.log("14. Разбор файлов: компиляция каждого src, компиляция склейки, маркеры конца");
/* Зачем нужен ещё один раздел. Раздел 13 сравнивает объявления НУЛЕВОЙ КОЛОНКИ — и ровно
   поэтому пропустил дефект, из-за которого приложение перестало собираться: в файле
   src/ui/flow-diagram.js внутри одного блока (тело outs.forEach) дважды стоял const d, оба
   с отступом. Второе объявление того же имени в одной области видимости — это SyntaxError,
   а SyntaxError отменяет ФАЙЛ ЦЕЛИКОМ: последней строкой flow-diagram.js объявлен $, и без
   него молча умирал каждый файл, вызывающий $(...) на верхнем уровне (шесть строк
   «Script error.» в полосе). Текстовым шаблоном такое не ищется — нужен настоящий разбор.
   node --check в этом окружении недоступен, его роль исполняет new vm.Script(текст):
   конструктор КОМПИЛИРУЕТ код, но не исполняет, поэтому ни DOM, ни заглушки не нужны.
   Вторая проверка — компиляция всех файлов, склеенных в порядке подключения: браузер даёт
   классическим скриптам одну общую лексическую область, поэтому второе объявление того же
   имени const/let/class уже в ДРУГОМ файле тоже гасит файл-нарушитель целиком.
   Третья — маркеры конца файла: на них держится доклад полосы «не доехал до конца: <файл>»,
   единственный способ узнать имя виновника при запуске из файла (file://). */
{
  const html = readFileSync(join(ROOT, "index.html"), "utf8");
  const order = [...html.matchAll(/<script src="(src\/[^"]+)"><\/script>/g)].map((m) => m[1]);
  const texts = new Map(order.map((p) => [p, readFileSync(join(ROOT, p), "utf8")]));

  const broken = [];
  for (const p of order) {
    try { new vm.Script(texts.get(p), { filename: p }); }
    catch (e) { broken.push(`${p}: ${e.message}`); }
  }
  if (broken.length) console.log("   " + broken.join("\n   "));
  check("Разбор: каждый файл src компилируется по отдельности", 0, broken.length);

  let glued = "";
  try {
    new vm.Script(order.map((p) => `/* ${p} */\n${texts.get(p)}`).join("\n;\n"),
      { filename: "склейка src в порядке подключения" });
  } catch (e) { glued = e.message; }
  if (glued) console.log("   склейка: " + glued);
  check("Разбор: склейка в порядке подключения компилируется (общая область имён)", "", glued);

  /* Одноимённые верхнеуровневые function — не ошибка разбора, а тихая подмена: побеждает
     последняя загруженная. Для одной области имён на все файлы это такой же дефект. */
  const fnIn = new Map(), fnDupes = [];
  for (const p of order) {
    for (const m of texts.get(p).matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm)) {
      const prev = fnIn.get(m[1]);
      if (prev && prev !== p) fnDupes.push(`${m[1]}: ${prev} и ${p}`);
      else fnIn.set(m[1], p);
    }
  }
  if (fnDupes.length) console.log("   " + fnDupes.join("; "));
  check("Область имён: одноимённых верхнеуровневых function между файлами нет", 0, fnDupes.length);

  /* Маркер конца файла: window.__QX_DONE …concat("свой путь"). Он обязан быть ПОСЛЕДНЕЙ
     строкой (иначе не докажет, что файл доехал до конца) и обязан называть СВОЙ путь —
     скопированный из соседнего файла маркер отчитался бы за чужую работу. */
  const MARK = /window\.__QX_DONE\s*=\s*\(window\.__QX_DONE\s*\|\|\s*\[\]\)\.concat\("([^"]+)"\);?\s*$/;
  const GUARD = "src/boot/error-guard.js";
  const noMark = [], wrongMark = [];
  for (const p of order) {
    if (p === GUARD) continue;
    const m = MARK.exec(texts.get(p).trimEnd());
    if (!m) noMark.push(p);
    else if (m[1] !== p) wrongMark.push(`${p} → ${m[1]}`);
  }
  if (noMark.length) console.log("   без маркера: " + noMark.join(", "));
  if (wrongMark.length) console.log("   чужой путь в маркере: " + wrongMark.join(", "));
  check("Маркеры: каждый файл src заканчивается отметкой __QX_DONE", 0, noMark.length);
  check("Маркеры: отметка называет собственный путь файла", 0, wrongMark.length);
  check("Маркеры: у самого перехватчика ошибок отметки нет (он и докладывает)", false,
    MARK.test(texts.get(GUARD).trimEnd()));
  check("Перехват ошибок: сверка маркеров выполняется", true,
    /__QX_DONE/.test(texts.get(GUARD)) && /не доехал до конца/.test(texts.get(GUARD)));

  /* Файл, забытый в index.html, не подключается ни в модульной версии, ни в dist: он просто
     мёртв, а отсутствие его функций проявится в браузере как «кнопка не работает». */
  const onDisk = [];
  (function walk(dir, rel) {
    for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(dir, e.name), `${rel}${e.name}/`);
      else if (e.name.endsWith(".js")) onDisk.push(rel + e.name);
    }
  })("src", "src/");
  const orphans = onDisk.filter((p) => !order.includes(p));
  if (orphans.length) console.log("   не подключены: " + orphans.join(", "));
  check("Оболочка: в src нет файлов, забытых при подключении", 0, orphans.length);

  /* Тот же барьер обязан стоять в сборке: тесты можно не запустить, а npm run build выпустил бы
     dist с мёртвым файлом внутри и без единого предупреждения. И dist должен знать список
     ожидаемых файлов: после инлайна тегов script[src] в документе не остаётся. */
  const buildSrc = readFileSync(join(ROOT, "tools/build.mjs"), "utf8");
  check("Сборка: барьер разбора стоит и в tools/build.mjs", true, /new vm\.Script/.test(buildSrc));
  check("Сборка: в dist кладётся список ожидаемых файлов __QX_EXPECTED", true,
    /__QX_EXPECTED/.test(buildSrc));
}

console.log("15. Настройки реакции: выбранное значение доходит до расчёта");
/* Раздел появился после жалобы «время прохождения такое ощущение что не выставляется».
   Ядро в ней не виновато — виновата разметка. Браузер молча правит присвоенное ползунку
   число: значение вне min…max зажимается до границы, а значение не на сетке min + n·step
   притягивается к ближайшему шагу. До фазы 27 у #tmax стояли max="0.3" и step="0.005",
   поэтому система эстерификации с t_max_default = 4,0 с считалась за 0,3 с, а введённые
   вручную 0,012 с превращались в 0,010 с. Ошибки при этом не возникало ни одной: в поле
   стояло одно число, в расчёт уходило другое.
   Второй источник той же жалобы — ядро: runReactorGeneric считает извлечение выполненным
   только при 0 < extractTime < tMax, иначе интегрирует БЕЗ отбора и возвращает snapshot = null,
   а журнал до фазы 27 всё равно писал «Извлечено квадруполем». Поэтому проверяются три
   договора: разметка (значения по умолчанию применимы как есть), ядро (окно отбора именно
   такое) и код (невыполненное извлечение видно человеку, а не молчит). */
{
  const html = readFileSync(join(ROOT, "index.html"), "utf8");
  const ranges = new Map();
  for (const m of html.matchAll(/<input\s+type="range"([^>]*)>/g)) {
    const at = (n) => { const r = new RegExp(`\\b${n}="([^"]*)"`).exec(m[1]); return r ? r[1] : null; };
    const id = at("id");
    if (id) ranges.set(id, { min: at("min"), max: at("max"), step: at("step"), value: at("value"),
      expand: /\bdata-expand\b/.test(m[1]) });
  }
  check("Разметка: ползунки панели найдены", true, ranges.size >= 12);

  /* Значение по умолчанию, которое браузер обязан исправить при загрузке, — это уже дефект:
     человек видит в поле одно число, а расчёт получает другое. Проверяем оба правила
     санитайзера сразу по всем ползункам страницы. */
  const offRange = [], offGrid = [];
  for (const [id, r] of ranges) {
    const v = +r.value, mn = +r.min, mx = +r.max;
    if (!(v >= mn && v <= mx)) offRange.push(`${id}: ${r.value} вне ${r.min}…${r.max}`);
    if (r.step && r.step !== "any") {
      const k = (v - mn) / +r.step;
      if (Math.abs(k - Math.round(k)) > 1e-6) offGrid.push(`${id}: ${r.value} не на сетке ${r.min}+n·${r.step}`);
    }
  }
  if (offRange.length) console.log("   " + offRange.join("; "));
  if (offGrid.length) console.log("   " + offGrid.join("; "));
  check("Разметка: значение по умолчанию каждого ползунка лежит в его диапазоне", 0, offRange.length);
  check("Разметка: значение по умолчанию каждого ползунка стоит на сетке min + n·step", 0, offGrid.length);

  const tmax = ranges.get("tmax"), text_ = ranges.get("text"), dur = ranges.get("extractDuration");
  check("Время реакции: шаг ползунка не грубее 0,001 с", true, +tmax.step <= 0.001);
  check("Время реакции: предел поднимается под введённое число (data-expand)", true, tmax.expand);
  check("Время реакции: разметка перекрывает хотя бы 1 с", true, +tmax.max >= 1);
  check("Момент отбора: ноль недопустим — ядро читает его как «без отбора»", true, +text_.min > 0);
  check("Момент отбора: шаг не грубее 0,001 с", true, +text_.step <= 0.001);
  check("Длительность отбора: шаг не грубее 0,001 с", true, +dur.step <= 0.001);
  /* Подсказка окна отбора — целый текстовый узел разметки, поэтому переводится только точным
     ключом словаря: фрагменты и правила единиц до неё не доходят. */
  const hint = /id="extractWindowHint">([^<]+)</.exec(html);
  const i18nSrc = readFileSync(join(ROOT, "src/ui/i18n.js"), "utf8");
  check("Окно отбора: подсказка в разметке есть", true, !!hint);
  check("Окно отбора: подсказка переводится точным ключом словаря", true,
    !!hint && i18nSrc.includes(`"${hint[1].trim()}"`));

  /* Настройки СИСТЕМЫ обязаны доходить до ползунков целиком: sys.t_max_default,
     sys.t_default и log10(sys.p_default) выставляются кодом при выборе системы, а значит
     подчиняются тому же санитайзеру. Верхний предел времени разрешено превышать — у #tmax
     есть data-expand, и setSliderValue поднимет max сам. */
  const db = S.REACTION_DB;
  const temp = ranges.get("temperature"), pexp = ranges.get("pressureExp");
  const bad = [];
  for (const id of Object.keys(db)) {
    const s = db[id], t = s.t_max_default;
    if (!(t >= +tmax.min)) bad.push(`${id}: t_max_default=${t} ниже min ползунка`);
    if (t > +tmax.max && !tmax.expand) bad.push(`${id}: t_max_default=${t} выше max ползунка`);
    if (!(+text_.value < t)) bad.push(`${id}: штатный момент отбора ${text_.value} не внутри t_max_default=${t}`);
    const T0 = s.t_default || 298;
    if (T0 < +temp.min || T0 > +temp.max) bad.push(`${id}: t_default=${T0} вне ползунка температуры`);
    const pe = s.p_default ? Math.log10(s.p_default) : -5;
    if (pe < +pexp.min || pe > +pexp.max) bad.push(`${id}: p_default=${s.p_default} вне ползунка давления`);
  }
  if (bad.length) console.log("   " + bad.join("; "));
  check("Системы базы: настройки по умолчанию применимы без урезания", 0, bad.length);
}

{
  /* Договор ядра: окно отбора. Модель — распад A→B с k = 2 с⁻¹, аналитика известна точно,
     поэтому «настройка применилась» проверяется числом, а не фактом вызова. */
  const sys = { species: { A: { display: "A" }, B: { display: "B" } },
    reactions: [{ reactants: { A: 1 }, products: { B: 1 }, k: 2 }] };
  const y0 = { A: 1, B: 0 }, T = 298.15, tMax = 0.05;
  const last = (r) => r.y.A[r.y.A.length - 1];

  const zero = S.runReactorGeneric(sys, y0, tMax, 0, "A", 0.5, T, false, 0.005);
  check("Ядро: момент отбора 0 — извлечения нет (snapshot пуст)", null, zero.snapshot);
  check("Ядро: без извлечения [A](0,05) = e⁻⁰·¹", Math.exp(-0.1), last(zero), 1e-6);
  const late = S.runReactorGeneric(sys, y0, tMax, tMax, "A", 0.5, T, false, 0.005);
  check("Ядро: момент отбора равен времени реакции — извлечения нет", null, late.snapshot);
  const over = S.runReactorGeneric(sys, y0, tMax, tMax * 2, "A", 0.5, T, false, 0.005);
  check("Ядро: момент отбора за концом расчёта — извлечения нет", null, over.snapshot);

  const inside = S.runReactorGeneric(sys, y0, tMax, 0.02, "A", 0.5, T, false, 0.005);
  check("Ядро: снимок взят в заданный момент, [A](0,02) = e⁻⁰·⁰⁴", Math.exp(-0.04), inside.snapshot.A, 1e-5);
  check("Ядро: мгновенно отобрана заданная доля, [A](0,05) = e⁻⁰·¹/2", Math.exp(-0.1) / 2, last(inside), 1e-5);
  const half = S.runReactorGeneric(sys, y0, tMax, 0.02, "A", 0.25, T, false, 0.005);
  check("Ядро: доля отбора влияет на результат (0,25 против 0,5)", Math.exp(-0.1) * 0.75, last(half), 1e-5);

  /* Непрерывный поток: длительность обрезается остатком времени реакции, поэтому заведомо
     завышенная длительность обязана дать тот же результат, что и точно подогнанная. */
  const flowLong = S.runReactorGeneric(sys, y0, tMax, 0.02, "A", 0.5, T, true, 0.5);
  const flowFit = S.runReactorGeneric(sys, y0, tMax, 0.02, "A", 0.5, T, true, 0.03);
  check("Ядро: длительность потока обрезается остатком времени реакции", last(flowFit), last(flowLong), 1e-9);
  check("Ядро: при потоке снимок тоже берётся в момент отбора", Math.exp(-0.04), flowLong.snapshot.A, 1e-5);
}
{
  /* Договор кода: расхождение между настройкой и показанным результатом обязано быть видно.
     Раньше журнал печатал «Извлечено квадруполем» даже когда ядро отбор пропустило, а живьём
     менялась только часть настроек — человек двигал время реакции и не видел ничего. */
  const charts = readFileSync(join(ROOT, "src/viz/charts.js"), "utf8");
  const binds = readFileSync(join(ROOT, "src/ui/slider-bindings.js"), "utf8");
  check("Расчёт: выполненное извлечение отличается признаком extractApplied", true,
    /const extractApplied\s*=\s*extractOn\s*&&\s*text_\s*>\s*0\s*&&\s*text_\s*<\s*tmax/.test(charts));
  check("Расчёт: невыполненное извлечение попадает в журнал", true,
    /Отбор не выполнен: заданное время вне интервала расчёта/.test(readFileSync(join(ROOT, 'src/viz/scientific-log.js'), 'utf8')) && /recordScan\(\{[^}]*extractApplied,extractOn/.test(charts) && /c\.log=\{\.\.\.context,/.test(charts) && /renderScientificLog\(c\.log\)/.test(charts));
  check("Расчёт: о невыполненном извлечении сообщает плашка", true,
    /showToast\(`Извлечение не выполнено/.test(charts));
  check("Табло: изменённая настройка помечается состоянием «параметры изменены»", true,
    /function markStale/.test(charts) && /"параметры изменены"/.test(charts));
  check("Табло: живьём применяемые настройки перечислены отдельно", true,
    /const LIVE_CONTROLS\s*=\s*\[/.test(charts));
  check("Подписи: число пишется в value поля, а не в textContent", true,
    /function setValLabel[\s\S]{0,200}tagName === "INPUT"/.test(charts));
  check("Ползунки: значение из кода ставится через setSliderValue", true,
    /function setSliderValue/.test(binds));
  check("Ползунки: предел расширяется только при атрибуте data-expand", true,
    /dataset\.expand === undefined\) return false/.test(binds));
  check("Окно отбора: пересчитывается при правке времени реакции", true,
    /\$\("tmax"\)\.addEventListener\("input", syncExtractWindow\)/.test(binds));
  check("Окно отбора: пересчитывается при правке момента отбора", true,
    /\$\("text"\)\.addEventListener\("input", syncExtractWindow\)/.test(binds));
  check("Плашка о приведённом значении переводится (запись в PREFIX)", true,
    /Value adjusted to the allowed range/.test(readFileSync(join(ROOT, "src/ui/i18n.js"), "utf8")));
}

console.log("16. Фаза 28: окно приближения графика (симптом «графики исчезают»)");
{
  /* Приближение живёт на самом холсте (canvas._zoomX) и обязано переживать перерисовку: каждое
     движение визира рисует график заново, и окно, сбрасываемое при отрисовке, сделало бы колесо
     и щипок бессмысленными. Но под окном меняются САМИ ДАННЫЕ — другое время реакции, другая
     система, другая шкала m/z, — и окно от прежних данных к новым может не относиться вовсе:
     приблизил хвост кинетики (0,270…0,452 с), выбрал систему с t_max = 0,03 с — все кривые
     целиком левее окна. Холст пуст, ошибки нет, ось честно показывает 0,270…0,452, а снаружи
     это ровно «графики исчезли».
     Договор проверяется НАСТОЯЩИМ кодом, а не регуляркой: блок трёх функций вырезается из
     charts.js и исполняется в отдельном контексте (файл целиком в node не загрузить — на
     верхнем уровне он подписывается на DOM) вместе с настоящим trimNum из slider-bindings.js,
     от которого зависит подпись кратности. */
  const charts = readFileSync(join(ROOT, "src/viz/charts.js"), "utf8");
  const binds = readFileSync(join(ROOT, "src/ui/slider-bindings.js"), "utf8");
  const from = charts.indexOf("function sameXRange"), to = charts.indexOf("function drawChartMessage");
  const trim = /function trimNum[\s\S]*?\n\}/.exec(binds);
  const ok = from > 0 && to > from && !!trim;
  check("Исходный текст функций приближения найден (sameXRange…zoomFactorLabel, trimNum)", true, ok);
  if (ok) {
    const zBox = { console, Math, Number, String, isFinite };
    zBox.window = zBox; zBox.globalThis = zBox;
    vm.createContext(zBox);
    vm.runInContext(trim[0] + "\n" + charts.slice(from, to), zBox,
      { filename: "src/viz/charts.js (окно приближения)" });
    const Z = new Proxy({}, { get: (_t, n) => vm.runInContext(String(n), zBox) });

    check("Окно: тот же диапазон данных распознаётся как тот же", true, Z.sameXRange([0, 0.3], [0, 0.3]));
    check("Окно: дрожь float в последнем знаке — всё ещё тот же диапазон", true,
      Z.sameXRange([0, 0.3], [0, 0.3 + 3e-11]));
    check("Окно: сменившийся предел времени — другой диапазон", false, Z.sameXRange([0, 0.3], [0, 0.03]));
    check("Окно: без диапазона прошлой отрисовки совпадения нет", false, Z.sameXRange(null, [0, 0.3]));

    const keep = Z.clipZoomWindow({ min: 0.27, max: 0.452 }, 0, 1);
    check("Окно: те же данные — приближение сохраняется (левая граница)", 0.27, keep && keep.min, 1e-12);
    check("Окно: те же данные — приближение сохраняется (правая граница)", 0.452, keep && keep.max, 1e-12);
    const deep = Z.clipZoomWindow({ min: 196.9, max: 196.95 }, 190, 200);
    check("Окно: глубокое приближение на линии Au⁺ переживает те же данные", 196.9, deep && deep.min, 1e-12);
    check("Окно: хвост 0,270…0,452 с при t_max = 0,03 с снимается (тот самый симптом)",
      null, Z.clipZoomWindow({ min: 0.27, max: 0.452 }, 0, 0.03));
    check("Окно: от приближения остался край — честнее полный вид",
      null, Z.clipZoomWindow({ min: 0.02, max: 0.12 }, 0, 0.05));
    check("Окно: приближение накрыло все данные — это и есть полный вид",
      null, Z.clipZoomWindow({ min: 0, max: 1.0005 }, 0, 1));
    check("Окно: выродившиеся данные (одна точка) снимают приближение",
      null, Z.clipZoomWindow({ min: 0.1, max: 0.2 }, 0.5, 0.5));

    check("Плашка: полный вид — кратность 1", "1", Z.zoomFactorLabel(0.3, 0.3));
    check("Плашка: неглубокое приближение показывает десятую", "2.5", Z.zoomFactorLabel(10, 4));
    check("Плашка: от десяти кратность округляется до целого", "20", Z.zoomFactorLabel(0.3, 0.015));
    check("Плашка: глубокое приближение — целое без хвоста", "1000000", Z.zoomFactorLabel(1, 1e-6));
    check("Плашка: нулевая ширина окна не даёт NaN", "1", Z.zoomFactorLabel(1, 0));
  }
}

{
  /* Вторая половина того же договора — проводка в charts.js. Числа выше проверяют правило,
     регулярки ниже — что правило вообще применяется в нужных местах: при перерисовке, на пустом
     наборе точек, в колесе, в протяжке и в двойном щелчке. */
  const charts = readFileSync(join(ROOT, "src/viz/charts.js"), "utf8");
  check("Перерисовка: окно сверяется с диапазоном ПРОШЛОЙ отрисовки", true,
    /const prevXRange = canvas\._dataXRange;[\s\S]{0,200}canvas\._zoomX = clipZoomWindow\(canvas\._zoomX, dataXMin, dataXMax\);/.test(charts));
  check("Пустой набор точек: сообщение вместо чистого холста", true,
    /drawChartMessage\(su, canvas\._emptyText \|\| "Нет данных для графика"\)/.test(charts));
  check("Пустой набор точек: окно приближения снимается", true,
    /canvas\._scale = null; canvas\._dataXRange = null; canvas\._zoomX = null;/.test(charts));
  /* Колесо без модификатора раньше безусловно гасило событие: человек листал страницу, курсор
     проходил над холстом — страница замирала, а график незаметно оказывался приближённым. */
  check("Колесо: приближение только с модификатором, иначе страница листается", true,
    /if\(!\(e\.ctrlKey \|\| e\.metaKey \|\| e\.shiftKey\)\) return;\s*\n\s*e\.preventDefault\(\);/.test(charts));
  check("Колесо: отдаление до полного диапазона снимает окно совсем", true,
    /if\(nMin<=dMin && nMax>=dMax\) canvas\._zoomX = null;/.test(charts));
  check("Плашка «приближено» рисуется только при окне", true,
    /let zoomBadge = null;\s*\n\s*if\(canvas\._zoomX\)\{/.test(charts));
  check("Плашка приближения переводится через __tr", true, /__tr\("приближено"\)/.test(charts));
  check("Протяжка мышью включается только на приближённом графике", true,
    /canvas\.addEventListener\("mousedown"[\s\S]{0,400}if\(!canvas\._zoomX\) return;/.test(charts));
  check("Двойной щелчок снимает приближение", true,
    /canvas\.addEventListener\("dblclick", \(\)=>\{[\s\S]{0,200}canvas\._zoomX = null;/.test(charts));
  /* Тексты плашки и пустого холста уходят через __tr, то есть переводятся ТОЛЬКО точным ключом:
     drawChartMessage печатает их на canvas, где ни фрагменты SUBST, ни правила единиц не
     работают. i18n-extra2.js хранит кириллицу эскейпами \uXXXX — раскрываем перед поиском. */
  const dictAll = ["src/ui/i18n.js", "src/ui/i18n-docs.js", "src/ui/i18n-extra2.js"]
    .map((p) => readFileSync(join(ROOT, p), "utf8")).join("\n")
    .replace(/\\u([0-9a-fA-F]{4})/g, (_m, h) => String.fromCharCode(parseInt(h, 16)));
  for (const k of ["приближено", "сброс: двойной щелчок", "Нет данных для графика",
    "Нет заряженных частиц в этом состоянии"]) {
    check(`Ключ словаря для «${k}»`, true, dictAll.includes(`"${k}"`));
  }
}

console.log("17. Фаза 29: справочник элементов, готовый список и правила «реакция невозможна»");
{
  /* Справочник не украшение: выбор в списке подставляет массу в частицу, а m/z прибора считается
     ИЗ ЭТОЙ массы. Ошибка в одной записи даёт правдоподобный, но неверный спектр — глазами такое
     не ловится, поэтому данные проверяются целиком. */
  const els = S.PERIODIC_ELEMENTS, cats = S.PERIODIC_CATEGORIES;
  check("Элементов ровно 118", 118, els.length);
  const zs = new Set(els.map((e) => e.z)), syms = new Set(els.map((e) => e.sym));
  check("Номера Z уникальны", 118, zs.size);
  check("Символы элементов уникальны", 118, syms.size);
  check("Номера идут от 1 до 118 без пропусков", true, els.every((e, i) => e.z === i + 1));
  const badField = els.filter((e) => !e.sym || !e.ru || !e.en || !(e.mass > 0));
  if (badField.length) console.log("   " + badField.map((e) => e.z).join(", "));
  check("У каждого элемента есть символ, оба названия и положительная масса", 0, badField.length);
  /* Масса на нуклон между 1 (водород) и 3 — грубая, но действенная ловушка на опечатку в порядке
     («558.45» вместо «55.845») и на съехавшую строку данных. */
  const badMass = els.filter((e) => !(e.mass / e.z >= 1 && e.mass / e.z <= 3));
  if (badMass.length) console.log("   " + badMass.map((e) => `${e.sym}=${e.mass}`).join(", "));
  check("Масса каждого элемента правдоподобна (1 ≤ m/Z ≤ 3)", 0, badMass.length);

  const catOf = new Map();
  cats.forEach((c) => c.zs.forEach((z) => catOf.set(z, (catOf.get(z) || 0) + 1)));
  const dupCat = [...catOf.entries()].filter(([, n]) => n > 1).map(([z]) => z);
  const noCat = els.filter((e) => !catOf.has(e.z)).map((e) => e.z);
  if (dupCat.length || noCat.length)
    console.log("   в двух семействах: " + dupCat.join(",") + "; без семейства: " + noCat.join(","));
  check("Каждый Z лежит ровно в одном семействе", 0, dupCat.length + noCat.length);
  check("Семейства покрывают все 118 элементов", 118, catOf.size);
  check("У каждого семейства есть оба названия", 0, cats.filter((c) => !c.ru || !c.en).length);

  /* Готовый список вместо сетки (фаза 29): в конструкторе нужен не атлас химии, а способ не
     набирать массу руками. Проверяется то, что человек видит в списке, — и целостность набора. */
  const groups = S.periodicOptionGroups();
  const items = groups.reduce((a, g) => a.concat(g.items), []);
  check("Групп в списке столько же, сколько семейств", cats.length, groups.length);
  check("В списке все 118 элементов", 118, items.length);
  check("Ни один элемент не попал в список дважды", 118, new Set(items.map((e) => e.z)).size);
  check("У каждой группы есть подпись", 0, groups.filter((g) => !g.label).length);
  check("Внутри группы порядок по возрастанию Z", 0,
    groups.filter((g) => g.items.some((e, i) => i > 0 && e.z < g.items[i - 1].z)).length);
  /* Поиск у родного <select> один: набранные буквы прыгают к варианту, чей текст с них
     НАЧИНАЕТСЯ. Поэтому подпись обязана начинаться с символа элемента — начни её с названия, и
     по «Fe» первым нашёлся бы фермий. Масса в подписи — то, ради чего список и заводили: её
     видно ДО выбора. */
  check("Подпись варианта начинается с символа элемента", 0,
    items.filter((e) => !S.elementOptionLabel(e).startsWith(e.sym + " ")).length);
  check("Подпись варианта показывает табличную массу", 0,
    items.filter((e) => !S.elementOptionLabel(e).endsWith(", " + e.mass)).length);   /* 1.41: разделитель «·» заменён запятой */
  const optHtml = S.periodicOptionsHtml();
  check("Разметка списка: 118 вариантов", 118, (optHtml.match(/<option /g) || []).length);
  check("Разметка списка: группы по семействам", cats.length,
    (optHtml.match(/<optgroup /g) || []).length);
  /* Без первой строки и без selected: первая строка у каждого списка своя (у кнопки добавления
     это приглашение выбрать, у строки частицы — «свой состав»), а выбранное значение выставляется
     присваиванием select.value уже после вставки — иначе 118 вариантов пересобирались бы на
     каждую строку. */
  check("Разметка списка без первой строки и без selected", false,
    /selected|value=""/.test(optHtml));
  check("value варианта — символ элемента", true, optHtml.includes('<option value="Fe">'));
}

{
  /* Изотопные данные ядра и табличная масса обязаны сходиться: спектр рисуется по ISOTOPE_TABLE,
     а частица из списка берёт СРЕДНЮЮ массу — расхождение развело бы линию и её изотопную
     картину по шкале m/z. Заодно проверяется, что символы в ядре и в таблице одни и те же. */
  const iso = S.ISOTOPE_TABLE, bad = [];
  for (const sym of Object.keys(iso)) {
    const el = S.elementBySymbol(sym);
    if (!el) { bad.push(`${sym}: нет в таблице элементов`); continue; }
    let ab = 0, m = 0;
    for (const [mi, abi] of iso[sym]) { ab += abi; m += mi * abi / 100; }
    if (Math.abs(ab - 100) > 0.01) bad.push(`${sym}: сумма распространённостей ${ab}`);
    if (Math.abs(m - el.mass) > 0.01) bad.push(`${sym}: Σm·ab = ${m.toFixed(4)} против таблицы ${el.mass}`);
  }
  if (bad.length) console.log("   " + bad.join("; "));
  check("Изотопные данные ядра сходятся с массами таблицы", 0, bad.length);
  check("Признак изотопных данных читается из ядра", true,
    S.hasIsotopeData("Fe") === true && S.hasIsotopeData("Xe") === false);

  /* Заряд и формула печатаются знаками Unicode, а не разметкой: подпись уезжает в canvas
     (легенда, спектр, кинетика), в textContent уведомлений и в выгрузку, где <sup> нет. */
  check("Заряд 0 не печатается вовсе", "", S.chargeSuperscript(0));
  check("Единичный заряд без единицы: Fe⁺, а не Fe¹⁺", "⁺", S.chargeSuperscript(1));
  check("Анион печатается минусом", "⁻", S.chargeSuperscript(-1));
  check("Двухзарядный ион", "²⁺", S.chargeSuperscript(2));
  check("Двузначный заряд", "¹²⁺", S.chargeSuperscript(12));
  check("Нечисловой заряд не даёт NaN в подписи", "", S.chargeSuperscript("вода"));
  check("Формула индексами: H₂O", "H₂O", S.formulaLabel({ H: 2, O: 1 }, 0));
  check("Формула с зарядом: Fe³⁺", "Fe³⁺", S.formulaLabel({ Fe: 1 }, 3));

  /* Выбор в списке приходит символом (value варианта), и обратно в элемент его превращает
     elementBySymbol — реакция-конструктор зовёт её на каждом выборе и на каждой перерисовке
     строки частицы. Мусор на входе обязан давать null, а не падение: иначе одна опечатка в
     сохранённой системе гасила бы весь конструктор. */
  const fe = S.elementByZ(26);
  check("Символ ищется без учёта регистра и пробелов", 26, S.elementBySymbol(" FE ").z);
  check("Номер, пришедший строкой, тоже находится", "Fe", S.elementByZ("26").sym);
  check("Несуществующий символ — null, а не падение", null, S.elementBySymbol("Xx"));
  check("Нулевой номер — null", null, S.elementByZ(0));

  /* Подсказка выбранного элемента (title у списка в строке частицы) — то, что человек читает,
     наведя курсор. В песочнице window.I18N нет, поэтому ptTr отдаёт русский текст и строку
     можно сверить целиком. */
  check("Подсказка по Fe⁺ собрана целиком",
    "Fe⁺ — железо, Z = 26, масса 55.845 а.е.м., m/z = 55.845, изотопы: есть в ядре — в спектре будет настоящая картина, переходные металлы",
    S.describeElement(fe, 1));
  const d0 = S.describeElement(S.elementByZ(10), 0);
  check("При заряде 0 подсказка объясняет отсутствие линии вместо m/z", true,
    d0.includes("заряд 0 — линии в спектре нет") && !d0.includes("m/z"));
  check("Отсутствие изотопных данных названо прямо", true, d0.includes("изотопы: данных нет"));
  check("Без элемента подсказка пустая", "", S.describeElement(null, 1));
}

{
  /* ---- ПОЧЕМУ РЕАКЦИЯ НЕВОЗМОЖНА (src/ui/builder-check.js, фаза 29) ----
     Проверка собранной системы жила внутри кнопки «Сохранить»: молчала до нажатия и выдавала ОДНУ
     первую претензию. Теперь те же правила отвечают списком, дисплей конструктора показывает его
     живьём, а кнопка берёт из него первую ошибку. Вход — состояние конструктора, выход — массив,
     ни одного обращения к DOM: значит, всё это проверяется расчётом, а не глазами в браузере.
     Закрепляется договор: набор кодов на каждую поломку, ПОРЯДОК ошибок (по нему выбирается
     единственное сообщение кнопки) и то, что предупреждения сохранить не мешают. */
  const sp = (id, display, mass, charge, role) => ({ id, display, mass, charge, role });
  const row = (id, coeff) => ({ sp: id, coeff });
  /* A⁺ + B → C⁺ — минимальная система, к которой претензий быть не должно. Каждый следующий
     случай — её испорченная копия, поэтому состояние собирается заново, а не правится на месте:
     иначе поломка из одной проверки протекала бы в следующую. */
  const mk = () => ({
    species: [sp("a", "A⁺", 23, 1, "reactant"), sp("b", "B", 16, 0, "reactant"),
      sp("c", "C⁺", 39, 1, "product")],
    reactions: [{ label: "р1", k: 0.5,
      reactants: [row("a", 1), row("b", 1)], products: [row("c", 1)] }]
  });
  const codes = (st) => S.builderIssues(st).map((it) => it.code).join(",");
  const errs = (st) => S.builderIssues(st)
    .filter((it) => it.level === "error").map((it) => it.code).join(",");

  const empty = { species: [], reactions: [] };
  check("Пустой конструктор: три ошибки и ни одного предупреждения",
    "few_species,no_reactant,no_reactions", codes(empty));
  check("Кнопка сохранения берёт первую ошибку списка", "Нужно минимум 2 частицы.",
    S.builderFirstError(empty));
  check("Правильная система: ни ошибок, ни предупреждений", "", codes(mk()));
  check("Правильную систему сохранять не мешает ничто", null, S.builderFirstError(mk()));
  check("Пустое замечание даёт пустой текст", "", S.builderIssueText(null));
  /* Баланс заряда — то, из-за чего систему чаще всего и не удаётся сохранить. Суммы считаются по
     сырым полям, без округления: сохранение сорвётся именно на них, и дисплей обязан показывать ту
     же арифметику, иначе вышло бы «на дисплее сходится, а сохранить нельзя». */
  const sQ = mk(); sQ.species[2].charge = 0;
  check("Заряд не сходится: +1 слева, 0 справа", "charge_broken", codes(sQ));
  const q = S.builderStageCharge(sQ, sQ.reactions[0]);
  check("Суммы зарядов стадии посчитаны и сравнены", "1/0/false", `${q.left}/${q.right}/${q.ok}`);
  /* Название стадии набирает пользователь, в словарь оно попасть не может — поэтому голова и хвост
     переводятся отдельно, а название проходит между ними как есть. Строка сверяется целиком: она
     же уходит на кнопку сохранения, и любой лишний знак оставил бы её без перевода. */
  check("Текст претензии к стадии собран как прежде",
    'Реакция "р1": заряд не сохраняется (реагенты=1, продукты=0). Проверьте заряды частиц.',
    S.builderIssueText(S.builderIssues(sQ)[0]));
  /* Коэффициент — множитель заряда, а не украшение: 2A⁺ → C²⁺ сходится, хотя слева две частицы,
     а справа одна. Без учёта коэффициентов проверка ругалась бы на верную стадию. */
  const s2 = { species: [sp("a", "A⁺", 10, 1, "reactant"), sp("c", "C²⁺", 20, 2, "product")],
    reactions: [{ label: "р1", k: 1, reactants: [row("a", 2)], products: [row("c", 1)] }] };
  check("2A⁺ → C²⁺: коэффициенты учтены, претензий нет", "", codes(s2));

  /* Разбор стадии. Заряды в этих копиях обнулены нарочно: иначе к каждой структурной поломке
     добавлялась бы ещё и претензия к балансу, и проверка перестала бы указывать на одну причину. */
  const flat = () => { const s = mk(); s.species.forEach((x) => { x.charge = 0; }); return s; };
  const sSide = flat(); sSide.reactions[0].products = [];
  check("Стадия без продуктов", "empty_side", errs(sSide));
  const sRow = flat(); sRow.reactions[0].reactants[0].sp = "";
  check("В строке стадии не выбрана частица", "no_species_in_row", errs(sRow));
  const sC0 = flat(); sC0.reactions[0].products[0].coeff = 0;
  check("Коэффициент 0 недопустим", "bad_coeff", errs(sC0));
  const sCf = flat(); sCf.reactions[0].reactants[1].coeff = 1.5;
  check("Дробный коэффициент недопустим", "bad_coeff", errs(sCf));
  const sK = flat(); sK.reactions[0].k = 0;
  check("Нулевая константа скорости", "bad_k", errs(sK));
  check("Текст претензии к стадии: голова, название пользователя, хвост",
    'Реакция "р1": константа скорости должна быть положительным числом.',
    S.builderIssueText(S.builderIssues(sK).find((it) => it.code === "bad_k")));
  const sName = mk(); sName.species[1].display = "   ";
  check("Пустое название частицы", "empty_name", errs(sName));
  /* Угловые скобки в подписи создали бы теги там, где подпись подставляется в разметку, — подпись
     бы просто исчезла. В химических формулах их не бывает, проще запретить. */
  const sAngle = mk(); sAngle.species[1].display = "B<sub>2</sub>";
  check("Угловые скобки в подписи запрещены", "angle_name", errs(sAngle));
  /* Порядок правил — часть договора: кнопка показывает ПЕРВУЮ ошибку списка, и она обязана быть
     той же, что показывала прежняя проверка внутри кнопки. Здесь испорчено сразу два места —
     название частицы и константа скорости; назвать человеку нужно название. */
  const sOrd = mk(); sOrd.species[1].display = "A⁺"; sOrd.reactions[0].k = 0;
  check("Ошибки частиц идут раньше ошибок стадий", "dup_name,bad_k", errs(sOrd));
  check("Первой названа совпавшая подпись", "Названия частиц должны быть разными.",
    S.builderFirstError(sOrd));

  /* Предупреждения сохранение не срывают: система посчитается — просто посчитает не то, чего ждут.
     Поэтому builderFirstError о них молчит, и это тоже договор: иначе кнопка начала бы отказывать
     на системах, которые прежде сохранялись. */
  const sIdle = mk(); sIdle.species.push(sp("e", "E", 30, 0, "product"));
  const itIdle = S.builderIssues(sIdle);
  check("Частица вне стадий — предупреждение, а не ошибка", "warn/idle",
    itIdle.length === 1 ? itIdle[0].level + "/" + itIdle[0].code : "замечаний: " + itIdle.length);
  check("Предупреждение не мешает сохранить", null, S.builderFirstError(sIdle));
  /* Имена частиц снаружи словаря, фраза внутри, тире добавляет сборщик текста — поэтому в словаре
     лежит чистая фраза, иначе ключ не совпал бы. */
  check("Текст предупреждения: имена, тире, фраза",
    "E — не участвует ни в одной стадии: концентрация не изменится, на графике будет прямая.",
    S.builderIssueText(itIdle[0]));
  const sDead = { species: [sp("a", "A", 10, 0, "reactant"), sp("x", "X", 12, 0, "product"),
      sp("b", "B", 22, 0, "product")],
    reactions: [{ label: "р1", k: 1,
      reactants: [row("a", 1), row("x", 1)], products: [row("b", 1)] }] };
  const itDead = S.builderIssues(sDead);
  check("Частица расходуется, но ничем не создаётся и в начале отсутствует", "warn/dead_end/X",
    itDead.length === 1 ? itDead[0].level + "/" + itDead[0].code + "/" + itDead[0].names.join()
      : "замечаний: " + itDead.length);
  /* Сверка массы с формулой. Раньше сверка брала ПЕРВЫЙ символ формулы и сравнивала с ним всю
     массу частицы: для одноатомной Fe⁺ это верно, а для CH₃COOH (60,05) сравнивалось с углеродом
     (12,011), и предупреждение о расхождении вылезало на совершенно правильной частице. */
  check("Масса по формуле: CH₃COOH", true,
    Math.abs(S.builderFormulaMass({ C: 2, H: 4, O: 2 }) - 60.052) < 1e-9);
  check("Незнакомый символ обнуляет сверку целиком", null, S.builderFormulaMass({ C: 2, Xx: 1 }));
  check("Пустая формула не сверяется", null, S.builderFormulaMass({}));
  check("Формулы нет — сверять нечего", null, S.builderFormulaMass(null));
  /* Допуск 0,05 прощает округление до одной десятой (55,8 против 55,845 — это 0,045), но не
     прощает «55» вместо «55,845»: там линия в спектре встала бы почти на целую единицу m/z левее. */
  check("Округление до десятой прощается: Fe 55,8", null,
    S.builderMassMismatch({ mass: 55.8, formula: { Fe: 1 } }));
  check("«55» вместо 55,845 — уже расхождение", 55.845,
    S.builderMassMismatch({ mass: 55, formula: { Fe: 1 } }));
  /* Относительная часть допуска нужна молекулам: у C₆₀ (720,66) шестой знак табличной массы
     углерода складывается шестьдесят раз, и абсолютные 0,05 там уже придирка. Допуск здесь
     0,0721 — расхождение 0,06 в него укладывается, а на одних абсолютных 0,05 не уложилось бы. */
  check("C₆₀: 720,6 против 720,66 — в пределах относительного допуска", null,
    S.builderMassMismatch({ mass: 720.6, formula: { C: 60 } }));
  const sMass = mk();
  sMass.species[0].formula = { Fe: 1 }; sMass.species[0].mass = 55;
  const itMass = S.builderIssues(sMass);
  check("Расхождение массы с табличной — предупреждение", "warn/mass_broken",
    itMass.length === 1 ? itMass[0].level + "/" + itMass[0].code : "замечаний: " + itMass.length);
  check("Расхождение массы сохранить не мешает", null, S.builderFirstError(sMass));
}

{
  /* Тексты, которые собирает КОД (подсказка выбранного элемента, строки дисплея, претензии), в
     index.html не встречаются ни разу — проверка локализации раздела 12 сканирует разметку и таких
     строк не видит вовсе. При этом переводятся они по самому строгому пути: через I18N.t точным
     ключом, потому что уходят либо в canvas, либо в собственный <span> без окружающего текста, где
     ни фрагменты SUBST, ни правила единиц не сработают. Отсюда прямой прогон каждого литерала
     ptTr("…"), trb("…"), bdPh("…") и {t:"…"} через настоящий движок с требованием, чтобы кириллицы
     в переводе не осталось.
     Комментарии из исходника вырезаются намеренно: образец шаблона {t:"фраза"} описан в
     reaction-builder.js прямо в комментарии, и без вырезания «фраза» попала бы в проверку
     как строка интерфейса. */
  const enBox = { console, JSON, Object, localStorage: stubStorage,
    document: { readyState: "loading", addEventListener: () => {}, getElementById: () => null,
      documentElement: { setAttribute: () => {} } } };
  enBox.window = enBox; enBox.globalThis = enBox;
  vm.createContext(enBox);
  for (const f of ["src/ui/i18n-docs.js", "src/ui/i18n-extra2.js", "src/ui/i18n.js"]) {
    vm.runInContext(readFileSync(join(ROOT, f), "utf8"), enBox, { filename: f });
  }
  enBox.I18N.apply("en");
  /* Канарейка. Движок переключается языком, а не аргументом каждого вызова: если apply почему-то
     не сработает, «непереведённым» окажется КАЖДЫЙ литерал, и настоящая причина утонет в списке
     из трёх десятков строк. Одна проверка называет её прямо. Заодно она подтверждает, что стенд
     без DOM для перевода достаточен: apply обходит document.body, которого здесь нет, — обход
     защищён внутри i18n.js (trTree: if(!root) return), поэтому словарь остаётся рабочим. */
  check("Локализация: движок переключён на английский", "What is assembled",
    enBox.I18N.t("Что собрано"));
  const enTr = (s) => { try { return enBox.I18N.t(s); } catch (e) { return String(s); } };
  const hasRu = (s) => /[Ѐ-ӿ]/.test(s);
  const noComments = (s) => s
    .replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
  const rx = [/ptTr\("([^"]+)"\)/g, /trb\("([^"]+)"\)/g, /bdPh\("([^"]+)"\)/g,
    /\{\s*t\s*:\s*"([^"]+)"/g];
  const left = [];
  const builder = readFileSync(join(ROOT, "src/ui/reaction-builder.js"), "utf8");
  for (const f of ["src/ui/periodic-table.js", "src/ui/reaction-builder.js"]) {
    const src = noComments(readFileSync(join(ROOT, f), "utf8"));
    for (const r of rx) {
      for (const m of src.matchAll(r)) if (hasRu(m[1]) && hasRu(enTr(m[1]))) left.push(`${f}: ${m[1]}`);
    }
  }
  /* Претензии дисплея лежат таблицами в src/ui/builder-check.js, а не литералами в разметке:
     замечание хранит код, текст собирается заново при каждой перерисовке. Значит, ни один прогон
     по литералам их не увидит — приходится пройти по самим таблицам. Хвосты стадий начинаются с
     кавычки и содержат %1/%2, точного ключа у них быть не может: они переводятся фрагментами
     (src/ui/i18n-extra2.js, window.__I18N_SUBST), и проверка здесь именно на это. */
  for (const [name, tbl] of [["BUILDER_ISSUE_RU", S.BUILDER_ISSUE_RU],
    ["BUILDER_STAGE_RU", S.BUILDER_STAGE_RU], ["BUILDER_WARN_RU", S.BUILDER_WARN_RU]]) {
    for (const [code, ru] of Object.entries(tbl)) {
      if (hasRu(enTr(ru))) left.push(`${name}.${code}: ${ru}`);
    }
  }
  if (left.length) console.log("   Непереведено: " + left.slice(0, 6).join(" | "));
  check("Локализация: непереведённых строк, собираемых кодом конструктора", 0, left.length);
  /* Голова претензии к стадии — bdPh("Реакция \"") в конструкторе и bcTr("Реакция \"") в правилах —
     в прогон по литералам не попадает: экранированная кавычка внутри вызова рвёт шаблон регулярки,
     и пропустить такую строку честнее, чем поймать её половину. Поэтому единственная голова
     проверяется отдельным вызовом: без неё претензия вышла бы полурусской — «Реакция "р1"» плюс
     переведённый хвост. Переводится она фрагментом __I18N_SUBST, а не точным ключом: имя стадии
     набирает пользователь, целой строкой такая претензия в словарь не попадёт никогда. */
  check("Голова претензии к стадии переводится", false, hasRu(enTr('Реакция "')));
  check("Дисплей переводится частями: {t:…} — фраза, {v:…} — значение как есть", true,
    /p\.t !== undefined[\s\S]{0,80}bEsc\(trb\(p\.t\)\)[\s\S]{0,60}bEsc\(p\.v\)/.test(builder));
  /* Строку, набранную кодом ПРИ английском языке, переводчик страницы в свои записи не берёт
     (переводить в ней нечего), и обратно на русский она сама уже не вернётся. Поэтому на смене
     языка пересобирается всё, что собрано кодом: список элементов, строки частиц и уравнения —
     а вместе с ними и дисплей, который перерисовывают они. */
  check("Смена языка пересобирает список элементов, строки частиц и уравнения", true,
    /i18n:changed"[\s\S]{0,240}ensureElementPick\(\);[\s\S]{0,80}renderBuilderSpecies\(\);[\s\S]{0,80}renderBuilderReactions\(\);/
      .test(builder));

  /* ---- ЖУРНАЛА СБОРКИ И СЕТКИ БОЛЬШЕ НЕТ (фаза 29) ----
     Журнал пересказывал действия, которые человек только что совершил сам, а таблица Менделеева
     занимала пол-окна ради одной надобности — не набирать массу руками. Обоих не осталось нигде:
     ни кода, ни разметки, ни стилей, ни ключей в словарях. Проверка держит это состояние: мёртвая
     разметка при живом CSS (и наоборот) — ровно то, что потом всплывает как «почему это пусто». */
  const htmlSrc = readFileSync(join(ROOT, "index.html"), "utf8");
  const cssSrc = readFileSync(join(ROOT, "assets/css/styles.css"), "utf8");
  check("Журнала сборки в конструкторе больше нет", false,
    /renderBuildLog|logPartsHtml|buildLog/.test(builder));
  check("Дисплей пересобирается на каждой правке, а не по кнопке", true,
    (builder.match(/renderBuildDisplay\(\);/g) || []).length >= 5);
  check("В разметке есть дисплей и готовый список элементов", true,
    htmlSrc.includes('id="buildDisplay"') && htmlSrc.includes('id="b_elementPick"'));
  check("В разметке не осталось журнала и сетки элементов", false,
    /build-log|pt-grid|Лог сборки|Готовые элементы/.test(htmlSrc));
  check("Стили дисплея на месте", true, /\.build-display\{/.test(cssSrc));
  check("Стилей журнала и сетки не осталось", false, /\.pt-|--pt-|\.build-log/.test(cssSrc));
  /* Анимации — украшение, и вести себя они обязаны как украшение: prefers-reduced-motion ставят
     те, кому движение мешает физически, и для них подъём карточек гасится целиком. */
  check("Появление строк дисплея анимировано", true, /@keyframes bd-in/.test(cssSrc));
  check("Отключённое движение гасит анимации дисплея", true,
    /prefers-reduced-motion: reduce\)\{[\s\S]{0,80}\.bd-in/.test(cssSrc));
}

console.log("Время пролёта, начальная фаза и граница апертуры");
{
  const {computeIonTrajectory: flight,energyToXiMax: duration} = S;
  for(const e of [1,5,10,15,5e8]){
    const d=e/(100*931.49410372e6), seconds=.3*(1+d)/(299792458*Math.sqrt(d*(2+d)));
    const xiMax=duration(e);
    check("m/z 100 при "+e+" эВ, ξ = π f L/v",Math.PI*1.2e6*seconds,xiMax,1e-10);
    const axial=flight(0,0,{xiMax});
    check("Конец пролёта, "+e+" эВ",xiMax,axial.points.at(-1).xi);
    if(e===5e8)check("Короткий пролёт без дублирования последней точки",41,axial.points.length);
  }
  const selected={xiMax:duration(10),x0:.35,y0:.22};
  check("При q = 0,82 полный пролёт проходит внутри апертуры",true,flight(0,.82,selected).stable);
  check("Контроль при уменьшении шага вчетверо",true,flight(0,.82,{...selected,dxi:.01}).stable);
  const direct={xiMax:4,x0:.2,y0:0,vx0:.3,vy0:0,dxi:.37,fringeFieldsOn:false};
  for(const recordStride of [1,99]){
    const line=flight(0,0,{...direct,recordStride});
    check("Без поля, момент достижения границы (шаг записи "+recordStride+")",.8/.3,line.points.at(-1).xi,1e-9);
    check("На границе x = r₀",1,line.points.at(-1).x,1e-10);
    check("Потеря отмечена последней точкой",line.points.length-1,line.hitIndex);
  }
  // x = A cos(ξ − 0,02). На обоих концах интеграционного шага x < 1,
  // но в середине шага максимальное значение x больше единицы.
  const peak=A=>({...direct,xiMax:.04,dxi:.04,x0:A*Math.cos(.02),vx0:A*Math.sin(.02)});
  const grazing=flight(1,0,peak(1.00001));
  check("Короткий выход за границу между двумя точками",false,grazing.stable);
  check("При касании регистрируется первое пересечение",.02-Math.acos(1/1.00001),grazing.points.at(-1).xi,1e-8);
  check("При расчёте спектра граница проверяется и без сохранения точек",false,flight(1,0,{...peak(1.00001),stabilityOnly:true}).stable);
  check("Близость к апертуре без её пересечения",true,flight(1,0,peak(.99999)).stable);
  const start=flight(0,.5,{x0:.9,y0:.9});
  check("Потеря на входе, до первого шага",0,start.hitIndex);
  const firstX=theta0=>flight(0,.5,{theta0,xiMax:.01,x0:.35,y0:0,fringeFieldsOn:false}).points.at(-1).x;
  check("Фаза ВЧ 0° и 180° меняет знак первого ускорения",true,firstX(0)>.35&&firstX(180)<.35);
  check("Поворот фазы на полный период",firstX(0),firstX(360),1e-12);
  check("Отрицательный угол ВЧ",firstX(270),firstX(-90),1e-12);
}

console.log(`\nИтог: пройдено ${passed}, провалено ${failed}`);
process.exit(failed === 0 ? 0 : 1);
