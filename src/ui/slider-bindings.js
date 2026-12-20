/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ======================================================================
   ЧИСЛОВЫЕ ПОЛЯ РЯДОМ С ПОЛЗУНКАМИ: ЧТО ВВЕДЕНО — ТО И СЧИТАЕТСЯ
   ======================================================================
   Ползунок здесь не оформление, а единственный источник значения: числовое поле пишет в
   него, а расчёт читает +$("id").value. Поэтому любое расхождение между атрибутами ползунка
   и введённым числом молча меняет ЗАДАННЫЙ пользователем режим, причём двумя способами:
     • значение вне min…max обрезается до границы;
     • значение не на сетке min + n·step притягивается к ближайшему шагу.
   Именно отсюда «время прохождения не выставляется»: до фазы 27 у #tmax стояли max="0.3" и
   step="0.005", так что 1 с превращалась в 0,3 с, а 0,053 с — в 0,055 с, и никто об этом не
   сообщал. Ниже помощники, закрывающие оба способа: предел поднимается под значение (там,
   где физического потолка нет), сетка задаётся мелкой, а всякая вынужденная правка числа
   становится видимой — полем и плашкой. */

/* Опрятный потолок не ниже v: 1 / 1,5 / 2 / 3 / 5 / 7,5 в текущем десятичном порядке.
   Нужен, чтобы расширение предела не давало шкалу вида «до 1,37» с бессмысленными делениями. */
function niceCeil(v){
  const x = Math.abs(+v);
  if(!(x > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(x)));
  const ladder = [1, 1.5, 2, 3, 5, 7.5, 10];
  for(let i=0;i<ladder.length;i++){ if(x <= ladder[i]*p*(1+1e-12)) return +(ladder[i]*p).toPrecision(4); }
  return 10*p;
}

/* Короткая запись числа для поля: без хвоста «1.00» и без потери мелких констант скорости
   (0,001 не должно превращаться в 0,00 — так делал прежний toFixed(2)). */
function trimNum(v){
  const x = +v;
  if(!Number.isFinite(x)) return "0";
  if(x !== 0 && Math.abs(x) < 1e-3) return String(+x.toPrecision(4));
  return String(+x.toFixed(4));
}

/* Поднять верхний предел под значение — ТОЛЬКО у величин без физического потолка; они
   помечены в разметке атрибутом data-expand (время реакции, концентрации, константы
   скорости). Приборные величины (температура, вакуум, шумы, шкала сканирования, ступень
   энергии ионов) рамок не теряют: там предел — это свойство установки, а не помеха.
   Нижний предел не опускаем никогда: сетка шага отсчитывается от min, и её сдвиг сбил бы
   уже выставленные значения. */
function fitRangeTo(slider, v){
  if(!slider || slider.dataset.expand === undefined) return false;
  const x = +v;
  if(!Number.isFinite(x) || slider.max === "" || x <= +slider.max) return false;
  slider.max = String(niceCeil(x));
  mirrorLimits(slider);
  return true;
}

/* Границы и шаг ползунка — в парное поле v_*, чтобы браузер подсказывал тот же диапазон. */
function mirrorLimits(slider){
  if(!slider) return;
  const field = document.getElementById("v_" + slider.id);
  if(!field || field.tagName !== "INPUT") return;
  field.step = slider.step || "any";
  if(slider.min !== "") field.min = slider.min; else field.removeAttribute("min");
  if(slider.max !== "") field.max = slider.max; else field.removeAttribute("max");
}

/* Единственный правильный способ задать значение ползунка из кода: сперва расширить предел,
   потом записать, потом ПРОЧИТАТЬ обратно фактическое (браузер уже зажал и притянул к шагу) и
   показать его в поле. Возвращает применённое значение — вызывающий может сравнить с желаемым.
   notify === false подавляет событие input (нужно, когда значение правится внутри обработчика
   этого же события, иначе получится петля). */
function setSliderValue(slider, v, notify){
  if(typeof slider === "string") slider = document.getElementById(slider);
  if(!slider) return NaN;
  const x = +v;
  if(!Number.isFinite(x)) return +slider.value;
  fitRangeTo(slider, x);
  slider.value = x;
  const applied = +slider.value;
  const field = document.getElementById("v_" + slider.id);
  if(field && field.tagName === "INPUT" && document.activeElement !== field) field.value = trimNum(applied);
  if(notify !== false) slider.dispatchEvent(new Event("input", {bubbles:true}));
  return applied;
}

