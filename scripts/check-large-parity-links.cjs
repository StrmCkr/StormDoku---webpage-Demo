require('../src/permutation-sign-core.js');
const assert=require('node:assert/strict');
require('../src/browser-core.js');require('../src/set-tools-core.js');require('../src/mini-sectors-core.js');
require('../src/parity-link-core.js');require('../src/parity-large-core.js');
require('../src/strong-link-core.js');require('../src/chain-core.js');
const grid=require('./large-parity-link-fixture.json'), core=StormDoku;
const r=StormDokuApp.largeParity.find(grid,core,{minSize:4,maxSize:4,collectLinks:true,linksOnly:true,maxNodesPerSize:40000});
assert.ok(r.links.length,'linked four-digit XOR');
const solution=Array.from({length:81},(_,i)=>(Math.floor(i/9)*3+Math.floor(i/27)+i%9)%9+1);
for(const p of r.links){
 const on=s=>s.cells.some(c=>solution[c]===s.digit);
 assert.notEqual(on(p.left),on(p.right));
 assert.equal(p.size,4);
}
assert.equal(core.buildStrongLinks(grid,{strongLinkTypes:[]}).flat().length,0);
const links=core.buildStrongLinks(grid,{strongLinkTypes:[],includeLargeParity:true});
assert.ok(links[11].length);
const inv=core.buildLinkInventory(grid,{strongLinkTypes:[],includeAls:false,includeLargeParity:true,strongLinkSet:links});
assert.equal(inv.counts.strong,links[11].length);
assert.ok(core.findAicChains(grid,{strongLinkTypes:[],includeAls:false,includeLargeParity:true,
 strongLinkSet:links,maxDepth:2,maxStates:100,maxChains:2}).stats.graphLinks>0);
console.log('Large parity XOR links and AIC inventory passed:',links[11].length);
