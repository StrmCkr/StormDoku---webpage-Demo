const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
require('../src/search-worker-source');
let response;
const self = { postMessage(message) {
  if (message.result) assert.ok(message.result.results.every(record => record.eliminations?.length || record.placements?.length), 'No empty uniqueness results');
  response = message;
} };
const context = vm.createContext({ self });
vm.runInContext(globalThis.StormDokuSearchWorkerSource, context);
const transpose = cell => cell % 9 * 9 + Math.floor(cell / 9);

// Forward direction needs the grouped column link and ALS r345c4.
// The reverse direction needs ALS r4c12,r5c1.
for (const mapCell of [cell => cell, transpose]) {
  const grid = Array.from({ length: 81 }, () => []);
  for (let cell = 0; cell < 81; cell += 1) {
    grid[mapCell(cell)] = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(digit => cell % 9 !== 5 || digit !== 3);
  }
  for (const [cell, digits] of [
    [27, [1, 2]], [30, [1, 2, 4]], [36, [1, 2, 3]], [39, [1, 2]],
    [21, [1, 2, 3]], [28, [1, 2, 4]], [45, [1, 2, 5]],
    ...[14, 23, 41].map(cell => [cell, [3, 5, 6, 7, 8, 9]]),
  ]) grid[mapCell(cell)] = digits;
  const cells = [27, 30, 36, 39].map(mapCell).sort((a, b) => a - b);
  const find = enableFullGuardianLinks => {
    self.onmessage({ data: { id: 1, type: 'uniqueness-type-9', payload: {
      candidateGrid: grid, enableFullGuardianLinks,
    } } });
    assert.ok(response.result, JSON.stringify(response));
    return response.result.results.find(record => record.cells.join() === cells.join());
  };
  assert.ok(!find(false)?.ring);
  const ring = find();
  assert.ok(ring?.ring);
  const [[forward], [reverse]] = ring.ringPaths;
  assert.equal(forward[0].cell, mapCell(36));
  assert.equal(forward.at(-1).cell, mapCell(30));
  assert.equal(reverse[0].cell, mapCell(30));
  assert.equal(reverse.at(-1).cell, mapCell(36));
  assert.ok(forward.at(-1).on && reverse.at(-1).on);
  const group = [14, 23].map(mapCell).sort((a, b) => a - b).join();
  assert.ok(forward.some(item => item.on && item.cells?.join() === group));
  assert.ok(forward.some(item => item.als) && reverse.some(item => item.als));
  assert.ok(ring.eliminations.some(item => item.cell === mapCell(21) && item.digit === 3));
  const appContext = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync(require.resolve('../src/app-uniqueness-search.js'), 'utf8'), appContext);
  const { type9Proofs, type9Step } = appContext.window.StormDokuApp.uniquenessSearch;
  const proofs = type9Proofs(ring);
  assert.ok(proofs.length > 1);
  assert.ok(proofs.every(proof => proof.ringPaths[0].length === 1 && proof.ringPaths[1].length === 1));
  const base = type9Step(ring, grid, context.StormDoku);
  const alternate = type9Step(ring, grid, context.StormDoku, 1);
  assert.equal(alternate.type9ProofIndex, 1);
  assert.equal(base.alsRecords.length, 2);
  assert.equal(alternate.alsRecords.length, 2, 'Draw only the two directions of the selected ring');
  assert.notEqual(base.alsRecords.map(als => als.uniqueID).join(), alternate.alsRecords.map(als => als.uniqueID).join());
  const walker = context.StormDoku.createGuardianLinkWalker(grid);
  const [groupProofs] = walker({ cell: mapCell(36), digit: 3 },
    [{ cells: [14, 23].map(mapCell), digit: 3 }], 1, { targetOn: true });
  assert.equal(groupProofs[0].at(-1).cells.join(), group);
  const secondGuardian = { digit: 4, cells: [mapCell(30)] };
  const incomplete = context.StormDoku.createGuardianAic(grid).analyze([...cells, mapCell(80)], [
    { digit: 3, cells: [mapCell(36), mapCell(80)] }, secondGuardian,
  ]);
  assert.ok(!incomplete?.ring, 'Every possible source in each guardian group must force the opposite group');
}