/* Окно отбора обязано лежать ВНУТРИ интервала расчёта: ядро (runReactorGeneric в
   src/core/engine.js) считает извлечение выполненным только при 0 < extractTime < tMax, иначе
   молча интегрирует без отбора. Поэтому пределы «момента» и «длительности» пересчитываются от
   времени реакции при каждом его изменении, а не задаются раз и навсегда в разметке.
   ИСПРАВЛЕНО: syncExtractWindow делает setSliderValue(..., false) — а у #text и #extractDuration
   есть парные числовые поля v_text / v_extractDuration. setSliderValue пишет в них .value,
   когда поле не в фокусе, но СА ВЫЗВАЕТ dispatchEvent("input") на ползунке (хоть и с false),
   а на нем висит... syncExtractWindow — получалась петля на каждом input во время тащения
   ползунка момента. Теперь вход защищён флагом _inSyncExtract: пока функция работает, её
   собственные побочные эффекты (зажатие длительности) не перезапускают её. */
let _inSyncExtract = false;
function syncExtractWindow(){
  if(_inSyncExtract) return;
  _inSyncExtract = true;
  try{
    const tm = +$("tmax").value;
    const mom = $("text"), dur = $("extractDuration");
    if(!Number.isFinite(tm) || !mom || !dur) return;
    const momStep = +mom.step || 0.001;
    const momMax = Math.max(+mom.min || momStep, +(tm - momStep).toFixed(6));
    mom.max = String(momMax);
    if(+mom.value > momMax) setSliderValue(mom, momMax, false);
    mirrorLimits(mom);
    const durStep = +dur.step || 0.001;
    const durMax = Math.max(durStep, +(tm - (+mom.value)).toFixed(6));
    dur.max = String(durMax);
    if(+dur.value > durMax) setSliderValue(dur, durMax, false);
    mirrorLimits(dur);
  } finally { _inSyncExtract = false; }
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll('span.val').forEach(span => {
    // Находим соответствующий ползунок (убираем префикс v_)
    const rangeId = span.id.replace('v_', '').replace('p_', 'p_');
    const range = document.getElementById(rangeId) || document.getElementById(span.id.replace('v_',''));
    if(!range) return;

    // Создаем инпут
    const input = document.createElement('input');
    input.type = 'number';
    input.className = 'val-input';
    input.id = span.id;
    input.step = range.step || 'any';
    if(range.min !== '') input.min = range.min;
    if(range.max !== '') input.max = range.max;
    input.value = range.value;
    input.dataset.slider = range.id;
    if(range.dataset.noSession)input.dataset.noSession=range.dataset.noSession;

    span.replaceWith(input);

    // Обновляем инпут при движении ползунка (если инпут сейчас не в фокусе)
    range.addEventListener('input', () => {
      if (document.activeElement !== input) {
        input.value = range.value;
      }
    });
  });
  /* Разметка задаёт окно отбора для t max = 0,05 с; настоящее время реакции приходит из
     системы, поэтому пределы согласуем сразу после появления полей. */
  syncExtractWindow();
  // Число в служебном диапазоне — индекс. Диктору нужен показанный физический параметр.
  for(const [id, output] of [["pressureExp","v_pressureDisplay"],["ionEnergy","v_ionEnergy"],["ion_energy","v_ion_energy"]]){
    const slider = $(id), display = $(output);
    if(!slider || !display) continue;
    const announce = () => slider.setAttribute("aria-valuetext", display.textContent.trim());
    new MutationObserver(announce).observe(display,{subtree:true, childList:true, characterData:true});
    announce();
  }
});

/* Ручной ввод: значение из поля переносим в ползунок через setSliderValue (он же расширит
   предел, если величина открыта сверху), а ЕСЛИ применить введённое всё-таки не удалось —
   говорим об этом прямо. Прежняя версия зажимала число молча, и настройка «не выставлялась». */
document.addEventListener('change', e => {
  if (!e.target.classList || !e.target.classList.contains('val-input')) return;
  const sliderId = e.target.dataset.slider;
  if (!sliderId) return;
  const slider = document.getElementById(sliderId);
  if (!slider) return;
  const typed = +e.target.value;
  if (Number.isNaN(typed)) { e.target.value = trimNum(+slider.value); return; }
  const applied = setSliderValue(slider, typed);
  e.target.value = trimNum(applied);
  if (Math.abs(applied - typed) > Math.max(1e-9, Math.abs(typed) * 1e-9)) {
    showToast(`Значение приведено к допустимому: ${trimNum(typed)} → ${trimNum(applied)}`, "info");
  }
});
$("tmax").addEventListener("input", syncExtractWindow);
$("text").addEventListener("input", syncExtractWindow);

