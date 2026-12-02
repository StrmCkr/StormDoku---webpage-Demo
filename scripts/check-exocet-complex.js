const assert = require('node:assert/strict');
const vm = require('node:vm');
global.window = global;
for (const file of ['browser-core', 'app-exocet-search', 'search-worker-source']) require('../src/' + file);
const { checkRendering, checkProofSwitch } = require('./exocet-render-harness');

// Both reports use the same givens. Allow the search to find the hidden single,
// base, mixed/parallel houses, and target groups from the original pencilmarks.
const core = global.StormDoku;
const grid = core.decode('001209000070001060200070009000040006005000000800007401098010030100700900000098010');
const candidates = core.allCandidates(grid);
const messages = [];
const self = { postMessage: message => messages.push(structuredClone(message)) };
const sandbox = vm.createContext({ self });
vm.runInContext(global.StormDokuSearchWorkerSource, sandbox);
for (const method of ['solveDlx', 'countSolutionsDlx', 'solveFully', 'countSolutions']) {
  sandbox.StormDoku[method] = () => { throw new Error('Complex Exocet must use pencilmarks'); };
}
self.onmessage({ data: { id: 1, type: 'exocet', payload: { mode: 'Complex', candidateGrid: candidates, grid } } });
self.onmessage({ data: { id: 2, type: 'exocet', payload: { mode: 'Complex-David', candidateGrid: candidates, grid } } });
const champagneReply = messages.find(message => message.id === 1 && message.type !== 'progress');
const davidReply = messages.find(message => message.id === 2 && message.type !== 'progress');
assert.ok(champagneReply?.result, JSON.stringify(champagneReply));
assert.ok(davidReply?.result, JSON.stringify(davidReply));
assert.equal(champagneReply.result.mode, 'Complex');
assert.equal(davidReply.result.mode, 'Complex-David');
const reply = { result: { mode: 'Complex', results: [...champagneReply.result.results, ...davidReply.result.results] } };
const cell = name => (+name[1] - 1) * 9 + +name[3] - 1;
const cases = [
  {
    base: [4, 13], houses: [2, 5, 7, 22], targets: [[32], [30, 39, 48]], count: 43,
    groups: [
      ['r4c6', '23'], ['r4c4 r5c4', '8'], ['r4c4 r6c4', '5'], ['r1c5 r2c5', '8'],
      ['r2c4 r3c4 r3c6 r6c5 r8c5', '5'],
      ['r1c1 r1c2 r1c8 r1c9 r2c1 r2c9 r4c7 r4c8 r7c6 r7c7 r7c9 r9c2 r9c7 r9c9', '5'],
      ['r3c8 r8c2 r8c6 r8c8', '5'], ['r3c2', '3468'], ['r6c8', '29'], ['r8c9', '248'],
      ['r1c8 r4c8 r5c8', '8'],
    ],
  },
  {
    base: [57, 75], houses: [0, 1, 2, 5, 7], targets: [[23], [1, 19]], count: 36,
    groups: [
      ['r1c2', '3456'], ['r3c2', '346'], ['r3c6', '5'],
      ['r2c4 r3c4 r4c4 r6c4 r7c6 r8c5 r8c6', '5'],
      ['r4c7 r4c8 r7c7 r7c9 r9c2 r9c7 r9c9', '5'],
      ['r1c1 r1c8 r1c9 r2c1 r2c9 r3c8 r6c5 r8c2 r8c8', '5'],
      ['r6c8', '29'], ['r8c9', '248'],
    ],
  },
];
const records = [];
for (const { base, houses, targets, count, groups } of cases) {
  const record = reply.result.results.find(item => item.base.join() === base.join()
    && item.complexProof.truthHouses.join() === houses.join()
    && item.targetGroups.map(group => group.cells.join()).join('|') === targets.map(group => group.join()).join('|'));
  assert.ok(record, 'Missing Complex Exocet order ' + houses.length);
  records.push(record);
  assert.deepEqual(record.complexProof.prerequisites, [{ cell: 24, digit: 1 }]);
  assert.equal(record.alsProof.dof, 2);
  const expected = groups.flatMap(([cells, digits]) =>
    cells.split(' ').flatMap(name => [...digits].map(digit => cell(name) + ':' + digit)));
  const actual = new Set(record.eliminations.map(item => item.cell + ':' + item.digit));
  assert.equal(expected.length, count);
  for (const atom of expected) assert.ok(actual.has(atom), 'Missing elimination ' + atom);
  const step = checkRendering(record, candidates, grid);
  assert.ok(step.desc.includes('Truth AHS covers ' + core.sectorGroupName(houses)));
  assert.ok(step.desc.includes('Hidden singles r3c7=1'));
  assert.deepEqual([...step.exocetPreview.base], base);
  assert.deepEqual([...step.exocetPreview.targets], targets.flat());
  assert.deepEqual([...step.exocetPreview.groupedTargets], targets[1]);
  if (houses.length === 4) {
    assert.equal(step.exocetPreview.marks.get(cell('r5c4') + ':1'), 'locked');
    assert.equal(step.exocetPreview.marks.get(cell('r3c2') + ':5'), 'placement');
    assert.deepEqual(record.coverProof.extraAhs.map(node => [node.sector, node.digits]), [[12, [1, 9]]]);
  }
  assert.ok(step.exocetPreview.marks.has('24:1'));
  assert.ok(![...step.exocetPreview.marks.values()].includes('template'));
  console.log('Order ' + houses.length + ': all ' + count + ' requested removals and proof highlights verified.');
}
checkProofSwitch(records[0], records[1], candidates, grid);

const fallback = reply.result.results.find(record => record.complexProof.templates
  && record.base.join() === '32,41' && record.targets.join() === '67,62,71');
assert.ok(fallback, 'Missing Complex Exocet template fallback');
assert.equal(fallback.eliminations.length, 7);
assert.equal(fallback.coverProof, undefined);
assert.equal(fallback.alsProof, undefined);
const fallbackStep = checkRendering(fallback, candidates, grid);
assert.match(fallbackStep.desc, /Base .*Target groups .*Digit templates .* => /);
assert.ok([...fallbackStep.exocetPreview.marks.values()].includes('template'));
for (const { digit, cells } of fallback.complexProof.templates) for (const template of cells) {
  assert.equal(template.length, 9);
  assert.ok(core.UNITS.every(house => house.some(cell => template.includes(cell))));
  assert.ok(template.some(cell => fallback.base.includes(cell)));
  assert.ok(template.some(cell => fallback.targets.includes(cell)));
  for (const cell of template) assert.ok(grid[cell] === digit || candidates[cell].includes(digit));
}
checkProofSwitch(records[0], fallback, candidates, grid);
console.log('Template fallback verified with the full digit templates and deduction highlights.');
