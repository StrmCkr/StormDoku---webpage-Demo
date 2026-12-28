const assert = require('node:assert/strict');
for (const f of ['browser-core','set-tools-core','als-core','ahs-core',
  'mini-sectors-core','strong-link-core','ahs-link-core','chain-core','ahs-xy-core','alc-core'])
  require('../src/' + f);
const rows = [
  '9 4 6 8 1235 1235 1257 12357 57',
  '28 13 5 23 7 4 6 1238 9',
  '278 13 278 9 6 1235 1258 12358 4',
  '1458 7 189 6 1258 125 2459 2459 3',
  '145 2 13 357 135 9 457 6 8',
  '58 6 389 4 2358 2357 2579 2579 1',
  '167 9 17 357 4 35678 1578 1578 2',
  '1267 5 4 27 9 2678 3 178 67',
  '3 8 27 1 25 2567 49 49 567',
];
const cand = rows.flatMap(row => row.split(' ').map(cell => [...cell].map(Number)));
const key = h => h.ahsSector + ':' + h.ahsDigits.join('');
const ordinary = new Set(StormDoku.ahsConstructor(cand).map(key));
const composite = StormDoku.ahsConstructor(cand, {includeComposite:true}).find(h =>
  h.ahsSector === 11 && h.ahsDigits.join('') === '23489' && !ordinary.has(key(h)));
assert(composite, 'Expected composite AHS was excluded by the ordinary inventory');
const als = StormDoku.alsConstructor(cand, {maxSizeDOF:3, maxSizeFox:4, searchLimit:true})
  .find(a => a.alsAllCells.join(',') === '9,12' && a.alsDigits.join('') === '238');
assert(als);
const report = StormDoku.findAlcXz(cand, {alsList:[als], ahsList:[composite],
  maxAhsDigits:8, maxAhsCells:9, maxAhsDof:3});
assert(report.chains.some(c => c.eliminations.some(e => e.cell === 39 && e.digit === 3)));
console.log('ALC-XZ composite AHS pencilmark regression passed.');
