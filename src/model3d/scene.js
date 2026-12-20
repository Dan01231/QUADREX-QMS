/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ======================================================================
   3D-МОДЕЛЬ КВАДРУПОЛЯ — параметрическая сборка, импорт OBJ, видимость частей
   ====================================================================== */
const MM = 0.1; // масштаб сцены: 1 мм реального прибора = 0.1 юнита Three.js
const IDEAL_ROD_TO_R0_RATIO = 1.1468; // каноническое отношение r_стержня/r0 ≈ 1.1468 — круглые стержни именно такого радиуса наилучшим образом приближают идеальное гиперболическое поле

// Огибающая краевого поля (fringe field): на входе и выходе стержней реальное поле не включается
// мгновенно, а нарастает/спадает плавно на длине порядка апертуры r0 (см. Dawson, "Quadrupole Mass
// Spectrometry", гл.5 — эмпирическое правило "эффективная длина ≈ механическая − (1.0…1.2)·r0" для
// гиперболических/круглых стержней). Используем приподнятый косинус — гладкая (C¹) аппроксимация
// без точного полевого расчёта по уравнению Лапласа, но качественно верная: она заменяет резкий
// скачок поля плавным фронтом длиной Lf на каждом конце пролёта.
function fringeFactor(xi, xiMax, Lf){
  if(Lf<=0) return 1;
  if(xi<=0 || xi>=xiMax) return 0;
  if(xi<Lf) return 0.5*(1-Math.cos(Math.PI*xi/Lf));
  if(xi>xiMax-Lf) return 0.5*(1-Math.cos(Math.PI*(xiMax-xi)/Lf));
  return 1;
}
function mathieuDeriv(state, xi, a, q, theta0, xiMax, fringeLen){
  const {x,vx,y,vy} = state;
  const env = fringeLen>0 ? fringeFactor(xi, xiMax, fringeLen) : 1;
  const coeff = env*(a - 2*q*Math.cos(2*xi+theta0));
  return {x:vx, vx:-coeff*x, y:vy, vy:coeff*y};
}
function mathieuStepRK4(state, xi, dxi, a, q, theta0, xiMax, fringeLen){
  const add=(s,d,f)=>({x:s.x+f*d.x, vx:s.vx+f*d.vx, y:s.y+f*d.y, vy:s.vy+f*d.vy});
  const k1 = mathieuDeriv(state, xi, a, q, theta0, xiMax, fringeLen);
  const k2 = mathieuDeriv(add(state,k1,dxi/2), xi+dxi/2, a, q, theta0, xiMax, fringeLen);
  const k3 = mathieuDeriv(add(state,k2,dxi/2), xi+dxi/2, a, q, theta0, xiMax, fringeLen);
  const k4 = mathieuDeriv(add(state,k3,dxi), xi+dxi, a, q, theta0, xiMax, fringeLen);
  return {
    x:  state.x  + dxi/6*(k1.x +2*k2.x +2*k3.x +k4.x),
    vx: state.vx + dxi/6*(k1.vx+2*k2.vx+2*k3.vx+k4.vx),
    y:  state.y  + dxi/6*(k1.y +2*k2.y +2*k3.y +k4.y),
    vy: state.vy + dxi/6*(k1.vy+2*k2.vy+2*k3.vy+k4.vy)
  };
}
// Длина пролёта демонстрационного иона на вкладке «3D» считается физически: ξmax = π·n,
// где n = f·L/v<sub>z</sub> — реальное число периодов ВЧ за пролёт иона массы 100 а.е.м. с заданной
// осевой энергией через фильтр текущей длины L (та же формула, что и в расчёте спектра).
const DEMO_ION_MASS_AMU = 100;
function energyToXiMax(energyEV){
  const L = typeof quadConfig!=='undefined'&&quadConfig?quadConfig.rodLength:300;
  // Число вершин при отображении ограничивается отдельно от времени полёта.
  return Math.PI*rfCyclesInFilter(DEMO_ION_MASS_AMU,energyEV,L,RF_FREQ_HZ);
}
// Эмпирический коэффициент длины фронта краевого поля в долях r0 (см. комментарий у fringeFactor).
const FRINGE_LEN_R0_MULT = 1.15;
function computeIonTrajectory(a, q, opts={}){
  const xiMax = opts.xiMax!==undefined ? opts.xiMax : 26;
  const dxi = opts.dxi!==undefined ? opts.dxi : ionFlightStep(xiMax);
  if(!Number.isFinite(a)||!Number.isFinite(q)||!Number.isFinite(xiMax)||xiMax<0||!Number.isFinite(dxi)||dxi<=0||xiMax/dxi>200000||[opts.theta0,opts.x0,opts.y0,opts.vx0,opts.vy0].some(v=>v!==undefined&&!Number.isFinite(v)))throw new Error('Недопустимые параметры траектории');
  // θ₀ — угол ВЧ в градусах. Удвоение относится только ко времени ξ=ωt/2.
  const theta0=((opts.theta0??0)%360)*Math.PI/180;
  // Математическая граница стабильности нормализована до r = 1.0
  const math_r0 = 1.0;
  const fringeOn = opts.fringeFieldsOn!==undefined ? opts.fringeFieldsOn : true;
  // Длина фронта в физических мм -> доля от полной длины пролёта -> в единицах ξ.
  const fringeLen = (fringeOn && quadConfig && quadConfig.rodLength>0)
    ? xiMax * Math.min(0.45, (FRINGE_LEN_R0_MULT*quadConfig.r0)/quadConfig.rodLength)
    : 0;
  let state = {
    x: opts.x0!==undefined ? opts.x0 : 0.35, vx: opts.vx0!==undefined ? opts.vx0 : 0,
    y: opts.y0!==undefined ? opts.y0 : 0.22, vy: opts.vy0!==undefined ? opts.vy0 : 0
  };
  const trace=!opts.stabilityOnly;
  const points=trace?[{xi:0,x:state.x,y:state.y}]:null;
  if(Math.hypot(state.x,state.y)>=math_r0)return {points,stable:false,hitIndex:0,fringeLen};
  // Сохраняем меньше точек только для отображения большого пучка.
  // Каждая промежуточная точка РК4 участвует в проверке апертуры.
  const stride=Number.isInteger(opts.recordStride)&&opts.recordStride>0?opts.recordStride:1;
  let xi=0,index=0;
  const radius2=s=>s.x*s.x+s.y*s.y;
  const radial=s=>s.x*s.vx+s.y*s.vy;
  while(xi<xiMax){
    const left=xiMax-xi, step=left<=dxi+32*Number.EPSILON*xiMax?left:dxi;
    if(!(step>0)||xi+step===xi)throw new Error('Недопустимые параметры траектории');
    const next=mathieuStepRK4(state,xi,step,a,q,theta0,xiMax,fringeLen);
    if(!Number.isFinite(next.x)||!Number.isFinite(next.y)||!Number.isFinite(next.vx)||!Number.isFinite(next.vy))
      throw new Error('Недопустимое численное состояние траектории');
    let upper=step,edge=next;
    // Около касания оба конца шага могут лежать внутри апертуры.
    // Проверяем максимум при смене знака производной r². На отрезках
    // вдали от границы оценка по скоростям позволяет исключить поиск.
    const rr=radius2(next);
    if(rr<1&&radial(state)>0&&radial(next)<0&&Math.max(rr,radius2(state))+2*step*Math.max(radial(state),-radial(next))>=1-1e-7){
      let lo=0,hi=step;
      for(let j=0;j<24;j++){
        const m=(lo+hi)/2;
        const s=mathieuStepRK4(state,xi,m,a,q,theta0,xiMax,fringeLen);
        if(radial(s)>0)lo=m;else hi=m;
      }
      upper=(lo+hi)/2;
      edge=mathieuStepRK4(state,xi,upper,a,q,theta0,xiMax,fringeLen);
    }
    if(radius2(edge)>=1){
      if(!trace)return {points:null,stable:false,hitIndex:null,fringeLen};
      // Уточняем время первого пересечения внутри шага. Все координаты
      // конечной точки получаем повторным шагом из того же состояния.
      let lower=0;
      for(let j=0;j<32;j++){
        const mid=(lower+upper)/2;
        const candidate=mathieuStepRK4(state,xi,mid,a,q,theta0,xiMax,fringeLen);
        if(radius2(candidate)>=1){upper=mid;edge=candidate;}else lower=mid;
      }
      points.push({xi:Math.min(xiMax,xi+upper),x:edge.x,y:edge.y});
      return {points,stable:false,hitIndex:points.length-1,fringeLen};
    }
    state=next;xi=Math.min(xiMax,xi+step);index++;
    if(trace&&(index%stride===0||xi===xiMax))points.push({xi,x:state.x,y:state.y});
  }
  return {points,stable:true,hitIndex:null,fringeLen};
}
// Один опыт на сайте и в 3D. Настройка генератора меняется, а в
// фильтр каждый раз влетает тот же однозарядный молекулярный ион.
function nitrogenFlightSettings(setting){
  if(!Number.isFinite(setting)||setting<26||setting>30||Math.abs(Math.round(setting*10)-setting*10)>1e-8)
    throw new RangeError('m/z: 26…30');
  const mz=2*EI_ATOM_U.N-EI_ELECTRON_U,ratio=setting/mz;
  const a0=.22,q0=.69,energyEV=10;
  const xiMax=Math.PI*rfCyclesInFilter(mz,energyEV,quadConfig.rodLength,RF_FREQ_HZ);
  const {U,V}=quadOperatingPoint(setting,a0,q0,quadConfig.r0,RF_FREQ_HZ);
  return {a:a0*ratio,q:q0*ratio,a0,q0,mz,setting,U,V,energyEV,xiMax,
    x0:.1,y0:.1,vx0:0,vy0:0,theta0:0,fringeFieldsOn:true};
}
// Простой детерминированный ГПСЧ (mulberry32), чтобы пучок ионов был воспроизводим между прогонами
function mulberry32(seed){
  return function(){
    seed |= 0; seed = (seed+0x6D2B79F5)|0;
    let t = Math.imul(seed ^ seed>>>15, 1|seed);
    t = (t + Math.imul(t ^ t>>>7, 61|t)) ^ t;
    return ((t ^ t>>>14)>>>0) / 4294967296;
  };
}
// Симуляция пучка ионов: случайный разброс начальной позиции/фазы вокруг заданных базовых
// условий, для оценки эффективности пропускания (Transmission Efficiency) прибора.
function computeIonSwarm(a, q, baseOpts, N=60){
  const rnd = mulberry32(1337);
  const trajectories = [];
  let arrived = 0;
  for(let i=0;i<N;i++){
    const jitter = () => (rnd()-0.5);
    const opts = Object.assign({}, baseOpts, {
      x0: baseOpts.x0 + jitter()*0.12,
      y0: baseOpts.y0 + jitter()*0.12,
      vx0: baseOpts.vx0 + jitter()*0.08,
      vy0: baseOpts.vy0 + jitter()*0.08,
      theta0: rnd()*360
    });
    const traj = computeIonTrajectory(a, q, opts);
    if(traj.stable) arrived++;
    trajectories.push(traj);
  }
  return {trajectories, arrived, total:N, transmission: arrived/N};
}

