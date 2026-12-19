/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ======================================================================
   ГОТОВЫЕ ЭЛЕМЕНТЫ ДЛЯ КОНСТРУКТОРА РЕАКЦИИ (фаза 28)
   ----------------------------------------------------------------------
   Зачем модуль. В конструкторе своей системы частицу заводили вручную: имя, масса, заряд.
   Масса при этом набивалась по памяти или из внешней таблицы, и любая опечатка в третьем знаке
   уезжала прямо в m/z — прибор считает m/z = m/|z|, то есть врёт ровно на столько же.
   Здесь лежит справочник, из которого частица берётся готовой: символ, масса IUPAC и формула
   {Символ: 1}. Формула важнее массы: только по ней engine.js строит изотопную картину
   (isotopePattern), поэтому частицы «из таблицы» дают в спектре не одну линию, а настоящий
   изотопный набор — как Cl⁺ с двумя линиями 35 и 37.

   Массы. Стандартные атомные массы IUPAC (округление до 3–5 значащих знаков после запятой,
   как принято в таблице). У элементов без стабильных нуклидов стандартной атомной массы
   НЕ СУЩЕСТВУЕТ: там стоит массовое число самого долгоживущего изотопа целым числом
   (Tc 98, Pm 145, Po 209, все элементы от Fr 223 и выше). Это не опечатка и не небрежность:
   такое же целое число печатают в таблицах в квадратных скобках.

   Модуль не трогает DOM вообще: он отдаёт данные и готовые строки разметки, а вставляет их
   src/ui/reaction-builder.js. Поэтому файл целиком исполняется в песочнице node-тестов
   (tests/run-tests.mjs), где document не существует.
   ====================================================================== */
