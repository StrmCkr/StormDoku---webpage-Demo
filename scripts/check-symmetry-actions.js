const assert = require('node:assert/strict');
const fs = require('node:fs');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'app-toy-catalog', 'app-toy-compatibility', 'app-symmetrical-placement',
  'app-highlighted-move', 'app-highlighted-move-actions', 'app-promotion-controller', 'app-cycle-application']) require('../src/' + file);
const core = global.StormDoku;
const app = global.StormDokuApp;
const symmetry = app.symmetricalPlacement;
const givens = core.decode(['.....2158', '...1..437', '....3.962', '.1.3....5', '..3.2.7..',
  '2....1.9.', '176.4....', '839..6...', '5428.....'].join(''));
const originalCandidates = core.allCandidates(givens);
const oracle = core.solveDlx(givens, 2).solution;
const report = symmetry.find(givens, givens, originalCandidates, { ...core,
  solveDlx() { throw new Error('Application preparation cannot read a solution'); } });
const record = report.results.find(move => move.placements.length && move.eliminations.length);
assert.ok(record);
const source = symmetry.captureReport(givens, givens, originalCandidates, {});
const sourceText = JSON.stringify(source);
const state = { puzzle: [...givens], promotedValues: Array(81).fill(0), cand: core.cloneCandidates(originalCandidates),
  cycle: 0, activeStep: null, lastRemoved: [], promotionQueue: [], undoStack: [], redoStack: [], log: [], statuses: [] };
const promotions = app.promotionController.create({ core, state });
let lastVerification = [];
Object.assign(state, { core,
  verifyEliminationsByCompletion(items) {
    lastVerification = items;
    const errors = items.filter(item => oracle[item.cell] === item.digit).map(() => 'Deleted the solution');
    return { ok: !errors.length, errors };
  },
  queuePromotions: promotions.queuePromotions,
  setStatus(message, kind) { state.statuses.push({ message, kind }); },
  appendStep(step) { state.log.push(step.desc); },
  displayTech: () => 'Symmetrical Placement',
  promotionSummary: items => items.length + ' placement(s)',
  boardIsComplete: () => state.puzzle.every(Boolean),
});
const cycle = app.cycleApplication.create({ getContext: () => state });
const snapshot = () => ({ cand: core.cloneCandidates(state.cand), puzzle: [...state.puzzle], cycle: state.cycle });
const refresh = () => {
  const compatibility = symmetry.reportCompatibility(source, givens, state.puzzle, state.cand, {});
  if (state.activeStep?.symmetryRecord) state.activeStep = symmetry.actionStep(state.activeStep.symmetryRecord,
    state.cand, state.puzzle, state.activeStep.desc, compatibility.applicable);
};
const resolution = app.highlightedMove.create({ beforeResolve: refresh, getContext: () => ({ activeStep: state.activeStep,
  selectedAhsDofChainRecord: () => null, selectedAhsDofNetRecord: () => null, selectedAlsDofRecord: () => null,
  selectedHydraRecord: () => null, selectedFishStep: () => null, selectedBoxLineStep: () => null,
  selectedSubsetStep: () => null, selectedChainStep: () => null }) });
let clearCalls = 0;
const actions = app.highlightedMoveActions.create({
  getHighlightedMoveStep: resolution.highlightedMoveStep, getBoardComplete: () => state.puzzle.every(Boolean),
  getPromotionQueue: () => state.promotionQueue, getCandidates: () => state.cand,
  setStatus: state.setStatus, snapshotState: snapshot, applyCycleChoice: cycle.apply,
  clearSearchResultsAfterApply() { clearCalls++; refresh(); }, render: refresh,
  getHighlightedEurekaText: () => state.activeStep?.desc, getLogEntries: () => state.log, renderActionButtons() {},
});
state.activeStep = symmetry.actionStep(record, state.cand, state.puzzle, 'Symmetry proof');
assert.ok(resolution.highlightedMoveStep());
assert.ok(actions.canApply(state.activeStep));
assert.deepEqual(state.activeStep.symmetryPreview.removed, state.activeStep.elim.items);
const expected = core.cloneCandidates(state.cand);
core.applyEliminations(expected, state.activeStep.elim);
assert.ok(actions.applyHighlightedMove());
assert.deepEqual(state.cand, expected);
assert.ok(lastVerification.length);
assert.equal(state.undoStack.length, 1);
assert.equal(state.cycle, 1);
assert.deepEqual(state.log, ['Symmetry proof']);
assert.equal(clearCalls, 1);
assert.equal(JSON.stringify(source), sourceText, 'Apply does not discard or mutate the source report');
assert.ok(symmetry.reportCompatibility(source, givens, state.puzzle, state.cand, {}).applicable);
assert.ok(!actions.canApply(resolution.highlightedMoveStep()), 'An applied result must not apply or queue twice');
assert.ok(record.placements.every(item => state.promotionQueue.some(queued => queued.cell === item.cell && queued.digit === item.digit)));
const promoted = promotions.applyQueuedPromotions();
assert.ok(promoted.length);
for (const item of promoted) assert.equal(state.puzzle[item.cell], item.digit);
refresh();
assert.ok(!actions.canApply(resolution.highlightedMoveStep()));
assert.ok(symmetry.reportCompatibility(source, givens, state.puzzle, state.cand, {}).applicable);

