const assert=require('node:assert/strict');
for(const f of ['browser-core','parity-link-core','fireworks-core','fireworks-tuples-core'])require('../src/'+f);
const core=StormDoku, cand=Array.from({length:81},()=>[]);
const put=(d,cs)=>cs.forEach(c=>cand[c].push(d));
// Four distinct intersections, with four common outer/intersection seats.
put(1,[0,1,9,8,72]); put(2,[8,7,17,0,80]);
put(3,[72,73,63,0,80]); put(4,[80,79,71,8,72]);
cand[0].push(5);
const proofs=core.findFireworkXors(cand,{ahsList:[]});
const report=core.findOverlappingFireworks(cand,4,{proofs,maxStates:10000});
const quad=report.records.find(r=>r.digits.join('')==='1234'&&r.seats.join(',')==='0,8,72,80');
assert(quad,'Different-intersection quad must be detected');
assert(quad.eliminations.some(e=>e.cell===0&&e.digit===5));
const broken=cand.map(ds=>[...ds]); broken[7]=broken[7].filter(d=>d!==2); broken[17]=broken[17].filter(d=>d!==2);
assert(!core.findOverlappingFireworks(broken,4).records.some(r=>r.digits.join('')==='1234'&&r.seats.join(',')==='0,8,72,80'));
console.log('Distinct-intersection Firework Quad and broken-arm control passed.');
