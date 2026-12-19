/* QUADREX-QMS MCP-сервер: «зрение» агента для 3D-сборки.
   Даёт модели три инструмента:
     - qx_verify3d  : числовые проверки геометрии (tools/vision/render.mjs)
     - qx_render3d  : PNG контрольного ракурса прямо в контекст модели
     - qx_run_tests : тесты расчётного ядра (npm test)
   Протокол: JSON-RPC over stdio (MCP). Зависимостей нет — только node:builtin.

   Запуск: node tools/mcp-server.mjs
   Инструменты вызывают npm-скрипты проекта, поэтому сервер обязан
   запускаться из корня проекта (opencode.json задаёт command с cwd). */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "tools", "vision", "out");

/* ---------- минимальный MCP-транспорт: Content-Length framing, JSON-RPC ---------- */
const HEADERS_END = Buffer.from("\r\n\r\n");
let buffer = Buffer.alloc(0);
let headerBuf = Buffer.alloc(0);

const pending = new Map(); // id -> resolve
let nextId = 1;

function write(msg){
  const body = Buffer.from(JSON.stringify(msg), "utf8");
  process.stdout.write(`Content-Length: ${body.length}\r\n\r\n`);
  process.stdout.write(body);
}
function notify(method, params){ write({ jsonrpc: "2.0", method, params }); }
function reply(id, result){ write({ jsonrpc: "2.0", id, result }); }
function replyErr(id, code, message){ write({ jsonrpc: "2.0", id, error: { code, message } }); }

/* разбор входного потока — фреймы Content-Length либо JSONLD-строки */
process.stdin.on("data", (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  for(;;){
    const he = buffer.indexOf(HEADERS_END);
    if(he >= 0){
      const head = buffer.subarray(0, he).toString("utf8");
      const m = /Content-Length:\s*(\d+)/i.exec(head);
      if(!m) { buffer = buffer.subarray(he + 4); continue; }
      const len = parseInt(m[1], 10);
      if(buffer.length < he + 4 + len) return;
      const body = buffer.subarray(he + 4, he + 4 + len);
      buffer = buffer.subarray(he + 4 + len);
      headerBuf = Buffer.alloc(0);
      handleMessage(body.toString("utf8"));
    } else {
      // newline-delimited JSON (fallback: некоторые клиенты шлют строки)
      const nl = buffer.indexOf(0x0A);
      if(nl <= 0) return;
      const line = buffer.subarray(0, nl).toString("utf8").trim();
      buffer = buffer.subarray(nl + 1);
      if(line.startsWith("{")) handleMessage(line);
    }
  }
});

function handleMessage(text){
  let msg;
  try { msg = JSON.parse(text); } catch { return; }
  if(msg.id !== undefined && msg.method){
    // request от клиента
    handleRequest(msg).catch((e) => replyErr(msg.id, -32603, String(e && e.message || e)));
  } else if(msg.method && msg.params){
    // notification (initialize — но MCP-клиенты шлют initialize как request; игнорируем прочие)
  }
}

async function handleRequest(msg){
  const { id, method, params } = msg;
  switch(method){
    case "initialize":
      reply(id, {
        protocolVersion: params && params.protocolVersion || "2024-11-05",
        serverInfo: { name: "quadrex-vision", version: "1.0.0" },
        capabilities: { tools: {} }
      });
      break;
    case "notifications/initialized": break; // notification — не приходит сюда с id
    case "ping": reply(id, {}); break;
    case "tools/list":
      reply(id, { tools: TOOLS });
      break;
    case "tools/call":
      reply(id, await callTool(params.name, params.arguments || {}));
      break;
    case "resources/list": reply(id, { resources: [] }); break;
    case "prompts/list": reply(id, { prompts: [] }); break;
    default:
      if(id !== undefined) replyErr(id, -32601, "Method not found: " + method);
  }
}

/* ---------- запуск процессов проекта ---------- */
function run(cmd, args, timeoutMs){
  return new Promise((resolve) => {
    // единая строка команды + shell: на Windows npm требует shell (npm.cmd)
    const p = spawn(cmd + " " + args.join(" "), {
      cwd: ROOT, env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
      shell: true, windowsHide: true
    });
    let out = "", err = "";
    const t = setTimeout(() => { try { p.kill(); } catch {} }, timeoutMs || 180000);
    p.stdout.on("data", (d) => { out += d.toString("utf8"); });
    p.stderr.on("data", (d) => { err += d.toString("utf8"); });
    p.on("close", (code) => {
      clearTimeout(t);
      resolve({ code, out, err });
    });
    p.on("error", (e) => { clearTimeout(t); resolve({ code: -1, out, err: String(e) }); });
  });
}