{
  const grid = [
    '26 57 3 69 579 4 1 8 259',
    '26 1 579 8 2579 237 2369 356 4',
    '4 8 59 369 1 23 7 356 2359',
    '9 36 4 5 27 278 268 367 1',
    '7 2356 156 13 4 238 2368 9 2358',
    '8 235 15 137 6 9 4 357 235',
    '1 9 8 2 3 6 5 4 7',
    '5 67 67 4 89 1 389 2 389',
    '3 4 2 79 789 5 89 1 6',
  ].flatMap(row => row.split(' ').map(values => [...values].map(Number)));
  // The same grid formerly reported an M(2) ring by substituting secondary
  // ERI arms for the actual grouped links through box 9.
  const ringReport = context.StormDoku.findAicChains(
    grid.map(values => values.length === 1 ? [] : values),
    { includeAls: false, maxDepth: 3, startNodeCells: [69, 71, 78] },
  );
  assert.ok(!ringReport.chains.some(chain => chain.isRing && chain.eliminations.some(({ cell, digit }) =>
    (cell === 69 && [8, 9].includes(digit)) || (cell === 71 && digit === 3))),
  'Secondary ERI geometry must not supply the box 9 ring eliminations');
  for (const strongLinkTypes of [[0, 1, 2, 3, 4], [1]]) {
    self.onmessage({ data: { id: 1, type: 'uniqueness-type-9', payload: {
      candidateGrid: grid, enableFullGuardianLinks: true, strongLinkTypes,
    } } });
    assert.ok(response.result, JSON.stringify(response));
    const rectangle = response.result.results.find(result =>
      result.cells.join() === '67,69,76,78' && result.digits.join() === '8,9');
    const witness = rectangle?.witnesses.find(item => item.cell === 42 && item.digit === 3);
    assert.ok(witness, 'Expected the (89) rectangle to eliminate 3 from r5c7');
    assert.equal(witness.directGuardians.join(), '69');
    assert.ok(witness.paths.some(path => path[1].cells.join() === '41'
      && path[2].cells.join() === '14,23'
      && path.some(item => item.als?.cells.join() === '3,21,75')),
    'Expected the alternate route through r5c6, r23c6, and ALS r139c4');
    assert.ok(witness.paths.some(path => path.some(item =>
      item.cell === 76 && item.digit === 7 && !item.on)));
    assert.ok(!rectangle.eliminations.some(item => item.cell === 1 && item.digit === 7));
    if (strongLinkTypes.length === 1) {
      assert.ok(witness.paths.some(path => path.some(item =>
        item.als?.cells.join() === '3,21,75')), 'Expected the grouped link to continue through ALS r139c4');
      const appContext = vm.createContext({ window: {} });
      for (const file of ['app-uniqueness-search.js', 'app-highlight-context.js']) {
        vm.runInContext(fs.readFileSync(require.resolve('../src/' + file), 'utf8'), appContext);
      }
      const { uniquenessSearch, highlightContext } = appContext.window.StormDokuApp;
      const proofs = uniquenessSearch.type9Proofs(rectangle);
      const alternate = proofs.findIndex(proof => proof.paths.some(path => path[2].cells.join() === '14,23'));
      assert.ok(alternate > 0);
      const initial = uniquenessSearch.type9Step(rectangle, grid, context.StormDoku);
      assert.doesNotMatch(initial.desc, /r23c6/);
      const step = uniquenessSearch.type9Step(rectangle, grid, context.StormDoku, alternate);
      assert.equal(step.type9ProofIndex, alternate);
      assert.match(step.desc, /assume \(3\)r5c7 gives \[\(3\)r5c7 - \(3\)r8c7 and \(3\)r5c7 .*\], turning both guardians off => r5c7<>3/);
      assert.match(step.desc, /\(3\)r5c6 = \(3\)r23c6 - \(3=679\)r139c4 - \(7\)r9c5/);
      assert.equal(step.uniquenessStrongLinks.length, 1, 'Draw only the selected grouped strong link');
      assert.equal(step.uniquenessStrongLinks[0].linkedCells.join(), '14,23');
      const element = () => ({
        children: [], attributes: {}, listeners: {},
        classList: { toggle(name, enabled) { this[name] = enabled; } },
        setAttribute(name, value) { this.attributes[name] = value; },
        addEventListener(name, listener) { this.listeners[name] = listener; },
        appendChild(child) { this.children.push(child); },
      });
      appContext.document = { createElement: element };
      const list = element();
      let clicked;
      uniquenessSearch.appendType9ProofOptions(list, rectangle, grid, context.StormDoku,
        alternate, index => { clicked = index; });
      const buttons = list.children[0].children.map(item => item.children[0]);
      assert.equal(buttons.filter(button => button.classList.selected).length, 1);
      assert.equal(buttons[alternate].attributes['aria-pressed'], 'true');
      assert.equal(buttons[0].attributes['aria-pressed'], 'false');
      buttons[0].listeners.click();
      assert.equal(clicked, 0);
      const highlights = highlightContext.buildAlsAhsHighlightContext({
        alsRecords: step.alsRecords,
        uniquenessRccLinks: step.uniquenessRccLinks,
        cellHasCandidateFn: (cell, digit) => grid[cell].includes(digit),
      });
      assert.ok([3, 21, 75].every(cell => highlights.alsRecordCells.has(cell)));
      assert.ok(highlights.alsRecordMarks.has('3:6'), 'Expected the ALS to mark its non-endpoint cells');
      assert.ok(!highlights.alsRecordMarks.has('3:3'), 'Expected only live ALS candidates to be marked');
      assert.ok(step.uniquenessRccLinks.some(link =>
        link.digit === 7 && link.leftCells.includes(75) && link.rightCells.includes(76)));
      assert.ok(!step.uniquenessStrongLinks.some(link =>
        link.activeCells.includes(21) && link.linkedCells.includes(75)));
    }
  }
}

