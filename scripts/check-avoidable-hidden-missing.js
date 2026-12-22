const assert = require('node:assert/strict');
const vm = require('node:vm');
require('../src/search-worker-source');

let response;
const self = { postMessage(message) { response = message; } };
const context = vm.createContext({ self });
vm.runInContext(globalThis.StormDokuSearchWorkerSource, context);

const transpose = cell => cell % 9 * 9 + Math.floor(cell / 9);
function transform(values, map) {
  const result = new Array(81);
  values.forEach((value, cell) => { result[map(cell)] = value; });
  return result;
}
function search(candidateGrid, givens, map) {
  self.onmessage({ data: { id: 1, type: 'avoidable-hidden-rectangle-type-1', payload: {
    candidateGrid: transform(candidateGrid, map), grid: transform(givens, map), givens: transform(givens, map),
  } } });
  assert.ok(response.result, JSON.stringify(response));
  return response.result.results;
}

const grid = [
  '3 29 7 6 289 2458 259 2459 1',
  '6 5 4 279 1 27 279 8 3',
  '8 29 1 2579 3 2457 6 24579 579',
  '7 6 59 8 4 15 159 3 2',
  '25 1 3 257 27 9 4 6 8',
  '259 4 8 3 6 12 1579 579 579',
  '1 78 69 279 5 2678 3 279 4',
  '59 3 569 4 2789 2678 278 1 79',
  '4 78 2 1 789 3 5789 579 6',
].join(' ').split(/\s+/).map(value => [...value].map(Number));

const givens = grid.map(marks => marks.length === 1 ? marks[0] : 0);
const live = grid.map((marks, cell) => givens[cell] ? [] : marks);
const counterexample = [...'000000003000000012003045006030067008600800300800900000050400030070000200300078005'].map(Number);
const box = cell => Math.floor(cell / 27) * 3 + Math.floor(cell % 9 / 3);
const marks = counterexample.map((value, cell) => value ? [] : Array.from({ length: 9 }, (_, i) => i + 1)
  .filter(digit => !counterexample.some((given, other) => given === digit &&
    (Math.floor(cell / 9) === Math.floor(other / 9) || cell % 9 === other % 9 || box(cell) === box(other)))));
marks[6] = marks[6].filter(digit => digit !== 9);
marks[15] = [5, 9];

function containsMove(record, cells, target, digit) {
  return record.cells.length === cells.length && cells.every(cell => record.cells.includes(cell))
    && record.eliminations.some(item => item.cell === target && item.digit === digit);
}

for (const map of [cell => cell, transpose]) {
  const positive = search(live, givens, map).find(record => containsMove(record, [32, 33, 50, 51].map(map), map(51), 5));
  assert.ok(positive, 'Expected r6c7<>5 and its transpose from two sector locks');
  assert.equal(positive.proof.missingCell, map(50));
  assert.equal(positive.proof.missingDigit, 5);
  assert.equal(positive.houseLocks.length, 2);
  for (const pair of [[50, 51], [33, 51]]) assert.ok(positive.houseLocks.some(lock =>
    lock.digit === 1 && pair.every(cell => lock.seats.includes(map(cell)))));
  assert.deepEqual([...positive.internalProof.bivalueCells], [map(32)]);
  assert.equal(positive.internalProof.placements.length, 4);

  assert.ok(!search(marks, counterexample, map).some(record =>
    containsMove(record, [0, 6, 9, 15].map(map), map(0), 9)), 'Must retain the solution digit at r1c1');
  const weakened = live.map((values, cell) => [46, 52, 69].includes(cell) ? [...values, 1] : values);
  assert.ok(!search(weakened, givens, map).some(record => containsMove(
    record, [32, 33, 50, 51].map(map), map(51), 5)), 'Missing mark alone cannot replace a sector lock');
}
console.log('AHUR Type 1.1 passed the sector-lock, solution-digit, and transpose regressions.');
