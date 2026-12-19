/* Система искусственного зрения QUADREX-QMS:
   1) собирает 3D-сцену в Node через стаб three.js;
   2) геометрические проверки: пересечения кабелей, протыкание трубок сквозь
      твёрдые тела, заход в корпус генератора, сироты-объекты;
   3) программная растеризация контрольных ракурсов в PNG.
   Запуск: node tools/vision/render.mjs   (DUMP=1 — печать полилиний фидеров) */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { createTHREE, setPartHook, Vector3, Matrix4, _scenes } from "./three-stub.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const OUT = path.join(HERE, "out");

/* Папка отдаётся целиком под текущий прогон: старые PNG обязаны исчезать,
   иначе правки прошлого цикла будут выдаваться за результат свежего.
   Очистка до сборки сцены: если дальше что-то упадёт, останется пустая
   папка — и потребность повторного прогона очевидна, а не замаскирована. */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

/* ---------- песочница с DOM-стабами ---------- */
function makeCtx(){
  return new Proxy({}, {
    get(t, p){
      if(p === "measureText") return () => ({ width: 10 });
      if(p === "createLinearGradient" || p === "createRadialGradient") return () => ({ addColorStop(){} });
      if(p === "getImageData") return (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w*h*4)), width: w, height: h });
      if(p === "createImageData") return (w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w*h*4)), width: w, height: h });
      if(p in t) return t[p];
      return () => {};
    },
    set(t, p, v){ t[p] = v; return true; }
  });
}
/* CSSStyleDeclaration-стаб: сборка 3D-сцены в Node пишет в style.setProperty
   и CSS-переменные (плашки-подсказки, масштаб текста). Настоящего CSS здесь
   нет, поэтому просто складываем значения в plain-объект. */
function makeStyle(){
  const s = {};
  return new Proxy(s, {
    get(t, p){
      if(p === "setProperty") return (k, v) => { t[k] = String(v); };
      if(p === "getPropertyValue") return (k) => (t[k] !== undefined ? String(t[k]) : "");
      if(p === "removeProperty") return (k) => { const v = t[k]; delete t[k]; return v; };
      if(typeof p === "string" && p in t) return t[p];
      return undefined;
    },
    set(t, p, v){ t[p] = v; return true; }
  });
}
function makeEl(tag){
  const el = {
    tagName: String(tag || "div").toUpperCase(),
    value: "1", checked: false, textContent: "", innerHTML: "",
    width: 300, height: 150, style: makeStyle(), dataset: {}, disabled: false, hidden: false,
    children: [], options: [], selectedIndex: 0, files: [],
    classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
    addEventListener(){}, removeEventListener(){}, appendChild(c){ return c; }, removeChild(){},
    insertBefore(c){ return c; }, setAttribute(){}, getAttribute(){ return null; }, removeAttribute(){},
    focus(){}, blur(){}, click(){}, closest(){ return null; }, remove(){},
    querySelector(){ return makeEl("div"); }, querySelectorAll(){ return []; },
    getBoundingClientRect(){ return { left: 0, top: 0, width: 100, height: 100 }; },
    getContext(){ return makeCtx(); },
    toDataURL(){ return "data:,"; }
  };
  return el;
}

const THREE = createTHREE();
const els = {};
const documentStub = {
  createElement: (tag) => makeEl(tag),
  createElementNS: (ns, tag) => makeEl(tag),   /* 1.41: выноски подписей режима «Обучение» — SVG-слой */
  createTextNode: (txt) => ({ nodeValue: txt, textContent: txt }),
  /* 1.42: ползунок разноса — как в разметке страницы (0): сцена при создании применяет разнос из сеанса, и значение
     заглушки «1» разносило бы сборку на 1 % (проверка висящих деталей видела сдвинутые группы) */
  getElementById: (id) => (els[id] || (els[id] = Object.assign(makeEl("div"), id === "p_explode" ? {value: "0"} : {}))),
  querySelector: () => makeEl("div"),
  querySelectorAll: () => [],
  addEventListener(){}, removeEventListener(){},
  body: makeEl("body"), documentElement: makeEl("html")
};
const windowStub = {
  devicePixelRatio: 1,
  addEventListener(){}, removeEventListener(){},
  matchMedia: () => ({ matches: false, addEventListener(){} }),
  requestAnimationFrame: () => 0,
  localStorage: { getItem: () => null, setItem(){}, removeItem(){} }
};
const sandbox = {
  THREE,
  window: windowStub, document: documentStub,
  requestAnimationFrame: () => 0, cancelAnimationFrame(){},
  localStorage: windowStub.localStorage,
  performance: { now: () => Date.now() },
  setTimeout: () => 0, clearTimeout(){}, setInterval: () => 0, clearInterval(){},
  console,
  themeColor: () => "#0b0f14",
  navigator: { userAgent: "vision" },
  location: { href: "vision://quadrex" }
};
windowStub.location = sandbox.location;
sandbox.window.document = documentStub;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

/* 1.39: узлы сборки — файлы src/model3d/units/*.js (реестр и узлы в порядке подключения index.html, сразу после assembly.js) */
const UNIT_FILES = [...fs.readFileSync(path.join(ROOT, "index.html"), "utf8").matchAll(/<script src="(src\/model3d\/units\/[^"]+)"><\/script>/g)].map(m => m[1]);
if(UNIT_FILES[0] !== "src/model3d/units/registry.js" || UNIT_FILES.length < 2){ console.error("VERIFY3D: FAIL — в index.html нет реестра и файлов узлов src/model3d/units/"); process.exit(1); }
for(const f of ["src/core/engine.js", "src/core/physics.js", "src/model3d/scene.js", "src/model3d/assembly-config.js", "src/core/inlet-bc.js", "src/model3d/vector-glyphs.js", "src/model3d/csg.js", "src/model3d/connections.js", "src/model3d/internals/tc110.js", "src/model3d/internals/cabinet.js", "src/model3d/internals/gauge.js", "src/model3d/internals/mvp.js", "src/model3d/inspection.js", "src/model3d/internals/boards.js", "src/model3d/internals/inlets.js", "src/model3d/internals/hv.js", "src/model3d/internals/valves.js", "src/model3d/internals/thermal.js", "src/model3d/internals/loom.js", "src/model3d/internals/cords.js", "src/model3d/internals/power.js", "src/model3d/purchased.js", "src/model3d/inlet-refractory.js", "src/model3d/inlet-modules.js", "src/model3d/assembly.js", ...UNIT_FILES]){
  const code = fs.readFileSync(path.join(ROOT, f), "utf8");
  vm.runInContext(code, sandbox, { filename: f });
}
// хук чтения currentPart из области видимости скриптов песочницы
const getPart = vm.runInContext("(() => { try { return currentPart; } catch(e){ return null; } })", sandbox);
setPartHook(() => { try { return getPart(); } catch(e){ return null; } });

