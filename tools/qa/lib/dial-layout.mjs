/* 1.41. Раскладка циферблатов манометров: цифры шкал bar и МПа, подписи, риски и ступица стрелки не пересекаются.
   check(spec, margin = 0.04, hubR = 0.30) → массив находок (пустой — раскладка чистая). spec — объект, который получает
   QXVectorGlyphs.gauge (его можно перехватить в странице до сборки сцены). Боксы текста строятся по метрикам того же
   векторного шрифта (src/model3d/vector-glyphs.js): ширина строки × кегль, высота — прописная. Проверяются:
     • попарные пересечения боксов (цифры bar, цифры МПа, подписи) с зазором margin (0,04 ед. = 0,4 мм);
     • заход бокса в сектор шкалы за окружность концов больших рисок (r0 − maj) с тем же зазором;
     • выход за 93 % радиуса диска и заход на ступицу стрелки радиусом hubR.
   Отдельно: в подписях нет разделителя «·» (замечание 1.41). */
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ctx = {window: {}}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/model3d/vector-glyphs.js'), 'utf8'), ctx, {filename: 'vector-glyphs.js'});
const VG = ctx.window.QXVectorGlyphs, F = VG.font;
export function boxes(sp){
  /* поворот разметки (sp.rot) переносит её жёстко — проверка ведётся в собственной системе циферблата */
  const D = Math.PI/180;
  const A = v => (sp.a0 - sp.sweep*v/sp.max)*D, P = (v, r) => [r*Math.cos(A(v)), r*Math.sin(A(v))];
  const capH = s => s*F.cap/F.upm, out = [];
  const tb = (str, x, y, size, bold, kind) => { const w = VG.width(str, bold)*size, h = capH(size); out.push({kind, str, x0: x - w/2, x1: x + w/2, y0: y - h/2, y1: y + h/2}); };
  for(const v of sp.majors) { const [x, y] = P(v, sp.nums.r); tb(String(v), x, y, sp.nums.size, sp.nums.bold !== false, 'num'); }
  if(sp.sub) for(const v of sp.sub.values) { const [x, y] = P(v*sp.sub.k, sp.sub.r); tb(String(v).replace('.', ','), x, y, sp.sub.size, !!sp.sub.bold, 'sub'); }
  for(const l of sp.labels || []) tb(l.t, l.x || 0, l.y, l.size, !!l.bold, 'label');
  return out;
}
export function check(sp, margin = .04, hubR = .30){
  const out = boxes(sp), bad = [], tickInner = sp.tick.r0 - sp.tick.maj;
  const ov = (a, b) => !(a.x1 + margin <= b.x0 || b.x1 + margin <= a.x0 || a.y1 + margin <= b.y0 || b.y1 + margin <= a.y0);
  for(let i = 0; i < out.length; i++) for(let j = i + 1; j < out.length; j++) if(ov(out[i], out[j])) bad.push(out[i].str + ' × ' + out[j].str);
  const D = Math.PI/180, a1 = sp.a0*D, a2 = (sp.a0 - sp.sweep)*D;
  const inSweep = (x, y) => { let a = Math.atan2(y, x); while(a > a1) a -= 2*Math.PI; while(a < a2) a += 2*Math.PI; return a <= a1 + 1e-9 && a >= a2 - 1e-9; };
  for(const b of out){
    const pts = []; for(let k = 0; k <= 8; k++){ const t = k/8; pts.push([b.x0 + (b.x1 - b.x0)*t, b.y0], [b.x0 + (b.x1 - b.x0)*t, b.y1], [b.x0, b.y0 + (b.y1 - b.y0)*t], [b.x1, b.y0 + (b.y1 - b.y0)*t]); }
    let worst = 0; for(const [x, y] of pts){ const r = Math.hypot(x, y); if(inSweep(x, y) && r > tickInner - margin) worst = Math.max(worst, r); }
    if(worst) bad.push(b.str + ' × риски (' + worst.toFixed(3) + ' > ' + (tickInner - margin).toFixed(3) + ')');
    const far = Math.max(...pts.map(([x, y]) => Math.hypot(x, y))); if(far > sp.R*.93) bad.push(b.str + ' × край диска');
    const nx = Math.max(b.x0, Math.min(0, b.x1)), ny = Math.max(b.y0, Math.min(0, b.y1));
    if(Math.hypot(nx, ny) < hubR + margin) bad.push(b.str + ' × ступица');
    if(b.kind === 'label' && /·/.test(b.str)) bad.push(b.str + ' × разделитель «·»');
  }
  return bad;
}
