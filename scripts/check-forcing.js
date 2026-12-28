const assert = require('node:assert/strict');
require('../src/browser-core.js');
require('../src/forcing-core.js');
require('../src/memory-chains-core.js');
const core = globalThis.StormDoku;
const forcing = globalThis.StormDokuForcing;
globalThis.window = globalThis;
require('../src/advanced-family-core.js');
require('../src/app-rating-data.js');
require('../src/app-rating-runtime.js');
require('../src/app-solver-hierarchy.js');
const app = globalThis.StormDokuApp;
const rating = app.ratingRuntime.create(app.ratingData);
assert.equal(rating.generationTechniqueProfile('Unfathomable').moveTypes.has('forcing-chain'), false);
const forcingProfile = rating.generationTechniqueProfile('Mental Force Awakened');
const phases = app.solverHierarchy.build(forcingProfile);
assert.deepEqual(phases.filter(p => p.kind === 'forcing').map(p => p.mode), forcing.modes.map(([m]) => m));
assert.equal(phases.at(-1).mode, 'bowmans-bingo');
assert.equal(app.solverHierarchy.build(rating.generationTechniqueProfile('Unfathomable')).some(p => p.kind === 'forcing'), false);
const solution = Array.from({ length: 81 }, (_, c) =>
  (Math.floor(c / 9) * 3 + Math.floor(c / 27) + c % 9) % 9 + 1);
let randomState = 719;
function random() {
  randomState = (randomState * 1664525 + 1013904223) >>> 0;
  return randomState / 4294967296;
}
// Independent candidate-constrained backtracking, used only by this test.
function hasCompletion(candidates, forced) {
  const grid = Array(81).fill(0);
  function visit() {
    let best = -1, choices = null;
    for (let c = 0; c < 81; c++) if (!grid[c]) {
      const digits = (c === forced.cell ? [forced.digit] : candidates[c])
        .filter(d => candidates[c].includes(d) && core.peersOf(c).every(p => grid[p] !== d));
      if (!digits.length) return false;
      if (!choices || digits.length < choices.length) { best = c; choices = digits; }
    }
    if (best < 0) return true;
    for (const d of choices) {
      grid[best] = d;
      if (visit()) return true;
    }
    grid[best] = 0;
    return false;
  }
  return visit();
}
for (const [mode] of forcing.modes) {
  let result = null;
  for (let trial = 0; trial < 20 && !result; trial++) {
    const candidates = solution.map(d => {
      const s = new Set([d]);
      const count = 2 + Math.floor(random() * 3);
      while (s.size < count) s.add(1 + Math.floor(random() * 9));
      return [...s].sort((a, b) => a - b);
    });
    result = forcing.find(mode, candidates, core);
    if (!result) continue;
    for (const elim of result.eliminations) {
      assert.notEqual(solution[elim.cell], elim.digit, `${mode}: removed known solution`);
      assert.equal(hasCompletion(candidates, elim), false, `${mode}: legal completion`);
    }
  }
  assert.ok(result?.eliminations.length, `${mode}: no positive fixture`);
  const links = forcing.drawingLinks(result);
  assert.ok(links.some(link => link.kind === 'weak'));
  if (!['nishio', 'bowmans-bingo'].includes(mode)) assert.ok(links.some(link => link.kind === 'strong'));
  else {
    assert.equal(result.branches.length, 1);
    assert.equal(result.branches[0].conflict, true);
    if (mode === 'nishio') assert.ok(result.branches[0].proof.every(p =>
      p.atom % 10 === result.branches[0].assumption.digit));
    assert.match(forcing.describeCase(result), /Assume/);
  }
  for (let i = 0; i < result.branches.length; i++) {
    assert.ok(forcing.drawingLinks(result, i).every(link => link.branchIndex === i));
    const branch = result.branches[i];
    for (const witness of branch.witnesses || []) {
      if (branch.conflict) continue;
      const description = forcing.describeBranch(result, i, witness.target);
      assert.ok(description.lines.length, 'Each conclusion needs its actual proof path');
      if (!branch.conflict) assert.match(description.end, /false/);
      assert.ok(forcing.branchProof(result, i, witness.target).some(node => node.atom === witness.witness));
    }
    if (branch.conflict) assert.match(forcing.describeBranch(result, i).end, /Contradiction/);
  }
  console.log(`${mode}: independently checked ${result.eliminations.length} eliminations`);
}

// Presentation must preserve dependency joins and only compact real paths.
const node = (atom, value, parents, rule = 'weak link') => ({ atom, value, parents, rule, groupId: 0 });
const sample = { groupNames: ['test group'], branches: [{
  proof: [node(1, 1, [], 'assumption'), node(11, -1, [1]), node(12, 1, [11], 'strong link')],
  witnesses: [{ target: 12, witness: 12 }], conflict: false,
}] };
assert.equal(forcing.describeBranch(sample, 0, 12).linear, true);
assert.match(forcing.describeBranch(sample, 0, 12).chain, / → /);
sample.branches[0].proof.push(node(22, -1, [1, 12], 'remaining candidate'));
sample.branches[0].witnesses = [{ target: 22, witness: 22 }];
const joined = forcing.describeBranch(sample, 0, 22);
assert.equal(joined.linear, false);
assert.equal(joined.chain, null);
assert.match(joined.lines.at(-1).text, /#1 .* \+ #3 /);
