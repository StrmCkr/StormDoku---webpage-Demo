const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { buildSearchWorkerSource } = require('./build-search-worker');

let reply;
const self = { postMessage(message) { if (message.result || message.error) reply = message; } };
const sandbox = vm.createContext({ self });
sandbox.window = sandbox;
vm.runInContext(buildSearchWorkerSource(), sandbox);
for (const name of [
  'app-chain-search-options', 'app-solver-search-config', 'app-solver-phase',
  'app-solver-hierarchy', 'app-chain-visual-model', 'app-chain-node-analysis',
  'app-chain-barns-info', 'app-chain-classification', 'app-solver-chain-execution',
  'app-solver-runner', 'app-chain-text', 'app-chain-xy-info', 'app-phase-builder',
  'app-chain-search-plan',
]) {
  const file = path.join(__dirname, '..', 'src', name + '.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file });
}

const rows = [
  '4678 346 9 46 5 37 2348 238 1',
  '458 1 358 2 348 9 6 7 348',
  '4678 2 38 146 3468 137 3458 358 9',
  '25 9 6 8 7 23 345 1 34',
  '1 34 7 9 34 5 28 28 6',
  '2458 345 358 146 346 123 9 35 7',
  '56 56 1 3 9 8 7 4 2',
  '9 7 2 5 1 4 38 6 38',
  '3 8 4 7 2 6 1 9 5',
];
const marks = rows.join(' ').split(' ');
const candidateGrid = marks.map(mark => mark.length > 1 ? Array.from(mark, Number) : []);
const fixedGrid = marks.map(mark => mark.length === 1 ? Number(mark) : 0);
const app = sandbox.StormDokuApp;
const core = sandbox.StormDoku;
const phase = app.solverPhase;
const chainModuleSubsets = app.chainVisualModel.chainModuleSubsets;
const { alsChainNodes } = app.chainNodeAnalysis.create({ chainModuleSubsets });
const barns = app.chainBarnsInfo.create({ alsChainNodes, chainModuleSubsets });
const { alsSizeOneChainInfo, hiddenXyChainInfo } = app.chainXyInfo.create({ core, chainModuleSubsets });
const chainMoveKeys = chain => app.chainClassification.moveKeys(chain, {
  ...barns, chainUniqueDigitCount: () => 3, isEriOnlyXChain: () => false,
  alsSizeOneChainInfo, hiddenXyChainInfo,
});
const chainText = app.chainText.create({ core, ...barns, displayChainForUi: chain => chain });
const moveTypes = new Set(['chains', 'barns', 'm2-wing', 'm3-wing']);
const nodeLimits = () => ({ alsMaxCells: 8 });
const searchOptions = app.chainSearchOptions.create({
  core, getVariantSettings: () => ({}), getPuzzle: () => fixedGrid,
  chainNodeLimitOptions: nodeLimits, currentAlmostFishOptions: () => ({}),
});
const { generatorWorkerConfig } = app.solverSearchConfig.create({
  core, solverPhase: phase, currentSolverMoveTypes: () => moveTypes,
  getRequestedDepth: () => 8, getPomFishOptions: () => ({}),
  getChainSearchOptions: searchOptions.build, getChromaticOptions: () => ({}),
});
const visited = [];
let expectedProof = () => true;
const execution = app.solverChainExecution.create({
  core, currentSolverMoveTypes: () => moveTypes, getRequestedDepth: () => 8,
  solverSearchPasses: (stage, profile, budget) => phase.searchPasses(stage, profile, budget, {
    ...phase, alsCellPasses: (p, settings) => phase.alsCellPasses(p, settings, nodeLimits),
  }),
  phaseProfile: phase.phaseProfile, generatorWorkerConfig,
  solverAlsMaxCells: () => 8, solverAhsMaxCells: () => null,
  solverAhsPassCanStop: phase.ahsPassCanStop, solverAlsPassCanStop: phase.alsPassCanStop,
  isHigherPriorityMove: () => true,
  bestChainFromReport(report, stage) {
    const chain = report.chains.find(record =>
      phase.matchesSearchPhase(record, stage, {
        ...barns, chainModuleSubsets, chainMoveKeys, alsSizeOneChainInfo,
      })
      && expectedProof(record));
    return chain && { step: { desc: chainText.format(chain) }, chain };
  },
  runSearchWorker(type, payload) {
    reply = null;
    // Match the browser worker boundary, which clones the candidate arrays.
    self.onmessage({ data: { id: 1, type, payload: JSON.parse(JSON.stringify(payload)) } });
    assert.ok(reply?.result, JSON.stringify(reply));
    return reply.result;
  },
});

async function check() {
  const runner = app.solverRunner.create({
    solverPhasePlan: () => app.solverHierarchy.build().filter(stage =>
      stage.name === 'moderate-barns-3' || stage.name === 'moderate-named-wings'),
    currentSolverMoveTypes: () => moveTypes,
    setActiveHierarchyPhase: name => visited.push(name),
    solverPhaseAllowsType: () => true,
    findSolverChainMoveInWorker: execution.findSolverChainMoveInWorker,
  });
  const choice = await runner.chooseSolverStepInWorker(candidateGrid, fixedGrid, null, null);
  assert.equal(visited[0], 'moderate-barns-3');
  assert.deepEqual(visited, ['moderate-barns-3']);
  assert.match(choice?.step.desc || '', /^xyz Wing: .*r6c3<>3$/i);
  assert.equal(choice.chain.steps[0].module.moduleKind, 'ALS_XZ');
  console.log(choice.step.desc);

  const hierarchy = app.solverHierarchy.build({ maxRank: 110, maxDepth: 8 });
  const chainPlan = app.chainSearchPlan.create({ phaseBuilder: app.phaseBuilder })
    .build(8, { includeAlsRcc: true, strongLinkTypes: [4] });
  const stage = name => hierarchy.find(item => item.name === name)?.chainPhase
    || chainPlan.find(item => item.name === name);
  for (let size = 2; size <= 9; size++) {
    const [pass] = phase.searchPasses({ includeAls: true, family: 'barns', barnsSize: size },
      null, 'interactive', { ...phase });
    assert.equal(pass.alsCellCounts.join(','), Array.from({ length: size - 1 },
      (_, index) => index + 1).join(','));
  }
  const scan = async (name, entries, groups, cell, digit) => {
    // Sparse pencilmark fixtures isolate the requested shape.
    const marks = Array.from({ length: 81 }, () => []);
    for (const [cell, digits] of entries) marks[cell] = Array.from(digits, Number);
    const groupKey = cells => [...cells].sort((a, b) => a - b).join(',');
    const expected = groups.map(groupKey).sort().join('|');
    expectedProof = chain => (alsChainNodes(chain) || []).map(node => groupKey(node.cells))
      .sort().join('|') === expected && chain.eliminations.some(e => e.cell === cell && e.digit === digit);
    const result = await execution.findSolverChainMoveInWorker(
      marks, Array(81).fill(0), null, null, 'interactive', null, stage(name),
    );
    assert.ok(result?.step, `${name} missed ${groups.map(group => group.length).join('+')}`);
  };
  await scan('challenging-barns-wxyz', [[0, '12'], [1, '24'], [2, '34'], [27, '13'], [29, '39']],
    [[0, 1, 2], [27]], 29, 3);
  await scan('challenging-barns-wxyz', [[0, '12'], [1, '23'], [27, '14'], [28, '34'], [55, '39']],
    [[0, 1], [27, 28]], 55, 3);
  for (const [size, name] of [
    [5, 'irritating-barns-5'], [6, 'frustrating-barns-6'],
    [7, 'barns-7'], [8, 'barns-8'], [9, 'barns-9'],
  ]) {
    for (let rightSize = 1; rightSize <= Math.floor(size / 2); rightSize++) {
      const leftSize = size - rightSize;
      const rowCells = [0, 4, 5, 6, 7, 8, 1, 2];
      const cellsFor = (length, offset) => (length === 1 ? [0]
        : [...rowCells.slice(0, length - 1), 3].sort((a, b) => a - b)).map(cell => cell + offset);
      const left = cellsFor(leftSize, 0);
      const right = cellsFor(rightSize, 9);
      const entriesFor = (cells, firstExtra) => {
        const digits = [1, ...Array.from({ length: cells.length - 1 },
          (_, index) => firstExtra + index), 2];
        // Digit 1 bridges column 1. Digit 2 exits at column 4 (column 1 for a bivalve).
        const order = [...cells].sort((a, b) => (a % 9 === 3) - (b % 9 === 3));
        return order.map((cell, index) => [cell, digits.slice(index, index + 2).join('')]);
      };
      const target = rightSize === 1 ? 12 : 66;
      await scan(name, [...entriesFor(left, 3), ...entriesFor(right, leftSize + 2), [target, '29']],
        [left, right], target, 2);
      if (size >= 7) console.log(`B.A.R.N.S. ${size}, ${leftSize}+${rightSize}: ${core.cellName(target)}<>2`);
    }
  }
  const xy = [[0, '12'], [3, '23'], [30, '13'], [27, '19']];
  await scan('moderate-xy-chain', xy, [[0], [3], [30]], 27, 1);
  for (const name of ['demanding-als-xy-shortcut', 'demanding-als-xy']) {
    await scan(name, [...xy, [4, '25']], [[0], [3, 4], [30]], 27, 1);
    await scan(name, [...xy, [4, '25'], [36, '14']], [[0, 36], [3, 4], [30]], 27, 1);
    await scan(name, [...xy, [4, '25'], [36, '14'], [31, '16']],
      [[0, 36], [3, 4], [30, 31]], 27, 1);
  }
  console.log('B.A.R.N.S. size planning (2–9), worker proofs (3–9), and ALS-XY passed.');
}

check().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
