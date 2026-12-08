const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
require('../src/search-worker-source');

let response;
const context = vm.createContext({
  self: { postMessage(message) { if ('result' in message || message.error) response = message; } },
});
vm.runInContext(globalThis.StormDokuSearchWorkerSource, context);
context.window = {};
vm.runInContext(fs.readFileSync(require.resolve('../src/app-uniqueness-search.js'), 'utf8'), context);

const index = fs.readFileSync(require.resolve('../index.html'), 'utf8');
const example = index.match(/id="doubleGuardianExample"\s+data-example-puzzle="([^"]+)"/);
assert.ok(example, 'Missing Double Guardian example');
const parsedExample = context.StormDoku.parse729Data(example[1]);
assert.ok(parsedExample?.valid, 'Double Guardian example must import as pencilmarks');
assert.equal(parsedExample.grid.length, 81);
assert.ok(parsedExample.grid.every(digit => digit === 0), 'The example has no givens');
const doubleGuardianGrid = parsedExample.candidates;
assert.equal(doubleGuardianGrid.length, 81);
assert.equal(doubleGuardianGrid[29].join(''), '1236789');
const transpose = cell => (cell % 9) * 9 + Math.floor(cell / 9);
const guardianTrade = [24, 25, 33, 34];
const sortNumbers = values => [...values].sort((a, b) => a - b).join();
function doubleGuardianReport(candidateGrid, grid = parsedExample.grid) {
  response = null;
  context.self.onmessage({ data: { id: 2, type: 'uniqueness-double-guardian', payload: { candidateGrid, grid } } });
  assert.ok(response?.result, response?.error);
  return response.result.results;
}

const identity = value => value;
const morphs = [
  { name: 'original', cell: identity, digit: identity },
  { name: 'transpose', cell: transpose, digit: identity },
  { name: 'digit cycle', cell: identity, digit: digit => digit % 9 + 1 },
  { name: 'digit swap', cell: identity, digit: digit => digit === 4 ? 5 : digit === 5 ? 4 : digit },
];
function addSpatialMorphs(name, mapRow) {
  const mapCell = cell => mapRow(Math.floor(cell / 9)) * 9 + cell % 9;
  morphs.push(
    { name: name + ' rows', cell: mapCell, digit: identity },
    { name: name + ' columns', cell: cell => transpose(mapCell(transpose(cell))), digit: identity },
  );
}
for (let group = 0; group < 3; group += 1) {
  for (let offset = 0; offset < 2; offset += 1) {
    const a = group * 3 + offset;
    const b = a + 1;
    addSpatialMorphs(a + '↔' + b, row => row === a ? b : row === b ? a : row);
  }
}
for (let group = 0; group < 2; group += 1) {
  addSpatialMorphs('group ' + group + '↔' + (group + 1), row => {
    const band = Math.floor(row / 3);
    return band === group ? row + 3 : band === group + 1 ? row - 3 : row;
  });
}
morphs.push({
  name: 'quarter turn with digit relabeling',
  cell: cell => (cell % 9) * 9 + 8 - Math.floor(cell / 9),
  digit: digit => 10 - digit,
});

const orangeCells = [36, 37, 38, 39, 40, 41, 45, 46, 47, 48, 49, 50];
for (const { name, cell, digit } of morphs) {
  const candidateGrid = [];
  doubleGuardianGrid.forEach((marks, from) => { candidateGrid[cell(from)] = marks.map(digit); });
  const [record, extra] = doubleGuardianReport(candidateGrid);
  assert.ok(record, name);
  assert.equal(record.tech, 'uniqueness-double-guardian', name);
  assert.equal(record.type, 'double-guardian', name);
  assert.equal(record.classification, "Strmckr's Double Guardian's", name);
  assert.equal(extra, undefined, name);
  assert.equal(sortNumbers(record.cells), sortNumbers(guardianTrade.map(cell)), name);
  assert.equal(record.eliminations.map(item => item.cell + ':' + item.digit).sort().join(),
    [cell(30) + ':' + digit(6), cell(52) + ':' + digit(1)].sort().join(), name);
  assert.equal(sortNumbers(record.doubleGuardian.orangeCells), sortNumbers(orangeCells.map(cell)), name);
  assert.equal(record.doubleGuardian.branches.map(branch =>
    [branch.digit, branch.lineSeats.join(), branch.secondSeats.join()].join(':')).sort().join(),
    [4, 5].map(value => [digit(value), cell(30), cell(52)].join(':')).sort().join(), name);
}

context.self.onmessage({ data: { id: 3, type: 'uniqueness-type-8', payload: { candidateGrid: doubleGuardianGrid } } });
assert.ok(response?.result, response?.error);
assert.ok(response.result.results.every(record => !record.doubleGuardian));

const [doubleGuardian] = doubleGuardianReport(doubleGuardianGrid);
const doubleStep = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(
  doubleGuardian, doubleGuardianGrid, context.StormDoku);
assert.match(doubleStep.desc, /orange r56c123456 \(b4\+b5\) cannot hold 2×4 and 2×5/);
assert.match(doubleStep.desc, /\(4\)r4c4 & \(4\)r6c8 or .*\(5\)r4c4 & \(5\)r6c8/);
assert.equal(doubleStep.doubleGuardianPreview.guardianCells.join(), '30,52');
assert.equal(doubleStep.doubleGuardianPreview.orangeCells.join(), '36,37,38,39,40,41,45,46,47,48,49,50');
assert.equal(doubleStep.doubleGuardianPreview.countLabel, '1×4 or 1×5');
assert.equal(doubleStep.externalGuardAtoms.join(), '30:4,52:4,30:5,52:5');
assert.equal(doubleStep.elim.items.map(({ cell, digit }) => cell + ':' + digit).sort().join(), '30:6,52:1');

const openGuard = doubleGuardianGrid.map(values => [...values]);
openGuard[31].push(4);
const [openGuardRecord] = doubleGuardianReport(openGuard);
assert.equal(openGuardRecord.eliminations.map(({ cell, digit }) => cell + ':' + digit).join(), '52:1');
const brokenDoubleGuardian = doubleGuardianGrid.map(values => [...values]);
brokenDoubleGuardian[33] = brokenDoubleGuardian[33].filter(digit => digit !== 5);
assert.equal(doubleGuardianReport(brokenDoubleGuardian).length, 0);
console.log('Double Guardian passed ' + morphs.length + ' pencilmark morphs, decoy-seat, Eureka and highlight checks.');

const oneBandFixture = markdown => {
  const section = markdown.split('### 4 cells')[1];
  const blocks = [...section.matchAll(/\x60{3}text\n([\s\S]*?)\n\x60{3}/g)]
    .map(match => match[1].trim().split(/\s+/));
  return blocks[1].map(marks => marks === '.' ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [...marks].map(Number));
};
const oneBandMarkdown = fs.readFileSync(require.resolve('../docs/DOUBLE-GUARDIAN-ONE-BAND.md'), 'utf8');
const exploratoryFourCellGrid = oneBandFixture(oneBandMarkdown);
const exploratoryFourCell = doubleGuardianReport(exploratoryFourCellGrid)
  .find(record => record.size === 4 && record.doubleGuardian?.escape);
assert.ok(exploratoryFourCell, 'The exploratory two-digit pass must find the four-cell escape'); 

const tenCellMarkdown = fs.readFileSync(require.resolve('../docs/DOUBLE-GUARDIAN-THREE-BANDS.md'), 'utf8')
  .split('### 10 cells')[1];
const tenCellBlocks = [...tenCellMarkdown.matchAll(/\x60{3}text\n([\s\S]*?)\n\x60{3}/g)]
  .map(match => match[1].trim().split(/\s+/));
const exploratoryTenCellGrid = tenCellBlocks[1]
  .map(marks => marks === '.' ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [...marks].map(Number));
const exploratoryTenCell = doubleGuardianReport(exploratoryTenCellGrid)
  .find(record => record.size === 10 && record.doubleGuardian?.escape);
assert.ok(exploratoryTenCell, 'The exploratory two-digit pass must find the ten-cell three-band trade');
console.log('Exploratory Double Guardian pass found four-cell and ten-cell two-digit trades.');

const unresolvedArticle = fs.readFileSync(
  require.resolve('../docs/DOUBLE-GUARDIAN-ARTICLE-UNRESOLVED.md'), 'utf8',
);
const unresolvedImport = unresolvedArticle.split('```text')[1].split('```')[0].trim();
const unresolvedParsed = context.StormDoku.parse729Data(unresolvedImport);
assert.ok(unresolvedParsed?.valid, 'Unresolved article fixture must import as candidate data');
assert.equal(unresolvedParsed.grid.filter(Boolean).length, 0, 'Unresolved article fixture must have no givens');
assert.ok(unresolvedParsed.candidates.every(marks => marks.length > 1),
  'Unresolved article fixture must have no naked singles');
for (const unit of context.StormDoku.CLASSIC_UNITS || [
  ...context.StormDoku.ROWS, ...context.StormDoku.COLS, ...context.StormDoku.BOXES,
]) {
  for (let digit = 1; digit <= 9; digit += 1) {
    assert.notEqual(unit.filter(cell => unresolvedParsed.candidates[cell].includes(digit)).length, 1,
      'Unresolved article fixture must have no hidden singles');
  }
}
assert.ok(doubleGuardianReport(unresolvedParsed.candidates)
  .some(record => record.size === 10 && record.doubleGuardian?.escape),
  'Unresolved article fixture must remain discoverable');
console.log('Unresolved article fixture has no naked or hidden singles.');

const sharedSeat = doubleGuardianGrid.map(values => [...values]);
sharedSeat[35].push(4);
assert.equal(doubleGuardianReport(sharedSeat).length, 0);

const threeDigitGrid = Array.from({ length: 81 }, () => [1, 2, 3, 4, 5, 6, 7, 8, 9]);
for (const cell of [24, 25, 26]) threeDigitGrid[cell] = [4, 5, 6];
for (const cell of [27, 28, 29, 31, 32, 42, 43, 44, 51, 53]) {
  threeDigitGrid[cell] = [1, 2, 3, 7, 8, 9];
}
threeDigitGrid[30] = [4, 5, 6, 7];
threeDigitGrid[52] = [1, 4, 5, 6];
for (const { name, cell, digit } of morphs) {
  const candidates = [];
  threeDigitGrid.forEach((marks, from) => { candidates[cell(from)] = marks.map(digit); });
  const [record, extra] = doubleGuardianReport(candidates);
  assert.ok(record, name);
  assert.equal(extra, undefined, name);
  assert.equal(record.size, 6, name);
  assert.equal(sortNumbers(record.digits), sortNumbers([4, 5, 6].map(digit)), name);
  assert.equal(sortNumbers(record.cells), sortNumbers([24, 25, 26, 33, 34, 35].map(cell)), name);
  assert.equal(sortNumbers(record.doubleGuardian.orangeCells), sortNumbers(orangeCells.map(cell)), name);
  assert.equal(record.eliminations.map(item => item.cell + ':' + item.digit).sort().join(),
    [cell(30) + ':' + digit(7), cell(52) + ':' + digit(1)].sort().join(), name);
  assert.equal(record.doubleGuardian.branches.map(branch =>
    [branch.digit, branch.lineSeats.join(), branch.secondSeats.join()].join(':')).sort().join(),
    [4, 5, 6].map(value => [digit(value), cell(30), cell(52)].join(':')).sort().join(), name);
}
const [threeDigitRecord] = doubleGuardianReport(threeDigitGrid);
const threeDigitStep = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(
  threeDigitRecord, threeDigitGrid, context.StormDoku);
assert.match(threeDigitStep.desc, /six-cell trade r34c789/);
assert.match(threeDigitStep.desc, /2×4 and 2×5 and 2×6 together/);
assert.equal(threeDigitStep.doubleGuardianPreview.countLabel, '1×4 or 1×5 or 1×6');

const brokenTriple = threeDigitGrid.map(values => [...values]);
brokenTriple[35] = brokenTriple[35].filter(digit => digit !== 6);
assert.equal(doubleGuardianReport(brokenTriple).length, 0);
console.log('Three-digit Double Guardian passed ' + morphs.length + ' morphs and six-cell proof checks.');

const fourDigitExample = index.match(/id="fourDigitDoubleGuardianExample"\s+data-example-puzzle="([^"]+)"/);
assert.ok(fourDigitExample, 'Missing four-digit Double Guardian example');
const parsedFourDigit = context.StormDoku.parse729Data(fourDigitExample[1]);
assert.ok(parsedFourDigit?.valid && parsedFourDigit.givenCells.length === 0);
const fourDigitGrid = parsedFourDigit.candidates;
const fourDigitTrade = [0, 1, 3, 6, 9, 10, 12, 15];
const fourDigitOrange = [27, 28, 30, 33, 54, 55, 57, 60];
for (const { name, cell, digit } of morphs) {
  const candidates = [];
  fourDigitGrid.forEach((marks, from) => { candidates[cell(from)] = marks.map(digit); });
  const [record, extra] = doubleGuardianReport(candidates);
  assert.ok(record, name);
  assert.equal(extra, undefined, name);
  assert.equal(record.size, 8, name);
  assert.equal(sortNumbers(record.cells), sortNumbers(fourDigitTrade.map(cell)), name);
  assert.equal(sortNumbers(record.doubleGuardian.orangeCells), sortNumbers(fourDigitOrange.map(cell)), name);
  assert.equal(record.doubleGuardian.orangeCount, 2, name);
  assert.equal(record.eliminations.map(item => item.cell + ':' + item.digit).sort().join(),
    [cell(13) + ':' + digit(5), cell(18) + ':' + digit(6)].sort().join(), name);
  assert.equal(record.doubleGuardian.branches.map(branch =>
    [branch.digit, branch.lineSeats.join(), branch.secondSeats.join()].join(':')).sort().join(),
    [1, 2, 3, 4].map(value => [digit(value), cell(13), cell(18)].join(':')).sort().join(), name);
}

const [fourDigitRecord] = doubleGuardianReport(fourDigitGrid);
const fourDigitStep = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(
  fourDigitRecord, fourDigitGrid, context.StormDoku);
assert.match(fourDigitStep.desc, /eight-cell trade r12c1247; orange r47c1247/);
assert.match(fourDigitStep.desc, /each digit needs 4 copies in c1,c2,c4,c7/);
assert.match(fourDigitStep.desc, /omit 4 → 2×4 in orange & \(4\)r2c5 & \(4\)r3c1/);
assert.equal(fourDigitStep.doubleGuardianPreview.orangeCells.join(), fourDigitOrange.join());
assert.equal(fourDigitStep.doubleGuardianPreview.guardianCells.join(), '13,18');
assert.equal(fourDigitStep.doubleGuardianPreview.countLabel, '2×1 or 2×2 or 2×3 or 2×4');
assert.equal(fourDigitStep.externalGuardAtoms.length, 8);
assert.equal(fourDigitStep.elim.items.map(item => item.cell + ':' + item.digit).join(), '13:5,18:6');
const extraPerpendicularSeat = fourDigitGrid.map(values => [...values]);
extraPerpendicularSeat[36].push(4);
assert.equal(doubleGuardianReport(extraPerpendicularSeat).length, 0);
console.log('Four-digit Double Guardian passed ' + morphs.length + ' morphs, extra-seat, Eureka and highlight checks.');

const fiveDigitExample = index.match(/id="fiveDigitDoubleGuardianExample"\s+data-example-puzzle="([^"]+)"/);
assert.ok(fiveDigitExample, 'Missing five-digit Double Guardian example');
const parsedFiveDigit = context.StormDoku.parse729Data(fiveDigitExample[1]);
assert.ok(parsedFiveDigit?.valid && parsedFiveDigit.givenCells.length === 0);
const fiveDigitGrid = parsedFiveDigit.candidates;
const fiveDigitTrade = [0, 1, 3, 4, 6, 9, 10, 12, 13, 15];
const fiveDigitCover = new Map([[1, [3, 5, 9]], [2, [3, 4, 5]], [3, [7, 8, 9]], [5, [3, 7, 8]]]);
const fiveDigitOrange = rows => rows.flatMap(row => [1, 2, 4, 5, 7].map(col => (row - 1) * 9 + col - 1));
for (const { name, cell, digit } of morphs) {
  const candidates = [];
  fiveDigitGrid.forEach((marks, from) => { candidates[cell(from)] = marks.map(digit); });
  const [record, extra] = doubleGuardianReport(candidates);
  assert.ok(record, name);
  assert.equal(extra, undefined, name);
  assert.equal(record.size, 10, name);
  assert.equal(sortNumbers(record.cells), sortNumbers(fiveDigitTrade.map(cell)), name);
  assert.equal(record.doubleGuardian.orangeCount, 3, name);
  assert.equal(record.eliminations.map(item => item.cell + ':' + item.digit).sort().join(),
    [cell(16) + ':' + digit(9), cell(45) + ':' + digit(4), cell(45) + ':' + digit(9)].sort().join(), name);
  assert.equal(sortNumbers(record.doubleGuardian.branches.map(branch => branch.digit)),
    sortNumbers([...fiveDigitCover.keys()].map(digit)), name);
  for (const [value, rows] of fiveDigitCover) {
    const branch = record.doubleGuardian.branches.find(item => item.digit === digit(value));
    const orange = fiveDigitOrange(rows).map(cell);
    assert.equal(sortNumbers(branch.orangeCells), sortNumbers(orange), name);
    assert.equal(branch.orangeAtoms.slice().sort().join(),
      orange.map(index => index + ':' + digit(value)).sort().join(), name);
    assert.equal(branch.lineSeats.join(), String(cell(16)), name);
    assert.equal(branch.secondSeats.join(), String(cell(45)), name);
  }
}

