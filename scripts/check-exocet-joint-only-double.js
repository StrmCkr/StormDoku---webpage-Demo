const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'exocet-core', 'app-exocet-search']) require('../src/' + file);
const core = global.StormDoku;
const ui = global.StormDokuApp.exocetSearch;
const { checkRendering } = require('./exocet-render-harness');

function checkOutsideRemoval(record, marks, grid, cell, digit) {
  const footprint = new Set([...record.base, ...[...record.coverProof.extraAhs, ...record.coverProof.covers]
    .flatMap(node => [...node.atoms, ...(node.fixed || [])].map(item => item.cell))]);
  assert.ok(!footprint.has(cell), 'the test candidate must lie outside every base and cover');
  const ctx = core.exocet.createContext(marks, grid);
  function canPlace(extraAhs) {
    const requirements = [...record.coverProof.covers.map(cover => ({ ...cover, digits: record.digits })), ...extraAhs]
      .flatMap(node => node.digits.map(value =>
        [...node.atoms, ...(node.fixed || [])].filter(item => item.digit === value)))
      .sort((a, b) => a.length - b.length);
    const choices = [...record.base.map(baseCell => marks[baseCell].map(value => ({ cell: baseCell, digit: value }))),
      ...requirements];
    const compatible = (index, selected) => index === choices.length || choices[index].some(item =>
      selected.every(other => ctx.distinct(item, other)) && compatible(index + 1, [...selected, item]));
    return compatible(0, [{ cell, digit }]);
  }
  assert.ok(canPlace([]), 'the original ALS and covers must allow the outside candidate');
  if (record.coverProof.extraAhs.length === 2) {
    for (const node of record.coverProof.extraAhs) {
      assert.ok(canPlace([node]), 'either extra cover on its own must allow this candidate');
    }
  }
  assert.ok(!canPlace(record.coverProof.extraAhs), 'only the combined proof excludes the outside candidate');
  const step = checkRendering(record, marks, grid);
  assert.ok(step.elim.items.some(item => item.cell === cell && item.digit === digit));
}
const rows = [
  '12567 23567 12357 4 135678 1678 5678 1568 9',
  '4 567 157 1678 15678 9 2 3 1678',
  '15679 8 13579 1367 2 167 567 156 4',
  '12579 24579 6 1278 1478 3 4589 14589 18',
  '8 347 1347 5 9 1467 346 146 2',
  '1259 23459 123459 1268 1468 1468 345689 7 1368',
  '3 2467 247 9 14678 14678 4678 2468 5',
  '5679 45679 8 367 3467 2 1 469 367',
  '2679 1 2479 3678 34678 5 346789 24689 3678',
];
const candidates = rows.join(' ').split(' ').map(value => Array.from(value, Number));
const grid = candidates.map(values => values.length === 1 ? values[0] : 0);
core.solveDlx = () => { throw new Error('Double Exocet must use the candidate proof'); };
const report = core.exocet.find(candidates, grid, { mode: 'Plain', maxPlainChecks: 1 });
const proof = report.results.find(record => record.proofKind === 'mixed-base-double'
  && record.coverProof.jointOnly && record.base.join() === '5,23');
assert.ok(proof);
assert.equal(proof.legalAssignments, 392);
assert.deepEqual(proof.coverProof.extraAhs.map(node => node.sector), [17]);
assert.deepEqual(proof.coverProof.covers.map(node => node.sector), [1, 4, 6]);
assert.deepEqual(proof.coverProof.covers[1].fixed, [{ cell: 36, digit: 8 }]);
assert.equal(proof.eliminations.length, 31);
const text = ui.format(proof, core);
assert.equal(text, 'Almost Exocet · ALS/AHS DOF: ALS DOF 2: b2p39 {1678}'
  + '; AHS covers {1678}: r2c23459 + r5c23678 + r7c235678; Almost cover: AHS DOF 1: r24689c9 {1678}; fixed r5c1=8'
  + ' => r136c36<>1, r2c39<>1, r4c18<>1, r5c68<>1, r17c5<>1, r3c4<>1, r6c1<>1, '
  + 'r5c3<>347, r7c56<>48, r7c6<>67, r28c2<>7, r9c789<>8, r1c5<>8');