const PERIODIC_ELEMENTS = [
  {z:1,   sym:"H",  mass:1.008,   ru:"водород",    en:"hydrogen"},
  {z:2,   sym:"He", mass:4.0026,  ru:"гелий",      en:"helium"},
  {z:3,   sym:"Li", mass:6.94,    ru:"литий",      en:"lithium"},
  {z:4,   sym:"Be", mass:9.0122,  ru:"бериллий",   en:"beryllium"},
  {z:5,   sym:"B",  mass:10.81,   ru:"бор",        en:"boron"},
  {z:6,   sym:"C",  mass:12.011,  ru:"углерод",    en:"carbon"},
  {z:7,   sym:"N",  mass:14.007,  ru:"азот",       en:"nitrogen"},
  {z:8,   sym:"O",  mass:15.999,  ru:"кислород",   en:"oxygen"},
  {z:9,   sym:"F",  mass:18.998,  ru:"фтор",       en:"fluorine"},
  {z:10,  sym:"Ne", mass:20.180,  ru:"неон",       en:"neon"},
  {z:11,  sym:"Na", mass:22.990,  ru:"натрий",     en:"sodium"},
  {z:12,  sym:"Mg", mass:24.305,  ru:"магний",     en:"magnesium"},
  {z:13,  sym:"Al", mass:26.982,  ru:"алюминий",   en:"aluminium"},
  {z:14,  sym:"Si", mass:28.085,  ru:"кремний",    en:"silicon"},
  {z:15,  sym:"P",  mass:30.974,  ru:"фосфор",     en:"phosphorus"},
  {z:16,  sym:"S",  mass:32.06,   ru:"сера",       en:"sulfur"},
  {z:17,  sym:"Cl", mass:35.45,   ru:"хлор",       en:"chlorine"},
  {z:18,  sym:"Ar", mass:39.95,   ru:"аргон",      en:"argon"},
  {z:19,  sym:"K",  mass:39.098,  ru:"калий",      en:"potassium"},
  {z:20,  sym:"Ca", mass:40.078,  ru:"кальций",    en:"calcium"},
  {z:21,  sym:"Sc", mass:44.956,  ru:"скандий",    en:"scandium"},
  {z:22,  sym:"Ti", mass:47.867,  ru:"титан",      en:"titanium"},
  {z:23,  sym:"V",  mass:50.942,  ru:"ванадий",    en:"vanadium"},
  {z:24,  sym:"Cr", mass:51.996,  ru:"хром",       en:"chromium"},
  {z:25,  sym:"Mn", mass:54.938,  ru:"марганец",   en:"manganese"},
  {z:26,  sym:"Fe", mass:55.845,  ru:"железо",     en:"iron"},
  {z:27,  sym:"Co", mass:58.933,  ru:"кобальт",    en:"cobalt"},
  {z:28,  sym:"Ni", mass:58.693,  ru:"никель",     en:"nickel"},
  {z:29,  sym:"Cu", mass:63.546,  ru:"медь",       en:"copper"},
  {z:30,  sym:"Zn", mass:65.38,   ru:"цинк",       en:"zinc"},
  {z:31,  sym:"Ga", mass:69.723,  ru:"галлий",     en:"gallium"},
  {z:32,  sym:"Ge", mass:72.630,  ru:"германий",   en:"germanium"},
  {z:33,  sym:"As", mass:74.922,  ru:"мышьяк",     en:"arsenic"},
  {z:34,  sym:"Se", mass:78.971,  ru:"селен",      en:"selenium"},
  {z:35,  sym:"Br", mass:79.904,  ru:"бром",       en:"bromine"},
  {z:36,  sym:"Kr", mass:83.798,  ru:"криптон",    en:"krypton"},
  {z:37,  sym:"Rb", mass:85.468,  ru:"рубидий",    en:"rubidium"},
  {z:38,  sym:"Sr", mass:87.62,   ru:"стронций",   en:"strontium"},
  {z:39,  sym:"Y",  mass:88.906,  ru:"иттрий",     en:"yttrium"},
  {z:40,  sym:"Zr", mass:91.224,  ru:"цирконий",   en:"zirconium"},
  {z:41,  sym:"Nb", mass:92.906,  ru:"ниобий",     en:"niobium"},
  {z:42,  sym:"Mo", mass:95.95,   ru:"молибден",   en:"molybdenum"},
  {z:43,  sym:"Tc", mass:98,      ru:"технеций",   en:"technetium"},
  {z:44,  sym:"Ru", mass:101.07,  ru:"рутений",    en:"ruthenium"},
  {z:45,  sym:"Rh", mass:102.91,  ru:"родий",      en:"rhodium"},
  {z:46,  sym:"Pd", mass:106.42,  ru:"палладий",   en:"palladium"},
  {z:47,  sym:"Ag", mass:107.868, ru:"серебро",    en:"silver"},
  {z:48,  sym:"Cd", mass:112.41,  ru:"кадмий",     en:"cadmium"},
  {z:49,  sym:"In", mass:114.82,  ru:"индий",      en:"indium"},
  {z:50,  sym:"Sn", mass:118.71,  ru:"олово",      en:"tin"},
  {z:51,  sym:"Sb", mass:121.76,  ru:"сурьма",     en:"antimony"},
  {z:52,  sym:"Te", mass:127.60,  ru:"теллур",     en:"tellurium"},
  {z:53,  sym:"I",  mass:126.90,  ru:"иод",        en:"iodine"},
  {z:54,  sym:"Xe", mass:131.29,  ru:"ксенон",     en:"xenon"},
  {z:55,  sym:"Cs", mass:132.91,  ru:"цезий",      en:"caesium"},
  {z:56,  sym:"Ba", mass:137.33,  ru:"барий",      en:"barium"},
  {z:57,  sym:"La", mass:138.91,  ru:"лантан",     en:"lanthanum"},
  {z:58,  sym:"Ce", mass:140.116, ru:"церий",      en:"cerium"},
  {z:59,  sym:"Pr", mass:140.91,  ru:"празеодим",  en:"praseodymium"},
  {z:60,  sym:"Nd", mass:144.24,  ru:"неодим",     en:"neodymium"},
  {z:61,  sym:"Pm", mass:145,     ru:"прометий",   en:"promethium"},
  {z:62,  sym:"Sm", mass:150.36,  ru:"самарий",    en:"samarium"},
  {z:63,  sym:"Eu", mass:151.96,  ru:"европий",    en:"europium"},
  {z:64,  sym:"Gd", mass:157.25,  ru:"гадолиний",  en:"gadolinium"},
  {z:65,  sym:"Tb", mass:158.93,  ru:"тербий",     en:"terbium"},
  {z:66,  sym:"Dy", mass:162.50,  ru:"диспрозий",  en:"dysprosium"},
  {z:67,  sym:"Ho", mass:164.93,  ru:"гольмий",    en:"holmium"},
  {z:68,  sym:"Er", mass:167.26,  ru:"эрбий",      en:"erbium"},
  {z:69,  sym:"Tm", mass:168.93,  ru:"тулий",      en:"thulium"},
  {z:70,  sym:"Yb", mass:173.05,  ru:"иттербий",   en:"ytterbium"},
  {z:71,  sym:"Lu", mass:174.97,  ru:"лютеций",    en:"lutetium"},
  {z:72,  sym:"Hf", mass:178.49,  ru:"гафний",     en:"hafnium"},
  {z:73,  sym:"Ta", mass:180.95,  ru:"тантал",     en:"tantalum"},
  {z:74,  sym:"W",  mass:183.84,  ru:"вольфрам",   en:"tungsten"},
  {z:75,  sym:"Re", mass:186.21,  ru:"рений",      en:"rhenium"},
  {z:76,  sym:"Os", mass:190.23,  ru:"осмий",      en:"osmium"},
  {z:77,  sym:"Ir", mass:192.22,  ru:"иридий",     en:"iridium"},
  {z:78,  sym:"Pt", mass:195.08,  ru:"платина",    en:"platinum"},
  {z:79,  sym:"Au", mass:196.967, ru:"золото",     en:"gold"},
  {z:80,  sym:"Hg", mass:200.59,  ru:"ртуть",      en:"mercury"},
  {z:81,  sym:"Tl", mass:204.38,  ru:"таллий",     en:"thallium"},
  {z:82,  sym:"Pb", mass:207.2,   ru:"свинец",     en:"lead"},
  {z:83,  sym:"Bi", mass:208.98,  ru:"висмут",     en:"bismuth"},
  {z:84,  sym:"Po", mass:209,     ru:"полоний",    en:"polonium"},
  {z:85,  sym:"At", mass:210,     ru:"астат",      en:"astatine"},
  {z:86,  sym:"Rn", mass:222,     ru:"радон",      en:"radon"},
  {z:87,  sym:"Fr", mass:223,     ru:"франций",    en:"francium"},
  {z:88,  sym:"Ra", mass:226,     ru:"радий",      en:"radium"},
  {z:89,  sym:"Ac", mass:227,     ru:"актиний",    en:"actinium"},
  {z:90,  sym:"Th", mass:232.04,  ru:"торий",      en:"thorium"},
  {z:91,  sym:"Pa", mass:231.04,  ru:"протактиний",en:"protactinium"},
  {z:92,  sym:"U",  mass:238.029, ru:"уран",       en:"uranium"},
  {z:93,  sym:"Np", mass:237,     ru:"нептуний",   en:"neptunium"},
  {z:94,  sym:"Pu", mass:244,     ru:"плутоний",   en:"plutonium"},
  {z:95,  sym:"Am", mass:243,     ru:"америций",   en:"americium"},
  {z:96,  sym:"Cm", mass:247,     ru:"кюрий",      en:"curium"},
  {z:97,  sym:"Bk", mass:247,     ru:"берклий",    en:"berkelium"},
  {z:98,  sym:"Cf", mass:251,     ru:"калифорний", en:"californium"},
  {z:99,  sym:"Es", mass:252,     ru:"эйнштейний", en:"einsteinium"},
  {z:100, sym:"Fm", mass:257,     ru:"фермий",     en:"fermium"},
  {z:101, sym:"Md", mass:258,     ru:"менделевий", en:"mendelevium"},
  {z:102, sym:"No", mass:259,     ru:"нобелий",    en:"nobelium"},
  {z:103, sym:"Lr", mass:266,     ru:"лоуренсий",  en:"lawrencium"},
  {z:104, sym:"Rf", mass:267,     ru:"резерфордий",en:"rutherfordium"},
  {z:105, sym:"Db", mass:268,     ru:"дубний",     en:"dubnium"},
  {z:106, sym:"Sg", mass:269,     ru:"сиборгий",   en:"seaborgium"},
  {z:107, sym:"Bh", mass:270,     ru:"борий",      en:"bohrium"},
  {z:108, sym:"Hs", mass:269,     ru:"хассий",     en:"hassium"},
  {z:109, sym:"Mt", mass:278,     ru:"мейтнерий",  en:"meitnerium"},
  {z:110, sym:"Ds", mass:281,     ru:"дармштадтий",en:"darmstadtium"},
  {z:111, sym:"Rg", mass:282,     ru:"рентгений",  en:"roentgenium"},
  {z:112, sym:"Cn", mass:285,     ru:"коперниций", en:"copernicium"},
  {z:113, sym:"Nh", mass:286,     ru:"нихоний",    en:"nihonium"},
  {z:114, sym:"Fl", mass:289,     ru:"флеровий",   en:"flerovium"},
  {z:115, sym:"Mc", mass:290,     ru:"московий",   en:"moscovium"},
  {z:116, sym:"Lv", mass:293,     ru:"ливерморий", en:"livermorium"},
  {z:117, sym:"Ts", mass:294,     ru:"теннессин",  en:"tennessine"},
  {z:118, sym:"Og", mass:294,     ru:"оганесон",   en:"oganesson"},
];
/* ======================================================================
   ПОЧЕМУ ЗДЕСЬ НЕТ РАСКЛАДКИ ТАБЛИЦЫ
   ----------------------------------------------------------------------
   Сначала здесь была настоящая таблица Менделеева: 9 строк по 18 клеток,
   цвета семейств, поиск, гашение непохожих. Смысла в ней оказалось меньше,
   чем места: в конструкторе нужен не атлас химии, а способ не набирать
   массу руками. Поэтому от справочника остались данные (118 элементов с
   табличными массами IUPAC, названия на двух языках, семейства) и один
   способ их показать — готовый список для <select>, который стоит ровно
   там, где частицу добавляют.
   periodicRange остался: им заданы ряды семейств ниже.
   ====================================================================== */
