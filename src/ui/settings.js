/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ======================================================================
   НАСТРОЙКИ: тема оформления и качество рендеринга 3D-модели.
   Хранятся в localStorage и применяются как при загрузке, так и «на лету».
   ====================================================================== */
const SettingsStore = (function(){
  const KEY = "quadrex.settings.v1";
  const defaults = { theme:"dark", perfMode:false, perfAuto:true, shadows:true, aa:true, eduMode:true, autosaveSession:true, a11y:false, navAdaptive:false, pixelRatio:"auto" };
  function load(){
    try{
      const raw = localStorage.getItem(KEY);
      if(!raw) return Object.assign({}, defaults);
      return Object.assign({}, defaults, JSON.parse(raw));
    }catch(e){ return Object.assign({}, defaults); }
  }
  let state = load();
  function persist(){ try{ localStorage.setItem(KEY, JSON.stringify(state)); }catch(e){} }
  return {
    get(){ return Object.assign({}, state); },
    set(key, value){ state[key] = value; persist(); },
    setMany(obj){ Object.assign(state, obj); persist(); },
    reset(){ state = Object.assign({}, defaults); persist(); return this.get(); }
  };
})();
window.SettingsStore = SettingsStore;

function applyTheme(theme){
  document.documentElement.setAttribute("data-theme", theme);
  const db = document.getElementById("themeDarkBtn"), lb = document.getElementById("themeLightBtn");
  if(db) db.classList.toggle("active", theme==="dark");
  if(lb) lb.classList.toggle("active", theme==="light");
  [$("kineticsChart"), $("spectrumChart")].forEach(canvas=>{
    if(canvas && canvas._lastArgs){
      const a = canvas._lastArgs;
      drawLineChart(canvas, a.series, a.xLabel, a.yLabel, a.vLine, a.fillArea, a.markers);
    }
  });
  drawStabilityDiagram();
  /* легенды и числовые показания получают адаптированный к теме цвет серии */
  document.querySelectorAll(".legend-dot[data-c]").forEach(el=>{ el.style.background = displayColor(el.dataset.c); });
  document.querySelectorAll(".readout .num[data-c]").forEach(el=>{ el.style.color = displayColor(el.dataset.c); });
  /* фон 3D-сцены следует теме без пересоздания WebGL-контекста */
  if(viz3d && viz3d.setBackground) viz3d.setBackground(themeColor("--scene-bg") || "#0b0f14");
  /* акцентные элементы сцены (метка центра вращения, контур выделенной модели) — тоже:
     в тёмной теме янтарные, в светлой синие, вслед за переменной --amber */
  if(viz3d && viz3d.setAccent) viz3d.setAccent();
}

function detectWeakDevice(device = navigator){
  // Firefox и WebKit могут не сообщать объём памяти. Порог применим только
  // к известным значениям. Настройка качества остаётся доступной вручную.
  const reported = value=>Number.isFinite(value)&&value>0 ? value : null;
  const cores = reported(device.hardwareConcurrency);
  const mem = reported(device.deviceMemory);
  const isMobile = /Android|iPhone|iPad|iPod|Mobile|Silk|Windows Phone/i.test(device.userAgent||"");
  const weak = isMobile || (cores!==null && cores<=4) || (mem!==null && mem<=4);
  return {weak,cores,mem,isMobile};
}

/* Пересоздаёт 3D-сцену с обновлёнными настройками качества (сглаживание, плотность пикселей
   меняются только в момент создания WebGL-контекста). Если вкладка 3D не открыта — просто
   сбрасывает кэш, сборка произойдёт заново при следующем переходе на неё. */
function reinit3D(){
  const container = document.getElementById("viz3dCanvas");
  viz3d?.dispose?.();
  viz3d = null;
  if(container) container.innerHTML = "";
  const page3d = document.getElementById("page-3d");
  if(page3d && page3d.classList.contains("active")) init3DIfNeeded();
}

