document.getElementById("resetSettingsBtn").addEventListener("click", ()=>{
  SettingsStore.reset();
  /* 1.43: сброс возвращает и автоопределение (perfAuto по умолчанию включён) — на слабом устройстве сразу облегчённый режим,
     как при запуске программы; раньше сцена до перезагрузки страницы пересоздавалась с тенями и сглаживанием (найдено испытанием интерфейса) */
  if(SettingsStore.get().perfAuto && detectWeakDevice().weak) SettingsStore.setMany({perfMode:true, shadows:false, aa:false});
  syncSettingsUI();
  reinit3D();
  showToast("Настройки сброшены к значениям по умолчанию");
});

(function initSettingsOnLoad(){
  const info = detectWeakDevice();
  const s = SettingsStore.get();
  if(s.perfAuto && info.weak && !s.perfMode){
    SettingsStore.setMany({perfMode:true, shadows:false, aa:false});
  }
  syncSettingsUI();
  const badge = document.getElementById("deviceStatusBadge");
  if(badge){
    badge.textContent = info.weak ? "рекомендуется облегчённый режим" :
      info.cores===null && info.mem===null ? "недостаточно данных" : "стандартная детализация";
    badge.classList.toggle("idle", !info.weak);
  }
})();

/* ======================================================================
   ПЕРВИЧНАЯ СБОРКА ИНТЕРФЕЙСА
   ----------------------------------------------------------------------
   Четыре шага, и раньше они стояли в одном обработчике подряд. Это значит, что
   отказ первого отменял три следующих: не построился список систем — и сайдбар
   пуст, подсказка вакуума пуста, графики пусты, а в консоли одна строка. Теперь
   каждый шаг в своём try/catch: сломанный шаг сообщает о себе и НЕ уносит с собой
   остальные, а приложение доезжает до рабочего состояния настолько, насколько
   может.
   Запуск по событию load, но со страховкой по таймеру. load ждёт ВСЕ ресурсы
   страницы, включая внешние библиотеки: при недоступной сети тег из подстраховки
   может висеть до таймаута, и приложение оставалось бы ненаполненным всё это
   время. Поэтому первым же сработавшим триггером (load или 1,5 с после разбора
   документа) выполняется boot(), а флаг booted не даёт выполнить его дважды.
   ====================================================================== */
(function bootApp(){
  let booted = false;
  const steps = [
    ["список систем", ()=> populateReactionSelect()],
    ["сайдбар первой системы", ()=> withoutAutosave(()=>buildSidebarForSystem(Object.keys(REACTION_DB)[0]))],
    ["подсказка вакуума", ()=> updateVacuumHint()],
    ["первый расчёт", ()=> run()]
  ];
  function boot(){
    if(booted) return;
    booted = true;
    const failed = [];
    steps.forEach(([name, fn])=>{
      try{ fn(); }
      catch(err){
        failed.push(name);
        console.error("Запуск приложения — шаг «" + name + "» не выполнен:", err);
      }
    });
    if(failed.length && typeof window.showToast === "function"){
      showToast("Приложение запущено не полностью. Не выполнено: " + failed.join(", "), "error");
    }
  }
  window.addEventListener("load", boot);
  if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", ()=> setTimeout(boot, 1500), { once: true });
  } else {
    setTimeout(boot, 1500);
  }
})();

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/boot/startup.js");