const container = makeEl("div");
container.clientWidth = 1200; container.clientHeight = 800;
Object.assign(sandbox,windowStub);windowStub.QXBuildInlets=sandbox.QXBuildInlets;if(process.env.QX_INLET_MODE)windowStub.QXInlets.mode=process.env.QX_INLET_MODE;
vm.runInContext("globalThis.__buildScene = (c) => create3DScene(c);", sandbox);
sandbox.__buildScene(container);
fs.writeFileSync(path.join(OUT,"design-geometry.json"),JSON.stringify({inlet:windowStub.QXInletGeometry,heater:windowStub.QXHeaterGeometry,valve:windowStub.QXHotValveGeometry,nameplate:windowStub.QXNameplateLayout,mount:windowStub.QXValveMount,loading:windowStub.QXLoadingGeometry,transferVisual:windowStub.QXTransferVisual},null,2));
const scene = _scenes[0];
if(!scene){ console.error("SCENE NOT BUILT"); process.exit(1); }

/* ---------- сбор мешей с мировыми матрицами ---------- */
const meshes = []; // {verts(Float64Array world), tris, color, opacity, part, path?, tubeR?, cyl?, box?, inv?}
function collect(o, parentM){
  if(!o.visible) return;
  const m = new Matrix4().multiplyMatrices(parentM, o.localMatrix());
  if(o.isMesh && o.geometry && o.geometry.verts && o.geometry.verts.length){
    const worldMs = o.isInstancedMesh ? o._mats.map(im => new Matrix4().multiplyMatrices(m, im)) : [m];
    for(const wm of worldMs){
      const e = wm.elements, src = o.geometry.verts, n = src.length/3;
      const verts = new Float64Array(src.length);
      for(let i = 0; i < n; i++){
        const x = src[i*3], y = src[i*3+1], z = src[i*3+2];
        verts[i*3]   = e[0]*x + e[4]*y + e[8]*z  + e[12];
        verts[i*3+1] = e[1]*x + e[5]*y + e[9]*z  + e[13];
        verts[i*3+2] = e[2]*x + e[6]*y + e[10]*z + e[14];
      }
      const mat = o.material || {};
      const rec = {
        verts, tris: o.geometry.tris, part: o.userData?.part || o._part || "?",
        color: mat.color ? mat.color.getHex() : 0x888888,
        opacity: mat.transparent ? (mat.opacity !== undefined ? mat.opacity : 1) : 1,
      };
      if(o.geometry._path){
        rec.tubeR = o.geometry._tubeR;
      if(o.geometry._jacketBore) rec.jacketBore=o.geometry._jacketBore;
        rec.path = o.geometry._path.map(p => {
          const v = new Vector3(p.x, p.y, p.z);
          return v.applyMatrix4(wm);
        });
      }
      if(o.geometry._cyl){ rec.cyl = o.geometry._cyl; rec.inv = wm.invertAffine(); rec.origin = new Vector3().setFromMatrixPosition(wm); }
      if(o.geometry._box){ rec.box = o.geometry._box; rec.inv = wm.invertAffine(); rec.origin = new Vector3().setFromMatrixPosition(wm); }
      if(o.userData && o.userData.hollowBox) rec.hollowBox = true;   // панели с отверстиями (входы кабелей)
      // Канал трубы задан радиусом либо парой {outer,inner}. У кабеля
    // учитываем вписанный радиус оболочки, включая плоские грани.
    const bore=o.userData && o.userData.bore;
    if(bore)rec.bore=typeof bore==='number'?bore:bore.inner;
    if(o.userData?.jacketInner&&rec.jacketBore)rec.bore=Math.min(o.userData.jacketInner,rec.jacketBore);
      meshes.push(rec);
    }
  }
  for(const c of o.children) collect(c, m);
}
collect(scene, new Matrix4());
console.log(`MESHES: ${meshes.length}`);

/* ---------- геометрические проверки ---------- */
const quadCfg = vm.runInContext("quadConfig", sandbox);
const MMv = vm.runInContext("typeof MM !== 'undefined' ? MM : 0.1", sandbox);
const rodLen = quadCfg.rodLength * MMv;
const zQS = -rodLen/2, zQE = rodLen/2;

const tubes = meshes.filter(r => r.path && r.tubeR);
console.log(`TUBES: ${tubes.length}`);

// 1) CABLE-VIOLATIONS: тонкие жилы в апертуре пучка между стержнями.
// Порог радиуса = габарит апертуры (r0) + 0.3·r0: жила на rad 1.42–1.50 при r0=0.4
// это держатель стержней ЗА апертурой (между стержнями и стенкой), не дефект.
const APERTURE_R = Math.max(quadCfg.r0*MMv*1.3, 0.6);
let cableViol = 0;
tubes.forEach((tb, ti) => {
  if(tb.tubeR >= 0.1) return;
  tb.path.forEach((p, pi) => {
    if(pi <= 3) return;
    const rad = Math.hypot(p.x, p.y);
    if(rad < APERTURE_R && p.z > zQS + 0.02 && p.z < zQE - 0.02){
      cableViol++;
      console.log(`  перемычка#${ti} pt${pi} в апертуре пучка: rad=${rad.toFixed(3)} z=${p.z.toFixed(2)}`);
    }
  });
});
console.log(`CABLE-VIOLATIONS: ${cableViol}`);