const [fiveDigitRecord] = doubleGuardianReport(fiveDigitGrid);
const fiveDigitStep = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(
  fiveDigitRecord, fiveDigitGrid, context.StormDoku);
assert.match(fiveDigitStep.desc, /ten-cell trade r12c12457/);
assert.match(fiveDigitStep.desc, /each digit needs 5 copies in c1,c2,c4,c5,c7/);
assert.match(fiveDigitStep.desc, /omit 2 → 3×2 in orange r345c12457 & \(2\)r2c8 & \(2\)r6c1/);
assert.match(fiveDigitStep.desc, /omit 5 → 3×5 in orange r378c12457 & \(5\)r2c8 & \(5\)r6c1/);
assert.equal(fiveDigitStep.doubleGuardianPreview.orangeAtoms.length, 60);
assert.equal(fiveDigitStep.doubleGuardianPreview.guardianCells.join(), '16,45');
assert.equal(fiveDigitStep.doubleGuardianPreview.countLabel, '3×1 or 3×2 or 3×3 or 3×5');
assert.equal(fiveDigitStep.externalGuardAtoms.length, 8);
assert.equal(fiveDigitStep.elim.items.map(item => item.cell + ':' + item.digit).join(), '16:9,45:4,45:9');
const extraFiveDigitSeat = fiveDigitGrid.map(values => [...values]);
extraFiveDigitSeat[46].push(1);
const [fiveLineOnly, extraFiveReport] = doubleGuardianReport(extraFiveDigitSeat);
assert.equal(extraFiveReport, undefined);
assert.equal(fiveLineOnly.doubleGuardian.sharedLineSeat, 16);
assert.equal(fiveLineOnly.eliminations.map(({ cell, digit }) => cell + ':' + digit).join(), '16:9');
console.log('Five-digit Double Guardian passed ' + morphs.length + ' morphs, extra-seat, digit-specific Eureka and highlight checks.');

const sixDigitExample = index.match(/id="sixDigitDoubleGuardianExample"\s+data-example-puzzle="([^"]+)"/);
assert.ok(sixDigitExample, 'Missing six-digit Double Guardian example');
const parsedSixDigit = context.StormDoku.parse729Data(sixDigitExample[1]);
assert.ok(parsedSixDigit?.valid && parsedSixDigit.givenCells.length === 0);
const sixDigitGrid = parsedSixDigit.candidates;
const sixDigitTrade = [0, 1, 3, 4, 6, 7, 9, 10, 12, 13, 15, 16];
const sixDigitCover = new Map([[2, [4, 7, 8, 9]], [4, [4, 5, 7, 8]], [6, [5, 7, 8, 9]]]);
const sixDigitOrange = rows => rows.flatMap(row => [1, 2, 4, 5, 7, 8].map(col => (row - 1) * 9 + col - 1));
for (const { name, cell, digit } of morphs) {
  const candidates = [];
  sixDigitGrid.forEach((marks, from) => { candidates[cell(from)] = marks.map(digit); });
  const [record, extra] = doubleGuardianReport(candidates);
  assert.ok(record, name);
  assert.equal(extra, undefined, name);
  assert.equal(record.size, 12, name);
  assert.equal(sortNumbers(record.cells), sortNumbers(sixDigitTrade.map(cell)), name);
  assert.equal(record.doubleGuardian.orangeCount, 4, name);
  assert.equal(record.eliminations.map(item => item.cell + ':' + item.digit).sort().join(),
    [cell(14) + ':' + digit(8), ...[1, 3, 5, 8].map(value => cell(19) + ':' + digit(value))].sort().join(), name);
  assert.equal(sortNumbers(record.doubleGuardian.branches.map(branch => branch.digit)),
    sortNumbers([...sixDigitCover.keys()].map(digit)), name);
  for (const [value, rows] of sixDigitCover) {
    const branch = record.doubleGuardian.branches.find(item => item.digit === digit(value));
    const orange = sixDigitOrange(rows).map(cell);
    assert.equal(sortNumbers(branch.orangeCells), sortNumbers(orange), name);
    assert.equal(branch.orangeAtoms.slice().sort().join(),
      orange.map(index => index + ':' + digit(value)).sort().join(), name);
    assert.equal(branch.lineSeats.join(), String(cell(14)), name);
    assert.equal(branch.secondSeats.join(), String(cell(19)), name);
  }
}
const [sixDigitRecord] = doubleGuardianReport(sixDigitGrid);
const sixDigitStep = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(
  sixDigitRecord, sixDigitGrid, context.StormDoku);
assert.match(sixDigitStep.desc, /twelve-cell trade r12c124578/);
assert.match(sixDigitStep.desc, /each digit needs 6 copies in c1,c2,c4,c5,c7,c8/);
assert.match(sixDigitStep.desc, /omit 2 → 4×2 in orange r4789c124578 & \(2\)r2c6 & \(2\)r3c2/);
assert.match(sixDigitStep.desc, /omit 6 → 4×6 in orange r5789c124578 & \(6\)r2c6 & \(6\)r3c2/);
assert.equal(sixDigitStep.doubleGuardianPreview.orangeAtoms.length, 72);
assert.equal(sixDigitStep.doubleGuardianPreview.guardianCells.join(), '14,19');
assert.equal(sixDigitStep.doubleGuardianPreview.countLabel, '4×2 or 4×4 or 4×6');
assert.equal(sixDigitStep.externalGuardAtoms.length, 6);
assert.equal(sixDigitStep.elim.items.map(item => item.cell + ':' + item.digit).join(), '14:8,19:1,19:3,19:5,19:8');
const extraSixDigitSeat = sixDigitGrid.map(values => [...values]);
extraSixDigitSeat[18].push(2);
const [sixLineOnly, extraSixReport] = doubleGuardianReport(extraSixDigitSeat);
assert.equal(extraSixReport, undefined);
assert.equal(sixLineOnly.doubleGuardian.sharedLineSeat, 14);
assert.equal(sixLineOnly.eliminations.map(({ cell, digit }) => cell + ':' + digit).join(), '14:8');
console.log('Six-digit Double Guardian passed ' + morphs.length + ' morphs, extra-seat, digit-specific Eureka and highlight checks.');

const sevenDigitExample = index.match(/id="sevenDigitDoubleGuardianExample"\s+data-example-puzzle="([^"]+)"/);
assert.ok(sevenDigitExample, 'Missing seven-digit Double Guardian example');
const parsedSevenDigit = context.StormDoku.parse729Data(sevenDigitExample[1]);
assert.ok(parsedSevenDigit?.valid && parsedSevenDigit.givenCells.length === 0);
const sevenDigitGrid = parsedSevenDigit.candidates;
const sevenDigitColumns = [1, 2, 3, 4, 5, 7, 8];
const sevenDigitCells = rows => rows.flatMap(row => sevenDigitColumns.map(col => (row - 1) * 9 + col - 1));
const sevenDigitCovers = new Map([[2, [4, 5, 6, 7, 8]], [4, [4, 5, 6, 8, 9]]]);
for (const { name, cell, digit } of morphs) {
  const candidates = [];
  sevenDigitGrid.forEach((marks, from) => { candidates[cell(from)] = marks.map(digit); });
  const [record, extra] = doubleGuardianReport(candidates);
  assert.ok(record, name);
  assert.equal(extra, undefined, name);
  assert.equal(record.size, 14, name);
  assert.equal(sortNumbers(record.cells), sortNumbers(sevenDigitCells([1, 2]).map(cell)), name);
  assert.equal(record.doubleGuardian.orangeCount, 5, name);
  assert.equal(record.eliminations.map(item => item.cell + ':' + item.digit).sort().join(),
    [cell(14) + ':' + digit(8), ...[1, 3, 5, 6, 7, 9].map(value => cell(19) + ':' + digit(value))].sort().join(), name);
  assert.equal(sortNumbers(record.doubleGuardian.branches.map(branch => branch.digit)),
    sortNumbers([...sevenDigitCovers.keys()].map(digit)), name);
  for (const [value, rows] of sevenDigitCovers) {
    const branch = record.doubleGuardian.branches.find(item => item.digit === digit(value));
    const orange = sevenDigitCells(rows).map(cell);
    assert.equal(sortNumbers(branch.orangeCells), sortNumbers(orange), name);
    assert.equal(branch.orangeAtoms.slice().sort().join(),
      orange.map(index => index + ':' + digit(value)).sort().join(), name);
    assert.equal(branch.lineSeats.join(), String(cell(14)), name);
    assert.equal(branch.secondSeats.join(), String(cell(19)), name);
  }
}
const [sevenDigitRecord] = doubleGuardianReport(sevenDigitGrid);
const sevenDigitStep = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(
  sevenDigitRecord, sevenDigitGrid, context.StormDoku);
assert.match(sevenDigitStep.desc, /fourteen-cell trade r12c1234578/);
assert.match(sevenDigitStep.desc, /each digit needs 7 copies in c1,c2,c3,c4,c5,c7,c8/);
assert.match(sevenDigitStep.desc, /omit 2 → 5×2 in orange r45678c1234578 & \(2\)r2c6 & \(2\)r3c2/);
assert.match(sevenDigitStep.desc, /omit 4 → 5×4 in orange r45689c1234578 & \(4\)r2c6 & \(4\)r3c2/);
assert.equal(sevenDigitStep.doubleGuardianPreview.orangeAtoms.length, 70);
assert.equal(sevenDigitStep.doubleGuardianPreview.guardianCells.join(), '14,19');
assert.equal(sevenDigitStep.doubleGuardianPreview.countLabel, '5×2 or 5×4');
assert.equal(sevenDigitStep.externalGuardAtoms.length, 4);
assert.equal(sevenDigitStep.elim.items.map(item => item.cell + ':' + item.digit).join(), '14:8,19:1,19:3,19:5,19:6,19:7,19:9');
const extraSevenDigitSeat = sevenDigitGrid.map(values => [...values]);
extraSevenDigitSeat[18].push(2);
const [sevenLineOnly, extraSevenReport] = doubleGuardianReport(extraSevenDigitSeat);
assert.equal(extraSevenReport, undefined);
assert.equal(sevenLineOnly.doubleGuardian.sharedLineSeat, 14);
assert.equal(sevenLineOnly.eliminations.map(({ cell, digit }) => cell + ':' + digit).join(), '14:8');
console.log('Seven-digit Double Guardian passed ' + morphs.length + ' morphs, extra-seat, digit-specific Eureka and highlight checks.');

const bandTradeExample = index.match(/id="bandTradeDoubleGuardianExample"\s+data-example-puzzle="([^"]+)"/);
assert.ok(bandTradeExample, 'Missing 17-cell Double Guardian example');
const parsedBandTrade = context.StormDoku.parse729Data(bandTradeExample[1]);
assert.ok(parsedBandTrade?.valid && parsedBandTrade.givenCells.length === 0);
const bandTradeGrid = parsedBandTrade.candidates;
const bandTradeCells = [27,29,30,31,32,33,34,35,41,43,45,47,48,49,51,52,53];
for (const { name, cell, digit } of morphs) {
  const candidates = [];
  bandTradeGrid.forEach((marks, from) => { candidates[cell(from)] = marks.map(digit); });
  const [record, extra] = doubleGuardianReport(candidates);
  assert.ok(record, name);
  assert.equal(extra, undefined, name);
  assert.equal(record.size, 17, name);
  assert.equal(sortNumbers(record.cells), sortNumbers(bandTradeCells.map(cell)), name);
  assert.equal(record.doubleGuardian.escape.cell, cell(27), name);
  assert.equal(record.doubleGuardian.escape.digit, digit(9), name);
  const removals = [cell(0) + ':' + digit(4), cell(28) + ':' + digit(9),
    cell(27) + ':' + digit(3), cell(27) + ':' + digit(7)].sort().join();
  assert.equal(record.eliminations.map(item => item.cell + ':' + item.digit).sort().join(), removals, name);
  assert.equal(record.doubleGuardian.branches.length, 2, name);
  for (const [omitted, orangeDigit, expectedOrange] of [[3, 7, [32, 45]], [7, 3, [35, 45]]]) {
    const branch = record.doubleGuardian.branches.find(item => item.digit === digit(omitted));
    assert.equal(branch.orangeDigit, digit(orangeDigit), name);
    assert.equal(sortNumbers(branch.orangeCells), sortNumbers(expectedOrange.map(cell)), name);
    assert.equal(sortNumbers([...branch.lineSeats, ...branch.secondSeats]), sortNumbers([0, 28].map(cell)), name);
  }
}
const [bandTradeRecord] = doubleGuardianReport(bandTradeGrid);
const bandTradeStep = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(
  bandTradeRecord, bandTradeGrid, context.StormDoku);
assert.match(bandTradeStep.desc, /r4c1 must take 9 to break the swap/);
assert.match(bandTradeStep.desc, /omit 3 → 2×7 and 0×3 in orange .*\(3\)r4c2 & \(3\)r1c1/);
assert.match(bandTradeStep.desc, /omit 7 → 2×3 and 0×7 in orange .*\(7\)r4c2 & \(7\)r1c1/);
assert.match(bandTradeStep.desc, /=> r4c1=9, .*r1c1<>4.*r4c2<>9/);
assert.equal(bandTradeStep.doubleGuardianPreview.escapeAtom, '27:9');
assert.equal(bandTradeStep.doubleGuardianPreview.guardianCells.join(), '28,0');
assert.equal(bandTradeStep.doubleGuardianPreview.orangeAtoms.slice().sort().join(), '32:7,35:3,45:3,45:7');
assert.equal(bandTradeStep.externalGuardAtoms.length, 4);
const extraBandSeat = bandTradeGrid.map(values => [...values]);
extraBandSeat[9].push(3);
assert.equal(doubleGuardianReport(extraBandSeat).length, 0);
const extraTradeEscape = bandTradeGrid.map(values => [...values]);
extraTradeEscape[32].push(9);
assert.equal(doubleGuardianReport(extraTradeEscape).length, 0);
console.log('17-cell Double Guardian passed ' + morphs.length + ' morphs, escape, extra-seat, Eureka and highlight checks.');

const nineDigitExample = index.match(/id="nineDigitDoubleGuardianExample"\s+data-example-puzzle="([^"]+)"/);
assert.ok(nineDigitExample, 'Missing nine-digit Double Guardian example');
const parsedNineDigit = context.StormDoku.parse729Data(nineDigitExample[1]);
assert.ok(parsedNineDigit?.valid && parsedNineDigit.givenCells.length === 0);
const nineDigitGrid = parsedNineDigit.candidates;
const nineDigitTrade = [1,2,6,7,9,10,11,12,15,16,17,18,19,20,21,24,25,26];
for (const { name, cell, digit } of morphs) {
  const candidates = [];
  nineDigitGrid.forEach((marks, from) => { candidates[cell(from)] = marks.map(digit); });
  const [record, extra] = doubleGuardianReport(candidates);
  assert.ok(record, name);
  assert.equal(extra, undefined, name);
  assert.equal(record.size, 18, name);
  assert.equal(record.digits.length, 9, name);
  assert.equal(sortNumbers(record.cells), sortNumbers(nineDigitTrade.map(cell)), name);
  assert.equal(record.doubleGuardian.escape.cell, cell(1), name);
  assert.equal(record.doubleGuardian.escape.digit, digit(4), name);
  const removals = [cell(0) + ':' + digit(4), cell(28) + ':' + digit(9),
    cell(1) + ':' + digit(1), cell(1) + ':' + digit(8)].sort().join();
  assert.equal(record.eliminations.map(item => item.cell + ':' + item.digit).sort().join(), removals, name);
  assert.equal(record.doubleGuardian.orangeCount, 2, name);
  assert.equal(record.doubleGuardian.branches.length, 2, name);
  for (const [omitted, retained, orange] of [[1, 8, [7, 10]], [8, 1, [6, 19]]]) {
    const branch = record.doubleGuardian.branches.find(item => item.digit === digit(omitted));
    assert.equal(branch.orangeDigit, digit(retained), name);
    assert.equal(sortNumbers(branch.orangeCells), sortNumbers(orange.map(cell)), name);
    assert.equal(sortNumbers([...branch.lineSeats, ...branch.secondSeats]), sortNumbers([0, 28].map(cell)), name);
  }
}

const [nineDigitRecord] = doubleGuardianReport(nineDigitGrid);
const nineDigitStep = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(
  nineDigitRecord, nineDigitGrid, context.StormDoku);
assert.match(nineDigitStep.desc, /18-cell trade/);
assert.match(nineDigitStep.desc, /r1c2 must take 4 to break the swap/);
assert.match(nineDigitStep.desc, /omit 1 → 2×8 and 0×1 in orange r1c8,r2c2 & \(1\)r1c1 & \(1\)r4c2/);
assert.match(nineDigitStep.desc, /omit 8 → 2×1 and 0×8 in orange r1c7,r3c2 & \(8\)r1c1 & \(8\)r4c2/);
assert.match(nineDigitStep.desc, /=> r1c2=4, r1c1<>4, r4c2<>9/);
assert.equal(nineDigitStep.doubleGuardianPreview.escapeAtom, '1:4');
assert.equal(nineDigitStep.doubleGuardianPreview.guardianCells.join(), '0,28');
assert.equal(nineDigitStep.doubleGuardianPreview.orangeAtoms.slice().sort().join(), '10:8,19:1,6:1,7:8');
assert.equal(nineDigitStep.doubleGuardianPreview.countLabel, '2×8 or 2×1');
assert.equal(nineDigitStep.externalGuardAtoms.slice().sort().join(), '0:1,0:8,28:1,28:8');

