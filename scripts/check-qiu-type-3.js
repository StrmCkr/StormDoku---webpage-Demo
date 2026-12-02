const assert = require('node:assert/strict');
const vm = require('node:vm');
const { buildSearchWorkerSource } = require('./build-search-worker.js');

let reply;
const worker = { postMessage: message => { reply = message; } };
vm.runInNewContext(buildSearchWorkerSource(), { self: worker });

// https://sudoku.kazusa.tech/deadly-pattern-theory/08-qiu-deadly-pattern/02-examples-of-qiu-deadly-pattern#type-3
const diagram = `
1 579 2 57 79 6 3 4 8
389 4 389 12 12 389 5 7 6
3578 6 3578 34578 478 3578 9 1 2
2 5789 6 1378 1789 4 18 589 137
45789 3 45789 6 12789 789 1248 2589 147
4789 1 4789 2378 5 3789 6 289 347
34578 578 34578 4578 6 1 248 238 9
458 2 1458 9 3 58 7 6 14
6 789 134789 478 478 2 148 38 5
`.trim().split(/\s+/);

function search(values, options = {}) {
  worker.onmessage({ data: {
    id: 1, type: 'qiu-deadly-pattern-type-3-4-digit',
    payload: {
      grid: values.map(value => value.length === 1 ? Number(value) : 0),
      candidateGrid: values.map(value => value.length === 1 ? [] : Array.from(value, Number)),
      ...options,
    },
  } });
  assert.ok(reply.result, JSON.stringify(reply));
  return JSON.parse(JSON.stringify(reply.result.results));
}

function check(transform) {
  const results = search(diagram.map((_, cell) => diagram[transform(cell)]));
  assert.equal(results.length, 1);
  const [record] = results;
  assert.deepEqual(record.digits, [3, 8]);
  assert.deepEqual(record.escapeTriple.digits, [5, 7, 9]);
  assert.deepEqual(record.highlights.companions, [3, 4].map(transform));
  assert.deepEqual(record.eliminations, [
    { cell: transform(21), digit: 5 },
    { cell: transform(21), digit: 7 },
    { cell: transform(22), digit: 7 },
  ]);
  assert.equal(record.stateTransition.verified, true);
}

check(cell => cell);
check(cell => (cell % 9) * 9 + Math.floor(cell / 9));
assert.equal(search(diagram, { maxStates: 1 }).length, 0);
const missingPair = [...diagram];
missingPair[14] = '89';
assert.equal(search(missingPair).length, 0);
console.log('Qiu Type 3 worker checks passed.');
