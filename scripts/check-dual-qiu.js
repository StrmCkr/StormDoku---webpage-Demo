const assert = require('node:assert/strict');
const vm = require('node:vm');
const { buildSearchWorkerSource } = require('./build-search-worker.js');

let reply;
const worker = { postMessage: message => { reply = message; } };
vm.runInNewContext(buildSearchWorkerSource(), { self: worker });

// The two published diagrams. A dot indicates an unmarked cell.
// https://sudoku.kazusa.tech/deadly-pattern-theory/08-qiu-deadly-pattern/03-dual-qiu-deadly-pattern
const diagrams = [
`
79 49 5 47 2 3 6 1 8
27 124 8 6 1457 1457 9 3 47
6 14 3 9 1478 1478 2 5 47
3 57 4 1 9 2 8 67 56
1 57 29 8 456 456 3 2479 59
29 8 6 3 457 457 45 29 1
5 26 12 47 1467 9 14 8 3
4 3 7 2 168 168 15 69 569
8 69 19 5 3 146 7 46 2
`,
`
5689 56789 4 569 1 2 678 36789 389
12689 256789 1589 3 56789 56789 4 26789 289
3 26789 89 4 6789 6789 1 . 289
2589 3 6 259 4 1 28 289 7
4 2589 589 2679 56789 56789 28 12689 128
178 2789 189 2679 3789 3789 268 4 5
589 1 7 59 359 4 258 238 6
5689 45689 2 1 35679 3579 78 378 348
56 45 3 8 2 57 9 17 14
`
].map(diagram => diagram.trim().split(/\s+/));

function search(values, options = {}) {
  assert.equal(values.length, 81);
  worker.onmessage({ data: {
    id: 1, type: 'qiu-deadly-pattern-dual',
    payload: {
      grid: values.map(value => /^[1-9]$/.test(value) ? Number(value) : 0),
      candidateGrid: values.map(value => value.length === 1 ? [] : Array.from(value, Number)),
      ...options,
    },
  } });
  assert.ok(reply.result, JSON.stringify(reply));
  return JSON.parse(JSON.stringify(reply.result.results));
}

const transpose = cell => (cell % 9) * 9 + Math.floor(cell / 9);
for (const [index, values] of diagrams.entries()) {
  const digit = 2 - index;
  for (const transform of [cell => cell, transpose]) {
    const [record, extra] = search(values.map((_, cell) => values[transform(cell)]));
    assert.ok(record, 'Missing Dual Qiu deduction in diagram ' + (index + 1));
    assert.equal(extra, undefined);
    assert.deepEqual(record.eliminations, [{ cell: transform(9), digit }]);
    assert.deepEqual(record.dualStructure.intersection.slice().sort((a, b) => a - b),
      [13, 14, 22, 23].map(transform).sort((a, b) => a - b));
    assert.ok(record.stateTransition.verified);
  }
}
assert.equal(search(diagrams[1], { maxStates: 1000 }).length, 0);
const withoutCandidate = [...diagrams[1]];
withoutCandidate[9] = '2689';
assert.equal(search(withoutCandidate).length, 0);
console.log('Dual Qiu worker checks passed.');
