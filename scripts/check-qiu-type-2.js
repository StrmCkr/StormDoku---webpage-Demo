const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { buildSearchWorkerSource } = require('./build-search-worker.js');

let reply;
const worker = { postMessage: message => { reply = message; } };
const context = { self: worker };
vm.runInNewContext(buildSearchWorkerSource(), context);
const core = context.StormDoku;
const grid = Array.from('048516307360002040570008000400000108200451700100000400700009004000100073604780219', Number);
const candidateGrid = core.allCandidates(grid);

function search(grid, candidateGrid, maxStates) {
  worker.onmessage({ data: {
    id: 1, type: 'qiu-deadly-pattern-type-2-4-digit',
    payload: { grid, candidateGrid, maxStates },
  } });
  assert.ok(reply.result, JSON.stringify(reply));
  return JSON.parse(JSON.stringify(reply.result.results));
}

const expected = [{ cell: 55, digit: 3 }, { cell: 56, digit: 3 }, { cell: 77, digit: 3 }];
const transpose = cell => (cell % 9) * 9 + Math.floor(cell / 9);
const sortCells = cells => cells.slice().sort((a, b) => a - b);
const sortElims = items => items.slice().sort((a, b) => a.cell - b.cell);
for (const transform of [cell => cell, transpose]) {
  const records = search(grid.map((_, cell) => grid[transform(cell)]),
    candidateGrid.map((_, cell) => candidateGrid[transform(cell)]));
  const [proof, extra] = records;
  assert.ok(proof);
  assert.equal(extra, undefined);
  assert.equal(proof.escapeDigit, 3);
  assert.deepEqual(proof.digits, [2, 6]);
  assert.deepEqual(sortCells(proof.highlights.base), sortCells([57, 58].map(transform)));
  assert.deepEqual(sortCells(proof.highlights.support), sortCells([30, 31, 48, 49].map(transform)));
  assert.deepEqual(sortElims(proof.eliminations),
    sortElims(expected.map(item => ({ ...item, cell: transform(item.cell) }))));
  assert.equal(proof.stateTransition.verified, true);
}
assert.equal(search(grid, candidateGrid, 1).length, 0);
const unsharedEscape = candidateGrid.map(digits => [...digits]);
unsharedEscape[57] = [2, 6];
assert.equal(search(grid, unsharedEscape).length, 0);
const brokenTrade = candidateGrid.map(digits => [...digits]);
brokenTrade[30] = [6];
assert.equal(search(grid, brokenTrade).length, 0);

// Drive the actual result controller with the worker record.
let clickProof;
const document = {
  querySelectorAll: () => [],
  getElementById: () => null,
  createElement: () => ({
    classList: { toggle: () => {} },
    appendChild: () => {},
    setAttribute: () => {},
    addEventListener: (event, action) => { if (event === 'click') clickProof = action; },
  }),
};
context.window = context;
context.document = document;
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'app-bug-search.js'), 'utf8'), context);
const state = {
  grid, candidates: candidateGrid,
  reports: { type2: { gridKey: JSON.stringify([candidateGrid, grid]), results: search(grid, candidateGrid) } },
};
const noop = () => {};
context.StormDokuApp.bugSearch.create({
  elements: { results: document.createElement('div') }, state, core, qiu: true,
  actions: { renderBoard: noop, openReportPanel: noop, focusMap: noop, setStatus: noop },
}).render();
assert.equal(typeof clickProof, 'function');
clickProof();
assert.deepEqual(sortCells(Array.from(state.activeStep.vertices)), [30, 31, 48, 49, 57, 58]);
assert.deepEqual(sortElims(JSON.parse(JSON.stringify(state.activeStep.elim.items))), expected);
console.log('Qiu Type 2 worker, proof selection and highlight checks passed.');
