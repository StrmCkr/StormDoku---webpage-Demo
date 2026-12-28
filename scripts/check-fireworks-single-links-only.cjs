const assert=require('node:assert/strict');
for(const f of ['browser-core','set-tools-core','ahs-core','parity-link-core','fireworks-core','fireworks-tuples-core'])require('../src/'+f);
const c=StormDoku,g=Array.from({length:81},()=>[]);
const put=(d,cs)=>cs.forEach(i=>g[i].push(d));
put(1,[0,1,9,8,72]);put(2,[8,7,17,0,80]);put(3,[72,73,63,0,80]);put(4,[80,79,71,8,72]);g[0].push(5);
// A compact grouped certificate exercises the reporting path independently.
const proofs=[{digit:1,left:{digit:1,cells:[0]},right:{digit:1,cells:[1,9]},sources:{}}];
g[1].push(1);g[9].push(1);g[10].push(1);
c.findOverlappingFireworks=()=>{throw Error('Combined sets must not run for Fireworks');};
const report=c.findFireworks(g,'locked',{proofs});
assert(report.records.length);
for(const r of report.records){
 assert.equal(r.relation,'connected');
 assert.equal(r.links.length,1);
 assert.equal(r.digits,undefined);
 const l=r.links[0];
 assert(proofs.some(p=>p.digit===r.digit && p.left.cells.join(',')===l.left.cells.join(',') && p.right.cells.join(',')===l.right.cells.join(',')));
 assert(r.eliminations.every(e=>g[e.cell].includes(e.digit) && r.cells.every(v=>c.peersOf(e.cell).includes(v))));
 assert(!c.describeFireworks(r).includes('Fireworks ('));
 const marks=new Set(c.fireworkMarks(r,g));
 for(const cell of r.cells)assert(marks.has(cell+':'+r.digit));
}
console.log('Fireworks reports one link per result with live eliminations and marks.');
