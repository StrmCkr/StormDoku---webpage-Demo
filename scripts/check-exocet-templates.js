const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'exocet-core', 'app-exocet-search']) require('../src/' + file);
const core = global.StormDoku, app = global.StormDokuApp, fixture = require('./exocet-template-fixture');
const original = fixture.rows.join(' ').split(' ').map(value => [...value].map(Number));
const originalGrid = original.map(values => values.length === 1 ? values[0] : 0);
const solved = core.solveDlx(originalGrid, 2);
assert.equal(solved.count, 1, 'Comparison grid must have a unique oracle for regression checks');
const identity = Array.from({ length: 9 }, (_, i) => i);
const rows = [identity, [8,7,6,5,4,3,2,1,0], [3,5,4,7,6,8,2,0,1]];
const cols = [identity, [2,0,1,8,7,6,4,5,3], [6,8,7,3,4,5,1,2,0]];
const same = (a, b) => [...a].sort((x, y) => x - y).join(',') === [...b].sort((x, y) => x - y).join(',');
let searches = 0;
for (const rowMap of rows) for (const colMap of cols) for (const transpose of [false, true]) {
  const layout = app.toyMath.structuralPermutation(rowMap, colMap, transpose), relabel = digit => 10 - digit;
  const marks = app.toyMath.mapCandidates(original.map(values => values.map(relabel)), layout);
  const grid = app.toyMath.mapValues(originalGrid.map(digit => digit ? relabel(digit) : 0), layout);
  const oracle = app.toyMath.mapValues(solved.solution.map(relabel), layout), before = JSON.stringify([marks, grid]);
  const solve = core.solveDlx, count = core.countSolutionsDlx;
  core.solveDlx = core.countSolutionsDlx = () => { throw new Error('JE template check used a solution'); };
  let report;
  try { report = core.exocet.find(marks, grid, { mode: 'JR' }); }
  finally { core.solveDlx = solve; core.countSolutionsDlx = count; }
  const match = report.results.find(record => same(record.base, fixture.base.map(cell => layout[cell]))
    && same(record.targets, fixture.targets.map(cell => layout[cell])));
  assert.ok(match && match.templateCheck);
  for (const item of fixture.expected) assert.ok(match.eliminations.some(actual => actual.cell === layout[item.cell]
    && actual.digit === relabel(item.digit)), 'Quoted YZF target/mirror/template exclusion missing');
  for (const item of [{ cell: 12, digit: 1 }, { cell: 24, digit: 5 }]) {
    assert.ok(match.lockedMembers.some(actual => actual.cell === layout[item.cell] && actual.digit === relabel(item.digit)));
  }
  assert.equal(match.lockedMembers.length, 2, 'Only structural locked members should be named');
  assert.ok(same(match.mirrorCells, [13,14,25,26].map(cell => layout[cell])), 'Diagonal targets use their correct mirror mini-lines');
  for (const item of [{ cell: 23, digit: 3 }, { cell: 32, digit: 3 }, { cell: 32, digit: 5 }, { cell: 12, digit: 9 }, { cell: 23, digit: 9 }]) {
    assert.ok(match.templateEliminations.some(actual => actual.cell === layout[item.cell] && actual.digit === relabel(item.digit)));
  }
  for (const record of report.results) for (const item of record.eliminations) assert.notEqual(oracle[item.cell], item.digit);
  const proof = app.exocetSearch.format(match, core);
  assert.ok(proof.includes('locked members') && proof.includes('JE template check'));
  const step = app.exocetSearch.stepFromRecord(match, marks, grid, proof);
  assert.deepEqual(step.elim.items, match.eliminations);
  assert.equal(JSON.stringify([marks, grid]), before, 'No mutation or cascading');
  searches++;
}
const plain = core.exocet.find(original, originalGrid, { mode: 'JR', includePom: false }).results
  .find(record => same(record.base, fixture.base) && same(record.targets, fixture.targets));
assert.ok(plain && !plain.templateCheck);
assert.ok(plain.eliminations.some(item => item.cell === 26 && item.digit === 3), 'Mirror correction works independently of template checks');
assert.ok(plain.directRules.some(rule => rule.rule === 11 && rule.digit === 5
  && rule.eliminations.some(item => item.cell === 32)), 'Direct escape confinement now proves this former POM-only deduction');
const localOnly = core.exocet.find(original, originalGrid, { mode: 'JR', includePom: false, includeDirectRules: false }).results
  .find(record => same(record.base, fixture.base) && same(record.targets, fixture.targets));
assert.ok(!localOnly.eliminations.some(item => item.cell === 32 && item.digit === 5), 'This deduction needs the direct rule or template check');
const enhanced = core.exocet.find(original, originalGrid, { mode: 'JR' }).results
  .find(record => same(record.base, fixture.base) && same(record.targets, fixture.targets));
assert.ok(plain.eliminations.every(item => enhanced.eliminations.some(other => other.cell === item.cell && other.digit === item.digit)),
  'Adding template checks must retain the ordinary mirror and target exclusions');
for (const budget of [{ maxTemplateChecks: 1 }, { maxTemplateNodes: 1 }, { maxDigitTemplates: 1 }]) {
  assert.ok(!core.exocet.find(original, originalGrid, { mode: 'JR', ...budget }).results.some(record =>
    same(record.base, fixture.base) && same(record.targets, fixture.targets)), 'Partial template enumeration cannot prove an exclusion');
}
const context = core.exocet.createContext(original, originalGrid);
for (const digit of [1,3,5,9]) for (const template of core.exocet.digitTemplates(context, digit)) {
  assert.equal(template.length, 9);
  assert.ok(core.UNITS.every(house => template.filter(cell => house.includes(cell)).length === 1));
  assert.ok(template.every(cell => context.domains[cell].includes(digit)));
  originalGrid.forEach((value, cell) => { if (value === digit) assert.ok(template.includes(cell)); });
}
console.log('JE templates verified: ' + searches + ' transformed comparison grids, all quoted target/mirror/POM exclusions, structural locked members, budget guards and no solution access or cascading.');