for (const mapCell of [cell => cell, transpose]) {
  const cells = [0, 3, 9, 12].map(mapCell).sort((a, b) => a - b);
  const noise = [1, 2, 5, 6, 7, 8, 9];
  const grid = Array.from({ length: 81 }, () => [...noise]);
  for (const cell of cells) grid[cell] = [1, 2];
  grid[mapCell(0)].push(3);
  grid[mapCell(12)].push(4);
  grid[mapCell(27)] = [3, 5, 6];
  grid[mapCell(30)] = [3, 4];
  grid[mapCell(34)] = [3, 7, 8];
  const search = variantSettings => {
    self.onmessage({ data: { id: 1, type: 'uniqueness-type-9', payload: {
      candidateGrid: grid, variantSettings, enableFullGuardianLinks: false,
    } } });
    assert.ok(response.result, JSON.stringify(response));
    return JSON.parse(JSON.stringify(response.result));
  };
  const find = () => search().results.find(result => result.cells.join() === cells.join()
    && result.digits.join() === '1,2');
  const open = find();
  assert.ok(open, 'Expected the open guardian AIC');
  assert.equal(open.ring, false, 'A one-way implication must not force both guardians');
  assert.deepEqual(open.forcedGuardians, []);
  const witness = open.witnesses.find(item => item.cell === mapCell(27) && item.digit === 3);
  assert.ok(witness, 'Expected r4c1<>3 from the two ends');
  assert.ok(witness.paths.some(path => path.length === 2) || witness.directGuardians?.includes(mapCell(0)));
  assert.ok(witness.paths.some(path => path.some(item => item.cell === mapCell(30) && item.on)));

  grid[mapCell(9)].push(3);
  const grouped = find();
  assert.ok(grouped && !grouped.ring);
  assert.deepEqual(grouped.guardians[0].cells, [0, 9].map(mapCell).sort((a, b) => a - b));
  const groupedWitness = grouped.witnesses.find(item => item.cell === mapCell(27) && item.digit === 3);
  if (grouped.externalForcing) {
    assert.deepEqual(groupedWitness.directGuardians, [0, 9].map(mapCell).sort((a, b) => a - b));
  } else assert.equal(groupedWitness.paths.length, 3);
  grid[mapCell(9)].pop();

  grid[mapCell(27)] = [3, 4];
  grid[mapCell(34)] = noise;
  const ring = find();
  assert.ok(ring?.ring, 'Expected the two-way guardian ring');
  assert.deepEqual(ring.forcedGuardians, [
    { digit: 3, cells: [mapCell(0)] }, { digit: 4, cells: [mapCell(12)] },
  ]);
  assert.equal(ring.ringPaths.length, 2);
  for (const [cell, digit] of [[0, 1], [0, 2], [12, 1], [12, 2], [27, 3], [30, 4]]) {
    assert.ok(ring.eliminations.some(item => item.cell === mapCell(cell) && item.digit === digit));
  }
  assert.deepEqual(search({ diagonal: true }).unsupportedVariants, ['diagonal']);
  grid[mapCell(3)].push(7);
  assert.ok(!find(), 'A third guardian digit prevents the two-group UR argument');
}
const scaled = Array.from({ length: 81 }, () => [1, 2, 5, 6, 7, 8, 9]);
const scaledCells = [9, 10, 28, 31, 36, 40];
for (const cell of scaledCells) scaled[cell] = [1, 2];
scaled[9].push(3);
scaled[31].push(4);
scaled[58] = [3, 4];
scaled[54] = [3, 5, 6];
scaled[61] = [3, 7, 8];
self.onmessage({ data: { id: 1, type: 'uniqueness-type-9', payload: {
  candidateGrid: scaled, enableFullGuardianLinks: false,
} } });
assert.ok(response.result?.results.some(result => result.cells.join() === scaledCells.join() && !result.ring
  && result.eliminations.some(item => item.cell === 54 && item.digit === 3)),
'The six-cell trade should support the same open guardian deduction');
console.log('UR Type 9 passed open chains, two-way rings, transposes, a six-cell trade, and guardian premise rejection.');

