const assert = require('node:assert/strict');
const vm = require('node:vm');
require('../src/search-worker-source');

const context = vm.createContext({ self: { postMessage() {} } });
vm.runInContext(globalThis.StormDokuSearchWorkerSource, context);
const core = context.StormDoku;
const puzzle = '5.......9.2.1...7...8...3...4...2.......5.......7.6.1...3...8...6...4.2.9.......5';
const grid = core.allCandidates([...puzzle].map(value => Number(value) || 0));
const hiddenPairs = candidates => core.findGenericSubsetReports(candidates, {
  kind: 'hidden', minSize: 2, maxSize: 2, maxAhsSize: 1, maxSizeFox: 1,
});
for (const [sector, cells, digits, removals] of [
  [20, '6,26', '1,2', 'b3p19<>46'],
  [24, '54,74', '2,4', 'b7p19<>17'],
]) {
  const pair = hiddenPairs(grid).find(report => report.sector === sector
    && report.cells.join() === cells && report.digits.join() === digits);
  assert.ok(pair);
  assert.equal(pair.locked, false);
  assert.equal(core.formatRemovals(pair.removals), removals);
}

for (const cells of [[0, 1], [0, 9]]) {
  const candidates = Array.from({ length: 81 }, () => [1, 3, 5, 6, 7, 8, 9]);
  candidates[cells[0]] = [1, 2, 4];
  candidates[cells[1]] = [2, 3, 4];
  const pair = hiddenPairs(candidates).find(report => report.sector === 18
    && report.cells.join() === cells.join() && report.digits.join() === '2,4');
  assert.ok(pair?.locked, 'Aligned hidden pair should retain its lock');
}
// A representative row, column and box exercise every position key in
// the tables. Intentionally give each source the wrong stored keys.
for (const sector of [0, 9, 18]) {
  for (const size of [2, 3]) {
    const digits = Array.from({ length: size }, (_, index) => index + 1);
    for (const cells of core.setTools.combinations(core.UNITS[sector], size)) {
      const crossingHouses = sector < 18 ? core.BOXES : [...core.ROWS, ...core.COLS];
      const expected = crossingHouses.some(unit => cells.every(cell => unit.includes(cell)));
      const wrongKey = expected ? -1 : size === 2 ? 9 : 45;
      for (const kind of ['hidden', 'naked']) {
        const prefix = kind === 'hidden' ? 'ahs' : 'als';
        const candidates = Array.from({ length: 81 }, () => kind === 'hidden' ? [9] : [1, 9]);
        for (const cell of cells) candidates[cell] = kind === 'hidden' ? [...digits, 9] : [...digits];
        const source = {
          [prefix + 'DOF']: 0,
          [prefix + 'Sector']: sector,
          [prefix + 'AllCells']: cells,
          [prefix + 'Digits']: digits,
          PowerSet: wrongKey,
          cellPowerSet: wrongKey,
        };
        const [report] = core.findGenericSubsetReports(candidates, {
          kind, minSize: size, maxSize: size, [prefix + 'List']: [source],
        });
        const label = kind + ' size ' + size + ', sector ' + sector + ', cells ' + cells.join(',');
        assert.ok(report, label);
        assert.equal(report.locked, expected, label);
      }
    }
  }
}
console.log('Subset locks passed all 720 hidden and naked pair/triple position checks and the reported corner pairs.');
