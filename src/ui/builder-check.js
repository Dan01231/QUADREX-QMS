/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ======================================================================
   ПОЧЕМУ РЕАКЦИЯ НЕВОЗМОЖНА
   ----------------------------------------------------------------------
   Проверка собранной системы жила внутри кнопки «Сохранить»: молчала до самого нажатия, а
   потом выдавала ОДНУ первую претензию и снова замолкала. Пока систему собирали, человек не
   знал ни того, что заряд у стадии не сходится, ни того, что частица расходуется, но ничем
   не создаётся, — узнавал в конце и по одной претензии за нажатие.
   Здесь те же правила вынесены из разметки и отвечают СПИСКОМ: ошибки (система не сохранится)
   и предупреждения (сохранится, но посчитает не то, что ждут). Дисплей конструктора показывает
   список живьём, кнопка сохранения берёт из него первую ошибку.

   ПОРЯДОК ПРАВИЛ — ЧАСТЬ ДОГОВОРА. Первая ошибка списка обязана совпадать с той единственной
   претензией, которую кнопка выдавала раньше: тексты уже переведены и привязаны к своим
   случаям, а смена порядка молча подставила бы одно сообщение вместо другого. Поэтому сначала
   идут все проверки частиц в прежнем порядке, затем стадии — по порядку стадий, внутри стадии
   тоже в прежнем. Предупреждения дописываются в конец и на «первую ошибку» не влияют.

   Файл не знает ни про document, ни про $(): на входе состояние конструктора, на выходе массив.
   Поэтому его целиком проверяют тесты (раздел 17) без всякого браузера.
   ====================================================================== */

/* Расхождение массы с табличной — предупреждение, а не ошибка: система с массой 55,8 вместо
   55,845 честно посчитается, просто линия в спектре встанет на 0,045 а.е.м. левее. Отсюда и
   допуск: 0,05 прощает округление до одной десятой (55,8 против 55,845 — это 0,045), но не
   прощает «55» вместо «55,845». Относительная часть нужна молекулам: у C₆₀ (720,66) шестой
   знак табличной массы складывается шестьдесят раз, и абсолютные 0,05 там уже придирка. */
const BUILDER_MASS_TOL_ABS = 0.05;
const BUILDER_MASS_TOL_REL = 1e-4;

/* Тексты ошибок — ровно те, что кнопка «Сохранить» выдавала прежде. Переписывать их нельзя:
   каждый уже лежит в словарях (src/ui/i18n-extra2.js, src/ui/i18n-docs.js), и любая правка
   символа оставила бы сообщение русским при английском интерфейсе. */
const BUILDER_ISSUE_RU = {
  few_species:  "Нужно минимум 2 частицы.",
  empty_name:   "У всех частиц должно быть непустое название.",
  dup_name:     "Названия частиц должны быть разными.",
  angle_name:   "В названиях частиц и стадий нельзя использовать символы < и > — они ломают подписи.",
  dup_id:       "Внутренние идентификаторы частиц совпали — закройте конструктор, откройте систему заново и повторите правку.",
  bad_mass:     "У всех частиц должна быть указана масса больше нуля.",
  bad_charge:   "У всех частиц должен быть указан заряд (0, если частица нейтральна).",
  no_reactant:  "Хотя бы одна частица должна быть реагентом: с нулевых концентраций реакция не пойдёт.",
  no_reactions: "Нужна хотя бы одна реакция."
};

/* Претензия к стадии печатается как «Реакция "<название>"» плюс хвост. Название набирает
   пользователь, в словарь оно попасть не может — поэтому голова и хвост переводятся по
   отдельности, а название проходит между ними как есть. Это тот же приём, которым переключатель
   языка обходится с числами внутри фразы.
   %1 и %2 в балансе заряда — суммы слева и справа. Переводчик режет строку по знакомым
   фрагментам («…(реагенты=», «, продукты=», «). Проверьте заряды частиц.»), поэтому шаблон
   переводится целиком, а числа подставляются уже в переведённый хвост. */
const BUILDER_STAGE_RU = {
  empty_side:        "\": нужны и реагенты, и продукты.",
  no_species_in_row: "\": для каждой строки нужно выбрать частицу из списка.",
  bad_coeff:         "\": стехиометрический коэффициент должен быть целым числом от 1.",
  charge_broken:     "\": заряд не сохраняется (реагенты=%1, продукты=%2). Проверьте заряды частиц.",
  bad_k:             "\": константа скорости должна быть положительным числом."
};

/* Предупреждения печатаются как «<имена частиц> — <фраза>»: имена снаружи словаря, фраза внутри.
   Тире добавляет сборщик текста, поэтому в словаре лежит чистая фраза — иначе ключ не совпал бы. */
