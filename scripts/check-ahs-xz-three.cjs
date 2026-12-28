const assert = require('node:assert/strict');
for (const f of ['browser-core','set-tools-core','ahs-core','mini-sectors-core',
  'strong-link-core','ahs-link-core','ahs-xy-core']) require('../src/' + f);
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
const sets = StormDoku.ahsConstructor(cand, {includeComposite: true});
for (const [s, a, t, b, cell, digit] of [
  [1,'138',11,'389',39,3], [7,'1268',8,'469',77,2], [25,'35678',26,'158',70,7],
]) {
  const left = sets.find(h => h.ahsSector === s && h.ahsDigits.join('') === a);
  const right = sets.find(h => h.ahsSector === t && h.ahsDigits.join('') === b);
  assert(left && right);
  const forced = {cell, digit};
  assert(StormDoku.ahsXyHasPlacement(cand, [left], forced));
  assert(StormDoku.ahsXyHasPlacement(cand, [right], forced));
  assert(!StormDoku.ahsXyHasPlacement(cand, [left, right], forced));
  const links = StormDoku.buildAhsLinks(cand, {ahsList:[left,right], strongLinkSet:[]}).flat();
  assert(links.some(link => link.moduleKind === 'AHS_XZ'
    && link.intrinsicEliminations?.some(e => e.cell === cell && e.digit === digit)));
}
console.log('All three AHS-XZ targets verified from pencilmarks.');
