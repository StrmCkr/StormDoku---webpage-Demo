const assert = require('node:assert/strict');
const vm = require('node:vm');
global.window = global;
for (const file of ['browser-core', 'exocet-core', 'app-exocet-search', 'search-worker-source']) require('../src/' + file);
const { checkRendering } = require('./exocet-render-harness');
const core = global.StormDoku;
const rows = [
  '689 1 2 469 7 4689 3 5 89',
  '3 589 569 2 69 1 4 89 7',
  '4 789 79 5 3 89 2 1 6',
  '2 59 359 3469 169 4569 589 7 1589',
  '1 6 3579 379 8 579 59 4 2',
  '579 4 8 79 129 2579 6 3 159',
  '5679 3 1 8 269 2679 579 69 4',
  '6789 2 4 1 5 679 789 689 3',
  '56789 5789 5679 679 4 3 1 2 589',
];
const marks = rows.join(' ').split(' ').map(values => Array.from(values, Number));
const grid = marks.map(values => values.length === 1 ? values[0] : 0);
const expected = [
  { base: [73, 74], groups: [[3, 30, 39], [35, 53]], lines: [9, 12, 17],
    effects: [36, 39, 303, 304, 309, 351, 359, 399, 535, 539] },
  { base: [54, 63], groups: [[3, 5], [49, 50, 53]], lines: [8, 0, 5],
    effects: [36, 39, 54, 56, 491, 505, 509, 535, 539] },
];
const mapCell = cell => cell % 9 * 9 + Math.floor(cell / 9);
const mapLine = house => house < 9 ? house + 9 : house - 9;
const messages = [];
const self = { postMessage: message => messages.push(JSON.parse(JSON.stringify(message))) };
const worker = vm.createContext({ self });
vm.runInContext(global.StormDokuSearchWorkerSource, worker);
worker.StormDoku.solveDlx = worker.StormDoku.countSolutionsDlx = () => { throw new Error('SR used a solution'); };
for (const transpose of [false, true]) {
  const transform = transpose ? mapCell : cell => cell;
  const transformed = marks.map((_, cell) => marks[transform(cell)]);
  const fixed = grid.map((_, cell) => grid[transform(cell)]);
  const id = Number(transpose) + 1;
  self.onmessage({ data: { id, type: 'exocet', payload: { mode: 'SR', candidateGrid: transformed, grid: fixed } } });
  const response = messages.find(message => message.id === id && message.type !== 'progress');
  assert.ok(response?.result, JSON.stringify(response));
  for (const fixture of expected) {
    const record = response.result.results.find(item => item.proofKind === 'grouped-senior'
      && item.base.join() === fixture.base.map(transform).join()
      && item.targetGroups.map(group => group.cells.join()).join('|') === fixture.groups.map(group => group.map(transform).join()).join('|'));
    assert.ok(record, 'Missing grouped Senior Exocet');
    assert.deepEqual(record.crossLines, fixture.lines.map(transpose ? mapLine : house => house));
    assert.equal(record.legalAssignments, 3);
    const effect = item => item.cell * 10 + item.digit;
    assert.deepEqual(record.eliminations.map(effect).sort((a, b) => a - b),
      fixture.effects.map(key => transform(Math.floor(key / 10)) * 10 + key % 10).sort((a, b) => a - b));
    assert.ok(record.covers.every(cover => cover.houses.length <= 2));
    const desc = global.StormDokuApp.exocetSearch.format(record, core);
    assert.match(desc, /Target groups .*both groups are occupied by different base digits/);
    const step = checkRendering(record, transformed, fixed);
    assert.deepEqual([...step.exocetPreview.targets], fixture.groups.flat().map(transform));
  }
}
assert.ok(!core.exocet.find(marks, grid, { mode: 'SR', maxGroupedSeniorChecks: 1 }).results
  .some(record => record.proofKind === 'grouped-senior'), 'An incomplete check cannot prove removals');
console.log('Both grouped Senior Exocets verified in the worker and all views, including transposition.');
