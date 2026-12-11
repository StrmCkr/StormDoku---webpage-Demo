const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
require('../src/search-worker-source');

let response;
const context = vm.createContext({
  self: { postMessage(message) { if (message.result || message.error) response = message; } },
});
vm.runInContext(globalThis.StormDokuSearchWorkerSource, context);
context.window = {};
vm.runInContext(fs.readFileSync(require.resolve('../src/app-uniqueness-search.js'), 'utf8'), context);

const solution = Array.from(
  '832756149715924386496318752647285931281639574359471268168597423524163897973842615',
  Number,
);
const fixtures = [
  { pair: [1, 8], digit: 2, root: 13, guardian: 22, cells: [22, 23, 31, 35, 50, 53] },
  { pair: [2, 5], digit: 1, root: 6, guardian: 25, cells: [25, 26, 30, 32, 57, 61, 77, 80] },
  { pair: [1, 9], digit: 2, root: 2, guardian: 10, cells: [10, 12, 19, 22, 54, 58, 66, 70, 72, 79] },
  { pair: [1, 8], digit: 2, root: 2, guardian: 0, cells: [0, 6, 10, 16, 37, 38, 54, 56, 66, 69, 75, 79] },
  { pair: [1, 3], digit: 2, root: 13, guardian: 21, cells: [21, 22, 34, 35, 38, 40, 45, 50, 54, 62, 66, 68, 74, 79] },
  { pair: [1, 2], digit: 3, root: 1, guardian: 2, cells: [2, 6, 10, 13, 22, 26, 30, 35, 36, 38, 50, 51, 54, 61, 64, 66, 77, 79] },
];

const reportedGrid = `
1458 159 7 38 2 48 3489 139 6
1468 169 134 3678 467 5 34789 1379 2
468 26 234 9 467 1 5 37 348
157 4 159 12578 157 789 6 2359 1359
157 3 6 1257 157 79 249 8 1459
2 8 159 4 3 6 79 579 159
9 1257 1245 157 8 47 23 6 35
1456 12567 1245 1567 14567 3 289 259 589
3 56 8 56 9 2 1 4 7
`.trim().split(/\s+/).map(value => [...value].map(Number));

// This grid yields many AICs whose primary links also carry an ERI annotation.
for (const file of ['app-chain-single-digit.js', 'app-chain-visual-model.js']) {
  vm.runInContext(fs.readFileSync(require.resolve('../src/' + file), 'utf8'), context);
}
const aicCore = context.StormDoku;
const { chainSingleDigit, chainVisualModel } = context.window.StormDokuApp;
const singleDigit = chainSingleDigit.create({ core: aicCore });
const aicReport = aicCore.findAicChains(reportedGrid.map(values => values.length === 1 ? [] : values), {
  includeAls: false, maxDepth: 4, maxChains: 500,
});
const sourceLinks = new Map(aicCore.flattenStrongLinks(aicReport.linkSets.strongSet)
  .map(link => [link.id, link]));
const dualChains = aicReport.chains.filter(chain =>
  chain.steps.some(step => step.secondaryTypes.includes('ERI')));
assert.ok(dualChains.length > 0, 'Expected walked links with secondary ERI annotations');
for (const chain of dualChains) {
  const display = chainVisualModel.orientedDisplayChainSteps(chain.steps, aicCore.peersOf);
  for (const [index, step] of chain.steps.entries()) {
    const source = sourceLinks.get(step.linkId);
    const forward = step.direction === 'F';
    const entry = forward ? source.activeCells : source.linkedCells;
    const exit = forward ? source.linkedCells : source.activeCells;
    assert.equal(step.entry.cells.join(), entry.join());
    assert.equal(step.exit.cells.join(), exit.join());
    assert.equal(display[index].entry.cells.join(), entry.join());
    assert.equal(display[index].exit.cells.join(), exit.join());
    if (step.linkType !== aicCore.ERI) assert.ok(!step.linkTypeNames.includes('ERI'));
  }
  if (chain.steps.some(step => step.linkType !== aicCore.ERI)) {
    assert.equal(singleDigit.isEriOnlyXChain(chain), false);
  }
}
// Even an older report that lists ERI among the names must keep the
// authoritative primary type for folder classification.
const annotatedStep = {
  family: 'SL', linkType: 1, linkTypeName: 'CELL_TO_GROUP', linkTypeNames: ['CELL_TO_GROUP', 'ERI'],
  entry: { cells: [0], digits: [2] }, exit: { cells: [1, 2], digits: [2] },
};
assert.equal(singleDigit.chainEriCount({ steps: [annotatedStep] }), 0);
assert.equal(singleDigit.emptyRectangleChain({
  steps: [annotatedStep, { ...annotatedStep, linkType: 0 }],
}), false);
for (const family of ['ALS', 'AHS']) {
  const annotation = family + '_RCC';
  const subset = { cells: [0, 1, 2], digits: [2, 3, 4] };
  const module = { entrySideSubset: subset, exitSideSubset: subset };
  const ordinary = { ...annotatedStep, walked: true, module,
    secondaryTypes: [annotation], linkTypeNames: ['CELL_TO_GROUP', annotation] };
  assert.equal(chainVisualModel.isAlsVisualStep(ordinary, aicCore.ALS), false);
  assert.equal(chainVisualModel.isAhsVisualStep(ordinary), false);
  const walkedModule = { ...ordinary, family, linkTypeName: annotation };
  assert.equal(chainVisualModel.visibleChainEntrySide(walkedModule, () => true), walkedModule.entry);
  assert.equal(chainVisualModel.visibleChainExitSide(walkedModule, () => true), walkedModule.exit);
  assert.equal(chainVisualModel.moduleVisualSides(walkedModule).entry, subset);
}
const leftWeak = { cells: [0], digits: [2, 3] };
const rightWeak = { cells: [0], digits: [3, 4] };
const walkedWeak = chainVisualModel.resolvedWeakDigits(leftWeak, rightWeak, 2, 4, true);
assert.equal(walkedWeak.fromDigit, 2);
assert.equal(walkedWeak.toDigit, 4);

context.self.onmessage({ data: { id: 1, type: 'uniqueness-type-8',
  payload: { candidateGrid: reportedGrid } } });