// Undo to the source domains makes the retained proof applicable again.
state.puzzle = [...givens]; state.cand = core.cloneCandidates(originalCandidates); state.promotionQueue = [];
state.activeStep = symmetry.actionStep(record, state.cand, state.puzzle, 'Restored proof');
assert.ok(actions.canApply(resolution.highlightedMoveStep()));
const expandable = originalCandidates.findIndex((values, cell) => !givens[cell] && values.length && values.length < 9);
const extra = Array.from({ length: 9 }, (_, i) => i + 1).find(digit => !state.cand[expandable].includes(digit));
state.cand[expandable].push(extra);
assert.deepEqual(symmetry.reportCompatibility(source, givens, state.puzzle, state.cand, {}), { samePuzzle: true, applicable: false });
assert.equal(resolution.highlightedMoveStep(), null, 'Recheck compatibility at Apply time, even without a render');
assert.equal(actions.applyHighlightedMove(), false);
assert.equal(state.activeStep.symmetryRecord, record, 'An expanded grid retains the report for inspection');
assert.deepEqual(state.activeStep.elim.items, []);
state.cand = core.cloneCandidates(originalCandidates);
assert.ok(actions.canApply(resolution.highlightedMoveStep()));
const different = [...givens]; different[0] = oracle[0];
assert.equal(symmetry.reportCompatibility(source, different, state.puzzle, state.cand, {}).samePuzzle, false);
assert.equal(symmetry.reportCompatibility(source, givens, state.puzzle, state.cand, { diagonal: true }).samePuzzle, false);
assert.equal(JSON.stringify(source), sourceText);

// A proved value already reduced to a singleton still needs the normal queued
// placement path, even when there are no candidate eliminations left to apply.
const placement = record.placements[0];
state.cand[placement.cell] = [placement.digit]; state.promotionQueue = [];
const singleton = { ...record, placements: [placement], eliminations: [] };
state.activeStep = symmetry.actionStep(singleton, state.cand, state.puzzle, 'Proved singleton');
assert.deepEqual(state.activeStep.elim.items, []);
assert.ok(actions.canApply(resolution.highlightedMoveStep()));
const undoBefore = state.undoStack.length;
assert.ok(actions.applyHighlightedMove());
assert.equal(state.undoStack.length, undoBefore + 1);
assert.ok(state.promotionQueue.some(item => item.cell === placement.cell && item.digit === placement.digit));
assert.ok(!actions.canApply(resolution.highlightedMoveStep()));
assert.ok(state.log.includes('Proved singleton'));

// The standard independent elimination verification is still authoritative.
state.cand = core.cloneCandidates(originalCandidates); state.promotionQueue = [];
const target = originalCandidates.findIndex((values, cell) => !givens[cell] && values.includes(oracle[cell]));
const bad = { ...record, placements: [], eliminations: [{ cell: target, digit: oracle[target] }] };
state.activeStep = symmetry.actionStep(bad, state.cand, state.puzzle, 'Invalid proof');
const beforeReject = JSON.stringify(state.cand);
assert.equal(actions.applyHighlightedMove(), false);
assert.equal(JSON.stringify(state.cand), beforeReject);
assert.ok(state.statuses.at(-1).message.includes('independent verification'));
const inspection = symmetry.actionStep({ ...record, inspection: { fixed: [], orbits: [], solution: oracle } }, state.cand, state.puzzle, 'View only');
assert.equal(inspection.symmetryApplicable, undefined);
state.activeStep = inspection;
assert.equal(resolution.highlightedMoveStep(), null);
state.promotionQueue = [];
assert.equal(actions.canApply({ tech: 'last-man-standing' }), true);
state.promotionQueue = [{ cell: 0, digit: 1 }];
assert.equal(actions.canApply({ tech: 'last-man-standing' }), false);
state.promotionQueue = [];
const ordinaryStep = { tech: 'chain', elim: { items: [{ cell: target, digit: oracle[target] }] } };
state.activeStep = ordinaryStep;
assert.equal(resolution.highlightedMoveStep(), ordinaryStep, 'Other highlighted techniques keep the normal resolution path');
assert.equal(actions.canApply(ordinaryStep), true);