let currentKey = null;
let colorOf = {};

function populateReactionSelect(){
  for(const select of [$("reactionSet"),$("sample3d")]){
    if(!select)continue;
    const previous=select.value;
    select.replaceChildren(...Object.entries(REACTION_DB).map(([key,def])=>{
      const option=document.createElement("option");
      option.value=key;option.textContent=def.name;
      return option;
    }));
    if(REACTION_DB[previous])select.value=previous;
  }
  renderSavedSystemsList();
}

function renderSavedSystemsList(){
  const keys = Object.keys(REACTION_DB).filter(k=>k.startsWith("custom_"));
  const container = $("savedSystemsList");
  if(keys.length===0){
    container.innerHTML = `<div class="group-desc">Пока нет сохранённых систем — соберите свою в конструкторе («✎ Своя реакция…») и нажмите «Сохранить».</div>`;
    return;
  }
  container.innerHTML = keys.map(k=>`
    <div class="saved-system-row" style="display:flex; align-items:center; gap:6px; padding:6px 0; border-bottom:1px solid var(--border);">
      <span style="flex:1; font-size:12.5px; ${k===currentKey?'color:var(--amber); font-weight:600;':'color:var(--text-primary);'} overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${flowEsc(REACTION_DB[k].name)}">${flowEsc(REACTION_DB[k].name)}</span>
      <button class="mini-btn icon-only" data-action="select-system" data-key="${flowEsc(k)}" title="Открыть эту систему" style="padding:4px 8px;"><svg class="btn-ico" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7.8 5.4v13.2a.7.7 0 0 0 1.07.6l10.6-6.6a.7.7 0 0 0 0-1.2L8.87 4.8a.7.7 0 0 0-1.07.6Z" fill="currentColor"/></svg></button>
      <button class="mini-btn danger icon-only" data-action="delete-system" data-key="${flowEsc(k)}" title="Удалить систему" style="padding:4px 8px;"><svg class="btn-ico" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
    </div>`).join("");
}

$("savedSystemsList").addEventListener("click", e=>{
  const btn = e.target.closest("button[data-action]");
  if(!btn) return;
  const action = btn.dataset.action, key = btn.dataset.key;
  if(!REACTION_DB[key]) return;

  if(action==="select-system"){
    $("reactionSet").value = key;
    buildSidebarForSystem(key);
    run();
  } else if(action==="delete-system"){
    const name = REACTION_DB[key].name;
    /* Своё окно вместо confirm(): нативное прижато к верхнему краю браузера и не знает ни темы
       оформления, ни языка интерфейса. askConfirm (src/ui/dom-utils.js) ответ не возвращает, а
       вызывает продолжение, поэтому прежний блок удаления переехал в обратный вызов ЦЕЛИКОМ и в
       том же порядке — «спросили → удалили» превратилось в «спросили → удалили потом».
       Имя системы идёт ОТДЕЛЬНЫМ полем text: оно печатается через textContent (кавычки и угловые
       скобки в имени безопасны), а заголовок и пояснение остаются точными ключами словаря — будь
       имя вклеено в фразу, ключа для неё не существовало бы ни при каком имени. */
    askConfirm({
      title: "Удалить систему?",
      text: `«${name}»`,
      note: "Это действие нельзя отменить — данные будут стёрты из локального хранилища браузера.",
      okText: "Удалить",
      danger: true
    }, () => {
      delete REACTION_DB[key];
      const customEntries = {};
      Object.keys(REACTION_DB).forEach(k => { if(k.startsWith("custom_")) customEntries[k] = REACTION_DB[k]; });
      try {
        localStorage.setItem("reactor_custom_db", JSON.stringify(customEntries));
      } catch(err) {
        console.error("Ошибка сохранения в localStorage", err);
      }
      showToast(`Система «${name}» удалена`, "error");
      populateReactionSelect();

      if(currentKey===key){
        const fallbackKey = Object.keys(REACTION_DB)[0];
        $("reactionSet").value = fallbackKey;
        buildSidebarForSystem(fallbackKey);
        run();
      }
    });
  }
});

