// Загрузка расчётного ядра QUADREX-QMS в Node (vm), как в tests/engineering-regression.mjs — для проверки расчётов текущей версии
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
/* каталог результатов: QX_REPORT_OUT или validation/current/report */
export const OUT = process.env.QX_REPORT_OUT || path.join(ROOT, 'validation/current/report');
fs.mkdirSync(OUT, {recursive: true});
export function loadCore(extra = []){
  const c = {console, Math, Date, performance, localStorage: {getItem: () => null, setItem: () => {}, removeItem: () => {}}}; c.window = c; vm.createContext(c);
  for(const f of ['src/core/reaction-db.js','src/core/engine.js','src/core/physics.js','src/core/inlet-engineering.js','src/core/inlet-flow.js',
                  'src/core/vacuum-network.js','src/core/inlet-thermal.js','src/model3d/assembly-config.js','src/model3d/scene.js', ...extra])
    vm.runInContext(fs.readFileSync(ROOT + '/' + f, 'utf8'), c, {filename: f});
  return x => vm.runInContext(x, c);
}
