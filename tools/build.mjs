/**
 * Сборка портативного однофайлового дистрибутива: все локальные CSS и JS
 * инлайнятся в index.html в исходном порядке подключения.
 * Результат: dist/control_panel.html — функционально эквивалентен модульной версии.
 * Перед сборкой каждый файл src компилируется (см. «БАРЬЕР РАЗБОРА» ниже): дистрибутив
 * с неразбираемым файлом внутри выпускать нельзя — в браузере это молча мёртвая половина
 * приложения, а не сообщение об ошибке.
 *
 * Запуск: npm run build   (или node tools/build.mjs)
 */
import { VENDORS, checkVendor } from "./vendor-files.mjs";
import { readFileSync, writeFileSync, mkdirSync, existsSync, cpSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import {embedSolidPack} from "./solid-pack.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf-8");

let html = read("index.html");
const expectedVersion = JSON.parse(read("package.json")).version;
// И исходная, и автономная страница сообщают в файлах одну проверенную версию.
if (!html.includes('<meta name="application-version" content="' + expectedVersion + '">')) {
  throw Error("Версия в index.html расходится с package.json");
}
let inlinedJs = 0;

/* 0) БАРЬЕР РАЗБОРА. Ошибка синтаксиса отменяет файл целиком и в браузере выглядит как
   «часть приложения просто не работает»: так один лишний const внутри функции погасил шесть
   файлов сразу. Сборка обязана падать здесь, а не выпускать мёртвый dist. node --check запустить
   изнутри нельзя, поэтому берём компилятор напрямую: new vm.Script КОМПИЛИРУЕТ текст, но не
   исполняет его — ни DOM, ни библиотеки не нужны. Проверяются оба случая: каждый файл сам по себе
   и все файлы, склеенные в порядке подключения (браузер даёт классическим скриптам одну общую
   лексическую область, поэтому второе объявление того же имени const/let/class в ДРУГОМ файле —
   тоже SyntaxError). Список путей нужен и дальше: он же уезжает в dist как __QX_EXPECTED. */
const SRC_ORDER = [...html.matchAll(/<script src="(src\/[^"]+)"><\/script>/g)].map((m) => m[1]);
if (SRC_ORDER.length < 10) throw new Error(`В index.html найдено подозрительно мало файлов src: ${SRC_ORDER.length}`);
for (const p of SRC_ORDER) {
  try { new vm.Script(read(p), { filename: p }); }
  catch (e) { throw new Error(`Файл ${p} не разбирается, сборка остановлена: ${e.message}`); }
}
try {
  new vm.Script(SRC_ORDER.map((p) => `/* ${p} */\n${read(p)}`).join("\n;\n"),
    { filename: "склейка src" });
} catch (e) {
  throw new Error(`Файлы src конфликтуют в общей области имён, сборка остановлена: ${e.message}`);
}

// 1) Автономные библиотеки. Проверка до встраивания исключает подмену пакета.
const notices = [];
for (const v of VENDORS) {
  const bTag = `<!-- /vendor:${v.marker} -->`;
  const a = html.indexOf(`<!-- vendor:${v.marker} -->`);
  const z = html.indexOf(bTag);
  if (a === -1 || z < a) throw new Error(`Не найден блок vendor:${v.marker} в index.html`);
  const path = join(ROOT, v.file);
  if (!existsSync(path)) throw new Error(`Не найден ${v.file}. Запустите npm run vendor.`);
  const code = checkVendor(v, readFileSync(path)).toString("utf8");
  if (code.toLowerCase().includes("</script")) throw new Error(`Закрывающий тег script в ${v.file}`);
  const repl = `<script>\n/* === ${v.name} === */\n${code}\n</script>`;
  html = html.slice(0, a) + repl + html.slice(z + bTag.length);
  notices.push(v.name + "\n" + read(v.license));
  inlinedJs += 1;
}
// В автономной поставке нет папки проекта. Включаем также лицензию
// приложения и обе лицензии шрифтов, включая векторные контуры шкал.
notices.unshift("QUADREX-QMS\n"+read("LICENSE"));
notices.push("Manrope\n"+read("assets/fonts/manrope-license.txt"),read("docs/licenses/OFL-1.1.txt"));
const licenseText = notices.join("\n\n").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const startLicense=html.indexOf("<!-- qx:licenses -->");
const endLicense=html.indexOf("<!-- /qx:licenses -->",startLicense);
if(startLicense<0||endLicense<=startLicense)throw Error("Нет области для лицензий на вкладке «О проекте»");
html=html.slice(0,startLicense)+'<pre tabindex="0" role="region" aria-labelledby="qx-license-title">'+
  licenseText+'</pre>'+html.slice(endLicense+"<!-- /qx:licenses -->".length);

