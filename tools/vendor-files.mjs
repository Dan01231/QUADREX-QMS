import { createHash } from 'node:crypto';

// Обновляйте адрес, версию и SHA-256 одновременно после проверки релиза поставщика.
export const VENDORS = [
  {
    marker: 'THREE', name: 'Three.js r128', file: 'assets/vendor/three.min.js',
    url: 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
    sha256: '9274bbcec8d96168626c732b5d31c775aa8cfb7eaa0599bec0c175908a2c1ce2',
    license: 'assets/vendor/THREE-LICENSE.txt'
  },
  {
    marker: 'XLSX', name: 'SheetJS CE 0.20.3', file: 'assets/vendor/xlsx.full.min.js',
    url: 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
    sha256: 'cc015130aa8521e7f088f88898eba949ccdcbfb38df0bd129b44b7273c3a6f41',
    license: 'assets/vendor/SHEETJS-LICENSE.txt'
  }
];

export function checkVendor(v, bytes) {
  const actual = createHash('sha256').update(bytes).digest('hex');
  if (actual !== v.sha256) {
    throw new Error('SHA-256 не совпадает для ' + v.file + ' (' + actual + '). Проверьте источник и повторите npm run vendor.');
  }
  return bytes;
}