/* Описание системы: у штатных систем это одна-две строки, у своей — до 2000 символов.
   Кнопка «Показать полностью» появляется только если текст реально не влез: сравнивается
   scrollHeight схлопнутого блока с его clientHeight. Мерить нужно именно в свёрнутом виде —
   в раскрытом clientHeight равен scrollHeight, и переполнения «не видно». */
let descExpanded = false;
function refreshReactionDescMore(){
  const el = $("reactionDesc"), more = $("reactionDescMore");
  if(!el || !more) return;
  el.classList.add("clamped");
  const overflow = el.scrollHeight > el.clientHeight + 2;
  if(descExpanded) el.classList.remove("clamped");
  more.setAttribute("aria-expanded",String(descExpanded));
  more.style.display = overflow ? "block" : "none";
  more.textContent = descExpanded ? "Свернуть описание" : "Показать полностью";
}
function setReactionDesc(text){
  const el = $("reactionDesc");
  descExpanded = false;            // новая система — описание снова свёрнуто
  // Сворачивание выполняется стилем. При раскрытии нужны и последние предложения.
  el.textContent = String(text||"").trim();
  refreshReactionDescMore();
}
(function bindReactionDescMore(){
  const more = $("reactionDescMore"), el = $("reactionDesc");
  if(!more || !el) return;
  more.addEventListener("click", ()=>{ descExpanded = !descExpanded; refreshReactionDescMore(); });
  /* Текст описания меняется и без нас: при переключении языка его переписывает наблюдатель
     i18n, и «не влезает» может стать «влезает» (или наоборот). Поэтому кнопку пересчитываем
     на любое изменение содержимого узла. Класс .clamped мы при этом ставим сами, но за
     атрибутами не следим — рекурсии не будет. */
  new MutationObserver(refreshReactionDescMore)
    .observe(el, {childList:true, characterData:true, subtree:true});
})();

