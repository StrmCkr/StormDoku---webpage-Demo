const assert = require('node:assert/strict');
const vm = require('node:vm');
require('../src/search-worker-source');
let response;
const self = { postMessage(message) { response = message; } };
vm.runInNewContext(globalThis.StormDokuSearchWorkerSource, { self });
function run(candidateGrid, type, bugScope) {
  self.onmessage({ data: { id: 1, type, payload: { candidateGrid, bugScope, maxStates: 16000 } } });
  assert.ok(response.result, JSON.stringify(response));
  return JSON.parse(JSON.stringify(response.result)).results;
}
const full = Array.from({ length: 81 }, () => []);
for (const cell of [0,3,9,12]) full[cell] = [1,2];
full[0].push(3);
full[3].push(3);
for (const cell of [6,8,33,35]) full[cell] = [3,4];
const partial = full.map(values => [...values]);
partial[80] = [5,6];
assert.ok(run(full, 'bug-type-2', 'full').some(r => !r.isLite && r.eliminations.some(e => e.cell === 6 && e.digit === 3)));
assert.ok(run(full, 'bug-type-2', 'lite').every(r => r.isLite && r.cells.length < full.filter(v => v.length > 1).length));
assert.equal(run(partial, 'bug-type-2', 'full').length, 0);
assert.ok(run(partial, 'bug-type-2', 'lite').some(r => r.isLite && r.eliminations.some(e => e.cell === 6 && e.digit === 3)));
assert.equal(run(partial, 'bug-n', 'full').length, 0);
assert.ok(run(partial, 'bug-lite', 'lite').every(r => r.tech === 'bug-lite'));
console.log('Full BUG and BUG-Lite search scopes are isolated.');
