const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { buildSearchWorkerSource } = require('./build-search-worker');

const root = path.resolve(__dirname, '..');
const areasManifest = require('../data/ucc/catalogue-level-index.json');
const workerRuntimeSource = fs.readFileSync(path.join(root, 'src', 'app-worker-runtime.js'), 'utf8');
assert.doesNotMatch(workerRuntimeSource,
  /replaceAll\(['"]__STORM_DOKU_UCC_ASSET_(?:BASE|VERSION)__['"]/,
  'Offline worker construction must not replace U.C.C. sentinel comparisons globally.');
const context = vm.createContext({
  self: { location: { href: 'http://localhost/src/search-worker.js' }, postMessage() {} },
  URL,
  importScripts(...urls) {
    for (const value of urls) {
      const filename = path.basename(new URL(value, context.self.location.href).pathname);
      const source = fs.readFileSync(path.join(root, 'src', filename), 'utf8');
      vm.runInContext(source, context, { filename });
    }
  },
});

const source = buildSearchWorkerSource().replace(
  '/*__STORM_DOKU_UCC_IMPORTS__*/',
  "importScripts('./ucc-catalogue-data.js', './ucc-catalogue-level-index.js');",
);
vm.runInContext(source, context, { timeout: 30_000 });
const core = context.StormDoku;
const ucc = context.StormDokuApp.uccCore;
assert.equal(context.StormDokuUccCatalogue.records.length, 0, 'Catalogue data must stay unloaded before a U.C.C. lookup.');
assert.equal(context.StormDokuUccCatalogue.scope.publishedEntriesVerified, true);
assert.equal(context.StormDokuUccCatalogue.scope.complete, false);
assert.deepEqual(JSON.parse(JSON.stringify(context.StormDokuUccCatalogueBaseBuckets)), areasManifest.base.buckets);
assert.equal(areasManifest.base.records, 553463);
assert.equal(ucc.bandAutomorphisms().length, 7776);

const areas = ucc.areaFamilies();
assert.equal(areas.length, 121);
assert.equal(areas.filter(area => area.kind === 'band').length, 3);
assert.equal(areas.filter(area => area.kind === 'stack').length, 3);
assert.equal(areas.filter(area => area.kind === 'box-rectangle').length, 37);
assert.equal(areas.filter(area => area.kind === 'row-pair').length, 36);
assert.equal(areas.filter(area => area.kind === 'column-pair').length, 36);
assert.equal(areas.filter(area => area.kind === 'band-pair').length, 3);
assert.equal(areas.filter(area => area.kind === 'stack-pair').length, 3);
assert.equal(areas.find(area => area.name === 'Bands 1,2').cells.length, 54);
assert.equal(areas.find(area => area.name === 'Stacks 1,2').cells.length, 54);
assert.equal(areas.find(area => area.name === 'Boxes B1').cells.length, 9);
assert.equal(areas.find(area => area.name === 'Boxes B1,B2,B4,B5').cells.length, 36);
assert.equal(areas.find(area => area.name === 'Boxes B1,B2,B3,B4,B5,B6,B7,B8,B9').cells.length, 81);
assert.equal(areas.find(area => area.name === 'Rows 1,2').cells.length, 18);
assert.equal(areas.find(area => area.name === 'Columns 1,2').cells.length, 18);

const row = Array.from({ length: 9 }, (_, column) => column < 8 ? column + 1 : 0);
const rowResult = ucc.analyzeArea(row, Array.from({ length: 9 }, (_, column) => column));
assert.equal(rowResult.covered, true);
assert.equal(rowResult.incomplete, false);
assert.deepEqual([...rowResult.eliminations], []);

const solvedGrid = Array.from({ length: 81 }, (_, cell) => {
  const rowIndex = Math.floor(cell / 9);
  const column = cell % 9;
  return (rowIndex * 3 + Math.floor(rowIndex / 3) + column) % 9 + 1;
});
for (const areaName of ['Rows 1,2', 'Columns 1,2', 'Bands 1,2', 'Stacks 1,2']) {
  const area = areas.find(item => item.name === areaName);
  const exact = ucc.analyzeArea(area.cells.map(cell => solvedGrid[cell]), area.cells);
  assert.equal(exact.covered, true, `${areaName} must complete exactly`);
  assert.equal(exact.incomplete, false, `${areaName} must finish under its default test budget`);
  assert.deepEqual([...exact.eliminations], [], `${areaName} has no candidate removals when filled`);
}

const wideArea = Array.from({ length: 54 }, (_, cell) => cell);
const boundedResult = ucc.analyzeArea(Array(54).fill(0), wideArea, 1);
assert.equal(boundedResult.incomplete, true);
assert.deepEqual([...boundedResult.eliminations], []);

const puzzle = '.................2.....1.....1.3..4...56.73...3..2...8..2.6.5..65...89.49..4....7';
const givens = [...puzzle].map(value => Number(value) || 0);
const result = ucc.find(givens, givens, core.allCandidates(givens));
assert(result.records.some(record => record.area === 'Band 1' && record.proofSource === 'catalogue' && record.eliminations.length === 19));
const jpfPuzzle = '.................1.....2.....23..4....56...17.8...9..3.4...7..8.531..7..72.95..6.';
const jpfGivens = [...jpfPuzzle].map(value => Number(value) || 0);
const jpfResult = ucc.find(jpfGivens, jpfGivens, core.allCandidates(jpfGivens));
assert(jpfResult.records.some(record => record.area === 'Band 1' && record.proofSource === 'catalogue' && record.eliminations.length === 19));

const catalogue = context.StormDokuUccCatalogue;
assert(catalogue.records.length > 0, 'A matching base bucket must load on lookup.');
assert(catalogue.records.length < areasManifest.base.records, 'A lookup must not load the entire base catalogue.');
assert.equal(catalogue.recordIndex.size, catalogue.records.length, 'Catalogue index must be built after loading chunks.');
const requestedChunks = [];
context.importScripts = (...urls) => {
  requestedChunks.push(...urls.map(value => path.basename(new URL(value).pathname)));
  for (const value of urls) {
    const filename = path.basename(new URL(value).pathname);
    const chunk = fs.readFileSync(path.join(root, 'src', filename), 'utf8');
    vm.runInContext(chunk, context, { filename });
  }
};
const patternBucket = pattern => {
  let hash = 2166136261;
  for (let index = 0; index < pattern.length; index++) hash = Math.imul(hash ^ pattern.charCodeAt(index), 16777619) >>> 0;
  return String(hash & 63).padStart(2, '0');
};
context.self.location.protocol = 'blob:';
for (const level of [14, 15]) {
  const [bucket, levelFiles] = Object.entries(areasManifest.levels[String(level)].buckets)[0];
  const firstChunk = fs.readFileSync(path.join(root, 'src', path.basename(levelFiles[0])), 'utf8');
  const sampleRecord = JSON.parse(/^records\.push\((.*)\);$/m.exec(firstChunk)[1]);
  assert.equal(patternBucket(sampleRecord.pattern), bucket);
  const loadedBaseBuckets = new Set(catalogue.records.map(record => patternBucket(record.pattern)));
  const expectedChunks = [
    ...(loadedBaseBuckets.has(bucket) ? [] : areasManifest.base.buckets[bucket].map(file => path.basename(file))),
    ...levelFiles.map(file => path.basename(file)),
  ];
  requestedChunks.length = 0;
  context.self.location.href = `blob:null/ucc-level-${level}-check`;
  context.StormDokuEnsureUccCatalogueLevel(
    level, sampleRecord.pattern, 'file:///C:/StormDoku/src/', '20261221-10',
  );
  assert.deepEqual(requestedChunks, expectedChunks,
    `A level-${level} lookup must load only its matching base and level buckets.`);
  assert(catalogue.records.some(record => record.pattern === sampleRecord.pattern),
    `The level-${level} sample record must be loaded into the catalogue.`);
}
console.log('U.C.C. area families, lazy base loading, levels 14–15, catalogue lookups, and published examples passed.');
