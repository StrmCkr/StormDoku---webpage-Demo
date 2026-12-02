const assert = require('node:assert/strict');
global.window = global;
for (const file of [
  'browser-core', 'set-tools-core', 'pom-core', 'als-core', 'als-dof-core',
  'hydra-core', 'als-link-core', 'ahs-core', 'ahs-link-core',
  'subset-report-core', 'mini-sectors-core', 'strong-link-core', 'chain-core',
  'alc-core', 'ahs-xy-core', 'ahs-dof-core', 'app-toy-math', 'exocet-core',
  'exocet-alc-dof-test-core',
]) require(`../src/${file}`);

const core = global.StormDoku;
const fixtures = require('./exocet-fixtures');
const fixture = fixtures[0];
const marks = fixture.rows.join(' ').split(' ').map(value => Array.from(value, Number));
const grid = marks.map(values => values.length === 1 ? values[0] : 0);
const oracleReport = core.exocet.find(marks, grid, { mode: fixture.mode });
const oracle = oracleReport.results.find(record =>
  record.base.join(',') === fixture.base.join(',')
  && record.targets.join(',') === fixture.targets.join(','));
assert.ok(oracle, 'the published fixture must still be available as the comparison oracle');

const report = core.exocetAlcDofTest.compareConstruct(marks, oracle, {
  alsMaxCells: 4,
  alsMaxDigits: 5,
  alsMaxDof: 3,
  ahsMaxCells: 6,
  ahsMaxDigits: 5,
  ahsMaxDof: 3,
  maxDofRoots: 40,
});
assert.equal(report.technique, 'Exocet via ALS/AHS DOF test');
assert.deepEqual(report.oracle.base, fixture.base);
assert.deepEqual(report.oracle.targets, fixture.targets);
assert.ok(Array.isArray(report.eliminationComparison.missing));
console.log(JSON.stringify({
  fixture: fixture.document,
  mode: fixture.mode,
  reproduced: report.reproduced,
  inventory: report.inventory,
  structural: {
    hasBaseWitness: report.structural.hasBaseWitness,
    hasTargetWitness: report.structural.hasTargetWitness,
    hasCrossWitness: report.structural.hasCrossWitness,
  },
  matchedEliminations: report.eliminationComparison.matched,
  missingEliminations: report.eliminationComparison.missing,
  note: report.note,
}, null, 2));