function periodicRange(from, to){
  const out = [];
  for(let z = from; z <= to; z++) out.push(z);
  return out;
}
/* ======================================================================
   СЕМЕЙСТВА ЭЛЕМЕНТОВ (группы выпадающего списка)
   ----------------------------------------------------------------------
   Семейство — это заголовок группы в списке: 118 элементов подряд глазами
   не разобрать, а «щелочные металлы», «галогены», «благородные газы»
   делят их на понятные десятки. Ряды заданы номерами, а не разбором
   конфигурации: границы «постпереходный / полуметалл» в разных таблицах
   проходят по-разному, и честнее выписать выбранный вариант списком, чем
   выводить его правилом, которого не существует.
   Сумма длин рядов — 118, каждый Z ровно в одном семействе (раздел 17).
   ====================================================================== */
const PERIODIC_CATEGORIES = [
  {id:"alkali",     ru:"щелочные металлы",         en:"alkali metals",          zs:[3,11,19,37,55,87]},
  {id:"alkaline",   ru:"щёлочноземельные металлы", en:"alkaline earth metals",  zs:[4,12,20,38,56,88]},
  {id:"transition", ru:"переходные металлы",       en:"transition metals",
    zs:periodicRange(21,30).concat(periodicRange(39,48), periodicRange(72,80), periodicRange(104,112))},
  {id:"post",       ru:"постпереходные металлы",   en:"post-transition metals",
    zs:[13,31,49,50].concat(periodicRange(81,84), periodicRange(113,116))},
  {id:"metalloid",  ru:"полуметаллы",              en:"metalloids",             zs:[5,14,32,33,51,52]},
  {id:"nonmetal",   ru:"неметаллы",                en:"nonmetals",              zs:[1,6,7,8,15,16,34]},
  {id:"halogen",    ru:"галогены",                 en:"halogens",               zs:[9,17,35,53,85,117]},
  {id:"noble",      ru:"благородные газы",         en:"noble gases",            zs:[2,10,18,36,54,86,118]},
  {id:"lanthanide", ru:"лантаноиды",               en:"lanthanides",            zs:periodicRange(57,71)},
  {id:"actinide",   ru:"актиноиды",                en:"actinides",              zs:periodicRange(89,103)}
];
const PERIODIC_BY_Z = new Map();
const PERIODIC_BY_SYM = new Map();
const PERIODIC_CATEGORY_BY_Z = new Map();
PERIODIC_ELEMENTS.forEach(el=>{
  PERIODIC_BY_Z.set(el.z, el);
  PERIODIC_BY_SYM.set(el.sym.toLowerCase(), el);
});
PERIODIC_CATEGORIES.forEach(cat=> cat.zs.forEach(z=> PERIODIC_CATEGORY_BY_Z.set(z, cat)));

