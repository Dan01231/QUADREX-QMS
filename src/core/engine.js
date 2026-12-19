/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ======================================================================
   ОБОБЩЁННЫЙ ФИЗИЧЕСКИЙ ДВИЖОК
   ====================================================================== */
function mzOf(sp){ return sp.charge===0 ? NaN : sp.mass/Math.abs(sp.charge); }

/* ---- изотопные распределения ----
   Реальный масс-спектр — это изотопная картина, а не одиночная линия на средней массе.
   Табличные данные IUPAC/CIAAW: [масса изотопа (а.е.м.), распространённость (%)]. */
const ISOTOPE_TABLE = {
  H:  [[1.00782503223,99.9885],[2.01410177812,0.0115]],
  C:  [[12,98.93],[13.00335483507,1.07]],
  N:  [[14.00307400443,99.636],[15.00010889888,0.364]],
  O:  [[15.99491461957,99.757],[16.99913175650,0.038],[17.99915961286,0.205]],
  S:  [[31.97207,94.99],[32.97146,0.75],[33.96787,4.25],[35.96708,0.01]],
  Cl: [[34.96885,75.76],[36.96590,24.24]],
  // Ti/Cu/Au добавлены в фазе 23 под прогоны ионизации электронным ударом (в фазе 24 сборная
  // система шести веществ разделена на отдельные, таблица нужна всем пяти). Проверка: взвешенная
  // сумма должна воспроизводить табличную среднюю массу IUPAC, иначе линия спектра уедет.
  // Ti: 8,25+7,44+73,72+5,41+5,18 = 100,00 %; Σ m·ab = 47,86674 (IUPAC 47,867).
  Ti: [[45.95263,8.25],[46.95175879,7.44],[47.94794198,73.72],[48.94787,5.41],[49.94479,5.18]],
  Fe: [[53.93961,5.845],[55.93494,91.754],[56.93539,2.119],[57.93327,0.282]],
  // Cu: 69,15+30,85 = 100,00 %; Σ m·ab = 63,54604 (IUPAC 63,546). Дублет через 2 а.е.м.
  Cu: [[62.92959772,69.15],[64.92779,30.85]],
  Ag: [[106.90509,51.839],[108.90475,48.161]],
  Ce: [[135.90717,0.185],[137.90599,0.251],[139.90544,88.450],[141.90924,11.114]],
  Au: [[196.96657,100]] // моноизотопный: единственная линия, изотопная картина Au⁺ — одиночная
};
/* Изотопологи: разрешение свёртки 10⁻⁶ u; ограничение вычислительного
   бюджета и потерянная вероятность доступны в метаданных массива.
   Нормировка оставшихся линий НЕ означает полноту изотопного анализа. */
function isotopePattern(formula,z,options){
  if(!formula||!Number.isFinite(z)||!z)return null;
  const cfg=Object.assign({binWidth:1e-6,minProbability:1e-12,maxStates:4096,maxAtoms:500},options||{});
  if(!(cfg.binWidth>0)||!(cfg.maxStates>=1))throw new Error('Параметры изотопной свёртки');
  let dist=[{m:0,ab:1}],atoms=0,budgetReached=false;
  for(const el of Object.keys(formula)){
    const iso=ISOTOPE_TABLE[el],n=formula[el];
    if(!iso||!Number.isInteger(n)||n<0||(atoms+=n)>cfg.maxAtoms)return null;
    for(let k=0;k<n;k++){
      const next=new Map();
      for(const d of dist)for(const [m,percent]of iso){
        const ab=d.ab*percent/100;if(ab<cfg.minProbability)continue;
        const mass=d.m+m,key=Math.round(mass/cfg.binWidth),prev=next.get(key);
        if(prev){prev.m=(prev.m*prev.ab+mass*ab)/(prev.ab+ab);prev.ab+=ab;}else next.set(key,{m:mass,ab});
      }
      dist=[...next.values()].sort((a,b)=>b.ab-a.ab);
      if(dist.length>cfg.maxStates){dist.length=cfg.maxStates;budgetReached=true;}
      if(!dist.length)return null;
    }
  }
  const main=dist.reduce((a,b)=>a.ab>b.ab?a:b),sum=dist.reduce((a,b)=>a+b.ab,0);
  const out=dist.map(d=>({dmz:(d.m-main.m)/Math.abs(z),ab:d.ab/sum,mass:d.m})).sort((a,b)=>a.dmz-b.dmz);
  Object.defineProperty(out,'metadata',{value:{retainedProbability:sum,lostProbability:Math.max(0,1-sum),mainMass:main.m,binWidth:cfg.binWidth,budgetReached,supportedElements:Object.keys(ISOTOPE_TABLE)},enumerable:false});
  return out;
}

