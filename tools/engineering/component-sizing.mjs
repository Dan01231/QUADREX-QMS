/* QUADREX-QMS 1.32 — подбор компонентов с запасом 10–15 %.
   Считает требования по тем же моделям, что и приложение (сеть ввода A, модели B/C, формула
   рабочей точки КМС), сравнивает с паспортными данными выбранных компонентов и пишет
   engineering/revision-1.32/component-sizing.json.
   Запуск: node tools/engineering/component-sizing.mjs
   Запас считается по ограничивающему параметру: margin = (возможность / требование − 1)·100 %,
   для давлений — (допустимое / расчётное − 1)·100 %. */
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import {fileURLToPath} from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ctx = {console, Math, Number, Object, Array, Error, RangeError, Map, Set, JSON, Float64Array, Infinity, NaN, isFinite, parseFloat};
ctx.window = ctx; vm.createContext(ctx);
for(const f of ['src/core/inlet-engineering.js','src/core/inlet-flow.js','src/core/vacuum-network.js','src/core/inlet-network-model.js','src/core/inlet-bc.js'])
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8') + '\n;for(const k of ["QXInletEvidence","QXBCPhysics"])try{globalThis[k]=eval(k)}catch(e){}', ctx, {filename: f});
const E = ctx.QXInletEvidence, B = ctx.QXBCPhysics;
const r3 = v => Math.round(v*1000)/1000, r1 = v => Math.round(v*10)/10, pct = (cap, req) => r1((cap/req - 1)*100);
const TORR = 1.333223684;                       // мбар/Торр
const items = [];

/* 1. Основной ТМН анализатора — Pfeiffer HiPace 80 (He 58 л/с). Требование: давление в
      источнике ≤ 1·10⁻⁵ Торр при максимальном потоке пробы 0,01 sccm He (сеть ввода A). */
{ const pSrc = S => E.evaluate({pumpHeLs: S, flowSccm: 0.01, lineFactor: 1}).pressuresTorr[1];
  const need = k => { let lo = 1, hi = 500; for(let i=0;i<80;i++){ const m = (lo+hi)/2; if(pSrc(m) > 1e-5/(1+k)) lo = m; else hi = m; } return hi; };
  const p = pSrc(58);
  items.push({id:'mainTurbo', role:'Турбомолекулярный насос анализатора', selected:'Pfeiffer HiPace 80 (PM P03 941), He 58 л/с, N₂ 67 л/с',
    requirement:'давление в источнике ≤ 1·10⁻⁵ Торр при 0,01 sccm He (сеть ввода A, проводимость патрубка учтена)',
    calc:{sourcePressureTorr:p, minHeSpeedFor10pctLs:r3(need(0.10)), minHeSpeedFor15pctLs:r3(need(0.15))},
    capacity:'58 л/с He', marginPct:pct(1e-5, p), verdict:'соответствует (запас ≥ 15 %)'}); }