const extraNineDigitSeat = nineDigitGrid.map(values => [...values]);
extraNineDigitSeat[37].push(1);
assert.equal(doubleGuardianReport(extraNineDigitSeat).length, 0);
console.log('Nine-digit Double Guardian passed ' + morphs.length + ' morphs, escape, extra-seat, Eureka and highlight checks.');

const core = context.StormDoku;
const nineDigitGivens = Array.from(
  '000256009000013000000078000302604057060527318750139246204361875671895423035742691', Number);
const fromGivens = core.allCandidates(nineDigitGivens);
const preparation = [
  { kind: 'claiming', sector: 0, digit: 4, box: 0 },
  { kind: 'hidden', sector: 2, cells: [20, 25], digits: [3, 6] },
  { kind: 'naked', sector: 11, cells: [38, 47], digits: [8, 9] },
  { kind: 'naked', sector: 21, cells: [28, 38, 47], digits: [1, 8, 9] },
  { kind: 'claiming', sector: 9, digit: 9, box: 0 },
  { kind: 'hidden', sector: 9, cells: [9, 18], digits: [5, 9] },
];
assert.equal(core.countSolutionsDlx(nineDigitGivens, 2), 1);
for (const { kind, sector, cells, digits, digit, box } of preparation) {
  // The exploratory surplus-mark route may already see the wider trade in
  // the raw candidate state; this pre-Basics guard is only asserting that no
  // ordinary Double Guardian certificate is available yet.
  assert.equal(doubleGuardianReport(fromGivens, nineDigitGivens)
    .filter(item => !item.doubleGuardian?.surplus).length, 0);
  const unit = core.UNITS[sector];
  let items;
  if (kind === 'claiming') {
    const report = core.findBoxLineReports(fromGivens).find(step =>
      step.tech === 'claiming' && step.digits[0] === digit && step.cover.indices[0] === box
      && step.base.type === (sector < 9 ? 'row' : 'col') && step.base.indices[0] === sector % 9);
    assert.ok(report, 'Expected a claiming BLR');
    items = report.elim.items;
  } else if (kind === 'hidden') {
    const report = core.findGenericSubsetReports(fromGivens, { kind, minSize: digits.length, maxSize: digits.length })
      .find(step => step.sector === sector && sortNumbers(step.cells) === cells.join()
        && sortNumbers(step.digits) === digits.join());
    assert.ok(report, 'Expected a hidden pair');
    items = report.removals;
  } else {
    // These reservations include singleton cells. Keep the singles
    // unfilled so the guardian candidates survive to the next search.
    assert.ok(cells.every(cell => unit.includes(cell) && fromGivens[cell].length));
    assert.equal(sortNumbers(new Set(cells.flatMap(cell => fromGivens[cell]))), digits.join());
    assert.equal(digits.length, cells.length);
    items = unit.filter(cell => !cells.includes(cell)).flatMap(cell =>
      fromGivens[cell].filter(mark => digits.includes(mark)).map(mark => ({ cell, digit: mark })));
  }
  assert.ok(core.applyEliminations(fromGivens, { items }).length);
}

const reached = doubleGuardianReport(fromGivens, nineDigitGivens);
assert.equal(reached.length, 1);
assert.equal(reached[0].size, 18);
assert.equal(reached[0].doubleGuardian.escape.cell, 1);
assert.equal(reached[0].doubleGuardian.escape.digit, 4);
assert.equal(reached[0].eliminations.map(({ cell, digit }) => cell + ':' + digit).sort().join(), '0:4,1:1,1:8,28:9');
for (const { cell, digit } of reached[0].eliminations) {
  const forced = [...nineDigitGivens];
  forced[cell] = digit;
  assert.equal(core.countSolutionsDlx(forced, 1), 0);
}
console.log('Nine-digit Double Guardian reached from unique givens through six ordinary deductions.');

const nineteenCellExample = index.match(/id="nineteenCellDoubleGuardianExample"\s+data-example-puzzle="([^"]+)"/);
assert.ok(nineteenCellExample, 'Missing 19-cell Double Guardian example');
const parsedNineteenCell = core.parse729Data(nineteenCellExample[1]);
assert.ok(parsedNineteenCell?.valid && parsedNineteenCell.givenCells.length === 0);
const nineteenCellGrid = parsedNineteenCell.candidates;
const nineteenTradeCells = [0, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 17, 20, 23, 24, 25];
const nineteenEliminations = [[1, 9], [2, 2], [2, 8], [38, 9]];
for (const { name, cell, digit } of morphs) {
  const candidates = [];
  nineteenCellGrid.forEach((marks, from) => { candidates[cell(from)] = marks.map(digit); });
  const reports = doubleGuardianReport(candidates);
  assert.equal(reports.length, 1, name);
  const [record] = reports;
  assert.equal(record.size, 19, name);
  assert.equal(sortNumbers(record.digits), sortNumbers([1, 2, 3, 4, 5, 6, 7, 8].map(digit)), name);
  assert.equal(sortNumbers(record.cells), sortNumbers(nineteenTradeCells.map(cell)), name);
  const { escape, orangeCount, branches } = record.doubleGuardian;
  assert.equal(escape.cell, cell(2), name);
  assert.equal(escape.digit, digit(9), name);
  assert.equal(orangeCount, 2, name);
  assert.equal(branches.length, 2, name);
  for (const [omitted, retained, seats] of [[2, 8, [3, 20]], [8, 2, [3, 11]]]) {
    const branch = branches.find(item => item.digit === digit(omitted));
    assert.equal(branch.orangeDigit, digit(retained), name);
    assert.equal(sortNumbers(branch.orangeCells), sortNumbers(seats.map(cell)), name);
    assert.equal(sortNumbers([...branch.lineSeats, ...branch.secondSeats]), sortNumbers([1, 38].map(cell)), name);
  }
  assert.equal(record.eliminations.map(item => item.cell + ':' + item.digit).sort().join(),
    nineteenEliminations.map(([seat, value]) => cell(seat) + ':' + digit(value)).sort().join(), name);
}

const [nineteenCellRecord] = doubleGuardianReport(nineteenCellGrid);
const nineteenCellStep = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(
  nineteenCellRecord, nineteenCellGrid, core);
assert.match(nineteenCellStep.desc, /19-cell trade/);
assert.match(nineteenCellStep.desc, /omit 2 → 2×8 and 0×2 in orange .*\(2\)r1c2 & \(2\)r5c3/);
assert.match(nineteenCellStep.desc, /omit 8 → 2×2 and 0×8 in orange .*\(8\)r1c2 & \(8\)r5c3/);
assert.match(nineteenCellStep.desc, /=> r1c3=9, r1c2<>9, r5c3<>9/);
assert.equal(nineteenCellStep.doubleGuardianPreview.escapeAtom, '2:9');
assert.equal(nineteenCellStep.doubleGuardianPreview.guardianCells.join(), '1,38');
assert.equal(nineteenCellStep.doubleGuardianPreview.orangeAtoms.slice().sort().join(), '11:2,20:8,3:2,3:8');
assert.equal(nineteenCellStep.doubleGuardianPreview.countLabel, '2×8 or 2×2');
assert.equal(nineteenCellStep.externalGuardAtoms.slice().sort().join(), '1:2,1:8,38:2,38:8');
assert.equal(nineteenCellStep.elim.items.map(({ cell, digit }) => cell + ':' + digit).sort().join(), '1:9,2:2,2:8,38:9');

const alternateGuardianSeat = nineteenCellGrid.map(values => [...values]);
alternateGuardianSeat[47].push(2);
assert.equal(doubleGuardianReport(alternateGuardianSeat).length, 0);

const nineteenCellGivens = Array.from(
  '000000000070000090130690002015368479360470105407152638701536984843921567956784213', Number);
assert.equal(core.countSolutionsDlx(nineteenCellGivens, 2), 1);
const nineteenCellUniqueMarks = core.allCandidates(nineteenCellGivens)
  .map((marks, cell) => marks.filter(digit => nineteenCellGrid[cell].includes(digit)));
const uniqueNineteen = doubleGuardianReport(nineteenCellUniqueMarks, nineteenCellGivens);
assert.equal(uniqueNineteen.length, 1);
assert.equal(uniqueNineteen[0].size, 19);
assert.equal(uniqueNineteen[0].eliminations.map(({ cell, digit }) => cell + ':' + digit).sort().join(), '1:9,2:2,2:8,38:9');
for (const [cell, digit] of nineteenEliminations) {
  const forced = [...nineteenCellGivens];
  forced[cell] = digit;
  assert.equal(core.countSolutionsDlx(forced, 1), 0);
}
console.log('19-cell Double Guardian passed ' + morphs.length + ' morphs, unique-grid, extra-seat, Eureka and highlight checks.');

const twentyCellExample = index.match(/id="twentyCellDoubleGuardianExample"\s+data-example-puzzle="([^"]+)"/);
assert.ok(twentyCellExample, 'Missing 20-cell Double Guardian example');
const parsedTwentyCell = core.parse729Data(twentyCellExample[1]);
assert.ok(parsedTwentyCell?.valid && parsedTwentyCell.givenCells.length === 0);
const twentyCellGrid = parsedTwentyCell.candidates;
const twentyTradeCells = [2, 4, 5, 6, 8, 10, 11, 12, 13, 15, 16, 17, 19, 20, 21, 22, 23, 24, 25, 26];
const twentyEliminations = [[3, 3], [4, 5], [4, 6], [40, 3]];
for (const { name, cell, digit } of morphs) {
  const candidates = [];
  twentyCellGrid.forEach((marks, from) => { candidates[cell(from)] = marks.map(digit); });
  const reports = doubleGuardianReport(candidates);
  assert.equal(reports.length, 1, name);
  const [record] = reports;
  assert.equal(record.size, 20, name);
  assert.equal(sortNumbers(record.digits), sortNumbers([1, 2, 3, 4, 5, 6, 7, 8].map(digit)), name);
  assert.equal(sortNumbers(record.cells), sortNumbers(twentyTradeCells.map(cell)), name);
  const { escape, orangeCount, branches } = record.doubleGuardian;
  assert.equal(escape.cell, cell(4), name);
  assert.equal(escape.digit, digit(3), name);
  assert.ok(record.digits.includes(escape.digit), name);
  assert.equal(orangeCount, 2, name);
  assert.equal(branches.length, 2, name);
  for (const [omitted, retained, seats] of [[5, 6, [8, 13]], [6, 5, [6, 22]]]) {
    const branch = branches.find(item => item.digit === digit(omitted));
    assert.equal(branch.orangeDigit, digit(retained), name);
    assert.equal(sortNumbers(branch.orangeCells), sortNumbers(seats.map(cell)), name);
    assert.equal(sortNumbers([...branch.lineSeats, ...branch.secondSeats]), sortNumbers([3, 40].map(cell)), name);
  }
  assert.equal(record.eliminations.map(item => item.cell + ':' + item.digit).sort().join(),
    twentyEliminations.map(([seat, value]) => cell(seat) + ':' + digit(value)).sort().join(), name);
}

const [twentyCellRecord] = doubleGuardianReport(twentyCellGrid);
const twentyCellStep = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(
  twentyCellRecord, twentyCellGrid, core);
assert.match(twentyCellStep.desc, /20-cell trade/);
assert.match(twentyCellStep.desc, /omit 5 → 2×6 and 0×5 in orange .*\(5\)r1c4 & \(5\)r5c5/);
assert.match(twentyCellStep.desc, /omit 6 → 2×5 and 0×6 in orange .*\(6\)r1c4 & \(6\)r5c5/);
assert.match(twentyCellStep.desc, /=> r1c5=3, r1c4<>3, r5c5<>3/);
assert.equal(twentyCellStep.doubleGuardianPreview.escapeAtom, '4:3');
assert.equal(twentyCellStep.doubleGuardianPreview.guardianCells.join(), '3,40');
assert.equal(twentyCellStep.doubleGuardianPreview.orangeAtoms.slice().sort().join(), '13:6,22:5,6:5,8:6');
assert.equal(twentyCellStep.doubleGuardianPreview.countLabel, '2×6 or 2×5');
assert.equal(twentyCellStep.externalGuardAtoms.slice().sort().join(), '3:5,3:6,40:5,40:6');
assert.equal(twentyCellStep.elim.items.map(({ cell, digit }) => cell + ':' + digit).sort().join(), '3:3,40:3,4:5,4:6');

const extraTwentyCellSeat = twentyCellGrid.map(values => [...values]);
extraTwentyCellSeat[31].push(5);
assert.equal(doubleGuardianReport(extraTwentyCellSeat).length, 0);

const twentyCellGivens = Array.from(
  '240000090500009000900000000482710965009804217671920384723146859194078623865092741', Number);
assert.equal(core.countSolutionsDlx(twentyCellGivens, 2), 1);
const twentyCellUniqueMarks = core.allCandidates(twentyCellGivens)
  .map((marks, cell) => marks.filter(digit => twentyCellGrid[cell].includes(digit)));
const uniqueTwenty = doubleGuardianReport(twentyCellUniqueMarks, twentyCellGivens);
assert.equal(uniqueTwenty.length, 1);
assert.equal(uniqueTwenty[0].size, 20);
assert.equal(uniqueTwenty[0].eliminations.map(({ cell, digit }) => cell + ':' + digit).sort().join(), '3:3,40:3,4:5,4:6');
for (const [cell, digit] of twentyEliminations) {
  const forced = [...twentyCellGivens];
  forced[cell] = digit;
  assert.equal(core.countSolutionsDlx(forced, 1), 0);
}
console.log('20-cell Double Guardian passed ' + morphs.length + ' morphs, unique-grid, extra-seat, Eureka and highlight checks.');

const twentyOneCellExample = index.match(/id="twentyOneCellDoubleGuardianExample"\s+data-example-puzzle="([^"]+)"/);
assert.ok(twentyOneCellExample, 'Missing 21-cell Double Guardian example');
const parsedTwentyOneCell = core.parse729Data(twentyOneCellExample[1]);
assert.ok(parsedTwentyOneCell?.valid && parsedTwentyOneCell.givenCells.length === 0);
const twentyOneCellGrid = parsedTwentyOneCell.candidates;
const twentyOneTradeCells = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 13, 14, 16, 17, 20, 21, 22, 23, 24, 25, 26];
const twentyOneEliminations = [[0, 7], [1, 3], [1, 6], [64, 7]];
for (const { name, cell, digit } of morphs) {
  const candidates = [];
  twentyOneCellGrid.forEach((marks, from) => { candidates[cell(from)] = marks.map(digit); });
  const reports = doubleGuardianReport(candidates);
  assert.equal(reports.length, 1, name);
  const [record] = reports;
  assert.equal(record.size, 21, name);
  assert.equal(record.digits.length, 9, name);
  assert.equal(sortNumbers(record.cells), sortNumbers(twentyOneTradeCells.map(cell)), name);
  const { escape, orangeCount, branches } = record.doubleGuardian;
  assert.equal(escape.cell, cell(1), name);
  assert.equal(escape.digit, digit(7), name);
  assert.equal(orangeCount, 2, name);
  assert.equal(branches.length, 2, name);
  for (const [omitted, retained] of [[3, 6], [6, 3]]) {
    const branch = branches.find(item => item.digit === digit(omitted));
    assert.equal(branch.orangeDigit, digit(retained), name);
    assert.equal(sortNumbers(branch.orangeCells), sortNumbers([6, 10].map(cell)), name);
    assert.equal(sortNumbers([...branch.lineSeats, ...branch.secondSeats]), sortNumbers([0, 64].map(cell)), name);
  }
  assert.equal(record.eliminations.map(item => item.cell + ':' + item.digit).sort().join(),
    twentyOneEliminations.map(([seat, value]) => cell(seat) + ':' + digit(value)).sort().join(), name);
}

const [twentyOneCellRecord] = doubleGuardianReport(twentyOneCellGrid);
const twentyOneCellStep = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(
  twentyOneCellRecord, twentyOneCellGrid, core);
assert.match(twentyOneCellStep.desc, /21-cell trade/);
assert.match(twentyOneCellStep.desc, /omit 3 → 2×6 and 0×3 in orange .*\(3\)r1c1 & \(3\)r8c2/);
assert.match(twentyOneCellStep.desc, /omit 6 → 2×3 and 0×6 in orange .*\(6\)r1c1 & \(6\)r8c2/);
assert.match(twentyOneCellStep.desc, /=> r1c2=7, r1c1<>7, r8c2<>7/);
assert.equal(twentyOneCellStep.doubleGuardianPreview.escapeAtom, '1:7');
assert.equal(twentyOneCellStep.doubleGuardianPreview.guardianCells.join(), '0,64');
assert.equal(twentyOneCellStep.doubleGuardianPreview.orangeAtoms.slice().sort().join(), '10:3,10:6,6:3,6:6');
assert.equal(twentyOneCellStep.doubleGuardianPreview.countLabel, '2×6 or 2×3');
assert.equal(twentyOneCellStep.externalGuardAtoms.slice().sort().join(), '0:3,0:6,64:3,64:6');
assert.equal(twentyOneCellStep.elim.items.map(({ cell, digit }) => cell + ':' + digit).sort().join(), '0:7,1:3,1:6,64:7');

