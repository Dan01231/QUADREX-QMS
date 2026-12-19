/* Модуль проекта QUADREX-QMS. Классический скрипт: подключается в head, до всего остального. */
/* ======================================================================
   ВИДИМЫЙ ПЕРЕХВАТ ОШИБОК
   ----------------------------------------------------------------------
   Зачем. Страница собрана из десятков классических скриптов (1.40: 73). Ошибка на
   верхнем уровне любого из них обрывает ТОЛЬКО свой файл и не печатает ничего,
   кроме строки в консоли, которую никто не открывает: приложение выглядит
   нарисованным, но часть обработчиков не зарегистрирована. Так уже было —
   «после правок все вкладки не работают» при формально целой разметке. Полоса
   сверху превращает такую тихую смерть в одну строку с именем файла и номером
   строки.
   Полоса собирается ТОЛЬКО средствами DOM (createElement + textContent + style):
   никакого innerHTML — текст ошибки приходит извне и не должен становиться
   разметкой, а inline-стили нужны потому, что styles.css к моменту сбоя может
   быть не загружен вовсе.
   Слушатель ставится в режиме ПЕРЕХВАТА (capture): ошибки загрузки файлов
   (script, link, img) не всплывают, и без capture о 404 никто бы не узнал.

   ПОЧЕМУ ОДНОЙ ПОЛОСЫ МАЛО. Когда страницу открывают файлом (ЗАПУСК.bat →
   index.html, схема file://), браузер считает источник каждого скрипта чужим и
   заменяет сообщение на «Script error.» без файла, строки и столбца: шесть
   мёртвых файлов выглядят как одна строка «Script error. (×6)», и найти по ней
   виновника нельзя. Поэтому каждый файл src заканчивается маркером
   window.__QX_DONE.concat("свой путь"), а этот модуль после загрузки страницы
   сверяет список маркеров со списком подключённых тегов и печатает «не доехал до
   конца: <файл>». Маркер не выполнится ни при ошибке разбора файла (SyntaxError —
   например второй const с тем же именем в одной функции — убивает файл целиком),
   ни при обрыве на верхнем уровне. Точные же файл и строка появляются, если
   открыть страницу по http (ЗАПУСК-СЕРВЕР.bat или npm start).
   ====================================================================== */