// расстояние отрезок–отрезок
function segSegDist(a0, a1, b0, b1){
  const d1 = new Vector3().subVectors(a1, a0), d2 = new Vector3().subVectors(b1, b0);
  const r = new Vector3().subVectors(a0, b0);
  const A = d1.dot(d1), E = d2.dot(d2), F = d2.dot(r);
  let s = 0, t = 0;
  if(A <= 1e-12 && E <= 1e-12){ /* точки */ }
  else if(A <= 1e-12){ t = Math.min(1, Math.max(0, F/E)); }
  else {
    const C = d1.dot(r);
    if(E <= 1e-12){ s = Math.min(1, Math.max(0, -C/A)); }
    else {
      const B = d1.dot(d2), den = A*E - B*B;
      s = den > 1e-12 ? Math.min(1, Math.max(0, (B*F - C*E)/den)) : 0;
      t = (B*s + F)/E;
      if(t < 0){ t = 0; s = Math.min(1, Math.max(0, -C/A)); }
      else if(t > 1){ t = 1; s = Math.min(1, Math.max(0, (B - C)/A)); }
    }
  }
  const pa = a0.clone().addScaledVector(d1, s), pb = b0.clone().addScaledVector(d2, t);
  return { d: pa.distanceTo(pb), p: pa };
}
function polyPairMin(pa, pb, skipFracA = 0, skipFracB = 0){
  const na = pa.length, nb = pb.length;
  const a0 = Math.ceil(na*skipFracA), a1 = Math.floor(na*(1-skipFracA));
  const b0 = Math.ceil(nb*skipFracB), b1 = Math.floor(nb*(1-skipFracB));
  let best = { d: Infinity, p: null, ai: 0 };
  for(let i = a0; i < a1 - 1; i++) for(let j = b0; j < b1 - 1; j++){
    const r = segSegDist(pa[i], pa[i+1], pb[j], pb[j+1]);
    if(r.d < best.d) best = { d: r.d, p: r.p, ai: i };
  }
  return best;
}

// 2) FEEDER-PAIRS: жилы, подходящие к панели генератора (x конца > 4)
const feeders = tubes.filter(t => t.part === "cable" && t.path[t.path.length-1].x > 4.0);
console.log(`FEEDER-PAIRS: ${feeders.length} feeders`);
if(process.env.DUMP){
  feeders.forEach((f, i) => {
    console.log(`FEED#${i} r=${f.tubeR.toFixed(3)} ` + f.path.map(p => `(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)})`).join(" "));
  });
}
let fMin = Infinity, fOver = 0, fInfo = "";
for(let i = 0; i < feeders.length; i++) for(let j = i+1; j < feeders.length; j++){
  // Одна жила внутри другой считалась бы пересечением. Для полого кабеля
  // доказываем вхождение в канал по всей длине так же, как для TUBE-PAIRS-ALL.
  if(insideBore(feeders[i],feeders[j])||routedInJacket(feeders[i],feeders[j]))continue;
  const thr = (feeders[i].tubeR + feeders[j].tubeR)*0.9;
  const r = polyPairMin(feeders[i].path, feeders[j].path, 0.04, 0.04);
  if(r.d < fMin){ fMin = r.d; fInfo = `#${i}-#${j} @${r.p.x.toFixed(2)},${r.p.y.toFixed(2)},${r.p.z.toFixed(2)}`; }
  if(r.d < thr){ fOver++; console.log(`  FEEDER OVERLAP #${i}-#${j}: d=${r.d.toFixed(3)} thr=${thr.toFixed(3)} @${r.p.x.toFixed(2)},${r.p.y.toFixed(2)},${r.p.z.toFixed(2)}`); }
}
console.log(`FEEDER MIN-DIST: ${fMin.toFixed(3)} ${fInfo}  OVERLAPS: ${fOver}`);

// 3) GEN-CLIP: точки трубок внутри корпуса генератора
// bbox пересчитан под genPos.x=hR*3.1 (hR=3.0): X=[8.22..10.38], Y=[-0.7..0.8], Z=[-9.1..-6.4]
const GEN = windowStub.__qxGeneratorBox;
let genClip = 0;
tubes.forEach((tb, ti) => {
  if(tb.part!=='cable')return; // enclosure-owned mains and internal wires intentionally terminate inside it
  tb.path.forEach((p, pi) => {
    if(p.x > GEN.min[0]+.8 && p.x < GEN.max[0]-.2 && p.y > GEN.min[1] && p.y < GEN.max[1] && p.z > GEN.min[2] && p.z < GEN.max[2]){
      genClip++;
      console.log(`  GEN-CLIP tube#${ti}(${tb.part}) pt${pi} @${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`);
    }
  });
});
console.log(`GEN-CLIP: ${genClip}`);

// 4) TUBE-SOLID-PEN: точки трубок внутри твёрдых цилиндров/параллелепипедов
if(process.env.DUMP_TUBES){
  tubes.forEach((tb, ti) => {
    console.log(`TUBE#${ti} r=${tb.tubeR.toFixed(3)}: ` + tb.path.map(p => `(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)})`).join(" "));
  });
}
if(process.env.DUMP_SOLIDS){
  meshes.filter(r => (r.cyl && !r.cyl.open) || r.box).forEach(r => {
    const o = r.origin || {x:0,y:0,z:0};
    if(r.cyl) console.log(`SOLID cyl (${r.part}) o=(${o.x.toFixed(2)},${o.y.toFixed(2)},${o.z.toFixed(2)}) rt=${r.cyl.rt.toFixed(2)} rb=${r.cyl.rb.toFixed(2)} h=${r.cyl.h.toFixed(2)}${r.hollowBox?" [hollow]":""}`);
    else console.log(`SOLID box (${r.part}) o=(${o.x.toFixed(2)},${o.y.toFixed(2)},${o.z.toFixed(2)}) w=${r.box.w.toFixed(2)} h=${r.box.h.toFixed(2)} d=${r.box.d.toFixed(2)}${r.hollowBox?" [hollow]":""}`);
  });
}
const HOLLOW = new Set(["housing","sourceChamber","detectorChamber","bellows","pumpPort","gauge","flange","insulator","detectorConnector"]);
// кабели входного узла входят В ОТВЕРСТИЯ лицевой панели контроллера — это
// штатный стык (панель holedPlate с настоящими отверстиями), а не протыкание.
// Список боксов корпуса контроллера помечается полым классом:
const solids = meshes.filter(r => (r.cyl && !r.cyl.open) || r.box)
  .filter(r => !HOLLOW.has(r.part) && !r.hollowBox);
