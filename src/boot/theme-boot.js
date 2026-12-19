/* Применяет сохранённую тему и режим для слабовидящих до первой отрисовки (подключается в <head>). */
  window.QX_VERSION = document.querySelector('meta[name="application-version"]').content;
  (function(){
    try{
      var raw = localStorage.getItem("quadrex.settings.v1");
      var s = raw ? JSON.parse(raw) : {};
      document.documentElement.setAttribute("data-theme", s.theme || "dark");
      if(s.a11y) document.documentElement.setAttribute("data-a11y", "1");
    }catch(e){}
  })();

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/boot/theme-boot.js");
