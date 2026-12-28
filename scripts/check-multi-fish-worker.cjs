const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
let messages = [];
const ctx = { console, Date, setTimeout, clearTimeout, postMessage: m => messages.push(m) };
ctx.self = ctx;
ctx.globalThis = ctx;
ctx.importScripts = (...files) => {
  for (const file of files) {
    const name = file.split('?')[0];
    vm.runInContext(fs.readFileSync(path.join(root, 'src', name), 'utf8'), ctx, { filename: name });
  }
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'src/search-worker.js'), 'utf8'), ctx);
const core = ctx.StormDoku;
const grid = core.decode('000504000010000070003000900500090002000200040800007006007000100090050030000802000');
const candidates = core.allCandidates(grid);
function request(type, payload) {
  messages = [];
  ctx.onmessage({ data: { id: 1, type, payload } });
  const response = messages.find(m => m.id === 1 && m.type !== 'progress');
  assert.ok(response, type + ' worker response');
  assert.ok(!response.error, response.error);
  return response.result;
}
const empty = Array(81).fill(0);
const fish = request('multi-fish', { fixedGrid: grid, candidateGrid: candidates,
  options: { maxSize: 2, maxResults: 1, maxStates: 20000, maxTotalStates: 100000, withStats: true } });
assert.ok(fish.stats.states <= 100000);
assert.ok(fish.reports.length, 'Multi-Fish must find a positive worker result');
for (const report of fish.reports) for (const e of report.eliminations) {
  assert.ok(candidates[e.cell].includes(e.digit));
  const forced = candidates.map(ds => [...ds]);
  forced[e.cell] = [e.digit];
  const result = core.solveSukaku(forced, grid, 1);
  assert.equal(result.count, 0, 'Invalid elimination at ' + e.cell + ':' + e.digit);
}
console.log('Worker Multi-Fish deductions independently verified:', fish.reports.length);