const BUILDER_WARN_RU = {
  mass_broken: "масса расходится с табличной",
  dead_end:    "расходуется в реакции, но ничем не создаётся и в начале отсутствует: концентрация останется нулевой, и стадия не пойдёт. Поставьте роль «Реагент (есть в начале)» или добавьте реакцию, где эта частица — продукт.",
  idle:        "не участвует ни в одной стадии: концентрация не изменится, на графике будет прямая."
};

function bcTr(t){ return (typeof window !== "undefined" && window.I18N) ? window.I18N.t(t) : t; }
/* Суммы зарядов печатаются ровно так, как их печатал шаблон строки: целое остаётся целым,
   дробное — дробным. Своего форматирования здесь быть не должно, иначе текст ошибки перестанет
   совпадать с прежним и потеряет перевод. */
function bcNum(n){ return String(n); }
function bcSpeciesById(state, id){
  const list = (state && state.species) || [];
  for(let i = 0; i < list.length; i++) if(list[i].id === id) return list[i];
  return null;
}

/* Масса по формуле: сумма табличных масс всех атомов. Раньше сверка брала ПЕРВЫЙ символ формулы
   и сравнивала с ним всю массу частицы — для одноатомной Fe⁺ это верно, а для CH₃COOH (60,05)
   сравнивалось с углеродом (12,011), и предупреждение о расхождении вылезало на совершенно
   правильной частице. Незнакомый символ обнуляет всю сверку: посчитать сумму нельзя, а
   сравнивать с половиной формулы — хуже, чем не сравнивать. */
function builderFormulaMass(formula){
  if(!formula || typeof formula !== "object") return null;
  if(typeof elementBySymbol !== "function") return null;
  const syms = Object.keys(formula);
  if(!syms.length) return null;
  let sum = 0;
  for(const sym of syms){
    const el = elementBySymbol(sym);
    const n = +formula[sym];
    if(!el || !isFinite(n) || n <= 0) return null;
    sum += el.mass * n;
  }
  return sum;
}
function builderMassMismatch(sp){
  const want = builderFormulaMass(sp && sp.formula);
  const have = +(sp && sp.mass);
  if(want === null || !isFinite(have)) return null;
  const tol = Math.max(BUILDER_MASS_TOL_ABS, BUILDER_MASS_TOL_REL * want);
  return Math.abs(have - want) > tol ? want : null;
}

/* Баланс заряда стадии. Суммы считаются по СЫРЫМ полям, без округления: сохранение сорвётся
   именно на них, и дисплей обязан показывать ту же арифметику, иначе получилось бы «на дисплее
   сходится, а сохранить нельзя». Пустое поле заряда даёт ноль тем же путём, что и прежде. */
function builderStageCharge(state, rxn){
  const chargeOf = id => { const sp = bcSpeciesById(state, id); return sp ? sp.charge : 0; };
  const sum = list => (list || []).reduce((s, st)=> s + chargeOf(st.sp) * st.coeff, 0);
  const left = sum(rxn && rxn.reactants), right = sum(rxn && rxn.products);
  return {left, right, ok: left === right};
}

/* ---- ВЕСЬ СПИСОК ПРЕТЕНЗИЙ ----
   Замечание: {level:"error"|"warn", code, stage:true|false, ri, label, left, right, names}.
   Код нужен дисплею (по нему подсвечиваются виноватые строки и выбирается цвет), names — список
   подписей частиц, к которым замечание относится. Текст собирается отдельно (builderIssueText):
   разметка хранит не строку, а причину, поэтому переключение языка ничего не ломает. */