// 2) таблица стилей -> <style>
html = html.replace(
  /<link rel="stylesheet" href="assets\/css\/styles\.css">/,
  () => `<style>\n${read("assets/css/styles.css").replace(/url\(\.\.\/fonts\/(manrope-[a-z]+\.woff2)\)/g,
    (_,file)=>"url(data:font/woff2;base64,"+readFileSync(join(ROOT,"assets/fonts",file)).toString("base64")+")")}\n</style>`
);

// 3) локальные скрипты -> встроенные <script> (порядок сохраняется)
html = html.replace(/<script src="(src\/[^"]+)"><\/script>/g, (_m, p) => {
  inlinedJs += 1;
  const code = read(p);
  if (code.toLowerCase().includes("</scr" + "ipt")) {
    throw new Error(`Файл ${p} содержит закрывающий тег script — инлайн невозможен`);
  }
  return `<script>\n/* === инлайн: ${p} === */\n${code}\n</script>`;
});

if (inlinedJs < 10) throw new Error(`Подозрительно мало инлайнов: ${inlinedJs}`);
if (/<script src="src\//.test(html) || /href="assets\/css/.test(html) || /<script src="assets\/vendor/.test(html)) {
  throw new Error("Остались невстроенные локальные ссылки");
}

/* 4) Список файлов для сверки маркеров конца. В модульной версии error-guard.js берёт его прямо
   из разметки (теги script с относительным src), но здесь теги уже растворены в инлайнах — после
   сборки в документе не осталось ни одного script[src="src/…"]. Поэтому список кладётся явно;
   без него dist потерял бы доклад «не доехал до конца: <файл>». Сам перехватчик из списка
   исключён: маркера у него нет, он и есть тот, кто докладывает. */
const expected = SRC_ORDER.filter((p) => !p.includes("error-guard"));
if (!html.includes("</head>")) throw new Error("В index.html нет </head> — некуда положить __QX_EXPECTED");
html = html.replace("</head>",
  `<script>\n/* === сверка маркеров __QX_DONE, см. src/boot/error-guard.js === */\n`
  + `window.__QX_EXPECTED = ${JSON.stringify(expected)};\n</script>\n</head>`);

// Значки вкладки. Ангар строится геометрически, без фоновых файлов.
const embedded={};
const MIME={png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp"};
for(const base of ["favicon","favicon2"]){const ext=["png","jpg","jpeg","webp"].find(e=>existsSync(join(ROOT,"Images",base+"."+e)));if(ext)embedded["Images/"+base+"."+ext]="data:"+MIME[ext]+";base64,"+readFileSync(join(ROOT,"Images",base+"."+ext)).toString("base64");}
html=html.replace("</head>","<script>window.QXEmbeddedImages="+JSON.stringify(embedded)+";</script>\n</head>");
for(const [name,data]of Object.entries(embedded))html=html.split('href="'+name+'"').join('href="'+data+'"');
html=embedSolidPack(ROOT,html);
mkdirSync(join(ROOT,"dist"),{recursive:true});rmSync(join(ROOT,"dist/Images"),{recursive:true,force:true});
writeFileSync(join(ROOT,"dist/control_panel.html"),html);
console.log(`BUILD OK: self-contained HTML; ${SRC_ORDER.length} source scripts parsed; ${Object.keys(embedded).length} images embedded; no duplicate image folder.`);