function elementByZ(z){ return PERIODIC_BY_Z.get(Number(z)) || null; }
function elementBySymbol(sym){
  return PERIODIC_BY_SYM.get(String(sym == null ? "" : sym).trim().toLowerCase()) || null;
}
/* ---- НАЗВАНИЯ И ПОДПИСИ ----
   Названия элементов в словари i18n НЕ идут: 118 строк раздули бы словарь и всё равно
   переводились бы поштучно. Оба языка лежат прямо в данных (ru/en), а сетка перерисовывается
   на событии i18n:changed — так же, как это делает сам переключатель языка. */
function periodicLang(){
  return (typeof window !== "undefined" && window.I18N && window.I18N.lang === "en") ? "en" : "ru";
}
function elementLocalName(el){
  if(!el) return "";
  return periodicLang() === "en" ? el.en : el.ru;
}
function categoryOfZ(z){ return PERIODIC_CATEGORY_BY_Z.get(Number(z)) || null; }
function categoryLocalName(cat){
  if(!cat) return "";
  return periodicLang() === "en" ? cat.en : cat.ru;
}

/* ---- ЗАРЯД И ФОРМУЛА НАДСТРОЧНЫМИ ЗНАКАМИ ----
   Заряд рисуется знаками Unicode, а не <sup>: подпись частицы уезжает в canvas (легенда,
   спектр, кинетика) и в textContent уведомлений, где разметки нет вообще. Fe²⁺ остаётся
   Fe²⁺ и на графике, и в тосте, и в выгруженном XLSX. */