// Retaining the DOM must not remove proof selection or its class/mapping text.
const nodes = [];
const doc = { createElement(tag) {
  const node = { ownerDocument: doc, tag, textContent: '', children: [], classList: { add() {}, remove() {} },
    append(...items) { this.children.push(...items); }, appendChild(item) { this.children.push(item); },
    setAttribute() {}, addEventListener(type, fn) { this[type] = fn; } };
  nodes.push(node); return node;
} };
let selected;
const sync = symmetry.renderResults(doc.createElement('div'), [record], core, item => { selected = item; });
const button = nodes.find(node => node.tag === 'button');
const text = button.textContent;
sync.setReportState({ applicable: false });
assert.ok(nodes.some(node => node.className === 'symmetry-report-state' && node.textContent.includes('retained')));
assert.ok(nodes.some(node => node.className === 'symmetry-report-state' && !node.hidden));
assert.equal(button.textContent, text);
button.click(); assert.ok(selected);
sync.setReportState({ applicable: true });
assert.ok(nodes.some(node => node.className === 'symmetry-report-state' && node.textContent === ''));
assert.ok(nodes.some(node => node.className === 'symmetry-report-state' && node.hidden));

const appText = fs.readFileSync(require.resolve('../src/app.js'), 'utf8');
for (const name of ['resetAnalysisAfterPlayerEdit', 'clearSearchResultsAfterApply']) {
  const body = appText.slice(appText.indexOf('function ' + name + '(')).split('\n    }')[0];
  assert.ok(!body.includes('resetSymmetricalPlacementReport()'), 'Normal edits and applies retain the symmetry report');
}
assert.ok(appText.includes('beforeResolve: () => { refreshSymmetricalPlacementReport(); exocetSearch?.refresh(); }'));
assert.ok(appText.includes('resetSymmetricalPlacementReport,\n') || appText.includes('resetSymmetricalPlacementReport,\r\n'));
// Execute the actual app refresh hook, including its binding to the report that
// produced the selected move. Restored history cannot borrow a newer report.
const refreshStart = appText.indexOf('    function refreshSymmetricalPlacementReport()');
const refreshCode = appText.slice(refreshStart, appText.indexOf('    const interactiveProfile =', refreshStart));
const makeHarness = Function('appNamespace', 'source', 'step', 'board', 'candidates', `
  let symmetricalPlacementReportSource = source;
  let activeStep = step;
  let originalPuzzle = [...board];
  let puzzle = [...board];
  let promotedValues = Array(81).fill(0);
  let cand = candidates;
  let variantSettings = {};
  let syncSymmetricalPlacementSelection = null;
  let cleared = 0;
  function resetSymmetricalPlacementReport() { cleared++; symmetricalPlacementReportSource = null; activeStep = null; }
  ${refreshCode}
  return { refresh: refreshSymmetricalPlacementReport, get step() { return activeStep; }, get cleared() { return cleared; },
    setSource(value) { symmetricalPlacementReportSource = value; }, setGivens(value) { originalPuzzle = value; } };
`);
const boundStep = symmetry.actionStep(record, originalCandidates, givens, 'Bound proof');
boundStep.symmetrySource = source;
const harness = makeHarness(app, source, boundStep, givens, core.cloneCandidates(originalCandidates));
harness.refresh(); assert.ok(harness.step.symmetryApplicable); assert.equal(harness.cleared, 0);
harness.setSource(symmetry.captureReport(givens, givens, originalCandidates, {}));
harness.refresh(); assert.equal(harness.step.symmetryApplicable, false, 'History proof cannot borrow a newer report source');
harness.setSource(null); harness.refresh(); assert.equal(harness.step.symmetryApplicable, false);
harness.setSource(source); harness.setGivens(different); harness.refresh();
assert.equal(harness.cleared, 1); assert.equal(harness.step, null);
console.log('Symmetry Apply verified: real elimination checks, placements, undo/log flow, no repeat apply, retained reports, stale-proof blocking and puzzle/variant invalidation.');