assert.ok(response?.result, response?.error);
for (const root of [67, 39, 30]) {
  const record = response.result.results.find(item => (item.externalCells || [item.externalCell]).includes(root)
    && item.breakerDigit === 5 && item.cells.join() === '27,31,36,40');
  assert.ok(record, 'Expected the two-step proof for the reported guardian');
  assert.equal(record.breakerCells.join(), '27,31,36,40');
  assert.equal(record.forcingPlacements.map(item => item.cell).join(), '73,0');
  assert.ok(record.forcingPlacements[0].blockers.some(item => item.cell === 75 && item.source === record.externalCell));
  assert.ok(record.forcingPlacements[1].blockers.some(item => item.cell === 1 && item.source === 73));
  const visual = context.window.StormDokuApp.uniquenessSearch.type8ForcingProof(record, context.StormDoku);
  const grouped = root === 39 || root === 30;
  const rootName = grouped ? 'r45c4' : 'r8c5';
  assert.equal(record.externalCells?.join(), grouped ? '30,39' : undefined);
  assert.equal(visual.text, '(5)' + rootName + ' - (5)r9c4=r9c2 - (5)r1c2=r1c1');
  assert.equal(visual.strong.map(item => item.activeCells[0] + ':' + item.linkedCells[0]).join(), '75:73,1:0');
  assert.equal(visual.weak.map(item => item.leftCells.join('/') + ':' + item.rightCells[0]).join(),
    (grouped ? '30/39' : String(root)) + ':75,73:1');
  assert.equal(visual.onAtoms.join(), (grouped ? '30:5,39:5' : root + ':5') + ',73:5,0:5');
  assert.equal(record.eliminations.map(item => item.cell + ':' + item.digit).join(), grouped ? '30:5,39:5' : root + ':5');
  assert.equal(visual.offAtoms.join(), '27:5,31:5,36:5,40:5,75:5,1:5');
}

const hiddenGrid = `
3 29 7 6 289 2458 259 2459 1
6 5 4 279 1 27 279 8 3
8 29 1 2579 3 2457 6 24579 579
7 6 59 8 4 15 159 3 2
25 1 3 257 27 9 4 6 8
259 4 8 3 6 12 1579 579 579
1 78 69 279 5 2678 3 279 4
59 3 569 4 2789 2678 278 1 79
4 78 2 1 789 3 5789 579 6
`.trim().split(/\s+/).map(value => value.length === 1 ? [] : [...value].map(Number));
const searchHidden = (candidateGrid, type = 'hidden-rectangle-type-1') => {
  response = null;
  context.self.onmessage({ data: { id: 1, type, payload: { candidateGrid } } });
  assert.ok(response?.result, response?.error);
  return response.result.results;
};
const isExpectedHidden = record => record.cells.join() === '5,7,23,25' && record.digits.join() === '4,5'
  && record.eliminations.some(({ cell, digit }) => cell === 25 && digit === 5);
const searchHiddenExternal = candidateGrid => searchHidden(candidateGrid, 'hidden-rectangle-type-2-5');
const hidden = searchHiddenExternal(hiddenGrid).find(record => isExpectedHidden(record)
  && record.houseLocks.map(lock => lock.house).join() === '0,2');
assert.ok(hidden, 'Expected the AHS-based Hidden Rectangle Type 5 proof');
assert.equal(hidden.type, 'hidden-rectangle-5');
assert.equal(hidden.guardianGroups.map(group => group.join(',')).join(' / '), '6 / 21,26');
assert.ok(!searchHidden(hiddenGrid).some(isExpectedHidden), 'Type 1 should not report the external proof');
assert.equal(hidden.houseLocks.map(lock => lock.house).join(), '0,2');
assert.equal(hidden.guardianCells.join(), '6,21,26');
assert.equal(hidden.eliminations.map(({ cell, digit }) => cell + ':' + digit).join(), '25:5');
const hiddenStep = context.window.StormDokuApp.uniquenessSearch.hiddenRectangleStep(hidden, hiddenGrid, context.StormDoku);
assert.equal(hiddenStep.externalGuardAtoms.join(), '6:5,21:5,26:5');
assert.equal(hiddenStep.uniquenessStrongLinks.map(link => link.activeCells[0] + ':' + link.linkedCells[0]).join(),
  '5:7,23:25');
assert.match(hiddenStep.desc, /r3c8<>5$/);
const unblockedGuardian = hiddenGrid.map(values => [...values]);
unblockedGuardian[3] = [5, 6];
assert.ok(!searchHiddenExternal(unblockedGuardian).some(isExpectedHidden));

const alternateCoverGrid = `
1 29 34 8 7 29 6 45 345
23479 2349 6 5 1239 12349 149 8 347
3479 5 8 1349 139 6 149 147 2
349 6 134 349 1389 7 2 145 458
34 1348 2 134 1358 13458 7 6 9
5 1489 7 1249 6 12489 14 3 48
246 124 9 1267 58 58 3 247 47
8 134 134 12379 1239 1239 5 2479 6
236 7 5 2369 4 239 8 29 1
`.trim().split(/\s+/).map(value => value.length === 1 ? [] : [...value].map(Number));
const searchHidden4 = candidateGrid => searchHidden(candidateGrid, 'hidden-rectangle-type-4');
const searchHidden6 = candidateGrid => searchHidden(candidateGrid, 'hidden-rectangle-type-6');
const searchHidden7 = candidateGrid => searchHidden(candidateGrid, 'hidden-rectangle-type-7');
const searchHidden8 = candidateGrid => searchHidden(candidateGrid, 'hidden-rectangle-type-8');
const searchHidden9 = candidateGrid => searchHidden(candidateGrid, 'hidden-rectangle-type-9');
const hidden3Grid = Array.from({ length: 81 }, () => []);
for (const [cell, marks] of [[0, '129'], [1, '128'], [3, '123'], [12, '34'], [27, '12'], [28, '12'],
  [39, '345'], [41, '56'], [43, '567'], [52, '78'], [70, '789']]) hidden3Grid[cell] = [...marks].map(Number);
