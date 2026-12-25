// Сборка установщика из исходников этой ревизии и опубликованного PDF.
// node packaging/build.mjs <Quadrex.pdf> [путь к makensis.exe]
import { readFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { sourceHash } from '../tools/qa/lib/source-hash.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(readFileSync(new URL('./release.json', import.meta.url), 'utf8'));
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const args = process.argv.slice(2);
if (!args.length) throw Error('Укажите PDF научного отчёта этой версии. Требуются Python 3.10+, .NET Framework 4.8 и NSIS 3.13.');
const pdf = resolve(args[0]);
const compiler = args[1] ? resolve(args[1]) : 'makensis';
const release = join(root, 'dist', 'windows');
const dir = join(release, 'Quadrex');
const exe = join(release, 'Quadrex-Setup.exe');
const options = { cwd: root, stdio: 'inherit', windowsHide: true };
assert.equal(version, manifest.version);
assert.equal(sourceHash(), manifest.source, 'Изменились файлы исходной сборки');
assert.equal(digest(pdf), manifest.report, 'PDF отличается от опубликованного');
assert(!existsSync(release), 'Выберите чистую рабочую копию без dist/windows');
execFileSync(process.execPath, ['tools/build.mjs'], options);
const html = join(root, 'dist', 'control_panel.html');
assert.equal(digest(html), manifest.app, 'Приложение отличается от опубликованного');
mkdirSync(dir, {recursive:true});
copyFileSync(pdf, join(dir, 'Quadrex.pdf'));
// Отдельное окно Windows со встроенным неизменённым автономным приложением.
const winDir = join(release, 'Windows');
execFileSync(process.env.PYTHON || 'python', ['-B', join(root,'packaging','windows','build.py'),
  winDir, html, join(root,'desktop','quadrex.ico'), version, '--cache',
  process.env.QX_NUGET_CACHE || join(root, 'dist', 'nuget')], options);
const installed = join(winDir, 'QUADREX-QMS.exe');
assert.equal(digest(installed), manifest.windows, 'Не совпала контрольная сумма приложения для Windows');
assert.ok(readFileSync(installed).includes(readFileSync(html)), 'В EXE не найдена автономная модель');
execFileSync(compiler, ['/V2', '/INPUTCHARSET', 'UTF8', '/DVERSION='+version,
  '/DRELEASE='+release, join(root, 'packaging', 'installer.nsi')], options);
const produced = digest(exe);
console.log('SHA-256', produced, exe);
if (manifest.installer) {
  assert.equal(produced, manifest.installer, 'Контрольная сумма EXE отличается. Компилятор выпуска — '+manifest.compiler);
}
