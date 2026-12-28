const assert=require('node:assert/strict');
for(const f of ['browser-core','set-tools-core','ahs-core','parity-link-core','fireworks-core','fireworks-tuples-core','mini-sectors-core','strong-link-core','chain-core'])require('../src/'+f);
const c=StormDoku;
const grid=Array.from({length:81},()=>[]);
for(const i of [0,6,7,8,17,26,80])grid[i]=[1,2];
const single=c.findFireworkXors(grid,{ahsList:[]}).find(p=>p.intersection===8&&p.digit===1);
assert(single);assert.deepEqual(single.left.cells,[8]);assert.deepEqual(single.right.cells,[0,80]);
assert.deepEqual(single.sources.innerRow,[6,7]);assert.deepEqual(single.sources.innerCol,[17,26]);
const no=grid.map(x=>[...x]);no[17]=[];no[26]=[];
assert(!c.findFireworkXors(no,{ahsList:[]}).some(p=>p.intersection===8&&p.digit===1));
assert(c.buildStrongLinks(grid,{strongLinkTypes:[],includeFirework:true})[13].length);
for(const mode of ['single','triple','quad']){
 const report=c.findFireworks(grid,mode,{ahsList:[],maxStates:20000,maxResults:50});
 assert(Array.isArray(report.records));
 for(const record of report.records){
  if(mode==='single') assert.equal(record.links.length,1); else assert.equal(record.digits.length,{triple:3,quad:4}[mode]);
  assert(record.eliminations.every(({cell,digit})=>grid[cell].includes(digit)));
 }
 console.log(mode,report.records.length,'states',report.states,'limited',report.incomplete);
}
const inv=c.buildLinkInventory(grid,{strongLinkTypes:[],includeFirework:true});
assert(inv.links.some(l=>l.linkTypeName==='FIREWORK'));
console.log('Fireworks geometry and AIC registration passed.');



// Direct Single placements are covered by check-firework-single-placement.cjs.