const hidden3Cases = [
  { mode: 'ahs', cell: 3, digit: 3, holes: '3', houseCount: 1, label: 'AHS', text: 'r1c4<>3' },
  { mode: 'xz', cell: 39, digit: 5, holes: '39,3', houseCount: 2, label: 'AHS-XZ', text: 'r5c4<>5' },
  { mode: 'xy', cell: 43, digit: 7, holes: '43,39,3', houseCount: 3, label: 'AHS-XY', text: 'r5c8<>7' },
  { mode: 'chain', cell: 70, digit: 9, holes: '70,43,39,3', houseCount: 4, label: 'AHS-Chain', text: 'r8c8<>9' },
];
for (const { mode, cell, digit, holes } of hidden3Cases) {
  const results = searchHidden(hidden3Grid, 'hidden-rectangle-type-3-' + mode);
  const matching = results.filter(record => record.cells.join() === '0,1,27,28'
    && record.eliminations.some(item => item.cell === cell && item.digit === digit));
  assert.equal(matching.length, 1, 'Expected a single Hidden Rectangle Type 3 ' + mode + ' proof');
  assert.equal(matching[0].ahsLocks.map(lock => lock.hole).join(), holes);
}
const overlappingBridge = hidden3Grid.map(values => [...values]);
overlappingBridge[12] = [2, 3];
overlappingBridge[39] = [2, 3, 5];
assert.ok(!searchHidden(overlappingBridge, 'hidden-rectangle-type-3-xz').some(record =>
  record.cells.join() === '0,1,27,28' && record.eliminations.some(({ cell, digit }) => cell === 39 && digit === 5)));
const hidden3RealState = '000256009000013000000078000312684957469527318750139246204361875671895423035742691';
const hidden3RealGrid = context.StormDoku.decode(hidden3RealState);
assert.equal(context.StormDoku.countSolutionsDlx(hidden3RealGrid, 2), 1);
assert.ok(searchHidden(context.StormDoku.allCandidates(hidden3RealGrid), 'hidden-rectangle-type-3-ahs')
  .some(record => record.cells.join() === '10,17,19,26' && record.digits.join() === '2,4'
    && record.eliminations.some(({ cell, digit }) => cell === 1 && digit === 8)));
const hidden3LinkedState = '000256009000013000000078000312684957469527318758139246294361875671895423835742691';
const hidden3LinkedGrid = context.StormDoku.decode(hidden3LinkedState);
assert.equal(context.StormDoku.countSolutionsDlx(hidden3LinkedGrid, 2), 1);
const hidden3LinkedMarks = context.StormDoku.allCandidates(hidden3LinkedGrid);
for (const [mode, target, digit, holes] of [['xz', 2, 7, '2,1'], ['xy', 20, 3, '20,2,1']]) {
  const record = searchHidden(hidden3LinkedMarks, 'hidden-rectangle-type-3-' + mode)
    .find(item => item.cells.join() === '10,17,19,26'
      && item.eliminations.some(removal => removal.cell === target && removal.digit === digit));
  assert.ok(record, 'Expected a linked Type 3 proof from a unique puzzle state');
  assert.equal(record.ahsLocks.map(lock => lock.hole).join(), holes);
}

const isExpectedHidden4 = record => record.type === 'hidden-rectangle-4'
  && record.cells.join() === '40,41,58,59' && record.digits.join() === '5,8'
  && record.eliminations.map(({ cell, digit }) => cell + ':' + digit).join() === '40:8,41:8';
const hidden4 = searchHidden4(alternateCoverGrid).filter(isExpectedHidden4);
assert.equal(hidden4.length, 1, 'Equivalent row and box strong links should give one Type 4 report');
assert.equal(hidden4[0].lockedDigit, 5);
assert.equal(hidden4[0].houseLocks[0].seats.join(), '40,41');
assert.equal(hidden4[0].guardianCells.length, 0);
const brokenType4Lock = alternateCoverGrid.map(values => [...values]);
brokenType4Lock[39].push(5);
assert.ok(!searchHidden4(brokenType4Lock).some(isExpectedHidden4), 'A third 5 breaks both supporting locks');

const hiddenFishGivens = '...1.49..7..9..42....7..6...6........2...5...8...3...4.8.....7....5.....231.6...5';
const hiddenFishState = '050104907710956420940703651060000000020005000800030004080300070000500040231467895';
const hiddenFishCore = context.StormDoku;
const hidden8Givens = '510800004420006381089104000000200693000040000093000842602001000000400000000003106';
const hidden8State = '516830904427006381389104060000200693268349010093000842602001000000400000000003106';
const hidden8Grid = hiddenFishCore.allCandidates(hiddenFishCore.decode(hidden8State));
const isExpectedHidden8 = record => record.cells.join() === '24,26,42,44'
  && record.digits.join() === '5,7' && record.eliminations.some(({ cell, digit }) => cell === 68 && digit === 2);
assert.equal(hiddenFishCore.countSolutionsDlx(hiddenFishCore.decode(hidden8Givens), 2), 1);
const hidden8 = searchHidden8(hidden8Grid).find(isExpectedHidden8);
assert.ok(hidden8, 'Expected the AHS guardian lock on the unique puzzle');
assert.equal(hidden8.ahsRecord.ahsAllCells.join(), '5,32,50,68');
assert.equal(hidden8.ahsRecord.ahsDigits.join(), '5,7,8');
assert.equal(hidden8.ahsForcedSeats.join(), '5');
assert.equal(hidden8.guardianCells.join(), '7');
assert.ok(!hiddenFishCore.peersOf(68).includes(7));
assert.ok(!searchHiddenExternal(hidden8Grid).some(isExpectedHidden8));
const guardianTrial = [{ cell: 68, digit: 2 }, { cell: 7, digit: 7 }];
assert.ok(hiddenFishCore.ahsXyHasPlacement(hidden8Grid, [{ ...hidden8.ahsRecord, ahsDigits: [7] }], guardianTrial));
assert.ok(!hiddenFishCore.ahsXyHasPlacement(hidden8Grid, [hidden8.ahsRecord], guardianTrial));
const openedAhs = hidden8Grid.map(values => [...values]);
openedAhs[14].push(8);
assert.ok(!searchHidden8(openedAhs).some(isExpectedHidden8), 'An extra 8 seat prevents the AHS from tightening');
const hidden9Givens = '000000000809000400120000000213458967047291583958376142482139756500840219091625834';
const hidden9Puzzle = hiddenFishCore.decode(hidden9Givens);
const hidden9Grid = hiddenFishCore.allCandidates(hidden9Puzzle);
const isExpectedHidden9 = record => record.cells.join() === '3,7,21,25'
  && record.digits.join() === '7,9' && record.eliminations.some(({ cell, digit }) => cell === 10 && digit === 7);