const step = ui.stepFromRecord(proof, candidates, grid, text);
assert.equal(step.elim.items.length, 31);
assert.deepEqual(step.placements, [{ cell: 38, digit: 1 }, { cell: 59, digit: 1 }]);
const preview = step.exocetPreview;
assert.deepEqual(preview.placements, new Set([38, 59]));
assert.equal(preview.marks.get('38:1'), 'placement');
assert.equal(preview.marks.get('59:1'), 'placement');
assert.deepEqual(preview.base, new Set([5, 23]));
assert.deepEqual(preview.linkedAhs, new Set([...proof.coverProof.covers, ...proof.coverProof.extraAhs]
  .flatMap(node => node.atoms.map(item => item.cell))));
assert.equal(preview.marks.get('5:6'), 'base');
assert.equal(preview.marks.get('35:1'), 'ahs');
assert.equal(preview.marks.get('10:6'), 'ahs');
const classes = [];
ui.markPreview({ classList: { add: name => classes.push(name) } }, preview, '17:6', false);
assert.deepEqual(classes, ['ahs-record-digit']);
checkOutsideRemoval(proof, candidates, grid, 45, 1);
console.log('Almost Exocet with one extra cover verified: 31 eliminations, exact Eureka and base/cover highlights.');

const senior = core.exocet.find(candidates, grid, { mode: 'SR' }).results.find(record =>
  record.generalizedCross && record.base.join() === '5,23'
  && record.targets.includes(17) && record.targets.includes(58)
  && record.crossLines.length === 4 && [1, 4, 6, 17].every(sector => record.crossLines.includes(sector)));
assert.ok(senior, 'the exact mixed-house Senior proof must be found');
assert.equal(senior.legalAssignments, 44);
assert.ok(senior.eliminations.some(({ cell, digit }) => cell === 59 && digit === 4));
const seniorText = ui.format(senior, core);
assert.match(seniorText, /r7c56<>48/);
assert.equal(seniorText.split(' => ')[1], core.formatRemovals(senior.eliminations));
const seniorStep = ui.stepFromRecord(senior, candidates, grid, seniorText);
assert.ok(seniorStep.elim.items.some(({ cell, digit }) => cell === 59 && digit === 4));
assert.deepEqual(seniorStep.placements, [{ cell: 38, digit: 1 }, { cell: 59, digit: 1 }]);
for (const cell of [38, 59]) {
  assert.ok(seniorStep.exocetPreview.placements.has(cell));
  assert.equal(seniorStep.exocetPreview.marks.get(cell + ':1'), 'placement');
}

// A synthetic candidate grid with a completion and a removal that needs both extra AHS covers.
const tripleRows = [
  '12345679 12345679 23459 23459 12345679 167 12345679 1234579 23459',
  '23459 1234569 12345679 12345679 23459 23459 23459 23459 12345679',
  '2345679 1234579 1234579 23459 1234569 167 1234569 12345679 23459',
  '12345679 23459 2345679 12345679 12345679 1234569 234579 1234579 23459',
  '23459 12345679 1234569 23459 23459 12345679 23459 12345679 23459',
  '12345679 1234579 1234579 23459 234569 1234569 1234569 12345679 1234579',
  '23459 12345679 23459 23459 12345679 12345679 23459 234569 1234569',
  '12345679 2345679 1234569 2345679 12345679 12345679 12345679 2345679 12345679',
  '12345679 1234569 12345679 1234579 1234579 12345679 12345679 1234579 23459',
];
const tripleCandidates = tripleRows.join(' ').split(' ').map((value, cell) =>
  Array.from(cell === 5 || cell === 23 ? value : value + '8', Number));
