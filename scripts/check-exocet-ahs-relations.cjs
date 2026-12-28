const assert = require('node:assert/strict');
global.window = global;
for (const name of ['browser-core', 'set-tools-core', 'ahs-core', 'exocet-core']) require('../src/' + name);
const core = global.StormDoku;
const cand = Array.from({ length: 81 }, () => [1,2,3,4,5,6,7,8,9]);
for (let cell = 3; cell < 9; cell++) cand[cell] = cand[cell].filter(d => d !== 1 && d !== 2);
const grid = Array(81).fill(0);
const ctx = core.exocet.createContext(cand, grid);
// Small constraint-level test, independent of Exocet geometry discovery.
const cover = { sector: 9, digits: [1], atoms: core.UNITS[9].map(cell => ({ cell, digit: 1 })) };
const seed = { mode: 'Plain', name: 'Test Exocet', base: [0], targets: [1,2], digits: [1],
  eliminations: [{ cell: 9, digit: 1 }], coverProof: { covers: [cover] } };
const ahs = { uniqueID: 'test', ahsSector: 0, ahsDigits: [1,2], ahsAllCells: [0,1,2], ahsDOF: 1 };
const results = core.exocet.findAhsRelationExtensions(ctx, grid, [seed], [ahs]);
assert.ok(results.length, 'An AHS must add a supported deduction');
assert.ok(results[0].ahsRelationProof.additional.some(a => a.cell === 18 && a.digit === 1));
assert.equal(core.exocet.findAhsRelationExtensions(ctx, grid, [seed], [ahs], { includeAhsRelations: false }).length, 0);
assert.deepEqual(cand[0], [1,2,3,4,5,6,7,8,9]);
console.log('Exocet AHS relation constraint and disabled control passed.');
