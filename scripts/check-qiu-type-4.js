const assert = require('node:assert/strict');
const vm = require('node:vm');
const { buildSearchWorkerSource } = require('./build-search-worker.js');

let reply;
const worker = { postMessage: message => { reply = message; } };
vm.runInNewContext(buildSearchWorkerSource(), { self: worker });

// Published diagrams 0997–1001, in order.
// https://sudoku.kazusa.tech/deadly-pattern-theory/08-qiu-deadly-pattern/02-examples-of-qiu-deadly-pattern#type-4
// Diagram 0998 leaves r5c5 blank. It is row 5's only seat for 1.
const diagrams = [
`
8 3 5 9 7 1 6 4 2
7 19 4 6 3 2 8 5 19
19 2 6 48 5 48 13 79 37
4 5 37 2 8 6 9 1 37
369 679 2 347 1 347 5 67 8
36 8 1 5 9 37 23 267 4
356 67 37 378 4 578 12 29 19
135 17 9 37 2 357 4 8 6
2 4 8 1 6 9 7 3 5
`,
`
47 479 2 48 59 568 1 36 3456
1 5 49 249 3 269 8 7 46
8 3 6 7 45 1 45 2 9
3457 1479 8 239 6 279 3457 19 245
367 2 379 5 1 4 379 8 67
4567 147 34579 239 8 279 34579 169 245
9 8 47 6 47 3 2 5 1
35 6 35 1 2 89 79 4 78
2 47 1 489 4579 58 6 39 38
`,
`
479 3679 34 467 467 2 1 8 5
478 67 5 9 1 4678 46 2 3
48 1 2 468 5 3 469 7 49
3 8 79 5 2 1 79 4 6
25 25 67 4678 4678 9 3 1 78
1 4 679 678 3 678 2789 5 2789
4579 3579 1 2 46789 4678 4578 36 478
24579 23579 34 1 46789 4678 24578 36 2478
6 27 8 3 47 5 247 9 1
`,
`
15 7 6 15 8 4 9 3 2
9 13 2 7 13 6 8 5 4
4 35 8 35 2 9 67 67 1
6 124 49 389 345 17 257 18 58
15 8 7 2 6 15 3 4 9
3 125 459 89 45 1578 257 178 6
8 45 45 6 9 3 1 2 7
7 6 3 18 15 2 4 9 58
2 9 1 4 7 58 56 68 3
`,
`
12379 12379 129 4 5 2379 1268 679 12789
6 5 8 17 12 279 4 3 279
12379 12379 4 6 8 2379 12 5 1279
1238 1238 12 23 7 6 9 4 5
2359 239 259 23 4 1 7 8 6
4 6 7 8 9 5 23 1 23
579 79 569 157 16 4 38 2 38
1278 1278 126 9 3 27 5 67 4
257 4 3 57 26 8 16 67 179
`
].map(diagram => diagram.trim().split(/\s+/));

const expected = [
  [[54, 3], [63, 3]],
  [[12, 9], [14, 9]],
  [[63, 2], [64, 2]],
  [[46, 5], [47, 5]],
  [[2, 1]],
];

function search(values, index, options = {}) {
  assert.equal(values.length, 81);
  worker.onmessage({ data: {
    id: 1, type: index < 2 ? 'qiu-deadly-pattern-type-4-4-digit' : 'qiu-deadly-pattern-type-4-variant',
    payload: {
      grid: values.map(value => value.length === 1 ? Number(value) : 0),
      candidateGrid: values.map(value => value.length === 1 ? [] : Array.from(value, Number)),
      ...options,
    },
  } });
  assert.ok(reply.result, JSON.stringify(reply));
  return JSON.parse(JSON.stringify(reply.result.results));
}

const identity = cell => cell;
const transpose = cell => (cell % 9) * 9 + Math.floor(cell / 9);
function check(values, index, transform) {
  const toKey = items => items.map(({ cell, digit }) => cell + ':' + digit).sort().join();
  const wanted = toKey(expected[index].map(([cell, digit]) => ({ cell: transform(cell), digit })));
  const results = search(values.map((_, cell) => values[transform(cell)]), index);
  const proof = results.find(record => toKey(record.eliminations) === wanted);
  assert.ok(proof, 'Missing diagram ' + (997 + index) + ' eliminations ' + wanted);
  assert.ok(proof.branches.every(branch => branch.stateTransition.verified));
  if (index < 2) assert.ok(Number.isInteger(proof.lockHouse));
  if (index === 4) assert.deepEqual(proof.assumption, { cell: transform(2), digit: 1 });
}

diagrams.forEach((values, index) => {
  check(values, index, identity);
  check(values, index, transpose);
});
const restoredMark = [...diagrams[4]];
restoredMark[79] = '679';
check(restoredMark, 4, identity);
assert.equal(search(diagrams[0], 0, { maxStates: 1 }).length, 0);
assert.equal(search(diagrams[4], 4, { maxStates: 1 }).length, 0);
const withoutConjugate = [...diagrams[0]];
withoutConjugate[54] = '36';
assert.equal(search(withoutConjugate, 0).length, 0);
console.log('Qiu Type 4 and variant worker checks passed.');