assert.equal(hiddenFishCore.countSolutionsDlx(hidden9Puzzle, 2), 1);
const hidden9 = searchHidden9(hidden9Grid).filter(isExpectedHidden9);
assert.equal(hidden9.length, 2, 'Keep each guardian cover and omit larger AHSs that restate the same proof');
const rowCover9 = hidden9.find(record => record.guardianCells.join() === '0,1,5,23');
assert.ok(rowCover9);
assert.equal(rowCover9.ahsBridge, 14);
assert.equal(rowCover9.ahsRecords.map(node => node.ahsDigits.join('')).join(','), '36,247');
assert.equal(rowCover9.ahsGuardians.join(), '5,23');
assert.equal(rowCover9.ahsForcedSeats.join(), '68');
assert.ok(!searchHidden8(hidden9Grid).some(isExpectedHidden9));
const linkedGuardianTrial = [{ cell: 10, digit: 7 }, { cell: 5, digit: 7 }];
assert.ok(rowCover9.ahsRecords.every(node => hiddenFishCore.ahsXyHasPlacement(hidden9Grid, [node], linkedGuardianTrial)));
assert.ok(!hiddenFishCore.ahsXyHasPlacement(hidden9Grid, rowCover9.ahsRecords, linkedGuardianTrial));

const hiddenFishGrid = hiddenFishCore.allCandidates(hiddenFishCore.decode(hiddenFishState));
const isExpectedHidden6 = record => record.cells.join() === '2,4,20,22' && record.lockedDigit === 2
  && record.eliminations.some(({ cell, digit }) => cell === 2 && digit === 2);
assert.equal(hiddenFishCore.countSolutionsDlx(hiddenFishCore.decode(hiddenFishGivens), 2), 1);
const hidden6 = searchHidden6(hiddenFishGrid).find(isExpectedHidden6);
assert.ok(hidden6, 'Expected the hidden restricted fish on the unique puzzle');
assert.equal(hidden6.houseLocks.map(lock => lock.house).join(), '0,11,19');
assert.equal(hidden6.fishSeats.map(seats => seats.join(',')).join(' / '), '2,22 / 4,20');
assert.ok(!hiddenFishCore.findUniquenessType6(hiddenFishGrid).results.some(isExpectedHidden6));

const twoTargetFish = Array.from({ length: 81 }, (_, cell) =>
  [0, 28].includes(cell) ? [1, 2, 3] : [1, 27].includes(cell) ? [1, 2]
    : [3, 30].includes(cell) ? [1, 4] : []);
const isTwoTargetFish = record => record.cells.join() === '0,1,27,28' && record.lockedDigit === 1;
assert.equal(searchHidden6(twoTargetFish).find(isTwoTargetFish)?.eliminations
  .map(item => item.cell + ':' + item.digit).join(), '0:1,0:2,28:1,28:2');
twoTargetFish[1].push(3);
assert.ok(!searchHidden6(twoTargetFish).some(isTwoTargetFish), 'Surplus candidates on both placements block Type 6');

const conditionalFishGrid = `
3 5 6 1 2 4 9 8 7
7 1 8 9 5 6 4 2 3
9 4 2 7 8 3 6 5 1
45 6 3459 28 7 19 25 13 89
1 2 39 68 4 5 7 36 89
8 79 579 26 3 19 25 16 4
45 8 45 3 9 2 1 7 6
6 79 79 5 1 8 3 4 2
2 3 1 4 6 7 8 9 5
`.trim().split(/\s+/).map(value => value.length === 1 ? [] : [...value].map(Number));
const conditionalFishProofs = searchHidden6(conditionalFishGrid);
assert.equal(conditionalFishProofs.length, 2, 'Each rectangle should produce one Type 6 report');
assert.equal(conditionalFishProofs.flatMap(record => record.eliminations)
  .map(({ cell, digit }) => cell + ':' + digit).sort().join(), '29:4,29:5,47:7,47:9');
for (const [target, digit, forced, house] of [[29, 5, 54, 6], [47, 9, 64, 7]]) {
  const record = conditionalFishProofs.find(record =>
    record.eliminations.some(item => item.cell === target && item.digit === digit));
  assert.equal(record.eliminations.length, 2);
  const proof = record.fishProofs.find(support => support.lockedDigit === digit);
  assert.equal(proof.fishTrial.join(), [target, forced].join());
  assert.equal(proof.houseLocks.map(lock => lock.house).join(), String(house));
}

const hidden7Givens = '240000090500009000900000000482710965009804217671920384723146859194078623865092741';
const hidden7Grid = hiddenFishCore.allCandidates(hiddenFishCore.decode(hidden7Givens));
const isExpectedHidden7 = record => record.cells.join() === '5,6,23,24'
  && record.eliminations.some(({ cell, digit }) => cell === 5 && digit === 5);
assert.equal(hiddenFishCore.countSolutionsDlx(hiddenFishCore.decode(hidden7Givens), 2), 1);
const hidden7 = searchHidden7(hidden7Grid).find(isExpectedHidden7);
assert.ok(hidden7, 'Expected a mixed-digit Type 7 proof on the unique givens-only grid');
assert.ok(!searchHidden(hidden7Grid).some(isExpectedHidden7), 'One-digit Type 1 should miss this proof');
assert.equal(hidden7.houseLocks.map(lock => lock.house + ':' + (lock.digit ?? hidden7.lockedDigit)).join(),
  '0:1,14:1,15:5');
for (const digit of hidden7.digits) {
  const broken = hidden7Grid.map(values => [...values]);
  for (const unit of hiddenFishCore.UNITS) {
    const seats = unit.filter(cell => hidden7Grid[cell].includes(digit));
    if (seats.length !== 2 || seats.some(cell => !hidden7.cells.includes(cell))) continue;
    const outside = unit.find(cell => !hidden7.cells.includes(cell));
    broken[outside].push(digit);
  }
  assert.ok(!searchHidden7(broken).some(isExpectedHidden7));
}

const alternateCovers = searchHiddenExternal(alternateCoverGrid).filter(record => record.type === 'hidden-rectangle-5'
  && record.cells.join() === '54,57,72,75' && record.digits.join() === '2,6'
  && record.eliminations.map(({ cell, digit }) => cell + ':' + digit).join() === '57:2');
for (const [houses, guardians] of [['12,24', '48,55,66'], ['24,25', '55,66,67,68,77']]) {
  const matching = alternateCovers.filter(record => record.houseLocks.map(lock => lock.house).join() === houses);
  assert.equal(matching.length, 1, 'Expected a separate Type 5 proof for each house cover');
  assert.equal(matching[0].guardianCells.join(), guardians);
}

