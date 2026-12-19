/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- автосохранение эксперимента: непрерывная запись параметров и восстановление сеанса ---- */
const SESSION_KEY = "quadrex.session.v1";
/* Версия СХЕМЫ полей (не файла). Подняли до 2 в фазе 23: ползунки «ionEnergy» и «ion_energy»
   раньше хранили саму энергию в эВ (2…50), а теперь хранят НОМЕР СТУПЕНИ шкалы
   ION_ENERGY_LADDER (0…133). Диапазоны пересекаются, поэтому по значению отличить старую
   запись от новой невозможно — решает только version. Ключ localStorage не меняем: иначе
   пропадут все остальные поля сеанса, а их сотня. */
const SESSION_SCHEMA = 3;   /* 1.35: p_colorA/p_colorB — цвет проводов фаз, а не стержней */
function collectSession(){
  const fields = {};
  document.querySelectorAll("input[id], select[id]").forEach(el=>{
    if(el.type === "file" || el.dataset.mirror || el.dataset.noSession || el.id === "inletFault") return;
    fields[el.id] = (el.type === "checkbox" || el.type === "radio") ? el.checked : el.value;
  });
  return {app:"QUADREX", kind:"session", version:SESSION_SCHEMA, savedAt:new Date().toISOString(), fields};
}
/* Перенос полей старой схемы в текущую. Возвращает НОВЫЙ объект: исходный (прочитанный из
   localStorage или из файла) не трогаем, чтобы повторное восстановление не мигрировало дважды. */