function buildSidebarForSystem(key){
  /* Неизвестный ключ. Он приходит не от интерфейса, а извне: из автосохранённого сеанса
     (applySessionFields ставит #reactionSet.value и рассылает change) или из импортированного
     файла настроек. Если такой системы в базе больше нет — а в фазе 24 сборный прогон «шести
     веществ» разделён на пять отдельных, и ключ six_element_ionization исчез, — присвоение
     select.value несуществующего варианта НЕ бросает исключения: выбор просто становится пустым
     (selectedIndex = −1, value = ""). Дальше мы читали бы sys.description у undefined и роняли
     всю сборку сайдбара, то есть одна устаревшая запись в localStorage обнуляла бы приложение.
     Поэтому молча берём первую систему базы и приводим сам список в согласие с ней. Присваивание
     value событий не рассылает, так что повторного вызова этой функции не будет. */
  if(!REACTION_DB[key]){
    key = Object.keys(REACTION_DB)[0];
    const sel = $("reactionSet");
    if(sel && sel.value !== key) sel.value = key;
  }
  currentKey = key;
  if($("sample3d"))$("sample3d").value=key;
  const sys = REACTION_DB[key];
  setReactionDesc(sys.description);
  $("editSystemBtn").style.display = key.startsWith("custom_") ? "block" : "none";
  renderSavedSystemsList();

  colorOf = {};
  Object.keys(sys.species).forEach((n,i)=> colorOf[n]=PALETTE[i%PALETTE.length]);

 const reactants = Object.keys(sys.default_init);
  /* Начальные концентрации открыты сверху (data-expand) и начинаются от нуля: ноль означает
     «реагент не загружаем», а прежний min="0.1" молча подтягивал 0,05 моль/л к 0,1. Шаг 0,001
     держит сетку мельче любого разумного ввода. */
  $("reactantsGroup").innerHTML = `<div class="group-title">Реагенты</div>` + reactants.map(n=>`
    <div class="field">
      <label><span id="label-init_${n}">${flowEsc(sys.species[n].display)}, моль/л</span> <input type="number" step="0.001" class="val-input" id="v_init_${n}" data-slider="init_${n}" value="${trimNum(sys.default_init[n])}"></label>
      <input type="range" class="init-slider" id="init_${n}" aria-labelledby="label-init_${n}" data-species="${n}" min="0" max="${niceCeil(Math.max(2, sys.default_init[n]*2))}" step="0.001" value="${sys.default_init[n]}" data-expand>
    </div>`).join("");
  $("reactantsGroup").querySelectorAll(".init-slider").forEach(sl=>{
    mirrorLimits(sl);
    sl.addEventListener("input", ()=> { $(`v_init_${sl.dataset.species}`).value = trimNum(+sl.value); });
  });

  /* Время реакции, температура и вакуум системы задаются через setSliderValue: у #tmax есть
     data-expand, поэтому своя система с t max = 1 с поднимет предел ползунка, а не урежется до
     него (было max="0.3"). Сразу после этого пересчитывается окно отбора. */
  setSliderValue("tmax", sys.t_max_default);
  setSliderValue("temperature", sys.t_default || 298);
  setSliderValue("pressureExp", sys.p_default ? Math.log10(sys.p_default) : -5);
  syncExtractWindow();

  /* У панели ионизации ТРИ состояния, а не два, и развилка не косметическая. Заголовок
     «Ионизация нейтральных частиц» вместе с фразой про протонирование источником верны только
     тогда, когда у системы есть нейтралы с НЕнулевой ionization_efficiency — из штатных это
     одна этерификация. У пяти прогонов ионизации электронным ударом (фаза 24) и у осаждения
     AgCl нули стоят НАМЕРЕННО: заряд там появляется в самих реакциях (стадия M → M⁺ или
     растворение AgCl → Ag⁺ + Cl⁻), а не в источнике, и панель, обещающая протонирование,
     противоречила бы названию системы — см. договорённость 1 в src/core/reaction-db.js.
     Ползунки при этом остаются: механизм рабочий, просто выключен, и текст сразу говорит,
     какой лишний пик получит тот, кто ползунок поднимет (m/z + PROTON_MASS = +1,01). */
  const neutrals = Object.entries(sys.species).filter(([,s])=>s.charge===0);
  const esiOn = neutrals.some(([,s])=>(s.ionization_efficiency||0) > 0);
  if(neutrals.length>0){
    $("ionizationGroup").innerHTML = (esiOn
      ? `<div class="group-title">Ионизация нейтральных частиц</div>
      <div class="group-desc">Доля ионизации задаёт условный выход ионов выбранной модели источника. Фрагментация не рассчитывается.</div>`
      : `<div class="group-title">Ионизация</div>
      <div class="group-desc">Исходная модель содержит заряженные компоненты. Выход ионов из нейтральных частиц задаётся отдельно.</div>`) +
      neutrals.map(([n,s])=>`
      <div class="field">
        <label><span id="label-ion_${n}">${flowEsc(s.display)} (доля)</span> <input type="number" step="0.001" class="val-input" id="v_ion_${n}" data-slider="ion_${n}" value="${trimNum(s.ionization_efficiency||0)}"></label>
        <input type="range" class="ion-slider" id="ion_${n}" aria-labelledby="label-ion_${n}" data-species="${n}" min="0" max="1" step="0.001" value="${s.ionization_efficiency||0}">
      </div>`).join("");
    $("ionizationGroup").querySelectorAll(".ion-slider").forEach(sl=>{
      mirrorLimits(sl);
      sl.addEventListener("input", ()=> { $(`v_ion_${sl.dataset.species}`).value = trimNum(+sl.value); });
    });
  } else {
    $("ionizationGroup").innerHTML = `<div class="group-title">Ионизация</div>
      <div class="group-desc">Компоненты исходной системы имеют заданный заряд. Дополнительная ионизация нейтралей не требуется.</div>`;
  }

  // Схема остаётся статичной: подсветку по цепочке запускает только кнопка расчёта.
  stopFlowDiagramSequence();
  $("flowDiagram").innerHTML = renderFlowDiagram(sys);
  $("species").innerHTML = Object.entries(sys.species).map(([n,s])=>
    `<option value="${n}" ${s.role==="intermediate"?"selected":""}>${flowEsc(s.display)} (${ROLE_RU[s.role]||s.role})</option>`).join("");
  if(!Object.values(sys.species).some(s=>s.role==="intermediate")){
    $("species").value = reactants[0];
  }

 /* Константы скорости: step="any" вместо прежнего step="k/100". Тот шаг квантовал ручной ввод
    (при k = 50 сетка была 0,5, и 0,55 превращалось в 0,5), а расширяемый сверху предел избавляет
    от молчаливого потолка k·4. */
 $("ratesGroup").innerHTML = sys.reactions.map((rxn,i)=>`
    <div class="field">
      <label><span id="label-rate_${i}">${flowEsc(rxn.label)}</span> <input type="number" step="any" class="val-input" id="v_rate_${i}" data-slider="rate_${i}" value="${rxn.k}"></label>
      <input type="range" class="rate-slider" id="rate_${i}" aria-labelledby="label-rate_${i}" data-idx="${i}" min="0" max="${niceCeil(Math.max(rxn.k*4,10))}" step="any" value="${rxn.k}" data-expand>
      <label style="margin-top:4px;">Eₐ, кДж/моль (0 = нет завис. от T) <input type="number" step="1" min="0" class="val-input" id="v_ea_${i}" value="${rxn.ea||0}"></label>
    </div>`).join("");
  $("ratesGroup").querySelectorAll(".rate-slider").forEach(sl=>{
    mirrorLimits(sl);
    sl.addEventListener("input", ()=>{
      sys.reactions[+sl.dataset.idx].k = +sl.value;
      $(`v_rate_${sl.dataset.idx}`).value = trimNum(+sl.value);
    });
  });
  sys.reactions.forEach((rxn,i)=>{
    /* Eₐ отрицательной быть не может, а атрибут min="0" у числового поля ввод НЕ ограничивает
       (он лишь помечает поле невалидным), поэтому зажимаем сами и по окончании ввода
       показываем в поле фактически принятое значение. */
    $(`v_ea_${i}`).addEventListener("input", e=>{ rxn.ea = Math.max(0, +e.target.value || 0); });
    $(`v_ea_${i}`).addEventListener("change", e=>{ e.target.value = trimNum(rxn.ea); });
  });
}