let solidPen = 0;
tubes.forEach((tb, ti) => {
  const n = tb.path.length;
  const ends = [tb.path[0], tb.path[n-1]];
  solids.forEach(sl => {
    if(ends.some(e => e.distanceTo(sl.origin) < 0.8)) return; // стыкуемые детали у концов
    for(let pi = Math.ceil(n*0.1); pi < n*0.9; pi++){
      const p = tb.path[pi];
      const lp = p.clone().applyMatrix4(sl.inv);
      let inside = false;
      if(sl.cyl){
        const h = sl.cyl.h*0.92;
        if(Math.abs(lp.y) < h/2){
          const f = (lp.y + sl.cyl.h/2)/sl.cyl.h;
          const rr = sl.cyl.rb + (sl.cyl.rt - sl.cyl.rb)*f;
          if(Math.hypot(lp.x, lp.z) < rr*0.98 - tb.tubeR*0.3) inside = true;
        }
      } else if(sl.box){
        if(Math.abs(lp.x) < sl.box.w/2*0.95 && Math.abs(lp.y) < sl.box.h/2*0.95 && Math.abs(lp.z) < sl.box.d/2*0.95) inside = true;
      }
      if(inside){
        solidPen++;
        console.log(`  TUBE-SOLID-PEN tube#${ti}(${tb.part}) pt${pi} внутри ${sl.part} @${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`);
        break;
      }
    }
  });
});
console.log(`TUBE-SOLID-PEN: ${solidPen}`);

// 5) TUBE-PAIRS-ALL: все пары трубок (12% концов пропускаем — легальные стыки).
// Коаксиальные пары (внешняя труба + внутренняя расточка на одном пути) исключаются:
// это одно физическое тело, например стенка канала SEM и его тёмный просвет.
function coaxial(a, b){
  if(Math.abs(a.tubeR - b.tubeR) < 1e-9) return false;
  const [out, inn] = a.tubeR > b.tubeR ? [a, b] : [b, a];
  if(inn.tubeR > out.tubeR*0.99) return false;
  if(out.path.length !== inn.path.length) return false;
  for(let k = 0; k < out.path.length; k++)
    if(out.path[k].distanceTo(inn.path[k]) > 1e-6) return false;
  return true;
}
/* 1.44: тонкая трубка целиком в канале полой трубки (у внешней задан userData.bore — радиус канала): каждая точка оси
   внутренней трубки отстоит от оси внешней не больше чем на bore − tubeR внутренней. Такая пара — не пересечение. */
function insideBore(a, b){
  const [out, inn] = a.tubeR > b.tubeR ? [a, b] : [b, a];
  if(!Number.isFinite(out.bore) || !(out.bore > inn.tubeR && out.bore < out.tubeR)) return false;
  const lim = out.bore - inn.tubeR, P = out.path;
  for(const q of inn.path){
    let best = Infinity;
    for(let k = 0; k + 1 < P.length; k++){
      const A = P[k], B = P[k+1], ab = B.clone().sub(A), t = Math.max(0, Math.min(1, q.clone().sub(A).dot(ab)/Math.max(ab.lengthSq(), 1e-12)));
      best = Math.min(best, A.clone().addScaledVector(ab, t).distanceTo(q));
    }
    if(best > lim) return false;
  }
  return true;
}
/* У кабеля в общей оболочке концы жил расходятся к выводам за торцами.
   Сопоставляем ВСЕ сечения с внутренней апофемой и проверяем направление
   выхода веера из обоих торцов. Если жила проходит сквозь стенку, пара
   остаётся в общей проверке, в том числе на первом и последнем сечениях. */
function routedInJacket(a,b){
  const [outer,inner]=a.tubeR>b.tubeR?[a,b]:[b,a];
  if(!(outer.jacketBore>inner.tubeR && outer.jacketBore<outer.tubeR))return false;
  const P=outer.path, Q=inner.path, limit=outer.jacketBore-inner.tubeR;
  let first=0;
  for(let i=1;i<Q.length;i++)if(Q[i].distanceTo(P[0])<Q[first].distanceTo(P[0]))first=i;
  const last=first+P.length-1;
  if(first<1 || last>=Q.length-1)return false;
  for(let i=0;i<P.length;i++)if(Q[i+first].distanceTo(P[i])>limit)return false;
  for(const side of [-1,1]){
    const j=side<0?0:P.length-1, end=P[j], dir=end.clone().sub(P[j-side]).normalize();
    for(let k=first+j+side;k>=0&&k<Q.length;k+=side){
      const delta=Q[k].clone().sub(end), d=delta.dot(dir);
      if(d<0 || d<inner.tubeR && delta.addScaledVector(dir,-d).length()>limit)return false;
    }
  }
  return true;
}
const pairReports = [];
let allMin = Infinity, allOver = 0;
for(let i = 0; i < tubes.length; i++) for(let j = i+1; j < tubes.length; j++){
  if(routedInJacket(tubes[i],tubes[j])) continue;
  if(coaxial(tubes[i], tubes[j])) continue;            // одно тело: стенка + канал
  if(insideBore(tubes[i], tubes[j])) continue;          // 1.44: деталь в канале полой трубки (пружина в шланге)
  const thr = (tubes[i].tubeR + tubes[j].tubeR)*0.85;
  const r = polyPairMin(tubes[i].path, tubes[j].path, 0.12, 0.12);
  if(r.d < allMin) allMin = r.d;
  pairReports.push({ i, j, d: r.d, thr, p: r.p });
  if(r.d < thr) allOver++;
}
pairReports.sort((a, b) => (a.d - a.thr) - (b.d - b.thr));
for(const pr of pairReports.slice(0, 10)){
  console.log(`  PAIR ${tubes[pr.i].part}#${pr.i}-${tubes[pr.j].part}#${pr.j} min=${pr.d.toFixed(3)} at=${pr.p.x.toFixed(3)},${pr.p.y.toFixed(3)},${pr.p.z.toFixed(3)} thr=${pr.thr.toFixed(3)} ${pr.d < pr.thr ? "OVER" : "ok"}`);
  if(pr.d < pr.thr){                                   // диагностика: концы зауженной пары
    const ends = t => t.path.map(p => `(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)})`).slice(0, 2)
      .concat(["..."], t.path.slice(-2).map(p => `(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)})`)).join(" ");
    console.log(`    tube#${pr.i} r=${tubes[pr.i].tubeR.toFixed(3)}: ${ends(tubes[pr.i])}`);
    console.log(`    tube#${pr.j} r=${tubes[pr.j].tubeR.toFixed(3)}: ${ends(tubes[pr.j])}`);
  }
}
console.log(`TUBE-PAIRS-ALL: ${tubes.length} tubes MIN ${allMin.toFixed(3)} OVERLAPS: ${allOver}`);

