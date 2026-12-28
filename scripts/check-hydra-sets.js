const assert = require('node:assert/strict');
const vm = require('node:vm');
require('../src/search-worker-source');
let response;
const self = { postMessage(m) { if (m.result || m.error) response = m; } };
const context = vm.createContext({ self });
vm.runInContext(globalThis.StormDokuSearchWorkerSource, context);
const core = context.StormDoku;
const plain = value => JSON.parse(JSON.stringify(value));
// Independently enumerate the necessary set clauses using ordinary Sudoku peers.
function possible(grid, nodes, forced = null) {
  const peers = (a, b) => a !== b && (Math.floor(a / 9) === Math.floor(b / 9)
    || a % 9 === b % 9 || (Math.floor(a / 27) === Math.floor(b / 27)
      && Math.floor(a % 9 / 3) === Math.floor(b % 9 / 3)));
  const clauses = nodes.flatMap(n => n.family === 'CLAUSE' ? [n.atoms]
    : n.family === 'AHS' ? n.digits.map(digit => n.cells.map(cell => ({cell,digit})))
      : n.cells.map(cell => n.digits.map(digit => ({cell,digit}))));
  const chosen = new Map(forced ? [[forced.cell, forced.digit]] : []);
  const compatible = ({cell,digit}) => grid[cell].includes(digit)
    && [...chosen].every(([c,d]) => c === cell ? d === digit : d !== digit || !peers(c,cell));
  function visit() {
    const unsatisfied = clauses.filter(clause => !clause.some(a => chosen.get(a.cell) === a.digit));
    if (!unsatisfied.length) return true;
    const choices = unsatisfied.map(clause => clause.filter(compatible)).sort((a,b) => a.length-b.length)[0];
    for (const {cell,digit} of choices) {
      chosen.set(cell,digit);
      if (visit()) return true;
      chosen.delete(cell);
    }
    return false;
  }
  return visit();
}
for (const family of ['ahs', 'alc']) {
  const fixture = require('./hydra-' + family + '-fixture.json');
  response = null;
  self.onmessage({ data: { id: 1, type: 'hydra-' + family + '-dof', payload: {
    candidateGrid: fixture.grid, maxDigits: 4, maxAuxiliary: 2, maxResults: 3,
    maxRoots: 50, maxCollections: 1000, maxProofStates: 3000,
    maxParticipants: 150, maxAicChains: 100, maxAicStates: 10000, aicDepth: 4,
  } } });
  assert.ok(response?.result, JSON.stringify(response));
  const results = response.result.results;
  const result = results.find(r => fixture.expected.every(e => r.eliminations.some(
    x => x.cell === e.cell && x.digit === e.digit)));
  assert.ok(result, family + ' must find the expected eliminations');
  assert.equal(result.family, family.toUpperCase());
  assert.ok(result.hydraBranches.length && result.baseNodes.length >= 2);
  if (family === 'alc') for (const f of ['ALS','AHS'])
    assert.ok(result.proofNodes.some(n => n.family === f));
  assert.equal(core.hydraSetPlacement(fixture.grid, result.proofNodes), true);
  assert.equal(possible(fixture.grid, result.proofNodes), true);
  for (const item of result.eliminations) {
    assert.ok(fixture.grid[item.cell].includes(item.digit));
    assert.equal(core.hydraSetPlacement(fixture.grid, result.baseNodes, item), true);
    assert.equal(core.hydraSetPlacement(fixture.grid, result.proofNodes, item), false);
    assert.equal(possible(fixture.grid, result.baseNodes, item), true);
    assert.equal(possible(fixture.grid, result.proofNodes, item), false);
  }
  assert.deepEqual(plain(result.eliminations.map(({cell,digit})=>({cell,digit}))), fixture.expected);
  console.log(family.toUpperCase() + '-Hydra: positive worker fixture verified');
}