function syncSettingsUI(){
  const s = SettingsStore.get();
  applyTheme(s.theme);
  document.getElementById("perfModeToggle").checked = s.perfMode;
  document.getElementById("perfAutoToggle").checked = s.perfAuto;
  document.getElementById("settingsShadowToggle").checked = s.shadows;
  document.getElementById("settingsAAToggle").checked = s.aa;
  document.getElementById("a11yToggle").checked = !!s.a11y;
  applyA11y(!!s.a11y);
  document.getElementById("vis_shadows").checked = s.shadows;
  syncPixelRatioUI(s);
}
/* 1.42: ПЛОТНОСТЬ ПИКСЕЛЕЙ — РАБОЧАЯ НАСТРОЙКА. До 1.42 строка только сообщала предел (до 2×, в облегчённом режиме 1×)
   и ничего не меняла. Теперь выбор «Авто / 1× / 1,5× / 2×»: во сколько раз плотнее пикселей экрана рисуется сцена
   (renderer.setPixelRatio). Выше плотности экрана — сглаживание избыточной выборкой: на обычном мониторе 1,5–2× делает
   цифры шкал и тонкие кромки чётче ценой нагрузки на видеокарту; на экране Retina/HiDPI 1× снижает нагрузку.
   «Авто» — как у экрана, не больше 2×; облегчённый режим всегда даёт 1×. Применяется сразу, без пересоздания сцены. */
function effectivePixelRatio(s){
  s = s || SettingsStore.get();
  const dpr = window.devicePixelRatio || 1;
  if(s.perfMode) return 1;
  if(s.pixelRatio === "auto" || !(+s.pixelRatio > 0)) return Math.min(dpr, 2);
  return Math.min(2, Math.max(1, +s.pixelRatio));
}
window.effectivePixelRatio = effectivePixelRatio;
function fmtRatio(v){ const t = String(Math.round(v * 100) / 100); return (window.I18N && window.I18N.lang === "en" ? t : t.replace(".", ",")) + "×"; }
function syncPixelRatioUI(s){
  s = s || SettingsStore.get();
  const sel = s.perfMode ? null : String(s.pixelRatio || "auto");
  document.querySelectorAll("#pixelRatioSwitch [data-px]").forEach(b=>{
    b.classList.toggle("active", b.dataset.px === sel);
    b.disabled = !!s.perfMode;
  });
  const note = document.getElementById("pixelRatioNote"), en = window.I18N && window.I18N.lang === "en";
  /* строка с числами — не ключ словаря: язык выбирается здесь, при смене языка (i18n:changed) строка пересобирается */
  if(note) note.textContent = s.perfMode
    ? (en ? "Now 1×: lightweight 3D mode" : "Сейчас 1×: облегчённый режим 3D")
    : (en ? "Now " : "Сейчас ") + fmtRatio(effectivePixelRatio(s)) + (en ? ", screen density " : ", плотность экрана ") + fmtRatio(window.devicePixelRatio || 1) + frameSize(en);
}
/* 1.44: размер кадра 3D в точках — видно, что настройка действует (при 2× кадр вдвое больше по каждой стороне, чем при 1×) */
function frameSize(en){
  const c = document.querySelector("#page-3d canvas");
  if(!c || !c.width || !c.height) return "";
  return (en ? "; 3D frame " : "; кадр 3D — ") + c.width + "×" + c.height + (en ? " px" : " точек");
}
window.addEventListener("i18n:changed", ()=> syncPixelRatioUI());
/* при открытии вкладки «Настройки» строка обновляется: сцена могла быть создана или изменить размер после прошлого показа */
document.addEventListener("click", e=>{ if(e.target.closest && e.target.closest('.tab-btn[data-page="page-settings"]')) setTimeout(()=> syncPixelRatioUI(), 0); });
document.querySelectorAll("#pixelRatioSwitch [data-px]").forEach(b=> b.addEventListener("click", ()=>{
  const v = b.dataset.px === "auto" ? "auto" : +b.dataset.px;
  SettingsStore.set("pixelRatio", v);
  if(viz3d && viz3d.setPixelRatio) viz3d.setPixelRatio(effectivePixelRatio());
  syncPixelRatioUI();   /* после применения: строка показывает новый размер кадра */
}));

