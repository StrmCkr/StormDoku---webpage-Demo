require('../src/permutation-sign-core.js');
const assert=require('node:assert/strict');
require('../src/browser-core.js');
require('../src/set-tools-core.js');
require('../src/mini-sectors-core.js');
require('../src/parity-link-core.js');
require('../src/strong-link-core.js');
require('../src/chain-core.js');
const core=globalThis.StormDoku;
const full=()=>Array.from({length:81},()=>[1,2,3,4,5,6,7,8,9]);
assert.equal(core.findParityXorProofs(full()).length,0);
const solution=Array.from({length:81},(_,i)=>{let r=Math.floor(i/9),c=i%9;return (r*3+Math.floor(r/3)+c)%9+1});
let seed=1729;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
let grid,proofs;
for(let attempt=0;attempt<300&&!proofs?.length;attempt++){
 const g=full(), ds=[1,4,7], band=attempt%3;
 let groups=[];
 for(let box=0;box<3;box++){
   let cells=Array.from({length:3},(_,r)=>Array.from({length:3},(_,c)=>(band*3+r)*9+box*3+c).find(i=>ds.includes(solution[i])));
   if(cells.some(c=>c===undefined))continue;
   groups.push(cells);
 }
 if(groups.length<2)continue;
 for(const cells of groups.slice(0,2))for(const c of cells)g[c]=ds.filter(d=>d===solution[c]||rand()<0.6);
 const found=core.findParityXorProofs(g);
 if(found.length){grid=g;proofs=found;}
}
assert.ok(proofs?.length,'positive linked parity fixture');
assert.equal(core.buildStrongLinks(grid,{strongLinkTypes:[]}).flat().length,0);
const links=core.buildStrongLinks(grid,{strongLinkTypes:[],includeParity:true})[10];
assert.equal(links.length,proofs.length);
for(const p of proofs){
 const holds=s=>s.cells.some(c=>solution[c]===s.digit);
 assert.notEqual(holds(p.left),holds(p.right));
}
const trans=Array.from({length:81},(_,i)=>grid[(i%9)*9+Math.floor(i/9)]);
assert.ok(core.findParityXorProofs(trans).length);
const inventory=core.buildLinkInventory(grid,{strongLinkTypes:[],includeParity:true,includeAls:false});
assert.equal(inventory.counts.strong,links.length);
const disabled=core.buildLinkInventory(grid,{strongLinkTypes:[],includeParity:false,includeAls:false});
assert.equal(disabled.counts.strong,0);
const report=core.findAicChains(grid,{strongLinkTypes:[],strongLinkSet:links.length ? core.buildStrongLinks(grid,{strongLinkTypes:[],includeParity:true}) : null,
 includeParity:true,includeAls:false,maxDepth:2,maxStates:100,maxChains:2});
assert.ok(report.stats.graphLinks>0,'Parity links reach the chain walker');
for(const proof of proofs) {
 const [g,h]=proof.groups, ds=proof.digits;
 const perms=group=>{
  const out=[];
  for(const a of ds) for(const b of ds) for(const c of ds)
   if(new Set([a,b,c]).size===3 && [a,b,c].every((d,i)=>grid[group.cells[i]].includes(d))) out.push([a,b,c]);
  return out;
 };
 let count=0;
 for(const p of perms(g)) for(const q of perms(h)) if(p.every((d,i)=>d!==q[i])) {
  count++;
  const holds=s=>s.cells.some(cell=>g.cells.some((c,i)=>c===cell&&p[i]===s.digit)
    ||h.cells.some((c,i)=>c===cell&&q[i]===s.digit));
  assert.notEqual(holds(proof.left),holds(proof.right),'XOR holds in every local tuple');
 }
 assert.equal(count,proof.tupleCount);
}
console.log('Parity links:',links.length,'first:',JSON.stringify(proofs[0]));