for (const mapCell of [cell => cell, transpose]) {
  const cells = [0, 1, 2, 27, 28, 29].map(mapCell).sort((a, b) => a - b);
  const noise = [1, 2, 3, 6, 7, 8, 9];
  const grid = Array.from({ length: 81 }, () => [...noise]);
  for (const cell of cells) grid[cell] = [1, 2, 3];
  grid[mapCell(0)].push(4);
  grid[mapCell(29)].push(5);
  grid[mapCell(54)] = [4, 6, 7];
  grid[mapCell(56)] = [4, 5];
  grid[mapCell(55)] = [4, 7, 8];
  const find = () => {
    self.onmessage({ data: { id: 1, type: 'uniqueness-extended-type-9', payload: {
      candidateGrid: grid, enableFullGuardianLinks: false,
    } } });
    assert.ok(response.result, JSON.stringify(response));
    return JSON.parse(JSON.stringify(response.result.results)).find(result =>
      result.cells.join() === cells.join() && result.digits.join() === '1,2,3');
  };
  const open = find();
  assert.ok(open?.extended && !open.ring, 'Expected the extended open-chain proof');
  assert.equal(open.tech, 'uniqueness-extended-type-9');
  assert.ok(open.eliminations.some(item => item.cell === mapCell(54) && item.digit === 4));
  assert.deepEqual(open.forcedGuardians, []);
  grid[mapCell(54)] = [4, 5];
  grid[mapCell(55)] = noise;
  const ring = find();
  assert.ok(ring?.ring, 'Expected a two-way extended guardian ring');
  assert.deepEqual(ring.forcedGuardians, [{ digit: 4, cells: [mapCell(0)] }, { digit: 5, cells: [mapCell(29)] }]);
  assert.equal(ring.ringPaths.length, 2);
  for (const cell of [0, 29]) for (const digit of [1, 2, 3]) {
    assert.ok(ring.eliminations.some(item => item.cell === mapCell(cell) && item.digit === digit));
  }
  grid[mapCell(1)] = [1, 2, 3, 6];
  assert.ok(!find(), 'A third extra digit invalidates the two-group premise');
  grid[mapCell(1)] = [1, 2];
  grid[mapCell(2)] = [1, 2];
  assert.ok(!find(), 'An extended base with a singleton footprint must be rejected');
}
console.log('eUR Type 9 passed open chains, two-way rings, transposes, and extended premise checks.');

