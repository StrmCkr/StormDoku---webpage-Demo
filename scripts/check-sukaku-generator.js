const assert = require('node:assert/strict');
require('../src/browser-core.js');
const core = globalThis.StormDoku;

for (let attempt = 0; attempt < 5; attempt++) {
  const result = core.generateSukaku();
  assert.equal(result.puzzle.length, 81);
  assert.equal(result.puzzle.filter(Boolean).length, 0);
  assert.equal(result.candidates.length, 81);
  assert.ok(result.candidates.every((values, cell) => values.length >= 2 && values.includes(result.solution[cell])));
  assert.ok(result.candidates.flat().length < 729);
  const check = core.solveSukaku(result.candidates, result.puzzle, 2, { timeoutMs: 30000 });
  assert.equal(check.timedOut, false);
  assert.equal(check.count, 1);
  assert.deepEqual(check.solution, result.solution);
}
console.log('Five generated Sukakus verified unique with no givens.');