const witness = Array.from('123456789457189236689327514246713958871594362935268471364971825598632147712845693', Number);
assert.ok(witness.every((digit, cell) => tripleCandidates[cell].includes(digit)));
const emptyGrid = Array(81).fill(0);
const transpose = cell => cell % 9 * 9 + Math.floor(cell / 9);
for (const transform of [cell => cell, transpose]) {
  const marks = tripleCandidates.map((_, cell) => tripleCandidates[transform(cell)]);
  const { results } = core.exocet.find(marks, emptyGrid, { mode: 'Plain', maxPlainChecks: 1, maxPlainBaseDigits: 3 });
  const family = results.filter(record => record.base.join() === [transform(5), transform(23)].join());
  assert.equal(family.length, 1, 'the Single and both Doubles have no eliminations');
  const triple = family[0];
  assert.equal(triple.proofKind, 'mixed-base-cover');
  assert.ok(triple.coverProof.jointOnly);
  assert.equal(triple.legalAssignments, 1632);
  assert.deepEqual(triple.eliminations, [{ cell: transform(68), digit: 7 }]);
  const eureka = ui.format(triple, core);
  if (transform(68) === 68) assert.equal(eureka,
    'Almost Almost Exocet · ALS/AHS DOF: ALS DOF 1: b2p39 {167}; AHS covers {167}: r2c2349 + r5c2368 + r7c25689'
    + '; Almost cover: AHS DOF 1: r2489c4 {167}; Almost cover: AHS DOF 1: r2678c9 {167} => r8c6<>7');
  const { exocetPreview: preview } = ui.stepFromRecord(triple, marks, emptyGrid, eureka);
  assert.equal(preview.marks.get(transform(5) + ':1'), 'base');
  assert.equal(preview.marks.get(transform(30) + ':1'), 'ahs');
  assert.equal(preview.marks.get(transform(53) + ':1'), 'ahs');
  assert.equal(preview.marks.get(transform(10) + ':1'), 'ahs');
  const overlap = transform(12) + ':1';
  assert.equal(preview.marks.get(overlap), 'ahs');
  assert.ok(preview.coverMarks.has(overlap));
  checkOutsideRemoval(triple, marks, emptyGrid, transform(68), 7);
}
console.log('Almost Exocet with two extra covers verified in both orientations.');

// Widen column AHSs while retaining the same completion and cover cells.
const variants = [
  { expanded: [8], dofs: [1, 2], assignments: 1988, left: 'r2489c4' },
  { expanded: [3, 8], dofs: [2, 2], assignments: 2274, left: 'r12489c4' },
];
for (const variant of variants) {
  const widened = tripleCandidates.map((values, cell) => variant.expanded.includes(cell) ? [...values, 1] : values);
  for (const transform of [cell => cell, transpose]) {
    const marks = widened.map((_, cell) => widened[transform(cell)]);
    const { results } = core.exocet.find(marks, emptyGrid, {
      mode: 'Plain', maxPlainChecks: 1, maxPlainBaseDigits: 3,
    });
    const sectors = transform(1) === 1 ? [1, 4, 6] : [10, 13, 15];
    const baseSectors = transform(1) === 1 ? [12, 17] : [3, 8];
    const family = results.filter(record => record.base.join() === [transform(5), transform(23)].join()
      && record.coverProof?.covers.map(node => node.sector).join() === sectors.join());
    assert.equal(family.length, 1);
    const triple = family[0];
    assert.equal(triple.proofKind, 'mixed-base-cover');
    assert.equal(triple.legalAssignments, variant.assignments);
    const ahs = triple.coverProof.extraAhs;
    assert.deepEqual(ahs.map(node => node.sector), baseSectors);
    assert.deepEqual(ahs.map(node => [node.dof, node.digits]), variant.dofs.map(dof => [dof, [1, 6, 7]]));
    assert.deepEqual(triple.eliminations, [{ cell: transform(68), digit: 7 }]);
    const text = ui.format(triple, core);
    if (transform(68) === 68) assert.equal(text,
      'Almost Almost Exocet · ALS/AHS DOF: ALS DOF 1: b2p39 {167}; AHS covers {167}: r2c2349 + r5c2368 + r7c25689'
      + '; Almost cover: AHS DOF ' + variant.dofs[0] + ': ' + variant.left + ' {167}'
      + '; Almost cover: AHS DOF 2: r12678c9 {167} => r8c6<>7');
    const { exocetPreview: preview } = ui.stepFromRecord(triple, marks, emptyGrid, text);
    for (const cell of [12, 17]) {
      const atom = transform(cell) + ':1';
      assert.equal(preview.marks.get(atom), 'ahs');
      assert.ok(preview.coverMarks.has(atom));
    }
    checkOutsideRemoval(triple, marks, emptyGrid, transform(68), 7);
  }
  console.log('Same-digit AHS DOFs ' + variant.dofs.join(' + ')
    + ' verified: both covers are required for the removal and both render as covers in all four views.');
}

