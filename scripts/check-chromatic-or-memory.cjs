const assert = require('node:assert/strict');
require('../src/browser-core.js');
require('../src/chromatic-core.js');
require('../src/chromatic-als-core.js');
require('../src/memory-chains-core.js');
const chromatic = globalThis.StormChromaticCore;
const cand = Array.from({ length: 81 }, () => []);
// Four cells in one row cannot use only three colours. Both extra
// candidates are guardians, even when they occur inside the graph.
for (const c of [0, 1, 2, 3]) cand[c] = [1, 2, 3];
cand[0].push(4);
cand[3].push(5);
const cert = chromatic.certifyOr(cand, [0, 1, 2, 3], [1, 2, 3]);
assert.deepEqual(cert.values, [4, 35]);
assert.equal(chromatic.certifyOr(cand, [0, 1, 2], [1, 2, 3]), null);
assert.equal(chromatic.certifyOr(cand, [0, 1, 2, 3], [1, 2, 3, 4]), null);
console.log('Chromatic OR certificates retain all live guardians and reject colourable graphs.');
