/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
function trb(t){ return (typeof window !== "undefined" && window.I18N) ? window.I18N.t(t) : t; }
/* ======================================================================
   КОНСТРУКТОР СВОЕЙ ХИМИЧЕСКОЙ СИСТЕМЫ
   ====================================================================== */
let builderState = {species:[], reactions:[], _counter:0};
/* Идентификаторы частиц (sp1, sp2, …) — это КЛЮЧИ объекта species в сохранённой системе,
   поэтому дубликат не вызывает ошибки, а молча затирает частицу с тем же ключом. Именно так
   и терялись реагенты: loadSystemIntoBuilder создавал builderState заново с _counter = 0, и
   первая же добавленная частица получала занятый sp1 — при сохранении она вставала на место
   реагента A, и сколько бы частиц ни добавили, реагентов в системе оставалось два (отсюда
   «на технологической схеме показываются только 2»). Счётчик теперь восстанавливается по
   существующим ключам (syncSpeciesCounter), а генератор дополнительно перешагивает занятые
   номера — на случай ключей не из конструктора: штатные системы используют формулы
   ("AcOH", "Fe2+"), но ничто не мешает встретиться и ключу вида sp3. */
function newSpeciesId(){
  let id;
  do { id = "sp" + (++builderState._counter); }
  while(builderState.species.some(sp=> sp.id === id));
  return id;
}
function syncSpeciesCounter(){
  let max = 0;
  builderState.species.forEach(sp=>{
    const m = /^sp(\d+)$/.exec(sp.id);
    if(m) max = Math.max(max, +m[1]);
  });
  builderState._counter = max;
}

/* Названия частиц и стадий печатает пользователь. Кавычка в названии обрывала бы атрибут
   value=", а угловая скобка — тег: строка полей рассыпалась бы, и правку пришлось бы делать
   вслепую. Поэтому пользовательский текст уходит в разметку экранированным; браузер вернёт
   его обратно как есть — в e.target.value уже раскодированный символ, повторного
   экранирования не накапливается. */
