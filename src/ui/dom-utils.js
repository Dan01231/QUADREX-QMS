/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ======================================================================
   УТИЛИТЫ И UI-КОМПОНЕНТЫ
   ====================================================================== */
/* ---- УВЕДОМЛЕНИЯ (тосты) ----
   Устройство плашки: <div.toast.тип> = знак типа (.toast-ico) + текст (.toast-msg) +
   счётчик повторов (.toast-count, скрыт до второго повтора) + крестик (.toast-x).
   Ширина у всех одна и задана контейнером (.toast-container в styles.css) — плашка её не
   выбирает, поэтому стопка стоит ровной колонкой, а не лесенкой по длине текста.

   Три правила стопки, все три — из разбора скриншота Данила (фаза 24):
     1) ПОВТОР НЕ ПЛОДИТ ПЛАШКИ. Предупреждения физики приходят на каждом пересчёте: пока
        ползунок давления стоит внизу, «Плохой вакуум…» летит на каждое движение мыши. Одинаковый
        текст теперь надбавляет число в .toast-count и продлевает жизнь первой плашки.
        Сравнение идёт по УЖЕ ПЕРЕВЕДЁННОЙ строке: обёртка i18n подменяет аргумент до вызова
        (см. init() в i18n.js), значит в обоих языках сравниваются равноправные надписи.
     2) БОЛЬШЕ TOAST_MAX НЕ НАКАПЛИВАЕТСЯ. Стопка висит над схемой и 3D-полотном; четыре плашки
        закрывали пол-экрана. Самые старые уходят досрочно, освобождая место новым.
     3) ЗАКРЫТЬ МОЖНО СРАЗУ. Длинное сообщение о режиме ионопровода занимает три строки, и ждать
        4 с, чтобы увидеть схему под ним, незачем.

   Текст ставится через textContent, а не innerHTML (как было раньше). Причина не только в
   безопасности: в сообщения подставляются ИМЕНА, которые печатает пользователь в конструкторе
   реакций и имена импортируемых файлов, — угловая скобка или амперсанд в них ломали разметку
   плашки. Ни один вызов showToast разметку не передаёт, так что терять нечего. */
const TOAST_LIFE = 4000;   // мс на экране до автоскрытия
const TOAST_FADE = 300;    // мс на плавное исчезновение; ровно столько же в transition у .toast
const TOAST_MAX  = 3;      // сколько плашек держим одновременно
const TOAST_SIGN = { success: "✓", error: "!", info: "i" };

function toastHide(el){
  if(el._gone) return;          // крестик после сработавшего таймера (и наоборот) — молча
  el._gone = true;
  clearTimeout(el._timer);
  el.classList.remove("show");
  setTimeout(()=> el.remove(), TOAST_FADE);
}
/* Живые плашки: те, что ещё не начали исчезать. Уходящая 300 мс остаётся в DOM, и без этого
   фильтра она считалась бы за место в стопке и участвовала в поиске повторов. */
function toastLive(container){
  return Array.prototype.filter.call(container.children, el => !el._gone);
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if(!container) return;
  const text = String(message);

  const twin = toastLive(container).find(el => el._text === text);
  if(twin){
    twin._count++;
    const c = twin.querySelector('.toast-count');
    if(c){ c.textContent = "×" + twin._count; c.hidden = false; }
    clearTimeout(twin._timer);
    twin._timer = setTimeout(()=> toastHide(twin), TOAST_LIFE);
    return;
  }

  /* Освобождаем место: при TOAST_MAX = 3 и трёх живых плашках уходит одна, самая старая. */
  const live = toastLive(container);
  for(let i = 0; i <= live.length - TOAST_MAX; i++) toastHide(live[i]);

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast._text = text;
  toast._count = 1;

  const ico = document.createElement('span');
  ico.className = 'toast-ico';
  ico.setAttribute('aria-hidden', 'true');
  ico.textContent = TOAST_SIGN[type] || TOAST_SIGN.info;

  const msg = document.createElement('span');
  msg.className = 'toast-msg';
  msg.textContent = text;

  const cnt = document.createElement('span');
  cnt.className = 'toast-count';
  cnt.hidden = true;

  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'toast-x';
  x.setAttribute('aria-label', 'Закрыть уведомление');
  x.textContent = '×';
  x.addEventListener('click', ()=> toastHide(toast));

  toast.appendChild(ico);
  toast.appendChild(msg);
  toast.appendChild(cnt);
  toast.appendChild(x);
  container.appendChild(toast);

  /* Класс show вешается следующим кадром, иначе браузер не увидит смены состояния и покажет
     плашку рывком, без выезда справа. */
  setTimeout(()=> toast.classList.add('show'), 10);
  toast._timer = setTimeout(()=> toastHide(toast), TOAST_LIFE);
}

