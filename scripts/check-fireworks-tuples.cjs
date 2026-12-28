const assert=require('node:assert/strict');
for(const f of ['browser-core','set-tools-core','ahs-core','parity-link-core','fireworks-core','fireworks-tuples-core','mini-sectors-core','strong-link-core','chain-core'])require('../src/'+f);
const c=StormDoku;
// Triple: 123 in r1c1, r1c9, r9c1; intersection may lack all three.
const grid=Array.from({length:81},()=>[]);
const put=(r,col,ds)=>grid[(r-1)*9+col-1]=[...ds].map(Number);
put(1,1,'123456');put(1,2,'123');put(2,1,'123');
put(1,9,'1237');put(9,1,'1238');
let triple=c.findFireworkTuples(grid,3).find(x=>x.intersection===0 && x.digits.join('')==='123');
assert(triple);assert(triple.eliminations.some(x=>x.cell===8&&x.digit===7));
assert(triple.eliminations.some(x=>x.cell===80-8&&x.digit===8));
assert(triple.eliminations.some(x=>x.cell===0&&x.digit===4));
const broken=grid.map(x=>[...x]);broken[9]=[];broken[0]=[];
assert(!c.findFireworkTuples(broken,3).some(x=>x.intersection===0&&x.digits.join('')==='123'));
const quad=Array.from({length:81},()=>[]);
for(const [i,ds] of [[0,'12'],[1,'12'],[9,'12'],[2,'34'],[18,'34'],[7,'1234'],[8,'12345'],[72,'12346']])quad[i]=[...ds].map(Number);
const q=c.findFireworkTuples(quad,4).find(x=>x.intersection===0&&x.digits.join('')==='1234');
assert(q);assert(q.eliminations.some(x=>x.cell===8&&x.digit===5));
console.log('Firework triple and quad, including missing intersection candidates, passed.');