const sameDigitDof2Rows = [
  '9 8 1234 7 134 124 6 12345 1345',
  '7 5 1234 12346 13469 12469 239 8 1349',
  '124 123 6 12348 5 12489 2379 12349 13479',
  '5 12367 1237 1268 16789 126789 4 1239 13789',
  '1268 4 127 1268 16789 3 25789 1259 15789',
  '128 1237 9 5 1478 12478 2378 6 1378',
  '3 679 47 468 2 45678 1 459 45689',
  '146 1679 8 1346 13467 14567 359 3459 2',
  '1246 126 5 9 13468 1468 38 7 3468',
];
const sameDigitCandidates = sameDigitDof2Rows.join(' ').split(' ').map(value => Array.from(value, Number));
const sameDigitGrid = sameDigitCandidates.map(values => values.length === 1 ? values[0] : 0);
const sameDigitReport = core.exocet.find(sameDigitCandidates, sameDigitGrid, { mode: 'Plain', maxPlainChecks: 1 });
const sameDigitDouble = sameDigitReport.results.find(record => record.proofKind === 'mixed-base-double'
  && record.coverProof.jointOnly && record.base.join() === '4,5'
  && record.coverProof.extraAhs[0].sector === 1
  && record.coverProof.covers.map(cover => cover.sector).join() === '11,12,16');
assert.ok(sameDigitDouble, 'the same-digit DOF 2 AHS must be used as an extra cover');
assert.equal(sameDigitDouble.coverProof.extraAhs[0].dof, 2);
assert.equal(sameDigitDouble.legalAssignments, 112);
assert.deepEqual(sameDigitDouble.eliminations.map(({ cell, digit }) => cell * 10 + digit),
  [21,43,71,81,111,113,121,131,133,141,173,174,179,211,214,231,234,251,261,281,
    301,311,321,351,361,391,401,441,451,461,531,631,641,663,664,666,671,681,761,771]);
const sameDigitText = ui.format(sameDigitDouble, core);
assert.match(sameDigitText, /^Almost Exocet · ALS\/AHS DOF: ALS DOF 2: b2p23 \{1234\}/);
assert.match(sameDigitText, /r12457c3 \+ r234578c4 \+ r134578c8; Almost cover: AHS DOF 2: r2c345679 \{1234\} => /);
const sameDigitStep = checkRendering(sameDigitDouble, sameDigitCandidates, sameDigitGrid);
assert.deepEqual(sameDigitStep.placements, [{ cell: 17, digit: 1 }, { cell: 66, digit: 1 }]);
console.log('Almost Exocet with a same-digit DOF 2 cover verified: 40 eliminations and two placements.');