/* ---- Аррениус: k(T) = k_ref * exp(-Ea/R * (1/T - 1/T_ref)) ---- */
const R_GAS_KJ = 8.314e-3;      // кДж/(моль·К)
const REF_TEMPERATURE = 298.15; // K, при этой температуре паспортные k из базы данных верны
function effectiveK(rxn, T){
  const ea = rxn.ea||0;
  if(!ea) return rxn.k; // стадия без заданной Ea считается температурно-независимой
  return rxn.k * Math.exp(-ea/R_GAS_KJ*(1/T - 1/REF_TEMPERATURE));
}

/* ROS2: линейно-неявная схема второго порядка, γ=1−1/√2.
   R(z)=(1+(1−2γ)z)/(1−γz)²; L-устойчивость не гарантирует положительность.
   Допуск и положительность проверяются по полному шагу и двум полушагам.
   При исчерпании бюджета расчёт завершается ошибкой, без зажима результата. */

/* Якобиан правой части кинетики: J[i][j] = ∂(dy_i/dt)/∂y_j.
   Для стадии r = k·Π_j [A_j]^ν_j производная по реагенту A_j:
   dr/dA_j = ν_j·r/[A_j] (при [A_j] > 0; при [A_j] = 0 и ν_j ≥ 2
   производная равна 0, при ν_j = 1 — k·Π_{m≠j}). */
function buildJacobian(y, order, reactions, T, extraction){
  const n = order.length;
  const J = Array.from({length:n}, ()=> new Array(n).fill(0));
  const conc = Object.create(null); order.forEach((nm,i)=>conc[nm]=y[i]);
  reactions.forEach(rxn=>{
    const k = effectiveK(rxn, T);
    const reagents = Object.entries(rxn.reactants);
    // ставка скорости и частные производные по реагентам
    let rate = k;
    const drdA = Object.create(null);
    for(const [sp,coeff] of reagents){
      const c = Math.max(conc[sp], 0);
      rate *= Math.pow(c, coeff);
    }
    for(const [sp,coeff] of reagents){
      const c = Math.max(conc[sp], 0);
      if(c > 1e-300){
        drdA[sp] = coeff*rate/c;
      } else if(coeff === 1){
        // r = k·[A]·(остальное): dr/dA = k·(остальное) — вычислим без [A]
        let rest = k;
        for(const [sp2,coeff2] of reagents){
          if(sp2 === sp) continue;
          rest *= Math.pow(Math.max(conc[sp2],0), coeff2);
        }
        drdA[sp] = rest;
      } else {
        drdA[sp] = 0; // ν ≥ 2 при нулевой концентрации: производная 0
      }
    }
    // вклады в J: df_i/dA_j = Σ_стадий (±ν_i)·dr/dA_j
    const entries = [...reagents.map(([sp,c])=>[sp,-c]),
                     ...Object.entries(rxn.products).map(([sp,c])=>[sp,+c])];
    for(const [spI, coeffI] of entries){
      const i = order.indexOf(spI);
      if(i < 0) continue;
      for(const [spJ, drJ] of Object.entries(drdA)){
        const j = order.indexOf(spJ);
        if(j < 0) continue;
        J[i][j] += coeffI*drJ;
      }
    }
  });
  if(extraction && extraction.species){
    const idx = order.indexOf(extraction.species);
    if(idx>=0) J[idx][idx] -= extraction.kExt;
  }
  return J;
}

/* Сырой шаг ROS2 может давать отрицательные значения при большом h.
   Он не публикуется без адаптивной проверки. null означает отказ LU. */