const SUP_DIGITS = ["⁰","¹","²","³","⁴","⁵","⁶","⁷","⁸","⁹"];
const SUB_DIGITS = ["₀","₁","₂","₃","₄","₅","₆","₇","₈","₉"];
function supNumber(n){ return String(n).split("").map(d=> SUP_DIGITS[+d] || "").join(""); }
function subNumber(n){ return String(n).split("").map(d=> SUB_DIGITS[+d] || "").join(""); }
/* Единичный заряд печатается без единицы: принято Fe⁺, а не Fe¹⁺. */
function chargeSuperscript(charge){
  const q = Number(charge);
  if(!isFinite(q) || Math.round(q) === 0) return "";
  const n = Math.abs(Math.round(q));
  return (n === 1 ? "" : supNumber(n)) + (q > 0 ? "⁺" : "⁻");
}
function formulaLabel(formula, charge){
  let out = "";
  if(formula) Object.keys(formula).forEach(sym=>{
    const n = Number(formula[sym]) || 1;
    out += sym + (n > 1 ? subNumber(n) : "");
  });
  return out + chargeSuperscript(charge);
}
/* Есть ли у элемента изотопная таблица в ядре (engine.js). Обращение защищено: до исполнения
   engine.js имя ISOTOPE_TABLE находится в «мёртвой зоне» const, и даже typeof по нему бросает
   ReferenceError — молчаливый отказ здесь честнее падения всего файла. */
function hasIsotopeData(sym){
  try { return !!(typeof ISOTOPE_TABLE === "object" && ISOTOPE_TABLE && ISOTOPE_TABLE[sym]); }
  catch(e){ return false; }
}
function ptTr(s){ return (typeof window !== "undefined" && window.I18N) ? window.I18N.t(s) : s; }

/* ---- ПОДСКАЗКА К ВЫБРАННОМУ ЭЛЕМЕНТУ ----
   Строка, которую пользователь читает, выбрав элемент: что именно добавилось и что из этого
   следует. Главное здесь — m/z: прибор измеряет массу, делённую на заряд, поэтому у нейтральной
   частицы линии в спектре нет вовсе, а у двухзарядной она стоит вдвое левее ожидаемой. */
