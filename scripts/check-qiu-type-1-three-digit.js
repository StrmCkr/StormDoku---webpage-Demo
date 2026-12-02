const assert = require('node:assert/strict');
const vm = require('node:vm');
const { buildSearchWorkerSource } = require('./build-search-worker.js');

let reply;
const worker = { postMessage: message => { reply = message; } };
vm.runInNewContext(buildSearchWorkerSource(), { self: worker });

// Published three-digit Type 1 diagrams 0993 and 0995.
// https://sudoku.kazusa.tech/deadly-pattern-theory/08-qiu-deadly-pattern/02-examples-of-qiu-deadly-pattern#examples-of-qiu-deadly-pattern-using-3-digits
const diagrams = [
`
4 6 2 9 5 1 7 3 8
159 7 159 8 4 3 129 125 6
159 8 3 6 2 7 19 15 4
7 4 8 3 6 2 5 19 19
125 13 15 7 8 9 6 4 23
29 39 6 4 1 5 23 8 7
8 29 7 1 3 6 4 29 5
3 129 19 5 7 4 8 6 29
6 5 4 2 9 8 13 7 13
`,
`
3 7 25 1258 125 18 6 9 4
9 6 1 3 4 7 5 8 2
258 4 58 9 25 6 3 7 1
7 58 3 158 156 9 4 2 568
1 58 4 258 23567 238 789 356 3679
6 2 9 58 357 4 1 35 378
25 1 256 7 8 23 29 4 369
4 3 7 6 9 12 28 15 58
28 9 68 4 123 5 27 136 67
`
].map(diagram => diagram.trim().split(/\s+/));

function search(values, mode = 'type-1-3-digit', options = {}) {
  assert.equal(values.length, 81);
  worker.onmessage({ data: {
    id: 1, type: 'qiu-deadly-pattern-' + mode,
    payload: {
      grid: values.map(value => value.length === 1 ? Number(value) : 0),
      candidateGrid: values.map(value => value.length === 1 ? [] : Array.from(value, Number)),
      ...options,
    },
  } });
  assert.ok(reply.result, JSON.stringify(reply));
  return JSON.parse(JSON.stringify(reply.result.results));
}

const transpose = cell => (cell % 9) * 9 + Math.floor(cell / 9);
const expected = [
  { target: 36, digits: [1, 5], occupied: 20 },
  { target: 4, digits: [2, 5], occupied: 0 },
];
for (const [index, values] of diagrams.entries()) {
  const { target, digits, occupied } = expected[index];
  for (const transform of [cell => cell, transpose]) {
    const diagram = values.map((_, cell) => values[transform(cell)]);
    const [record, extra] = search(diagram);
    assert.ok(record, 'Missing deduction in diagram ' + (index + 1));
    assert.equal(extra, undefined);
    assert.deepEqual(record.eliminations, digits.map(digit => ({ cell: transform(target), digit })));
    assert.ok(record.threeDigit);
    assert.ok(record.structure.P.includes(transform(occupied)));
    assert.ok(!record.highlights.support.includes(transform(occupied)));
    assert.ok(!record.basePairs.some(pair => pair.cell === transform(occupied)));
    assert.ok(record.stateTransition.verified);
    assert.equal(search(diagram, 'type-1-4-digit').length, 0);
  }
}
assert.equal(search(diagrams[1], 'type-1-3-digit', { maxStates: 1 }).length, 0);
const missingPair = [...diagrams[1]];
missingPair[4] = '15';
assert.equal(search(missingPair).length, 0);
console.log('Three-digit Qiu Type 1 worker checks passed.');