/* 2. Форвакуумный насос — Pfeiffer MVP 015-2 AC: 0,5 м³/ч (50 Гц), предельное давление 3,5 гПа
      (4,5 гПа с газобалластом). Требования: (а) давление на выхлопе ТМН ниже максимального
      форвакуума HiPace 80 (22 гПа по N₂) при полной газовой нагрузке; (б) откачка объёма анализатора
      от атмосферы до 22 гПа быстрее разгона ТМН (1,7 мин). */
{ const S0 = 0.5e3/3600, pUlt = 4.5, q = 0.01*1.689e-2 + 3e-6;   // л/с; гПа (с газобалластом — худший случай); мбар·л/с (0,01 sccm He + фон)
  const pFore = pUlt + q/S0, V = 0.8 + 0.15 + 0.15 + 0.0053 + 0.05;   // анализатор, источник, детектор, линия, форлиния — л
  const t22 = V/S0*Math.log((1013.25 - pUlt)/(22 - pUlt));
  items.push({id:'backingPump', role:'Форвакуумный насос основного ТМН', selected:'Pfeiffer MVP 015-2 AC (PK T05 100 A): 0,5 м³/ч, 3,5 гПа (4,5 гПа с газобалластом), 120 Вт, 1,1 А',
    requirement:'(а) форвакуум на выхлопе ТМН < 22 гПа (макс. для HiPace 80, N₂); (б) откачка 1,15 л от атмосферы до 22 гПа быстрее разгона ТМН (102 с)',
    calc:{gasLoadMbarLs:q, foreVacuumHpa:r3(pFore), pumpDownTo22hPaS:r1(t22), turboRunUpS:102, heBackstreamingHpa:(q/S0)/1.3e7},
    capacity:'22 гПа / 102 с', marginPct:Math.min(pct(22, pFore), pct(102, t22)),
    marginDetail:{foreVacuumPct:pct(22, pFore), pumpDownPct:pct(102, t22)},
    verdict:'соответствует; штатная пара Pfeiffer HiPace 80 + MVP 015 (станция HiCube 80 Eco). Больший насос не снизит давление в анализаторе: его задают быстрота ТМН и проводимости, а обратный поток He через ТМН (K = 1,3·10⁷) ≈ 10⁻¹⁰ гПа'}); }

/* 3. Спиральный насос модулей B/C — Edwards nXDS6i (6,2 м³/ч = 1,72 л/с); в модели — установленная
      эффективная быстрота 0,8 л/с. Требование C: давление первой ступени ESI < 10 мбар при полной
      нагрузке капилляра 0,15 мм и испарении 1 мкл/мин воды. */
{ const c = B.api({}), lim = 10, sMin = c.qInMbarLs/(lim/1.15 - c.options.roughBaseMbar);
  items.push({id:'roughPumpBC', role:'Форвакуумный насос модулей B/C', selected:'Edwards nXDS6i: 6,2 м³/ч (1,72 л/с), в расчёте установленная 0,8 л/с',
    requirement:'p₁ < 10 мбар при нагрузке капилляра ESI (3,6 мбар·л/с)', calc:{loadMbarLs:r3(c.qInMbarLs), p1Mbar:r3(c.p1Mbar), minSpeedFor15pctLs:r3(sMin)},
    capacity:'0,8 л/с (уст.)', marginPct:pct(lim, c.p1Mbar), verdict:'соответствует'}); }

/* 4. Дополнительный ТМН второй ступени C — HiPace 80; требование: анализатор ≤ 1·10⁻⁵ Торр. */
{ const c = B.api({}), pa = c.analyzerTorr;
  items.push({id:'stage2Turbo', role:'ТМН второй ступени модуля C', selected:'Pfeiffer HiPace 80 (уст. 30 л/с)', requirement:'анализатор ≤ 1·10⁻⁵ Торр',
    calc:{p2Mbar:c.p2Mbar, analyzerTorr:pa}, capacity:'30 л/с', marginPct:pct(1e-5, pa), verdict:'соответствует'}); }