/* ИСПРАВЛЕНО: смена реакции раньше ВСЕГДА звала run() сразу. При восстановлении сеанса
   autosave применяет select-ы ПЕРВЫМИ (они пересобирают сайдбар), а числовые поля (tmax,
   T, P) — ПОТОМ. Получалось: run() считал спектр с системными УМОЛЧАНИЯМИ, а поля уже
   показывали сохранённые значения — чарты сессии не совпадали, статус горел «готово».
   Теперь во время программного восстановления run() откладывается: его зовёт autosave
   единым вызовом в конце applySessionFields. При ручном выборе (change от пользователя)
   _sessionApplying === false, и run() работает как раньше. */
// Обе вкладки используют один расчёт и один набор параметров сеанса.
$("sample3d")?.addEventListener("change",e=>{
  $("reactionSet").value=e.target.value;
  $("reactionSet").dispatchEvent(new Event("change",{bubbles:true}));
});
$("reactionSet").addEventListener("change", e=>{
  buildSidebarForSystem(e.target.value,!window._sessionApplying);
  if(!window._sessionApplying) run();
});
$("extractContinuous").addEventListener("change", e=>{
  $("extractDurationField").style.display = e.target.checked ? "block" : "none";
  syncExtractWindow();   // длительность могла остаться шире остатка времени реакции
});

/* Подсказка вакуума — лёгкая (только textContent), но зовётся на каждый input #pressureExp.
   ИСПРАВЛЕНО: троттлинг через rAF, иначе при быстром тащении ползунка давления обработчик
   успевал считать computeVacuumEffects + formatSci + innerHTML на каждый пиксель, и ползунок
   «залипал». Теперь максимум один пересчёт на кадр. */
let _vacuumScheduled = false;
function scheduleVacuumHint(){
  if(_vacuumScheduled) return;
  _vacuumScheduled = true;
  requestAnimationFrame(()=>{ _vacuumScheduled = false; updateVacuumHint(); });
}
function updateVacuumHint(){
  const pressureTorr = Math.pow(10, +$("pressureExp").value);
  const pathLengthCm = (quadConfig ? quadConfig.rodLength : 140)/10;
  const v = computeVacuumEffects(pressureTorr, pathLengthCm);
  $("v_pressureDisplay").textContent = formatSci(pressureTorr)+" Торр";
  $("vacuumHint").innerHTML = `Средняя длина свободного пробега иона: <b>${v.lambdaCm>=100?(v.lambdaCm/100).toFixed(2)+" м":v.lambdaCm.toFixed(2)+" см"}</b>; `+
    `столкновений на длине пролёта: <b>${v.nColl.toFixed(2)}</b>; `+
    `пропускание по вакууму: <b style="color:${v.transmission>0.7?'var(--green)':v.transmission>0.2?'var(--amber)':'var(--red)'}">${(v.transmission*100).toFixed(1)}%</b>`;
}
$("pressureExp").addEventListener("input", scheduleVacuumHint);

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/slider-bindings.js");