function builderIssues(state){
  const out = [];
  const species = (state && state.species) || [];
  const reactions = (state && state.reactions) || [];
  const label = sp => String(sp && sp.display != null ? sp.display : "");
  const err = (code, names) => out.push({level:"error", code, stage:false, names: names || []});

  if(species.length < 2) err("few_species");
  const names = species.map(sp=> label(sp).trim());
  if(names.some(n=> !n)) err("empty_name");
  /* Подпись — это ключ, по которому частицу узнают графики, спектр и легенда, а в сохранённой
     системе одноимённых частиц просто не может быть двух. */
  const seen = Object.create(null), dupNames = [];
  names.forEach(n=>{ if(n && seen[n]) dupNames.push(n); else seen[n] = true; });
  if(new Set(names).size !== names.length) err("dup_name", dupNames);
  /* Угловые скобки в подписи создали бы теги там, где подпись подставляется в разметку, —
     подпись бы просто исчезла. В химических формулах их не бывает, проще запретить. */
  const angle = names.filter(n=> /[<>]/.test(n));
  if(angle.length || reactions.some(r=> /[<>]/.test((r && r.label) || "")))
    err("angle_name", angle);
  const ids = species.map(sp=> sp.id);
  if(new Set(ids).size !== ids.length) err("dup_id");
  const badMass = species.filter(sp=> sp.mass === "" || isNaN(sp.mass) || sp.mass <= 0);
  if(badMass.length) err("bad_mass", badMass.map(label));
  const badCharge = species.filter(sp=> sp.charge === "" || isNaN(sp.charge));
  if(badCharge.length) err("bad_charge", badCharge.map(label));
  /* Начальную концентрацию (default_init) получают только реагенты. Система без единого
     реагента стартует с нулей: расчёт даёт плоские нули, а схема — пустую колонку слева. */
  if(!species.some(sp=> sp.role === "reactant")) err("no_reactant");
  if(reactions.length < 1) err("no_reactions");

  /* Стадии. Внутри стадии порядок тот же, что был у кнопки сохранения, и это важнее удобства:
     по нему выбирается ЕДИНСТВЕННОЕ сообщение, которое человек увидит на кнопке. */
  const badCoeff = st => !Number.isInteger(st.coeff) || st.coeff < 1;
  reactions.forEach((rxn, ri)=>{
    const R = (rxn && rxn.reactants) || [], P = (rxn && rxn.products) || [];
    const name = String((rxn && rxn.label) != null ? rxn.label : "");
    const st = (code, extra) => out.push(Object.assign({level:"error", code, stage:true, ri, label:name, names:[]}, extra || {}));
    if(R.length === 0 || P.length === 0) st("empty_side");
    if(R.some(s=> !s.sp) || P.some(s=> !s.sp)) st("no_species_in_row");
    if(R.some(badCoeff) || P.some(badCoeff)) st("bad_coeff");
    const q = builderStageCharge(state, rxn);
    if(!q.ok) st("charge_broken", {left:q.left, right:q.right});
    if(!(rxn && rxn.k > 0)) st("bad_k");
  });

  /* Предупреждения. Система с ними сохранится и посчитается — просто посчитает не то, чего
     ждут: линия встанет не на своё место, стадия не пойдёт с нулевой концентрации, частица
     останется прямой линией на графике. Поэтому они и не ошибки, но молчать о них нельзя. */
  const consumed = Object.create(null), produced = Object.create(null);
  reactions.forEach(rxn=>{
    ((rxn && rxn.reactants) || []).forEach(s=>{ if(s.sp) consumed[s.sp] = true; });
    ((rxn && rxn.products)  || []).forEach(s=>{ if(s.sp) produced[s.sp] = true; });
  });
  const warn = (code, list) => { if(list.length) out.push({level:"warn", code, stage:false, names:list}); };
  warn("mass_broken", species.filter(sp=> builderMassMismatch(sp) !== null).map(label));
  warn("dead_end", species.filter(sp=> consumed[sp.id] && sp.role !== "reactant" && !produced[sp.id]).map(label));
  /* Пока нет ни одной стадии, «не участвует» верно для всех частиц и ничего не сообщает:
     об этом уже сказала ошибка «Нужна хотя бы одна реакция». */
  if(reactions.length) warn("idle", species.filter(sp=> !consumed[sp.id] && !produced[sp.id]).map(label));
  return out;
}

/* Текст замечания. Собирается КАЖДЫЙ раз заново, а не хранится в замечании: переключение языка
   при открытом конструкторе просто пересобирает дисплей, и строка выходит на нужном языке. */
function builderIssueText(it){
  if(!it) return "";
  if(it.stage){
    let tail = bcTr(BUILDER_STAGE_RU[it.code] || "");
    if(it.code === "charge_broken")
      tail = tail.replace("%1", bcNum(it.left)).replace("%2", bcNum(it.right));
    return bcTr("Реакция \"") + it.label + tail;
  }
  if(it.level === "warn")
    return (it.names || []).join(", ") + " — " + bcTr(BUILDER_WARN_RU[it.code] || it.code);
  return bcTr(BUILDER_ISSUE_RU[it.code] || it.code);
}
/* То самое единственное сообщение, которым кнопка «Сохранить» отвечала прежде: первая ошибка
   списка. Предупреждения сохранение не срывают и сюда не попадают. */
function builderFirstError(state){
  const bad = builderIssues(state).find(it=> it.level === "error");
  return bad ? builderIssueText(bad) : null;
}

/* Файл живёт и вне браузера: его целиком исполняют тесты, где window нет вовсе. */
if(typeof window !== "undefined")
  window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/builder-check.js");
