/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ======================================================================
   ПЕРЕКЛЮЧАТЕЛЬ ВКЛАДОК ВЕРХНЕГО УРОВНЯ
   ----------------------------------------------------------------------
   Почему это отдельный файл и почему он подключается ПЕРВЫМ.
   Раньше эти строки были последним оператором src/ui/reaction-builder.js.
   В классическом скрипте верхнеуровневая ошибка обрывает файл целиком, а не
   одну строку: не нашёлся id кнопки конструктора — и до регистрации вкладок
   исполнение уже не доходит. То же делает совпадение имени const с другим
   файлом: в модульной версии файлы разделены, а в собранном dist все двадцать
   склеены в ОДИН скрипт, где второе объявление того же имени — SyntaxError,
   гасящий сразу всё. Симптом обманчивый: страница нарисована, ползунки
   двигаются, графики на месте, а вкладки не отзываются — и причину начинаешь
   искать в разметке вкладок, которая ни при чём.
   Поэтому у этого файла нет ни одной зависимости: ни $ из flow-diagram.js,
   ни showToast, ни базы реакций — только DOM. Он не может упасть из-за чужой
   правки, и навигация остаётся живой, даже если сломан любой другой модуль.
   ====================================================================== */
(function bindTabs(){
  const buttons = Array.prototype.slice.call(document.querySelectorAll(".tab-btn"));

  /* Побочные действия переключения. Каждая ссылка проверяется как window.X, а НЕ как X:
     typeof по необъявленному имени безопасно возвращает "undefined", но по имени,
     объявленному через const/let и не дошедшему до инициализации (файл оборвался выше),
     typeof БРОСАЕТ ReferenceError. Функции-объявления классических скриптов попадают в
     window, поэтому проверка через window корректна и не может выстрелить сама. */
  function afterSwitch(pageId){
    if(pageId === "page-settings" && window.QXInletSession) window.QXInletSession.render();
    if(pageId === "page-3d" && typeof window.init3DIfNeeded === "function"){
      if(typeof window.prepare3DScene==="function")window.prepare3DScene();
      else window.init3DIfNeeded();
    }
    if(pageId === "page-sim"){
      /* Если тема менялась, пока вкладка с графиками была скрыта, холсты помечены
         _needsRedraw — восстанавливаем их по сохранённым аргументам. */
      [document.getElementById("kineticsChart"), document.getElementById("spectrumChart")].forEach(cv=>{
        if(cv && cv._lastArgs && cv._needsRedraw && typeof window.drawLineChart === "function"){
          const a = cv._lastArgs;
          window.drawLineChart(cv, a.series, a.xLabel, a.yLabel, a.vLine, a.fillArea, a.markers);
        }
      });
      if(typeof window.drawStabilityDiagram === "function") window.drawStabilityDiagram();
    }
  }

  function activate(btn){
    const pageId = btn && btn.dataset ? btn.dataset.page : null;
    const target = pageId ? document.getElementById(pageId) : null;
    /* Нет целевой страницы — НИЧЕГО не трогаем. Прежний код сначала снимал .active со всех
       страниц и только потом обращался к document.getElementById(...).classList: при опечатке
       в data-page обращение к null бросало исключение уже ПОСЛЕ того, как все страницы
       погасли, и приложение показывало пустое место на любой следующий щелчок. */
    if(!target){
      console.error("Вкладки: не найдена страница", pageId);
      if(typeof window.showToast === "function") showToast("Не найдена страница вкладки: " + pageId, "error");
      return;
    }
    document.querySelectorAll(".tab-btn").forEach(b=> b.classList.remove("active"));
    document.querySelectorAll(".page").forEach(p=> p.classList.remove("active"));
    btn.classList.add("active");
    target.classList.add("active");
    for(const b of buttons){
      b.setAttribute("aria-selected",String(b===btn));
      b.tabIndex=b===btn?0:-1;
    }
    btn.scrollIntoView?.({block:"nearest",inline:"nearest"});
    /* Побочные действия — в try/catch: сломанный модуль графиков или 3D не должен запирать
       пользователя на текущей вкладке. Страница уже переключена, ошибка только сообщается. */
    try{ afterSwitch(pageId); }
    catch(err){ console.error("Вкладки: ошибка после переключения на " + pageId, err); }
  }

  buttons.forEach((btn,i)=>{
    btn.id=btn.id || "tab-"+btn.dataset.page;
    btn.setAttribute("role","tab");
    btn.setAttribute("aria-controls",btn.dataset.page);
    btn.setAttribute("aria-selected",String(btn.classList.contains("active")));
    btn.tabIndex=btn.classList.contains("active")?0:-1;
    const panel=document.getElementById(btn.dataset.page);
    panel?.setAttribute("role","tabpanel");
    panel?.setAttribute("aria-labelledby",btn.id);
    btn.addEventListener("click",()=>activate(btn));
    btn.addEventListener("keydown",ev=>{
      const k=ev.key,n=buttons.length;
      const j={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[k];
      if(j===undefined)return;
      ev.stopPropagation();ev.preventDefault();
      buttons[j].focus();activate(buttons[j]);
    });
  });

  /* Переключение из кода (восстановление сеанса, переход из сообщения об ошибке). */
  window.switchTab = function(pageId){
    const btn = buttons.filter(b=> b.dataset && b.dataset.page === pageId)[0];
    if(btn) activate(btn);
    return !!btn;
  };
})();

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/tabs.js");
