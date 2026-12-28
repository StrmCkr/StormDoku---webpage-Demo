const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = vm.createContext({});
vm.runInContext('globalThis.window = globalThis', context);
vm.runInContext(fs.readFileSync('src/advanced-family-core.js', 'utf8'), context);
for (const file of ['app-solver-hierarchy', 'app-solver-phase', 'app-solver-special-search']) {
  vm.runInContext(fs.readFileSync(`src/${file}.js`, 'utf8'), context);
}
const app = context.window.StormDokuApp;
const phases = app.solverHierarchy.build({ maxRank: 200 }).filter(p => p.kind === 'als-hydra');
assert.deepEqual(Array.from(phases, p => p.family), ['ALS', 'AHS', 'ALC']);
for (const phase of phases) {
  const type = phase.family.toLowerCase() + '-hydra';
  assert.equal(app.solverPhase.allowsType(phase, new Set([type])), true);
  assert.equal(app.solverPhase.allowsType(phase, new Set()), false);
}
const calls = [];
const search = app.solverSpecialSearch.create({
  isHydraEnabled: () => true, isFamilyHydraEnabled: () => true,
  getHydraMaxDigits: () => 5, getHydraMaxAuxiliary: () => 5, getHydraMaxResults: () => 100,
  runSearchWorker: async type => { calls.push(type); return { results: [] }; },
});
(async () => {
  for (const phase of phases) await search.findSolverAlsHydraMoveInWorker([], phase, {}, 'interactive');
  assert.deepEqual(calls, ['hydra-als-dof', 'hydra-ahs-dof', 'hydra-alc-dof']);
  console.log('Unfathomable Hydra phases and worker dispatch verified.');
})().catch(error => { console.error(error); process.exitCode = 1; });
