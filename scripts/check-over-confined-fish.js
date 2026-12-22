const vm=require('node:vm');
const {buildSearchWorkerSource}=require('./build-search-worker');
const ctx=vm.createContext({self:{postMessage(){}}});
vm.runInContext(buildSearchWorkerSource(),ctx);
const core=ctx.StormDoku;
const rows=`12348 2468 12368 34578 2457 248 1268 2578 9
2489 24689 5 4789 2479 1 268 3 67
12389 7 1238 3589 6 289 4 258 15
6 589 178 1459 1459 3 89 4789 2
2579 259 4 569 8 269 369 1 367
1289 3 128 1469 1249 7 5 489 46
23478 248 9 1478 147 5 123 6 134
2458 1 268 4689 3 4689 7 2459 45
3457 456 367 2 1479 469 139 459 8`.split(/\s+/);
const grid=rows.map(s=>s.length===1?Number(s):0);
const cand=rows.map((s,i)=>grid[i]?[]:[...s].map(Number));

const assert=require('node:assert/strict');
const opts={grid,minSize:6,maxSize:6,minK:0,maxK:0,digits:[2],frankenEnabled:true,includeOverConfined:true};
const reports=core.findOmissionFishReports(cand,opts);
const proof=reports.find(r=>r.reason==='over-confined-fish');
assert.equal(proof.cells.join(','),'0');
assert.equal(proof.baseSectors.join(','),'1,2,4,5,6,7');
assert.equal(proof.coverSectors.join(','),'10,11,13,14,15,16');
assert(proof.boxConflicts.some(group => group.some(conflict => conflict.box === 19)));
assert(proof.boxConflicts.some(group => group.some(conflict => conflict.box === 20)));
for (const [parity, conflicts] of proof.boxConflicts.entries()) {
  const matching = proof.cycle.filter((_, index) => index % 2 === parity);
  assert.equal(new Set(matching.map(cell => core.Rx[cell])).size, 6);
  assert.equal(new Set(matching.map(cell => core.Cy[cell])).size, 6);
  for (const { box, cells } of conflicts) {
    assert(cells.every(cell => matching.includes(cell) && core.UNITS[box].includes(cell)));
  }
}
const transpose=i=>(i%9)*9+Math.floor(i/9);
assert(core.findOmissionFishReports(cand.map((_,i)=>cand[transpose(i)]),
  {...opts,grid:grid.map((_,i)=>grid[transpose(i)])}).some(r=>r.reason==='over-confined-fish'&&r.cells.join(',')==='0'));
const eureka = core.formatPomOmissionFish(proof);
for (const line of ['c23 {c5678 & b2359} / r1235678', '2x ≤ 1', '2(1−x) ≤ 1', 'x = ½', '6t ≤ S ≤ 5', 'r1c1<>2']) {
  assert(eureka.includes(line));
}
for (const base of proof.baseSectors) {
  assert(core.UNITS[base].filter(cell => cand[cell].includes(proof.digit)
    && !proof.cycle.includes(cell)).every(cell => core.peersOf(proof.cells[0]).includes(cell)));
}
console.log(eureka);

const secondGrid = [...'800600100020007000009040030100000000030025080000900000050080000000000910004003002'].map(Number);
const secondCand = core.allCandidates(secondGrid);
const defaultFishOptions = {
  includeOverConfined: true,
  grid: secondGrid, minSize: 2, maxSize: 4, minK: 1, maxK: 2,
  basicsEnabled: false, frankenEnabled: true, mutantEnabled: true, earlyTermination: true,
};
const secondProof = core.findOmissionFishReports(secondCand, {
  ...defaultFishOptions, digits: [1], minSize: 4,
  baseSectors: [1, 2, 6, 8, 18, 19, 22, 24, 25],
  coverSectors: [5, 10, 11, 12, 13, 14, 18, 19, 24, 25],
})
  .find(report => report.reason === 'over-confined-fish' && report.digit === 1);
assert.equal(secondProof.k, 1);
assert.equal(secondProof.cells.join(','), '39,53');
assert(secondProof.linkedTargets.some(link => link.base === 22 && link.cover === 5
  && link.shared.join(',') === '49,50' && link.other === 53));
console.log(core.formatPomOmissionFish(secondProof));

const noFish025 = [...'........7....38.9...46..5....5.......8...1.3.9...7...6..6.....4.7..8..1.3....52..']
  .map(value => Number(value) || 0);
const options025 = {
  ...defaultFishOptions, minSize: 4, digits: [4],
  baseSectors: [1, 4, 5, 7, 8, 20],
  coverSectors: [9, 10, 13, 14, 21, 22, 24, 25],
};
const proof025 = core.findOmissionFishReports(core.allCandidates(noFish025), {
  ...options025, grid: noFish025,
}).find(report => report.reason === 'over-confined-fish' && report.cells.includes(33));
assert.deepEqual([...proof025.cells], [33]);
assert.equal(proof025.k, 1);
assert.equal(proof025.size, 4);
assert(proof025.supports.some(({ sector, cell }) => sector === 20 && cell === 7));
assert(proof025.supports.some(({ sector, cell }) => sector === 1 && cell === 12));
assert(core.formatPomOmissionFish(proof025).includes('{c12456 & b24578} + b3 · r12 / r1245689'));
const transpose025 = noFish025.map((_, i) => noFish025[transpose(i)]);
const transposeSector = sector => sector < 9 ? sector + 9 : sector < 18 ? sector - 9
  : 18 + (sector - 18) % 3 * 3 + Math.floor((sector - 18) / 3);
