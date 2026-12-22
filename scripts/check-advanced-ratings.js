const assert = require('node:assert/strict');
const vm = require('node:vm');
const { buildSearchWorkerSource } = require('./build-search-worker');
const context = vm.createContext({ self: { postMessage() {} }, console, setTimeout, clearTimeout });
context.window = context;
vm.runInContext(buildSearchWorkerSource(), context);
const families = context.StormDokuAdvancedFamilies;
assert.equal(families.score('exocet', 'Plain'), 14.5);
assert.equal(families.score('exocet', 'Almost'), 15.125);
assert.equal(new Set(families.uniqueModes).size, families.uniqueModes.length);
for (const mode of families.uniqueModes) {
  assert(Number.isFinite(families.score('uniqueness', mode)), mode);
}
for (let i = 1; i < families.uniqueModes.length; i++) {
  assert(families.score('uniqueness', families.uniqueModes[i - 1])
    <= families.score('uniqueness', families.uniqueModes[i]), 'uniqueness score order');
}
assert.equal(families.rankForScore(14.5), 170);
assert.equal(families.rankForScore(3), 40);
assert.equal(families.rankForScore(3.25), 50);
assert.equal(families.rankForScore(4.25), 70);
assert.equal(families.rankForScore(10), 130);
assert.equal(families.rankForScore(16), 180);
assert.equal(families.rankForScore(17), 190);
assert.equal(families.modeForStep({ tech: 'symmetrical-placement' }).mode, 'Symmetrical Placement');
assert.equal(families.modeForStep({ tech: 'qiu-deadly-pattern-type-2-4-digit' }).mode, 'Qiu:type-2-4-digit');
assert.equal(families.modeForStep({ name: 'Avoidable Hidden Rectangle Type 3.1 XZ' }).mode, 'AHUR:3');
assert.equal(families.modeForStep({ name: 'Unique Rectangle Type 3 - ALS-XZ' }).mode, 'UR:3-xz');
const load = require('node:fs').readFileSync;
for (const file of ['app-rating-data.js', 'app-rating-runtime.js', 'app-solver-hierarchy.js']) {
  vm.runInContext(load(require('node:path').join(__dirname, '..', 'src', file), 'utf8'), context);
}
const plan = context.StormDokuApp.solverHierarchy.build();
const msls = plan.findIndex(phase => phase.kind === 'msls');
const exocet = plan.findIndex(phase => phase.kind === 'exocet');
const unique = plan.findIndex(phase => phase.kind === 'uniqueness');
assert(unique >= 0 && unique < msls && exocet > msls);
assert(plan.findIndex(p => p.mode === 'UR:1') < plan.findIndex(p => p.name === 'moderate-chains'));
assert(plan.findIndex(p => p.mode === 'UR:3-chain') > plan.findIndex(p => p.name === 'brutal-als-chain'));
assert.equal(plan.filter(p => p.kind === 'uniqueness').length, families.uniqueModes.length);
assert.deepEqual(Array.from(plan.filter(p => p.kind === 'exocet'), p => p.mode), Array.from(families.exocets));
const runtime = context.StormDokuApp.ratingRuntime.create(context.StormDokuApp.ratingData);
assert(!runtime.generationTechniqueProfile('Very Easy').moveTypes.has('uniqueness'));
assert(runtime.generationTechniqueProfile('Easy').moveTypes.has('uniqueness'));
const easyPlan = context.StormDokuApp.solverHierarchy.build(runtime.generationTechniqueProfile('Easy'));
assert(easyPlan.some(p => p.mode === 'UR:1'));
assert(!easyPlan.some(p => p.mode === 'UR:3-chain'));
vm.runInContext(load(require('node:path').join(__dirname, '..', 'src', 'app-difficulty-data.js'), 'utf8'), context);
const rows = context.StormDokuApp.difficultyInfoData.groups.flatMap(group =>
  group.items.map(([name, score]) => ({ category: group.category, name, score })));
assert(rows.some(row => row.name === 'UR:1' && row.category === 'EASY' && row.score === '3'));
assert(rows.some(row => row.name === 'UR:3-chain' && row.category === 'BRUTAL'));
const candidates = Array.from({ length: 81 }, () => []);
for (const cell of [0, 1, 27]) candidates[cell] = [1, 2];
candidates[28] = [1, 2, 3];
const empty = Array(81).fill(0);
const report = families.find('uniqueness', 'UR:1', candidates, empty, empty);
assert(Array.from(report.results).some(record => [1, 2].every(digit =>
  record.eliminations.some(item => item.cell === 28 && item.digit === digit))), 'UR Type 1 dispatch');
assert.equal(families.find('uniqueness', 'Symmetrical Placement', candidates, empty, empty).results.length, 0);
console.log('Advanced family ratings and order verified.');
