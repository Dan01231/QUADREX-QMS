/* 1.39: исходники 3D-модели для проверок по тексту. С 1.39 код узлов сборки живёт в src/model3d/units/*.js, поэтому
   проверка «такая строка есть в модели» читает assembly.js вместе с файлами узлов — в порядке подключения index.html. */
import fs from 'node:fs'; import path from 'node:path';
export function unitFiles(root){
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  return [...html.matchAll(/<script src="(src\/model3d\/units\/[^"]+)"><\/script>/g)].map(m => m[1]);
}
export function modelSources(root){
  return ['src/model3d/assembly.js', ...unitFiles(root)].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
}
