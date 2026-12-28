const assert=require('node:assert/strict');
for(const f of ['browser-core','set-tools-core','ahs-core','parity-link-core','fireworks-core','fireworks-tuples-core'])require('../src/'+f);
const c=StormDoku,g=require('./fireworks-dual-fixture.cjs');
const transpose=g=>Array.from({length:81},(_,i)=>g[(i%9)*9+(i/9|0)]);
const check=(grid,expected,elims)=>{
 const report=c.findFireworks(grid,'xz');
 const hit=report.records.find(r=>expected.every(([sectors,digits])=>r.orientations.some(o=>
   sectors.every(h=>o.sectors.includes(h))&&o.digits.join('')===digits)));
 assert(hit,'Expected two Firework orientations');
 assert.equal(hit.ahsRecords.length,4);
 for(const [cell,digit] of elims)assert(hit.eliminations.some(e=>e.cell===cell&&e.digit===digit),cell+':'+digit);
 for(const e of hit.eliminations)assert(grid[e.cell].includes(e.digit));
 return hit;
};
const expectedElims=[
 [27,5],[32,1],[32,8],[32,9],[48,4],
 [56,1],[64,2],[72,3],[72,4],[72,5],[72,6],[77,9]
];
// Parenthesized digits are support candidates; only minus marks are eliminations.
check(g,[[[9,8],'12'],[[14,3],'34']],expectedElims);
const flipCell=c=>(c%9)*9+(c/9|0);
check(transpose(g),[[[0,17],'12'],[[5,12],'34']],expectedElims.map(([c,d])=>[flipCell(c),d]));
console.log('Two Firework AHS pairs, both orientations and live eliminations passed.');
