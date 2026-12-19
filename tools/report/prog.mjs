// Расчёт контрольных величин программой QUADREX-QMS (модули из текущего дерева исходников) — результаты для сверки со справочными данными
import fs from 'node:fs'; import path from 'node:path'; import {loadCore, OUT} from './core.mjs';
const T = loadCore(), J = x => JSON.parse(T('JSON.stringify(' + x + ')'));
const out = {};
// 1) Матьё: граница первой зоны (ряд McLachlan) и численная граница (RK4 + тест устойчивости)
out.mathieu = {apex: J('[MATHIEU_APEX_A, MATHIEU_APEX_Q]'), series: [], numeric: []};
for(let i = 1; i <= 95; i++){ const q = i/100; out.mathieu.series.push([q, J(`mathieuZoneBoundary(${q})`)]); }
T(`globalThis.__aMax = q => { let lo = 0, hi = .30; if(!isStableAtRhoQ(1e-9/q, q)) return 0; for(let k = 0; k < 22; k++){ const m = (lo + hi)/2; if(isStableAtRhoQ(m/q, q)) lo = m; else hi = m; } return lo; }`);
for(let i = 2; i <= 92; i += 2){ const q = i/100; out.mathieu.numeric.push([q, J(`__aMax(${q})`)]); }
T(`globalThis.__qMax = () => { let lo = .85, hi = .95; for(let k = 0; k < 30; k++){ const m = (lo + hi)/2; if(isStableAtRhoQ(0, m)) lo = m; else hi = m; } return lo; }`);
out.mathieu.qMaxA0 = J('__qMax()');
// 2) рабочие напряжения на стержнях в вершине зоны
out.config = J('{r0mm: quadConfig.r0, rodLengthMm: quadConfig.rodLength, fHz: RF_FREQ_HZ, e: ECHARGE, u: AMU_KG, c: C_LIGHT, uMeV: AMU_MEV, R: R_GAS_KJ, Tref: REF_TEMPERATURE, lambdaP: MEAN_FREE_PATH_CONST_CM_TORR}');
out.voltages = [1, 2, 4, 12, 18, 28, 40, 44, 69, 100, 131, 197, 219, 300, 502].map(m => ({m, ...J(`quadOperatingPoint(${m}, MATHIEU_APEX_A, MATHIEU_APEX_Q, quadConfig.r0, RF_FREQ_HZ)`)}));
// 3) осевая скорость иона (релятивистская) и число периодов ВЧ
out.ionSpeed = [];
for(const m of [1.00782503223, 12, 28, 100, 196.96657]) for(const E of [1, 10, 100, 1e4, 1e6, 1e8, 5e8])
  out.ionSpeed.push({m, E, beta: J(`ionBeta(${m}, ${E})`), v: J(`ionAxialSpeed(${m}, ${E})`), n: J(`rfCyclesInFilter(${m}, ${E}, quadConfig.rodLength, RF_FREQ_HZ)`)});