for (const mapCell of [cell => cell, transpose]) {
  const noise = [1, 2, 5, 6, 7, 8, 9];
  const grid = Array.from({ length: 81 }, () => [...noise]);
  const cells = [0, 3, 9, 12].map(mapCell).sort((a, b) => a - b);
  for (const cell of cells) grid[cell] = [1, 2];
  grid[mapCell(0)].push(3);
  grid[mapCell(12)].push(4);
  grid[mapCell(27)] = [3, 5, 6];
  grid[mapCell(30)] = [3, 4];
  grid[mapCell(34)] = [3, 7, 8];
  const find = (enableFullGuardianLinks = false) => {
    self.onmessage({ data: { id: 1, type: 'bug-type-9', payload: {
      candidateGrid: grid, enableFullGuardianLinks,
    } } });
    assert.ok(response.result, JSON.stringify(response));
    return JSON.parse(JSON.stringify(response.result.results)).find(result =>
      result.cells.join() === cells.join() && result.basePairs.every(item => item.digits.join() === '1,2'));
  };
  const open = find();
  assert.ok(open && !open.ring, 'Expected the B.U.G -Lite open chain');
  assert.equal(open.name, 'B.U.G -Lite +2 Type 9');
  assert.ok(open.eliminations.some(item => item.cell === mapCell(27) && item.digit === 3));
  assert.deepEqual(open.forcedGuardians, []);
  const alsRing = find(true);
  assert.ok(alsRing?.ring && alsRing.ringPaths.flat(2).some(item => item.als),
    'Expected the B.U.G-Lite ring with the full walker');
  grid[mapCell(27)] = [3, 4];
  grid[mapCell(34)] = noise;
  const ring = find();
  assert.ok(ring?.ring, 'Expected the two-way B.U.G -Lite ring');
  assert.equal(ring.name, 'B.U.G -Lite +2 Type 9 Ring');
  assert.deepEqual(ring.forcedGuardians, [{ digit: 3, cells: [mapCell(0)] }, { digit: 4, cells: [mapCell(12)] }]);
  assert.ok(ring.eliminations.some(item => item.cell === mapCell(30) && item.digit === 4));
  grid[mapCell(3)].push(7);
  assert.ok(!find(), 'A third non-BUG guardian digit invalidates the two-group premise');
}
console.log('B.U.G Type 9 passed open chains, two-way rings, transposes, and guardian premise rejection.');