function describeElement(el, charge){
  if(!el) return "";
  const q = Math.round(Number(charge) || 0);
  const parts = [formulaLabel({[el.sym]: 1}, q) + " — " + elementLocalName(el), "Z = " + el.z,
    ptTr("масса") + " " + el.mass + " " + ptTr("а.е.м.")];
  parts.push(q === 0
    ? ptTr("заряд 0 — линии в спектре нет, частица попадёт в него только после ионизации")
    : "m/z = " + (el.mass / Math.abs(q)).toFixed(3));
  parts.push(hasIsotopeData(el.sym)
    ? ptTr("изотопы: есть в ядре — в спектре будет настоящая картина")
    : ptTr("изотопы: данных нет — в спектре будет одна линия"));
  const cat = categoryOfZ(el.z);
  if(cat) parts.push(categoryLocalName(cat));
  return parts.join(", ");
}

/* ---- ГОТОВЫЙ СПИСОК ЭЛЕМЕНТОВ ----
   Модуль ничего не рисует сам: он отдаёт СТРОКУ вариантов для <select>, а вставляет её
   конструктор реакции (src/ui/reaction-builder.js). Поэтому файл спокойно исполняется в
   песочнице node-тестов, где document не существует вовсе, и список целиком проверяется без
   браузера (раздел 17).

   Почему родной <select>, а не своё поле с поиском: у списка поиск уже есть — набранные буквы
   прыгают к варианту, чей текст с них НАЧИНАЕТСЯ. Ради этого подпись начинается с символа
   элемента: набрал «Fe» — попал в железо; начни подпись с названия, и по тем же буквам
   первым нашёлся бы фермий. Дальше идут название на языке интерфейса и табличная масса —
   массу видно ДО выбора, ровно за этим список и заводили. */
function elementOptionLabel(el){
  if(!el) return "";
  return el.sym + " — " + elementLocalName(el) + ", " + el.mass;
}
/* Группы списка — семейства. 118 вариантов подряд глазами не разобрать, а «галогены» и
   «благородные газы» делят их на понятные десятки. Внутри группы порядок по возрастанию Z,
   то есть привычный порядок таблицы. */
function periodicOptionGroups(){
  return PERIODIC_CATEGORIES.map(cat=> ({
    id: cat.id,
    label: categoryLocalName(cat),
    items: cat.zs.map(elementByZ).filter(Boolean)
  }));
}
/* Разметка вариантов — ТОЛЬКО группы, без первой строки и без selected.
   Без первой строки — потому что она у каждого списка своя: у кнопки добавления это
   приглашение выбрать, у строки частицы — «свой состав». Без selected — потому что список
   одинаков для всех строк, и выбранное значение выставляется присваиванием select.value уже
   после вставки; иначе 118 вариантов пересобирались бы на каждую строку.

   Кэш по языку — не оптимизация, а условие правильного перевода. Названия элементов в словари
   i18n не идут (118 строк раздули бы словарь), они лежат прямо в данных на двух языках. Строка,
   собранная по-английски, кириллицы не содержит — наблюдатель переводчика её не тронет; значит,
   собрать список один раз и оставить нельзя: при смене языка он остался бы на прежнем. Отсюда
   сброс кэша по i18n:changed. */
let periodicOptionsCache = null, periodicOptionsCacheLang = "";
function periodicOptionsHtml(){
  const lang = periodicLang();
  if(periodicOptionsCache !== null && periodicOptionsCacheLang === lang) return periodicOptionsCache;
  let html = "";
  periodicOptionGroups().forEach(g=>{
    html += '<optgroup label="' + g.label + '">';
    g.items.forEach(el=>{
      html += '<option value="' + el.sym + '">' + elementOptionLabel(el) + '</option>';
    });
    html += "</optgroup>";
  });
  periodicOptionsCacheLang = lang;
  return (periodicOptionsCache = html);
}

/* Переключение языка: список собран из готовых строк, переводчик его не тронет — поэтому
   выбрасываем кэш, а пересобирают списки те, кто их вставлял (конструктор реакции слушает то
   же событие и перерисовывает свои строки). Обработчик ставится только если есть кому его
   принять: в песочнице node-тестов window — обычный объект без addEventListener. */
if(typeof window !== "undefined" && typeof window.addEventListener === "function"){
  window.addEventListener("i18n:changed", ()=>{ periodicOptionsCache = null; });
}
/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
if(typeof window !== "undefined")
  window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/periodic-table.js");
