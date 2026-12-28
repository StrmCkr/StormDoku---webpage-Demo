const assert = require('node:assert/strict');
for (const file of ['browser-core', 'app-toy-math', 'app-anti-sym']) require('../src/' + file);
const core = globalThis.StormDoku;
const anti = globalThis.StormDokuApp.antiSym;
const cases = [
  ['Serum', '8.123..9..7......86...84...9.....5..52.4..9.3....5...2..3.....17...2..6..6..487..', [[80, 9]]],
  ['FMK', '83..7..561...4......2..8.........914.........518.........9..2......5...174..6..3.', [[80, 9]]],
  ['Needle Pusher', '8.3..5..1.9..1..8.1..4..3....6....9.4...3...5.8....7....5..8..2.7..2..6.2..9..4..', [[26, 9]]],
  ['Switch', ['.76......','358......','42...6..5','....93.1.','...15..2.','..47.....','.......89','...98.2.7','895...13.'].join(''), [[8, 2], [17, 1]]],
  ['Doomed left-right mirror', '8.1...2...3.7.8.4.5...9...62..3.4..1..6...5...8.....7.4..6.5..3..32.14...........', [[8, 7]]],
  ['Eleven', '9.....2.47..2..8..3..1.8..5...............4.68.73.2.....9...6....8..3..7..27.15..', [[62, 3]]],
  ['Diagonal', '....7..81.4...6.7.8.....3.........6..2..4...71..3...............6..2..4.5..1..9..', [[17, 9]]],
];
for (const [name, text, expected] of cases) {
  assert.equal(text.length, 81, name);
  const givens = [...text].map(x => Number(x) || 0);
  const solved = core.solveDlx(givens, 2);
  assert.equal(solved.count, 1, name);
  const candidates = givens.map((v, cell) => v ? [v]
    : [1,2,3,4,5,6,7,8,9].filter(d => !core.peersOf(cell).some(p => givens[p] === d)));
  const report = anti.find(givens, givens, candidates, core);
  const mapped = anti.find(givens, givens, candidates, core, {}, { discoverySolution: solved.solution });
  assert(!mapped.invalidMappingSource, name + ': valid solution rejected');
  for (const record of mapped.results) {
    assert(record.permutation.every((to, from) => record.mapping[solved.solution[from]] === solved.solution[to]),
      name + ': solution discovery mapping mismatch');
  }
  assert.equal(anti.find(givens, givens, candidates, core, {}, { discoverySolution: Array(81).fill(1) }).invalidMappingSource, true);
  for (const [cell, digit] of expected) {
    assert(report.results.some(r => r.eliminations.some(x => x.cell === cell && x.digit === digit)), name + ': missing ' + cell + ':' + digit);
  }
  for (const record of report.results) {
    for (const item of record.eliminations) {
      assert(candidates[item.cell].includes(item.digit), name + ': not live');
      assert.notEqual(solved.solution[item.cell], item.digit, name + ': invalid elimination');
    }
    assert(record.proof && record.proof.cells.length);
  }
  console.log(name + ': ' + report.results.length + ' proof(s) passed');
}
const empty = Array(81).fill(0);
assert.equal(anti.find(empty, empty, empty.map(() => [1,2,3,4,5,6,7,8,9]), core).results.length, 0);
assert.equal(anti.find(empty, empty, empty.map(() => []), core, { diagonal: true }).unsupported, true);

// Exercise the bundled worker used by the offline page as well as the module.
const { Worker } = require('node:worker_threads');
require('../src/search-worker-source');
const worker = new Worker(`
  const { parentPort, workerData } = require('node:worker_threads');
  globalThis.self = globalThis;
  globalThis.postMessage = message => parentPort.postMessage(message);
  require('node:vm').runInThisContext(workerData);
  parentPort.on('message', data => self.onmessage({ data }));
`, { eval: true, workerData: globalThis.StormDokuSearchWorkerSource });
worker.on('message', message => {
  if (message.type === 'ready') {
    const givens = [...cases[0][1]].map(x => Number(x) || 0);
    const candidateGrid = givens.map((v, c) => v ? [v] : [1,2,3,4,5,6,7,8,9]
      .filter(d => !core.peersOf(c).some(p => givens[p] === d)));
    worker.postMessage({ id: 1, type: 'anti-sym', payload: { givens, grid: givens, candidateGrid, variantSettings: {} } });
  } else if (message.error || message.result) {
    worker.terminate();
    assert(!message.error, message.error);
    assert(message.result.results.some(r => r.eliminations.some(x => x.cell === 80 && x.digit === 9)), 'Bundled worker missed Serum');
    console.log('Offline worker: passed');
  }
});
worker.on('error', error => { throw error; });
