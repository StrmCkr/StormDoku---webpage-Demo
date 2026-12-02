const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'exocet-core', 'app-exocet-search']) require('../src/' + file);
const core = global.StormDoku, app = global.StormDokuApp;
const { checkRendering } = require('./exocet-render-harness');
const fixtures = require('./exocet-direct-fixtures');
const identity = Array.from({ length: 9 }, (_, index) => index);
const rows = [identity, [8,7,6,5,4,3,2,1,0], [3,5,4,7,6,8,2,0,1]];
const cols = [identity, [2,0,1,8,7,6,4,5,3], [6,8,7,3,4,5,1,2,0]];
const same = (a, b) => [...a].sort((x,y) => x-y).join(',') === [...b].sort((x,y) => x-y).join(',');
const parse = fixture => fixture.rows.join(' ').split(' ').map(value => [...value].map(Number));
const gridOf = marks => marks.map(values => values.length === 1 ? values[0] : 0);
let searches = 0;
for (const [name, fixture] of Object.entries(fixtures)) {
  const marksOriginal = parse(fixture), gridOriginal = gridOf(marksOriginal);
  const solved = core.solveDlx(name === 'relaxed' ? gridOf(parse(fixtures.escape)) : gridOriginal, 2);
  assert.equal(solved.count, 1);
  assert.ok(solved.solution.every((digit, cell) => marksOriginal[cell].includes(digit)));
  for (const rowMap of rows) for (const colMap of cols) for (const transpose of [false, true]) {
    const layout = app.toyMath.structuralPermutation(rowMap, colMap, transpose), relabel = digit => 10 - digit;
    const marks = app.toyMath.mapCandidates(marksOriginal.map(values => values.map(relabel)), layout);
    const grid = app.toyMath.mapValues(gridOriginal.map(digit => digit ? relabel(digit) : 0), layout);
    const witness = app.toyMath.mapValues(solved.solution.map(relabel), layout), before = JSON.stringify([marks, grid]);
    const solve = core.solveDlx, count = core.countSolutionsDlx;
    core.solveDlx = core.countSolutionsDlx = () => { throw new Error('Direct rule used a solution/uniqueness oracle'); };
    let report;
    try { report = core.exocet.find(marks, grid, { mode: 'JR', includePom: false, includeDouble: false, maxTemplateNodes: 1 }); }
    finally { core.solveDlx = solve; core.countSolutionsDlx = count; }
    const record = report.results.find(item => same(item.base, fixture.base.map(cell => layout[cell]))
      && same(item.targets, fixture.targets.map(cell => layout[cell])));
    assert.ok(record, name + ' construct not found');
    assert.ok(!record.templateCheck && !record.requiresUnique && !record.uniquenessArgument);
    if (fixture.rule) {
      const rule = record.directRules.find(item => item.rule === fixture.rule && item.digit === relabel(fixture.digit));
      assert.ok(rule, name + ' missing direct rule ' + fixture.rule);
      for (const expected of fixture.expected) assert.ok(rule.eliminations.some(item => item.cell === layout[expected.cell]
        && item.digit === relabel(expected.digit)), name + ' missing ' + layout[expected.cell] + ':' + relabel(expected.digit)
          + ' under ' + rowMap.join('') + '/' + colMap.join('') + '/' + transpose);
      assert.ok(app.exocetSearch.format(record, core).includes('Rule ' + fixture.rule));
      if (fixture.rule === 8) assert.equal(rule.cells.length, 2, 'A two-position lock must not be converted into an assumed single');
    } else {
      assert.ok(record.relaxedCompanions.includes(layout[fixture.relaxedCell]));
      assert.ok(record.sCells.includes(layout[fixture.relaxedCell]), 'Relaxed companion must remain in the S count');
      assert.ok(record.covers.find(item => item.digit === relabel(fixture.relaxedDigit)).cells.includes(layout[fixture.relaxedCell]));
    }
    const step = checkRendering(record, marks, grid);
    if (!fixture.rule) assert.ok(step.exocetPreview.cross.has(layout[fixture.relaxedCell]), 'Relaxed S source must be visible');
    for (const result of report.results) for (const item of result.eliminations) assert.notEqual(witness[item.cell], item.digit);
    assert.equal(JSON.stringify([marks, grid]), before, 'Direct rules must not cascade');
    searches++;
  }
}
// A second possible escape prevents the unknown-base version of Rule 11.
{
  const marks = parse(fixtures.escape); marks[47] = [4,5]; marks[11].push(5);
  const report = core.exocet.find(marks, gridOf(marks), { mode: 'JR', includePom: false, includeDouble: false });
  const record = report.results.find(item => same(item.base, fixtures.escape.base) && same(item.targets, fixtures.escape.targets));
  assert.ok(record && !record.directRules.some(item => item.rule === 11 && item.digit === 5));
  assert.ok(!record.eliminations.some(item => item.cell === 32 && item.digit === 5));
}
// Unlock the mirror digit. A newly proved value must not be applied and then
// used to manufacture the former Rule 8 consequence in the same search.
{
  const marks = parse(fixtures.mirror); marks[18] = [5,6]; marks[0].push(5);
  const record = core.exocet.find(marks, gridOf(marks), { mode: 'JR', includePom: false, includeDouble: false }).results
    .find(item => same(item.base, fixtures.mirror.base) && same(item.targets, fixtures.mirror.targets));
  assert.ok(record && !record.eliminations.some(item => item.cell === 23 && item.digit === 5));
}
// Shared target/companion base candidates do not meet the relaxed condition.
{
  const marks = parse(fixtures.relaxed); marks[fixtures.relaxed.relaxedCell].push(9);
  assert.ok(!core.exocet.find(marks, gridOf(marks), { mode: 'JR', includePom: false, includeDouble: false }).results
    .some(item => same(item.base, fixtures.relaxed.base) && same(item.targets, fixtures.relaxed.targets)));
}
// Exceeding the mirror-proof budget must not use an incomplete list of cases.
{
  const marks = parse(fixtures.mirror);
  const report = core.exocet.find(marks, gridOf(marks), { mode: 'JR', includePom: false, includeDouble: false, maxDirectMirrorChecks: 1 });
  assert.ok(report.results.every(record => !record.directRules.some(rule => rule.rule === 8)));
}
console.log('Direct Exocet rules verified: ' + searches + ' transformed searches for Rules 8/11/12 and disjoint companions; real four-view rendering, negative controls, no POM/uniqueness/solution lookup or cascading.');