const ROS2_GAMMA = 1 - Math.SQRT1_2; // γ = 0.29289… = 1 − 1/√2
function rosenbrockStep(y, t, dt, order, reactions, T, extraction){
  const n = y.length;
  const f = rhsGenericCore(y, order, reactions, T, extraction, false);
  const J = buildJacobian(y, order, reactions, T, extraction);
  const gh = ROS2_GAMMA*dt;
  // A = I − γhJ — одна матрица на обе стадии
  const A = J.map((row,i)=> row.map((v,j)=> (i===j?1:0) - gh*v));
  const lu = gaussLU(A, n);
  if(!lu) return null;
  // k1 = A⁻¹·f
  const k1 = luSolve(lu, f, n);
  if(!k1 || k1.some(v=>!isFinite(v))) return null;
  // k2 = A⁻¹·f(y + h·(1−2γ)·k1)
  const a21 = 1 - 2*ROS2_GAMMA;
  const y2 = y.map((v,j)=> v + dt*a21*k1[j]);
  const f2 = rhsGenericCore(y2, order, reactions, T, extraction, false);
  const k2 = luSolve(lu, f2, n);
  if(!k2 || k2.some(v=>!isFinite(v))) return null;
  return y.map((v,j)=> v + dt/2*(k1[j] + k2[j]));
}

/* LU-разложение с частичным выбором главного элемента. {LU, piv} | null. */
function gaussLU(A, n){
  const LU = A.map(r=> r.slice());
  const piv = new Array(n).fill(0);
  for(let k=0; k<n; k++){
    let p = k, mx = Math.abs(LU[k][k]);
    for(let i=k+1; i<n; i++){
      const v = Math.abs(LU[i][k]);
      if(v > mx){ mx = v; p = i; }
    }
    if(mx < 1e-300) return null; // вырожденность
    piv[k] = p;
    if(p !== k){
      const tmp = LU[k]; LU[k] = LU[p]; LU[p] = tmp;
    }
    for(let i=k+1; i<n; i++){
      LU[i][k] /= LU[k][k];
      for(let j=k+1; j<n; j++) LU[i][j] -= LU[i][k]*LU[k][j];
    }
  }
  return {LU, piv};
}
function luSolve(lu, b, n){
  const x = b.slice();
  const {LU, piv} = lu;
  // P·b вычисляется до прямой подстановки: последующие перестановки
  // уже изменили строки L, поэтому нельзя перемежать эти две операции.
  for(let k=0;k<n;k++){const p=piv[k];if(p!==k){const t=x[k];x[k]=x[p];x[p]=t;}}
  for(let i=0;i<n;i++)for(let j=0;j<i;j++)x[i]-=LU[i][j]*x[j];
  for(let i=n-1; i>=0; i--){
    for(let j=i+1; j<n; j++) x[i] -= LU[i][j]*x[j];
    x[i] /= LU[i][i];
  }
  return x;
}

let lastRunWasStiff = false; // флаг: адаптивный интегратор обнаружил жёсткую систему в последнем прогоне
let lastRunMethod = "rk4";   // какой метод реально вёл интегрирование: "rk4" | "rosenbrock"

function rhsGeneric(y, order, reactions, T, extraction){
  return rhsGenericCore(y, order, reactions, T, extraction, false);
}
/* Ядро правой части с переключаемым зажимом отрицательных концентраций.
   Явные методы (РК4) работают с зажимом: он страхует от выброса «в минус»
   на грубом шаге. Неявные стадии Розенброка зажим НЕ используют: у
   линейно-неявной схемы промежуточная стадия y + h·a21·k1 законно уходит
   в минус по быстрым модам (ровно это и есть L-устойчивое гашение), а
   зажим на стадии обнулял бы производную и ломал метод. Финальный шаг
   Розенброка по-прежнему проверяется на неотрицательность вызывающим
   кодом (adaptiveStep), поэтому физику отрицательных концентраций в
   выдачу метод пропустить не может. */
function rhsGenericCore(y, order, reactions, T, extraction, clamp){
  const conc = Object.create(null); order.forEach((n,i)=>conc[n]=clamp?Math.max(y[i],0):y[i]);
  const d = Object.create(null); order.forEach(n=>d[n]=0);
  reactions.forEach(rxn=>{
    let rate = effectiveK(rxn, T);
    // при clamp=false полином закона действующих масс вычисляется честно — включая
    // отрицательные стадийные значения (линейно-неявная схема законно туда заходит)
    const pos = sp=> clamp ? Math.max(conc[sp],0) : conc[sp];
    for(const [sp,coeff] of Object.entries(rxn.reactants)) rate *= Math.pow(pos(sp), coeff);
    for(const [sp,coeff] of Object.entries(rxn.reactants)) d[sp] -= coeff*rate;
    for(const [sp,coeff] of Object.entries(rxn.products))  d[sp] += coeff*rate;
  });
  // Непрерывный отбор пробы квадруполем: поток -kExt*[C] вместо мгновенного скачка
  if(extraction && extraction.species){
    d[extraction.species] -= extraction.kExt * (clamp ? Math.max(conc[extraction.species],0) : conc[extraction.species]);
  }
  return order.map(n=>d[n]);
}