/* ---------- определения инструментов ---------- */
const TOOLS = [
  {
    name: "qx_verify3d",
    description:
      "Проверить 3D-сборку QUADREX числовыми проверками (npm run verify3d). " +
      "Возвращает метрики: CABLE-VIOLATIONS, FEEDER-OVERLAPS, GEN-CLIP, TUBE-SOLID-PEN, " +
      "TUBE-PAIRS-ALL, ORPHANS, SOLID-SOLID. При любом нарушении строки с координатами точек. " +
      "Вызывать ПОСЛЕ каждой правки геометрии в src/model3d/. Рендерит все 23 PNG " +
      "в tools/vision/out/ (папка очищается перед прогоном).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false }
  },
  {
    name: "qx_render3d",
    description:
      "Посмотреть контрольный ракурс 3D-сборки: возвращает PNG прямо в контекст. " +
      "Ракурсы: v1_overview, v10_conn, v11_ft, v12_pump, v13_gen, v14_pumps, v15_ft, " +
      "s1_sep..s5_sep (магнитный сепаратор), i1_inlet..i5_inlet (вход проб), " +
      "c1_ctrl_face..c5_ctrl_wires (контроллер рампы). " +
      "Рендерит ТОЛЬКО затребованные ракурсы (до 4 за вызов) под текущий запрос — " +
      "картинка всегда соответствует актуальному коду сборки. PNG не хранятся: " +
      "удаляются сразу после доставки в контекст. Если проверки геометрии упали — " +
      "картинка не отдаётся (сначала исправь, верни qx_verify3d в 0 нарушений).",
    inputSchema: {
      type: "object",
      properties: {
        views: {
          type: "array",
          items: { type: "string" },
          description: "Список ракурсов (до 4 за вызов). По умолчанию ['v1_overview']."
        }
      },
      required: ["views"],
      additionalProperties: false
    }
  },
  {
    name: "qx_run_tests",
    description:
      "Тесты расчётного ядра (npm test: кинетика РК4, физика КМС, DOM-подсистемы). " +
      "Вызывать после правок, затрагивающих расчётное ядро или UI-код.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false }
  }
];

/* ---------- выполнение инструментов ---------- */
async function callTool(name, args){
  if(name === "qx_verify3d"){
    const r = await run("node", ["tools/vision/render.mjs"], 240000);
    const text = (r.out + "\n" + r.err).trim();
    const ok = r.code === 0;
    return {
      content: [{
        type: "text",
        text: (ok ? "VERIFY3D: OK\n\n" : "VERIFY3D: FAIL (exit " + r.code + ") — исправляй по координатам из диагностических строк\n\n") + text
      }],
      isError: !ok
    };
  }
  if(name === "qx_render3d"){
    let views = args.views;
    if(typeof views === "string") views = [views];
    if(!Array.isArray(views) || !views.length) views = ["v1_overview"];
    views = [...new Set(views.map(String))].slice(0, 4);
    /* PNG не хранятся на диске между вызовами: рендерим только затребованные
       ракурсы под этот запрос и удаляем их сразу после доставки в контекст.
       Проверки геометрии при выборочном рендере идут ПОЛНОСТЬЮ — урезание
       рендера не ослабляет верификацию. Если проверки упали — картинку
       отдавать нельзя: увиденное будет невалидной сборкой. */
    const r = await run("node tools/vision/render.mjs", views, 240000);
    if(r.code !== 0){
      const text = (r.out + "\n" + r.err).trim();
      return {
        content: [{ type: "text", text: "RENDER3D: FAIL — рендер/проверки не прошли, картинка не отдаётся\n\n" + text.slice(-3000) }],
        isError: true
      };
    }
    const content = [];
    const readAndDelete = [];
    for(const v of views){
      const file = path.join(OUT, path.basename(v) + ".png");
      if(!fs.existsSync(file)){
        content.push({ type: "text", text: `Ракурс "${v}" не отрендерился (нет файла).` });
        continue;
      }
      const data = fs.readFileSync(file);
      readAndDelete.push(file);
      content.push({
        type: "image",
        data: data.toString("base64"),
        mimeType: "image/png"
      });
      content.push({ type: "text", text: `Ракурс: ${v} (960x640). PNG удалён после доставки — на диске не остаётся.` });
    }
    for(const f of readAndDelete){ try { fs.rmSync(f, { force: true }); } catch {} }
    /* manifest тоже убираем: PNG на диске нет, штамп «валидного прогона»
       дольше текущего вызова жить не должен */
    try { fs.rmSync(path.join(OUT, "manifest.json"), { force: true }); } catch {}
    return { content };
  }
  if(name === "qx_run_tests"){
    const r = await run("npm", ["test"], 240000);
    const text = (r.out + "\n" + r.err).trim();
    const m = /пройдено\s+(\d+),\s*провалено\s+(\d+)/.exec(text);
    const ok = r.code === 0 && (!m || parseInt(m[2], 10) === 0);
    return {
      content: [{ type: "text", text: (ok ? "TESTS: OK\n\n" : "TESTS: FAIL\n\n") + text.slice(-4000) }],
      isError: !ok
    };
  }
  return { content: [{ type: "text", text: "Unknown tool: " + name }], isError: true };
}

process.stdin.resume();
process.on("exit", () => { try { process.stdin.destroy(); } catch {} });