(function errorGuard(){
  var errors = [];    // сбои исполнения — красная полоса
  var warnings = [];  // не загрузившиеся файлы — янтарная
  var host = null, list = null, title = null, note = null, closed = false;
  var noteText = "";  // подсказка под списком: как получить файл и строку
  var mutedSeen = false, missingSeen = false;
  var HINT_HTTP = "Файл и строку браузер скрыл: страница открыта из файла. " +
    "Запустите ЗАПУСК-СЕРВЕР.bat (или npm start) и повторите — по http сообщения приходят целиком.";
  var HINT_DONE = "Перечисленные файлы не доехали до последней строки: в них ошибка разбора " +
    "(частый случай — второй const с тем же именем в одной функции) или сбой на верхнем уровне.";

  function refreshNote(){
    noteText = (missingSeen ? HINT_DONE : "") +
      (missingSeen && mutedSeen ? " " : "") +
      (mutedSeen ? HINT_HTTP : "");
  }

  function push(arr, text){
    for(var i = 0; i < arr.length; i++){
      if(arr[i].text === text){ arr[i].count += 1; return; }
    }
    if(arr.length < 8) arr.push({ text: text, count: 1 });
  }

  function build(){
    if(host || closed) return host;
    if(!document.body) return null;
    host = document.createElement("div");
    host.setAttribute("role", "alert");
    host.style.cssText = "position:fixed; left:0; right:0; top:0; z-index:2147483647;" +
      "max-height:42vh; overflow:auto; padding:9px 12px; color:#fff;" +
      "font:12px/1.45 'JetBrains Mono', ui-monospace, Consolas, monospace;" +
      "box-shadow:0 6px 18px rgba(0,0,0,.45); box-sizing:border-box;";
    var head = document.createElement("div");
    head.style.cssText = "display:flex; align-items:flex-start; gap:10px; margin-bottom:5px;";
    title = document.createElement("b");
    title.style.cssText = "flex:1; font-weight:700; letter-spacing:.02em;";
    var copy = document.createElement("button");
    copy.type = "button";
    copy.textContent = "скопировать";
    var btnCss = "flex:0 0 auto; background:rgba(255,255,255,.16); color:#fff; border:0;" +
      "border-radius:5px; padding:3px 8px; font:inherit; cursor:pointer;";
    copy.style.cssText = btnCss;
    copy.addEventListener("click", function(){ copyAll(copy); });
    var hide = document.createElement("button");
    hide.type = "button";
    hide.textContent = "×";
    hide.title = "Скрыть до перезагрузки страницы";
    hide.style.cssText = btnCss + "font-weight:700; line-height:1;";
    hide.addEventListener("click", function(){
      closed = true;
      if(host && host.parentNode) host.parentNode.removeChild(host);
      host = null;
    });
    head.appendChild(title); head.appendChild(copy); head.appendChild(hide);
    list = document.createElement("div");
    note = document.createElement("div");
    note.style.cssText = "margin-top:6px; padding-top:5px; border-top:1px solid rgba(255,255,255,.25);" +
      "opacity:.9; display:none;";
    host.appendChild(head); host.appendChild(list); host.appendChild(note);
    document.body.appendChild(host);
    return host;
  }

  function plainText(){
    return errors.concat(warnings).map(function(e){
      return e.text + (e.count > 1 ? "  (×" + e.count + ")" : "");
    }).join("\n") + (noteText ? "\n" + noteText : "");
  }

  function copyAll(btn){
    var txt = plainText();
    function done(){ btn.textContent = "скопировано"; setTimeout(function(){ btn.textContent = "скопировать"; }, 1400); }
    try{
      if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(txt).then(done, function(){ legacy(); });
        return;
      }
    }catch(e){ /* file:// без разрешения на буфер обмена */ }
    legacy();
    function legacy(){
      var ta = document.createElement("textarea");
      ta.value = txt;
      ta.style.cssText = "position:fixed; top:-1000px; left:0; opacity:0;";
      document.body.appendChild(ta); ta.select();
      try{ document.execCommand("copy"); done(); }catch(e){ /* остаётся выделение */ }
      ta.remove();
    }
  }

  function render(){
    if(closed) return;
    if(errors.length === 0 && warnings.length === 0){
      if(host && host.parentNode){ host.parentNode.removeChild(host); host = null; }
      return;
    }
    if(!build()){
      document.addEventListener("DOMContentLoaded", render, { once: true });
      return;
    }
    var bad = errors.length > 0;
    host.style.background = bad ? "#7c1d1d" : "#7a4c10";
    title.textContent = bad
      ? "Сбой при загрузке скриптов: часть приложения не собралась. Пришлите эти строки."
      : "Не загрузились файлы (приложение работает не полностью).";
    while(list.firstChild) list.removeChild(list.firstChild);
    errors.concat(warnings).forEach(function(e){
      var row = document.createElement("div");
      row.style.cssText = "padding:2px 0; overflow-wrap:anywhere;";
      row.textContent = "• " + e.text + (e.count > 1 ? "  (×" + e.count + ")" : "");
      list.appendChild(row);
    });
    note.textContent = noteText;
    note.style.display = noteText ? "block" : "none";
  }

  window.addEventListener("error", function(ev){
    var el = ev && ev.target;
    if(el && el !== window && el.tagName){
      /* Сбой загрузки файла: у такого события нет ни message, ни lineno — только элемент. */
      var src = el.src || el.href || "";
      push(warnings, "не загрузился " + el.tagName.toLowerCase() + ": " + src);
    } else {
      var where = ev.filename ? " — " + String(ev.filename).split("/").pop() + ":" + ev.lineno + ":" + ev.colno : "";
      if(!where){ mutedSeen = true; refreshNote(); }
      push(errors, (ev.message || "неизвестная ошибка") + where);
    }
    render();
  }, true);

  /* Список файлов, которые ОБЯЗАНЫ доехать до конца. В модульной версии он берётся из самой
     разметки (теги script с относительным src), в собранном dist — из window.__QX_EXPECTED,
     который туда кладёт tools/build.mjs: после инлайна тегов с src в документе не остаётся.
     Сам error-guard.js маркера не имеет: он и есть тот, кто докладывает. */
  function expectedFiles(){
    if(window.__QX_EXPECTED && window.__QX_EXPECTED.length) return [].slice.call(window.__QX_EXPECTED);
    var out = [], tags = document.querySelectorAll("script[src]");
    for(var i = 0; i < tags.length; i++){
      var src = tags[i].getAttribute("src") || "";
      if(src.indexOf("src/") === 0 && src.indexOf("error-guard") < 0) out.push(src);
    }
    return out;
  }

  var doneChecked = false;
  function checkDone(){
    if(doneChecked || closed) return;
    doneChecked = true;
    var done = window.__QX_DONE || [];
    var missing = expectedFiles().filter(function(p){ return done.indexOf(p) < 0; });
    if(missing.length === 0) return;
    missing.forEach(function(p){ push(errors, "не доехал до конца: " + p); });
    missingSeen = true;
    refreshNote();
    render();
  }

  window.addEventListener("unhandledrejection", function(ev){
    var r = ev && ev.reason;
    push(errors, "необработанный отказ промиса: " + ((r && (r.message || r)) || "без причины"));
    render();
  });

  /* Вендорные библиотеки объявлены дважды: локальная копия в assets/vendor и подстраховка из
     сети. Если локальной копии нет (её кладёт npm run vendor), 404 закономерен и сообщать о нём
     не нужно — при условии, что библиотека всё-таки появилась. Поэтому после полной загрузки
     страницы такие предупреждения снимаются по факту наличия объекта. */
  window.addEventListener("load", function(){
    var ok = { "three": !!window.THREE, "xlsx": !!window.XLSX };
    warnings = warnings.filter(function(w){
      if(w.text.indexOf("assets/vendor/three") >= 0) return !ok.three;
      if(w.text.indexOf("assets/vendor/xlsx") >= 0) return !ok.xlsx;
      return true;
    });
    checkDone();
    render();
  });

  /* Подстраховка: событие load не наступит, пока висит хотя бы один запрос (например тег
     подстраховки стучится в сеть, а сети нет). Сверку маркеров это задержало бы на минуты,
     поэтому она же запускается по таймеру. Шесть секунд — заведомо больше, чем нужно
     двум десяткам локальных файлов, и заведомо меньше сетевого таймаута. */
  setTimeout(checkDone, 6000);
})();
