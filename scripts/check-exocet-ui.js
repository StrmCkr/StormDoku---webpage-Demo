const assert = require('node:assert/strict');
const { Worker } = require('node:worker_threads');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'app-toy-catalog', 'app-toy-compatibility',
  'app-symmetrical-placement', 'msls-core', 'exocet-core', 'exocet-msls-core', 'app-exocet-search', 'app-highlighted-move',
  'app-highlighted-move-actions']) require('../src/' + file);
require('../src/search-worker-source');
const core = global.StormDoku, app = global.StormDokuApp;
const fixtures = [...require('./exocet-fixtures'), ...require('./exocet-almost-fixtures'),
  ...require('./exocet-msls-fixtures').map(fixture=>({mode:'JR',givens:fixture.puzzle,includePom:false,
    rows:[core.allCandidates(core.decode(fixture.puzzle)).map((values,cell)=>values.length?values.join(''):fixture.puzzle[cell]).join(' ')]}))];
function documentMock() {
  const doc = { createElement(tag) {
    const classes = new Set(); let text = '';
    return { ownerDocument: doc, tag, children: [], attributes: {},
      get textContent() { return text; }, set textContent(value) { text = value; this.children = []; },
      classList: { add: value => classes.add(value), remove: value => classes.delete(value), contains: value => classes.has(value) },
      appendChild(item) { this.children.push(item); }, append(...items) { this.children.push(...items); },
      setAttribute(name, value) { this.attributes[name] = value; }, addEventListener(name, callback) { this[name] = callback; } };
  } };
  return doc;
}
const descendants = node => node.children.flatMap(child => [child, ...descendants(child)]);
async function workerSearch(fixture, includeUniqueness = false) {
  const marks = fixture.rows.join(' ').split(' ').map(value => Array.from(value, Number));
  const grid = marks.map(values => values.length === 1 ? values[0] : 0);
  const givens = fixture.givens ? core.decode(fixture.givens) : undefined;
  const worker = new Worker(`const {parentPort,workerData}=require('node:worker_threads');
    globalThis.self=globalThis; globalThis.postMessage=value=>parentPort.postMessage(value);
    require('node:vm').runInThisContext(workerData); parentPort.on('message',data=>self.onmessage({data}));`,
  { eval: true, workerData: global.StormDokuSearchWorkerSource });
  let ticks = 0;
  const timer = setInterval(() => ticks++, 1);
  try {
    const report = await new Promise((resolve, reject) => {
      worker.on('error', reject);
      worker.on('message', message => {
        if (message.type === 'ready') worker.postMessage({ id: 1, type: 'exocet', payload: {
          mode: fixture.mode, candidateGrid: marks, grid, givens, variantSettings: {}, includeUniqueness, includePom: fixture.includePom,
        } });
        else if (message.error) reject(new Error(message.error));
        else if (message.id === 1 && message.result) resolve(message.result);
      });
    });
    assert.deepEqual(report, core.exocet.find(marks, grid, { mode: fixture.mode, includeUniqueness, givens, includePom: fixture.includePom }));
    assert.ok(report.results.every(record => record.eliminations.length > 0 || record.placements?.length), 'Only actionable Exocet results are listed');
    assert.ok(ticks > 0, 'The UI thread stays responsive during a real worker search');
    return { report, marks, grid };
  } finally { clearInterval(timer); await worker.terminate(); }
}
async function checkPlainFolders() {
  // Exercise the report hierarchy independently of which combinations the solver finds.
  const digits = [1, 2, 3];
  const cover = cell => ({ dof: 1, digits, atoms: [{ cell, digit: 1 }] });
  const makeRecord = (baseCount, coverCount, extraCount, name) => {
    const baseAls = Array.from({ length: baseCount }, (_, i) => ({ cells: [i * 9, i * 9 + 1], dof: 1, digits }));
    return {
      mode: 'Plain', name, base: baseAls.flatMap(node => node.cells), digits,
      coverProof: { baseAls, covers: Array.from({ length: coverCount }, (_, i) => cover(30 + i)),
        extraAhs: Array.from({ length: extraCount }, (_, i) => cover(40 + i)) },
      targets: [], sCells: [], support: [], spoilers: [], companions: [], crossLines: [],
      eliminations: [{ cell: 80, digit: 3 }],
    };
  };
  const regular = makeRecord(1, 3, 0, 'Exocet');
  const double = makeRecord(2, 3, 0, 'Double Exocet');
  const almost = makeRecord(1, 3, 2, 'Almost Almost Exocet');
  const almostDouble = makeRecord(2, 3, 1, 'Almost Double Exocet');
  const almostTriple = makeRecord(3, 4, 0, 'Almost Triple Exocet');
  const almostQuad = makeRecord(4, 5, 0, 'Almost Almost Quad Exocet');
  const report = { results: [regular, almost, almostTriple, double, almostDouble, almostQuad] };
  const grid = Array(81).fill(0);
  const context = { givens: grid, grid, candidates: grid.map(() => [...digits]), variants: {}, busy: false, activeStep: null };
  const results = documentMock().createElement('div'), scheduled = [];
  const controller = app.exocetSearch.create({ core, getContext: () => context, elements: { results }, actions: {
    setActiveStep: step => { context.activeStep = step; }, clearSelection() { context.activeStep = null; },
    renderBoard() { controller.refresh(); }, renderActions() {}, focusMap() {}, openReportPanel() {}, setStatus() {},
    setBusy(value) { context.busy = value; }, scheduleSearch: callback => scheduled.push(callback),
    runSearchWorker: async () => report, isSearchCancelled: () => false,
  } });
  controller.run('Plain'); await scheduled.shift()();
  assert.equal(descendants(results).filter(node => node.tag === 'button').length, report.results.length);
  const [doubleFolder, tripleFolder, quadFolder, almostFolder] = results.children[0].children.filter(node => node.tag === 'details');
  assert.equal(doubleFolder.children[0].textContent, 'Double · 2 results');
  assert.equal(tripleFolder.children[0].textContent, 'Triple · 1 result');
  assert.equal(quadFolder.children[0].textContent, 'Quad · 1 result');
  assert.equal(almostFolder.children[0].textContent, 'Almost · 1 result');
  for (const [folder, record, extraCount] of [
    [doubleFolder, almostDouble, 1], [tripleFolder, almostTriple, 1], [quadFolder, almostQuad, 2], [null, almost, 2],
  ]) {
    const nested = folder ? folder.children.find(node => node.tag === 'details') : almostFolder;
    assert.equal(nested.children[0].textContent, 'Almost · 1 result');
    const button = nested.children[1];
    assert.equal([...button.textContent.matchAll(/Almost cover:/g)].length, extraCount);
    button.click();
    assert.equal(context.activeStep.exocetRecord, record);
    assert.equal(button.attributes['aria-pressed'], 'true');
    assert.deepEqual(context.activeStep.elim.items, record.eliminations);
  }
}
(async () => {
  await checkPlainFolders();
  for (const fixture of fixtures) {
    const { report, marks, grid } = await workerSearch(fixture);
    const doc = documentMock(), results = doc.createElement('div');
    const context = { givens: core.decode(fixture.givens), grid: [...grid], candidates: core.cloneCandidates(marks), variants: {}, busy: false, activeStep: null };
    const scheduled = [], statuses = [];
    const controller = app.exocetSearch.create({ core, getContext: () => context, elements: { results }, actions: {
      setActiveStep: step => { context.activeStep = step; }, clearSelection() { context.activeStep = null; },
      renderBoard() { controller.refresh(); }, renderActions() {}, focusMap() {}, openReportPanel() {},
      setStatus: (message, kind) => statuses.push({ message, kind }),
      setBusy(value) { context.busy = value; return 1; }, scheduleSearch: callback => scheduled.push(callback),
      runSearchWorker: async () => report, isSearchCancelled: error => error.cancelled,
    } });
    controller.run(fixture.mode); assert.equal(scheduled.length, 1); await scheduled.shift()();
    assert.equal(context.busy, false);
    const buttons = descendants(results).filter(node => node.tag === 'button');
    assert.equal(buttons.length, report.results.length);
    const selectedButton = buttons.find(button => button.textContent.includes('Base ')
      && button.textContent.includes('Targets ') && button.textContent.includes('Covers ')) || buttons[0];
    selectedButton.click();
    assert.ok(context.activeStep.exocetRecord);
    assert.ok(context.activeStep.exocetApplicable);
    assert.ok(context.activeStep.elim.items.length);
    assert.ok(selectedButton.classList.contains('selected'));
    const resolve = app.highlightedMove.create({ beforeResolve: controller.refresh, getContext: () => ({ activeStep: context.activeStep }) });
    assert.equal(resolve.highlightedMoveStep(), context.activeStep, 'Normal Apply resolution accepts an Exocet result');
    const applyGate = app.highlightedMoveActions.create({ getHighlightedMoveStep: resolve.highlightedMoveStep,
      getBoardComplete: () => false, getPromotionQueue: () => [], getCandidates: () => context.candidates });
    assert.ok(applyGate.canApply(context.activeStep));
    for (const [atom, role] of context.activeStep.exocetPreview.marks) {
      const mark = doc.createElement('span');
      assert.ok(app.exocetSearch.markPreview(mark, context.activeStep.exocetPreview, atom, false));
      assert.ok(mark.classList.contains('exocet-' + role + '-digit'));
      assert.equal(app.exocetSearch.markPreview(mark, context.activeStep.exocetPreview, atom, true), false);
    }
    if (fixture.mode === 'Almost') assert.ok(buttons[0].textContent.includes('either the Exocet holds or'));
    core.applyEliminations(context.candidates, context.activeStep.elim); controller.refresh();
    assert.equal(descendants(results).filter(node => node.tag === 'button').length, buttons.length, 'Apply retains the report');
    assert.ok(!applyGate.canApply(context.activeStep), 'Do not apply the same eliminations twice');
    context.candidates = core.cloneCandidates(marks);
    const cell = context.grid.findIndex((digit, cell) => !digit && marks[cell].length < 9);
    const extra = [1,2,3,4,5,6,7,8,9].find(digit => !context.candidates[cell].includes(digit));
    context.candidates[cell].push(extra); controller.refresh();
    assert.equal(resolve.highlightedMoveStep(), null, 'A proof based on stronger candidates cannot be applied to expanded candidates');
    assert.equal(descendants(results).filter(node => node.tag === 'button').length, buttons.length);
    context.givens = [...context.givens]; context.givens[0] = context.givens[0] ? 0 : 1; controller.refresh();
    assert.equal(results.textContent, 'No Exocet search has been run.');
    assert.equal(context.activeStep, null);
    // A canceled response must not repopulate a reset report.
    context.givens = core.decode(fixture.givens); context.candidates = core.cloneCandidates(marks);
    controller.run(fixture.mode); controller.reset(); await scheduled.shift()();
    assert.equal(results.textContent, 'No Exocet search has been run.');
  }
  const { report, marks, grid } = await workerSearch(fixtures[0], true);
  const unique = report.results.find(record => record.requiresUnique);
  assert.ok(unique && unique.uniquenessArgument.incompatiblePairs.length);
  const ordinary = report.results.find(record => !record.requiresUnique);
  assert.ok(!app.exocetSearch.format(ordinary, core).includes('Uniqueness argument'));
  const proof = app.exocetSearch.format(unique, core);
  assert.ok(proof.includes('Uniqueness argument') && proof.includes('assuming a unique solution'));
  for (const pair of unique.uniquenessArgument.incompatiblePairs) assert.ok(proof.includes('(' + pair.join('') + ')'));
  const doc = documentMock(), results = doc.createElement('div'), scheduled = [];
  const context = { givens: core.decode(fixtures[0].givens), grid, candidates: marks, variants: {}, busy: false, activeStep: null, includeUniqueness: true };
  const controller = app.exocetSearch.create({ core, getContext: () => context, elements: { results }, actions: {
    setActiveStep: step => { context.activeStep = step; }, clearSelection() { context.activeStep = null; },
    renderBoard() { controller.refresh(); }, renderActions() {}, focusMap() {}, openReportPanel() {}, setStatus() {},
    setBusy(value) { context.busy = value; return 1; }, scheduleSearch: callback => scheduled.push(callback),
    runSearchWorker: async (type, payload) => { assert.equal(payload.includeUniqueness, true); return report; }, isSearchCancelled: () => false,
  } });
  controller.run('JR'); await scheduled.shift()();
  const uniqueButton = descendants(results).find(node => node.tag === 'button' && node.textContent.includes('Uniqueness argument'));
  assert.ok(uniqueButton); uniqueButton.click();
  assert.equal(context.activeStep.exocetRecord.requiresUnique, true);
  assert.ok(context.activeStep.exocetApplicable && context.activeStep.exocetPreview.uniqueness.size);
  context.includeUniqueness = false; controller.refresh();
  assert.equal(context.activeStep.exocetApplicable, false, 'Turning off uniqueness disables the uniqueness proof');
  const ordinaryButton = descendants(results).find(node => node.tag === 'button' && !node.textContent.includes('Uniqueness argument'));
  ordinaryButton.click(); assert.equal(context.activeStep.exocetApplicable, true);
  for (const fixture of require('./exocet-plus-fixtures')) {
    const result = await workerSearch({ ...fixture, mode: 'JE' }, true);
    const je = result.report.results.find(record => record.name === 'JE+');
    assert.ok(je && je.targetGroups.some(group => group.lockedDigit));
    const text = app.exocetSearch.format(je, core);
    assert.ok(text.startsWith('JE+:') && text.includes('Target groups') && text.includes('locked non-base'));
    const step = app.exocetSearch.stepFromRecord(je, result.marks, result.grid, text);
    for (const group of je.targetGroups.filter(group => group.lockedDigit)) for (const cell of group.cells) {
      const atom = cell + ':' + group.lockedDigit, mark = documentMock().createElement('span');
      assert.ok(app.exocetSearch.markPreview(mark, step.exocetPreview, atom, false));
      assert.ok(mark.classList.contains('exocet-locked-digit'));
    }
    const unique = result.report.results.find(record => record.requiresUnique && record.name.startsWith('JE+'));
    if (unique) assert.ok(app.exocetSearch.format(unique, core).includes('Uniqueness argument'));
  }
  for (const fixture of require('./exocet-double-fixtures')) {
    const { report, marks, grid } = await workerSearch(fixture);
    const record = report.results.find(item => item.proofKind === 'double');
    assert.ok(record && record.name === 'Double JR');
    const proof = app.exocetSearch.format(record, core);
    assert.ok(proof.includes(' & ') && proof.includes('joint assignments'));
    const step = app.exocetSearch.stepFromRecord(record, marks, grid, proof);
    assert.equal(step.exocetPreview.base.size, 4);
    assert.equal(step.exocetPreview.targets.size, fixture.document === 704 ? 3 : 4);
    assert.deepEqual(step.elim.items, record.eliminations);
  }
  {
    const fixture = require('./exocet-template-fixture');
    const { report, marks, grid } = await workerSearch(fixture);
    const record = report.results.find(item => item.base.join(',') === '0,1' && item.targets.join(',') === '12,24');
    assert.ok(record && record.templateCheck && record.lockedMembers.length === 2);
    for (const expected of fixture.expected) assert.ok(record.eliminations.some(item => item.cell === expected.cell && item.digit === expected.digit));
    const proof = app.exocetSearch.format(record, core), step = app.exocetSearch.stepFromRecord(record, marks, grid, proof);
    assert.ok(proof.includes('JE template check') && proof.includes('locked members'));
    assert.deepEqual(step.elim.items, record.eliminations);
    for (const item of step.elim.items) {
      assert.equal(app.exocetSearch.markPreview(documentMock().createElement('span'), step.exocetPreview, item.cell + ':' + item.digit, true), false,
        'Template/mirror colours must not overwrite elimination markings');
    }
  }
  for (const fixture of require('./exocet-audit-fixtures').filter(item => ['Double JE+', 'Double SR'].includes(item.audit))) {
    const { report, marks, grid } = await workerSearch(fixture);
    const record = report.results.find(item => item.proofKind === 'double');
    assert.ok(record && record.templateCheck);
    if (fixture.audit === 'Double JE+') assert.ok(record.targetGroups.some(group => group.lockedDigit));
    else assert.equal(record.name, 'Double SR');
    require('./exocet-render-harness').checkRendering(record, marks, grid);
  }
  {
    const fixture = require('./exocet-x-rule-fixture');
    const { report, marks, grid } = await workerSearch(fixture, true);
    const x = report.results.find(item => item.proofKind === 'x-rule');
    assert.ok(x && x.eliminations.some(item => item.cell === 6 && item.digit === 7));
    require('./exocet-render-harness').checkRendering(x, marks, grid);
    const doc = documentMock(), results = doc.createElement('div'), scheduled = [];
    const context = { givens: core.decode(fixture.givens), grid, candidates: core.cloneCandidates(marks), variants: {}, busy: false, activeStep: null, includeUniqueness: true };
    const controller = app.exocetSearch.create({ core, getContext: () => context, elements: { results }, actions: {
      setActiveStep: step => { context.activeStep = step; }, clearSelection() { context.activeStep = null; },
      renderBoard() { controller.refresh(); }, renderActions() {}, focusMap() {}, openReportPanel() {}, setStatus() {},
      setBusy(value) { context.busy = value; return 1; }, scheduleSearch: callback => scheduled.push(callback),
      runSearchWorker: async (type, payload) => {
        assert.deepEqual(payload.givens, core.decode(fixture.givens));
        assert.notEqual(payload.givens, context.givens, 'Worker receives a copy of original givens');
        return report;
      }, isSearchCancelled: () => false,
    } });
    controller.run('JR'); await scheduled.shift()();
    const buttons = descendants(results).filter(node => node.tag === 'button');
    const xButton = buttons.find(node => node.textContent.includes('X-Rule'));
    const genericButton = buttons.find(node => node.textContent.includes('Base-pair compatibility'));
    assert.ok(xButton && genericButton && !genericButton.textContent.includes('X-Rule'));
    xButton.click(); assert.ok(xButton.classList.contains('selected'));
    assert.equal(context.activeStep.exocetPreview.xRegion.size, 16);
    assert.equal(context.activeStep.exocetPreview.xGivens.size, 6);
    const resolver = app.highlightedMove.create({ beforeResolve: controller.refresh, getContext: () => ({ activeStep: context.activeStep }) });
    const gate = app.highlightedMoveActions.create({ getHighlightedMoveStep: resolver.highlightedMoveStep,
      getBoardComplete: () => false, getPromotionQueue: () => [], getCandidates: () => context.candidates });
    assert.ok(gate.canApply(context.activeStep));
    genericButton.click(); assert.ok(!xButton.classList.contains('selected'));
    assert.equal(context.activeStep.exocetPreview.xRegion.size, 0, 'Switching proof clears the X-region drawing');
    xButton.click(); context.includeUniqueness = false; controller.refresh();
    assert.equal(context.activeStep.exocetApplicable, false);
    context.includeUniqueness = true; controller.refresh();
    core.applyEliminations(context.candidates, context.activeStep.elim); controller.refresh();
    assert.ok(!gate.canApply(context.activeStep), 'X-rule cannot be applied twice');
    context.givens[fixture.xGivens[0]] = 0; controller.refresh();
    assert.equal(context.activeStep, null, 'Changing original givens invalidates the X proof');
  }
  for (const fixture of require('./exocet-unavoidable-fixtures')) {
    const { report, marks, grid } = await workerSearch(fixture, true);
    const record = report.results.find(item => item.requiresUnique && item.uniquenessArgument.restrictedPairs
      .some(pair => pair.threats.some(threat => threat.family === fixture.family)));
    assert.ok(record && record.eliminations.length, fixture.family + ' must survive worker serialization');
    const step = require('./exocet-render-harness').checkRendering(record, marks, grid);
    assert.ok(step.exocetApplicable && step.exocetPreview.uniqueness.size);
    assert.ok(app.exocetSearch.format(record,core).includes('identical row/column/box footprints'));
    const pairOnly = {...record, eliminations: []};
    const desc = app.exocetSearch.format(pairOnly, core);
    assert.ok(desc.includes('no direct candidate eliminations'));
    assert.equal(app.exocetSearch.stepFromRecord(pairOnly,marks,grid,desc).elim.items.length,0);
  }
  {
    const fixture = require('./exocet-double-shared-cover-fixture');
    const { report, marks, grid } = await workerSearch(fixture);
    const record = report.results.find(item => item.proofKind === 'double' && fixture.basePairs.every(pair =>
      item.components.some(component => pair.every(cell => component.base.includes(cell)))));
    assert.ok(record);
    for (const expected of fixture.expected) assert.ok(record.eliminations.some(item => item.cell === expected.cell && item.digit === expected.digit));
    require('./exocet-render-harness').checkRendering(record, marks, grid);
  }
  for (const fixture of require('./exocet-senior-fixtures')) {
    const { report, marks, grid } = await workerSearch(fixture);
    const matches = report.results.filter(item => item.name === 'Senior Exocet'
      && fixture.base.every(cell => item.base.includes(cell)));
    const record = matches.find(item => fixture.targets.every(cell => item.targets.includes(cell)));
    assert.ok(record && record.targetLayout.transferred === fixture.transferred);
    for (const expected of fixture.expected) assert.ok(matches.some(item => item.eliminations.some(effect =>
      effect.cell === expected.cell && effect.digit === expected.digit)));
    require('./exocet-render-harness').checkRendering(record, marks, grid);
    assert.equal(Boolean(record.mirrorCells?.length), record.juniorGeometry);
  }
  {
    const fixture=require('./exocet-double-mixed-fixture');
    const {report,marks,grid}=await workerSearch(fixture);
    const choices=report.results.map((record,index)=>({record,index})).filter(({record})=>
      record.proofKind==='double'&&record.components.every(component=>component.generalizedCross));
    assert.ok(choices.length>1);
    const expectedCross=record=>new Set(record.sCells.filter(cell=>!record.base.includes(cell)&&!record.targets.includes(cell)&&!record.mirrorCells.includes(cell)));
    const first=choices[0],second=choices.slice(1).find(({record})=>[...expectedCross(first.record)].some(cell=>!expectedCross(record).has(cell)));
    assert.ok(second,'Use two mixed proofs with genuinely different highlighted source cells');
    const doc=documentMock(),results=doc.createElement('div'),scheduled=[];
    const context={givens:Array(81).fill(0),grid,candidates:core.cloneCandidates(marks),variants:{},busy:false,activeStep:null};
    const controller=app.exocetSearch.create({core,getContext:()=>context,elements:{results},actions:{
      setActiveStep:step=>{context.activeStep=step;},clearSelection(){context.activeStep=null;},
      renderBoard(){controller.refresh();},renderActions(){},focusMap(){},openReportPanel(){},setStatus(){},
      setBusy(value){context.busy=value;return 1;},scheduleSearch:callback=>scheduled.push(callback),
      runSearchWorker:async()=>report,isSearchCancelled:()=>false,
    }});
    controller.run('SR');await scheduled.shift()();
    const buttons=descendants(results).filter(node=>node.tag==='button');
    buttons[first.index].click();
    const old=context.activeStep.exocetPreview;
    buttons[second.index].click();
    assert.ok(buttons[second.index].classList.contains('selected')&&!buttons[first.index].classList.contains('selected'));
    assert.deepEqual([...context.activeStep.exocetPreview.cross].sort(),[...expectedCross(second.record)].sort());
    assert.notEqual(context.activeStep.exocetPreview,old);
    const harness=require('./exocet-render-harness');
    for(const {record} of [first,second])harness.checkRendering(record,marks,grid);
    harness.checkProofSwitch(first.record,second.record,marks,grid);
  }
  {
    const fixture=require('./exocet-condition4-fixture');
    const {report,marks,grid}=await workerSearch(fixture);
    const index=report.results.findIndex(record=>fixture.base.every(cell=>record.base.includes(cell))&&record.condition4Proofs.length);
    const record=report.results[index];assert.ok(record);
    assert.deepEqual(record.placements,fixture.placements);
    assert.deepEqual(record.forcedBaseGroups,[{digit:1,cells:fixture.base}]);
    const doc=documentMock(),results=doc.createElement('div'),scheduled=[];
    const context={givens:core.decode(fixture.givens),grid,candidates:core.cloneCandidates(marks),variants:{},busy:false,activeStep:null};
    const controller=app.exocetSearch.create({core,getContext:()=>context,elements:{results},actions:{
      setActiveStep:step=>{context.activeStep=step;},clearSelection(){context.activeStep=null;},renderBoard(){controller.refresh();},
      renderActions(){},focusMap(){},openReportPanel(){},setStatus(){},setBusy(value){context.busy=value;return 1;},
      scheduleSearch:callback=>scheduled.push(callback),runSearchWorker:async()=>report,isSearchCancelled:()=>false,
    }});
    controller.run('Almost');await scheduled.shift()();
    const buttons=descendants(results).filter(node=>node.tag==='button');buttons[index].click();
    assert.ok(buttons[index].classList.contains('selected')&&buttons[index].textContent.includes('r8c4=1'));
    assert.equal(context.activeStep.exocetPreview.marks.get('66:1'),'placement');
    assert.equal(context.activeStep.exocetPreview.marks.get('18:1'),'locked');
    const harness=require('./exocet-render-harness');harness.checkRendering(record,marks,grid);
    const other=report.results.find(item=>item!==record&&item.condition4Proofs.length);
    if(other)harness.checkProofSwitch(record,other,marks,grid);
  }
  console.log('Exocet UI verified: all families, mixed Double proof switching, condition 4 grouped truth/placement/mirror facts, actual source cells, separate uniqueness, Apply and stale-proof/reset protection.');
})().catch(error => { console.error(error); process.exitCode = 1; });
