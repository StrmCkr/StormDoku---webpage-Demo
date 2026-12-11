const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
require('../src/search-worker-source');

const context = vm.createContext({
  self: { postMessage() {} },
});
vm.runInContext(globalThis.StormDokuSearchWorkerSource, context);
context.window = {};
vm.runInContext(fs.readFileSync(require.resolve('../src/uniqueness-core.js'), 'utf8'), context);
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

const report = context.StormDoku.findAvoidableHiddenRectangleType1(
  grid,
  new Array(81).fill(0),
  new Array(81).fill(0),
);
const match = report.results.find(record =>
  record.cells.join(',') === '32,33,50,51'
  && record.eliminations.some(item => item.cell === 51 && item.digit === 5));
assert.ok(match, 'Expected missing-5 avoidable hidden rectangle elimination r6c7<>5');
assert.equal(match.proof.missingCell, 50);
assert.equal(match.proof.missingDigit, 5);
console.log('Avoidable Hidden Rectangle missing-digit Type 1 passed.');