// 6) ORPHANS: меши, чей AABB (+0.06) не касается ни одного другого
const boxes = meshes.map(r => {
  const b = { min: [Infinity,Infinity,Infinity], max: [-Infinity,-Infinity,-Infinity] };
  for(let i = 0; i < r.verts.length; i += 3){
    for(let k = 0; k < 3; k++){
      if(r.verts[i+k] < b.min[k]) b.min[k] = r.verts[i+k];
      if(r.verts[i+k] > b.max[k]) b.max[k] = r.verts[i+k];
    }
  }
  return b;
});
let orphans = 0;
const TOL = 0.06;
for(let i = 0; i < boxes.length; i++){
  let touch = false;
  for(let j = 0; j < boxes.length && !touch; j++){
    if(i === j) continue;
    touch = boxes[i].min[0] - TOL < boxes[j].max[0] && boxes[i].max[0] + TOL > boxes[j].min[0]
         && boxes[i].min[1] - TOL < boxes[j].max[1] && boxes[i].max[1] + TOL > boxes[j].min[1]
         && boxes[i].min[2] - TOL < boxes[j].max[2] && boxes[i].max[2] + TOL > boxes[j].min[2];
  }
  if(!touch){
    orphans++;
    console.log(`  ORPHAN #${i} (${meshes[i].part}) bbox [${boxes[i].min.map(v=>v.toFixed(2))}]..[${boxes[i].max.map(v=>v.toFixed(2))}]`);
  }
}
console.log(`ORPHANS: ${orphans}`);

if(process.env.DUMPCC){
  const R = {min:[-5,-2.5,-37], max:[9,6,-23]};
  const idx = [];
  boxes.forEach((b,i)=>{ if(b.min[0]>R.min[0]&&b.max[0]<R.max[0]&&b.min[1]>R.min[1]&&b.max[1]<R.max[1]&&b.min[2]>R.min[2]&&b.max[2]<R.max[2]) idx.push(i); });
  const T2 = +process.env.DUMPCC || 0.005;
  const par = new Map(idx.map(i=>[i,i]));
  const f = i => { while(par.get(i)!==i){ par.set(i, par.get(par.get(i))); i = par.get(i);} return i; };
  for(let a=0;a<idx.length;a++) for(let c=a+1;c<idx.length;c++){
    const i=idx[a], j=idx[c], A=boxes[i], B=boxes[j];
    if(A.min[0]-T2<B.max[0]&&A.max[0]+T2>B.min[0]&&A.min[1]-T2<B.max[1]&&A.max[1]+T2>B.min[1]&&A.min[2]-T2<B.max[2]&&A.max[2]+T2>B.min[2]) par.set(f(i), f(j));
  }
  const comps = new Map();
  idx.forEach(i=>{ const r=f(i); if(!comps.has(r)) comps.set(r,[]); comps.get(r).push(i); });
  console.log('CC count', comps.size, 'meshes', idx.length);
  [...comps.values()].sort((a,b)=>a.length-b.length).forEach(cs=>{
    if(cs.length>200) { console.log('  BIG', cs.length); return; }
    const mn=[Infinity,Infinity,Infinity], mx=[-Infinity,-Infinity,-Infinity];
    cs.forEach(i=>{ for(let k=0;k<3;k++){ mn[k]=Math.min(mn[k],boxes[i].min[k]); mx[k]=Math.max(mx[k],boxes[i].max[k]); } });
    const parts=[...new Set(cs.map(i=>meshes[i].part))].join(',');
    console.log('  CC n='+cs.length, parts, '['+mn.map(v=>v.toFixed(2))+']..['+mx.map(v=>v.toFixed(2))+']', cs.slice(0,6).map(i=>'#'+i+':'+meshes[i].color.toString(16)).join(' '));
  });
}
// 7) SOLID-SOLID: глубокие пересечения ТВЁРДЫХ тел между собой (баллон↔рама,
//    корпус↔стойка и т.п.). TUBE-SOLID-PEN ловит только трубки против тел —
//    пересечение двух «сытых» деталей раньше не проверялось вовсе.
//    КРИТЕРИЙ НАРУШЕНИЯ: меньшее тело погружено в большее ВНУТРИ по ≥2 осям
//    глубже 65% габарита меньшего, при этом большее — ОБЪЁМНЫЙ агрегат
//    (объём ≥ 0.35 юн³, все три габарита ≥ 0.35): баллон, корпус, насос.
//    ЛЕГАЛЬНЫЕ КРЕПЛЕНИЯ (исключения, проверены по фактической сборке):
//      · большее тело = frame — несущая рама: агрегаты ставятся на неё
//        монтажными лапами/юбками (магсепаратор, турбонасос, генератор,
//        входной узел) — посадка на лонжерон не «влезание внутрь»;
//      · pumpPort → turbo: патрубки откачки вделаны в блок насоса (фланец);
//      · cable → rod: жилы держателей стержней за апертурой (крепёж);
//      · repeller → hvFeed, evaporationFurnace ↔ leakValve: осевые стыки
//        тракта (электрод в вводе ВН, печь к натекателю).
const MIN_SMALL_VOL = 0.004;   // мелкие детали (болты, сегменты) не проверяем
const BIG_AGG_VOL = 0.35;      // объём «агрегата», в который нельзя влезать
const IMMERSE_FRAC = 0.65;     // погружение меньшего тела по оси = «внутри»
const MIN_DIM = 0.35;          // все габариты агрегата ≥ 0.35 (исключает плиты)
const LEGAL_STEEL_PAIRS = new Set([  // [small.part→big.part] законной посадки
  "pumpPort→turbo", "cable→rod", "repeller→hvFeed",
  "evaporationFurnace→leakValve", "leakValve→evaporationFurnace"
]);
const solidsAll = meshes.filter(r => (r.cyl && !r.cyl.open) || r.box)
  .map((r, i) => {
    // AABB из вершин (точнее, чем box-метаданные для повёрнутых тел)
    const b = { min: [Infinity,Infinity,Infinity], max: [-Infinity,-Infinity,-Infinity] };
    for(let k = 0; k < r.verts.length; k += 3){
      for(let a = 0; a < 3; a++){
        const v = r.verts[k+a];
        if(v < b.min[a]) b.min[a] = v;
        if(v > b.max[a]) b.max[a] = v;
      }
    }
    const size = [0,1,2].map(a => b.max[a]-b.min[a]);
    return { r, idx: i, b, size, vol: size[0]*size[1]*size[2] };
  })
  .filter(s => s.vol > MIN_SMALL_VOL);