function rk4Step(y, t, dt, order, reactions, T, extraction){
  const k1 = rhsGeneric(y, order, reactions, T, extraction);
  const y2 = y.map((v,j)=>v+dt/2*k1[j]);
  const k2 = rhsGeneric(y2, order, reactions, T, extraction);
  const y3 = y.map((v,j)=>v+dt/2*k2[j]);
  const k3 = rhsGeneric(y3, order, reactions, T, extraction);
  const y4 = y.map((v,j)=>v+dt*k3[j]);
  const k4 = rhsGeneric(y4, order, reactions, T, extraction);
  return y.map((v,j)=>v+dt/6*(k1[j]+2*k2[j]+2*k3[j]+k4[j]));
}

/* Контроль шага: ошибка удвоения, покомпонентное масштабирование и
   положительность. Сетка вывода не определяет внутренний шаг интегратора. */
const KINETICS_DEFAULTS = Object.freeze({rtol:1e-6, atol:1e-12, maxSteps:200000});
let lastIntegrationDiagnostics = null;
function isStiffOnStep(y, order, reactions, T, extraction, dt){
  const J=buildJacobian(y,order,reactions,T,extraction);
  const bound=Math.max(0,...J.map(row=>row.reduce((a,b)=>a+Math.abs(b),0)));
  return bound*Math.abs(dt)>RK4_STABILITY_LIMIT;
}
const RK4_STABILITY_LIMIT=2.785;
/* Проверка входного контракта до численного шага, включая пустой интервал. */
function validateKineticsProblem(y0,t0,t1,order,reactions,T,extraction,cfg){
  const fail=()=>{throw new Error('Недопустимые параметры интегрирования');};
  if(!Number.isFinite(t0)||!Number.isFinite(t1)||t1<t0||!Number.isFinite(T)||T<=0||!Array.isArray(order)||!order.length||order.length>128||new Set(order).size!==order.length||order.some(n=>typeof n!=='string'||!n.trim())||!Array.isArray(y0)||y0.length!==order.length||y0.some(v=>!Number.isFinite(v)||v<0)||!Array.isArray(reactions)||reactions.length>2048)fail();
  if(!Number.isFinite(cfg.rtol)||cfg.rtol<=0||!Number.isFinite(cfg.atol)||cfg.atol<=0||!Number.isSafeInteger(cfg.maxSteps)||cfg.maxSteps<1)fail();
  const names=new Set(order);
  for(const r of reactions){if(!r||!Number.isFinite(r.k)||r.k<0||(r.ea!==undefined&&!Number.isFinite(r.ea)))fail();
    for(const side of[r.reactants,r.products]){if(!side||typeof side!=='object'||Array.isArray(side))fail();for(const[n,c]of Object.entries(side))if(!names.has(n)||!Number.isSafeInteger(c)||c<1)fail();}
    const k=effectiveK(r,T);if(!Number.isFinite(k)||k<0)fail();}
  if(extraction&&(!names.has(extraction.species)||!Number.isFinite(extraction.kExt)||extraction.kExt<0))fail();
}
function integrateControlled(y0,t0,t1,order,reactions,T,extraction,options){
  const cfg=Object.assign({},KINETICS_DEFAULTS,options||{});
  validateKineticsProblem(y0,t0,t1,order,reactions,T,extraction,cfg);
  let y=y0.slice(),t=t0,h=t1-t0; const stats={accepted:0,rejected:0,rk4:0,rosenbrock:0,rtol:cfg.rtol,atol:cfg.atol,status:'OK'};
  const valid=v=>v&&v.every(x=>Number.isFinite(x)&&x>=0);
  let trials=0;
  while(t<t1){
    if(++trials>cfg.maxSteps){ stats.status='FAIL';lastIntegrationDiagnostics=stats;throw new Error('Интегратор: исчерпан бюджет шагов; результат не опубликован'); }
    h=Math.min(h,t1-t);
    if(!(h>0)||t+h===t){stats.status='FAIL';lastIntegrationDiagnostics=stats;throw new Error('Интегратор: шаг меньше машинного разрешения');}
    const stiff=isStiffOnStep(y,order,reactions,T,extraction,h);
    const method=stiff?rosenbrockStep:rk4Step,p=stiff?2:4;
    if(stiff)lastRunWasStiff=true;
    const full=method(y,t,h,order,reactions,T,extraction);
    const half=method(y,t,h/2,order,reactions,T,extraction);
    const fine=half&&method(half,t+h/2,h/2,order,reactions,T,extraction);
    let error=Infinity;
    if(valid(full)&&valid(half)&&valid(fine)) error=Math.max(0,...fine.map((v,i)=>Math.abs(v-full[i])/((2**p-1)*(cfg.atol+cfg.rtol*Math.max(Math.abs(y[i]),Math.abs(v))))));
    if(error<=1){
      y=fine;t=Math.min(t1,t+h);stats.accepted++;stats[stiff?'rosenbrock':'rk4']++;if(stiff)lastRunMethod='rosenbrock';
      h*=error===0?2:Math.max(0.3,Math.min(2,0.85*error**(-1/(p+1))));
    }else{stats.rejected++;h*=Number.isFinite(error)?Math.max(0.1,Math.min(0.5,0.8*error**(-1/(p+1)))):0.5;}
  }
  lastIntegrationDiagnostics=stats;return {y,diagnostics:stats};
}
function adaptiveStep(y,t,dt,order,reactions,T,extraction,depth){
  return integrateControlled(y,t,t+dt,order,reactions,T,extraction).y;
}
function integrateRK4Generic(y0,t0,t1,order,reactions,nSteps,T,extraction,options){
  if(!Number.isInteger(nSteps)||nSteps<1) throw new Error('Число точек сетки должно быть целым и положительным');
  if(t1<t0) throw new Error('Обратный интервал времени не поддерживается');
  const cfg=Object.assign({},KINETICS_DEFAULTS,options||{});validateKineticsProblem(y0,t0,t1,order,reactions,T,extraction,cfg);
  const ts=[t0],ys=[y0.slice()],totals={accepted:0,rejected:0,rk4:0,rosenbrock:0,status:'OK'};
  let y=y0.slice();
  for(let i=0;i<nSteps;i++){
    const a=t0+(t1-t0)*i/nSteps,b=t0+(t1-t0)*(i+1)/nSteps;
    const remaining=cfg.maxSteps-totals.accepted-totals.rejected;if(remaining<1){totals.status='FAIL';lastIntegrationDiagnostics=totals;throw new Error('Интегратор: исчерпан бюджет шагов; результат не опубликован');}
    const r=integrateControlled(y,a,b,order,reactions,T,extraction,Object.assign({},cfg,{maxSteps:remaining}));y=r.y;
    for(const k of ['accepted','rejected','rk4','rosenbrock']) totals[k]+=r.diagnostics[k];
    ts.push(b);ys.push(y.slice());
  }
  lastIntegrationDiagnostics=totals;
  return {t:ts,y:ys,diagnostics:totals};
}