for (const mapCell of [cell => cell, transpose]) {
  const noise = [1, 6, 7, 8, 9];
  const grid = Array.from({ length: 81 }, () => [...noise]);
  const originalGivens = Array(81).fill(0);
  originalGivens[mapCell(0)] = 2;
  const fixedGrid = [...originalGivens];
  fixedGrid[mapCell(12)] = 2;
  grid[mapCell(0)] = grid[mapCell(12)] = [];
  grid[mapCell(3)] = [1, 3];
  grid[mapCell(9)] = [1, 4];
  grid[mapCell(27)] = [3, 4];
  grid[mapCell(30)] = [3, 5, 6];
  grid[mapCell(34)] = [3, 7, 8];
  const cells = [0, 3, 9, 12].map(mapCell).sort((a, b) => a - b);
  const find = (givens = originalGivens) => {
    self.onmessage({ data: { id: 1, type: 'reverse-bug-type-9', payload: {
      candidateGrid: grid, originalGivens: givens, fixedGrid, enableFullGuardianLinks: false,
    } } });
    assert.ok(response.result, JSON.stringify(response));
    return JSON.parse(JSON.stringify(response.result.results)).find(record =>
      record.cells.join() === cells.join() && record.digits.join() === '1,2');
  };
  const open = find();
  assert.ok(open && !open.ring, 'Expected an original-givens open chain');
  assert.equal(open.name, 'Reverse-BUG Type 9');
  assert.deepEqual(open.givenCells, [mapCell(0)]);
  assert.deepEqual(open.forcedGuardians, []);
  assert.ok(open.eliminations.some(item => item.cell === mapCell(30) && item.digit === 3));
  grid[mapCell(30)] = [3, 4];
  grid[mapCell(34)] = noise;
  const ring = find();
  assert.ok(ring?.ring, 'Expected two-way implications for the Reverse-BUG ring');
  assert.equal(ring.name, 'Reverse-BUG Type 9 Ring');
  assert.deepEqual(ring.forcedGuardians, [{ digit: 3, cells: [mapCell(3)] }, { digit: 4, cells: [mapCell(9)] }]);
  for (const cell of [3, 9]) assert.ok(ring.eliminations.some(item => item.cell === mapCell(cell) && item.digit === 1));
  assert.ok(!find(Array(81).fill(0)), 'Fixed placements alone cannot anchor the trade');
  grid[mapCell(3)].push(6);
  assert.ok(!find(), 'A third guardian digit cannot justify the two-group premise');
}
console.log('Reverse-BUG Type 9 passed original-givens proofs, open chains, two-way rings and transposes.');

for (const fixture of [
  { family: 'mug', cells: [36, 37, 38, 63, 64, 65], digits: [1, 2, 3],
    guardians: [36, 64], root: 27, bridges: [28, 54], extra: 4, footprints: 6,
    noise: [1, 4, 5, 6, 9, 12, 14, 18, 20, 21, 22, 26, 30, 31, 33, 34, 40, 41, 42, 43, 48, 50,
      51, 57, 59, 62, 67, 68, 69, 71, 75, 76, 79], noiseDigits: [1, 2, 3, 4, 5, 7, 8, 9] },
  { family: 'pug', cells: [1, 4, 7, 10, 13, 16, 19, 22, 25], digits: [1, 2, 3, 4],
    guardians: [1, 13], root: 2, bridges: [5, 11], extra: 5, footprints: 256,
    noise: [6, 14, 20, 24, 26, 29, 43, 44, 50, 57, 59, 60, 65, 68, 70, 71, 79],
    noiseDigits: [5, 6, 7, 8, 9] },
]) {
  for (const mapCell of [cell => cell, transpose]) {
    const grid = Array.from({ length: 81 }, () => []);
    for (const cell of fixture.cells) grid[mapCell(cell)] = [...fixture.digits];
    for (const cell of fixture.noise) grid[mapCell(cell)] = [...fixture.noiseDigits];
    const [direct, opposite] = fixture.guardians.map(mapCell);
    grid[direct].push(fixture.extra);
    grid[opposite].push(fixture.extra + 1);
    grid[mapCell(fixture.root)] = [fixture.extra, 7];
    for (const cell of fixture.bridges) grid[mapCell(cell)] = [fixture.extra, fixture.extra + 1];
    const type = fixture.family + '-type-9';
    self.onmessage({ data: { id: 1, type, payload: { candidateGrid: grid } } });
    assert.ok(response.result, JSON.stringify(response));
    const cells = fixture.cells.map(mapCell).sort((a, b) => a - b).join();
    const result = response.result.results.find(item => item.cells.join() === cells && item.externalForcing);
    assert.ok(result, 'Expected external guardian proof for ' + type);
    assert.equal(result.classification, fixture.family.toUpperCase() + ' Type 9');
    assert.ok(result.proof.verified && result.proof.complete);
    assert.equal(result.proof.footprints, fixture.footprints);
    const witness = result.witnesses.find(item => item.cell === mapCell(fixture.root) && item.digit === fixture.extra);
    assert.equal(witness.directGuardians.join(), String(direct));
    assert.ok(witness.paths.length > 1 && witness.paths.some(path => path.some(item => item.als)));
    assert.ok(witness.paths.every(path => path.at(-1).cell === opposite && !path.at(-1).on));
  }
}
console.log('MUG and PUG Type 9 passed alternate ALS proofs, footprint checks, and transposes.');

