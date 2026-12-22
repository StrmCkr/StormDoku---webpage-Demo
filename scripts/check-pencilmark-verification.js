const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
globalThis.self = { postMessage() {} };
require('../src/search-worker-source');
vm.runInThisContext(globalThis.StormDokuSearchWorkerSource);
const core = globalThis.StormDoku;
const marks = fs.readFileSync('scripts/fixture-next-r3c1.txt', 'utf8').trim()
  .split(/\s+/).filter(value => value !== '|').map(value => [...value].map(Number));
const puzzle = Array(81).fill(0);
const solved = core.solveSukaku(marks, puzzle, 2);
assert.equal(solved.count, 1);
assert.equal(core.solveDlx(puzzle.map((d, cell) => cell === 18 ? 4 : d), 1).count, 1);
const window = {};
vm.runInNewContext(fs.readFileSync('src/app-elimination-verifier.js', 'utf8'), { window });
const verifier = window.StormDokuApp.eliminationVerifier.create({
  core, state: { puzzle, solution: solved.solution, cand: marks, originalCandidates: marks },
});
assert.equal(verifier.verify([{ cell: 18, digit: 4 }]).ok, true);
assert.equal(verifier.verify([{ cell: 18, digit: solved.solution[18] }]).ok, false);
console.log('Pencilmark verification accepts r3c1<>4 and rejects removal of the solution digit.');
