const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

require('../src/search-worker-source');
let response;
const self = { postMessage(message) { response = message; } };
const context = vm.createContext({ self });
vm.runInContext(globalThis.StormDokuSearchWorkerSource, context);

const source = fs.readFileSync('scripts/check-uniqueness-type-8.js', 'utf8');
const marker = 'const alternateCoverGrid = `';
const start = source.indexOf(marker) + marker.length;
const end = source.indexOf('`.trim()', start);
const original = source.slice(start, end).trim().split(/\s+/).map(value => [...value].map(Number));

function transpose(cell) { return (cell % 9) * 9 + Math.floor(cell / 9); }
function transform(values, map) {
  const result = new Array(81);
  values.forEach((value, cell) => { result[map(cell)] = value; });
  return result;
}
function search(candidateGrid, map = cell => cell) {
  const mapped = transform(candidateGrid, map);
  const givens = mapped.map(values => values.length === 1 ? values[0] : 0);
  response = null;
  self.onmessage({ data: { id: 1, type: 'avoidable-hidden-rectangle-type-4',
    payload: { candidateGrid: mapped, grid: givens, givens } } });
  assert.ok(response?.result, JSON.stringify(response));
  return response.result.results;
}
function remove(cell, digit) {
  return original.map((values, index) => index === cell
    ? values.filter(value => value !== digit) : [...values]);
}
function expected(record, map) {
  const cells = [40, 41, 58, 59].map(map);
  return record.type === 'avoidable-hidden-4'
    && record.cells.slice().sort((a, b) => a - b).join(',') === cells.slice().sort((a, b) => a - b).join(',')
    && record.eliminations.some(({ cell, digit }) => cell === map(40) && digit === 8);
}

const trials = [];
for (const cell of [40, 41, 58, 59]) for (const digit of [5, 8]) {
  for (const map of [cell => cell]) {
    const records = search(remove(cell, digit), map);
    for (const item of records) if (item.type === 'avoidable-hidden-4')
      trials.push({ cell, digit, cells: item.cells, digits: item.digits, eliminations: item.eliminations });
  }
}
console.log('Type 4.1 candidate trials:', JSON.stringify(trials));

// Use the first discovered missing-candidate case for the regression, then
// verify its transpose. The fixture is intentionally discovered from the
// pencilmarks rather than hard-coded as a solved-floor example.
assert.ok(trials.length, 'Expected at least one synthetic AHUR Type 4.1 case');
const chosen = trials[0];
for (const map of [cell => cell, transpose]) {
  const results = search(remove(chosen.cell, chosen.digit), map);
  const record = results.find(item => item.type === 'avoidable-hidden-4'
    && item.cells.length === 4 && item.cells.slice().sort((a, b) => a - b).join(',')
      === chosen.cells.map(map).sort((a, b) => a - b).join(','));
  assert.ok(record, 'Expected AHUR Type 4.1 after restoring the missing candidate');
  assert.equal(record.proof.missingDigit, chosen.digit);
  assert.equal(record.proof.missingCell, map(chosen.cell));
  const mappedCandidateGrid = transform(remove(chosen.cell, chosen.digit), map);
  assert.ok(record.eliminations.every(({ cell, digit }) => mappedCandidateGrid[cell]?.includes(digit)));
  const ordinary = (() => {
    response = null;
    const candidateGrid = mappedCandidateGrid;
    const givens = candidateGrid.map(values => values.length === 1 ? values[0] : 0);
    self.onmessage({ data: { id: 2, type: 'hidden-rectangle-type-4',
      payload: { candidateGrid, grid: givens, givens } } });
    return response.result.results;
  })();
  assert.ok(!ordinary.some(item => item.cells?.length === 4
    && item.cells.slice().sort((a, b) => a - b).join(',') === record.cells.slice().sort((a, b) => a - b).join(',')));
}

console.log('AHUR Type 4.1 passed missing-candidate, live-elimination, ordinary-separation, and transpose regressions.');