const extraTwentyOneCellSeat = twentyOneCellGrid.map(values => [...values]);
extraTwentyOneCellSeat[28].push(3);
assert.equal(doubleGuardianReport(extraTwentyOneCellSeat).length, 0);

const twentyOneCellGivens = Array.from(
  '000000000809000400120000000213458967047291583958376142482139756500840219091625834', Number);
assert.equal(core.countSolutionsDlx(twentyOneCellGivens, 2), 1);
const twentyOneCellUniqueMarks = core.allCandidates(twentyOneCellGivens)
  .map((marks, cell) => marks.filter(digit => twentyOneCellGrid[cell].includes(digit)));
const uniqueTwentyOne = doubleGuardianReport(twentyOneCellUniqueMarks, twentyOneCellGivens);
assert.equal(uniqueTwentyOne.length, 1);
assert.equal(uniqueTwentyOne[0].size, 21);
assert.equal(uniqueTwentyOne[0].eliminations.map(({ cell, digit }) => cell + ':' + digit).sort().join(), '0:7,1:3,1:6,64:7');
for (const [cell, digit] of twentyOneEliminations) {
  const forced = [...twentyOneCellGivens];
  forced[cell] = digit;
  assert.equal(core.countSolutionsDlx(forced, 1), 0);
}
console.log('21-cell Double Guardian passed ' + morphs.length + ' morphs, unique-grid, extra-seat, Eureka and highlight checks.');

const twentyTwoCellExample = index.match(/id="twentyTwoCellDoubleGuardianExample"\s+data-example-puzzle="([^"]+)"/);
assert.ok(twentyTwoCellExample, 'Missing 22-cell Double Guardian example');
const parsedTwentyTwoCell = core.parse729Data(twentyTwoCellExample[1]);
assert.ok(parsedTwentyTwoCell?.valid && parsedTwentyTwoCell.givenCells.length === 0);
const twentyTwoCellGrid = parsedTwentyTwoCell.candidates;
const twentyTwoTradeCells = [1, 2, 3, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26];
const twentyTwoEliminations = [[0, 6], [1, 1], [1, 7], [46, 6]];
for (const { name, cell, digit } of morphs) {
  const candidates = [];
  twentyTwoCellGrid.forEach((marks, from) => { candidates[cell(from)] = marks.map(digit); });
  const reports = doubleGuardianReport(candidates);
  assert.equal(reports.length, 1, name);
  const [record] = reports;
  assert.equal(record.size, 22, name);
  assert.equal(record.digits.length, 9, name);
  assert.equal(sortNumbers(record.cells), sortNumbers(twentyTwoTradeCells.map(cell)), name);
  const { escape, orangeCount, branches } = record.doubleGuardian;
  assert.equal(escape.cell, cell(1), name);
  assert.equal(escape.digit, digit(6), name);
  assert.equal(orangeCount, 2, name);
  assert.equal(branches.length, 2, name);
  for (const [omitted, retained, orange] of [[1, 7, [5, 10]], [7, 1, [7, 10]]]) {
    const branch = branches.find(item => item.digit === digit(omitted));
    assert.equal(branch.orangeDigit, digit(retained), name);
    assert.equal(sortNumbers(branch.orangeCells), sortNumbers(orange.map(cell)), name);
    assert.equal(sortNumbers([...branch.lineSeats, ...branch.secondSeats]), sortNumbers([0, 46].map(cell)), name);
  }
  assert.equal(record.eliminations.map(item => item.cell + ':' + item.digit).sort().join(),
    twentyTwoEliminations.map(([seat, value]) => cell(seat) + ':' + digit(value)).sort().join(), name);
}

const [twentyTwoCellRecord] = doubleGuardianReport(twentyTwoCellGrid);
const twentyTwoCellStep = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(
  twentyTwoCellRecord, twentyTwoCellGrid, core);
assert.match(twentyTwoCellStep.desc, /22-cell trade/);
assert.match(twentyTwoCellStep.desc, /omit 1 → 2×7 and 0×1 in orange .*\(1\)r1c1 & \(1\)r6c2/);
assert.match(twentyTwoCellStep.desc, /omit 7 → 2×1 and 0×7 in orange .*\(7\)r1c1 & \(7\)r6c2/);
assert.match(twentyTwoCellStep.desc, /=> r1c2=6, r1c1<>6, r6c2<>6/);
assert.equal(twentyTwoCellStep.doubleGuardianPreview.escapeAtom, '1:6');
assert.equal(twentyTwoCellStep.doubleGuardianPreview.guardianCells.join(), '0,46');
assert.equal(twentyTwoCellStep.doubleGuardianPreview.orangeAtoms.slice().sort().join(), '10:1,10:7,5:7,7:1');
assert.equal(twentyTwoCellStep.doubleGuardianPreview.countLabel, '2×7 or 2×1');
assert.equal(twentyTwoCellStep.externalGuardAtoms.slice().sort().join(), '0:1,0:7,46:1,46:7');
assert.equal(twentyTwoCellStep.elim.items.map(({ cell, digit }) => cell + ':' + digit).sort().join(), '0:6,1:1,1:7,46:6');

const extraTwentyTwoCellSeat = twentyTwoCellGrid.map(values => [...values]);
extraTwentyTwoCellSeat[28].push(1);
assert.equal(doubleGuardianReport(extraTwentyTwoCellSeat).length, 0);

const twentyTwoCellGivens = Array.from(
  '000020300000000000059000000023641859845792136900835204482153967537986421091274583', Number);
assert.equal(core.countSolutionsDlx(twentyTwoCellGivens, 2), 1);
const twentyTwoCellUniqueMarks = core.allCandidates(twentyTwoCellGivens)
  .map((marks, cell) => marks.filter(digit => twentyTwoCellGrid[cell].includes(digit)));
const uniqueTwentyTwo = doubleGuardianReport(twentyTwoCellUniqueMarks, twentyTwoCellGivens);
assert.equal(uniqueTwentyTwo.length, 1);
assert.equal(uniqueTwentyTwo[0].size, 22);
assert.equal(uniqueTwentyTwo[0].eliminations.map(({ cell, digit }) => cell + ':' + digit).sort().join(), '0:6,1:1,1:7,46:6');
for (const [cell, digit] of twentyTwoEliminations) {
  const forced = [...twentyTwoCellGivens];
  forced[cell] = digit;
  assert.equal(core.countSolutionsDlx(forced, 1), 0);
}
console.log('22-cell Double Guardian passed ' + morphs.length + ' morphs, unique-grid, extra-seat, Eureka and highlight checks.');

const twentyThreeCellExample = index.match(/id="twentyThreeCellDoubleGuardianExample"\s+data-example-puzzle="([^"]+)"/);
assert.ok(twentyThreeCellExample, 'Missing 23-cell Double Guardian example');
const parsedTwentyThreeCell = core.parse729Data(twentyThreeCellExample[1]);
assert.ok(parsedTwentyThreeCell?.valid && parsedTwentyThreeCell.givenCells.length === 0);
const twentyThreeCellGrid = parsedTwentyThreeCell.candidates;
const twentyThreeTradeCells = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 20, 21, 22, 24, 25, 26];
const twentyThreeEliminations = [[4, 5], [4, 8], [5, 7], [67, 7]];
for (const { name, cell, digit } of morphs) {
  const candidates = [];
  twentyThreeCellGrid.forEach((marks, from) => { candidates[cell(from)] = marks.map(digit); });
  const reports = doubleGuardianReport(candidates);
  assert.equal(reports.length, 1, name);
  const [record] = reports;
  assert.equal(record.size, 23, name);
  assert.equal(record.digits.length, 9, name);
  assert.equal(sortNumbers(record.cells), sortNumbers(twentyThreeTradeCells.map(cell)), name);
  const { escape, orangeCount, branches } = record.doubleGuardian;
  assert.equal(escape.cell, cell(4), name);
  assert.equal(escape.digit, digit(7), name);
  assert.equal(orangeCount, 2, name);
  assert.equal(branches.length, 2, name);
  for (const [omitted, retained, orange] of [[5, 8, [2, 22]], [8, 5, [6, 13]]]) {
    const branch = branches.find(item => item.digit === digit(omitted));
    assert.equal(branch.orangeDigit, digit(retained), name);
    assert.equal(sortNumbers(branch.orangeCells), sortNumbers(orange.map(cell)), name);
    assert.equal(sortNumbers([...branch.lineSeats, ...branch.secondSeats]), sortNumbers([5, 67].map(cell)), name);
  }
  assert.equal(record.eliminations.map(item => item.cell + ':' + item.digit).sort().join(),
    twentyThreeEliminations.map(([seat, value]) => cell(seat) + ':' + digit(value)).sort().join(), name);
}

const [twentyThreeCellRecord] = doubleGuardianReport(twentyThreeCellGrid);
const twentyThreeCellStep = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(
  twentyThreeCellRecord, twentyThreeCellGrid, core);
assert.match(twentyThreeCellStep.desc, /23-cell trade/);
assert.match(twentyThreeCellStep.desc, /omit 5 → 2×8 and 0×5 in orange .*\(5\)r1c6 & \(5\)r8c5/);
assert.match(twentyThreeCellStep.desc, /omit 8 → 2×5 and 0×8 in orange .*\(8\)r1c6 & \(8\)r8c5/);
assert.match(twentyThreeCellStep.desc, /=> r1c5=7, r1c6<>7, r8c5<>7/);
assert.equal(twentyThreeCellStep.doubleGuardianPreview.escapeAtom, '4:7');
assert.equal(twentyThreeCellStep.doubleGuardianPreview.guardianCells.join(), '5,67');
assert.equal(twentyThreeCellStep.doubleGuardianPreview.orangeAtoms.slice().sort().join(), '13:5,22:8,2:8,6:5');
assert.equal(twentyThreeCellStep.doubleGuardianPreview.countLabel, '2×8 or 2×5');
assert.equal(twentyThreeCellStep.externalGuardAtoms.slice().sort().join(), '5:5,5:8,67:5,67:8');
assert.equal(twentyThreeCellStep.elim.items.map(({ cell, digit }) => cell + ':' + digit).sort().join(), '4:5,4:8,5:7,67:7');

const extraTwentyThreeCellSeat = twentyThreeCellGrid.map(values => [...values]);
extraTwentyThreeCellSeat[31].push(5);
assert.equal(doubleGuardianReport(extraTwentyThreeCellSeat).length, 0);
console.log('23-cell Double Guardian passed ' + morphs.length + ' morphs, extra-seat, Eureka and highlight checks.');

const largerBandTrades = [
  { size: 24, digits: 9, escape: [0, 3], guardians: [2, 27], branches: [[2, 4, [7, 9]], [4, 2, [8, 9]]] },
  { size: 25, digits: 9, escape: [0, 4], guardians: [1, 27], branches: [[2, 5, [4, 9]], [5, 2, [3, 18]]] },
  { size: 26, digits: 7, escape: [0, 7], guardians: [6, 18], branches: [[2, 3, [3, 9]], [3, 2, [7, 27]]] },
  { size: 27, digits: 8, escape: [0, 1], guardians: [6, 18], branches: [[2, 3, [3, 9]], [3, 2, [7, 27]]] },
  { size: 28, digits: 8, escape: [0, 5], guardians: [1, 45], branches: [[1, 3, [2, 27]], [3, 1, [5, 18]]] },
  { size: 29, digits: 8, escape: [1, 3], guardians: [0, 46], branches: [[5, 7, [4, 10]], [7, 5, [6, 28]]] },
];
for (const { size, digits, escape: [escapeCell, escapeDigit], guardians, branches } of largerBandTrades) {
  const pattern = new RegExp(`id="doubleGuardian${size}CellExample"\\s+data-example-puzzle="([^"]+)"`);
  const example = index.match(pattern);
  assert.ok(example, `Missing ${size}-cell example`);
  const parsed = core.parse729Data(example[1]);
  assert.ok(parsed?.valid && parsed.givenCells.length === 0, size);
  const tradeCells = parsed.candidates.flatMap((marks, cell) => marks.length === 2 || cell === escapeCell ? [cell] : []);
  assert.equal(tradeCells.length, size);
  const eliminations = [...branches.map(([omitted]) => [escapeCell, omitted]),
    ...guardians.map(cell => [cell, escapeDigit])];
  const guardianAtoms = branches.flatMap(([omitted]) => guardians.map(cell => cell + ':' + omitted)).sort().join();
  const orangeAtoms = branches.flatMap(([, retained, seats]) => seats.map(cell => cell + ':' + retained)).sort().join();
  const eurekaResult = `${core.cellName(escapeCell)}=${escapeDigit}, ${core.formatRemovals(
    guardians.map(cell => ({ cell, digit: escapeDigit })))}`;
  for (const { name, cell, digit } of morphs) {
    const candidates = [];
    parsed.candidates.forEach((marks, from) => { candidates[cell(from)] = marks.map(digit); });
    const reports = doubleGuardianReport(candidates).filter(record => record.size >= 24);
    const label = `${size}-cell trade, ${name}`;
    assert.equal(reports.length, 1, label);
    const [record] = reports;
    assert.equal(record.size, size, label);
    assert.equal(record.digits.length, digits, label);
    assert.equal(sortNumbers(record.cells), sortNumbers(tradeCells.map(cell)), label);
    assert.equal(record.doubleGuardian.escape.cell, cell(escapeCell), label);
    assert.equal(record.doubleGuardian.escape.digit, digit(escapeDigit), label);
    assert.equal(record.doubleGuardian.orangeCount, 2, label);
    assert.equal(record.doubleGuardian.branches.length, 2, label);
    for (const [omitted, retained, seats] of branches) {
      const branch = record.doubleGuardian.branches.find(item => item.digit === digit(omitted));
      assert.equal(branch.orangeDigit, digit(retained), label);
      assert.equal(sortNumbers(branch.orangeCells), sortNumbers(seats.map(cell)), label);
      assert.equal(sortNumbers([...branch.lineSeats, ...branch.secondSeats]), sortNumbers(guardians.map(cell)), label);
    }
    assert.equal(record.eliminations.map(item => item.cell + ':' + item.digit).sort().join(),
      eliminations.map(([seat, value]) => cell(seat) + ':' + digit(value)).sort().join(), label);
  }

  const record = doubleGuardianReport(parsed.candidates).find(record => record.size === size);
  const step = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(record, parsed.candidates, core);
  assert.ok(step.desc.includes(`${size}-cell trade`), size);
  assert.ok(step.desc.endsWith(`=> ${eurekaResult}`), size);
  for (const [omitted, retained, seats] of branches) {
    assert.ok(step.desc.includes(`omit ${omitted} → 2×${retained} and 0×${omitted} in orange ${core.cellGroupName(seats)}`), size);
    assert.ok(guardians.every(cell => step.desc.includes(`(${omitted})${core.cellName(cell)}`)), size);
  }
  assert.equal(step.doubleGuardianPreview.escapeAtom, `${escapeCell}:${escapeDigit}`, size);
  assert.equal(sortNumbers(step.doubleGuardianPreview.guardianCells), sortNumbers(guardians), size);
  assert.equal(step.doubleGuardianPreview.orangeAtoms.slice().sort().join(), orangeAtoms, size);
  assert.equal(step.externalGuardAtoms.slice().sort().join(), guardianAtoms, size);
  assert.equal(step.elim.items.map(({ cell, digit }) => cell + ':' + digit).sort().join(),
    eliminations.map(pair => pair.join(':')).sort().join(), size);
  console.log(`${size}-cell Double Guardian passed ${morphs.length} morphs, Eureka and highlight checks.`);
}

const fullBoardCatalogue = fs.readFileSync(require.resolve('../docs/DOUBLE-GUARDIAN-FOLLOW-UP.md'), 'utf8');
const fullBoardSection = fullBoardCatalogue.split('### 79 cells')[1];
const fullBoardBlocks = [...fullBoardSection.matchAll(/```text\s+([\s\S]*?)```/g)];
const fullBoard = core.parse729Data(fullBoardBlocks[1][1].trim().replace(/\s+/g, ' '));
assert.ok(fullBoard?.valid && fullBoard.givenCells.length === 0);
for (const transform of [identity, transpose]) {
  const candidates = [];
  fullBoard.candidates.forEach((marks, cell) => { candidates[transform(cell)] = marks; });
  const records = doubleGuardianReport(candidates).filter(record => record.size === 79);
  assert.equal(records.length, 1);
  const [record] = records;
  assert.equal(record.doubleGuardian.escape.cell, transform(0));
  assert.equal(record.doubleGuardian.escape.digit, 6);
  assert.equal(sortNumbers(record.cells), sortNumbers(Array.from({ length: 81 }, (_, i) => i)
    .filter(cell => cell !== 1 && cell !== 72).map(transform)));
  assert.equal(record.eliminations.map(({ cell, digit }) => `${cell}:${digit}`).sort().join(),
    [[0, 3], [0, 8], [1, 6], [72, 6]].map(([cell, digit]) => `${transform(cell)}:${digit}`).sort().join());
  for (const [omitted, retained, orange] of [[3, 8, [3, 36]], [8, 3, [7, 63]]]) {
    const branch = record.doubleGuardian.branches.find(item => item.digit === omitted);
    assert.equal(branch.orangeDigit, retained);
    assert.equal(sortNumbers(branch.orangeCells), sortNumbers(orange.map(transform)));
    assert.equal(sortNumbers([...branch.lineSeats, ...branch.secondSeats]), sortNumbers([1, 72].map(transform)));
  }
}
const fullBoardRecord = doubleGuardianReport(fullBoard.candidates).find(record => record.size === 79);
const fullBoardStep = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(fullBoardRecord, fullBoard.candidates, core);
assert.match(fullBoardStep.desc, /79-cell trade.*omit 3 → 2×8.*omit 8 → 2×3.*=> r1c1=6, r1c2<>6, r9c1<>6$/);
console.log('79-cell Double Guardian passed original and transposed worker checks, both orange/red branches, and Eureka formatting.');

