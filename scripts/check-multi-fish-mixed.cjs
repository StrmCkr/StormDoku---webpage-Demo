const assert = require('node:assert/strict');
require('../src/browser-core.js');
require('../src/multi-fish-core.js');
const core = globalThis.StormDoku;
const search = globalThis.StormDokuMultiFish;
const grid = core.decode('000504000010000070003000900500090002000200040800007006007000100090050030000802000');
const candidates = core.allCandidates(grid);
const result = search.find(candidates, grid, core, { withStats: true, maxResults: 3,
  capacity: false, mixedTruths: false });
const mixed = result.reports.filter(r => r.truths);
assert.ok(mixed.length, 'Expected an automatically discovered mixed certificate');
for (const report of mixed) {
  assert.ok(search.verify(report, candidates, grid, core), 'Invalid rank-zero certificate');
  assert.ok(report.links.some(l => l.kind === 'cell'));
  assert.ok(report.links.some(l => l.kind === 'house'));
  for (const e of report.eliminations) {
    const constrained = candidates.map(ds => [...ds]);
    constrained[e.cell] = [e.digit];
    assert.equal(core.solveSukaku(constrained, grid, 1).count, 0, `Unsafe elimination ${e.cell}:${e.digit}`);
  }
  assert.equal(search.verify({ ...report, links: report.links.slice(1) }, candidates, grid, core), false);
}
console.log(`Mixed Multi-Fish: ${mixed.length} automatic rank-zero certificates verified`);

// Forum example, row truths and mixed column/cell links. Check the published
// structure independently of the search ordering and its work budget.
const forumGrid = core.decode('12.3.....4.5...6...7.....2.6..1..3....453.........8..9...45.1.........8......2..7'.replace(/[^1-9]/g, '0'));
const houseSets = (digits, offset, indices) => indices.flatMap(n => [...digits].map(digit =>
  ({ kind: 'house', sector: offset + n - 1, digit: Number(digit) })));
const forumProof = {
  truths: houseSets('2789', 0, [2, 4, 5, 7]),
  links: [...houseSets('89', 9, [2]), ...houseSets('79', 9, [6, 8]), ...houseSets('28', 9, [9]),
    ...[[2,4],[2,5],[4,3],[4,5],[5,1],[5,7],[7,1],[7,3]].map(([r,c]) =>
      ({ kind: 'cell', cell: (r - 1) * 9 + c - 1 }))],
};
assert.ok(search.verify(forumProof, core.allCandidates(forumGrid), forumGrid, core),
  'Published mixed row/column/cell certificate must balance');
console.log('Published mixed row/column/cell certificate balances.');

// Two row truths, three covers. The target uses both b1 and c1.
const capacityGrid = Array(81).fill(0);
const capacityMarks = Array.from({ length: 81 }, () => [2,3,4,5,6,7,8,9]);
for (const c of [0,1,9,27,31]) capacityMarks[c].push(1);
const capacityProof = {
  truths: houseSets('1', 0, [1,4]),
  links: [...houseSets('1', 9, [1]), ...houseSets('1', 18, [1,5])],
  rank: 1, eliminations: [{ cell: 9, digit: 1 }],
};
assert.ok(search.verify(capacityProof, capacityMarks, capacityGrid, core));
assert.equal(search.verify({ ...capacityProof, rank: 0 }, capacityMarks, capacityGrid, core), false);
assert.equal(search.verify({ ...capacityProof, eliminations: [{ cell: 31, digit: 1 }] }, capacityMarks, capacityGrid, core), false);
console.log('n × (n+1) capacity and non-elimination checked.');
