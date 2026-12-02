const assert = require('node:assert/strict');
const vm = require('node:vm');

require('../src/search-worker-source');

const messages = [];
const self = { postMessage(message) { messages.push(message); } };
vm.runInContext(globalThis.StormDokuSearchWorkerSource, vm.createContext({ self }));

const candidateGrid = Array.from({ length: 81 }, () => []);
const payload = { candidateGrid, grid: Array(81).fill(0), givens: Array(81).fill(0) };
const expected = {
  'avoidable-extended-uniqueness-type-7': 'Avoidable eUR Type 7',
  'avoidable-extended-uniqueness-type-8': 'Avoidable eUR Type 8',
  'avoidable-extended-uniqueness-type-9': 'Avoidable eUR Type 9',
};

for (const [operation, mode] of Object.entries(expected)) {
  messages.length = 0;
  self.onmessage({ data: { id: operation, type: operation, payload } });
  const response = messages.find(message => message.result);
  assert.ok(response?.result, `${operation} returned no result`);
  assert.equal(response.result.mode, mode, `${operation} returned the wrong mode`);
  assert.ok(Array.isArray(response.result.results), `${operation} returned no result list`);
}

console.log('Avoidable eUR Types 7–9 worker routes passed.');
