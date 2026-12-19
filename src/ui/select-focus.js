/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ======================================================================
   ИСПРАВЛЕНИЕ UI: УПРАВЛЕНИЕ ФОКУСОМ И СТРЕЛКАМИ В SELECT
   ====================================================================== */
document.addEventListener('mousedown', (e) => {
  if (e.target.tagName === 'SELECT') {
    e.target.parentElement.classList.toggle('is-open');
  }
});
document.addEventListener('focusout', (e) => {
  if (e.target.tagName === 'SELECT') {
    e.target.parentElement.classList.remove('is-open');
  }
});
document.addEventListener('change', (e) => {
  if (e.target.tagName === 'SELECT') {
    e.target.parentElement.classList.remove('is-open');
    e.target.blur(); // Сбрасываем системный фокус
  }
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/select-focus.js");
