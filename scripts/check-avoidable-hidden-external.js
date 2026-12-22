const assert = require('node:assert/strict');
const fs = require('node:fs');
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

function search(type, candidateGrid, grid, map = cell => cell) {
  self.onmessage({ data: {
    id: 1,
    type,
    payload: {
      candidateGrid: transform(candidateGrid, map),
      grid: transform(grid, map),
      givens: transform(grid, map),
    },
  } });
  assert.ok(response.result, JSON.stringify(response));
  return response.result.results;
}

function readFixture(name) {
  const source = fs.readFileSync('scripts/check-uniqueness-type-8.js', 'utf8');
  const marker = `const ${name} = \``;
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, name);
  const contentStart = start + marker.length;
  const end = source.indexOf('`.trim()', contentStart);
  return source.slice(contentStart, end).trim().split(/\s+/)
    .map(value => [...value].map(Number));
}

function removeCandidate(grid, cell, digit) {
  return grid.map((values, index) => index === cell
    ? values.filter(value => value !== digit) : [...values]);
}

function hasMove(record, cells, target, digit) {
  return record.cells.length === cells.length
    && cells.every(cell => record.cells.includes(cell))
    && record.eliminations.some(item => item.cell === target && item.digit === digit);
}

const cases = [
  {
    fixture: 'hiddenGrid',
    sourceCells: [5, 7, 23, 25],
    missingCell: 7,
    missingDigit: 5,
    target: 25,
    targetDigit: 5,
    type: 'avoidable-hidden-rectangle-type-2-5',
    guardianGroups: [[6], [21, 26]],
  },
  {
    fixture: 'alternateCoverGrid',
    sourceCells: [40, 41, 58, 59],
    missingCell: 40,
    missingDigit: 5,
    target: 40,
    targetDigit: 8,
    type: 'avoidable-hidden-rectangle-type-2-5',
    guardianGroups: [[37]],
  },
];

for (const test of cases) {
  const original = readFixture(test.fixture);
  const givens = original.map(values => values.length === 1 ? values[0] : 0);
  const live = original.map((values, cell) => givens[cell] ? [] : values);
  const candidateGrid = removeCandidate(live, test.missingCell, test.missingDigit);

  for (const map of [cell => cell, transpose]) {
    const results = search(test.type, candidateGrid, givens, map);
    const expectedType = test.fixture === 'hiddenGrid' ? 'avoidable-hidden-5' : 'avoidable-hidden-2';
    const record = results.find(item => item.type === expectedType && hasMove(
      item, test.sourceCells.map(map), map(test.target), test.targetDigit));
    assert.ok(record, `${test.fixture} missing-candidate AHUR result`);
    assert.equal(JSON.stringify(record.guardianGroups),
      JSON.stringify(test.guardianGroups.map(group => group.map(map))));
    assert.equal(record.proof.missingCell, map(test.missingCell));
    assert.equal(record.proof.missingDigit, test.missingDigit);
    assert.ok(record.houseLocks.length >= 2);
    assert.ok(record.eliminations.every(item =>
      !givens[map(item.cell)] && candidateGrid[map(item.cell)].includes(item.digit)));

    const ordinary = search('hidden-rectangle-type-2-5', candidateGrid, givens, map);
    assert.ok(!ordinary.some(item => hasMove(
      item, test.sourceCells.map(map), map(test.target), test.targetDigit)),
    `${test.fixture} must report only under AHUR`);
  }
}

console.log('AHUR Types 2.1 and 5.1 passed missing-candidate, guardian, live-elimination, and transpose regressions.');