function verifyFamilyRing(type, candidateGrid, cells, payload = {}) {
  self.onmessage({ data: { id: 1, type, payload: { candidateGrid, ...payload } } });
  assert.ok(response.result, JSON.stringify(response));
  const ring = response.result.results.find(record => record.ring && record.cells.join() === cells.join());
  assert.ok(ring, 'Expected a Type 9 ring in ' + type);
  assert.ok(ring.ringPathOptions.every(side => side.every(routes =>
    routes.some(path => path.some(item => item.als)))), 'Expected ALS routes in both directions in ' + type);
  return ring;
}

const broadGrid = () => Array.from({ length: 81 }, () => [1, 2, 3, 4, 5, 6, 7, 8, 9]);
const mugCells = [36, 37, 38, 63, 64, 65];
const mugRingGrid = broadGrid();
for (const cell of mugCells) mugRingGrid[cell] = [1, 2, 3];
for (const cell of [36, 54]) mugRingGrid[cell] = [1, 2, 3, 4];
for (const cell of [63, 27]) mugRingGrid[cell] = [1, 2, 3, 5];
verifyFamilyRing('uniqueness-extended-type-9', mugRingGrid, mugCells);
assert.ok(verifyFamilyRing('mug-type-9', mugRingGrid, mugCells).proof.verified);

const reverseRingGrid = broadGrid();
reverseRingGrid[0] = reverseRingGrid[12] = [];
reverseRingGrid[3] = reverseRingGrid[13] = [1, 3];
reverseRingGrid[9] = reverseRingGrid[1] = [1, 4];
const originalGivens = Array(81).fill(0);
originalGivens[0] = 2;
const fixedGrid = [...originalGivens];
fixedGrid[12] = 2;
const reverseRing = verifyFamilyRing('reverse-bug-type-9', reverseRingGrid, [0, 3, 9, 12],
  { originalGivens, fixedGrid });
assert.equal(reverseRing.givenCells.join(), '0');

const pugCells = [1, 4, 7, 10, 13, 16, 19, 22, 25];
const pugRingGrid = Array.from({ length: 81 }, () => []);
for (const cell of [6, 14, 20, 24, 26, 29, 43, 44, 50, 57, 59, 60, 65, 68, 70, 71, 79]) {
  pugRingGrid[cell] = [5, 6, 7, 8, 9];
}
for (const cell of [...pugCells, 3, 9, 18, 21]) pugRingGrid[cell] = [1, 2, 3, 4];
for (const cell of [1, 3]) pugRingGrid[cell].push(5);
for (const cell of [13, 9]) pugRingGrid[cell].push(6);
assert.equal(verifyFamilyRing('pug-type-9', pugRingGrid, pugCells).proof.footprints, 256);
console.log('Grouped and ALS Type 9 ring proofs passed across all six families.');