const doubleDouble = core.parse729Data(`
12 489 3789 12 3579 359 49 6 578
123 2458 167 39 268 2678 12 357 479
2579 2569 567 123 56789 4 12 359 578
589 2589 4 2368 37 237 6789 589 1
67 167 78 4589 1489 189 3 2 4579
2379 1238 3579 2456 279 189 459 578 469
13458 3689 123 7 4569 1268 568 18 2569
15679 5789 1568 2389 1235 1258 56789 4 259
1469 567 2589 249 146 159 68 17 3
`);
assert.ok(doubleDouble?.valid);
assert.equal(doubleDouble.givenCells.length, 9);
function doubleDoubleReport(candidateGrid, grid = doubleDouble.grid) {
  response = null;
  context.self.onmessage({ data: { id: 3, type: 'uniqueness-double-double', payload: { candidateGrid, grid } } });
  assert.ok(response?.result, response?.error);
  return response.result.results;
}
for (const mapCell of [identity, transpose]) {
  const candidates = [], grid = [];
  doubleDouble.candidates.forEach((marks, cell) => {
    candidates[mapCell(cell)] = marks;
    grid[mapCell(cell)] = doubleDouble.grid[cell];
  });
  const [record, extra] = doubleDoubleReport(candidates, grid);
  assert.ok(record);
  assert.equal(extra, undefined);
  assert.equal(record.doubleDouble.pivot, mapCell(12));
  assert.equal(sortNumbers(record.doubleDouble.escapes), sortNumbers([9, 21].map(mapCell)));
  assert.equal(sortNumbers(record.cells), sortNumbers([0, 3, 9, 15, 21, 24].map(mapCell)));
  assert.equal(record.eliminations.map(({ cell, digit }) => `${cell}:${digit}`).join(), `${mapCell(12)}:3`);
  for (const house of core.UNITS) {
    const counts = record.doubleDouble.fillings.map(filling => sortNumbers(record.cells
      .flatMap((cell, i) => house.includes(cell) ? [filling[i]] : [])));
    assert.equal(counts[0], counts[1]);
  }
}
const doubleDoubleRecord = doubleDoubleReport(doubleDouble.candidates)[0];
const doubleDoubleStep = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(doubleDoubleRecord, doubleDouble.candidates, core);
assert.match(doubleDoubleStep.desc, /^Double Double: \(12\).*shared r2c4 unchanged; 6-cell trade .*\(3\)r2c1 and \(3\)r3c4 must be true => r2c4<>3$/);
const withoutSharedCandidate = doubleDouble.candidates.map(marks => [...marks]);
withoutSharedCandidate[12] = withoutSharedCandidate[12].filter(digit => digit !== 3);
assert.equal(doubleDoubleReport(withoutSharedCandidate).length, 0);
const differentEscape = doubleDouble.candidates.map(marks => [...marks]);
differentEscape[21] = [1, 2, 8];
assert.equal(doubleDoubleReport(differentEscape).length, 0);
console.log(doubleDoubleStep.desc);

const tripleTrade = [0, 3, 9, 13, 30, 33, 40, 42];
const tripleMarks = Array.from({ length: 81 }, (_, i) => tripleTrade.includes(i) ? [1, 2] : [1, 2, 4, 5, 6, 7, 8, 9]);
tripleMarks[9] = [1, 2, 3];
tripleMarks[30] = [1, 2, 3];
tripleMarks[12] = [3, 9];
for (const mapCell of [identity, transpose]) {
  const candidates = [];
  tripleMarks.forEach((marks, cell) => { candidates[mapCell(cell)] = marks; });
  const hits = doubleDoubleReport(candidates, Array(81).fill(0)).filter(record => record.size === 8);
  assert.equal(hits.length, 1);
  const [record] = hits;
  assert.equal(record.doubleDouble.rectangles.length, 3);
  assert.equal(record.doubleDouble.pivots.length, 2);
  assert.ok(record.doubleDouble.pivots.includes(mapCell(12)));
  assert.equal(sortNumbers(record.cells), sortNumbers(tripleTrade.map(mapCell)));
  assert.equal(record.eliminations.map(({ cell, digit }) => `${cell}:${digit}`).join(), `${mapCell(12)}:3`);
}

context.setTimeout = setTimeout;
for (const file of ['app-promotion-controller', 'app-cycle-application', 'app-cycle-controls']) {
  vm.runInContext(fs.readFileSync(require.resolve('../src/' + file), 'utf8'), context);
}
const fourRectangleTrade = [0, 3, 9, 13, 30, 33, 40, 43, 69, 70];
const fourRectangleMarks = Array.from({ length: 81 }, (_, i) =>
  fourRectangleTrade.includes(i) ? [1, 2] : [1, 2, 4, 5, 6, 7, 8, 9]);
fourRectangleMarks[9] = [1, 2, 3];
fourRectangleMarks[30] = [1, 2, 3];
fourRectangleMarks[12] = [3, 9];
for (const mapCell of [identity, transpose]) {
  const candidates = [];
  fourRectangleMarks.forEach((marks, cell) => { candidates[mapCell(cell)] = marks; });
  const hits = doubleDoubleReport(candidates, Array(81).fill(0)).filter(record => record.size === 10);
  assert.equal(hits.length, 1);
  const [record] = hits;
  assert.equal(record.doubleDouble.rectangles.length, 4);
  assert.equal(new Set(record.doubleDouble.pivots).size, 3);
  assert.equal(sortNumbers(record.cells), sortNumbers(fourRectangleTrade.map(mapCell)));
  assert.equal(record.eliminations.map(({ cell, digit }) => `${cell}:${digit}`).join(), `${mapCell(12)}:3`);
  for (const pivot of record.doubleDouble.pivots) {
    assert.ok(!record.cells.includes(pivot));
    assert.equal(record.doubleDouble.rectangles.filter(rectangle => rectangle.includes(pivot)).length, 2);
  }
}

const basicsApp = context.window.StormDokuApp;
const atomKeys = items => Array.from(items, ({ cell, digit }) => cell + ':' + digit).sort().join();

async function runGivensExampleThroughBasics(exampleId, givenCount) {
  const example = index.match(new RegExp(`id="${exampleId}"\\s+data-example-puzzle="([0-9.]{81})"`));
  assert.ok(example, 'Missing the 81-character givens example ' + exampleId);
  const givens = Array.from(example[1], digit => Number(digit) || 0);
  assert.equal(givens.filter(Boolean).length, givenCount);
  const { count, solution } = core.solveDlx(givens, 2);
  assert.equal(count, 1);
  const state = {
    core,
    puzzle: [...givens],
    cand: core.allCandidates(givens),
    promotedValues: Array(81).fill(0),
    promotionQueue: [],
    logEntries: [],
    undoStack: [],
    cycle: 0,
    searchEpoch: 0,
    busy: false,
    status: '',
    leaveHistoryPreview() {},
    boardIsComplete: () => state.puzzle.every(Boolean),
    candidateGridIsSolved: () => state.boardIsComplete(),
    ratingFromLog() {},
    setBusy(busy) {
      state.busy = busy;
      if (busy) state.searchEpoch += 1;
      return state.searchEpoch;
    },
    setStatus(message) { state.status = message; },
    snapshotState: () => ({ puzzle: [...state.puzzle], cand: core.cloneCandidates(state.cand) }),
    async runSearchWorker(type, payload) {
      response = null;
      context.self.onmessage({ data: { id: 4, type, payload } });
      assert.ok(response && !response.error, response?.error || 'Basics worker did not reply');
      return response.result;
    },
    currentPomFishOptions: () => ({}),
    isSearchCancelled: () => false,
    verifyEliminationsByCompletion(items) {
      const errors = Array.from(items)
        .filter(({ cell, digit }) => solution[cell] === digit)
        .map(({ cell, digit }) => cell + ':' + digit);
      return { ok: errors.length === 0, errors };
    },
    appendStep: step => state.logEntries.push(step),
    displayTech: tech => tech,
    promotionSummary: items => items.length + ' placements',
    renderLog() {},
    render() {},
  };
  Object.assign(state, basicsApp.promotionController.create({ core, state }));
  state.applyCycleChoice = basicsApp.cycleApplication.create({ getContext: () => state }).apply;
  await basicsApp.cycleControls.create({ getContext: () => state }).applyBasics();
  assert.match(state.status, /^Basics complete\..*exhausted\.$/);
  assert.equal(state.boardIsComplete(), false);
  assert.equal(state.busy, false);
  assert.equal(state.promotionQueue.length, 0);
  return state;
}

async function checkTwentyCellGivensAfterBasics() {
  const state = await runGivensExampleThroughBasics('twentyCellDoubleGuardianGivensExample', 34);
  assert.equal(state.puzzle.filter(digit => !digit).length, 37);
  assert.ok(state.cand.every(marks => marks.length !== 1));
  assert.ok(core.UNITS.every(house => [1, 2, 3, 4, 5, 6, 7, 8, 9].every(digit =>
    house.filter(cell => state.cand[cell].includes(digit)).length !== 1)));
  for (const cell of [15, 16, 60]) assert.equal(state.cand[cell].join(), '2,5,6');
  const record = doubleGuardianReport(state.cand, state.puzzle)
    .find(item => item.size === 20 && item.digits.join() === '1,3,4,5,6,7,8,9');
  assert.ok(record, 'The eight-digit 20-cell trade must survive Basics');
  assert.equal(record.cells.join(), '2,3,4,5,6,7,8,10,11,12,13,14,15,17,19,21,22,24,25,26');
  const { escape, orangeCount, branches } = record.doubleGuardian;
  assert.equal(escape.cell + ':' + escape.digit, '15:2');
  assert.equal(orangeCount, 2);
  assert.equal(branches.length, 2);
  for (const [omitted, retained, orange] of [[5, 6, [6, 13]], [6, 5, [11, 24]]]) {
    const branch = branches.find(item => item.digit === omitted);
    assert.ok(branch, 'Missing branch for omitted digit ' + omitted);
    assert.equal(branch.orangeDigit, retained);
    assert.equal(sortNumbers(branch.orangeCells), orange.join());
    assert.equal([...branch.orangeAtoms].sort().join(), orange.map(cell => cell + ':' + retained).sort().join());
    assert.equal(branch.lineSeats.join(), '16');
    assert.equal(branch.secondSeats.join(), '60');
  }
  const eliminations = '15:5,15:6,16:2,60:2';
  assert.equal(atomKeys(record.eliminations), eliminations);
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.match(step.desc, /omit 5 → 2×6 and 0×5 in orange r1c7,r2c5/);
  assert.match(step.desc, /omit 6 → 2×5 and 0×6 in orange r2c3,r3c7/);
  assert.equal(step.doubleGuardianPreview.guardianCells.join(), '16,60');
  assert.equal(atomKeys(step.elim.items), eliminations);

  // Widen four cells outside the trade. The same certificate then has
  // two switchable completions that violate its uniqueness deduction.
  const relaxedGrid = state.puzzle.slice();
  const relaxedCandidates = core.cloneCandidates(state.cand);
  for (const [cell, digit] of [[41, 5], [43, 6], [46, 5], [50, 6]]) {
    const previous = relaxedGrid[cell] ? [relaxedGrid[cell]] : relaxedCandidates[cell];
    relaxedGrid[cell] = 0;
    relaxedCandidates[cell] = [...new Set([...previous, digit])].sort((a, b) => a - b);
  }
  const relaxedRecord = doubleGuardianReport(relaxedCandidates, relaxedGrid).find(item =>
    item.cells.join() === record.cells.join() && item.digits.join() === record.digits.join());
  assert.ok(relaxedRecord);
  assert.equal(basicsApp.uniquenessSearch.doubleGuardianStep(relaxedRecord, relaxedCandidates, core).desc, step.desc);
  const witnesses = [
    '325914678148367529976582413684291357713845962259736841867159234491623785532478196',
    '328567419175984623946312578684291357713845962259736841867159234491623785532478196',
  ].map(value => Array.from(value, Number));
  const givens = Array.from('320000000100000000006002000080091300003046900209730840007109004090603780030478190', Number);
  for (const [index, witness] of witnesses.entries()) {
    assert.ok(core.UNITS.every(house => new Set(house.map(cell => witness[cell])).size === 9));
    assert.ok(witness.every((digit, cell) => relaxedGrid[cell]
      ? digit === relaxedGrid[cell] : relaxedCandidates[cell].includes(digit)));
    assert.deepEqual(givens.flatMap((digit, cell) => digit && witness[cell] !== digit ? [cell] : []), [41]);
    assert.equal(record.cells.map(cell => witness[cell]).join(), record.doubleGuardian.fillings[index].join());
    assert.equal(witness[16], 2);
    assert.equal(witness[60], 2);
  }
  assert.equal(witnesses[0].flatMap((digit, cell) => digit !== witnesses[1][cell] ? [cell] : []).join(), record.cells.join());
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), eliminations);
  assert.equal(state.cand[15].join(), '2');
  assert.equal(state.cand[16].join(), '5,6');
  assert.equal(state.cand[60].join(), '5,6');
  assert.equal(state.promotionQueue.map(({ cell, digit }) => cell + ':' + digit).join(), '15:2');
  console.log('34-given 20-cell Double Guardian passed Basics, both orange and guardian branches, and all four applied eliminations.');
}

async function checkThreeDigitGivensAfterBasics() {
  const state = await runGivensExampleThroughBasics('threeDigitDoubleGuardianGivensExample', 22);
  for (const cell of [63, 80]) assert.equal(state.cand[cell].join(), '1,5');
  const record = doubleGuardianReport(state.cand, state.puzzle)
    .find(item => item.size === 6 && item.digits.join() === '3,4,5');
  assert.ok(record, 'The three-digit trade must survive Basics');
  assert.equal(record.cells.join(), '42,43,44,69,70,71');
  const { orangeCount, branches } = record.doubleGuardian;
  assert.equal(orangeCount, 1);
  assert.equal(branches.length, 1);
  assert.equal(branches[0].digit, 5);
  assert.equal(branches[0].lineSeats.join(), '63');
  assert.equal(branches[0].secondSeats.join(), '80');

  const eliminations = '63:1,80:1';
  assert.equal(atomKeys(record.eliminations), eliminations);
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.equal(step.doubleGuardianPreview.guardianCells.join(), '63,80');
  assert.equal([...step.externalGuardAtoms].sort().join(), '63:5,80:5');
  assert.match(step.desc, /\(5\)r8c1 & \(5\)r9c9 => r8c1<>1, r9c9<>1$/);
  assert.equal(atomKeys(step.elim.items), eliminations);
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), eliminations);
  assert.equal(state.promotionQueue.map(({ cell, digit }) => cell + ':' + digit).join(), '63:5,80:5');
  console.log('22-given three-digit Double Guardian passed Basics, both guardians, and both applied eliminations.');
}

async function checkFourDigitGivensAfterBasics() {
  const state = await runGivensExampleThroughBasics('fourDigitDoubleGuardianGivensExample', 26);
  const record = doubleGuardianReport(state.cand, state.puzzle)
    .find(item => item.size === 8 && item.digits.join() === '2,4,6,8' && item.cells.join() === '9,10,14,16,18,19,23,25');
  assert.ok(record, 'The four-digit trade must survive Basics');

  const { orangeCount, branches } = record.doubleGuardian;
  assert.equal(orangeCount, 2);
  assert.equal(branches.length, 1);
  assert.equal(branches[0].digit, 2);
  assert.equal(sortNumbers([...branches[0].lineSeats, ...branches[0].secondSeats]), '24,70');

  const eliminations = '24:7,70:1,70:3,70:7,70:8';
  assert.equal(atomKeys(record.eliminations), eliminations);
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.equal(sortNumbers(step.doubleGuardianPreview.guardianCells), '24,70');
  assert.equal([...step.externalGuardAtoms].sort().join(), '24:2,70:2');
  assert.equal(atomKeys(step.elim.items), eliminations);
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), eliminations);
  assert.equal(atomKeys(state.promotionQueue), '24:2,70:2');
  console.log('26-given four-digit Double Guardian passed Basics, both guardians, and all five applied eliminations.');
}

async function checkThreeRectangleGivensAfterBasics() {
  const id = 'threeRectangleDoubleDoubleGivensExample';
  const state = await runGivensExampleThroughBasics(id, 31);
  assert.equal(state.puzzle.filter(digit => !digit).length, 24);
  assert.ok(state.cand.every(marks => marks.length !== 1));
  assert.ok(core.UNITS.every(house => [1, 2, 3, 4, 5, 6, 7, 8, 9].every(digit =>
    house.filter(cell => state.cand[cell].includes(digit)).length !== 1)));
  const record = doubleDoubleReport(state.cand, state.puzzle).find(item => item.size === 8);
  assert.ok(record, 'The three-rectangle trade must survive Basics');
  assert.equal(record.doubleDouble.rectangles.length, 3);
  assert.equal(atomKeys(record.eliminations), '22:3');
  const example = index.match(new RegExp(`id="${id}"\\s+data-example-puzzle="([0-9]{81})"`));
  const forced = Array.from(example[1], Number);
  forced[22] = 3;
  assert.equal(core.countSolutionsDlx(forced, 1), 0);
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.equal(step.desc, 'Double Double: (12) r12c15 + r15c45 + r45c47; shared r1c5,r5c4 unchanged; '
    + '8-cell trade r45c7,r2c15,r1c14,b5p15; at least one of (3)r1c4 and (3)r5c5 must be true => r3c5<>3');
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), '22:3');
  console.log(step.desc);
}