const internalHiddenGrid = `
24 6 39 5 7 239 149 1249 8
5 489 389 6 1 239 479 2479 2479
27 79 1 289 28 4 6 3 5
478 478 2 1 9 5 3 6 47
3 479 5 248 28 6 4789 24789 1
46 1 69 248 3 7 5 2489 249
16 2 67 79 5 8 1479 1479 3
18 3 4 279 6 29 18 5 79
9 5 78 3 4 1 2 78 6
`.trim().split(/\s+/).map(value => value.length === 1 ? [] : [...value].map(Number));
const internalHidden = searchHidden(internalHiddenGrid).find(record => record.cells.join() === '2,5,11,14'
  && record.digits.join() === '3,9' && record.eliminations.some(({cell, digit}) => cell === 14 && digit === 9));
assert.ok(internalHidden?.internalProof, 'Expected the internal sector locks to prove r2c6<>9');
assert.equal(internalHidden.houseLocks.map(lock => lock.house).join(), '1,14');
assert.equal(internalHidden.internalProof.bivalueCells.join(), '2');
assert.equal(internalHidden.guardianCells.length, 0);
const internalStep = context.window.StormDokuApp.uniquenessSearch.hiddenRectangleStep(
  internalHidden, internalHiddenGrid, context.StormDoku);
assert.match(internalStep.desc, /r2c6=9 → r2c3=3 → r1c6=3 → r1c3=9/);
assert.match(internalStep.desc, /r2c6<>9$/);
assert.equal(internalStep.uniquenessStrongLinks.map(link => link.activeCells[0] + ':' + link.linkedCells[0]).join(),
  '11:14,5:14');

const singleGroupTrade = [0, 1, 27, 28];
const singleGroupGrid = Array.from({ length: 81 }, (_, cell) =>
  singleGroupTrade.includes(cell) ? [1, 2, 3] : [3, 9].includes(cell) ? [1, 4] : []);
const singleGroupProofs = searchHiddenExternal(singleGroupGrid).filter(record => record.type === 'hidden-rectangle-2'
  && record.cells.join() === singleGroupTrade.join()
  && record.digits.join() === '1,2'
  && record.guardianGroups.length === 1
  && record.eliminations.some(({ cell, digit }) => cell === 0 && digit === 1));
assert.ok(singleGroupProofs.length);
assert.equal(singleGroupProofs.filter(record => record.guardianCells.join() === '3'
  && record.houseLocks.map(lock => lock.seats.join(',')).sort().join('|') === '0,1|27,28').length, 1,
'Row 4 and box 4 have the same seats and guardian support, so they should give one listing');

for (const { cells } of fixtures) {
  const target = cells[0];
  const peers = context.StormDoku.peersOf(target);
  const tradeGrid = Array.from({ length: 81 }, (_, cell) =>
    cells.includes(cell) ? [1, 2, 3] : peers.includes(cell) ? [1, 4] : []);
  assert.ok(searchHiddenExternal(tradeGrid).some(record => record.cells.join() === cells.join()
    && record.guardianCells.length && record.guardianCells.every(cell => peers.includes(cell))
    && record.eliminations.some(({ cell, digit }) => cell === target && digit === 1)),
  `Expected the ${cells.length}-cell Hidden Rectangle proof`);
  const linkedCells = context.StormDoku.ROWS[Math.floor(target / 9)].filter(cell => cells.includes(cell));
  const type4Grid = Array.from({ length: 81 }, (_, cell) =>
    linkedCells.includes(cell) ? [1, 2, 3] : cells.includes(cell) ? [1, 2] : []);
  assert.ok(searchHidden4(type4Grid).some(record => record.cells.join() === cells.join()
    && record.lockedDigit === 1 && record.eliminations.map(item => item.cell).join() === linkedCells.join()),
  `Expected the ${cells.length}-cell Type 4 proof`);
  const type6Grid = Array.from({ length: 81 }, (_, cell) =>
    cell === target ? [1, 2, 3] : cells.includes(cell) ? [1, 2] : []);
  assert.ok(searchHidden6(type6Grid).some(record => record.cells.join() === cells.join()
    && record.eliminations.filter(item => item.digit === 1).map(item => item.cell).join() === String(target)),
  `Expected the ${cells.length}-cell Type 6 proof`);
}
console.log('Hidden Rectangle Types 1, 2, 4, 5, 6 and 7 passed the reported fixtures.');

function buildCandidates({ pair, digit, guardian, cells }) {
  const alternate = [1, 2, 3, 4].find(value => !pair.includes(value) && value !== digit);
  const candidates = solution.map(value => value === digit ? [digit, alternate] : []);
  for (const cell of cells) candidates[cell] = [...pair];
  candidates[guardian].push(digit);
  return candidates;
}

for (const [operation, digits] of [
  ['bug-type-8', [1, 2]], ['uniqueness-extended-type-8', [1, 2, 3]],
  ['mug-type-8', [1, 2, 3]], ['pug-type-8', [1, 2, 3]],
]) {
  const candidateGrid = Array.from({ length: 81 }, () => []);
  const cells = digits.length === 2 ? [2, 3, 11, 12] : [2, 3, 6, 11, 12, 15];
  for (const cell of cells) candidateGrid[cell] = [...digits];
  candidateGrid[2].push(5);
  candidateGrid[8] = [5, 8];
  candidateGrid[9] = [5, 6];
  candidateGrid[10] = [5, 7];
  candidateGrid[29] = candidateGrid[36] = candidateGrid[55] = [5, 9];
  context.self.onmessage({ data: { id: 1, type: operation, payload: { candidateGrid } } });
  assert.ok(response?.result, response?.error);
  const result = response.result.results.find(record =>
    record.cells.join() === cells.join() && record.externalCells?.join() === '9,10');
  assert.ok(result, 'Expected both mini-sector roots in ' + operation);
  assert.equal(result.eliminations.map(item => item.cell + ':' + item.digit).join(), '9:5,10:5');
  const visual = context.window.StormDokuApp.uniquenessSearch.type8ForcingProof(result, context.StormDoku);
  assert.equal(visual.text, '(5)r2c12 - (5)r1c3');
  assert.equal(visual.weak[0].leftCells.join(), '9,10');
  assert.equal(visual.weak[0].rightCells.join(), '2');
}