function bEsc(s){
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/* ======================================================================
   ПОЧЕМУ ЗДЕСЬ БОЛЬШЕ НЕТ ЖУРНАЛА СБОРКИ
   ----------------------------------------------------------------------
   Была лента «12:04:31 добавлена частица…» на 60 строк. Она отвечала на вопрос «что я делал»,
   а человеку у конструктора нужен другой: «что у меня СЕЙЧАС собрано». Лента росла, уезжала
   прокруткой, повторяла одно и то же на каждой правке и занимала полтора экрана — а состояние
   системы приходилось всё равно собирать глазами по полям.
   Вместо неё — дисплей (#buildDisplay): не история, а СНИМОК. Частицы с зарядами и m/z,
   уравнения с балансом заряда, колонки схемы и список претензий. Перерисовывается целиком на
   каждую правку, потому что показывает только состояние: старым строкам взяться неоткуда.
   От журнала осталась одна функция — сборка строки из частей, она нужна и чипу, и дисплею.
   ====================================================================== */
/* Части строки: {t:"фраза"} — переводимая, {v:"значение"} — как есть (имя частицы, число,
   формула). Каждая часть уходит в СВОЙ <span>. Причина: переводчик берёт текстовый узел
   целиком, и фраза, склеенная с именем частицы или числом, не совпала бы ни с одним ключом
   словаря — строка осталась бы русской при английском интерфейсе. */
function bdPartsHtml(parts){
  return parts.map(p=> p.t !== undefined
    ? `<span>${bEsc(trb(p.t))}</span>`
    : `<b>${bEsc(p.v)}</b>`).join(" ");
}
/* ---- ЧАСТИЦА В ЦИФРАХ ----
   Одни и те же факты нужны и чипу под строкой частицы, и дисплею, поэтому считаются в одном
   месте. Главное здесь — m/z: прибор измеряет массу, делённую на модуль заряда, и опечатка в
   третьем знаке массы уезжает в спектр ровно на столько же. */
function speciesFormulaSyms(sp){
  return (sp && sp.formula) ? Object.keys(sp.formula) : [];
}
/* Символ элемента, если частица — ОДИН атом из готового списка: только тогда её можно показать
   выбранной в списке элементов. Fe⁺ — можно, CH₃COOH и O₂ — «свой состав». */
function speciesElemSym(sp){
  const syms = speciesFormulaSyms(sp);
  return (syms.length === 1 && +sp.formula[syms[0]] === 1) ? syms[0] : "";
}
function speciesLabel(sp){
  /* Подпись берётся ровно та, что стоит в поле: дописывать к ней заряд нельзя — у частицы из
     списка он там уже есть, вышло бы «Fe⁺⁺». Состав частицы чип и дисплей показывают отдельной
     парой «формула Fe». */
  return String((sp && sp.display) || "");
}
function speciesMz(sp){
  const q = Math.round(+sp.charge || 0), m = +sp.mass;
  if(!q || !isFinite(m) || m <= 0) return null;
  return m / Math.abs(q);
}
/* Табличная масса печатается через toFixed: сумма по формуле — сложение чисел с плавающей
   точкой, и 6·12,011 + 12·1,008 + 6·15,999 даёт 180,15600000000003. Такое число в подсказке
   выглядело бы ошибкой программы, а не справочным значением. */
function bdMass(n){ return String(+(+n).toFixed(4)); }
function speciesFacts(sp){
  const q = Math.round(+sp.charge || 0);
  const parts = [{v: speciesLabel(sp)}, {t:"масса"}, {v: String(sp.mass)},
    {t:"заряд"}, {v: q > 0 ? "+" + q : String(q)}];
  const mz = speciesMz(sp);
  parts.push(mz === null
    ? {t:"нейтральна: линии в спектре нет до ионизации"}
    : {v: "m/z " + mz.toFixed(3)});
  const syms = speciesFormulaSyms(sp);
  if(syms.length){
    parts.push({t:"формула"}, {v: formulaLabel(sp.formula, 0)});
    /* Изотопная картина берётся по составу целиком: у CH₃COOH данные есть у углерода — этого
       достаточно, чтобы линия разложилась на изотопы. */
    parts.push(syms.some(hasIsotopeData)
      ? {t:"изотопы: есть в ядре"}
      : {t:"изотопы: данных нет, будет одна линия"});
    /* Сверка массы — через builderMassMismatch (src/ui/builder-check.js): он складывает массы
       ВСЕХ атомов формулы. Прежняя проверка брала первый символ и сравнивала с ним всю массу —
       у CH₃COOH (60,05) сравнивалось с углеродом (12,011), и предупреждение вылезало на
       совершенно правильной частице. */
    const want = builderMassMismatch(sp);
    if(want !== null) parts.push({v:"⚠"}, {t:"масса расходится с табличной"}, {v: bdMass(want)});
  } else parts.push({t:"формулы нет: в спектре будет одна линия"});
  return parts;
}
/* Чип под строкой частицы. Перерисовывается на месте (updateSpeciesChip), а не вместе со всем
   списком: список перерисовывается только по добавлению и удалению, иначе поле теряло бы фокус
   и курсор на каждом набранном знаке массы. */
function speciesChipHtml(sp, i){
  return `<div class="species-chip" data-idx="${i}">${bdPartsHtml(speciesFacts(sp))}</div>`;
}
function updateSpeciesChip(i){
  const host = $("builderSpeciesList");
  if(!host) return;
  const chip = host.querySelector(`.species-chip[data-idx="${i}"]`);
  if(chip && builderState.species[i]) chip.innerHTML = bdPartsHtml(speciesFacts(builderState.species[i]));
}

/* Роль частицы рядом с её именем в выпадающем списке уравнения. Без роли строка «C» ничего не
   говорила о том, куда частица попадёт на технологической схеме — в левую колонку (загрузка
   реактора) или в правую (рождается внутри). Именно отсюда и выросло «реагентов в реакции три,
   а на схеме два»: третий реагент уравнения был продуктом по роли и стоял справа. */
function roleRu(role){
  return (typeof ROLE_RU === "object" && ROLE_RU[role]) || role || "";
}
function speciesOptionsHtml(selectedId){
  if(builderState.species.length===0) return `<option value="">- нет частиц -</option>`;
  return builderState.species.map(sp=>
    `<option value="${sp.id}" ${sp.id===selectedId?'selected':''}>${bEsc(sp.display)} (${bEsc(trb(roleRu(sp.role)))})</option>`).join("");
}

/* ---- КОЛОНКИ ТЕХНОЛОГИЧЕСКОЙ СХЕМЫ ----
   Схема делит частицы не по уравнениям, а по РОЛИ: слева — загрузка реактора (роль «реагент»,
   только ей ставится начальная концентрация default_init), справа — всё, что появляется внутри.
   Поэтому «реагентов в реакции три, а на схеме два» — не потерянный блок: третий реагент
   уравнения имеет роль интермедиата или продукта, стоит справа и соединён с реактором
   пунктирным возвратом. Дисплей проговаривает это ещё до сохранения системы.
   Про частицу, которая расходуется, но ничем не создаётся, теперь сообщает не эта функция, а
   правило dead_end в src/ui/builder-check.js: место всех претензий — одно. */
function builderFlowFacts(){
  const consumed = Object.create(null);
  builderState.reactions.forEach(rxn=>{
    (rxn.reactants||[]).forEach(st=>{ if(st.sp) consumed[st.sp] = true; });
  });
  const left = builderState.species.filter(sp=> sp.role==="reactant");
  // порядок правой колонки — как на схеме: сначала интермедиаты, потом всё остальное
  const right = builderState.species.filter(sp=> sp.role==="intermediate")
    .concat(builderState.species.filter(sp=> sp.role!=="reactant" && sp.role!=="intermediate"));
  return {
    left, right,
    loaded: left.filter(sp=> consumed[sp.id]),   // реагент уравнения, который грузят в реактор
    inner:  right.filter(sp=> consumed[sp.id])   // реагент уравнения с пунктирным возвратом
  };
}
/* ======================================================================
   ДИСПЛЕЙ: ЧТО СОБРАНО ПРЯМО СЕЙЧАС
   ----------------------------------------------------------------------
   Поля конструктора показывают ВВОД, дисплей — СЛЕДСТВИЯ ввода: масса и заряд превращаются в
   m/z (прибор меряет именно m/z = m/|z|), стадия — в баланс заряда слева и справа, роли — в
   колонки технологической схемы, а всё, что мешает системе посчитаться, — в список претензий.
   Перерисовывается на каждое нажатие клавиши, поэтому внутри нет ни одного <input>: полная
   перерисовка блока с полем украла бы фокус и позицию курсора.
   ====================================================================== */
/* Фраза — в своём <span>, значение — снаружи и экранированное. Причина та же, что у частей
   строки выше: переводчик берёт текстовый узел целиком, и «частиц: 3» в словарь не попало бы
   никогда. trb() переводит сразу, обёртка нужна на случай смены языка при открытом окне. */
function bdPh(ru){ return `<span>${bEsc(trb(ru))}</span>`; }
/* Заряд для ГЛАЗА: типографский минус (−1), плюс у положительных, «0» у нейтральной. В текстах
   ошибок так печатать нельзя — там заряд идёт через String() (bcNum в builder-check.js), потому
   что сообщение целиком уже лежит в словарях и любая замена символа отняла бы у него перевод. */
function bdChargeText(q){
  const n = Number(q) || 0;
  return n > 0 ? "+" + n : (n < 0 ? "−" + Math.abs(n) : "0");
}
/* Частица без подписи. В полях это ошибка (empty_name), но на дисплее ей всё равно нужно имя:
   пустая карточка выглядит сбоем программы, а не забытым полем. */
function bdName(sp){
  const s = String((sp && sp.display) || "").trim();
  return s ? bEsc(s) : `<span class="bd-empty">${bEsc(trb("без названия"))}</span>`;
}
/* Запись в блок дисплея. Блок трогается ТОЛЬКО если его разметка изменилась: иначе анимация
   вспышки перезапускалась бы на каждом нажатии клавиши в любом поле, включая те, что этот блок
   не касаются. Перезапуск анимации — снятие класса, чтение offsetWidth (принудительный пересчёт
   раскладки) и класс обратно; тем же приёмом мигает кнопка «Рассчитать». */
const bdLastHtml = Object.create(null);
function bdSet(id, html){
  const box = $(id);
  if(!box || bdLastHtml[id] === html) return;
  const first = bdLastHtml[id] === undefined;
  bdLastHtml[id] = html;
  box.innerHTML = html;
  if(first) return;                    // первое заполнение — вспышка не нужна, блок только появился
  box.classList.remove("bd-flash");
  void box.offsetWidth;
  box.classList.add("bd-flash");
}
/* ---- КАРТОЧКА ЧАСТИЦЫ ----
   Заряд — крупной плашкой и цветом: он не «одно из полей», а то, что решает, попадёт частица в
   спектр вообще (нейтральная не попадёт) и куда встанет её линия (m/z = m/|z|). Формула стоит
   рядом с массой: по ней ядро строит изотопную картину, и её отсутствие — не мелочь. */
function bdSpeciesCardHtml(sp, i, level){
  const q = Math.round(+sp.charge || 0);
  const qCls = q > 0 ? "pos" : (q < 0 ? "neg" : "zero");
  const mz = speciesMz(sp);
  const cls = "bd-card" + (level ? " " + level : "");
  const formula = speciesFormulaSyms(sp).length ? formulaLabel(sp.formula, 0) : "";
  /* Заряд — КЛИКАБЕЛЬНЫЙ степпер: кнопки «−» и «+» вокруг значения. Шаг 1, цикл по типичным
     зарядам ионов: …→ −3 → −2 → −1 → 0 → +1 → +2 → +3 → −3 →… Нажатие меняет sp.charge и
     вызывает полный перерасчёт дисплея (m/z, карта спектра, баланс заряда в уравнениях) —
     ровно та «динамика», которой не хватало: карточка перестала быть статичной. */
  const chargeStepper = `<span class="bd-q-stepper ${qCls}" title="Заряд частицы. Нажмите − или +, чтобы изменить.">`
    + `<button type="button" class="bd-q-btn" data-qstep="-1" data-idx="${i}" aria-label="Уменьшить заряд">−</button>`
    + `<b>${bEsc(bdChargeText(q))}</b>`
    + `<button type="button" class="bd-q-btn" data-qstep="1" data-idx="${i}" aria-label="Увеличить заряд">+</button>`
    + `</span>`;
  let html = `<div class="${cls}" data-idx="${i}">`
    + `<span class="bd-card-top"><b class="bd-card-name">${bdName(sp)}</b>${chargeStepper}</span>`
    + `<span class="bd-card-row">${bdPh("масса")} <b>${bEsc(String(sp.mass))}</b></span>`
    + `<span class="bd-card-row">` + (mz === null
        ? bdPh("нейтральна: линии в спектре нет до ионизации")
        : `<span>m/z</span> <b>${bEsc(mz.toFixed(3))}</b>`) + `</span>`;
  if(formula) html += `<span class="bd-card-row">${bdPh("формула")} <b>${bEsc(formula)}</b></span>`;
  return html + `<span class="bd-role">${bEsc(trb(roleRu(sp.role)))}</span></div>`;
}
/* ---- УРАВНЕНИЕ СТАДИИ ----
   Баланс заряда считается по СЫРЫМ полям (builderStageCharge из src/ui/builder-check.js) — теми
   же числами, которыми его считает сохранение. Прежняя сводка округляла заряды, и получалось
   «на дисплее сходится, а сохранить нельзя». */
function bdEqRowHtml(rxn, ri){
  const q = builderStageCharge(builderState, rxn);
  return `<div class="bd-eq${q.ok ? "" : " error"}" data-ri="${ri}">`
    + `<span class="bd-eq-name">${bdName({display: rxn.label})}</span>`
    + `<span class="bd-eq-body">${bEsc(equationText(rxn))}</span>`
    + `<span class="bd-eq-tail">${bdPh("баланс заряда:")} `
    + `<b>${bEsc(bdChargeText(q.left) + " → " + bdChargeText(q.right))}</b> `
    + bdPh(q.ok ? "сходится" : "не сходится — система не сохранится") + `</span>`
    + `<span class="bd-eq-tail"><span>k</span> <b>${bEsc(String(rxn.k))}</b></span></div>`;
}
/* ---- ПРЕТЕНЗИЯ ----
   Текст собирается ЗДЕСЬ, а не берётся готовой строкой из builderIssueText: в разметку уходят
   имена частиц, набранные пользователем, — их надо экранировать, а фразу — обернуть в <span>.
   Сами фразы и порядок частей те же, что у сообщения кнопки «Сохранить»: это не два разных
   текста, а один, напечатанный в двух местах. */
function bdIssueHtml(it){
  const mark = `<span class="bd-mark" aria-hidden="true">${it.level === "error" ? "✕" : "⚠"}</span>`;
  let body;
  if(it.stage){
    let tail = trb(BUILDER_STAGE_RU[it.code] || "");
    if(it.code === "charge_broken")
      tail = tail.replace("%1", String(it.left)).replace("%2", String(it.right));
    body = bdPh("Реакция \"") + `<b>${bEsc(it.label)}</b>` + `<span>${bEsc(tail)}</span>`;
  } else if(it.level === "warn"){
    body = `<b>${bEsc((it.names || []).join(", "))}</b> — `
      + bdPh(BUILDER_WARN_RU[it.code] || it.code);
  } else {
    const names = (it.names || []).filter(Boolean);
    body = bdPh(BUILDER_ISSUE_RU[it.code] || it.code)
      + (names.length ? ` <b>${bEsc(names.join(", "))}</b>` : "");
  }
  return `<div class="bd-issue ${it.level}">${mark}<span>${body}</span></div>`;
}
function bdFlowHtml(){
  const f = builderFlowFacts();
  const names = list => list.map(sp=> bdName(sp)).join(", ");
  let html = `${bdPh("На схеме слева — загрузка реактора:")} <b>${f.left.length}</b>`
    + (f.left.length ? ` (${names(f.left)})` : "")
    + `; ${bdPh("справа — появляется в реакторе:")} <b>${f.right.length}</b>`
    + (f.right.length ? ` (${names(f.right)})` : "") + ".";
  const nEq = f.loaded.length + f.inner.length;
  if(nEq) html += ` ${bdPh("Реагентов в уравнениях:")} <b>${nEq}</b> — `
    + `${bdPh("из них загружается в реактор")} ${f.loaded.length}, `
    + `${bdPh("появляется внутри")} ${f.inner.length}.`;
  if(f.inner.length) html += ` ${bdPh("Возврат в реактор (пунктир на схеме):")} ${names(f.inner)}.`;
  return html;
}
/* ---- МИНИ-СПЕКТР «ЧТО УВИДИТ КВАДРУПОЛЬ» ----
   Карта пиков по текущим массе и заряду: меняешь заряд +1→+2 — линия мгновенно переезжает с
   m/z 50 на m/z 25. Это нагляднее любой полосы-оси: здесь высота пика различает реагента и
   продукта, а нейтралы помечены отдельно (им нужна ионизация, чтобы попасть в спектр).
   Шкала линейная с запасом по краям; если все m/z одинаковые — полоса всё равно рисуется,
   пики стоят друг на друге, и это само по себе сигнал «наложение». */
function bdSpectrumHtml(){
  const pal = (typeof PALETTE !== "undefined" ? PALETTE : ["#5fa8ff","#ffb454","#b48cff","#6fdc8c"]);
  const ions = builderState.species
    .map((s, idx)=>({sp:s, mz: speciesMz(s), idx, color: pal[idx % pal.length]}))
    .filter(e=> e.mz !== null && isFinite(e.mz) && e.mz > 0);
  const neutrals = builderState.species.filter(s=> speciesMz(s) === null);
  if(!ions.length && !neutrals.length) return "";
  /* Диапазон шкалы: от min m/z до max m/z с запасом 15% по краям. Если ион один — запас
     от 0 до 2·mz, чтобы пик не висел на самом краю. */
  let lo, hi;
  if(ions.length){
    const vals = ions.map(e=>e.mz);
    lo = Math.min.apply(null, vals);
    hi = Math.max.apply(null, vals);
    const pad = (hi - lo) * 0.15 || hi * 0.5 || 1;
    lo = Math.max(0, lo - pad);
    hi = hi + pad;
  } else { lo = 0; hi = 100; }
  const span = (hi - lo) || 1;
  const xOf = mz => ((mz - lo)/span) * 100;
  /* Засечки: 4-5 ровных значений внутри диапазона. */
  const ticks = [];
  const nTicks = 4;
  for(let i=0; i<=nTicks; i++){
    const v = lo + (hi - lo)*i/nTicks;
    const x = i/nTicks*100;
    ticks.push(`<span class="bd-sp-tick" style="left:${x.toFixed(1)}%">${v < 10 ? v.toFixed(1) : v.toFixed(0)}</span>`);
  }
  /* Пики: реагенты — выше (70% высоты), продукты/интермедиаты — ниже (40%). Цвет = палитра.
     Ширина пика фиксирована в px, чтобы при пустом диапазоне не растягивалась. */
  const peaks = ions.map(e=>{
    const x = Math.max(2, Math.min(98, xOf(e.mz)));
    const h = e.sp.role === "reactant" ? 70 : 40;
    const lbl = `${e.sp.display} → m/z ${e.mz.toFixed(2)}`;
    /* ИСПРАВЛЕНО: подпись пика ставится только если он не слишком близко к краю — иначе она
       обрезается/налезает на заголовок. У крайних пиков подпись уезжает внутрь. */
    const lblX = x < 10 ? x + 0 : (x > 90 ? x - 0 : x);
    const lblAlign = x < 10 ? "left:0; transform:none;" : (x > 90 ? `left:100%; transform:translateX(-100%);` : `left:${lblX.toFixed(1)}%; transform:translateX(-50%);`);
    return `<span class="bd-sp-peak" style="left:${x.toFixed(1)}%; height:${h}%; background:${e.color};" title="${bEsc(lbl)}"></span>`
      + `<span class="bd-sp-label" style="${lblAlign} color:${e.color};">${bEsc(e.sp.display)}</span>`;
  }).join("");
  const neutralNote = neutrals.length
    ? `<span class="bd-sp-neutral">${bdPh("Нейтральные (нужна ионизация):")} <b>${bEsc(neutrals.map(s=>s.display).join(", "))}</b></span>`
    : "";
  return `<span class="bd-spectrum">`
    + `<span class="bd-sp-title">${bdPh("Что увидит квадруполь (по текущим m/z):")}</span>`
    + `<span class="bd-sp-canvas">${ticks.join("")}${peaks}</span>`
    + neutralNote
    + `</span>`;
}
/* ---- ВСЯ КАРТИНА ЦЕЛИКОМ ----
   Один вход для всех правок: любое изменение состояния кончается вызовом этой функции. Она
   ничего не считает сама — берёт готовый список претензий из src/ui/builder-check.js, тот же,
   из которого кнопка «Сохранить» достаёт первую ошибку. Поэтому «на дисплее чисто, а сохранить
   нельзя» невозможно по построению. */
function renderBuildDisplay(){
  if(!$("buildDisplay")) return;        // старая разметка без дисплея — молча пропускаем
  const issues = builderIssues(builderState);
  const errors = issues.filter(it=> it.level === "error");
  const warns  = issues.filter(it=> it.level === "warn");
  /* Карточка виноватой частицы подсвечивается: список претензий внизу называет имена, но глазами
     их надо ещё найти. Ошибка старше предупреждения — если частица и без массы, и с расхождением,
     важнее первая. */
  const level = Object.create(null);
  issues.forEach(it=>{ if(!it.stage) (it.names || []).forEach(n=>{
    if(n && level[n] !== "error") level[n] = it.level;
  }); });
  const stateCls = errors.length ? "bad" : (warns.length ? "warn" : "ok");
  const stateHtml = errors.length
    ? `${bdPh("сохранить нельзя, ошибок:")} <b>${errors.length}</b>`
    : (warns.length ? `${bdPh("можно сохранять, замечаний:")} <b>${warns.length}</b>`
                    : bdPh("можно сохранять"));
  const st = $("bd_state");
  if(st) st.className = "bd-state " + stateCls;
  bdSet("bd_state", stateHtml);
  bdSet("bd_species", builderState.species.length
    ? builderState.species.map((sp, i)=>{
        const key = String(sp.display || "").trim();
        return bdSpeciesCardHtml(sp, i, key ? level[key] : "error");
      }).join("")
    : `<div class="bd-none">${bdPh("Частиц пока нет: добавьте элемент из списка или пустую частицу.")}</div>`);
  bdSet("bd_eqs", builderState.reactions.length
    ? builderState.reactions.map(bdEqRowHtml).join("")
    : `<div class="bd-none">${bdPh("Стадий пока нет: без реакции система не посчитается.")}</div>`);
  bdSet("bd_flow", builderState.species.length ? bdFlowHtml() : "");
  /* ДОБАВЛЕНО: мини-спектр «что увидит квадруполь». Это и есть наглядный ответ на вопрос
     «куда встанут линии и не наложатся ли»: горизонтальная шкала m/z, на ней — пики всех
     заряженных частиц (цвет = палитра графиков, высота = роль: реагент выше, продукт ниже),
     а у нейтралов — пометка «нужна ионизация». Линии строятся по ТЕКУЩИМ массе и заряду,
     значит при правке любого поля карта перерисовывается — это и есть «динамика»:
     поменял заряд +1→+2 — линия мгновенно переезжает с m/z 50 на m/z 25. Шкала линейная с
     запасом по краям, чтобы все пики были видны и не слипались на одном краю. */
  bdSet("bd_spectrum", builderState.species.length ? bdSpectrumHtml() : "");
  bdSet("bd_warn", errors.concat(warns).map(bdIssueHtml).join(""));
}
/* ИСПРАВЛЕНО: степпер заряда живёт в КАРТОЧКАХ дисплея (#bd_species внутри #buildDisplay), а
   обработчик клика выше висит на #builderSpeciesList — списке полей ввода. Карточка НЕ ребёнок
   этого списка, поэтому клик по «−»/«+» в карточке до обработчика не доходил вовсе — стрелка
   «нажималась» (подсвечивалась), но значение не менялось. Делегируем клик на #buildDisplay:
   он общий родитель карточек, уравнений и мини-спектра. Флаг _bdClickBound защищает от
   накопления слушателей при повторном открытии конструктора. */
function bindBuildDisplayClick(){
  const box = $("buildDisplay");
  if(!box || box._bdClickBound) return;
  box._bdClickBound = true;
  box.addEventListener("click", e=>{
    const qBtn = e.target.closest("button[data-qstep]");
    if(!qBtn) return;
    e.preventDefault();
    const idx = +qBtn.dataset.idx, step = +qBtn.dataset.qstep;
    const sp = builderState.species[idx];
    if(!sp) return;
    let q = Math.round(+sp.charge || 0) + step;
    if(q > 3) q = -3;
    if(q < -3) q = 3;
    sp.charge = q;
    const wasAuto = !!sp.autoName || String(sp.display) === speciesAutoName(sp);
    if(wasAuto && speciesFormulaSyms(sp).length){
      const next = speciesAutoName(sp);
      if(next && next !== sp.display){
        sp.display = next; sp.autoName = true;
        const nameField = $("builderSpeciesList").querySelector(`input[data-idx="${idx}"][data-field="display"]`);
        if(nameField) nameField.value = next;
      }
    }
    const qField = $("builderSpeciesList").querySelector(`input[data-idx="${idx}"][data-field="charge"]`);
    if(qField && document.activeElement !== qField) qField.value = q;
    updateSpeciesChip(idx);
    syncSpeciesElemSelects();
    renderBuildDisplay();
  });
}
window.addEventListener("load", bindBuildDisplayClick);
/* Дублируем вызов на открытие конструктора: load мог пройти раньше, чем #buildDisplay попал
   в DOM (если разметка приходила асинхронно), и флаг не поставился. */
(function(){
  const ob = $("openBuilderBtn");
  if(ob) ob.addEventListener("click", ()=> setTimeout(bindBuildDisplayClick, 0));
})();
/* ---- ГОТОВЫЙ ЭЛЕМЕНТ В САМОЙ СТРОКЕ ЧАСТИЦЫ ----
   Список стоит там, где частицу правят, а не отдельной панелью выше: выбрал элемент — масса и
   формула встали сами, ничего не набирая руками. Значение <select> присваивается ПОСЛЕ вставки
   разметки (syncSpeciesElemSelects), а не атрибутом selected: список одинаков для всех строк и
   собирается один раз кэшем в periodic-table.js — иначе 118 вариантов пересобирались бы на
   каждую строку. Заодно в подсказку select уходит разбор выбранного элемента: масса, m/z при
   текущем заряде, есть ли изотопные данные. */
const SPECIES_ELEM_HINT = "Элемент из готового списка: подставит табличную массу и формулу";
function syncSpeciesElemSelects(){
  const host = $("builderSpeciesList");
  if(!host) return;
  Array.prototype.forEach.call(host.querySelectorAll('select[data-field="elem"]'), sel=>{
    const sp = builderState.species[+sel.dataset.idx];
    if(!sp) return;
    const sym = speciesElemSym(sp);
    sel.value = sym;
    const el = sym ? elementBySymbol(sym) : null;
    sel.title = el ? describeElement(el, sp.charge) : trb(SPECIES_ELEM_HINT);
  });
}
function renderBuilderSpecies(){
  /* --i: номер строки для лестницы появления (см. .bd-in в assets/css/styles.css): строки
     проявляются одна за другой, а не все разом. Дальше девятой задержку не наращиваем — при
     двадцати частицах последняя ждала бы полсекунды. */
  $("builderSpeciesList").innerHTML = builderState.species.map((sp,i)=>`
    <div class="species-row bd-in" style="--i:${Math.min(i, 9)}">
      <div class="select-wrap species-elem" style="flex:1; min-width:130px;">
        <select data-idx="${i}" data-field="elem" title="${bEsc(SPECIES_ELEM_HINT)}">
          <option value="">— свой состав —</option>${periodicOptionsHtml()}
        </select>
      </div>
      <input type="text" data-idx="${i}" data-field="display" value="${bEsc(sp.display)}" placeholder="Fe2+" style="flex:1; min-width:110px;" title="Название частицы">
      <input type="number" data-idx="${i}" data-field="mass" value="${sp.mass}" step="0.001" placeholder="масса" style="width:80px;" title="Масса (а.е.м.)">
      <input type="number" data-idx="${i}" data-field="charge" value="${sp.charge}" step="1" placeholder="заряд" style="width:80px;" title="Заряд (например: 2, -1, 0)">

      <div class="select-wrap" style="flex:1.2; min-width: 140px;">
        <select data-idx="${i}" data-field="role" aria-label="Роль частицы">
          <option value="reactant" ${sp.role==='reactant'?'selected':''}>Реагент (есть в начале)</option>
          <option value="intermediate" ${sp.role==='intermediate'?'selected':''}>Интермедиат (промежуточный)</option>
          <option value="product" ${sp.role==='product'?'selected':''}>Продукт (конечный)</option>
        </select>
      </div>

      <button class="mini-btn danger icon-only" data-action="remove-species" data-idx="${i}" title="Удалить частицу" style="padding: 7px 10px;"><svg class="btn-ico" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
      ${speciesChipHtml(sp, i)}
    </div>`).join("");
  syncSpeciesElemSelects();
  renderBuildDisplay();
}

function stoichRowTemplate(ri, side, si, st){
  return `<div class="stoich-row">
    <input type="number" min="1" step="1" value="${st.coeff}" data-raction="${ri}" data-side="${side}" data-sidx="${si}" data-field="coeff" style="width:60px;" title="Стехиометрический коэффициент (кол-во молекул)">
    <div class="select-wrap" style="flex:1;"><select data-raction="${ri}" data-side="${side}" data-sidx="${si}" data-field="sp" aria-label="${side==='reactants'?'Реагент':'Продукт'}">${speciesOptionsHtml(st.sp)}</select></div>
    <button class="mini-btn danger icon-only" data-action="remove-stoich" data-raction="${ri}" data-side="${side}" data-sidx="${si}" title="Убрать вещество из уравнения" style="padding: 7px 10px;"><svg class="btn-ico" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
  </div>`;
}

function renderBuilderReactions(){
  if(builderState.reactions.length===0){
    $("builderReactionsList").innerHTML = `<div class="group-desc" style="padding: 20px; text-align: center; border: 1px dashed var(--border); border-radius: 8px;">Пока нет ни одной реакции. Нажмите кнопку ниже, чтобы добавить первую.</div>`;
    renderBuildDisplay();
    return;
  }
  $("builderReactionsList").innerHTML = builderState.reactions.map((rxn,ri)=>`
    <div class="reaction-block bd-in" style="--i:${Math.min(ri, 9)}">
      <!-- Шапка карточки реакции -->
      <div class="reaction-block-header">
        <input type="text" data-raction="${ri}" data-field="label" aria-label="Название стадии" value="${bEsc(rxn.label)}" placeholder="Название стадии" style="flex:1; font-weight: 600;">
        <label style="font-size:12px; color:var(--text-dim); display:flex; align-items:center; gap:8px;">Скорость k =
          <input type="number" data-raction="${ri}" data-field="k" value="${rxn.k}" step="any" min="0" style="width:90px;" title="Константа скорости">
        </label>
        <label style="font-size:12px; color:var(--text-dim); display:flex; align-items:center; gap:8px;">Eₐ, кДж/моль =
          <input type="number" data-raction="${ri}" data-field="ea" value="${rxn.ea||0}" step="any" min="0" style="width:80px;" title="Энергия активации. 0 = скорость не зависит от температуры">
        </label>
        <button class="mini-btn danger icon-only" data-action="remove-reaction" data-raction="${ri}" title="Удалить всю реакцию целиком" style="padding: 7px 10px;"><svg class="btn-ico" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
      </div>

      <!-- Колонки с реагентами и продуктами -->
      <div class="modal-row" style="align-items: stretch;">
        <div class="stoich-col">
          <div class="stoich-col-title">Реагенты (левая часть)</div>
          <div>${rxn.reactants.map((st,si)=>stoichRowTemplate(ri,'reactants',si,st)).join("") || '<div class="group-desc" style="margin-bottom:8px;">Пусто</div>'}</div>
          <button class="mini-btn" data-action="add-stoich" data-raction="${ri}" data-side="reactants" style="align-self: flex-start;">+ реагент</button>
        </div>
        
        <div style="display:flex; align-items:center; color: var(--text-dim); font-size: 18px;">➔</div>

        <div class="stoich-col">
          <div class="stoich-col-title">Продукты (правая часть)</div>
          <div>${rxn.products.map((st,si)=>stoichRowTemplate(ri,'products',si,st)).join("") || '<div class="group-desc" style="margin-bottom:8px;">Пусто</div>'}</div>
          <button class="mini-btn" data-action="add-stoich" data-raction="${ri}" data-side="products" style="align-self: flex-start;">+ продукт</button>
        </div>
      </div>
    </div>`).join("");
  renderBuildDisplay();
}

/* Значение поля на момент получения фокуса больше не нужно: «было → стало» рассказывал журнал,
   которого нет. Дисплей показывает не путь, а состояние — и показывает его сразу на input. */
$("builderSpeciesList").addEventListener("input", e=>{
  const idx=e.target.dataset.idx, field=e.target.dataset.field;
  if(idx===undefined || !field) return;
  const sp = builderState.species[+idx];
  if(!sp) return;
  let val = e.target.value;
  if(field==="mass"||field==="charge") val = val===""? "" : +val;
  /* Подпись, выведенная из формулы, обязана следовать за зарядом: выбрал Fe, поставил заряд 2 —
     в поле должно стоять Fe²⁺, иначе на графиках останется «Fe» с чужой линией. Но следовать
     только пока подпись НЕ ТРОГАЛИ руками (см. autoName в applyElementToSpecies). Признак
     считается ДО присваивания: он смотрит на подпись, выведенную для ПРЕЖНЕГО заряда. */
  const wasAuto = !!sp.autoName || String(sp.display) === speciesAutoName(sp);
  if(field==="display") sp.autoName = false;
  sp[field] = val;
  let relabelled = false;
  if(field==="charge" && wasAuto && speciesFormulaSyms(sp).length){
    const next = speciesAutoName(sp);
    if(next && next !== sp.display){
      sp.display = next;
      sp.autoName = true;
      /* Поле названия правится напрямую, а не перерисовкой строки: перерисовка забрала бы фокус
         из поля заряда, в котором сейчас печатают. Программная запись value события input не
         поднимает, поэтому флаг autoName от неё не сбросится. */
      const box = e.target.closest(".species-row");
      const nameField = box ? box.querySelector('input[data-field="display"]') : null;
      if(nameField) nameField.value = next;
      relabelled = true;
    }
  }
  /* Чип пересчитывается НА МЕСТЕ. Перерисовать весь список нельзя: поле, в котором сейчас
     печатают, пересоздалось бы на каждом знаке — вместе с фокусом и позицией курсора. */
  updateSpeciesChip(+idx);
  if(field==="charge") syncSpeciesElemSelects();   // в подсказке элемента живёт m/z при этом заряде
  if(field==="display" || relabelled) renderBuilderReactions();
  else renderBuildDisplay();
});
$("builderSpeciesList").addEventListener("change", e=>{
  const idx=e.target.dataset.idx, field=e.target.dataset.field;
  if(idx===undefined || !field) return;
  const sp = builderState.species[+idx];
  if(!sp) return;
  if(field==="role"){
    sp.role = e.target.value;
    /* Роль решает, в какой колонке схемы окажется частица, поэтому уравнения перерисовываем:
       в их выпадающих списках подпись роли должна смениться сразу, вместе с дисплеем. */
    renderBuilderReactions();
  } else if(field==="elem"){
    applyElementToSpecies(sp, elementBySymbol(e.target.value));
    renderBuilderSpecies();
    renderBuilderReactions();
  }
});
$("builderSpeciesList").addEventListener("click", e=>{
  /* ВНИМАНИЕ: степпер заряда обрабатывается в bindBuildDisplayClick() на #buildDisplay.
     Здесь оставлена совместимая ветка qBtn — она НЕ вредна: клик по «−»/«+» в строке поля
     (если степпер когда-нибудь окажется и там) сработает, а клик по карточке дисплея
     обрабатывается отдельным слушателем на #buildDisplay. remove-species — ниже. */
  const qBtn = e.target.closest("button[data-qstep]");
  if(qBtn){
    e.preventDefault();
    const idx = +qBtn.dataset.idx, step = +qBtn.dataset.qstep;
    const sp = builderState.species[idx];
    if(!sp) return;
    let q = Math.round(+sp.charge || 0) + step;
    if(q > 3) q = -3;            // цикл: +3 → −3 (типичные заряды ионов в ОМС)
    if(q < -3) q = 3;
    sp.charge = q;
    /* autoName-подпись, выведенная из формулы, следует за зарядом (Fe → Fe²⁺); ручную подпись
       не трогаем — её ставил человек. */
    const wasAuto = !!sp.autoName || String(sp.display) === speciesAutoName(sp);
    if(wasAuto && speciesFormulaSyms(sp).length){
      const next = speciesAutoName(sp);
      if(next && next !== sp.display){
        sp.display = next; sp.autoName = true;
        const nameField = $("builderSpeciesList").querySelector(`input[data-idx="${idx}"][data-field="display"]`);
        if(nameField) nameField.value = next;
      }
    }
    /* Поле заряда в строке частицы — синхронизируем его с новым значением. */
    const qField = $("builderSpeciesList").querySelector(`input[data-idx="${idx}"][data-field="charge"]`);
    if(qField && document.activeElement !== qField) qField.value = q;
    /* Чип под полем и весь дисплей (карточка, уравнения, мини-спектр) — без перерисовки строки. */
    updateSpeciesChip(idx);
    syncSpeciesElemSelects();
    renderBuildDisplay();
    return;
  }
  if(e.target.dataset.action==="remove-species"){
    const sp = builderState.species[+e.target.dataset.idx];
    const removedId = sp.id;
    builderState.species.splice(+e.target.dataset.idx,1);
    /* Вместе с частицей уходят и строки уравнений, где она стояла. Молчать об этом нельзя:
       иначе стадия останется с пустой половиной, и человек узнает об этом только при сохранении.
       Дисплей скажет сразу — «нужны и реагенты, и продукты» появится в списке претензий. */
    builderState.reactions.forEach(rxn=>{
      rxn.reactants = rxn.reactants.filter(s=>s.sp!==removedId);
      rxn.products = rxn.products.filter(s=>s.sp!==removedId);
    });
    renderBuilderSpecies(); renderBuilderReactions();
  }
});
$("addSpeciesBtn").addEventListener("click", ()=>{
  const n = builderState.species.length+1;
  builderState.species.push({id:newSpeciesId(), display:trb("Частица")+n, mass:10, charge:0,
    role:"reactant", autoName:true});
  renderBuilderSpecies();
  renderBuilderReactions();
});

/* ---- УРАВНЕНИЕ СТАДИИ ТЕКСТОМ ----
   Уравнение собирается из подписей частиц — ровно тех, что стоят в полях, поэтому на дисплее
   видно именно то, что человек набрал, а не внутренние sp1/sp2. Коэффициент 1 не печатается:
   принято «A + B → C», а не «1 A + 1 B → 1 C». Пустая половина обозначается многоточием, чтобы
   строка не превращалась в «→ C» без объяснений. */
function equationText(rxn){
  const nameOf = id => { const sp = builderState.species.find(s=>s.id===id); return sp ? speciesLabel(sp) : "?"; };
  const side = list => (list||[]).map(st=> ((+st.coeff>1) ? st.coeff+" " : "") + nameOf(st.sp)).join(" + ");
  return (side(rxn.reactants) || "…") + " → " + (side(rxn.products) || "…");
}
/* Обработчик один — input. change отдельно не нужен: он приходил ради журнала «было → стало»,
   а дисплею нужно текущее состояние, и оно готово уже на первом нажатии клавиши. У <select>
   input приходит вместе с change, поэтому смена частицы в уравнении тоже здесь. */
$("builderReactionsList").addEventListener("input", e=>{
  const ri=e.target.dataset.raction; if(ri===undefined) return;
  const field=e.target.dataset.field, side=e.target.dataset.side, sidx=e.target.dataset.sidx;
  let val = e.target.value;
  if(field==="k") val = val===""? 0 : +val;
  if(field==="ea") val = val===""? 0 : +val;
  if(field==="coeff") val = val===""? 1 : +val;
  if(side!==undefined && sidx!==undefined) builderState.reactions[+ri][side][+sidx][field]=val;
  else builderState.reactions[+ri][field]=val;
  renderBuildDisplay();
});
$("builderReactionsList").addEventListener("click", e=>{
  const action = e.target.dataset.action;
  if(action==="remove-reaction"){
    builderState.reactions.splice(+e.target.dataset.raction,1);
    renderBuilderReactions();
  } else if(action==="add-stoich"){
    const ri=+e.target.dataset.raction, side=e.target.dataset.side;
    builderState.reactions[ri][side].push({sp: builderState.species[0]?.id||"", coeff:1});
    renderBuilderReactions();
  } else if(action==="remove-stoich"){
    const ri=+e.target.dataset.raction, side=e.target.dataset.side, sidx=+e.target.dataset.sidx;
    builderState.reactions[ri][side].splice(sidx,1);
    renderBuilderReactions();
  }
});
$("addReactionBtn").addEventListener("click", ()=>{
  if(builderState.species.length<2){
    $("builderError").textContent = trb("⚠ Сначала добавьте хотя бы 2 частицы.");
    return;
  }
  const a = builderState.species[0].id, b = builderState.species[1].id;
  /* ИСПРАВЛЕНО: литерал «реакция N» раньше не обёрнут в trb — при английском интерфейсе
     новая стадия получала русское имя. В resetBuilder (ниже) обёрнут, здесь — нет. */
  const rxn = {label: trb("реакция") + " " + (builderState.reactions.length+1), k:1.0,
    reactants:[{sp:a,coeff:1}], products:[{sp:b,coeff:1}]};
  builderState.reactions.push(rxn);
  renderBuilderReactions();
});

function resetBuilder(){
  builderState = {species:[], reactions:[], _counter:0};
  const idA = newSpeciesId(), idB = newSpeciesId(), idC = newSpeciesId();
  builderState.species = [
    {id:idA, display:"A", mass:50, charge:1, role:"reactant", autoName:true},
    {id:idB, display:"B", mass:50, charge:-1, role:"reactant", autoName:true},
    {id:idC, display:"C", mass:100, charge:0, role:"product", autoName:true}
  ];
  builderState.reactions = [
    {label:trb("реакция 1"), k:1.0, reactants:[{sp:idA,coeff:1},{sp:idB,coeff:1}], products:[{sp:idC,coeff:1}]}
  ];
  $("b_name").value = trb("Моя система");
  setBuilderDesc("");
  $("b_tmax").value = 0.05;
  $("b_temperature").value = 298;
  $("b_pressureExp").value = -5;
  $("builderError").textContent = "";
  renderBuilderSpecies();
  renderBuilderReactions();
}
let editingKey = null; // если не null — конструктор редактирует существующую сохранённую систему, а не создаёт новую

function loadSystemIntoBuilder(key){
  const sys = REACTION_DB[key];
  builderState = {species:[], reactions:[], _counter:0};
  builderState.species = Object.entries(sys.species).map(([id,s])=>({
    id, display:s.display, mass:s.mass, charge:s.charge, role:s.role,
    /* Формула переносится в конструктор и обратно. Без неё правка сохранённой системы тихо
       стирала бы изотопную картину: ядро (isotopePattern в src/core/engine.js) собирает линии
       по составу, и частица с массой 55,845 без formula даёт одну линию вместо пяти. */
    formula: s.formula,
    /* ИСПРАВЛЕНО: ionization_efficiency раньше НЕ переносился в конструктор, а при сохранении
       молча переписывался на 0,2 для нейтралов. Так редактирование любой системы с осмысленным
       значением (например, ЕИ-источник, где эффективность 0) сносило [M+H]⁺-линии или,
       наоборот, рисовало их там, где их быть не должно. Теперь значение переносится и
       сохраняется как есть; у новых нейтралов по-прежнему 0,2 по умолчанию. */
    ionization_efficiency: s.ionization_efficiency
  }));
  syncSpeciesCounter();   // иначе следующая добавленная частица затрёт первую (см. newSpeciesId)
  builderState.reactions = sys.reactions.map(rxn=>({
    label:rxn.label, k:rxn.k, ea:rxn.ea||0,
    reactants:Object.entries(rxn.reactants).map(([sp,coeff])=>({sp,coeff})),
    products:Object.entries(rxn.products).map(([sp,coeff])=>({sp,coeff}))
  }));
  $("b_name").value = sys.name;
  setBuilderDesc(sys.description || "");
  $("b_tmax").value = sys.t_max_default;
  $("b_temperature").value = sys.t_default || 298;
  $("b_pressureExp").value = sys.p_default ? Math.log10(sys.p_default) : -5;
  $("builderError").textContent = "";
  renderBuilderSpecies();
  renderBuilderReactions();
}

/* ---------------------- описание системы ----------------------
   Раньше описание было однострочным <input> в общей строке полей: 2000 символов в нём
   прокручивались по одному ряду букв, прочитать и поправить текст было нельзя, а само поле
   растягивало строку и ломало её раскладку. Теперь это отдельный свёрнутый блок с textarea.
   maxlength у textarea обрезает и набор, и вставку из буфера, поэтому лимит невозможно
   обойти; счётчик рядом показывает, сколько уже набрано, чтобы предел не был неожиданностью. */
const DESC_LIMIT = 2000;
function updateDescCount(){
  const n = $("b_desc").value.length;
  const box = $("b_descCount").parentElement;
  $("b_descCount").textContent = n;
  box.classList.toggle("near-limit", n >= DESC_LIMIT*0.9 && n < DESC_LIMIT);
  box.classList.toggle("at-limit", n >= DESC_LIMIT);
}
function setDescOpen(open){
  $("b_descBody").hidden = !open;
  $("b_descToggle").setAttribute("aria-expanded", open ? "true" : "false");
  /* ИСПРАВЛЕНО: текст кнопки «Скрыть описание» / «Добавить описание» обёрнут в trb —
     раньше при английском интерфейсе надпись оставалась русской до срабатывания
     MutationObserver. */
  $("b_descToggleText").textContent = trb(open ? "Скрыть описание" : "Добавить описание");
  $("b_descToggle").querySelector(".desc-toggle-sign").textContent = open ? "−" : "+";
}
/* Блок раскрывается сам, если описание непустое: при редактировании системы текст иначе
   остался бы спрятан за кнопкой «Добавить описание» — и его правили бы вслепую, а то и
   решили бы, что описание потерялось. */
function setBuilderDesc(text){
  $("b_desc").value = text || "";
  updateDescCount();
  setDescOpen(!!(text && text.trim()));
}
$("b_descToggle").addEventListener("click", ()=>{
  const open = $("b_descBody").hidden;   // блок был скрыт → сейчас раскрываем
  setDescOpen(open);
  if(open) $("b_desc").focus();
});
$("b_desc").addEventListener("input", updateDescCount);

/* ---------------------- ГОТОВЫЙ СПИСОК ЭЛЕМЕНТОВ ----------------------
   Ручной ввод массы — главный источник тихих ошибок: 55,8 вместо 55,845 уводит линию в спектре
   на 0,045 а.е.м., а без поля formula ядро не знает, из чего частица собрана, и рисует ОДНУ
   линию вместо изотопной картины (isotopePattern в src/core/engine.js). Поэтому элемент берётся
   из готового списка, и список стоит в двух местах: у кнопки добавления (#b_elementPick) —
   там частица появляется сразу готовой; и первой колонкой в строке частицы — уже добавленной
   частице можно назначить элемент, не набирая массу заново.

   Сетки на 118 клеток с поиском, полем заряда и подсказкой под ней здесь больше нет: в
   конструкторе нужен не атлас химии, а способ не набирать массу руками. Своё поле заряда у
   списка тоже лишнее — заряд правится в строке частицы, где рядом стоят масса и m/z.

   Что делает выбор элемента: ставит табличную массу и формулу {Символ: 1}. Заряд не трогается —
   у стоящей частицы его выставили осознанно, у новой он ноль. Подпись переписывается только
   если она пустая или автоматическая (совпадает с формулой прежнего состава): набранное руками
   «катион железа» затирать нельзя. */
function speciesAutoName(sp){
  return (sp && sp.formula) ? formulaLabel(sp.formula, Math.round(+sp.charge || 0)) : "";
}
function applyElementToSpecies(sp, el){
  if(!sp) return;
  const name = String(sp.display == null ? "" : sp.display);
  /* autoName — признак «имя поставила программа, а не человек»: он стоит у частицы-примера
     (A, B, C), у «Частица3» с кнопки добавления и у подписи, выведенной из формулы. Сравнения
     строк для этого не хватает: «Частица3» не совпадает ни с чем, а переписать её при выборе
     элемента надо — иначе на графиках останется «Частица3» вместо Fe. Флаг снимается, как только
     в поле названия что-нибудь напечатали: набранное руками «катион железа» затирать нельзя. */
  const auto = !!sp.autoName || !name.trim() || name === speciesAutoName(sp);
  /* «Свой состав»: снимается только формула. Масса и подпись остаются — дальше их набирают
     руками, и стирать уже введённое было бы потерей работы, а не подсказкой. */
  if(!el){ delete sp.formula; return; }
  sp.formula = {[el.sym]: 1};
  sp.mass = el.mass;
  if(auto){ sp.display = speciesAutoName(sp); sp.autoName = true; }
}
/* Добавление частицы выбором из списка у кнопки. Заряд ноль: у нейтрального атома линии в
   спектре нет вовсе, и дисплей об этом сразу пишет — заряд ставят в строке частицы, там же
   мгновенно появляется m/z. */
function addSpeciesFromElement(el){
  if(!el) return;
  const display = formulaLabel({[el.sym]: 1}, 0);
  /* Подписи частиц обязаны быть разными: species сохраняется объектом, и вторая «Fe» не дала
     бы ошибки — она бы молча вытеснила первую. Проверяем до добавления, а не при сохранении. */
  if(builderState.species.some(sp=> String(sp.display).trim() === display)){
    showToast("Такая частица уже есть в списке", "error");
    return;
  }
  builderState.species.push({id:newSpeciesId(), display, mass:el.mass, charge:0,
    role:"reactant", formula:{[el.sym]: 1}, autoName:true});
  renderBuilderSpecies();
  renderBuilderReactions();
}
/* Список у кнопки добавления. Первая строка — приглашение: без неё список показывал бы водород
   как уже выбранный, хотя ничего не выбрано. Сама разметка вариантов приходит готовой строкой из
   src/ui/periodic-table.js (periodicOptionsHtml) — там она кэширована по языку, поэтому
   пересборка при каждом открытии окна ничего не стоит. */
const ELEM_PICK_FIRST = "— выберите элемент —";
function ensureElementPick(){
  const box = $("b_elementPick");
  if(!box) return;
  box.innerHTML = `<option value="">${bEsc(trb(ELEM_PICK_FIRST))}</option>` + periodicOptionsHtml();
  box.value = "";
}
/* Выбор в списке ВСЕГДА возвращается к приглашению: иначе второй раз тот же элемент выбрать
   нельзя — браузер не считает это изменением и change не пришлёт, а человек будет щёлкать по
   «Fe» и не понимать, почему вторая частица не появляется. */
$("b_elementPick").addEventListener("change", e=>{
  const el = elementBySymbol(e.target.value);
  e.target.value = "";
  addSpeciesFromElement(el);
});
/* Смена языка. Подписи вариантов и групп собраны в коде из данных таблицы, а переводчик страницы
   их не тронет: строку, набранную ПРИ английском языке, он в свои записи не берёт (переводить
   там нечего), и при возврате на русский она осталась бы английской навсегда. Поэтому списки
   пересобираются здесь целиком — вместе со строками частиц, уравнениями и дисплеем.
   Кэш вариантов сбрасывает сам src/ui/periodic-table.js по этому же событию, и его обработчик
   стоит раньше нашего (файл подключён выше), поэтому строка приходит уже на новом языке. */
if(typeof window.addEventListener === "function")
  window.addEventListener("i18n:changed", ()=>{
    ensureElementPick();
    renderBuilderSpecies();
    renderBuilderReactions();
  });

// Конструктор занимает отдельное окно. Tab и Shift+Tab обходят только доступные поля.
let systemDialogOpener = null;
function openSystemDialog(){
  const overlay = $("builderOverlay");
  systemDialogOpener = document.activeElement;
  overlay.classList.add("open");
  overlay.scrollTop = 0;
  document.querySelector(".app").inert = true;
  $("closeBuilderBtn").focus({preventScroll:true});
}
function closeSystemDialog(){
  $("builderOverlay").classList.remove("open");
  document.querySelector(".app").inert = false;
  const opener = systemDialogOpener?.isConnected ? systemDialogOpener : $("openBuilderBtn");
  systemDialogOpener = null;
  opener.focus({preventScroll:true});
}
$("builderOverlay").addEventListener("keydown",e=>{
  if(e.defaultPrevented || $("confirmOverlay")?.classList.contains("open"))return;
  if(e.key==="Escape"){
    e.preventDefault();
    closeSystemDialog();
    return;
  }
  if(e.key!=="Tab")return;
  const focusable = [...e.currentTarget.querySelectorAll("button,input,select,textarea,a[href],[tabindex]")]
    .filter(el=>!el.disabled && el.tabIndex>=0 && el.getClientRects().length && !el.closest("[inert]"));
  const first=focusable[0], last=focusable.at(-1);
  if(e.shiftKey && e.target===first){e.preventDefault();last.focus();}
  if(!e.shiftKey && e.target===last){e.preventDefault();first.focus();}
});

$("openBuilderBtn").addEventListener("click", ()=>{
  editingKey = null;
  $("createSystemBtn").textContent = trb("💾 Сохранить систему в базу данных");
  ensureElementPick();   // список элементов собирается из кэшированной строки — можно при каждом открытии
  resetBuilder();
  openSystemDialog();
});
$("editSystemBtn").addEventListener("click", ()=>{
  if(!currentKey || !currentKey.startsWith("custom_")) return;
  editingKey = currentKey;
  $("createSystemBtn").textContent = trb("💾 Сохранить изменения");
  ensureElementPick();
  loadSystemIntoBuilder(currentKey);
  openSystemDialog();
});
$("closeBuilderBtn").addEventListener("click", closeSystemDialog);

/* ---- ПРОВЕРКА ПЕРЕД СОХРАНЕНИЕМ ----
   Одна строка вместо прежнего перебора на сорок. Правила переехали в src/ui/builder-check.js и
   работают живьём: дисплей печатает ВЕСЬ список претензий по ходу сборки, а кнопке остаётся
   первая ошибка — ровно тот текст, что она выдавала раньше, потому что порядок правил в
   builderIssues повторяет порядок этого перебора (об этом отдельный комментарий в самом
   builder-check.js). Держать те же условия в двух местах нельзя: разошлись бы — и дисплей
   говорил бы «можно сохранять» на системе, которую кнопка не сохраняет.
   Предупреждения (масса расходится с табличной, частица никуда не входит) сохранение не срывают
   и сюда не попадают. */
function validateBuilder(){ return builderFirstError(builderState); }

$("createSystemBtn").addEventListener("click", ()=>{
  const err = validateBuilder();
  if(err){
    /* Строка ошибки не появляется молча: анимация перезапускается снятием и повторной установкой
       класса (между ними чтение offsetWidth — принудительный пересчёт раскладки, иначе браузер
       сольёт два изменения в одно и повтора не будет). Без этого повторное нажатие с той же
       ошибкой не давало бы никакого отклика — текст-то уже стоит на месте. */
    const box = $("builderError");
    box.textContent = "⚠ "+err;
    box.classList.remove("bd-shake");
    void box.offsetWidth;
    box.classList.add("bd-shake");
    return;
  }
  const dbKey = editingKey || ("custom_"+Date.now());
  const speciesObj = {};
  builderState.species.forEach(sp=>{
    speciesObj[sp.id] = {display:sp.display, mass:sp.mass, charge:sp.charge, role:sp.role,
      /* Формула уезжает в базу вместе с частицей: по ней ядро строит изотопную картину линии
         (isotopePattern). У частиц, набранных руками, её нет — тогда в спектре одна линия,
         и это правильно: состав неизвестен. Записанная масса при этом всегда остаётся
         положением линии, формула лишь раскладывает её на изотопы. */
      formula: sp.formula,
      /* ИСПРАВЛЕНО: сохраняем ionization_efficiency как есть, если он задан — иначе
         нейтральным (charge===0) частицам ставим 0,2 по умолчанию (ESI-протонирование),
         заряженным — undefined (они уже ионы, источнику ионизировать их не надо).
         Прежний код молча переписывал любое сохранённое значение на 0,2 — см. load. */
      ionization_efficiency: sp.ionization_efficiency !== undefined
        ? sp.ionization_efficiency
        : (sp.charge===0 ? 0.2 : undefined)};
  });
  const reactions = builderState.reactions.map(rxn=>({
    reactants: Object.fromEntries(rxn.reactants.map(s=>[s.sp,s.coeff])),
    products: Object.fromEntries(rxn.products.map(s=>[s.sp,s.coeff])),
    k: rxn.k, ea: +rxn.ea||0, label: rxn.label
  }));
  const defaultInit = {};
  builderState.species.filter(sp=>sp.role==="reactant").forEach(sp=> defaultInit[sp.id]=1.0);

  /* Числа «по умолчанию» зажимаем ЗДЕСЬ, при сохранении: атрибуты min/max у числового поля
     ввод не ограничивают (они лишь помечают поле невалидным), а эти три величины уезжают
     прямо в ползунки сайдбара. Отрицательное или нулевое время реакции обессмыслило бы
     интегрирование (шаг dt = t_max/1200), а фактически применённое значение пользователь
     увидит в тех же полях — записываем зажатое обратно. */
  const tMaxDefault = Math.min(600, Math.max(0.001, +$("b_tmax").value || 0.05));
  const tDefault = Math.min(420, Math.max(250, +$("b_temperature").value || 298));
  const pExpDefault = Math.min(-2, Math.max(-7, +$("b_pressureExp").value || -5));
  $("b_tmax").value = tMaxDefault;
  $("b_temperature").value = tDefault;
  $("b_pressureExp").value = pExpDefault;

  const newSystem = {
    name: $("b_name").value || trb("Моя система"),
    /* Служебной приписки « (сохранена локально)» здесь больше нет: описание — это текст
       пользователя, и приписка в нём и хранилась (уезжала в localStorage), и лишний раз
       занимала строку в сайдбаре. Что система своя, и без того видно по кнопке
       «Редактировать текущую систему» и по списку сохранённых систем. */
    /* ИСПРАВЛЕНО: литерал «Пользовательская система» теперь обёрнут в trb — раньше при
       английском интерфейсе в базу записывалась русская строка-заглушка. */
    description: $("b_desc").value.trim() || trb("Пользовательская система"),
    species: speciesObj,
    reactions,
    default_init: defaultInit,
    t_max_default: tMaxDefault,
    t_default: tDefault,
    p_default: Math.pow(10, pExpDefault)
  };

  REACTION_DB[dbKey] = newSystem;
  
  const customEntries = {};
  Object.keys(REACTION_DB).forEach(k => {
    if(k.startsWith("custom_")) customEntries[k] = REACTION_DB[k];
  });
  try {
    localStorage.setItem("reactor_custom_db", JSON.stringify(customEntries));
    showToast(editingKey ? "Изменения сохранены" : "Система сохранена в локальную базу данных");
  } catch(e) {
    console.error("Ошибка сохранения в localStorage", e);
    showToast("Не удалось сохранить (проверьте настройки браузера)", "error");
  }

  populateReactionSelect();
  $("reactionSet").value = dbKey;
  buildSidebarForSystem(dbKey);
  run();
  editingKey = null;
  $("createSystemBtn").textContent = trb("💾 Сохранить систему в базу данных");
  closeSystemDialog();
  $("builderError").textContent = "";
});

$("runBtn").addEventListener("click", ()=>{
  window.__qxRunUntil = performance.now() + 15000;   /* 1.41: насосы и вентилятор 3D-сцены работают 15 с после запуска */
  $("runBtn").classList.remove("launching");
  void $("runBtn").offsetWidth;
  $("runBtn").classList.add("launching");
  run();
});

/* Переключатель вкладок жил здесь, последним оператором файла, и это была ошибка компоновки:
   любой сбой выше (не нашёлся id, опечатка в имени функции, совпадение имени const с другим
   файлом в собранном dist) обрывал файл ДО этих строк — и вся навигация по приложению
   умирала молча, при формально целой разметке. Теперь он в src/ui/tabs.js, подключается
   первым и не зависит ни от чего, кроме DOM. Сюда не возвращать. */

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/reaction-builder.js");
