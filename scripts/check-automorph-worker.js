const assert = require('node:assert/strict');
const { Worker } = require('node:worker_threads');
require('../src/search-worker-source');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'app-toy-catalog', 'app-toy-automorph-controller']) require('../src/' + file);
const { toyMath: math, toyCatalog: catalog, toyAutomorphController: controller } = global.StormDokuApp;
const source = global.StormDoku.decode('2.4.....7....72.6.7..8...1...53.8....4.....53.2.5..6.......91.6.91.8....4...3.9..');
const familyNames = Object.keys(catalog.familyLabels);
const comparison = { source, target: [...source], mode: 'grid string', hasSolution: false };

async function backgroundSearch() {
  const worker = new Worker(`
    const { parentPort, workerData } = require('node:worker_threads');
    globalThis.self = globalThis;
    globalThis.postMessage = message => parentPort.postMessage(message);
    require('node:vm').runInThisContext(workerData);
    parentPort.on('message', data => self.onmessage({ data }));
  `, { eval: true, workerData: globalThis.StormDokuSearchWorkerSource });
  let ticks = 0;
  const heartbeat = setInterval(() => { ticks++; }, 5);
  const stages = [];
  try {
    const result = await new Promise((resolve, reject) => {
      worker.on('error', reject);
      worker.on('message', message => {
        if (message.type === 'ready') {
          worker.postMessage({ id: 1, type: 'toy-automorph', payload: {
            comparison, familyNames, fullFamilySearch: true, variantSettings: {},
          } });
        } else if (message.type === 'progress') {
          stages.push(message.stage);
        } else if (message.error) reject(new Error(message.error));
        else if (message.id === 1 && message.result) resolve(message.result);
      });
    });
    assert.ok(ticks > 0, 'The main thread must run while the real search worker computes');
    assert.ok(stages.includes('canonicalizing'));
    assert.ok(stages.includes('automorphisms'));
    assert.ok(result.search.matches instanceof Map, 'Family groups survive worker messaging');
    assert.equal(result.search.total, 6);
    assert.equal(result.search.classTotal, 3);
    assert.equal(result.search.matchedFamilyCount, 2);
    return result;
  } finally {
    clearInterval(heartbeat);
    await worker.terminate();
  }
}

function createHarness() {
  let busy = false; let epoch = 0; let resolve; let reject;
  let current = structuredClone(comparison);
  const rendered = []; const miniLex = []; const statuses = [];
  const resultsEl = { textContent: 'Existing report remains visible.' };
  const runner = controller.create({
    isBusy: () => busy, getSelectedFamilies: () => familyNames,
    familyLabels: catalog.familyLabels, getSource: () => current,
    usesSolution: () => false, hasGridInformation: values => values.some(Boolean),
    searchInBackground: () => new Promise((yes, no) => { resolve = yes; reject = no; }),
    renderMiniLex: result => miniLex.push(result),
    setBusy(value, token) { if (token !== undefined && token !== epoch) return epoch;
      busy = value; if (value) epoch++; return epoch; },
    isEpochActive: token => busy && token === epoch,
    renderSearch: result => rendered.push(result), resultsEl,
    setStatus: (message, kind) => statuses.push({ message, kind }),
  });
  return { runner, resultsEl, rendered, miniLex, statuses,
    resolve: value => resolve(value), reject: error => reject(error),
    busy: () => busy, cancel() { epoch++; busy = false; },
    changeSource() { current = { ...current, mode: 'solution' }; },
  };
}

async function main() {
  const result = await backgroundSearch();
  const { columnMaps } = math.cachedMiniLexLayoutMaps();
  const expected = math.miniLexCanonicalize(source, columnMaps, math.permutations([0, 1, 2]), {
    orientedRows: math.miniLexOrientedRows, rowMasks: math.miniLexRowMasks,
    bestRowMaps: math.miniLexBestRowMaps, compare: math.compareNumberArrays, normalize: math.digitNormalizeDetails,
  });
  assert.deepEqual(result.miniLex.values, expected.values);
  assert.deepEqual(result.miniLex.transformation, expected.transformation);
  const oldSearch = math.searchAutomorphisms(familyNames, catalog.getRecords(), source, source, expected.values, true, {
    normalizedKey: math.normalizedValueKey, mapValues: math.mapValues, digitPatternMap: math.digitPatternMap,
    verifyDigitMap: math.verifyDigitMap, isIdentity: math.isIdentityPermutation, preserves: () => true,
    complete: values => catalog.completeSearch(values, () => true),
  });
  assert.deepEqual(result.search, oldSearch, 'Background search retains classes, mappings and transformation data');
  const success = createHarness();
  const pending = success.runner.run();
  assert.ok(success.busy());
  assert.equal(success.resultsEl.textContent, 'Existing report remains visible.');
  await success.runner.run();
  success.resolve(result); await pending;
  assert.equal(success.rendered.length, 1);
  assert.equal(success.miniLex.length, 1);
  assert.equal(success.rendered[0].classTotal, 3);
  assert.equal(success.busy(), false);
  for (const mode of ['cancel', 'source', 'failure']) {
    const test = createHarness(); const pending = test.runner.run();
    if (mode === 'cancel') test.cancel();
    if (mode === 'source') test.changeSource();
    if (mode === 'failure') test.reject(new Error('Worker unavailable'));
    else test.resolve(result);
    await pending;
    assert.equal(test.rendered.length, 0, mode + ' must not replace the report');
    assert.equal(test.miniLex.length, 0, mode + ' must not publish a stale Mini-lex view');
    assert.equal(test.resultsEl.textContent, 'Existing report remains visible.');
    assert.equal(test.busy(), false);
  }
  console.log('Automorphism background search verified: responsive host, matching results, retained report and stale-result protection.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