/* ---- 1.37: ленивый запуск 3D-сцены (раньше лежал в конце src/model3d/obj-parser.js, удалённого вместе с импортом моделей) ---- */
let viz3d = null;
// Сначала выводим панель и сообщение, затем создаём геометрию. Повторный клик
// во время ожидания не запускает параллельную сборку второго контекста.
let qxScenePending=false, qxRestartScene=false;
function prepare3DScene(rebuild=null){
  if(qxScenePending)return window.__qxSceneReady;
  if(viz3d&&!rebuild){viz3d.onResize();return;}
  qxScenePending=true;
  window.QXGraphics?.showFrame(null);
  // На время построения блокируем только операции с недостроенной моделью.
  // Индикатор подготовки, навигация сайта и сам симулятор доступны.
  const pendingControls=Array.from(document.querySelectorAll(
    "#page-3d .qx-scene-strip, #page-3d .viz3d-toolbar, #page-3d .viz3d-sidebar, #page-3d #flightMeter, #page-3d #wiringTitle"
  )).filter(node=>!node.inert);
  for(const node of pendingControls)node.inert=true;
  const host=document.getElementById("viz3dCanvas"),tab=document.getElementById("page-3d");
  const message=document.createElement("div"),caption=document.createElement("span");
  const bar=document.createElement("progress");
  message.className="scene-message preparing";
  caption.setAttribute("role","status");
  bar.max=100;bar.value=1;
  const en=window.I18N?.lang==="en";
  bar.setAttribute("aria-label",en?"Loading the 3D model":"Загрузка 3D-модели");
  const phases=en?
    ["Reading components","Assembling the instrument","Connecting the sample inlet","Organising geometry","Lighting the workshop","Preparing materials","Drawing the first frame"]:
    ["Читаем детали","Собираем установку","Подключаем тракт ввода","Готовим геометрию","Освещаем мастерскую","Готовим материалы","Рисуем первый кадр"];
  caption.textContent=phases[0];
  message.append(caption,bar);
  host.setAttribute("aria-busy","true");
  if(rebuild)host.append(message);
  else host.replaceChildren(message);
  const prepared=!rebuild&&window.QXCSG?.prepareFixed?.();
  // Обычные вкладки и расчёты остаются доступны, пока строится модель.
  // В неактивной вкладке requestAnimationFrame может совсем остановиться.
  const resume=()=>window.scheduler?.yield ? window.scheduler.yield() : new Promise(r=>setTimeout(r,0));
  async function drive(steps){
    let last=performance.now();
    for(;;){
      const item=steps.next();
      if(item.done)return item.value;
      const n=Math.floor(item.value);
      const title=phases[n<7?0:n<36?1:n<55?2:n<68?3:n<80?4:n<96?5:6];
      if(caption.textContent!==title)caption.textContent=title;
      const progress=rebuild?Math.min(99,Math.round(n*1.46)):n;
      if(progress!==bar.value)bar.value=progress;
      if(performance.now()-last>=9||n===96){await resume();last=performance.now();}
    }
  }
  window.__qxSceneReady=new Promise(resolve=>{
    let timer;
    const begin=async()=>{
      if(!timer)return;
      clearTimeout(timer);timer=0;
      try{
        if(prepared)await prepared;
        if(rebuild){
          // На смене тракта сохраняем контекст, освещение и уже загруженные текстуры.
          await rebuild(drive);
          viz3d?.onResize();
          window.QXGraphics?.showFrame(window._qx3d?.qualityState?.());
        }else if(tab.classList.contains("active")){
          const revision=window.QXInlets?.sceneRevision;
          await init3DIfNeeded(drive);
          if(viz3d){
            // Если во время первой загрузки выбрали другой тракт, не показываем
            // смешанную сборку из двух модулей.
            if(revision!==window.QXInlets?.sceneRevision)qxRestartScene=true;
            else viz3d.onResize();
          }
        }
      }catch(error){
        console.error(error);
        viz3d?.dispose?.();viz3d=null;
        const warning=document.createElement("div");
        warning.className="scene-message";warning.setAttribute("role","alert");
        warning.textContent=en?"Could not load the assembly. Reopen the 3D tab to retry.":
          "Не удалось собрать установку. Повторно откройте вкладку 3D.";
        host.replaceChildren(warning);
      }finally{
        message.remove();host.removeAttribute("aria-busy");qxScenePending=false;
        for(const node of pendingControls)node.inert=false;
        if(typeof syncQualityUI==="function")syncQualityUI();
        if(qxRestartScene){
          qxRestartScene=false;
          reinit3D();
          if(qxScenePending){resolve(window.__qxSceneReady);return;}
        }
        resolve();
      }
    };
    timer=setTimeout(begin,220);
    requestAnimationFrame(()=>{if(timer)requestAnimationFrame(begin);});
  });
  return window.__qxSceneReady;
}
async function init3DIfNeeded(progress){
  if(viz3d) { viz3d.onResize(); return; }
  const container=document.getElementById("viz3dCanvas");
  const warn=(ru,en)=>{
    const box=document.createElement("div");
    box.className="scene-message";
    box.setAttribute("role","status");
    box.textContent=window.I18N?.lang==="en"?en:ru;
    container.replaceChildren(box);
  };
  if(typeof THREE==="undefined"){
    warn("Библиотека Three.js не загрузилась. Проверьте комплект файлов. Расчёты и графики доступны на вкладке «Симулятор».",
         "Three.js did not load. Check the application files. Calculations and charts remain available in Simulator.");
    return;
  }
  try{
    // Показ устройства не запускает цикл ввода пробы.
    viz3d=await create3DScene(container,progress);
  }catch(e){
    console.error(e);
    const noGl=/webgl|context/i.test(String(e.message));
    if(noGl)warn("WebGL недоступен. Включите аппаратное ускорение в браузере или откройте модель в другом браузере. Расчёты и графики доступны на вкладке «Симулятор».",
                 "WebGL is unavailable. Enable browser hardware acceleration or try another browser. Calculations and charts remain available in Simulator.");
    else warn("Не удалось собрать 3D-модель. Откройте вкладку повторно. Расчёты и графики работают отдельно.",
              "The 3D model could not be prepared. Reopen this tab to retry. Calculations and charts work independently.");
  }
}

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/scene.js");