document.getElementById("themeDarkBtn").addEventListener("click", ()=>{ SettingsStore.set("theme","dark"); applyTheme("dark"); });
document.getElementById("themeLightBtn").addEventListener("click", ()=>{ SettingsStore.set("theme","light"); applyTheme("light"); });

/* режим для слабовидящих */
function applyA11y(on){
  if(on) document.documentElement.setAttribute("data-a11y", "1");
  else document.documentElement.removeAttribute("data-a11y");
}
/* ПОЧЕМУ У ПЕРЕКЛЮЧАТЕЛЕЙ НАСТРОЕК СТОИТ ПРОВЕРКА window._sessionApplying (правка фазы 24).
   Восстановление автосохранённого сеанса рассылает по всем полям с id события input и change
   (applySessionFields в autosave.js) — иначе не перерисовались бы графики и схема. Но флажки
   ЭТОГО раздела попадают в тот же снимок сеанса (collectSession берёт все input[id]), и на каждом
   запуске программы их обработчики срабатывали как от руки пользователя. Отсюда скриншот Данила
   с четырьмя уведомлениями сразу: «Версия для слабовидящих выключена», «Облегчённый режим 3D
   выключен», «Автосохранение включено» и настоящее «Восстановлен автосохранённый сеанс».
   Убыток был не только косметический: обработчики perfMode и сглаживания вызывают reinit3D(),
   то есть сцена на старте пересобиралась ЛИШНИЕ два раза, а perfAuto заново опрашивал
   производительность устройства.
   Настройки при этом не теряются: источник истины для них — SettingsStore, применённый до первого
   кадра (theme-boot.js) и разложенный по флажкам syncSettingsUI(). Значения в снимке сеанса —
   лишь копия, поэтому пропустить обработчик при восстановлении и правильно, и безопасно. */
document.getElementById("a11yToggle").addEventListener("change", e=>{
  if(window._sessionApplying) return;
  const on = e.target.checked;
  SettingsStore.set("a11y", on);
  applyA11y(on);
  showToast(on ? "Версия для слабовидящих включена" : "Версия для слабовидящих выключена");
});

document.getElementById("perfModeToggle").addEventListener("change", e=>{
  if(window._sessionApplying) return;             // восстановление сеанса, а не действие пользователя
  const on = e.target.checked;
  if(on) SettingsStore.setMany({perfMode:true, shadows:false, aa:false});
  else if(SettingsStore.get().perfAuto && detectWeakDevice().weak){
    // Ручной выбор полной детализации должен сохраниться после перезагрузки.
    SettingsStore.setMany({perfMode:false,perfAuto:false});
  }else SettingsStore.set("perfMode", false);
  syncSettingsUI();
  reinit3D();
  showToast(on ? "Облегчённый режим 3D включён" : "Облегчённый режим 3D выключен");
});
document.getElementById("perfAutoToggle").addEventListener("change", e=>{
  if(window._sessionApplying) return;             // то же: снимок сеанса не должен опрашивать устройство
  const on = e.target.checked;
  SettingsStore.set("perfAuto", on);
  if(on){
    const info = detectWeakDevice();
    if(info.weak){
      SettingsStore.setMany({perfMode:true, shadows:false, aa:false});
      syncSettingsUI();
      reinit3D();
    }
  }
});
document.getElementById("settingsShadowToggle").addEventListener("change", e=>{
  if(window._sessionApplying) return;
  const on = e.target.checked;
  SettingsStore.set("shadows", on);
  document.getElementById("vis_shadows").checked = on;
  if(viz3d && viz3d.setShadowsEnabled) viz3d.setShadowsEnabled(on);
});
document.getElementById("settingsAAToggle").addEventListener("change", e=>{
  if(window._sessionApplying) return;             // иначе reinit3D() на каждом восстановлении сеанса
  SettingsStore.set("aa", e.target.checked);
  reinit3D();
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/settings.js");