function migrateSessionFields(fields, version){
  const v = +version || 1;
  if(v >= SESSION_SCHEMA) return fields;
  const out = Object.assign({}, fields);
  if(v < 2) ["ionEnergy","ion_energy"].forEach(id=>{
    if(out[id] === undefined) return;
    // Каждое старое значение (1…50 эВ, целые) само является ступенью шкалы, поэтому
    // ionEnergyIndex переносит его точно, без округления к соседней энергии.
    out[id] = String(ionEnergyIndex(+out[id]));
  });
  /* схема 3 (1.35): до неё p_colorA/p_colorB задавали цвет СТЕРЖНЕЙ; теперь стержни всегда
     золочёные, а поля задают цвет проводов фаз — старое «золото» на провода не переносим */
  if(v < 3){ delete out.p_colorA; delete out.p_colorB; }
  return out;
}
function applySessionFields(fields, version){
  fields = migrateSessionFields(fields, version);
  /* сначала select-ы (выбор реакции пересобирает сайдбар), затем остальные поля */
  const ids = Object.keys(fields);
  const selectIds = ids.filter(id=>{ const el = document.getElementById(id); return el && el.tagName === "SELECT"; });
  // Зависимые списки всегда восстанавливаем в порядке «проба → ввод → источник → программа»,
  // даже если вкладка 3D расположена в DOM раньше инженерных настроек или JSON пересортирован.
  const sequence=['reactionSet','inletModuleSelect','bcSourceHead','sampleProgram'];
  const rank=id=>sequence.includes(id)?sequence.indexOf(id):sequence.length;
  selectIds.sort((a,b)=>rank(a)-rank(b));
  const restIds = ids.filter(id=>!selectIds.includes(id));
  let applied = 0;
  /* Флаг «поля меняет программа, а не человек». Его читают: scheduleAutosave (чтобы восстановление
     не записало сеанс поверх себя же) и обработчики флажков раздела «Настройки» — там же, в
     settings.js, лежит подробное объяснение, почему им нельзя срабатывать на восстановлении.
     Сюда же теперь смотрит и обработчик смены реакции (slider-bindings.js): он откладывает
     run() на время восстановления, чтобы чарты посчитались уже по сохранённым полям, а не по
     системным умолчаниям. */
  window._sessionApplying = true;
  let needRun = false;
  try{
    // Запрошенное восстановление ручного опыта возвращает и его органы управления.
    if(document.getElementById('flightSource')?.value==='nitrogen'&&ids.some(id=>id==='a3d'||id==='q3d'||id==='ion_energy')){
      document.getElementById('flightSource').value='manual';
      window._qx3d?.selectFlightSource?.(null);
    }
    selectIds.concat(restIds).forEach(id=>{
      const el = document.getElementById(id);
      if(!el || el.type === "file" || el.dataset.mirror || el.dataset.noSession || el.id === "inletFault") return;
      if(!el.matches('input,select'))return;
      // Скрытый источник C в сеансах A/B/D и отсутствующий ввод не относятся к пробе.
      const ui=window.QXSampleUI;
      if(ui){
        if(id==='inletModuleSelect'&&(!fields[id]||!ui.allowed(fields[id])))return;
        if(id==='bcSourceHead'&&(window.QXInlets.mode!=='C'||!QXSamplePrograms.allowed(ui.sample(),'C',fields[id])))return;
        if(id==='sampleProgram'&&(!ui.program||ui.program.qualitative||!Array.from(el.options).some(o=>o.value===fields[id]&&!o.value.startsWith('blocked:'))))return;
        if(id==='inletTarget'&&(!ui.program||ui.program.qualitative))return;
      }
      if(el.type === "checkbox" || el.type === "radio") el.checked = !!fields[id];
      else el.value = fields[id];
      el.dispatchEvent(new Event("input", {bubbles:true}));
      el.dispatchEvent(new Event("change", {bubbles:true}));
      applied++;
      /* Смена реакции пересобирает сайдбар и в ручном режиме сама зовёт run(). В режиме
         восстановления run() отложен (см. slider-bindings.js), значит после применения ВСЕХ
         полей его надо позвать один раз — иначе чарты останутся в системных умолчаниях. */
      if(id === "reactionSet") needRun = true;
    });
    if(needRun && typeof run === "function") run();
  } finally { window._sessionApplying = false; }
  if(window.QXInletUX?.history)window.QXInletUX.resetHistory();
  return applied;
}
let _autosaveTimer = null;
let _autosaveMuted = false;
// Заполнение ползунков кодом вызывает те же события input, что и ручная правка.
// Приостанавливаем запись только на время синхронной установки исходных полей.
function withoutAutosave(fill){
  const previous = _autosaveMuted;
  _autosaveMuted = true;
  try{ return fill(); } finally { _autosaveMuted = previous; }
}
function flushAutosave(){
  if(_autosaveTimer === null || window._sessionApplying || _autosaveMuted) return;
  clearTimeout(_autosaveTimer);
  _autosaveTimer = null;
  if(SettingsStore.get().autosaveSession === false) return;
  try{ localStorage.setItem(SESSION_KEY, JSON.stringify(collectSession())); }catch(e){}
}
function scheduleAutosave(event){
  // Временная точка просмотра и выбор примера не относятся к сеансу.
  // Их прокрутка не должна заменять сохранённые параметры при переходе по ссылке.
  if(event?.target?.dataset?.noSession)return;
  if(window._sessionApplying || _autosaveMuted || SettingsStore.get().autosaveSession === false) return;
  clearTimeout(_autosaveTimer);
  _autosaveTimer = setTimeout(flushAutosave, 400);
}
document.addEventListener("input", scheduleAutosave, true);
document.addEventListener("change", scheduleAutosave, true);
// Дописываем последнюю правку до смены страницы, пока в полях ещё старый опыт.
window.addEventListener("pagehide", flushAutosave);
document.getElementById("autosaveToggle").checked = SettingsStore.get().autosaveSession !== false;
document.getElementById("autosaveToggle").addEventListener("change", e=>{
  if(window._sessionApplying) return;   // снимок сеанса содержит и этот флажок — см. settings.js
  SettingsStore.set("autosaveSession", e.target.checked);
  if(e.target.checked){ scheduleAutosave(); showToast("Автосохранение включено"); }
  else showToast("Автосохранение выключено — ранее записанный сеанс сохраняется в браузере");
});
document.getElementById("restoreSessionBtn").addEventListener("click", ()=>{
  let s = null;
  try{ s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); }catch(e){}
  if(!s || !s.fields){ showToast("Сохранённый сеанс не найден — измените любой параметр, и он будет записан"); return; }
  const n = applySessionFields(s.fields, s.version);
  reinit3D();
  showToast(`Сеанс восстановлен: применено параметров — ${n}`);
});
window.addEventListener("load", ()=>{
  setTimeout(async ()=>{
    /* 1.41: отметка «восстановление после загрузки отработало» (с сеансом или без) — по ней приёмки ждут восстановления,
       а не только готовности сцены: сцена может собраться раньше, чем сработает этот таймер */
    try{ await restoreOnLoad(); } finally { window.__qxSessionRestored = Date.now(); }
  }, 150);
});
const NITROGEN_EXHIBIT=/^#nitrogen-(2[6-9](?:\.\d)?|30(?:\.0)?)(?:-(\d{1,5}))?$/;
window.addEventListener("hashchange",()=>{
  if(/^#inlet-[ABCD]$/.test(window.location.hash)||NITROGEN_EXHIBIT.test(window.location.hash))restoreOnLoad();
});
function restoreOnLoad(){
    // Explicit exhibit links use only known examples. Preserve any saved experiment
    // until the user manually changes a field. Opening a view never starts playback.
    const fragment=window.location?.hash||'';
    const nitrogen=NITROGEN_EXHIBIT.exec(fragment);
    const exhibit=nitrogen?[null,'A']:/^#inlet-([ABCD])$/.exec(fragment);
    if(exhibit){
      const mode=exhibit[1];
      const key={A:'n2_ionization',B:'benzoic_desorption',C:'fe_ce_redox',D:'fe_ionization'}[mode];
      const select=document.getElementById('reactionSet');
      if(select&&REACTION_DB[key]){
        flushAutosave();
        withoutAutosave(()=>{
          select.value=key;
          buildSidebarForSystem(key);
          run();
          if(QXInlets.mode!==mode)QXInlets.select(mode);
          document.querySelector('.tab-btn[data-page="page-3d"]').click();
        });
        return Promise.resolve(window.__qxSceneReady).then(()=>{
          if(QXInlets.mode!==mode||window.location.hash!==fragment)return;
          const api=window._qx3d;
          if(api?.wiringState?.().id)api.wiringView('');
          if(document.getElementById('flightSource')?.value==='nitrogen')api?.selectFlightSource?.(null);
          if(!api?.restoreCamera?.(mode,true))api?.fitView?.({snap:true});
          if(nitrogen)api?.selectFlightSource?.(+nitrogen[1],nitrogen[2]===undefined?null:+nitrogen[2]);
        });
      }
    }
    if(SettingsStore.get().autosaveSession === false) return;
    let s = null;
    try{ s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); }catch(e){}
    if(s && s.fields){
      applySessionFields(s.fields, s.version);
      /* ИСПРАВЛЕНО: авто-восстановление раньше НЕ звало reinit3D(), хотя в сеансе лежат
         поля качества рендера (perfMode, AA, pixel ratio). Ручное восстановление (кнопка)
         reinit3D зовёт — авто должно вести себя так же, иначе сцена оставалась на старых
         настройках качества, а поля показывали новые. reinit3D безопасен, если вкладка 3D
         ещё не открывалась (init3DIfNeeded просто ничего не сделает). */
      if(typeof reinit3D === "function"){
        try{ reinit3D(); }catch(e){ /* сцена ещё не открыта — не критично */ }
      }
      showToast("Восстановлен автосохранённый сеанс эксперимента");
    }
}

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/autosave.js");
