const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'exocet-core', 'app-exocet-search']) require('../src/' + file);
const core = global.StormDoku, app = global.StormDokuApp;
const { checkRendering } = require('./exocet-render-harness');
const fixtures = require('./exocet-audit-fixtures');
const identity = Array.from({ length: 9 }, (_, index) => index);
const layouts = [[identity, identity], [[3,5,4,7,6,8,2,0,1], [6,8,7,3,4,5,1,2,0]]];
const key = item => item.cell + ':' + item.digit;
let searches = 0, rendered = 0, nonunique = 0;
const seenFamilies = new Set();
for (const fixture of fixtures) {
  const original = fixture.rows.join(' ').split(' ').map(value => [...value].map(Number));
  const originalGrid = original.map(values => values.length === 1 ? values[0] : 0);
  const sourceGrid = fixture.givens ? core.decode(fixture.givens) : fixture.witnessRows
    ? fixture.witnessRows.join(' ').split(' ').map(value => value.length === 1 ? Number(value) : 0) : originalGrid;
  const witness = fixture.seed || core.solveDlx(sourceGrid, 2).solution;
  assert.ok(witness);
  assert.ok(witness.every((digit, cell) => original[cell].includes(digit)), fixture.audit + ': invalid test witness');
  const witnesses = [witness];
  if (fixture.seed) {
    witnesses.push(witness.map(digit => digit === 3 ? 4 : digit === 4 ? 3 : digit));
    for (const solution of witnesses) {
      assert.ok(core.UNITS.every(house => new Set(house.map(cell => solution[cell])).size === 9));
      assert.ok(solution.every((digit, cell) => original[cell].includes(digit)));
    }
    assert.notDeepEqual(witnesses[0], witnesses[1], 'This test must really admit multiple completions');
    nonunique++;
  }
  const originalReport = core.exocet.find(original, originalGrid, { mode: fixture.mode });
  const withoutPom = core.exocet.find(original, originalGrid, { mode: fixture.mode, includePom: false });
  assert.ok(withoutPom.results.length, fixture.audit + ': basic checks must work without POM');
  assert.ok(withoutPom.results.every(record => !record.templateCheck && !record.templateSupport.length));
  const enhancedAtoms = new Set(originalReport.results.flatMap(record => record.eliminations).map(key));
  for (const record of withoutPom.results) for (const item of record.eliminations) {
    assert.ok(enhancedAtoms.has(key(item)), fixture.audit + ': POM lost a basic deduction');
  }
  const withUnique = core.exocet.find(original, originalGrid, { mode: fixture.mode, includeUniqueness: true });
  assert.deepEqual(withUnique.results.filter(record => !record.requiresUnique), originalReport.results,
    fixture.audit + ': uniqueness must not change ordinary mirror/POM/double proofs');
  for (const record of withUnique.results.filter(record => record.requiresUnique)) {
    assert.equal(record.proofKind, 'uniqueness');
    assert.ok(app.exocetSearch.format(record, core).includes('assuming a unique solution'));
    assert.deepEqual(record.templateSupport, record.uniquenessArgument.templateSupport);
    assert.deepEqual(record.templateEliminations, record.uniquenessArgument.templateEliminations);
    checkRendering(record, original, originalGrid); rendered++;
  }
  for (const [rows, cols] of layouts) for (const transpose of [false, true]) {
    const layout = app.toyMath.structuralPermutation(rows, cols, transpose), relabel = digit => 10 - digit;
    const marks = app.toyMath.mapCandidates(original.map(values => values.map(relabel)), layout);
    const grid = app.toyMath.mapValues(originalGrid.map(digit => digit ? relabel(digit) : 0), layout);
    const oracles = witnesses.map(solution => app.toyMath.mapValues(solution.map(relabel), layout));
    const before = JSON.stringify([marks, grid]);
    const solve = core.solveDlx, count = core.countSolutionsDlx;
    core.solveDlx = core.countSolutionsDlx = () => { throw new Error('Exocet audit used a solution/uniqueness oracle'); };
    let report;
    try { report = core.exocet.find(marks, grid, { mode: fixture.mode }); }
    finally { core.solveDlx = solve; core.countSolutionsDlx = count; }
    const relevant = report.results.filter(record => fixture.audit === 'JR' ? record.name === 'Junior Exocet'
      : fixture.audit === 'SR' ? record.name === 'Senior Exocet'
        : fixture.audit === 'Double JE+' ? record.proofKind === 'double' && record.targetGroups.some(group => group.lockedDigit)
          : record.name === fixture.audit);
    assert.ok(relevant.length, fixture.audit + ' must remain operational');
    seenFamilies.add(fixture.audit);
    for (const record of relevant) {
      assert.ok(record.templateCheck, fixture.audit + ' missed JE POM');
      assert.ok(!record.requiresUnique && !record.uniquenessArgument);
      const proof = app.exocetSearch.format(record, core);
      assert.ok(proof.includes('JE template check') && !proof.includes('assuming a unique solution'));
      const atoms = new Set(record.eliminations.map(key));
      for (const item of [...record.templateEliminations, ...record.mirrorEliminations]) assert.ok(atoms.has(key(item)));
      const step = checkRendering(record, marks, grid); rendered++;
      for (const cell of step.exocetPreview.cross) assert.ok(!record.base.includes(cell)
        && !record.targets.includes(cell) && !record.mirrorCells?.includes(cell), 'S-cell wash must not obscure other roles');
      for (const group of record.targetGroups || []) if (group.lockedDigit) {
        for (const cell of group.cells) assert.equal(step.exocetPreview.marks.get(cell + ':' + group.lockedDigit), 'locked');
      }
      if (fixture.audit === 'Double JE+') assert.ok(proof.includes('locked non-base'));
      if (fixture.mode === 'SR') for (const component of record.components || [record]) {
        if(!component.juniorGeometry) assert.equal(component.mirrorCells?.length || 0, 0,
          'Transferred SR targets do not automatically acquire JR mirror nodes');
      }
    }
    for (const record of report.results) for (const item of record.eliminations) for (const solution of oracles) {
      assert.notEqual(solution[item.cell], item.digit, fixture.audit + ': ' + record.name + ' removes ' + key(item));
    }
    assert.equal(JSON.stringify([marks, grid]), before, 'No mutation or cascading');
    searches++;
  }
}
// Individually viable one-digit truths can be jointly impossible even when
// local house matching alone accepts the pair. Exercise that missing check.
{
  const fixture = require('./exocet-template-fixture');
  const marks = fixture.rows.join(' ').split(' ').map(value => [...value].map(Number));
  const grid = marks.map(values => values.length === 1 ? values[0] : 0), ctx = core.exocet.createContext(marks, grid);
  const left = [{ cell: 0, digit: 3 }], right = [{ cell: 26, digit: 3 }];
  const check = truths => core.exocet.conditionalTemplates(ctx, truths, [3], { checks: 0, limit: 500000 });
  assert.ok(check(left).valid && check(right).valid && ctx.feasible([...left, ...right]));
  assert.equal(check([...left, ...right]).valid, false, 'Doubles must check the joint template condition');
  assert.equal(core.exocet.conditionalTemplates(ctx, left, [3], { checks: 0, limit: 1 }).complete, false);
}
assert.equal(seenFamilies.size, 6);
assert.equal(nonunique, 1);
console.log('Exocet audit verified: ' + searches + ' transformed JR/JE+/SR/double searches; ' + rendered
  + ' proofs through actual RC/Rn/Cn/Bn renderers; joint POM, locked colours, separate uniqueness and two preserved completions.');