function runReactorGeneric(sysDef, y0dict, tMax, extractTime, extractSpecies, fraction, T, continuous, extractDuration){
  const segments=[];let usedTrials=0;
  const integrateSegment=(...args)=>{const remaining=KINETICS_DEFAULTS.maxSteps-usedTrials;if(remaining<1)throw new Error('Интегратор: исчерпан бюджет шагов; результат не опубликован');const r=integrateRK4Generic(...args,{maxSteps:remaining});segments.push(r.diagnostics);usedTrials+=r.diagnostics.accepted+r.diagnostics.rejected;return r;};
  if(!sysDef||!sysDef.species||!y0dict||!Number.isFinite(tMax)||tMax<0||(extractTime!==null&&extractTime!==undefined&&!Number.isFinite(extractTime)))throw new Error('Недопустимые параметры интегрирования');
  const order = Object.keys(sysDef.species);
  const y0 = order.map(n=>y0dict[n]===undefined?0:y0dict[n]);
  if(extractTime>0&&extractTime<tMax&&(!order.includes(extractSpecies)||!Number.isFinite(fraction)||fraction<0||fraction>1||(continuous&&(fraction>=1||(extractDuration!==undefined&&(!Number.isFinite(extractDuration)||extractDuration<=0))))))throw new Error('Недопустимые параметры интегрирования');
  const N = 1200;
  let snapshot=null, tAll, yAll;
  lastRunWasStiff = false;
  lastRunMethod = "rk4";
  T = T===undefined ? REF_TEMPERATURE : T;

  if(extractTime===null || !(extractTime>0 && extractTime<tMax)){
    const r = integrateSegment(y0,0,tMax,order,sysDef.reactions,N,T,null);
    tAll=r.t; yAll=r.y;
  } else if(!continuous){
    // Мгновенное извлечение: скачок концентрации в точке времени
    const n1 = Math.max(2, Math.round(N*extractTime/tMax));
    const n2 = N-n1;
    const rA = integrateSegment(y0,0,extractTime,order,sysDef.reactions,n1,T,null);
    const stateBefore = rA.y[rA.y.length-1].slice();
    snapshot=Object.create(null); order.forEach((n,i)=>snapshot[n]=stateBefore[i]);
    const stateAfter = stateBefore.slice();
    const idx = order.indexOf(extractSpecies);
    if(idx>=0) stateAfter[idx] *= (1-fraction);
    const rB = integrateSegment(stateAfter,extractTime,tMax,order,sysDef.reactions,Math.max(2,n2),T,null);
    tAll = rA.t.concat(rB.t);
    yAll = rA.y.concat(rB.y);
  } else {
    // Непрерывный отбор (поток): sink-член -kExt*[C] действует на интервале [extractTime, extractTime+duration]
    const dur = Math.max(1e-6, Math.min(extractDuration||0.005, tMax-extractTime));
    const kExt = -Math.log(Math.max(1e-6, 1-fraction))/dur; // подобран так, чтобы за duration ушла заданная доля
    const t2 = Math.min(tMax, extractTime+dur);
    const n1 = Math.max(2, Math.round(N*extractTime/tMax));
    const n2 = Math.max(2, Math.round(N*(t2-extractTime)/tMax));
    const n3 = Math.max(2, N-n1-n2);
    const rA = integrateSegment(y0,0,extractTime,order,sysDef.reactions,n1,T,null);
    const stateAtStart = rA.y[rA.y.length-1].slice();
    snapshot=Object.create(null); order.forEach((n,i)=>snapshot[n]=stateAtStart[i]);
    const rB = integrateSegment(stateAtStart,extractTime,t2,order,sysDef.reactions,n2,T,{species:extractSpecies, kExt});
    const stateAfter = rB.y[rB.y.length-1].slice();
    const rC = integrateSegment(stateAfter,t2,tMax,order,sysDef.reactions,n3,T,null);
    tAll = rA.t.concat(rB.t.slice(1)).concat(rC.t.slice(1));
    yAll = rA.y.concat(rB.y.slice(1)).concat(rC.y.slice(1));
  }
  const yByName=Object.create(null); order.forEach((n,i)=>yByName[n]=yAll.map(row=>row[i]));
  const totals={accepted:0,rejected:0,rk4:0,rosenbrock:0};for(const seg of segments)for(const k of Object.keys(totals))totals[k]+=seg[k];
  const methodsUsed=['rk4','rosenbrock'].filter(k=>totals[k]>0);
  return {order,t:tAll,y:yByName,snapshot,stiff:lastRunWasStiff,method:totals.rosenbrock?'rosenbrock':'rk4',methodsUsed,diagnostics:{segments,totals,rtol:KINETICS_DEFAULTS.rtol,atol:KINETICS_DEFAULTS.atol,status:'OK'}};
}

const PROTON_MASS = 1.007276;
// Вершина первой зоны устойчивости диаграммы Матьё (табличные значения, см. напр. Dawson,
// "Quadrupole Mass Spectrometry and Its Applications", гл.2 — стандартные справочные величины,
// точность ~5 знаков достаточна для инженерных оценок формы пика).
/* Граница первой зоны устойчивости уравнений Матьё a(q) — разложения
   характеристических кривых b₁(q) (βx = 1) и −a₀(q) (βy = 0) по степеням q
   (McLachlan, «Theory and Application of Mathieu Functions»). */
function mathieuZoneBoundary(q){
  const bx = 1 - q - q*q/8 + q*q*q/64 - Math.pow(q,4)/1536;          // b₁(q): βx = 1
  const by = q*q/2 - 7*Math.pow(q,4)/128 + 29*Math.pow(q,6)/2304;    // −a₀(q): βy = 0
  return Math.max(0, Math.min(bx, by));
}
const MATHIEU_APEX_A = 0.23699;
const MATHIEU_APEX_Q = 0.70600;

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/core/engine.js");