async function checkEntangledGuardiansAfterBasics() {
  const id = 'entangledGuardiansGivensExample';
  const state = await runGivensExampleThroughBasics(id, 27);
  assert.equal(state.puzzle.filter(digit => !digit).length, 23);
  assert.ok(state.cand.every(marks => marks.length !== 1));
  assert.ok(core.UNITS.every(house => [1, 2, 3, 4, 5, 6, 7, 8, 9].every(digit =>
    house.filter(cell => state.cand[cell].includes(digit)).length !== 1)));
  response = null;
  context.self.onmessage({ data: { id: 5, type: 'uniqueness-entangled-guardians',
    payload: { candidateGrid: state.cand, grid: state.puzzle } } });
  assert.ok(response?.result, response?.error);
  const record = response.result.results.find(item => item.entangledGuardians.trade.every(trade => trade.digits.join() === '2,7'));
  assert.ok(record, 'Two independent sector counts must survive Basics and join');
  assert.equal(atomKeys(record.eliminations), '67:2');
  assert.ok(record.entangledGuardians.trade.every(trade => !trade.eliminations.some(({ cell, digit }) => cell === 67 && digit === 2)));
  assert.equal(record.entangledGuardians.proofs[0].omissions.map(branch => branch.join()).join('|'), '7|7');
  assert.equal(atomKeys(record.entangledGuardians.proofs[0].conflict), '66:7,69:7');
  const independent = [...core.findUniquenessType5(state.cand).results,
    ...core.findExtendedUniquenessType2And5(state.cand).results.filter(item => item.type === 5),
    ...doubleDoubleReport(state.cand, state.puzzle)];
  assert.ok(independent.every(item => !item.eliminations.some(({ cell, digit }) => cell === 67 && digit === 2)));
  const example = index.match(new RegExp(`id="${id}"\\s+data-example-puzzle="([0-9]{81})"`));
  const forced = Array.from(example[1], Number);
  forced[67] = 2;
  assert.equal(core.countSolutionsDlx(forced, 1), 0);
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.equal(step.desc, 'Entangled Guardians: (27) r28c45 [orange r79c123789 (b7+b9)] + (27) r78c57 [orange r123456c46 (b2+b5)]; '
    + 'candidate (2)r8c5 is impossible: omit 7 in first and 7 in second; (7)r8c7 conflicts with (7)r8c4 => r8c5<>2');
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), '67:2');
  console.log(step.desc);
}

async function checkThreeEntangledGuardiansAfterBasics() {
  const id = 'threeEntangledGuardiansGivensExample';
  const state = await runGivensExampleThroughBasics(id, 27);
  assert.equal(state.puzzle.filter(digit => !digit).length, 35);
  assert.ok(state.cand.every(marks => marks.length !== 1));
  assert.ok(core.UNITS.every(house => [1, 2, 3, 4, 5, 6, 7, 8, 9].every(digit =>
    house.filter(cell => state.cand[cell].includes(digit)).length !== 1)));
  response = null;
  context.self.onmessage({ data: { id: 5, type: 'uniqueness-entangled-guardians',
    payload: { candidateGrid: state.cand, grid: state.puzzle } } });
  assert.ok(response?.result, response?.error);
  const records = response.result.results;
  assert.ok(records.every(record => record.entangledGuardians.trade.length === 3 || !record.eliminations.some(item => item.cell === 38 && item.digit === 6)));
  const record = records.find(item => item.entangledGuardians.trade[0].cells.join() === '55,58,64,67');
  assert.ok(record);
  assert.equal(record.entangledGuardians.trade.length, 3);
  assert.equal(atomKeys(record.eliminations), '38:6');
  const { pairWitnesses } = record.entangledGuardians.proofs[0];
  const clashes = (a, b) => a.cell === b.cell ? a.digit !== b.digit : a.digit === b.digit && core.peersOf(a.cell).includes(b.cell);
  assert.equal(pairWitnesses.length, 3);
  for (const pair of pairWitnesses) {
    const atoms = [...pair.flatMap(way => way.atoms), { cell: 38, digit: 6 }];
    assert.ok(atoms.every((a, i) => atoms.slice(i + 1).every(b => !clashes(a, b))));
  }
  const standalone = [...core.findUniquenessType5(state.cand).results,
    ...core.findExtendedUniquenessType2And5(state.cand).results.filter(item => item.type === 5),
    ...doubleDoubleReport(state.cand, state.puzzle)];
  assert.ok(standalone.every(item => !item.eliminations.some(({ cell, digit }) => cell === 38 && digit === 6)));
  const example = index.match(new RegExp(`id="${id}"\\s+data-example-puzzle="([0-9]{81})"`));
  const forced = Array.from(example[1], Number);
  forced[38] = 6;
  assert.equal(core.countSolutionsDlx(forced, 1), 0);
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.equal(step.desc, 'Entangled Guardians: (68) r78c25 [orange r123456c13 (b1+b4)] + (68) r23c28 [orange r456789c13 (b4+b7)] + '
    + '(68) r23c68 [orange r456789c45 (b5+b8)]; candidate (6)r5c3 is impossible: C requires (8)r1c4; A must omit 6 and B must omit 6; '
    + '(6)r7c1 conflicts with (6)r7c2 or (6)r8c2 => r5c3<>6');
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), '38:6');
  console.log(step.desc);
}

async function checkFourEntangledGuardiansAfterBasics() {
  const id = 'fourEntangledGuardiansGivensExample';
  const state = await runGivensExampleThroughBasics(id, 32);
  assert.equal(state.puzzle.filter(digit => !digit).length, 28);
  assert.ok(state.cand.every(marks => marks.length !== 1));
  assert.ok(core.UNITS.every(house => [1, 2, 3, 4, 5, 6, 7, 8, 9].every(digit =>
    house.filter(cell => state.cand[cell].includes(digit)).length !== 1)));
  response = null;
  context.self.onmessage({ data: { id: 5, type: 'uniqueness-entangled-guardians',
    payload: { candidateGrid: state.cand, grid: state.puzzle } } });
  assert.ok(response?.result, response?.error);
  const records = response.result.results;
  const record = records.find(item => atomKeys(item.eliminations) === '55:7');
  assert.ok(record);
  assert.equal(record.entangledGuardians.trade.length, 4);
  assert.equal(new Set(record.entangledGuardians.trade.map(item => item.doubleGuardian.orangeCells.join())).size, 4);
  const { tripleWitnesses, links } = record.entangledGuardians.proofs[0];
  assert.equal(tripleWitnesses.length, 4);
  const clash = (a, b) => a.cell === b.cell ? a.digit !== b.digit : a.digit === b.digit && core.peersOf(a.cell).includes(b.cell);
  for (const witness of tripleWitnesses) {
    assert.equal(witness.length, 3);
    const atoms = [...witness.flatMap(way => way.atoms), { cell: 55, digit: 7 }];
    assert.ok(atoms.every((a, i) => atoms.slice(i + 1).every(b => !clash(a, b))));
  }
  assert.equal(atomKeys(links.map(link => link.forced)), '68:5,70:5');
  const standalone = [...records.filter(item => item.entangledGuardians.trade.length < 4),
    ...core.findUniquenessType5(state.cand).results,
    ...core.findExtendedUniquenessType2And5(state.cand).results.filter(item => item.type === 5),
    ...doubleDoubleReport(state.cand, state.puzzle)];
  assert.ok(standalone.every(item => !item.eliminations.some(({ cell, digit }) => cell === 55 && digit === 7)));
  const example = index.match(new RegExp(`id="${id}"\\s+data-example-puzzle="([0-9]{81})"`));
  for (const { cell, digit } of records.flatMap(item => item.eliminations)) {
    const forced = Array.from(example[1], Number);
    forced[cell] = digit;
    assert.equal(core.countSolutionsDlx(forced, 1), 0);
  }
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.equal(step.desc, 'Entangled Guardians: (59) r27c45 [orange r89c123789 (b7+b9)] + (59) r29c45 [orange r78c123789 (b7+b9)] + '
    + '(17) r46c15 [orange r123789c46 (b2+b8)] + (57) r79c24 [orange r123456c56 (b2+b5)]; '
    + 'candidate (7)r7c2 is impossible: A requires (9)r7c9, therefore (5)r8c8 is required in B; C requires (7)r6c6, therefore (5)r8c6 is required in D; '
    + '(5)r8c8 conflicts with (5)r8c6 => r7c2<>7');
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), '55:7');
  console.log(step.desc);
}

async function checkMixedEntangledGuardiansAfterBasics() {
  const state = await runGivensExampleThroughBasics('mixedEntangledGuardiansGivensExample', 42);
  assert.equal(state.puzzle.filter(digit => !digit).length, 25);
  assert.ok(state.cand.every(marks => marks.length !== 1));
  assert.ok(core.UNITS.every(house => [1, 2, 3, 4, 5, 6, 7, 8, 9].every(digit =>
    house.filter(cell => state.cand[cell].includes(digit)).length !== 1)));

  const target = { cell: 28, digit: 2 };
  const { results } = await state.runSearchWorker('uniqueness-entangled-guardians', {
    candidateGrid: state.cand, grid: state.puzzle,
  });
  const records = results.filter(item => item.eliminations.some(({ cell, digit }) =>
    cell === target.cell && digit === target.digit));
  assert.ok(records.every(item => item.entangledGuardians.trade.length === 3));
  const record = records.find(item => item.entangledGuardians.trade.map(trade => trade.cells.join()).join('|')
    === '4,5,40,41|52,53,61,62|10,11,28,29');
  assert.ok(record);
  assert.equal(atomKeys(record.eliminations), '28:2');
  const { path, pairWitnesses } = record.entangledGuardians.proofs[0];
  assert.equal([path.source, path.middle, path.target].join(), '2,0,1');
  assert.equal(atomKeys([path.premise]), '17:2');
  assert.equal(atomKeys(path.forced), '0:2,21:2');
  assert.equal(atomKeys(path.opposing), '54:2,57:2');
  assert.equal(pairWitnesses.length, 3);
  for (const pair of pairWitnesses) {
    const atoms = [...pair.flatMap(way => way.atoms), target];
    assert.ok(atoms.every((a, i) => atoms.slice(i + 1).every(b => a.cell === b.cell
      ? a.digit === b.digit : a.digit !== b.digit || !core.peersOf(a.cell).includes(b.cell))));
  }
  assert.ok(state.verifyEliminationsByCompletion(results.flatMap(item => item.eliminations)).ok);
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.equal(step.doubleGuardianPreview.escapeAtoms.join(), '11:6');
  assert.equal(step.desc, 'Entangled Guardians: (23) r15c56 [orange r23c123789 (b1+b3)] + '
    + '(25) r67c89 [orange r89c123456 (b7+b8)] + (23) r24c23 [escape (6)r2c3; orange r2c2,r4c3]; '
    + "candidate (2)r4c2 is impossible: C omits 2 and requires red (2)r2c9; A must omit 2, therefore red (2)r1c1 and (2)r3c4 is required; "
    + "B's red seats (2)r7c1 or (2)r7c4 are blocked => r4c2<>2");
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), '28:2');
  console.log(step.desc);
}

function checkMixedFourCountPencilmarks() {
  // This candidate-state fixture exercises the detector. Basics removes
  // a necessary red 5 from the original givens before this proof can run.
  const marks = `5 1 6 8 3 27 9 27 4
4 2 7 59 59 6 3 8 1
3 8 9 1 257 4 257 6 57
17 457 45 2 157 8 6 9 3
2 6 8 3 4 9 57 1 57
17 9 3 6 157 57 8 4 2
6 357 2 579 589 1 4 357 589
89 37 1 4 6 257 257 237 89
89 47 45 579 25789 3 1 257 6`.trim().split(/\s+/);
  const grid = marks.map(mark => mark.length === 1 ? Number(mark) : 0);
  const cand = marks.map(mark => mark.length === 1 ? [] : Array.from(mark, Number));
  const target = { cell: 57, digit: 5 };
  response = null;
  context.self.onmessage({ data: { id: 5, type: 'uniqueness-entangled-guardians',
    payload: { candidateGrid: cand, grid } } });
  assert.ok(response?.result, response?.error);
  const records = response.result.results.filter(item => item.eliminations.some(({ cell, digit }) =>
    cell === target.cell && digit === target.digit));
  assert.equal(records.length, 1);
  const [record] = records;
  assert.equal(atomKeys(record.eliminations), '57:5');
  assert.equal(record.entangledGuardians.trade.length, 4);
  assert.equal(record.entangledGuardians.trade.filter(item => item.doubleGuardian.escape).length, 1);
  const { tree, tripleWitnesses } = record.entangledGuardians.proofs[0];
  assert.equal(tree.map(edge => edge.join()).join('|'), '0,1|1,3|2,3');
  assert.equal(tripleWitnesses.length, 4);
  for (const triple of tripleWitnesses) {
    const atoms = [...triple.flatMap(way => way.atoms), target];
    assert.ok(atoms.every((a, i) => atoms.slice(i + 1).every(b => a.cell === b.cell
      ? a.digit === b.digit : a.digit !== b.digit || !core.peersOf(a.cell).includes(b.cell))));
  }
  const givens = Array.from('510800004420006381089104000000200693000040000093000842602001000000400000000003106', Number);
  assert.equal(core.countSolutionsDlx(givens, 2), 1);
  givens[target.cell] = target.digit;
  assert.equal(core.countSolutionsDlx(givens, 1), 0);
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, cand, core);
  assert.equal(step.desc, 'Entangled Guardians: (59) r27c45 [orange r89c123789 (b7+b9)] + '
    + '(59) r29c45 [orange r78c123789 (b7+b9)] + '
    + '(17) r46c15 [orange r123789c46 (b2+b8)] + '
    + '(57) r35c79 [escape (2)r3c7; orange r3c9,r5c7]; '
    + 'candidate (5)r7c4 is impossible: each three-count group fits; links A–B, B–D, C–D rule out every joint orange/red assignment => r7c4<>5');
  console.log(step.desc);
}

async function checkMixedFourEntangledGuardiansAfterBasics() {
  const state = await runGivensExampleThroughBasics('mixedFourEntangledGuardiansGivensExample', 26);
  assert.equal(state.puzzle.filter(digit => !digit).length, 28);
  assert.ok(state.cand.every(marks => marks.length !== 1));
  assert.ok(core.UNITS.every(house => [1, 2, 3, 4, 5, 6, 7, 8, 9].every(digit =>
    house.filter(cell => state.cand[cell].includes(digit)).length !== 1)));
  const target = { cell: 28, digit: 2 };
  const removesTarget = ({ eliminations }) => eliminations.some(({ cell, digit }) =>
    cell === target.cell && digit === target.digit);
  const { results } = await state.runSearchWorker('uniqueness-entangled-guardians', {
    candidateGrid: state.cand, grid: state.puzzle,
  });
  const matching = results.filter(removesTarget);
  assert.ok(matching.every(item => item.entangledGuardians.trade.length === 4));
  const record = matching.find(item => item.entangledGuardians.trade.filter(trade => trade.doubleGuardian.escape).length === 1);
  assert.ok(record);
  assert.ok(matching.some(item => item.entangledGuardians.trade.filter(trade => trade.doubleGuardian.escape).length === 2));
  assert.equal(atomKeys(record.eliminations), '28:2');
  const { tree, tripleWitnesses } = record.entangledGuardians.proofs[0];
  assert.equal(tree.map(edge => edge.join()).join('|'), '0,1|0,3|1,2');
  assert.equal(tripleWitnesses.length, 4);
  for (const triple of tripleWitnesses) {
    assert.equal(triple.length, 3);
    const atoms = [...triple.flatMap(way => way.atoms), target];
    assert.ok(atoms.every((a, i) => atoms.slice(i + 1).every(b => a.cell === b.cell
      ? a.digit === b.digit : a.digit !== b.digit || !core.peersOf(a.cell).includes(b.cell))));
  }
  const simpler = [...core.findUniquenessType5(state.cand).results,
    ...core.findExtendedUniquenessType2And5(state.cand).results.filter(item => item.type === 5),
    ...doubleDoubleReport(state.cand, state.puzzle)];
  assert.ok(simpler.every(item => !removesTarget(item)));
  assert.ok(state.verifyEliminationsByCompletion(results.flatMap(item => item.eliminations)).ok);
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.equal(step.desc, 'Entangled Guardians: (23) r15c56 [orange r23c123789 (b1+b3)] + '
    + '(27) r67c89 [orange r89c123456 (b7+b8)] + (78) r79c58 [orange r123456c79 (b3+b6)] + '
    + '(23) r24c23 [escape (6)r2c3; orange r2c2,r4c3]; candidate (2)r4c2 is impossible: '
    + 'each three-count group fits; links A–B, A–D, B–C rule out every joint orange/red assignment => r4c2<>2');
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), '28:2');
  console.log(step.desc);
}

