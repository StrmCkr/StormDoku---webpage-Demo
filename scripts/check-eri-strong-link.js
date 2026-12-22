const assert = require('node:assert/strict');
const vm = require('node:vm');
const { buildSearchWorkerSource } = require('./build-search-worker');

const context = vm.createContext({ self: { postMessage() {} } });
vm.runInContext(buildSearchWorkerSource(), context);
const buildStrongLinks = context.StormDoku.buildStrongLinks;

// These two candidates lie in only one box mini-sector (c2 within b1), so this
// is an ordinary conjugate pair, not an ERI construction.
const singleMiniSector = Array.from({ length: 81 }, () => []);
singleMiniSector[1] = [1]; // r1c2
singleMiniSector[10] = [1]; // r2c2
const ordinaryLinkSet = buildStrongLinks(singleMiniSector, { strongLinkTypes: [0, 1, 2, 3] });
assert.equal(ordinaryLinkSet[3].some(link => link.activeCells.includes(1)
  && link.linkedCells.includes(1) && link.linkedCells.includes(10)), false,
'A one-mini-sector strong link must not be labeled ERI.');
assert(ordinaryLinkSet[0].some(link => link.activeCells.includes(1) && link.linkedCells.includes(10)),
'The ordinary bilocal strong link remains available.');

// The I-cell is allowed when candidates span the selected row and column
// mini-sectors; r1c2 is in both arms, alongside r1c1 and r2c2.
const valid = Array.from({ length: 81 }, () => []);
valid[0] = [1]; // r1c1
valid[1] = [1]; // r1c2, the I-cell
valid[10] = [1]; // r2c2
const validEri = buildStrongLinks(valid, { strongLinkTypes: [3] })[3];
assert(validEri.some(link => link.activeCells.includes(0) && link.activeCells.includes(1)
  && link.linkedCells.includes(1) && link.linkedCells.includes(10)
  && link.xorConstruction?.intersectionCell === 1),
'A genuine ERI spanning two mini-sectors must retain its occupied I-cell.');

console.log('ERI strong-link geometry rejects the one-mini-sector case and retains ERIs with an occupied I-cell.');
