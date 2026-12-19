// Обновление только по явному запросу npm run vendor. Сборка работает без сети.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VENDORS, checkVendor } from './vendor-files.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const downloads = [];
for (const v of VENDORS) {
  const res = await fetch(v.url, {signal: AbortSignal.timeout(60000)});
  if (!res.ok) throw new Error('HTTP ' + res.status + ' для ' + v.url);
  downloads.push([v, checkVendor(v, Buffer.from(await res.arrayBuffer()))]);
}
// До успешной проверки обеих загрузок на диске остаётся предыдущий набор.
mkdirSync(join(ROOT, 'assets/vendor'), {recursive:true});
for (const [v, bytes] of downloads) {
  writeFileSync(join(ROOT, v.file), bytes);
  console.log(v.name + ' — SHA-256 подтверждён, ' + bytes.length + ' байт.');
}