async function checkLayeredGuardiansAfterBasics() {
  const state = await runGivensExampleThroughBasics('layeredGuardiansGivensExample', 33);
  assert.equal(state.puzzle.filter(digit => !digit).length, 25);
  const { results } = await state.runSearchWorker('uniqueness-layered-entangled-guardians', {
    candidateGrid: state.cand, grid: state.puzzle,
  });
  const record = results.find(item => item.layered && atomKeys(item.eliminations) === '55:7');
  assert.ok(record, 'The Layered button must find r7c2<>7 after Basics');
  const { proof } = record.layered;
  assert.equal(atomKeys(proof.links.map(link => link.forced)), '68:5,70:5');
  assert.equal(proof.tripleWitnesses.length, 4);
  for (const witness of proof.tripleWitnesses) {
    assert.equal(witness.length, 3);
    const atoms = [proof.candidate, ...witness.flatMap(way => way.atoms)];
    assert.ok(atoms.every((a, index) => atoms.slice(index + 1).every(b => a.cell === b.cell
      ? a.digit === b.digit : a.digit !== b.digit || !core.peersOf(a.cell).includes(b.cell))));
  }
  assert.ok(state.verifyEliminationsByCompletion(record.eliminations).ok);
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.match(step.desc, /forces orange \(5\)r8c8 via red \(9\)r7c9/);
  assert.match(step.desc, /forces red \(5\)r8c6 via red \(7\)r6c6/);
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), '55:7');
  console.log(step.desc);
}

async function checkLayeredSeatChoiceExample() {
  const [, givens, saved] = index.match(/id="layeredSeatChoiceGivensExample"\s+data-example-puzzle="([0-9]{81})"\s+data-example-candidates="([^"]+)"/);
  const input = { value: givens };
  const state = { generationToken: 0 };
  let loaded;
  let loading;
  vm.runInContext(fs.readFileSync(require.resolve('../src/app-puzzle-loader.js'), 'utf8'), context);
  basicsApp.puzzleLoader.create({
    core, state, elements: { input, warningDialog: { open: false } },
    actions: {
      syncVariantSettingsFromControls() {}, getVariantSettings: () => ({}),
      cancelActiveSearches() {}, setBusy() {}, setStatus() {}, hideSolution() {},
      scheduleSearch(run) { loading = run(); },
      runCoreSearch: (_, grid, limit) => core.solveDlx(grid, limit),
      resetCandidates: (_, marks) => { loaded = marks; },
    },
  }).load({ exampleCandidates: saved });
  await loading;
  assert.equal(state.originalPuzzle.filter(Boolean).length, 32);
  assert.ok(state.solution);
  assert.ok(loaded.some(marks => marks.length === 1), 'The search can run with singles still present');
  response = null;
  context.self.onmessage({ data: { id: 5, type: 'uniqueness-layered-entangled-guardians',
    payload: { grid: state.originalPuzzle, candidateGrid: loaded } } });
  assert.ok(response?.result, response?.error);
  const result = response.result.results.find(record => record.layered?.proof.seatChoices
    && atomKeys(record.eliminations) === '79:2');
  assert.ok(result, 'The saved example must find r9c8<>2 without running Basics');
  assert.notEqual(state.solution[79], 2);
  const { proof } = result.layered;
  assert.equal(Array.from(proof.seatChoices.choices, cases => cases.length).join(), '2,2');
  assert.equal(proof.seatChoices.cover.length, 3);
  assert.equal(proof.tripleWitnesses.filter(Boolean).length, 4);
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(result, loaded, core);
  assert.match(step.desc, /with \(2\)r9c8/);
  assert.doesNotMatch(step.desc, /assume/i);
  assert.match(step.desc, /red \(7\)r6c6 & orange \(5\)r8c8/);
  assert.match(step.desc, /red \(5\)r8c6 & orange \(9\)r8c9/);
  console.log(step.desc);
}

function checkThreeLayerExample() {
  const [, givenText, saved] = index.match(/id="threeLayerGuardiansGivensExample"\s+data-example-puzzle="([0-9]{81})"\s+data-example-candidates="([^"]+)"/);
  const grid = Array.from(givenText, Number);
  const candidateGrid = saved.trim().split(/\s+/).map((text, cell) => grid[cell] ? [] : Array.from(text, Number));
  assert.equal(grid.filter(Boolean).length, 31);
  const { count, solution } = core.solveDlx(grid, 2);
  assert.equal(count, 1);
  assert.ok(candidateGrid.every((marks, cell) => grid[cell] || marks.includes(solution[cell])));
  response = null;
  context.self.onmessage({ data: { id: 6, type: 'uniqueness-layered-entangled-guardians', payload: { grid, candidateGrid } } });
  assert.ok(response?.result, response?.error);
  const result = response.result.results.find(record => record.layered?.proof.threeLayers && atomKeys(record.eliminations) === '55:7');
  assert.ok(result);
  assert.notEqual(solution[55], 7);
  const { trade, proof } = result.layered;
  const { split, shared, witnesses } = proof.threeLayers;
  assert.equal(trade.length, 5);
  assert.equal(split.length, 3);
  assert.equal(split.filter(indices => indices.includes(shared)).length, 2);
  assert.equal(witnesses.length, 3);
  assert.equal(proof.countWitnesses.length, 5);
  for (const ways of [...witnesses, ...proof.countWitnesses]) {
    const atoms = [proof.candidate, ...ways.flatMap(way => way.atoms)];
    assert.ok(atoms.every(({ cell, digit }) => grid[cell] === digit || candidateGrid[cell].includes(digit)));
    assert.ok(atoms.every((a, i) => atoms.slice(i + 1).every(b => a.cell === b.cell
      ? a.digit === b.digit : a.digit !== b.digit || !core.peersOf(a.cell).includes(b.cell))));
  }
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(result, candidateGrid, core);
  assert.equal(step.guardianSeatPreview.groups.length, 5);
  assert.match(step.desc, /with \(7\)r7c2.*layer 1 B\+D, layer 2 C\+E, layer 3 A\+B/);
  assert.match(step.desc, /red \(9\)r9c1.*red \(9\)r7c4 or red \(9\)r7c5.*red \(9\)r8c6/);
  console.log(step.desc);
}

async function checkThreeEscapeEntangledGuardiansAfterBasics() {
  const state = await runGivensExampleThroughBasics('threeEscapeEntangledGuardiansGivensExample', 30);
  assert.equal(state.puzzle.filter(digit => !digit).length, 24);
  assert.ok(state.cand.every(marks => marks.length !== 1));
  assert.ok(core.UNITS.every(house => [1, 2, 3, 4, 5, 6, 7, 8, 9].every(digit =>
    house.filter(cell => state.cand[cell].includes(digit)).length !== 1)));
  const target = { cell: 51, digit: 2 };
  const removesTarget = ({ eliminations }) => eliminations.some(({ cell, digit }) =>
    cell === target.cell && digit === target.digit);
  const { results } = await state.runSearchWorker('uniqueness-entangled-guardians', {
    candidateGrid: state.cand, grid: state.puzzle,
  });
  const matching = results.filter(removesTarget);
  assert.ok(matching.every(item => item.entangledGuardians.trade.length === 3));
  const record = matching.find(item => item.entangledGuardians.trade.every(trade => trade.doubleGuardian.escape));
  assert.ok(record);
  assert.equal(atomKeys(record.eliminations), '51:2');
  const { pairWitnesses } = record.entangledGuardians.proofs[0];
  assert.equal(pairWitnesses.length, 3);
  for (const pair of pairWitnesses) {
    assert.equal(pair.length, 2);
    const atoms = [...pair.flatMap(way => way.atoms), target];
    assert.ok(atoms.every((a, i) => atoms.slice(i + 1).every(b => a.cell === b.cell
      ? a.digit === b.digit : a.digit !== b.digit || !core.peersOf(a.cell).includes(b.cell))));
  }
  const simpler = [...core.findUniquenessType5(state.cand).results,
    ...core.findExtendedUniquenessType2And5(state.cand).results.filter(item => item.type === 5),
    ...doubleDoubleReport(state.cand, state.puzzle)];
  assert.ok(simpler.every(item => !removesTarget(item)));
  assert.ok(state.verifyEliminationsByCompletion(record.eliminations).ok);
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.equal(step.doubleGuardianPreview.escapeAtoms.join(), '4:6,11:6,26:6');
  assert.equal(step.desc, 'Entangled Guardians: (23) r15c56 [escape (6)r1c5; orange r1c6,r5c5] + '
    + '(23) r24c23 [escape (6)r2c3; orange r2c2,r4c3] + (23) r36c79 [escape (6)r3c9; orange r3c7,r6c9]; '
    + "candidate (2)r6c7 is impossible: C omits 2 and requires red (2)r2c9; B must omit 2, therefore red (2)r9c3 and orange (3)r2c2 is required; "
    + "A's red seats (3)r1c1 or (2)r9c5 are blocked => r6c7<>2");
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), '51:2');
  console.log(step.desc);
}

function checkPurpleGreyTuplePincer() {
  const example = index.match(/id="purpleGreyTuplePincerExample"\s+data-example-puzzle="([^"]+)"/);
  assert.ok(example, 'Missing the purple and grey tuple pincer example');
  const parsed = context.StormDoku.parse729Data(example[1]);
  assert.ok(parsed?.valid);
  for (const morph of morphs) {
    const grid = [];
    const candidateGrid = [];
    for (let cell = 0; cell < 81; cell++) {
      grid[morph.cell(cell)] = parsed.grid[cell] ? morph.digit(parsed.grid[cell]) : 0;
      candidateGrid[morph.cell(cell)] = parsed.candidates[cell].map(morph.digit);
    }
    response = null;
    context.self.onmessage({ data: { id: 5, type: 'uniqueness-entangled-guardians', payload: { grid, candidateGrid } } });
    assert.ok(response?.result, response?.error);
    const record = response.result.results.find(item => item.tuplePincer
      && item.eliminations.some(atom => atom.cell === morph.cell(46) && atom.digit === morph.digit(4)));
    assert.ok(record, morph.name);
    assert.equal(record.tuplePincer.totals.join(), '1,2,2,0', morph.name);
    if (morph.name === 'original') {
      const step = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(record, candidateGrid, context.StormDoku);
      assert.equal(step.desc, 'Strmckr’s Pincer–Tuple Guardians: purple (12) r34c78 + grey (123) r24c123; '
        + 'orange r56c123456 takes 2 copies or 1 copy with 2 red copies in r4c123456,b6p456789; '
        + 'for (4)r6c2: either swap alone is avoidable, but every compatible tuple placement allows at least one swap => r6c2<>4');
    }
  }

  // Relax r1c2 to {5,8}. The full pairs witness each swap separately.
  const control = parsed.candidates.map((digits, cell) => parsed.grid[cell] ? [parsed.grid[cell]] : digits);
  control[1] = [5, 8];
  const pairs = [
    ['685142397231987456497563128356478219918235674742619835169724583523896741874351962',
      '685142397231987456497563218356478129918235674742619835169724583523896741874351962', [24, 25, 33, 34]],
    ['685217394231984576497563218312479685756128439948635127169742853523896741874351962',
      '685217394312984576497563218231479685756128439948635127169742853523896741874351962', [9, 10, 11, 27, 28, 29]],
  ];
  for (const [left, right, changed] of pairs) {
    for (const text of [left, right]) {
      const solution = [...text].map(Number);
      assert.equal(solution[46], 4);
      assert.ok(solution.every((digit, cell) => control[cell].includes(digit)));
      assert.ok(context.StormDoku.UNITS.every(unit => new Set(unit.map(cell => solution[cell])).size === 9));
    }
    assert.deepEqual([...left].flatMap((digit, cell) => digit === right[cell] ? [] : [cell]), changed);
  }
}
checkPurpleGreyTuplePincer();

function checkEightDigitSectorBoundary() {
  const grid = Array(81).fill(0);
  grid[8] = 1;
  const cand = core.allCandidates(grid);
  for (const cell of core.ROWS[0].slice(0, 8)) cand[cell] = [2, 3, 4, 5, 6, 7, 8, 9];
  cand[17] = [3, 7];
  for (const cell of core.ROWS[4].slice(0, 8)) {
    cand[cell] = cell === 41 ? [1, 3, 7] : cand[cell].filter(digit => digit !== 3 && digit !== 7);
  }
  const record = doubleGuardianReport(cand, grid).find(item => item.size === 16 && item.digits.length === 8);
  assert.ok(record);
  assert.equal(record.doubleGuardian.orangeCount, 6);
  assert.equal(record.doubleGuardian.branches.map(branch =>
    [branch.digit, branch.lineSeats.join(), branch.secondSeats.join()].join(':')).join('|'), '3:17:41|7:17:41');
  assert.equal(atomKeys(record.eliminations), '41:1');
  assert.equal(basicsApp.uniquenessSearch.doubleGuardianStep(record, cand, core).desc,
    "Strmckr's Double Guardian's: (23456789) sixteen-cell trade r12c12345678; "
    + 'each digit needs 8 copies in c1,c2,c3,c4,c5,c6,c7,c8; an omitted digit needs 6 in orange and both red seats; '
    + 'omit 3 → 6×3 in orange r346789c12345678 & (3)r2c9 & (3)r5c6 or '
    + 'omit 7 → 6×7 in orange r346789c12345678 & (7)r2c9 & (7)r5c6 => r5c6<>1');
}

async function checkGroupedDoubleGuardianTrade() {
  const state = await runGivensExampleThroughBasics('mixedFourEntangledGuardiansGivensExample', 26);
  const { results } = await state.runSearchWorker('uniqueness-double-guardian', {
    candidateGrid: state.cand, grid: state.puzzle,
  });
  const { groupDoubleGuardianTrades, doubleGuardianStep } = basicsApp.uniquenessSearch;
  const records = groupDoubleGuardianTrades(results);
  const record = records.find(item => item.cells.join() === '10,11,28,29');
  assert.ok(record);
  assert.equal(records.filter(item => item.cells.join() === '10,11,28,29').length, 1);
  assert.equal(record.doubleGuardianProofs.length, 2);
  assert.ok(record.doubleGuardianProofs.some(proof => proof.doubleGuardian.escape));
  assert.ok(record.doubleGuardianProofs.some(proof => !proof.doubleGuardian.escape));
  assert.equal(atomKeys(record.eliminations), '0:6,11:2,11:3,17:6,74:6');
  assert.ok(state.verifyEliminationsByCompletion(record.eliminations).ok);
  const step = doubleGuardianStep(record, state.cand, core);
  assert.equal(step.doubleGuardianPreview.escapeAtoms.join(), '11:6');
  assert.match(step.desc, /gives r1c1<>6, r2c9<>6/);
  assert.match(step.desc, /gives r2c3=6, r2c9<>6, r9c3<>6/);
  assert.ok(step.desc.endsWith(' => ' + core.formatRemovals(record.eliminations)));
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), '0:6,11:2,11:3,17:6,74:6');
  console.log(step.desc);
}

async function checkFiveDigitSharedLineGuardianAfterBasics() {
  const state = await runGivensExampleThroughBasics('fiveDigitSharedLineGuardianExample', 29);
  assert.equal(state.puzzle.filter(digit => !digit).length, 51);
  assert.ok(state.cand.every(marks => marks.length !== 1));
  assert.ok(core.UNITS.every(house => [1, 2, 3, 4, 5, 6, 7, 8, 9].every(digit =>
    house.filter(cell => state.cand[cell].includes(digit)).length !== 1)));
  const { results } = await state.runSearchWorker('uniqueness-double-guardian', {
    candidateGrid: state.cand, grid: state.puzzle,
  });
  const { groupDoubleGuardianTrades, doubleGuardianStep } = basicsApp.uniquenessSearch;
  const records = groupDoubleGuardianTrades(results);
  const record = records.find(item => item.digits.join() === '1,2,5,7,9');
  assert.ok(record);
  assert.equal(record.size, 10);
  assert.equal(record.doubleGuardian.sharedLineSeat, 75);
  assert.equal(record.doubleGuardian.orangeCount, 4);
  assert.equal(record.doubleGuardian.branches.map(branch => branch.digit).join(), '1,5,7');
  assert.equal(atomKeys(record.eliminations), '75:6');
  assert.ok(state.verifyEliminationsByCompletion(record.eliminations).ok);
  const step = doubleGuardianStep(record, state.cand, core);
  assert.equal(step.desc, "Strmckr's Double Guardian's: (12579) ten-cell trade r13467c45; each digit needs 5 copies in r1,r3,r4,r6,r7; an omitted digit needs 4 in orange and the shared red seat; omit 1 → 4×1 in orange r13467c1236789 & (1)r9c4 or omit 5 → 4×5 in orange r13467c1236789 & (5)r9c4 or omit 7 → 4×7 in orange r13467c1236789 & (7)r9c4 => r9c4<>6");
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), '75:6');
  console.log(step.desc);
}