let solidSolid = 0;
for(let i = 0; i < solidsAll.length; i++){
  for(let j = i+1; j < solidsAll.length; j++){
    const A = solidsAll[i], B = solidsAll[j];
    if(A.r.hollowBox || B.r.hollowBox) continue;     // панели с отверстиями — вводы
    if(A.r.part === B.r.part) continue;              // детали одного узла стыкуются штатно
    // большее тело должно быть объёмным агрегатом (не плитой/лонжероном)
    const [big, small] = A.vol >= B.vol ? [A, B] : [B, A];
    if(big.vol < BIG_AGG_VOL) continue;
    if(big.size.some(s => s < MIN_DIM)) continue;    // плита/лонжерон — несущая, посадка легальна
    if(big.r.part === "frame") continue;             // рама: агрегаты крепятся на неё (лапы/юбки)
    if(LEGAL_STEEL_PAIRS.has(`${small.r.part}→${big.r.part}`)) continue;  // стыки тракта/крепёж
    // AABB-перекрытие
    const pen = [0,1,2].map(a => Math.min(A.b.max[a], B.b.max[a]) - Math.max(A.b.min[a], B.b.min[a]));
    if(pen.some(p => p <= 0)) continue;
    // Ignore only a shallow mating seam (<0.2 mm) along one axis.
    if(Math.min(...pen)<.02 && pen.some((p,a)=>p/Math.max(small.size[a],1e-9)<.03))continue;
    // погружение МЕНЬШЕГО тела внутрь большего по каждой оси
    const immerse = pen.map((p, a) => p / Math.max(small.size[a], 1e-9));
    const deepAxes = immerse.filter(f => f >= IMMERSE_FRAC).length;
    if(deepAxes < 2) continue;                       // глубоко только по одной оси — стык/посадка
    // A fully rotated box can enclose a neighbouring parallel plate in its world AABB
    // even when a real gap exists. Any separating box face proves disjointness.
    const disjointAlongBoxFace=(box, other)=>{
      if(!box.box)return false;
      const bounds=[box.box.w,box.box.h,box.box.d].map(v=>v/2);
      const hi=[-Infinity,-Infinity,-Infinity],lo=[Infinity,Infinity,Infinity];
      for(let k=0;k<other.verts.length;k+=3){
        const v=new Vector3(other.verts[k],other.verts[k+1],other.verts[k+2]).applyMatrix4(box.inv);
        [v.x,v.y,v.z].forEach((n,a)=>{lo[a]=Math.min(lo[a],n);hi[a]=Math.max(hi[a],n);});
      }
      return bounds.some((h,a)=>lo[a]>=h-1e-7||hi[a]<=-h+1e-7);
    };
    if(disjointAlongBoxFace(A.r,B.r)||disjointAlongBoxFace(B.r,A.r))continue;
    solidSolid++;
    console.log(`  SOLID-SOLID ${small.r.part}#${small.idx} ВНУТРИ ${big.r.part}#${big.idx}: immerse=[${immerse.map(f=>f.toFixed(2))}] @small=(${small.b.min.map(v=>v.toFixed(1))})..(${small.b.max.map(v=>v.toFixed(1))}) big=(${big.b.min.map(v=>v.toFixed(1))})..(${big.b.max.map(v=>v.toFixed(1))})`);
  }
}
console.log(`SOLID-SOLID: ${solidSolid}`);

/* ---------- растеризатор ---------- */
function crc32(buf){
  if(zlib.crc32) return zlib.crc32(buf) >>> 0;
  let c, crc = 0xFFFFFFFF;
  for(let n = 0; n < buf.length; n++){
    c = (crc ^ buf[n]) & 0xFF;
    for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data){
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function writePNG(file, W, H, rgb){
  const raw = Buffer.alloc(H*(W*3 + 1));
  for(let y = 0; y < H; y++){
    raw[y*(W*3+1)] = 0;
    rgb.copy(raw, y*(W*3+1) + 1, y*W*3, (y+1)*W*3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 6 })),
    chunk("IEND", Buffer.alloc(0))
  ]);
  fs.writeFileSync(file, png);
}

