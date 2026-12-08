const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const guardian = require('../src/guardian-seat-certificate');
const { buildSearchWorkerSource } = require('./build-search-worker');

let reply;
const context = vm.createContext({
  self: { postMessage(message) { if (message.result || message.error) reply = message; } },
});
vm.runInContext(buildSearchWorkerSource(), context);
context.window = {};
vm.runInContext(fs.readFileSync(require.resolve('../src/app-uniqueness-search.js'), 'utf8'), context);
const index = fs.readFileSync(require.resolve('../index.html'), 'utf8');
const fixture = index.match(/id="guardianSeatPencilmarkExample"\s+data-example-puzzle="([^"]+)"/);
assert.ok(fixture, 'The example must be loadable from StormDoku');
const parsed = context.StormDoku.parse729Data(fixture[1]);
assert.ok(parsed?.valid, 'The example must import as pencilmarks');
const candidateGrid = parsed.candidates;
assert.equal(candidateGrid.length, 81);
const grid = parsed.grid;
context.self.onmessage({ data: {
  id: 1, type: 'uniqueness-exchange-matching', payload: { candidateGrid, grid },
} });
assert.ok(reply?.result, reply?.error);
const record = reply.result.results.find(item => item.guardianSeats);
assert.ok(record, 'The Exchange + Matching worker must discover a larger-trade result');
assert.equal(JSON.stringify(record.eliminations), JSON.stringify([{ cell: 10, digit: 1 }]));
assert.ok(record.guardianSeats.swaps.some(trade => trade.seats.length === 6));
assert.ok(record.guardianSeats.swaps.some(trade => trade.seats.length === 7));
const step = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(
  record, candidateGrid, context.StormDoku);
assert.equal(step.desc, 'Exchange + Matching: 37 certified exchanges, '
  + 'larger trades (589) r149c12 + (578) r18c46,r7c48,r8c8; candidate (1)r2c2 is impossible: '
  + 'every compatible branch forces a certified swap or a house contradiction => r2c2<>1');
assert.equal(JSON.stringify(step.elim.items), JSON.stringify([{ cell: 10, digit: 1 }]));
assert.equal(step.guardianSeatPreview.groups.length, record.guardianSeats.swaps.length);
assert.ok(step.guardianSeatPreview.houseSeats.length);
assert.ok(step.guardianSeatPreview.groups.every(group => !group.orange && !group.red));
assert.match(step.guardianSeatPreview.legend, /no explicit orange\/red/);
context.self.onmessage({ data: {
  id: 2, type: 'uniqueness-entangled-guardians', payload: { candidateGrid, grid },
} });
assert.ok(reply.result.results.every(item => !item.guardianSeats));

const masks = candidateGrid.map((values, cell) => grid[cell] ? 1 << grid[cell]
  : values.reduce((mask, digit) => mask | 1 << digit, 0));
const options = { masks, fixed: grid, trial: record.eliminations[0], trades: record.guardianSeats.swaps };
assert.equal(guardian.proveGuardianSeat(options).status, 'elimination');
assert.equal(guardian.proveGuardianSeat({ ...options, maxNodes: 1 }).status, 'limit');
const sample = options.trades[0];
assert.equal(guardian.proveGuardianSeat({ ...options, trades: [{ ...sample, b: sample.a }] }).status, 'invalid');

// A legal trial completion and its seat-preserving exchange demonstrate
// exactly why the elimination requires the uniqueness premise.
const witness = Array.from(
  '856712394213649587974583216689324175345178629127956438432867951761295843598431762', Number);
const fits = board => board.every((digit, i) => grid[i] ? digit === grid[i] : candidateGrid[i].includes(digit))
  && context.StormDoku.UNITS.every(house => new Set(house.map(i => board[i])).size === 9);
assert.equal(witness[10], 1);
assert.ok(fits(witness));
const available = options.trades.find(({ seats, a, b }) =>
  [a, b].some(filling => seats.every((cell, i) => witness[cell] === filling[i])));
assert.ok(available);
const alternate = available.seats.every((cell, i) => witness[cell] === available.a[i])
  ? available.b : available.a;
const partner = witness.slice();
available.seats.forEach((cell, i) => { partner[cell] = alternate[i]; });
assert.ok(fits(partner));
assert.notEqual(witness.join(''), partner.join(''));
console.log(step.desc);
