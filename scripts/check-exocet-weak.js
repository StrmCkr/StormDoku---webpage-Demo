const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'exocet-core', 'app-exocet-search']) require('../src/' + file);
const core = global.StormDoku, app = global.StormDokuApp;
const { checkRendering } = require('./exocet-render-harness');

const original = `
  1278 237 1237 23468 5 3468 2678 2478 9
  4 2579 279 1 268 689 25678 3 568
  2589 6 239 7 2348 3489 1 2458 458
  1267 2347 5 9 13468 13468 2368 1248 13468
  1269 8 123469 346 7 1346 23569 12459 13456
  169 349 13469 5 13468 2 3689 1489 7
  3 24579 2479 248 1248 14578 5789 6 158
  567 457 8 346 9 134567 357 157 2
  25679 1 2679 2368 2368 35678 4 5789 358
`.trim().split(/\s+/).map(value => Array.from(value, Number));
const placed = marks => marks.map(values => values.length === 1 ? values[0] : 0);
const solved = core.solveDlx(placed(original), 2);
assert.equal(solved.count, 1);
assert.equal(solved.solution[29], 5);
// The same corner geometry survives when r4c3 is unsolved. It cannot exclude its 5.
const widened = original.map((values, cell) => cell === 29 ? [4, 5] : values);
const identity = Array.from({ length: 9 }, (_, i) => i);
const find = (marks, grid, options = {}) => core.exocet.find(marks, grid, { mode: 'Weak', ...options });
const solve = core.solveDlx, count = core.countSolutionsDlx;
core.solveDlx = core.countSolutionsDlx = () => { throw new Error('Weak Exocet cannot use the solution'); };
try {
  for (const source of [original, widened]) for (const transpose of [false, true]) {
    const layout = app.toyMath.structuralPermutation(identity, identity, transpose);
    const marks = app.toyMath.mapCandidates(source, layout);
    const grid = placed(marks), witness = app.toyMath.mapValues(solved.solution, layout);
    assert.ok(witness.every((digit, cell) => marks[cell].includes(digit)));
    const { results } = find(marks, grid);
    const record = results.find(result => [39, 41].every(cell => result.base.includes(layout[cell])));
    assert.ok(record?.legalAssignments, 'Keep the verified Weak Exocet');
    assert.deepEqual(record.eliminations.map(item => item.cell * 10 + item.digit).sort((a, b) => a - b),
      [layout[35] * 10 + 8, layout[47] * 10 + 9].sort((a, b) => a - b));
    assert.ok(results.every(result => result.eliminations.every(item => witness[item.cell] !== item.digit)));
    assert.equal(find(marks, grid, { maxWeakTemplateChecks: 1 }).results.length, 0);
    assert.equal(find(marks, grid, { maxDigitTemplates: 1 }).results.length, 0);
    checkRendering(record, marks, grid);
  }
} finally { core.solveDlx = solve; core.countSolutionsDlx = count; }
console.log('Weak Exocet verified in both orientations: retain the two valid target removals and preserve the bypass.');