/* 5. Источник 24 В — нагрузки в худшем случае (сопротивление нагревателей −10 %: мощность +11 %). */
{ const loads = [
    /* 1.41: нагрев печи (40 Вт), перехода (25 Вт) и горячего клапана (60 Вт) ограничен общим бюджетом контроллера 65 Вт
       (heaterBudgetW в src/core/inlet-control.js: печь и переход в приоритете, клапан получает остаток). Без бюджета пик
       прогрева 79 Вт (с −10 % R — 87,8 Вт) не помещался бы в источник; с бюджетом — 72,2 Вт, как ниже. */
    ['Нагреватель печи QX-H40 (40 Вт; −10 % R) — в бюджете нагрева 65 Вт', 40/0.9],
    ['Нагреватель перехода (25 Вт; −10 % R) — в бюджете нагрева 65 Вт; горячий клапан — остаток того же бюджета', 25/0.9],
    ['Терморегулятор 96×48 (питание 24 В)', 5],
    ['Входы DC-SSR, 2 канала', 0.3],
    ['Реле блокировок, 2 × 0,53 Вт', 1.06],
    ['Реле безопасности Pilz PNOZ X2.8P', 2.5],
    ['Пневмоклапан SMC VT307 (привод горячего клапана)', 4],
    ['ВЧ/DC-генератор: потери контура при 328 В (≈0,2 Вт), драйвер, логика, ЖКИ', 7],
    ['Вентилятор ВЧ-отсека 60 мм', 1.4]].map(([n, w]) => ({name:n, W:r1(w)}));
  const sum = loads.reduce((s, l) => s + l.W, 0);
  items.push({id:'psu24', role:'Источник питания 24 В', selected:'MEAN WELL LRS-100-24: 24 В × 4,5 А = 108 Вт, КПД 90 %, 129×97×30 мм', requirement:'сумма нагрузок 24 В в худшем случае',
    calc:{loads, totalW:r1(sum)}, capacity:'108 Вт', marginPct:pct(108, sum), verdict:'соответствует (запас в пределах 10–20 %)'}); }

/* 6. Сетевой ввод и предохранитель — ток БП 1,2 А (230 В, паспорт LRS-100) + насос 1,1 А. Для плавкой
      вставки с задержкой длительный ток ≤ 0,75·I_ном (снижение номинала по нагреву). */
{ const iIn = 1.2 + 1.1, need = iIn/0.75;
  items.push({id:'mainsFuse', role:'Предохранитель ввода C14 (5×20 мм, T)', selected:'T 4 А (было T 6,3 А)', requirement:'I_ном ≥ ток блока / 0,75 = ' + r3(need) + ' А; пуск двигателя насоса и бросок БП 50 А (холодный) без срабатывания',
    calc:{inputCurrentA:iIn, minRatedA:r3(need)}, capacity:'4 А', marginPct:pct(4, need), verdict:'T 3,15 А даёт лишь 2,7 % к требованию; ближайший стандартный номинал с запасом — T 4 А'}); }

/* 7. ВЧ-генератор (требование БД): V₀₋п и U для самого тяжёлого иона базы (Au⁺, m/z 196,967) в вершине
      диаграммы Матье a = 0,23699, q = 0,70600; r₀ = 4 мм, f = 1,2 МГц (формула quadOperatingPoint). */
{ const AMU = 1.66053906892e-27, E0 = 1.602176634e-19, w = 2*Math.PI*1.2e6, r0 = 4e-3;
  const k = m => m*AMU*w*w*r0*r0/E0, m = 196.967, V = 0.706*k(m)/4, U = 0.23699*k(m)/8;
  items.push({id:'rfGenerator', role:'ВЧ/DC-генератор КМС', selected:'обобщённый предел симулятора 6 кВ (0-п) не изменялся',
    requirement:'Au⁺ (m/z 196,967) в вершине стабильности', calc:{VperAmu:r3(0.706*k(1)/4), V0pV:r1(V), UdcV:r1(U), rating15pctV:r1(V*1.15), ratingU15pctV:r1(U*1.15)},
    capacity:'6000 В (0-п)', marginPct:pct(6000, V), verdict:'для базы веществ достаточно генератора 0…380 В (0-п), ±65 В DC; предел 6 кВ оставлен ради конструктора реакций (m/z до ≈3600)'}); }

const out = {revision:'1.32', generated:new Date().toISOString().slice(0,10), rule:'запас 10–15 % по ограничивающему параметру', items};
const dir = path.join(root, 'engineering/revision-1.32'); fs.mkdirSync(dir, {recursive:true});
fs.writeFileSync(path.join(dir, 'component-sizing.json'), JSON.stringify(out, null, 2) + '\n');
for(const it of items) console.log((it.marginPct >= 10 ? 'OK  ' : 'LOW ') + it.id.padEnd(14) + String(it.marginPct).padStart(8) + ' %  ' + it.selected);