const W = 960, H = 640;
function renderView(view){
  const eye = new Vector3(...view.eye), tgt = new Vector3(...view.tgt);
  const fwd = new Vector3().subVectors(tgt, eye).normalize();
  let up = new Vector3(0, 1, 0);
  const right = new Vector3().crossVectors(fwd, up).normalize();
  up = new Vector3().crossVectors(right, fwd).normalize();
  const tanF = Math.tan(view.fov*Math.PI/360), aspect = W/H;
  const zbuf = new Float64Array(W*H).fill(Infinity);
  const rgb = Buffer.alloc(W*H*3);
  // фон — тёмный градиент
  for(let y = 0; y < H; y++) for(let x = 0; x < W; x++){
    const i = (y*W + x)*3, g = 18 + Math.round(14*y/H);
    rgb[i] = g - 4; rgb[i+1] = g; rgb[i+2] = g + 6;
  }
  const L1 = new Vector3(0.5, 0.8, 0.55).normalize(), L2 = new Vector3(-0.6, -0.3, -0.5).normalize();
  const project = (p) => {
    const d = new Vector3().subVectors(p, eye);
    const zc = d.dot(fwd);
    if(zc < 0.05) return null;
    return { x: (d.dot(right)/zc/(tanF*aspect) + 1)/2*W, y: (1 - d.dot(up)/zc/tanF)/2*H, z: zc };
  };
  const passes = [meshes.filter(r => r.opacity >= 0.55), meshes.filter(r => r.opacity < 0.55 && r.opacity > 0.05)];
  passes.forEach((pass, passIdx) => {
    for(const rec of pass){
      const cr = (rec.color >> 16) & 255, cg = (rec.color >> 8) & 255, cb = rec.color & 255;
      const vs = rec.verts, tris = rec.tris;
      const proj = [];
      for(let i = 0; i < vs.length/3; i++) proj.push(project(new Vector3(vs[i*3], vs[i*3+1], vs[i*3+2])));
      for(let t = 0; t < tris.length; t += 3){
        const a = proj[tris[t]], b = proj[tris[t+1]], c = proj[tris[t+2]];
        if(!a || !b || !c) continue;
        // нормаль в мире
        const i0 = tris[t]*3, i1 = tris[t+1]*3, i2 = tris[t+2]*3;
        const e1 = new Vector3(vs[i1]-vs[i0], vs[i1+1]-vs[i0+1], vs[i1+2]-vs[i0+2]);
        const e2 = new Vector3(vs[i2]-vs[i0], vs[i2+1]-vs[i0+1], vs[i2+2]-vs[i0+2]);
        const nrm = new Vector3().crossVectors(e1, e2).normalize();
        const shade = 0.32 + 0.55*Math.abs(nrm.dot(L1)) + 0.18*Math.abs(nrm.dot(L2));
        const R = Math.min(255, cr*shade), G = Math.min(255, cg*shade), B = Math.min(255, cb*shade);
        const minX = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))), maxX = Math.min(W-1, Math.ceil(Math.max(a.x, b.x, c.x)));
        const minY = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))), maxY = Math.min(H-1, Math.ceil(Math.max(a.y, b.y, c.y)));
        if(maxX < minX || maxY < minY) continue;
        const d = (b.y - c.y)*(a.x - c.x) + (c.x - b.x)*(a.y - c.y);
        if(Math.abs(d) < 1e-9) continue;
        for(let py = minY; py <= maxY; py++) for(let px = minX; px <= maxX; px++){
          const w1 = ((b.y - c.y)*(px - c.x) + (c.x - b.x)*(py - c.y))/d;
          const w2 = ((c.y - a.y)*(px - c.x) + (a.x - c.x)*(py - c.y))/d;
          const w3 = 1 - w1 - w2;
          if(w1 < 0 || w2 < 0 || w3 < 0) continue;
          const z = a.z*w1 + b.z*w2 + c.z*w3;
          const idx = py*W + px;
          if(z >= zbuf[idx]) continue;
          const o = idx*3;
          if(passIdx === 0){
            zbuf[idx] = z;
            rgb[o] = R; rgb[o+1] = G; rgb[o+2] = B;
          } else {
            const al = Math.max(0.18, rec.opacity);
            rgb[o] = rgb[o]*(1-al) + R*al; rgb[o+1] = rgb[o+1]*(1-al) + G*al; rgb[o+2] = rgb[o+2]*(1-al) + B*al;
          }
        }
      }
    }
  });
  const file = path.join(OUT, view.name + ".png");
  writePNG(file, W, H, rgb);
  console.log(`RENDERED ${file}`);
}

