const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '../src/app.js'), 'utf8');
const start = app.indexOf('    function resetMemoryAndForceResults()');
const end = app.indexOf('    function clearFoundResultPanes()', start);
assert(start >= 0 && end > start);
const panes = { 'memory-results-z-chain': {}, 'force-results-forcing-chain': {} };
const buttons = {
  '[data-memory-mode]': [{ dataset: { memoryMode: 'z-chain' }, textContent: 'Z-Chain' }],
  '[data-force-mode]': [{ dataset: { forceMode: 'forcing-chain' }, textContent: 'Forcing Chain' }],
};
const context = {
  chainProofPanes: new Map(),
  document: { querySelectorAll: key => buttons[key], getElementById: key => panes[key] },
  puzzle: [0], promotedValues: [0], cand: [[1, 2]], variantSettings: { diagonal: false },
};
vm.createContext(context);
vm.runInContext(app.slice(start, end), context);
assert(context.chainProofSnapshotMatches([0], [[1, 2]], { diagonal: false }));
context.cand[0].pop();
assert(!context.chainProofSnapshotMatches([0], [[1, 2]], { diagonal: false }));
context.cand[0].push(2);
context.variantSettings.diagonal = true;
assert(!context.chainProofSnapshotMatches([0], [[1, 2]], { diagonal: false }));
context.resetMemoryAndForceResults();
assert.equal(panes['memory-results-z-chain'].textContent, 'No Z-Chain search has been run.');
assert.equal(panes['force-results-forcing-chain'].textContent, 'No Forcing Chain search has been run.');
console.log('Chain result reset and snapshot checks passed.');

const actionsSource = fs.readFileSync(path.join(__dirname, '../src/app-highlighted-move-actions.js'), 'utf8');
const actionContext = { window: {} };
vm.runInNewContext(actionsSource, actionContext);
let live = [[1, 2]];
let variants = { diagonal: false };
const actions = actionContext.window.StormDokuApp.highlightedMoveActions.create({
  getBoardComplete: () => false, getPromotionQueue: () => [], getCandidates: () => live,
  getVariantSettings: () => variants,
});
const step = { proofCandidateGrid: [[1, 2]], proofVariantSettings: { diagonal: false },
  elim: { items: [{ cell: 0, digit: 2 }] } };
assert(actions.canApply(step));
live = [[2]];
assert(!actions.canApply(step));
live = [[1, 2]];
variants = { diagonal: true };
assert(!actions.canApply(step));
const selectionSource = fs.readFileSync(path.join(__dirname, '../src/app-selected-chain-controller.js'), 'utf8');
vm.runInNewContext(selectionSource, actionContext);
let warned = false;
const selection = actionContext.window.StormDokuApp.selectedChainController.create({
  state: {}, reports: {}, actions: { setStatus: () => { warned = true; } }, isReportCurrent: () => false,
});
assert.equal(selection.select(0), false);
assert(warned);
console.log('Stale chain selection and Apply checks passed.');
