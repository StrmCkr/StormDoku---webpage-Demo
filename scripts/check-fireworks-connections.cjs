const assert=require('node:assert/strict');
for(const f of ['browser-core','set-tools-core','ahs-core','parity-link-core','fireworks-core','fireworks-tuples-core'])require('../src/'+f);
const c=StormDoku, grid=Array.from({length:81},()=>[]);
for(const cell of [0,4,13,40,41,9,1])grid[cell]=[1,2];
const link=(a,b)=>({left:{digit:1,cells:[a]},right:{digit:1,cells:[b]}});
const proofs=[link(0,4),link(13,40),link(41,9)];
for(const mode of ['xz','xy','links']){
 const selected=mode==='xz'?[link(0,4),link(13,9)]:mode==='xy'
   ? [link(0,4),{left:{digit:2,cells:[4]},right:{digit:2,cells:[13]}},link(13,9)] : proofs;
 const result=c.findFireworkConnections(grid,mode,{proofs:selected,maxStates:10000});
 assert(result.records.some(r=>r.eliminations.some(e=>e.cell===1&&e.digit===1)),mode);
 for(const r of result.records) assert(c.describeFireworks(r).includes('=>'));
}
const broken=[link(0,4),link(27,80)];
assert.equal(c.findFireworkConnections(grid,'xz',{proofs:broken}).records.length,0);
console.log('Fireworks XZ, XY and chain composition and disconnected control passed.');
