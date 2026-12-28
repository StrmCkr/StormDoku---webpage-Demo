const assert=require('node:assert/strict');
for(const f of ['browser-core','set-tools-core','ahs-core','parity-link-core','fireworks-core','fireworks-tuples-core'])require('../src/'+f);
const grid=Array.from({length:81},(_,c)=>Array.from({length:9},(_,i)=>i+1).filter(d=>
 !(d===1&&((Math.floor(c/9)===0&&c%9>=3)||(c%9===0&&Math.floor(c/9)>=3)))));
const result=StormDoku.findFireworks(grid,'single',{ahsList:[]});
const proof=result.records.find(r=>r.relation==='placement'&&r.intersection===0&&r.digit===1);
assert(proof);assert.deepEqual(proof.placements,[{cell:0,digit:1}]);
assert.deepEqual(proof.eliminations.filter(x=>x.cell===0).map(x=>x.digit),[2,3,4,5,6,7,8,9]);
const peers=new Set(StormDoku.peersOf(0));
for(const cell of peers)if(grid[cell].includes(1))assert(proof.eliminations.some(x=>x.cell===cell&&x.digit===1));
assert(!proof.eliminations.some(x=>x.digit===1&&!peers.has(x.cell)));
assert.match(StormDoku.describeFireworks(proof),/r1c1=1/);
for(const target of [3,27]) {
 const other=grid.map(x=>[...x]);other[target].push(1);
 assert(!StormDoku.findFireworks(other,'single',{ahsList:[]}).records.some(r=>r.relation==='placement'&&r.intersection===0&&r.digit===1));
}
console.log('Firework Single direct placement and outside-box controls passed.');