const reverseFixed = Array(81).fill(0);
reverseFixed[0] = 2;
reverseFixed[3] = reverseFixed[9] = 1;
const reverseGrid = Array.from({ length: 81 }, () => []);
reverseGrid[12] = [2, 3];
reverseGrid[15] = [3, 5];
reverseGrid[21] = [3, 4];
reverseGrid[22] = [3, 6];
reverseGrid[30] = reverseGrid[58] = [3, 7];
context.self.onmessage({ data: { id: 1, type: 'reverse-bug-type-8', payload: {
  candidateGrid: reverseGrid, originalGivens: reverseFixed, fixedGrid: reverseFixed,
} } });
assert.ok(response?.result, response?.error);
const reverseGroup = response.result.results.find(record => record.externalCells?.join() === '21,22');
assert.ok(reverseGroup, 'Expected the original-givens mini-sector result');
assert.equal(reverseGroup.eliminations.map(item => item.cell + ':' + item.digit).join(), '21:3,22:3');

function checkMatch(results, { pair, digit, root, cells }) {
  return results.find(record => record.externalCell === root
    && record.externalDigit === digit && record.digits.join() === pair.join()
    && record.cells.join() === cells.join());
}

for (const fixture of fixtures) {
  response = null;
  context.self.onmessage({ data: { id: 1, type: 'uniqueness-type-8',
    payload: { candidateGrid: buildCandidates(fixture) } } });
  assert.ok(response?.result, response?.error);
  const result = checkMatch(response.result.results, fixture);
  assert.ok(result, `Expected a ${fixture.cells.length}-cell trade`);
  assert.equal(result.breakerCells.join(), String(fixture.guardian));
  assert.equal(result.templates.length, 2);
  assert.equal(JSON.stringify(result.eliminations), JSON.stringify([{ cell: fixture.root, digit: fixture.digit }]));
}

const find = (candidates, maxDepth) =>
  context.StormDoku.findUniquenessType8(candidates, { maxDepth }).results;
const chain = { ...fixtures[0], root: 2 };
const chainCandidates = buildCandidates(chain);
// r1c3=2 removes the r2c3 decoy, leaving r2c5=2 in row 2.
// This turns off 2 at the guardian r3c5.
chainCandidates[11].push(2);
assert.equal(checkMatch(find(chainCandidates, 1), chain), undefined);
assert.equal(checkMatch(find(chainCandidates, 2), chain)?.breakerCells.join(), '22');

const impossible = { pair: [1, 3], digit: 2, root: 2, guardian: 0,
  cells: [0, 1, 12, 13, 24, 25, 28, 29, 40, 42, 50, 52, 56, 57, 63, 68] };
const impossibleCandidates = Array.from({ length: 81 }, () => []);
for (const cell of [2, 14, 26, 27, 39, 51, 55, 67, 79]) impossibleCandidates[cell] = [2, 4];
for (const cell of impossible.cells) impossibleCandidates[cell] = [...impossible.pair];
impossibleCandidates[impossible.guardian].push(impossible.digit);
assert.ok(!find(impossibleCandidates, 4).some(record => record.size === 16));
console.log('Type 8 checks passed for 6, 8, 10, 12, 14 and 18 cells, the impossible 16-cell case, and two-step forcing.');

