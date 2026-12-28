const assert = require('node:assert/strict');
const vm = require('node:vm');
require('../src/search-worker-source');
const context = vm.createContext({ self: { postMessage() {} } });
vm.runInContext(globalThis.StormDokuSearchWorkerSource, context);
const core = context.StormDoku;
const grid = Array.from({length:81}, () => [1,2,3]);
const af = { linkType:7, activeCells:[0], startingDigits:[1], linkedCells:[1], linkDigits:[1],
  xorConstruction:{kind:'almost-fish'} };
const chromatic = { linkType:8, activeCells:[0], startingDigits:[1,2], linkedCells:[1], linkDigits:[1],
  xorConstruction:{kind:'chromatic-type-3'} };
let requested;
core.buildStrongLinks = (_, options) => { requested = options; return [[],[],[],[],[],[],[],[af]]; };
const walk = (options, source, target) => core.createGuardianLinkWalker(grid, {includeAls:false,...options})(source,[target],1)[0];
assert.equal(walk({strongLinkTypes:[]}, {cell:9,digit:1}, {cell:2,digit:1}).length, 0);
let paths = walk({strongLinkTypes:[7]}, {cell:9,digit:1}, {cell:2,digit:1});
assert.ok(paths.length && paths[0].some(x => x.xorConstruction?.kind === 'almost-fish'));
assert.equal(requested.includeAlmostFish, true);
paths = walk({strongLinkTypes:[], includeChromatic:true, chromaticLinkSet:[chromatic]},
  {cell:0,digit:3}, {cell:2,digit:1});
assert.ok(paths.length && paths[0].some(x => x.xorConstruction?.kind === 'chromatic-type-3'));
assert.equal(walk({strongLinkTypes:[], includeChromatic:false, chromaticLinkSet:[chromatic]},
  {cell:0,digit:3}, {cell:2,digit:1}).length, 0);
console.log('Guardian AF and grouped Chromatic T3 toggle and witness checks passed.');
