/**
 * Локальный http-сервер для QUADREX-QMS. Только стандартная библиотека Node: ничего не качает,
 * работает без сети.
 *
 * ЗАЧЕМ ОН НУЖЕН, если index.html открывается двойным щелчком. При схеме file:// браузер считает
 * каждый подключённый скрипт файлом чужого происхождения и вырезает из сообщения об ошибке файл,
 * строку и столбец: в консоли и в полосе сверху остаётся безымянное «Script error.». Именно так
 * шесть погасших файлов выглядели как одна строка «Script error. (×6)», по которой нельзя найти
 * виновника. По http происхождение одно, и браузер отдаёт сообщение целиком —
 * «Uncaught SyntaxError: Identifier 'd' has already been declared (flow-diagram.js:217)».
 *
 * БЕЗОПАСНОСТЬ: сервер слушает только 127.0.0.1 (из локальной сети недоступен) и раздаёт папку
 * проекта БЕЗ какой-либо авторизации — он рассчитан на запуск на своей машине, не на публикацию.
 *
 * Запуск: npm start          (то же, что node tools/serve.mjs --open)
 *         node tools/serve.mjs --port 9000 --open
 */
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const ROOT = resolve(join(dirname(fileURLToPath(import.meta.url)), ".."));
const argv = process.argv.slice(2);
const OPEN = argv.includes("--open");
const pi = argv.indexOf("--port");
const PORT_FIRST = pi >= 0 && Number(argv[pi + 1]) > 0 ? Number(argv[pi + 1]) : 8080;
const PORT_LAST = PORT_FIRST + 10;

/* Тип содержимого браузер по расширению не угадывает: без text/css таблица стилей игнорируется,
   без application/javascript — скрипт. Для текстовых типов обязательна кодировка: файлы проекта
   в UTF-8, и без charset страница показала бы кракозябры. */
const MIME = {
  html: "text/html", htm: "text/html", css: "text/css", js: "application/javascript",
  mjs: "application/javascript", json: "application/json", svg: "image/svg+xml",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
  webp: "image/webp", ico: "image/x-icon", mp4: "video/mp4", webm: "video/webm",
  woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", txt: "text/plain",
  csv: "text/csv", md: "text/markdown", map: "application/json",
  obj: "text/plain", stl: "model/stl", ply: "text/plain",
  gltf: "model/gltf+json", glb: "model/gltf-binary",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
const NEEDS_CHARSET = /^(text\/|application\/(javascript|json)|image\/svg)/;

function contentType(file) {
  const ext = extname(file).slice(1).toLowerCase();
  const type = MIME[ext] || "application/octet-stream";
  return NEEDS_CHARSET.test(type) ? `${type}; charset=utf-8` : type;
}

function plain(res, code, text) {
  res.writeHead(code, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
  res.end(text + "\n");
}

/* Путь из запроса — данные извне, поэтому он не склеивается с корнем «как есть»: сначала
   normalize съедает ../, затем resolve даёт абсолютный путь, и только совпадение начала с корнем
   проекта разрешает выдачу. Без этой проверки запрос /../../Windows/win.ini прочитал бы файл вне
   папки. Отдельно закрыты скрытые папки (.git и подобные): в проекте они не нужны браузеру. */
function safeTarget(pathname) {
  let rel;
  try { rel = decodeURIComponent(pathname); } catch (e) { return null; }
  if (rel.endsWith("/")) rel += "index.html";
  if (rel.split(/[\\/]+/).some((part) => part.startsWith(".") && part !== ".")) return null;
  const target = resolve(join(ROOT, normalize(rel)));
  if (target !== ROOT && !target.startsWith(ROOT + sep)) return null;
  return target;
}

const server = createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") return plain(res, 405, "Только GET и HEAD");
  const url = new URL(req.url, "http://127.0.0.1");
  const target = safeTarget(url.pathname);
  if (!target) return plain(res, 403, "Запрещённый путь");
  if (!existsSync(target)) return plain(res, 404, "Нет файла: " + url.pathname);
  let st = statSync(target);
  let file = target;
  if (st.isDirectory()) {
    file = join(target, "index.html");
    if (!existsSync(file)) return plain(res, 404, "В папке нет index.html: " + url.pathname);
    st = statSync(file);
  }
  /* Cache-Control: no-store — иначе после правки файла браузер показал бы прежнюю версию, а
     запуск сервера нужен именно для отладки. Accept-Ranges — для тега video (фоны сцены): без
     поддержки диапазонов перемотка ролика не работает. */
  const head = {
    "Content-Type": contentType(file),
    "Cache-Control": "no-store",
    "Accept-Ranges": "bytes",
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
  if (range && (range[1] !== "" || range[2] !== "")) {
    const start = range[1] === "" ? Math.max(0, st.size - Number(range[2])) : Number(range[1]);
    const end = range[1] === "" || range[2] === "" ? st.size - 1 : Math.min(Number(range[2]), st.size - 1);
    if (!(start >= 0 && start <= end && end < st.size)) {
      res.writeHead(416, { ...head, "Content-Range": `bytes */${st.size}` });
      return res.end();
    }
    head["Content-Range"] = `bytes ${start}-${end}/${st.size}`;
    head["Content-Length"] = end - start + 1;
    res.writeHead(206, head);
    if (req.method === "HEAD") return res.end();
    return createReadStream(file, { start, end }).pipe(res);
  }
  head["Content-Length"] = st.size;
  res.writeHead(200, head);
  if (req.method === "HEAD") return res.end();
  createReadStream(file).pipe(res);
});

function openBrowser(address) {
  const p = process.platform;
  const cmd = p === "win32" ? ["cmd", ["/c", "start", "", address]]
    : p === "darwin" ? ["open", [address]] : ["xdg-open", [address]];
  const child = spawn(cmd[0], cmd[1], { detached: true, stdio: "ignore" });
  child.once("error", () => console.log("Откройте адрес вручную: " + address));
  child.unref();
}

/* Порт мог остаться занятым от прошлого запуска (окно закрыли крестиком) — тогда берётся
   следующий, а не выводится ошибка. Браузер открывается ПОСЛЕ фактического начала прослушивания
   и по тому адресу, который в итоге получился. */
let port = PORT_FIRST;
server.on("error", (error) => {
  if (error.code === "EADDRINUSE" && port < PORT_LAST) {
    port += 1;
    server.listen(port, "127.0.0.1");
    return;
  }
  console.error(`Не удалось занять порт ${port}: ${error.message}`);
  process.exit(1);
});
server.once("listening", () => {
  const address = `http://127.0.0.1:${server.address().port}/index.html`;
  console.log(`QUADREX-QMS: ${address}`);
  console.log(`Папка: ${ROOT}`);
  console.log("Доступ только с этого компьютера, без пароля. Остановить — Ctrl+C.");
  if (OPEN) openBrowser(address);
});
server.listen(port, "127.0.0.1");
