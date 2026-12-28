const assert = require('node:assert/strict');
// Synthetic ALS inventory isolates initialization in the two mixed-DOF paths.
// This checks control flow, not the mathematical validity of an ALS certificate.
const units = Array.from({length: 4}, (_, i) => [i * 2, i * 2 + 1]);
let inventory;
globalThis.StormDoku = {
  UNITS: units,
  peersOf: () => [],
  alsConstructor: () => inventory,
};
require('../src/chromatic-als-core.js');
for (const zeroCount of [2, 1]) {
  const cand = Array.from({length: 81}, () => []);
  inventory = units.map((unit, sector) => {
    const zero = sector < zeroCount;
    const cells = zero ? [unit[0]] : [...unit];
    for (const cell of cells) cand[cell] = zero || cell === unit[0] ? [1, 2] : [1, 2, 3];
    return { alsSector: sector, alsAllCells: cells, alsDigits: zero ? [1, 2] : [1, 2, 3],
      alsDOF: zero ? 0 : 1, alsSize: cells.length };
  });
  assert.doesNotThrow(() => globalThis.StormChromaticAlsCore.find(cand, {
    unitType: 'all', minSectors: 4, maxSectors: 4, minDigits: 2, maxDigits: 3,
  }), 'Mixed ALS DOF branch with ' + zeroCount + ' zero nodes');
}
console.log('Mixed ALS chromatic DOF initialization checks passed.');