assert(core.findOmissionFishReports(core.allCandidates(transpose025), {
  ...options025, grid: transpose025, baseSectors: options025.baseSectors.map(transposeSector),
  coverSectors: options025.coverSectors.map(transposeSector),
}).some(report => report.reason === 'over-confined-fish'
  && report.cells.join(',') === String(transpose(33))));
console.log(core.formatPomOmissionFish(proof025));

const noFish191 = [...'2..........65..1...8..6..3.5...1.9...4..3.7....16...8...31......7....5..9....4..2']
  .map(value => Number(value) || 0);
const evaluationOptions = {
  ...defaultFishOptions, grid: noFish191, digits: [2],
  minSize: 7, maxSize: 7, minK: 0, maxK: 0, earlyTermination: false,
  baseSectors: [1, 2, 3, 4, 5, 6, 19, 20, 21, 22, 23, 24],
  coverSectors: [10, 11, 12, 13, 14, 15, 16],
};
const original191 = core.allCandidates(noFish191);
const sameFootprint = report => report.baseSectors.join(',') === '1,2,3,4,5,6,24'
  && report.coverSectors.join(',') === '10,11,12,13,14,15,16';
const joint = core.findOmissionFishReports(original191, evaluationOptions).find(report => sameFootprint(report)
  && report.jointCoverProofs?.some(proof => proof.target === 68
    && proof.partition.alternate.join(',') === '19,20,21,22,23'
    && proof.parity?.some(term => term.sector >= 19 && term.sector <= 23)));
assert(joint);
assert(core.formatPomOmissionFish(joint).includes('r8c6<>2'));
assert(!core.findOmissionFishReports(original191, {
  ...evaluationOptions, baseSectors: [1, 2, 3, 4, 5, 6, 24],
}).some(report => sameFootprint(report) && report.cells.includes(68)));
for (const transposed of [false, true]) {
  const grid191 = transposed ? noFish191.map((_, i) => noFish191[transpose(i)]) : noFish191;
  const candidate191 = core.allCandidates(grid191);
  const target = transposed ? transpose(68) : 68;
  const reports191 = core.findOmissionFishReports(candidate191, {
    ...defaultFishOptions, grid: grid191, digits: [2], minSize: 7, maxSize: 7, minK: 0, maxK: 0,
    baseSectors: transposed
      ? evaluationOptions.baseSectors.map(transposeSector)
      : evaluationOptions.baseSectors,
    coverSectors: transposed ? evaluationOptions.coverSectors.map(sector => sector - 9)
      : evaluationOptions.coverSectors,
  });
  const proof191 = reports191.find(report => report.capacityProof);
  assert.deepEqual([...proof191.cells], [target]);
  assert.equal(proof191.size, 7);
  assert.equal(proof191.coverSize, 7);
  const counts = new Map();
  for (const { sector, cells } of proof191.capacityProof.parity) {
    for (const cell of cells) {
      assert(core.UNITS[sector].includes(cell) && candidate191[cell].includes(2));
      counts.set(cell, (counts.get(cell) || 0) + 1);
    }
  }
  assert.equal(proof191.capacityProof.parity.length % 2, 1);
  assert([...counts.values()].every(count => count % 2 === 0));
  if (!transposed) {
    const text191 = core.formatPomOmissionFish(proof191);
    assert(text191.includes('b7 {r23456 & b23456} & r7 / c2345678'));
    assert(text191.includes('5t ≤ S ≤ 4 ⇒ r8c6<>2'));
    console.log(text191);
  }
}

const octopusRows=`3 5 9 6 28 7 1 248 248
128 128 6 1248 5 148 7 3 9
4 7 128 9 128 3 6 28 5
5 1234 123 124 7 9 8 124 6
128 6 7 3 128 148 9 5 124
9 1248 128 1248 6 5 3 7 124
7 189 5 18 4 6 2 189 3
6 1289 4 7 3 128 5 189 18
128 1238 1238 5 9 128 4 6 7`.split(/\s+/);
const octopusGrid=octopusRows.map(x=>x.length===1?+x:0),octopusCand=octopusRows.map((x,i)=>octopusGrid[i]?[]:[...x].map(Number));
const octopusBases=[1,8,18,19,21,22,24,25], octopusCovers=[4,5,9,10,11,12,13,14];
const octopus = core.findOmissionFishReports(octopusCand, {
  ...defaultFishOptions, grid: octopusGrid, digits: [8],
  searchMode: 'confined',
  minSize: 8, maxSize: 8, minK: 0, maxK: 0,
  baseSectors: octopusBases, coverSectors: octopusCovers,
});
assert(octopus.every(report => report.jointCoverProofs?.length
  || report.reason === 'over-confined-fish'));
const octopusProof = octopus.find(report => report.size === 8 && report.jointCoverProofs?.length);
assert(octopusProof.name.startsWith('Over-confined '));
assert.equal(octopusProof?.cells.join(','), '55,64,77');
assert(octopusProof.jointCoverProofs.some(proof => proof.target === 77
  && proof.steps.some(step => step.sector === 24 && step.cover === 10
    && step.removed.join(',') === '10,46')));

// The two column-2 omissions also have a smaller proof on the same board.
// Enable r6 as an alternate house while keeping the six actual covers fixed
// by the assertion below.
const reducedOctopus = core.findOmissionFishReports(octopusCand, {
  ...defaultFishOptions, grid: octopusGrid, digits: [8],
  minSize: 4, maxSize: 4, minK: 2, maxK: 2,
  baseSectors: [1, 8, 21, 22], coverSectors: [4, 5, 9, 10, 11, 12, 14],
}).find(report => report.coverSectors.join(',') === '4,9,10,11,12,14'
  && report.jointCoverProofs?.some(proof => proof.target === 64
    && proof.partition.alternate.join(',') === '4,5'));
assert.equal(reducedOctopus?.cells.join(','), '55,64');