async function checkFiveDigitSharedSecondGuardianAfterBasics() {
  const state = await runGivensExampleThroughBasics('fiveDigitSharedSecondGuardianExample', 29);
  assert.equal(state.puzzle.filter(digit => !digit).length, 38);
  assert.ok(state.cand.every(marks => marks.length !== 1));
  assert.ok(core.UNITS.every(house => [1, 2, 3, 4, 5, 6, 7, 8, 9].every(digit =>
    house.filter(cell => state.cand[cell].includes(digit)).length !== 1)));
  const { results } = await state.runSearchWorker('uniqueness-double-guardian', {
    candidateGrid: state.cand, grid: state.puzzle,
  });
  const { groupDoubleGuardianTrades, doubleGuardianStep } = basicsApp.uniquenessSearch;
  const record = groupDoubleGuardianTrades(results).find(item =>
    item.digits.join() === '1,4,5,6,7' && item.doubleGuardian.placementCover);
  assert.ok(record);
  assert.equal(record.cells.join(), '28,31,32,33,35,46,49,50,51,53');
  assert.equal(record.doubleGuardian.orangeCount, 2);
  assert.equal(record.doubleGuardian.sharedSecondRedSeats.join(), '40,59');
  assert.equal(record.doubleGuardian.branches.map(branch =>
    [branch.digit, branch.lineSeats.join(), branch.templateCount].join(':')).join('|'), '1:47:2|4:47:2');
  assert.equal(atomKeys(record.eliminations), '40:5,40:6,40:7,59:5');
  assert.ok(state.verifyEliminationsByCompletion(record.eliminations).ok);
  const step = doubleGuardianStep(record, state.cand, core);
  assert.equal(step.desc, "Strmckr's Double Guardian's: (14567) ten-cell trade r46c25679; each digit needs 5 copies in c2,c5,c6,c7,c9; an omitted digit needs 2 in orange and the required red seats; omit 1 (2 digit placements) → 2×1 in orange r12c9,r19c2 & (1)r6c3 & (1)r5c5 & (1)r7c6 or omit 4 (2 digit placements) → 2×4 in orange r3c79,r9c2 & (4)r6c3 & (4)r5c5 & (4)r7c6 => r5c5<>567, r7c6<>5");
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), '40:5,40:6,40:7,59:5');
  console.log(step.desc);
}

async function checkLargerSharedSecondGuardiansAfterBasics() {
  const examples = [
    {
      id: 'sixDigitSharedSecondGuardianExample', left: 36, digits: '1,2,3,5,6,8', size: 12,
      orangeCount: 4, seats: '27', branches: '1:53:1|8:53:1', removed: '27:2,53:4',
      eureka: "Strmckr's Double Guardian's: (123568) twelve-cell trade r124579c89; each digit needs 6 copies in r1,r2,r4,r5,r7,r9; an omitted digit needs 4 in orange and the required red seats; omit 1 (1 digit placements) → 4×1 in orange r1c7,r2c2,r5c4,r7c5 & (1)r6c9 & (1)r4c1 or omit 8 (1 digit placements) → 4×8 in orange r1c5,r2c7,r5c6,r9c4 & (8)r6c9 & (8)r4c1 => r4c1<>2, r6c9<>4",
    },
    {
      id: 'sevenDigitSharedSecondGuardianExample', left: 32, digits: '1,3,4,5,6,7,8', size: 14,
      orangeCount: 3, seats: '29,42,70', branches: '1:72:1|3:72:2', removed: '42:6',
      eureka: "Strmckr's Double Guardian's: (1345678) fourteen-cell trade r79c2346789; each digit needs 7 copies in c2,c3,c4,c6,c7,c8,c9; an omitted digit needs 3 in orange and the required red seats; omit 1 (1 digit placements) → 3×1 in orange r1c9,r3c2,r6c4 & (1)r9c1 & (1)r4c3 & (1)r5c7 & (1)r8c8 or omit 3 (2 digit placements) → 3×3 in orange r13c26,r2c9 & (3)r9c1 & (3)r4c3 & (3)r5c7 & (3)r8c8 => r5c7<>6",
    },
  ];
  for (const example of examples) {
    const state = await runGivensExampleThroughBasics(example.id, 29);
    assert.equal(state.puzzle.filter(digit => !digit).length, example.left);
    assert.ok(state.cand.every(marks => marks.length !== 1));
    assert.ok(core.UNITS.every(house => [1, 2, 3, 4, 5, 6, 7, 8, 9].every(digit =>
      house.filter(cell => state.cand[cell].includes(digit)).length !== 1)));
    const { results } = await state.runSearchWorker('uniqueness-double-guardian', {
      candidateGrid: state.cand, grid: state.puzzle,
    });
    const { groupDoubleGuardianTrades, doubleGuardianStep } = basicsApp.uniquenessSearch;
    const record = groupDoubleGuardianTrades(results).find(item =>
      item.digits.join() === example.digits && item.doubleGuardian.placementCover);
    assert.ok(record);
    assert.equal(record.size, example.size);
    assert.equal(record.doubleGuardian.orangeCount, example.orangeCount);
    assert.equal(record.doubleGuardian.sharedSecondRedSeats.join(), example.seats);
    assert.equal(record.doubleGuardian.branches.map(branch =>
      [branch.digit, branch.lineSeats.join(), branch.templateCount].join(':')).join('|'), example.branches);
    assert.equal(atomKeys(record.eliminations), example.removed);
    assert.ok(state.verifyEliminationsByCompletion(record.eliminations).ok);
    const step = doubleGuardianStep(record, state.cand, core);
    assert.equal(step.desc, example.eureka);
    assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
    assert.equal(atomKeys(state.lastRemoved), example.removed);
    console.log(step.desc);
  }
}

async function checkNineDigitGivensAfterBasics() {
  const state = await runGivensExampleThroughBasics('nineDigitDoubleGuardianGivensExample', 28);
  assert.equal(state.puzzle.filter(digit => !digit).length, 42);
  assert.ok(state.cand.every(marks => marks.length !== 1));
  assert.ok(core.UNITS.every(house => [1, 2, 3, 4, 5, 6, 7, 8, 9].every(digit =>
    house.filter(cell => state.cand[cell].includes(digit)).length !== 1)));
  const { results } = await state.runSearchWorker('uniqueness-double-guardian', {
    candidateGrid: state.cand, grid: state.puzzle,
  });
  const record = basicsApp.uniquenessSearch.groupDoubleGuardianTrades(results)
    .find(item => item.digits.length === 9 && item.size === 18 && item.doubleGuardian.escape);
  assert.ok(record);
  const { branches, escape, fillings } = record.doubleGuardian;
  assert.equal(escape.cell + ':' + escape.digit, '1:4');
  assert.equal(branches.map(branch =>
    [branch.digit, branch.lineSeats.join(), branch.secondSeats.join()].join(':')).join('|'), '1:0:28|8:0:28');
  assert.equal(atomKeys(record.eliminations), '0:4,1:1,1:8,28:4');
  assert.ok(state.verifyEliminationsByCompletion(record.eliminations).ok);
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.equal(step.desc, "Strmckr's Double Guardian's: (123456789) 18-cell trade r23c1234789,r1c2378; "
    + 'r1c2 must take 4 to break the swap; orange takes one copy of the retained digit in each affected house; '
    + 'omit 1 → 2×8 and 0×1 in orange r1c8,r2c2 & (1)r1c1 & (1)r4c2 or '
    + 'omit 8 → 2×1 and 0×8 in orange r1c7,r3c2 & (8)r1c1 & (8)r4c2 => r1c2=4, r1c1<>4, r4c2<>4');

  // Dropping r7c4=4 admits both switchable fillings as full solutions.
  const control = Array.from('000520009000013000000007000000090306730600200600000805009000450070060010350040620', Number);
  assert.equal(core.countSolutionsDlx(control, 16), 15);
  const witnesses = [
    '413526789987413562526987134145298376738654291692371845869132457274865913351749628',
    '487526139526913784913487562145298376738654291692371845869132457274865913351749628',
  ].map(value => Array.from(value, Number));
  for (const [index, grid] of witnesses.entries()) {
    assert.ok(core.UNITS.every(house => new Set(house.map(cell => grid[cell])).size === 9));
    assert.ok(control.every((given, cell) => !given || grid[cell] === given));
    assert.equal(record.cells.map(cell => grid[cell]).join(), fillings[index].join());
    assert.equal(grid[0], 4);
    assert.equal(grid[28], 4);
  }
  assert.equal(witnesses[0].flatMap((digit, cell) => digit !== witnesses[1][cell] ? [cell] : []).join(), record.cells.join());
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), '0:4,1:1,1:8,28:4');
  console.log(step.desc);
}

async function checkPincerTupleGuardiansAfterBasics() {
  const state = await runGivensExampleThroughBasics('pincerTupleGuardiansGivensExample', 29);
  assert.equal(state.puzzle.filter(digit => !digit).length, 45);
  assert.ok(state.cand.every(marks => marks.length !== 1));
  assert.ok(core.UNITS.every(house => [1, 2, 3, 4, 5, 6, 7, 8, 9].every(digit =>
    house.some(cell => state.puzzle[cell] === digit)
      || house.filter(cell => state.cand[cell].includes(digit)).length !== 1)));

  const report = await state.runSearchWorker('uniqueness-entangled-guardians', {
    candidateGrid: state.cand, grid: state.puzzle,
  });
  const record = report.results.find(item => item.tuplePincer?.remainingHouseMatches);
  assert.ok(record);
  assert.equal(record.tuplePincer.totals.join(), '1,4,2,0');
  const removalKeys = '10:3,11:1,29:3,31:7,38:7,9:2';
  assert.equal(atomKeys(record.eliminations), removalKeys);
  assert.ok(state.verifyEliminationsByCompletion(record.eliminations).ok);
  const branchProof = record.tuplePincer.branchProof;
  assert.equal(branchProof.overlap.join(), '33,34,35');
  assert.equal(branchProof.branches.length, 109);
  assert.equal(branchProof.branches.filter(branch => branch.category === 0).length, 69);
  assert.equal(branchProof.branches.filter(branch => branch.category === 0 && branch.passed).length, 1);
  for (const { cell, digit } of record.eliminations) {
    assert.ok(branchProof.branches
      .filter(branch => branch.category === 0 && branch.passed)
      .every(branch => !(branch.support[cell] & (1 << digit))));
  }
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.equal(step.desc, 'Strmckr’s Pincer–Tuple Guardians: purple (12) r34c78 + grey (123) r24c123; '
    + 'orange r56c123456 takes 2 copies or 1 copy with 2 red copies in r4c123456,b6p456789; '
    + 'then verify the remaining digit seats by row, column and box; for the six candidate values ((2)r2c1, (3)r2c2, (1)r2c3, (3)r4c3, (7)r4c5, (7)r5c3), each absent from the neither-swap support: '
    + 'either swap alone is avoidable, but every compatible tuple placement allows at least one swap => r2c3<>1, r2c1<>2, r2c2<>3, r4c3<>3, r4c5<>7, r5c3<>7');
  const { results } = await state.runSearchWorker('uniqueness-entangled-guardians', {
    candidateGrid: state.cand.map((_, cell) => state.cand[transpose(cell)]),
    grid: state.puzzle.map((_, cell) => state.puzzle[transpose(cell)]),
  });
  assert.equal(atomKeys(results.find(item => item.tuplePincer?.remainingHouseMatches).eliminations),
    atomKeys(record.eliminations.map(({ cell, digit }) => ({ cell: transpose(cell), digit }))));

  const example = index.match(/id="pincerTupleGuardiansGivensExample"\s+data-example-puzzle="([0-9]+)"/);
  const clues = [...example[1]].map(Number);
  const pairs = [
    { freed: 42, trade: record.tuplePincer.purple, broken: record.tuplePincer.grey, width: 3, boards: [
      '578291346231546978496387125653478219127953684849612537712869453985134762364725891',
      '578291346231546978496387215653478129127953684849612537712869453985134762364725891',
    ] },
    { freed: 18, trade: record.tuplePincer.grey, broken: record.tuplePincer.purple, width: 2, boards: [
      '579281346231546978648397215123478659756913824894652137912765483485139762367824591',
      '579281346123546978648397215231478659756913824894652137912765483485139762367824591',
    ] },
  ];
  for (const { freed, trade, broken, width, boards } of pairs) {
    assert.equal(boards[0].split('').flatMap((value, cell) => value === boards[1][cell] ? [] : [cell]).join(), trade.join());
    for (const board of boards.map(text => [...text].map(Number))) {
      assert.equal(board[31], 7);
      assert.ok(clues.every((given, cell) => !given || cell === freed || board[cell] === given));
      assert.ok(core.UNITS.every(unit => new Set(unit.map(cell => board[cell])).size === 9));
      assert.notEqual(sortNumbers(broken.slice(0, width).map(cell => board[cell])),
        sortNumbers(broken.slice(width).map(cell => board[cell])));
    }
  }
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), removalKeys);
  console.log(step.desc);
}

async function checkSixteenCellEightDigitGivensAfterBasics() {
  const state = await runGivensExampleThroughBasics('eightDigitSixteenCellGuardianExample', 36);
  assert.equal(state.puzzle.filter(digit => !digit).length, 30);
  const record = doubleGuardianReport(state.cand, state.puzzle).find(item =>
    item.size === 16 && item.digits.join() === '1,2,3,4,5,6,7,8' && item.doubleGuardian?.escape?.cell === 40);
  assert.ok(record);
  assert.equal(record.cells.join(), '1,2,3,4,10,11,12,13,14,19,20,21,22,23,40,41');
  assert.equal(atomKeys(record.eliminations), '37:9,40:3,40:5,67:9');
  assert.ok(state.verifyEliminationsByCompletion(record.eliminations).ok);
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.equal(step.desc, "Strmckr's Double Guardian's: (12345678) sixteen-cell trade r123c2345,r235c6,r5c5; r5c5 must take 9 to break the swap; orange takes one copy of the retained digit in each affected house; omit 3 → 2×5 and 0×3 in orange r2c5,r5c6 & (3)r5c2 & (3)r8c5 or omit 5 → 2×3 and 0×5 in orange r3c5,r5c6 & (5)r5c2 & (5)r8c5 => r5c5=9, r5c2<>9, r8c5<>9");
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), '37:9,40:3,40:5,67:9');
}

async function checkSurplusGuardianAfterBasics() {
  const state = await runGivensExampleThroughBasics('twentyCellSurplusGuardianExample', 34);
  assert.equal(state.puzzle.filter(digit => !digit).length, 32);
  const record = doubleGuardianReport(state.cand, state.puzzle).find(item => item.size === 20
    && item.doubleGuardian.surplus?.length === 4);
  assert.ok(record);
  assert.equal(atomKeys(record.doubleGuardian.surplus), '11:2,21:2,23:9,3:2');
  assert.equal(atomKeys(record.eliminations), '2:5,2:8');
  assert.ok(state.verifyEliminationsByCompletion(record.eliminations).ok);
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.equal(step.desc, "Strmckr's Double Guardian's: (123456789) 20-cell trade r13c1456789,r2c35678,r1c3; trade house compatibility excludes r13c4<>2, r2c3<>2, r3c6<>9; r1c3 must take 2 to break the swap; orange takes one copy of the retained digit in each affected house; omit 8 → 2×5 and 0×8 in orange r1c4,r2c3 & (8)r1c2 & (8)r4c3 or omit 5 → 2×8 and 0×5 in orange r1c9,r2c3 & (5)r1c2 & (5)r4c3 => r1c3=2");
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), '2:5,2:8');
}

async function checkThreeCountExchangeSeatsAfterBasics() {
  const state = await runGivensExampleThroughBasics('threePincerTupleGuardiansGivensExample', 29);
  assert.equal(state.puzzle.filter(digit => !digit).length, 46);
  const report = await state.runSearchWorker('uniqueness-entangled-guardians', {
    candidateGrid: state.cand, grid: state.puzzle,
  });
  const record = report.results.find(item => item.tuplePincer?.third
    && atomKeys(item.eliminations) === '40:1');
  assert.ok(record);
  assert.equal(record.tuplePincer.grey.length, 6);
  assert.equal(record.tuplePincer.third.cells.length, 4);
  for (const id of [1, 2, 3]) {
    assert.ok(record.tuplePincer.countSeats.some(branch => branch.exchanges.join() === String(id)));
  }
  const step = basicsApp.uniquenessSearch.doubleGuardianStep(record, state.cand, core);
  assert.equal(Array.from(step.doubleGuardianPreview.orangeAtoms).sort().join(),
    '36:2,37:2,40:1,41:3,47:1,50:2');
  assert.equal(Array.from(step.externalGuardAtoms).sort().join(),
    '27:1,27:2,28:1,28:2,28:3,29:1,29:3,43:2,51:1,52:3');
  assert.ok(state.verifyEliminationsByCompletion(record.eliminations).ok);
  assert.ok(state.applyCycleChoice(state.snapshotState(), [], { step }));
  assert.equal(atomKeys(state.lastRemoved), '40:1');
  console.log(step.desc);
}

checkTwentyCellGivensAfterBasics()
  .then(checkSurplusGuardianAfterBasics)
  .then(checkSixteenCellEightDigitGivensAfterBasics)
  .then(checkPincerTupleGuardiansAfterBasics)
  .then(checkThreeCountExchangeSeatsAfterBasics)
  .then(checkNineDigitGivensAfterBasics)
  .then(checkThreeDigitGivensAfterBasics)
  .then(checkFourDigitGivensAfterBasics)
  .then(checkThreeRectangleGivensAfterBasics)
  .then(checkEntangledGuardiansAfterBasics)
  .then(checkThreeEntangledGuardiansAfterBasics)
  .then(checkFourEntangledGuardiansAfterBasics)
  .then(checkMixedEntangledGuardiansAfterBasics)
  .then(checkMixedFourCountPencilmarks)
  .then(checkMixedFourEntangledGuardiansAfterBasics)
  .then(checkLayeredGuardiansAfterBasics)
  .then(checkLayeredSeatChoiceExample)
  .then(checkThreeLayerExample)
  .then(checkThreeEscapeEntangledGuardiansAfterBasics)
  .then(checkEightDigitSectorBoundary)
  .then(checkGroupedDoubleGuardianTrade)
  .then(checkFiveDigitSharedLineGuardianAfterBasics)
  .then(checkFiveDigitSharedSecondGuardianAfterBasics)
  .then(checkLargerSharedSecondGuardiansAfterBasics)
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