const VIEWS = [
  { name: "v1_overview",   eye: [16, 10, 18],      tgt: [0, -0.5, 0],          fov: 40 },
  { name: "v10_conn",      eye: [2.4, 1.5, -8.3],  tgt: [4.75, 0.15, -8.25],   fov: 42 },
  { name: "v11_ft",        eye: [5.6, 3.4, -4.9],  tgt: [3.55, 1.1, -6.35],    fov: 30 },
  { name: "v12_pump",      eye: [-3.6, -6.6, 3.2], tgt: [0, -3.6, 0],          fov: 46 },
  { name: "v13_gen",       eye: [8.6, 3.2, -12.2], tgt: [5.1, 0.2, -7.9],      fov: 40 },
  { name: "v14_pumps",     eye: [7.6, -4.4, 7.8],  tgt: [2.7, -6.1, 0],        fov: 42 },
  { name: "v15_ft",        eye: [5.8, 3.6, -5.0],  tgt: [3.5, 1.05, -6.35],    fov: 26 },
  /* сепаратор (z ~ -17.6): близкие и средние ракурсы */
  { name: "s1_sep",        eye: [6, 3.5, -13.5],   tgt: [0, 1.0, -17.6],       fov: 40 },
  { name: "s2_sep_side",   eye: [0.5, 1.5, -17.8], tgt: [0, 1.0, -17.6],       fov: 40 },
  { name: "s3_sep_close",  eye: [2.6, 2.0, -15.4], tgt: [0, 1.0, -17.6],       fov: 36 },
  { name: "s4_sep_front",  eye: [0, 1.2, -12.5],   tgt: [0, 1.0, -17.6],       fov: 40 },
  { name: "s5_sep_top",    eye: [0, 7.5, -17.5],   tgt: [0, 0.5, -17.6],       fov: 42 },
  /* вход проб (z ~ -29.6) */
  { name: "i1_inlet",      eye: [7, 3.2, -25.5],   tgt: [0, 0.2, -29.6],       fov: 40 },
  { name: "i2_inlet_side", eye: [1.0, 1.5, -29.8], tgt: [0, 0.2, -29.6],       fov: 40 },
  { name: "i3_inlet_close",eye: [3.2, 1.8, -27.0], tgt: [0, 0.3, -29.4],       fov: 34 },
  { name: "i4_inlet_back", eye: [0, 1.0, -33.5],   tgt: [0, 0.2, -29.8],       fov: 40 },
  { name: "i5_inlet_top",  eye: [0, 7.0, -29.5],   tgt: [0, 0.3, -29.4],       fov: 42 },
  { name: "i6_inlet_left", eye: [-6.5, 2.6, -26.5], tgt: [0, 0.4, -29.6],       fov: 40 },
  { name: "i7_inlet_leak", eye: [4.2, 1.6, -33.2],  tgt: [0, 0.2, -30.8],       fov: 36 },
  { name: "i8_inlet_wide", eye: [10, 5, -22],       tgt: [2.5, -1.5, -30.5],    fov: 46 },
  { name: "i9_port_top", eye: [1.8, 4.6, -25.9], tgt: [0, 3.0, -27.77], fov: 40 },
  { name: "i10_capi", eye: [2.6, 1.6, -27.6], tgt: [-0.5, 0.4, -24.8], fov: 44 },
  { name: "i11_tl_top", eye: [-1.0, 7.5, -27.5], tgt: [-0.8, 0.5, -27.5], fov: 50 },
  /* газовый баллон (x≈5.2, z≈-32.9): поддон, редуктор, манометры, трасса KF */
  { name: "g1_bottle_close",eye: [7.6, -1.4, -30.6],  tgt: [5.0, -6.0, -33.4],   fov: 40 },
  { name: "g2_bottle_top",  eye: [9.8, -1.6, -30.9],  tgt: [5.2, -6.4, -34.9],   fov: 42 },
  { name: "g3_bottle_valve",eye: [2.2, -1.2, -30.4],  tgt: [5.2, -3.4, -32.7],   fov: 36 },
  { name: "g4_manometers", eye: [3.4, -2.4, -30.9],  tgt: [4.9, -3.0, -32.8],   fov: 30 },
  { name: "g5_bottle_side",eye: [5.4, -3.0, -27.6],  tgt: [5.2, -5.0, -32.9],   fov: 40 },
  { name: "g6_bottle_front",eye: [5.2, -2.8, -26.8], tgt: [5.2, -3.6, -32.9],   fov: 38 },
  /* единый электрический блок (x 32…54, z −9…13; лицо +X к оператору, тыл −X к прибору)
     и форвакуумный насос MVP 015-2 (x≈35, z≈32) — ракурсы ревизии 1.31 */
  { name: "c1_ctrl_face",   eye: [66, 2.0, 6.0],    tgt: [54, -2.4, -1.0],      fov: 36 },
  { name: "c2_ctrl_face_hi",eye: [64, 9.0, 2.0],    tgt: [54, 4.0, 1.0],        fov: 38 },
  { name: "c3_ctrl_rear",   eye: [22, 4.0, -2.0],   tgt: [32, 0.0, 2.0],        fov: 42 },
  { name: "c4_ctrl_bottom", eye: [26, -6.5, 8.0],   tgt: [32, -6.0, 2.0],       fov: 40 },
  { name: "c5_ctrl_wires",  eye: [24, -5.0, -4.0],  tgt: [31, -5.4, 2.4],       fov: 36 },
  { name: "p1_pump",        eye: [48, 6.0, 50.0],   tgt: [35, -1.5, 32.0],      fov: 40 },
  { name: "p2_pump_heads",  eye: [10, 4.0, 40.0],   tgt: [25, -1.0, 32.0],      fov: 40 },
];
/* Выбор ракурсов: node tools/vision/render.mjs [view ...] — только затребованные;
   без аргументов и 'all' — все (полный контрольный прогон). Рендер выборки
   не отменяет проверок: геометрия всегда проверяется целиком. */
const REQUESTED = process.argv.slice(2);
let renderList = VIEWS;
if(REQUESTED.length && !(REQUESTED.length === 1 && REQUESTED[0] === "all")){
  const known = new Set(VIEWS.map(v => v.name));
  const bad = REQUESTED.filter(v => !known.has(v));
  if(bad.length){
    console.error("UNKNOWN VIEWS: " + bad.join(", ") + "\nДоступные: " + [...known].join(", "));
    process.exit(1);
  }
  renderList = VIEWS.filter(v => REQUESTED.includes(v.name));
}
const renderedViews = [];
if(!process.env.NORENDER) renderList.forEach(v => { renderView(v); renderedViews.push(v.name); });

/* ---------- итоговый вердикт: exit code 1 при любом нарушении ---------- */
/* Это тест, а не лог: агент должен воспринимать неуспех как провал правки. */
const failures = [];
if(cableViol > 0)     failures.push(`CABLE-VIOLATIONS=${cableViol}`);
if(fOver > 0)         failures.push(`FEEDER-OVERLAPS=${fOver}`);
if(genClip > 0)       failures.push(`GEN-CLIP=${genClip}`);
if(solidPen > 0)      failures.push(`TUBE-SOLID-PEN=${solidPen}`);
if(allOver > 0)       failures.push(`TUBE-PAIR-OVERLAPS=${allOver}`);
if(orphans > 0)       failures.push(`ORPHANS=${orphans}`);
if(solidSolid > 0)    failures.push(`SOLID-SOLID=${solidSolid}`);
if(failures.length){
  console.error("VERIFY3D: FAIL — " + failures.join(", "));
  console.error("  Координаты нарушений — в строках выше. Правь по координатам, не перебором.");
  process.exit(1);
}
console.log("VERIFY3D: OK — 0 нарушений, " + meshes.length + " мешей, " + tubes.length + " трубок");

/* manifest прогона: штамп для MCP qx_render3d — картинка считается свежей,
   только если render.mjs отработал ПОСЛЕ последней правки src/model3d/. */
try {
  fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify({
    stamp: new Date().toISOString(),
    views: renderedViews
  }, null, 2));
} catch(e) { /* штамп не критичен для CLI-прогона */ }
