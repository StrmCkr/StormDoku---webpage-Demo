const assert=require('node:assert/strict');
require('../src/imp630-patterns.js');
require('../src/imp630-core.js');
require('../src/browser-core.js');
require('../src/memory-chains-core.js');
const mem=globalThis.StormDokuMemory, core=globalThis.StormDoku;
const cells=globalThis.StormDokuImp630Patterns[0].cells;
const guard=cells[0]*10+4;
const peer=core.peersOf(cells[0]).find(c=>!cells.includes(c));
const target=peer*10+4;
const atoms=[...cells.flatMap(c=>[2,5,8].map(d=>c*10+d)),guard,target];
const conflicts=new Map(atoms.map(a=>[a,new Set(atoms.filter(b=>a!==b &&
  (Math.floor(a/10)===Math.floor(b/10) || a%10===b%10 && core.peersOf(Math.floor(a/10)).includes(Math.floor(b/10))))) ]));
const report=mem.findOrk('ork-forcing-whip',{atoms,variables:[],conflicts},{core,maxDepth:2,maxStates:50000,maxResults:100});
assert.ok(report.results.some(r=>r.orSource.kind==='imp630' && r.target===target
  && r.forcedEndpoint===guard && r.memoryLinks.length), 'Imp630 OR handoff and drawing');
console.log('Imp630 ORk handoff and drawing passed.');
