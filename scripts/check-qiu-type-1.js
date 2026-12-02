const assert = require('node:assert/strict');
const vm = require('node:vm');
const { buildSearchWorkerSource } = require('./build-search-worker.js');

const messages = [];
const worker = { postMessage: message => messages.push(message) };
vm.runInNewContext(buildSearchWorkerSource(), { self: worker });

const pasted = `
29 4 8 59 1 6 3 25 7
3 6 179 589 79 2 1589 4 159
5 179 1279 3 479 478 1689 2689 1269
2479 3579 235679 269 23679 37 145679 23569 8
2789 3789 23679 4 5 1 679 2369 269
1 35789 235679 2689 23679 378 45679 23569 2569
78 13578 1357 256 236 9 568 568 4
89 2 59 1 46 45 5689 7 3
6 359 4 7 8 35 2 1 59
`.trim().split(/\s+/);
const diagram = [...pasted];
// Blue values in the diagram are fixed in the current grid.
for (const [cell, digits] of [[27, '4'], [33, '1'], [42, '7'], [51, '4'], [54, '7'], [80, '9'], [57, '26']]) {
  diagram[cell] = digits;
}

function search(values, options = {}) {
  worker.onmessage({ data: {
    id: 1, type: 'qiu-deadly-pattern-type-1-4-digit',
    payload: {
      grid: values.map(value => value.length === 1 ? Number(value) : 0),
      candidateGrid: values.map(value => value.length === 1 ? [] : Array.from(value, Number)),
      ...options,
    },
  } });
  const reply = messages.at(-1);
  assert.ok(reply.result, JSON.stringify(reply));
  return JSON.parse(JSON.stringify(reply.result.results));
}

function check(values, target, support) {
  const match = search(values).find(record => record.eliminations.some(item => item.cell === target));
  assert.ok(match, 'Expected the published Type 1 deduction');
  assert.deepEqual(match.eliminations, [{ cell: target, digit: 2 }, { cell: target, digit: 6 }]);
  assert.deepEqual(match.structure.P, support);
  assert.equal(match.stateTransition.verified, true);
}

const transpose = cell => (cell % 9) * 9 + Math.floor(cell / 9);
check(diagram, 58, [30, 31, 48, 49]);
check(diagram.map((_, cell) => diagram[transpose(cell)]), transpose(58), [30, 31, 48, 49].map(transpose));
assert.equal(search(pasted).length, 0);
assert.equal(search(diagram, { maxStates: 1 }).length, 0);
const openAnchor = [...diagram];
openAnchor[57] = '256';
assert.equal(search(openAnchor).length, 0);
console.log('Qiu Type 1 worker checks passed.');
