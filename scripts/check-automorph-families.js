const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'app-toy-catalog', 'app-toy-automorph-view']) {
  require('../src/' + file);
}
const { toyMath: math, toyCatalog: catalog, toyAutomorphView: view } = global.StormDokuApp;
const core = global.StormDoku;
const families = Object.keys(catalog.familyLabels);
const records = catalog.getRecords();
const transform = math.structuralPermutation([1, 0, 2, 5, 3, 4, 7, 8, 6], [2, 0, 1, 4, 5, 3, 8, 6, 7], true);
const inverse = [];
transform.forEach((target, cell) => { inverse[target] = cell; });
for (const [family, entries] of Object.entries(records)) for (const record of entries) {
  if (record.testedSequence !== record.sequence) continue;
  for (const permutation of [record.permutation,
    math.composePermutations(math.composePermutations(inverse, record.permutation), transform)]) {
    const classified = catalog.classify(permutation);
    assert.equal(classified?.M, record.M, record.name + ' conjugacy class');
    assert.equal(classified.family, family, record.name + ' family');
    const labelled = catalog.classifyComplete([{ permutation, mapping: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] }], families).records[0];
    assert.ok(labelled.label.startsWith(catalog.familyLabels[family] + ' · '));
    if (record.M === 10) assert.equal(labelled.label, 'Fixed Boxes · Mini-Diagonals (MD) · Class 10');
  }
}
const listed = [];
for (const transposed of [false, true]) for (const order of ['123456789', '654798312', '897321465']) {
  const axis = Array.from(order, value => Number(value) - 1);
  listed.push({ permutation: math.structuralPermutation(axis, axis, transposed), mapping: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] });
}
const classifiedList = catalog.classifyComplete(listed, families);
assert.deepEqual(classifiedList.records.map(entry => entry.classId), [undefined, 22, 22, 37, 43, 43]);
assert.equal(classifiedList.records[0].label, 'Identity');
assert.equal(classifiedList.classTotal, 3);
assert.equal(classifiedList.matchedFamilyCount, 2);
assert.equal(classifiedList.matches.get('triangular').length, 2);
assert.equal(classifiedList.matches.get('diagonal').length, 3);
assert.equal(classifiedList.matches.get('fixedBoxes').length, 0);
const puzzle = core.decode('2.4.....7....72.6.7..8...1...53.8....4.....53.2.5..6.......91.6.91.8....4...3.9..');
const solution = core.solveDlx(puzzle, 2).solution;
const noShortcutRecords = Object.fromEntries(families.map(family => [family, []]));
const latestGrid = core.decode('006052800020300000400009002030000206800020500207000010500280007000001020002400900');
for (const values of [puzzle, solution, math.mapValues(puzzle, transform), latestGrid]) {
  const expectedClasses = values === latestGrid ? [37, 79] : [22, 37, 43];
  const expectedTotal = values === latestGrid ? 4 : 6;
  const report = math.searchAutomorphisms(families, noShortcutRecords, values, values, values, true, {
    normalizedKey: math.normalizedValueKey, mapValues: math.mapValues, digitPatternMap: math.digitPatternMap,
    verifyDigitMap: math.verifyDigitMap, isIdentity: math.isIdentityPermutation, preserves: () => true,
    complete: values => catalog.completeSearch(values, () => true),
  });
  assert.equal(report.namedTotal, 0, 'Missing shortcuts must not hide complete-search classes');
  assert.equal(report.total, expectedTotal);
  assert.equal(report.classTotal, expectedClasses.length);
  assert.equal(report.matchedFamilyCount, 2);
  assert.equal(report.unclassifiedTotal, 0);
  assert.deepEqual([...new Set(report.completeMatches.map(entry => entry.classId).filter(Boolean))].sort((a, b) => a - b), expectedClasses);
  for (const entry of report.completeMatches) {
    assert.ok(math.verifyDigitMap(math.mapValues(values, entry.permutation), values, entry.mapping));
    if (entry.family) assert.ok(entry.label.startsWith(catalog.familyLabels[entry.family] + ' · '));
  }
  const nodes = [];
  const doc = {
    createElement(tag) {
      const node = { tag, ownerDocument: doc, textContent: '', children: [], appendChild(child) { this.children.push(child); } };
      nodes.push(node); return node;
    },
    createTextNode(textContent) { const node = { textContent }; nodes.push(node); return node; },
  };
  view.renderSearch({ results: doc.createElement('div') }, { ...report, fullFamilySearch: true,
    mode: 'test grid', familyNames: families, labels: catalog.searchFamilyLabels,
    completeLabel: math.automorphismLabel, formatMap: math.formatDigitMap });
  assert.ok(nodes.some(node => node.textContent === `Identified ${expectedClasses.length} symmetry classes across 2 of 6 families.`));
  assert.equal(nodes.filter(node => node.tag === 'strong').length, report.total, 'Each automorphism is listed exactly once');
  assert.equal(nodes.filter(node => node.tag === 'strong' && node.textContent === 'Identity').length, 1);
  assert.ok(nodes.some(node => node.textContent === 'Automorphisms · Self-mapping (1)'));
  for (const entry of report.completeMatches) {
    const expected = report.completeMatches.filter(other => other.label === entry.label).length;
    assert.equal(nodes.filter(node => node.tag === 'strong' && node.textContent === entry.label).length, expected);
  }
  for (const id of expectedClasses) assert.ok(nodes.some(node => node.textContent.includes('Class ' + id)));
  const resultItems = nodes.filter(node => node.tag === 'li' && node.children.some(child => child.tag === 'strong'));
  for (const entry of report.completeMatches) {
    assert.ok(resultItems.some(item => item.children.some(child => child.textContent === entry.label)
      && item.children.some(child => child.tag === 'div' && child.textContent === math.automorphismLabel(entry))
      && item.children.some(child => child.tag === 'div' && child.textContent === 'Digit mapping: ' + math.formatDigitMap(entry.mapping))),
    'Each result must keep its class, exact row/column transform and digit mapping visible together');
  }
  assert.ok(!nodes.some(node => node.textContent.startsWith('Named shortcut checks')));
}
const identity = listed[0];
const identityOnly = catalog.classifyComplete([identity], families);
assert.equal(identityOnly.classTotal, 0);
assert.equal(identityOnly.matchedFamilyCount, 0);
const unknown = catalog.classifyComplete([{ permutation: math.structuralPermutation(
  [1, 0, 2, 3, 4, 5, 6, 7, 8], [0, 1, 2, 3, 4, 5, 6, 7, 8], false) }], families);
assert.equal(unknown.unclassifiedTotal, 1);
assert.equal(unknown.records[0].label, 'Unclassified symmetry');
console.log('Automorphism family reporting verified: actual classes, transformed layouts, identity and unclassified results.');