// 4) длина свободного пробега: модель вакуума КМС (воздух/N2) и число Кнудсена в модели A (He)
out.mfp = [1e-7, 1e-6, 1e-5, 1e-4, 1e-3, 1e-2].map(p => ({pTorr: p, ...J(`computeVacuumEffects(${p}, 30)`)}));
out.knudsen = [1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 1e-1, 1].map(p => ({pMbar: p, dMm: 16.128, Kn: J(`QXInletFlow.knudsen(${p}, 16.128, 293.15)`)}));
// 5) проводимость короткой трубы (He) и эффективная быстрота откачки
out.conductance = {nominal: J('inletVacuumEstimate()'), sweep: []};
for(const L of [0, 2, 4, 8, 12, 16.128, 21, 24, 32, 40, 48, 64, 80]) out.conductance.sweep.push({dMm: 16.128, LMm: L, ...J(`(()=>{const r=inletVacuumEstimate({lengthMm:${L}});return {C:r.conductanceHeLs,S:r.effectiveLs};})()`)});
// 6) пересчёт потока sccm -> мбар·л/с
out.sccm = [273.15, 293.15, 298.15].map(t => ({T: t, q: J(`QXInletFlow.sccmToThroughput(1, ${t})`)}));
// 7) откачка: однообъёмная модель и сеть (переходный и установившийся режимы)
out.pumpdown = {V: 2.0, S: 20, Q: 1e-3, p0: 1000, points: []};
T('globalThis.__p = 1000');
for(let i = 0; i <= 60; i++){ const t = i*0.05; out.pumpdown.points.push([t, J(`QXInletFlow.advance(1000, 2.0, 20, 1e-3, ${t})`)]); }
const net = {nodes: [{id: 'ch', volumeL: 2.0, speedLs: 0, loadMbarLs: 1e-4}, {id: 'pump', volumeL: 0.5, speedLs: 67, loadMbarLs: 0}], edges: [{id: 'tube', a: 'ch', b: 'pump', conductanceLs: 25, diameterMm: 16}]};
out.network = {config: net, steady: J(`QXVacuumNetwork.steady(${JSON.stringify(net)})`), transient: []};
for(const t of [0, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2]) out.network.transient.push([t, J(`QXVacuumNetwork.advance(${JSON.stringify(net)}, [1e-2, 1e-3], ${t}).pressuresMbar`)]);
// 8) кинетика: последовательная A->B->C, обратимая, второго порядка, жёсткая задача Робертсона
const series = (y0, t1, sp, rs, n) => J(`(()=>{const r=integrateRK4Generic(${JSON.stringify(y0)},0,${t1},${JSON.stringify(sp)},${JSON.stringify(rs)},${n},298.15,null);return {t:r.t, y:r.y};})()`);
out.kin = {
  abc: series([1, 0, 0], 10, ['A', 'B', 'C'], [{reactants: {A: 1}, products: {B: 1}, k: 1.0}, {reactants: {B: 1}, products: {C: 1}, k: 0.4}], 200),
  rev: series([1, 0], 5, ['A', 'B'], [{reactants: {A: 1}, products: {B: 1}, k: 3}, {reactants: {B: 1}, products: {A: 1}, k: 1}], 100),
  second: series([1, 0], 5, ['A', 'B'], [{reactants: {A: 2}, products: {B: 1}, k: 2}], 100),
  rober: [1e-3, 1e-2, 0.1, 1, 10, 40, 100, 1e3, 1e4].map(t => ({t, y: J(`(()=>{const r=integrateRK4Generic([1,0,0],0,${t},['A','B','C'],[{reactants:{A:1},products:{B:1},k:.04},{reactants:{B:1,C:1},products:{A:1,C:1},k:1e4},{reactants:{B:2},products:{B:1,C:1},k:3e7}],10,298.15,null);return r.y[r.y.length-1];})()`)}))
};
// 9) Аррениус: k(T) из базы (k при 298,15 K и Ea)
out.arrhenius = [{k: 180, ea: 30}, {k: 2.0, ea: 50}, {k: 80, ea: 55}].map(r => ({...r, pts: [250, 273.15, 298.15, 323.15, 373.15, 473.15, 573.15].map(t => [t, J(`effectiveK(${JSON.stringify(r)}, ${t})`)])}));
// 10) изотопы: таблица программы и картины Cl2+, C6H5Cl+ (по изотопной свёртке программы)
out.iso = {table: J('ISOTOPE_TABLE'), cl2: J('isotopePattern({Cl:2},1)'), ccl4: J('isotopePattern({C:1,Cl:4},1)'), c6h5cl: J('isotopePattern({C:6,H:5,Cl:1},1)'), fe: J('isotopePattern({Fe:1},1)')};
// 11) теплового модель A: прогрев двух тел (печь, переход) и установившаяся температура
out.thermal = {powers: [8, 6], curve: []};
T('globalThis.__y = [298.15, 298.15]');
out.thermal.balanceResidualJ = 0;
for(let i = 0; i <= 120; i++){
  if(i){
    const step = J('QXInletThermal.advance(__y, [8, 6], 60)');
    T('globalThis.__y = ' + JSON.stringify(step.temperaturesK));
    out.thermal.balanceResidualJ += step.balanceResidualJ;
  }
  out.thermal.curve.push([i*60, J('__y')]);
}
out.thermal.params = J('QXInletThermal.parameters()');
fs.writeFileSync(path.join(OUT, 'prog.json'), JSON.stringify(out, null, 1)); console.log('prog.json ->', OUT);
console.log('ok', Object.keys(out).join(' '), 'qMax', out.mathieu.qMaxA0);
