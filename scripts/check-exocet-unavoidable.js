const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'exocet-core', 'app-exocet-search']) require('../src/' + file);
const core = global.StormDoku, app = global.StormDokuApp;
const fixtures = require('./exocet-unavoidable-fixtures');
const { checkRendering } = require('./exocet-render-harness');
const identity = Array.from({ length: 9 }, (_, i) => i);
const permutations = [identity, [8,7,6,5,4,3,2,1,0], [3,5,4,7,6,8,2,0,1]];
function validate(threat) {
  const cert = threat.certificate, cells = cert.cells;
  const domains = new Map(threat.domains.map(item => [item.cell, item.digits]));
  const groups = cert.kind === 'bivalve-complement' ? [cert.assignments] : cert.footprints.map(entry => entry.assignments);
  for (const [a,b] of groups) {
    assert.notDeepEqual(a,b);
    for (const values of [a,b]) cells.forEach((cell,i) => assert.ok(domains.get(cell).includes(values[i])));
    for (const unit of core.UNITS.slice(0,27)) {
      const indices = cells.flatMap((cell,i) => unit.includes(cell) ? [i] : []);
      const x = indices.map(i => a[i]).sort(), y = indices.map(i => b[i]).sort();
      assert.equal(new Set(x).size, x.length); assert.deepEqual(x,y, 'Every house footprint must survive the swap');
    }
  }
  assert.ok(threat.removedGuardians.length);
  for (const removal of threat.removedGuardians) {
    assert.ok(threat.cells.includes(removal.cell));
    assert.ok(removal.by.length && removal.by.every(item => item.digit === removal.digit && core.peersOf(removal.cell).includes(item.cell)));
  }
}
let searches = 0;
for (const fixture of fixtures) for (const rowMap of permutations) for (const transpose of [false,true]) {
  const layout = app.toyMath.structuralPermutation(rowMap, permutations[1], transpose), relabel = d => 10-d;
  const original = fixture.rows.join(' ').split(' ').map(value => [...value].map(Number));
  const marks = app.toyMath.mapCandidates(original.map(values => values.map(relabel)), layout), grid = Array(81).fill(0);
  const options = { mode: 'JR', includePom: false, includeDouble: false };
  const ordinary = core.exocet.find(marks, grid, options);
  const solve = core.solveDlx, count = core.countSolutionsDlx;
  core.solveDlx = core.countSolutionsDlx = () => { throw Error('No solution lookup in compatibility proofs'); };
  let report;
  try { report = core.exocet.find(marks, grid, { ...options, includeUniqueness: true }); }
  finally { core.solveDlx = solve; core.countSolutionsDlx = count; }
  assert.deepEqual(report.results.filter(item => !item.requiresUnique), ordinary.results);
  const record = report.results.find(item => item.requiresUnique && item.base.every(cell => fixture.base.map(c => layout[c]).includes(cell))
    && item.uniquenessArgument.restrictedPairs.flatMap(pair => pair.threats).some(threat => threat.family === fixture.family));
  assert.ok(record, fixture.family + ' must be found after transformation');
  for (const expected of fixture.expected) assert.ok(record.eliminations.some(item => item.cell === layout[expected.cell] && item.digit === relabel(expected.digit)));
  for (const threat of record.uniquenessArgument.restrictedPairs.flatMap(pair => pair.threats).filter(item => item.certificate)) validate(threat);
  const text = app.exocetSearch.format(record, core);
  assert.ok(text.includes(fixture.family) && text.includes('assuming a unique solution') && text.includes('removes'));
  const step = checkRendering(record, marks, grid);
  assert.ok(step.exocetPreview.uniqueness.size);
  const disabled = core.exocet.find(marks, grid, { ...options, includeUniqueness: true, includeUnavoidableCompatibility: false });
  assert.ok(!disabled.results.some(item => item.requiresUnique && item.uniquenessArgument.restrictedPairs.flatMap(pair => pair.threats).some(threat => threat.family === fixture.family)));
  searches++;
}
// A nine-cell trivalve formation needs a universal footprint proof, not merely two fillings.
{
  const cells = [0,3,6,9,12,15,18,21,24], domains = Array.from({length:81}, () => [1,2,3,4,5,6,7,8,9]);
  cells.forEach(cell => { domains[cell] = [1,2,3]; });
  const cert = core.exocet.verifyUnavoidableFootprints(cells, domains);
  assert.ok(cert); assert.equal(cert.cells.length, 9);
  assert.equal(core.exocet.verifyUnavoidableFootprints(cells, domains, 1), null, 'Incomplete enumeration proves nothing');
  const marks = domains.map(values => [...values]), grid = Array(81).fill(0);
  const truths = [{cell:27,digit:4},{cell:28,digit:5},{cell:57,digit:5}], base = [27,28];
  assert.equal(core.exocet.unavoidableWitness(core.exocet.createContext(marks,grid),base,truths,grid),null,
    'An unchanged construct cannot be attributed to the base assumption');
  marks[0].push(4); marks[3].push(5);
  const witness = core.exocet.unavoidableWitness(core.exocet.createContext(marks,grid),base,truths,grid);
  assert.ok(witness && witness.family === 'eUR' && witness.cells.length === 9); validate(witness);
  assert.equal(core.exocet.unavoidableWitness(core.exocet.createContext(marks,grid,
    {maxUnavoidableStates:1,maxUnavoidableVerifyStates:1}),base,truths,grid),null);
  const minimal = [0,3,6,9,12,15];
  minimal.forEach((cell,i) => { domains[cell] = [[1,2],[2,3],[1,3]][i%3]; });
  assert.ok(core.exocet.verifyUnavoidableFootprints(minimal, domains));
  domains[0] = [1,2,4];
  assert.equal(core.exocet.verifyUnavoidableFootprints(minimal, domains), null, 'Singleton footprints invalidate the universal claim');
}
// Full BUG: restore explicit truths outside an 18-cell two-digit complement.
{
  const seed = Array.from({length:81}, (_,cell) => (Math.floor(cell/9)*3 + Math.floor(cell/27) + cell%9)%9+1);
  const cells = seed.flatMap((digit,cell) => [5,6].includes(digit) ? [cell] : []), target = cells[0];
  const marks = seed.map(digit => [digit]), grid = [...seed], truths = [];
  cells.forEach(cell => { marks[cell] = [5,6]; grid[cell] = 0; }); marks[target].push(3);
  for (const cell of core.peersOf(target).filter(cell => seed[cell] === 3)) {
    marks[cell] = [3,7]; grid[cell] = 0; truths.push({cell,digit:3});
  }
  const first = truths[0].cell, other = core.peersOf(first).find(cell => [1,2].includes(seed[cell]));
  marks[other] = [seed[other],7]; grid[other] = 0; truths.push({cell:other,digit:seed[other]});
  const witness = core.exocet.unavoidableWitness(core.exocet.createContext(marks,grid), [first,other], truths,grid);
  assert.ok(witness); assert.equal(witness.family,'B.U.G'); validate(witness);
  for (const rowMap of permutations) for (const transpose of [false,true]) {
    const layout = app.toyMath.structuralPermutation(rowMap,permutations[1],transpose), relabel = d => 10-d;
    const mapped = app.toyMath.mapCandidates(marks.map(values => values.map(relabel)),layout);
    const mappedGrid = app.toyMath.mapValues(grid.map(d => d ? relabel(d) : 0),layout);
    const result = core.exocet.unavoidableWitness(core.exocet.createContext(mapped,mappedGrid),[first,other].map(c => layout[c]),
      truths.map(item => ({cell:layout[item.cell],digit:relabel(item.digit)})),mappedGrid);
    assert.ok(result && result.family === 'B.U.G'); validate(result);
  }
  assert.equal(core.exocet.unavoidableWitness(core.exocet.createContext(marks,grid,{variantSettings:{diagonal:true}}), [first,other],truths,grid),null);
}
console.log('Exocet unavoidable compatibility: ' + searches + ' transformed eUR/BUG-Lite searches, full BUG, certificates, negative controls and four-view highlights passed.');
