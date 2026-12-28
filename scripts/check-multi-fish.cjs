const assert = require('node:assert/strict');
require('../src/browser-core.js');
require('../src/multi-fish-core.js');
const core = globalThis.StormDoku;
const grid = core.decode('000504000010000070003000900500090002000200040800007006007000100090050030000802000');
const solved = core.solveDlx(grid, 2);
assert.equal(solved.count, 1);
for (const almost of [false, true]) {
  const reports = globalThis.StormDokuMultiFish.find(core.allCandidates(grid), grid, core,
    { almost, includeLinks: true, maxSize: 2, maxStates: 1000, maxResults: 1 });
  assert.ok(reports.length, `${almost ? 'Almost ' : ''}Multi-Fish must find a result`);
  for (const report of reports) {
    assert.equal(Boolean(report.fins.length), almost);
    for (const e of report.eliminations) assert.notEqual(solved.solution[e.cell], e.digit);
    assert.ok(report.xorLinks.length, 'Expected a proved XOR link');
    for (const link of report.xorLinks) {
      assert.ok(link.group.every(c => core.peersOf(link.target).includes(c)));
      const truths = Number(solved.solution[link.target] === link.digit)
        + link.group.filter(c => solved.solution[c] === link.digit).length;
      assert.equal(truths, 1);
    }
  }
  console.log(`${almost ? 'Almost Multi-Fish' : 'Multi-Fish'}: ${reports.length} reports checked`);
}