async function checkHiddenRectangleButtons() {
  const document = {
    getElementById: () => null,
    createElement(tag) {
      let content = '';
      return {
        tag, children: [], classList: { add() {} },
        get textContent() { return content; },
        set textContent(value) { content = value; this.children = []; },
        appendChild(child) { this.children.push(child); },
        append(...children) { this.children.push(...children); },
        setAttribute() {},
        addEventListener(event, callback) { this[event] = callback; },
      };
    },
  };
  context.document = document;
  context.window.StormDokuApp.bugSearch = { create: () => ({ render() {} }) };
  const elements = {
    button: document.createElement('button'),
    type2Button: document.createElement('button'),
    type3Button: document.createElement('button'),
    type3XzButton: document.createElement('button'),
    results: document.createElement('div'),
    extendedResults: document.createElement('div'),
    hiddenRectangleResults: document.createElement('div'),
    hiddenRectangleType1Button: document.createElement('button'),
    hiddenRectangleType25Button: document.createElement('button'),
    hiddenRectangleType3MenuToggle: document.createElement('button'),
    hiddenRectangleType3Menu: { hidden: true, addEventListener() {} },
    hiddenRectangleType3Buttons: Object.fromEntries(hidden3Cases.map(({ mode }) =>
      [mode, document.createElement('button')])),
    hiddenRectangleType4Button: document.createElement('button'),
    hiddenRectangleType6Button: document.createElement('button'),
    hiddenRectangleType7Button: document.createElement('button'),
    hiddenRectangleType8Button: document.createElement('button'),
    hiddenRectangleType9Button: document.createElement('button'),
  };
  const state = { candidates: hiddenGrid.map(values => [...values]) };
  const scheduled = [];
  let panel;
  let status;
  const core = context.StormDoku;
  const actions = {
    renderBoard() {}, focusMap() {}, setBusy() {},
    scheduleSearch(callback) { scheduled.push(callback); },
    isSearchCancelled: () => false,
    openReportPanel(element) { panel = element; },
    setStatus(message) { status = message; },
    async runSearchWorker(type, payload) {
      response = null;
      context.self.onmessage({ data: { id: 1, type, payload } });
      assert.ok(response?.result, response?.error);
      return response.result;
    },
  };
  const controller = context.window.StormDokuApp.uniquenessSearch.create({ core, state, elements, actions });
  const descendants = node => node.children.flatMap(child => [child, ...descendants(child)]);
  const folder = number => descendants(elements.hiddenRectangleResults).find(node =>
    node.tag === 'details' && node.children[0]?.children[0]?.textContent === `Type ${number}`);
  const countResults = node => descendants(node).filter(child => child.tag === 'button').length;
  const result = () => descendants(elements.hiddenRectangleResults).find(node =>
    node.tag === 'button' && /Hidden Rectangle Type 5.*r3c8<>5/.test(node.textContent)
      && node.textContent.includes('{r1c68}, {r3c68}'));

  controller.render();
  assert.equal(elements.hiddenRectangleResults.textContent, 'No Hidden Unique Rectangle search has been run.');
  elements.hiddenRectangleType1Button.click();
  await scheduled.shift()();
  assert.equal(elements.hiddenRectangleResults.textContent, '');
  assert.equal(descendants(elements.hiddenRectangleResults).length, 0);
  elements.hiddenRectangleType25Button.click();
  await scheduled.shift()();
  assert.ok(result(), status);
  assert.ok(!descendants(elements.hiddenRectangleResults).some(node => node.tag === 'p'),
    'The result panel should not show per-type search notices');
  assert.ok(folder(5), 'Expected a Type 5 results folder');
  const type5Count = countResults(folder(5));
  assert.equal(folder(5).children[0].children[1].textContent,
    `${type5Count} result${type5Count === 1 ? '' : 's'}`);
  assert.equal(panel, elements.hiddenRectangleResults);
  elements.hiddenRectangleType1Button.click();
  await scheduled.shift()();
  assert.ok(result(), 'Running Type 1 should keep the Type 5 report visible');
  result().click();
  assert.equal(folder(5).open, true);
  assert.equal(state.activeStep.elim.items.map(({ cell, digit }) => cell + ':' + digit).join(), '25:5');
  assert.equal(state.activeStep.externalGuardAtoms.join(), '6:5,21:5,26:5');

  for (const file of [
    'app-highlighted-move-actions.js', 'app-player-analysis-reset.js',
    'app-search-result-reset.js', 'app-puzzle-reset.js',
  ]) {
    vm.runInContext(fs.readFileSync(require.resolve('../src/' + file), 'utf8'), context);
  }
  const app = context.window.StormDokuApp;
  const { clearAfterApply } = app.searchResultReset.create({ state, elements });
  const playerReset = app.playerAnalysisReset.create({
    state, resetSelections() {}, closeSolutionPanel() {},
  });
  const moveActions = app.highlightedMoveActions.create({
    getHighlightedMoveStep: () => state.activeStep,
    getBoardComplete: () => false,
    getCandidates: () => state.candidates,
    getPromotionQueue: () => [],
    setStatus: actions.setStatus,
    snapshotState: () => ({}),
    applyCycleChoice(_before, _promoted, { step }) {
      core.applyEliminations(state.candidates, step.elim);
      return true;
    },
    clearSearchResultsAfterApply: clearAfterApply,
    render: controller.render,
  });
  assert.equal(moveActions.applyHighlightedMove(), true);
  assert.ok(!state.candidates[25].includes(5));
  result().click();
  assert.equal(state.activeStep.externalGuardAtoms.join(), '6:5,21:5,26:5');
  assert.equal(moveActions.canApply(state.activeStep), false);

  state.candidates = hiddenGrid.map(values => [...values]);
  state.candidates[1].push(6);
  playerReset.reset();
  controller.render();
  result().click();
  assert.equal(state.activeStep.rectangleApplicable, false);
  assert.equal(moveActions.canApply(state.activeStep), false);

  state.candidates = hiddenGrid.map(values => [...values]);
  elements.hiddenRectangleType25Button.click();
  const pending = scheduled.shift()();
  app.puzzleReset.create({
    core,
    state: { originalPuzzle: Array(81).fill(0), openAlsSizeGroups: new Set(), openAhsSizeGroups: new Set() },
    actions: {
      leaveHistoryPreview() {}, clearToyAutomorphResults() {}, clearToyMiniLex() {},
      clearToyMinimizerResults() {}, setManualMode() {}, closeSolutionPanel() {},
      resetRectangleReports: controller.resetRectangleReports,
      resetAnalysisAfterPlayerEdit: playerReset.reset,
      render: controller.render,
      setStatus: actions.setStatus,
    },
  }).reset('Reloaded board.', state.candidates);
  await pending;
  controller.render();
  assert.equal(elements.hiddenRectangleResults.textContent, 'No Hidden Unique Rectangle search has been run.');
  assert.equal(result(), undefined, 'The prior proof must not survive a reload of identical marks');

  state.candidates = alternateCoverGrid;
  elements.hiddenRectangleType25Button.click();
  await scheduled.shift()();
  for (const [guardianText, guardians] of [
    ['r68c4 / r7c2', '48:2,55:2,66:2'],
    ['r7c2 / ' + core.cellGroupName([66, 67, 68, 77]), '55:2,66:2,67:2,68:2,77:2'],
  ]) {
    const matching = descendants(folder(5)).filter(node =>
      node.tag === 'button' && node.textContent.includes('r7c4<>2') && node.textContent.includes(guardianText)
        && node.textContent.includes('{r79c1}, {r79c4}'));
    assert.equal(matching.length, 1, status);
    const [proof] = matching;
    proof.click();
    assert.equal(state.activeStep.externalGuardAtoms.join(), guardians);
    assert.equal(state.activeStep.elim.items.map(({ cell, digit }) => cell + ':' + digit).join(), '57:2');
  }
  elements.hiddenRectangleType4Button.click();
  await scheduled.shift()();
  const type4Proof = descendants(folder(4)).find(node =>
    node.tag === 'button' && node.textContent.includes('r5c56<>8'));
  assert.ok(type4Proof, status);
  type4Proof.click();
  assert.equal(state.activeStep.elim.items.map(({ cell, digit }) => cell + ':' + digit).join(), '40:8,41:8');
  assert.equal(state.activeStep.uniquenessStrongLinks.length, 1);
  assert.equal(state.activeStep.uniquenessStrongLinks[0].activeCells.join(), '40');
  assert.equal(state.activeStep.uniquenessStrongLinks[0].linkedCells.join(), '41');
  assert.equal(state.activeStep.uniquenessStrongLinks[0].startingDigits.join(), '5');
  assert.equal(state.activeStep.externalGuardAtoms.length, 0);
  state.candidates = internalHiddenGrid;
  elements.hiddenRectangleType1Button.click();
  await scheduled.shift()();
  assert.ok(descendants(folder(1)).some(node => node.tag === 'button' && node.textContent.includes('r2c6<>9')));
  state.candidates = singleGroupGrid;
  elements.hiddenRectangleType25Button.click();
  await scheduled.shift()();
  assert.ok(descendants(folder(2)).some(node => node.tag === 'button' && node.textContent.includes('r1c1<>1')));
  state.candidates = hiddenFishGrid;
  elements.hiddenRectangleType6Button.click();
  await scheduled.shift()();
  const type6Proof = descendants(folder(6)).find(node =>
    node.tag === 'button' && node.textContent.includes('r1c3<>2'));
  assert.ok(type6Proof, status);
  assert.match(type6Proof.textContent, /\{r1c3,r3c5\} \/ \{r1c5,r3c3\}/);
  type6Proof.click();
  assert.equal(state.activeStep.elim.items.map(({ cell, digit }) => cell + ':' + digit).join(), '2:2,2:8');
  assert.equal(state.activeStep.uniquenessStrongLinks.filter(link => link.startingDigits[0] === 2).map(link =>
    link.activeCells.join() + ':' + link.linkedCells.join() + ':' + link.startingDigits.join()).join(),
  '2:4:2,2:20:2,4:22:2');
  state.candidates = conditionalFishGrid;
  elements.hiddenRectangleType6Button.click();
  await scheduled.shift()();
  assert.equal(countResults(folder(6)), 2);
  for (const [text, expected, digits] of [
    ['r4c3<>45', '29:4,29:5', '4,5'], ['r6c3<>79', '47:7,47:9', '7,9'],
  ]) {
    const proof = descendants(folder(6)).find(node => node.tag === 'button' && node.textContent.includes(text));
    assert.ok(proof, status);
    proof.click();
    assert.equal(state.activeStep.elim.items.map(({ cell, digit }) => cell + ':' + digit).join(), expected);
    assert.equal([...new Set(state.activeStep.uniquenessStrongLinks.map(link => link.startingDigits[0]))].join(),
      digits);
  }
  state.candidates = hidden7Grid;
  elements.hiddenRectangleType7Button.click();
  await scheduled.shift()();
  const type7Proof = descendants(folder(7)).find(node =>
    node.tag === 'button' && node.textContent.includes('r1c6<>5'));
  assert.ok(type7Proof, status);
  type7Proof.click();
  assert.equal(state.activeStep.elim.items.map(({ cell, digit }) => cell + ':' + digit).join(), '5:5');
  assert.equal(state.activeStep.uniquenessStrongLinks.map(link => link.startingDigits[0]).join(), '1,1,5');
  state.candidates = hidden8Grid;
  elements.hiddenRectangleType8Button.click();
  await scheduled.shift()();
  const type8Proof = descendants(folder(8)).find(node =>
    node.tag === 'button' && node.textContent.includes('r8c6<>2'));
  assert.ok(type8Proof, status);
  type8Proof.click();
  assert.equal(state.activeStep.elim.items.map(({ cell, digit }) => cell + ':' + digit).join(), '68:2');
  assert.equal(state.activeStep.ahsRecord.ahsAllCells.join(), '5,32,50,68');
  assert.equal(state.activeStep.externalGuardAtoms.join(), '7:7');
  assert.equal(state.activeStep.uniquenessRccLinks.map(link =>
    link.leftCells.join() + ':' + link.rightCells.join() + ':' + link.digit).join(), '5:7:7');

  state.candidates = hidden9Grid;
  elements.hiddenRectangleType9Button.click();
  await scheduled.shift()();
  const type9Proof = descendants(folder(9)).find(node =>
    node.tag === 'button' && node.textContent.includes('r2c6 links to AHS') && node.textContent.includes('r2c2<>7'));
  assert.ok(type9Proof, status);
  type9Proof.click();
  assert.equal(state.activeStep.elim.items.map(({ cell, digit }) => cell + ':' + digit).join(), '10:7');
  assert.equal(state.activeStep.ahsRecords.map(node => node.ahsDigits.join('')).join(','), '36,247');
  assert.equal(state.activeStep.externalGuardAtoms.join(), '0:7,1:7,5:7,23:7');
  assert.equal(state.activeStep.uniquenessRccLinks.map(link =>
    link.leftCells.join() + ':' + link.rightCells.join() + ':' + link.digit).join(), '68:5:7,68:23:7');

  state.candidates = hidden3Grid;
  elements.hiddenRectangleType3MenuToggle.click({ preventDefault() {}, stopPropagation() {} });
  assert.equal(elements.hiddenRectangleType3Menu.hidden, false);
  for (const { mode, cell, digit, houseCount, label, text } of hidden3Cases) {
    elements.hiddenRectangleType3Buttons[mode].click();
    await scheduled.shift()();
    const proof = descendants(folder(3)).find(node =>
      node.tag === 'button' && node.textContent.includes('· ' + label + ':') && node.textContent.includes(text));
    assert.ok(proof, status);
    proof.click();
    assert.equal(state.activeStep.elim.items.map(item => item.cell + ':' + item.digit).join(), cell + ':' + digit);
    assert.equal(state.activeStep.ahsRecords.length, houseCount);
  }
  state.candidates = hidden3LinkedMarks;
  elements.hiddenRectangleType3Buttons.xy.click();
  await scheduled.shift()();
  const linkedProof = descendants(folder(3)).find(node =>
    node.tag === 'button' && node.textContent.includes('r3c3<>3'));
  assert.ok(linkedProof, status);
  linkedProof.click();
  for (const file of ['app-highlight-context.js', 'app-chain-visual-palette.js', 'app-board-cell-view.js']) {
    vm.runInContext(fs.readFileSync(require.resolve('../src/' + file), 'utf8'), context);
  }
  const { highlightContext, chainVisualPalette, boardCellView } = context.window.StormDokuApp;
  const colors = chainVisualPalette.ahsColors;
  const ahsHighlights = highlightContext.buildAlsAhsHighlightContext({
    ahsRecords: state.activeStep.ahsRecords, ahsChainColors: colors,
    cellHasCandidateFn: (cell, digit) => hidden3LinkedMarks[cell].includes(digit),
  });
  assert.equal(ahsHighlights.ahsRecordStylesByCell.get(1).length, 2);
  assert.equal(ahsHighlights.ahsRecordStyleByAtom.get('1:8'), colors[1]);
  assert.equal(ahsHighlights.ahsRecordStyleByAtom.get('1:4'), colors[2]);
  assert.equal(ahsHighlights.ahsRecordStyleByAtom.has('20:3'), false, 'The eliminated bridge digit keeps its slash');
  const css = new Map();
  const markedClasses = [];
  const element = {
    classList: { add: (...classes) => markedClasses.push(...classes) },
    style: { setProperty: (name, value) => css.set(name, value), removeProperty: name => css.delete(name) },
    removeAttribute() {},
  };
  boardCellView.create({
    variantCellClasses: () => [], digitHighlightIsVisible: () => false, bindPlayerCellElement() {},
    applyAhsColorVars: chainVisualPalette.applyAhsColorVars,
  }).decorate({
    el: element, cell: 1, originalPuzzle: [], promotedValues: [], puzzle: [], variantSettings: {},
    highlights: { ...ahsHighlights, isAhsRecord: true, candidateSizeFilterCells: new Set(),
      strongLinkPartitionByCell: new Map() },
  });
  assert.ok(markedClasses.includes('ahs-record-cell'));
  assert.ok(css.get('--ahs-record-fill').includes(colors[1].bg) && css.get('--ahs-record-fill').includes(colors[2].bg));
  console.log('Hidden Rectangle folders and all four Type 3 AHS searches passed the click-through checks.');
}

checkHiddenRectangleButtons().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