/* ======================================================================
   ДИАЛОГ ПОДТВЕРЖДЕНИЯ (замена браузерного confirm)

   Зачем свой: нативное окно рисует движок браузера — оно приклеено к верхнему краю окна
   (в Chrome висит под адресной строкой), не подчиняется теме оформления, не переводится
   словарями i18n и на телефоне выглядит системным предупреждением. Разметка своего окна —
   #confirmOverlay в index.html, оформление — .confirm-* в styles.css.

   Контракт: askConfirm(opts, onYes[, onNo])
     opts.title      — заголовок; переводится точным ключом словаря;
     opts.text       — предмет действия (имя системы, файла). Печатается через textContent:
                       экранирование не нужно, и переводить его не надо;
     opts.note       — пояснение мелким кеглем; переводится точным ключом;
     opts.okText     — подпись кнопки подтверждения (по умолчанию «Подтвердить»);
     opts.cancelText — подпись кнопки отказа (по умолчанию «Отмена»);
     opts.danger     — необратимое действие: красная кнопка и красный знак.

   Почему обратный вызов, а не Promise: браузерный confirm() возвращал результат СРАЗУ, и
   вызывающий код был написан как «спросили — сразу удалили». Обратный вызов переносит этот
   же блок целиком, не превращая обработчик события в асинхронный (в проекте нет ни одного
   async-обработчика, и добавлять первый ради одного диалога незачем).

   Enter НЕ перехватывается намеренно. Фокус ставится на кнопку, и Enter активирует именно
   её силами браузера; глобальный обработчик «Enter = да» дал бы двойное срабатывание
   (нативный клик по кнопке в фокусе плюс наш обработчик), а у необратимого действия это
   худший из возможных дефектов. По той же причине фокус по умолчанию — на кнопке отказа:
   случайный Enter отменяет, а не удаляет.
   ====================================================================== */
let confirmDone = null;      // продолжение открытого диалога; null — диалог закрыт
let confirmPrevFocus = null; // узел, которому вернуть фокус после закрытия

function confirmKeydown(e){
  if(!confirmDone) return;
  if(e.key === "Escape"){ e.preventDefault(); confirmFinish(false); return; }
  if(e.key !== "Tab") return;
  /* Ловушка фокуса. Окно модальное, а под ним лежит вся страница с сотней полей: без
     ловушки Tab уводит фокус за диалог, и дальше пользователь жмёт Enter уже неизвестно
     на чём. Кнопок в диалоге ровно две, поэтому ловушка — это переход по кругу. */
  const box = document.querySelector("#confirmOverlay .modal-box");
  if(!box) return;
  const items = Array.prototype.filter.call(box.querySelectorAll("button"), b => !b.disabled);
  if(items.length === 0) return;
  const first = items[0], last = items[items.length - 1];
  const inside = box.contains(document.activeElement);
  if(e.shiftKey ? (!inside || document.activeElement === first)
                : (!inside || document.activeElement === last)){
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}

function confirmFinish(yes){
  const done = confirmDone;
  const back = confirmPrevFocus;
  /* Состояние гасится ДО вызова продолжения: иначе повторное Esc или клик по фону (события
     успевают прийти, пока продолжение перерисовывает список) вызвали бы его второй раз. */
  confirmDone = null;
  confirmPrevFocus = null;
  document.removeEventListener("keydown", confirmKeydown, true);
  const ov = document.getElementById("confirmOverlay");
  if(ov) ov.classList.remove("open");
  if(done) done(yes);
  /* Фокус возвращаем ПОСЛЕ действия и только если узел ещё в документе: кнопка «удалить»,
     открывшая диалог, исчезает вместе с перерисовкой списка систем (renderSavedSystemsList),
     и focus() по оторванному узлу просто ничего не делает — а вот при отказе кнопка на месте
     и обязана получить фокус назад. */
  if(back && back.isConnected && typeof back.focus === "function") back.focus();
}

function askConfirm(opts, onYes, onNo){
  const o = opts || {};
  const ov = document.getElementById("confirmOverlay");
  const finish = yes => { if(yes){ if(onYes) onYes(); } else if(onNo) onNo(); };
  if(!ov){
    /* Страховка для сборки без разметки диалога (например, ещё не пересобранный dist):
       действие не должно молча пропасть, поэтому спрашиваем браузерным окном. */
    const lines = [o.title, o.text, o.note].filter(Boolean).join("\n\n");
    finish(window.confirm(lines));
    return;
  }
  if(confirmDone) confirmFinish(false); // второй диалог поверх первого не открываем

  const danger = !!o.danger;
  document.getElementById("confirmTitle").textContent = o.title || "Подтвердите действие";
  document.getElementById("confirmSubject").textContent = o.text || "";
  document.getElementById("confirmNote").textContent = o.note || "";
  document.getElementById("confirmIcon").classList.toggle("danger", danger);
  const cancelBtn = document.getElementById("confirmCancelBtn");
  const okBtn = document.getElementById("confirmOkBtn");
  cancelBtn.textContent = o.cancelText || "Отмена";
  okBtn.textContent = o.okText || "Подтвердить";
  okBtn.classList.toggle("danger", danger);

  confirmDone = finish;
  confirmPrevFocus = document.activeElement;
  ov.classList.add("open");
  document.addEventListener("keydown", confirmKeydown, true);
  cancelBtn.focus();
}

/* Обработчики навешиваются один раз на сам диалог, а не при каждом открытии: иначе на
   кнопках копились бы подписки и одно нажатие вызывало бы продолжение N раз.
   Клик по фону = отказ, но только по САМОМУ фону: e.target === overlay отсекает клики
   внутри окна, которые всплывают до него. */
document.addEventListener("DOMContentLoaded", () => {
  const ov = document.getElementById("confirmOverlay");
  if(!ov) return;
  ov.addEventListener("click", e => { if(e.target === ov) confirmFinish(false); });
  document.getElementById("confirmCancelBtn").addEventListener("click", () => confirmFinish(false));
  document.getElementById("confirmOkBtn").addEventListener("click", () => confirmFinish(true));
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/dom-utils.js");
