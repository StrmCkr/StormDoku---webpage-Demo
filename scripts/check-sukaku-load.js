const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

async function main() {
  const window = {};
  vm.runInNewContext(fs.readFileSync('src/app-puzzle-loader.js', 'utf8'), { window });
  for (const pencilmarks of [true, false]) {
    const grid = Array(81).fill(0);
    const marks = Array.from({ length: 81 }, () => [1, 2]);
    let enabled = false;
    let method;
    let pending;
    const settings = { sukaku: false };
    const loader = window.StormDokuApp.puzzleLoader.create({
      core: {
        decode: () => pencilmarks ? null : grid,
        parse729Data: () => ({ valid: true, grid, candidates: marks, givenCells: [] }),
        allCandidates: () => marks,
        configureVariants() {},
        encode: () => '',
      },
      state: { generationToken: 0 },
      elements: { input: { value: '' }, warningDialog: { open: false } },
      actions: {
        syncVariantSettingsFromControls() {},
        getVariantSettings: () => settings,
        enableSukaku() { enabled = true; settings.sukaku = true; },
        cancelActiveSearches() {}, setBusy() {}, setStatus() {}, hideSolution() {}, resetCandidates() {},
        scheduleSearch(task) { pending = task(); },
        async runCoreSearch(name) { method = name; return { count: 1, solution: grid }; },
        isSearchCancelled: () => false,
      },
    });
    loader.load();
    await pending;
    assert.equal(enabled, pencilmarks);
    assert.equal(method, pencilmarks ? 'solveSukaku' : 'solveDlx');
  }
  console.log('Pencilmark imports automatically check Sukaku uniqueness; ordinary imports retain normal checks.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
