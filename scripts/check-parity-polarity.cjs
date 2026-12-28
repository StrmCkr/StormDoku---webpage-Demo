require('../src/browser-core.js');
require('../src/permutation-sign-core.js');
const assert=require('node:assert/strict');
require('../src/parity-polarity-core.js');
const rows=[
'1 2 789 378 36789 36789 4 5 789',
'3 89 4 5 789 2 6 79 1',
'789 5 6 1478 1789 4789 789 2 3',
'24689 4689 2589 12378 123789 3789 13579 1679 5679',
'269 7 259 123 4 39 1359 8 569',
'89 3 1 6 789 5 2 4 79',
'5 1 789 478 678 4678 789 3 2',
'246789 4689 23789 2378 5 378 1789 1679 46789',
'24678 468 2378 9 2378 1 578 67 45678'];
const grid=rows.flatMap(r=>r.split(' ').map(s=>[...s].map(Number)));
const find=StormDokuApp.parityPolarity.find;
// Independent enumeration with explicit row, column and box sets.
function supports(g,ds) {
  const lists=ds.map(d=>{
    const out=[];
    function rec(r,cols,boxes,cells) {
      if(r===9){out.push(cells);return}
      for(let c=0;c<9;c++){
        const b=3*Math.floor(r/3)+Math.floor(c/3),i=9*r+c;
        if(g[i].includes(d)&&!cols.includes(c)&&!boxes.includes(b))
          rec(r+1,[...cols,c],[...boxes,b],[...cells,i]);
      }
    }
    rec(0,[],[],[]);return out;
  });
  const supported=new Set();
  for(const a of lists[0])for(const b of lists[1])if(!a.some(i=>b.includes(i)))
    for(const c of lists[2])if(!c.some(i=>a.includes(i)||b.includes(i)))
      [a,b,c].forEach((v,k)=>v.forEach(i=>supported.add(i+':'+ds[k])));
  return supported;
}
function transform(g,rot,mirror,rename) {
  const out=Array(81), map=[];
  for(let i=0;i<81;i++){
    let r=Math.floor(i/9),c=i%9;
    if(mirror)c=8-c;
    for(let k=0;k<rot;k++)[r,c]=[c,8-r];
    const j=9*r+c;map[i]=j;out[j]=g[i].map(d=>rename[d]).sort((a,b)=>a-b);
  }
  return {grid:out,map};
}
for(const rename of [[0,1,2,3,4,5,6,7,8,9],[0,9,6,4,3,2,1,8,5,7]]) {
  for(let rot=0;rot<4;rot++)for(const mirror of [false,true]) {
    const t=transform(grid,rot,mirror,rename), report=find(t.grid,{});
    const ds=[7,8,9].map(d=>rename[d]).sort((a,b)=>a-b);
    const record=report.records.find(r=>r.digits.join('')===ds.join('') &&
      r.eliminations.some(e=>e.cell===t.map[49]&&e.digit===rename[7]) &&
      r.eliminations.some(e=>e.cell===t.map[49]&&e.digit===rename[8]));
    assert.ok(record,'missing transformed r6c5 placement');
    const supported=supports(t.grid,ds);

    const pairItems=new Set((record.pairProofs||[]).flatMap(p=>p.eliminations.map(e=>e.cell+':'+e.digit)));
    for(const e of record.eliminations)if(!pairItems.has(e.cell+':'+e.digit))
      assert.ok(!supported.has(e.cell+':'+e.digit),'unsupported primary proof');
    const peers=(a,b)=>a!==b&&StormDoku.peersOf(a).includes(b);
    for(const p of record.pairProofs||[]){
      assert.ok(p.pair.every(c=>t.grid[c].every(d=>ds.includes(d))));
      assert.ok(peers(p.target,p.anchorCell)&&p.pair.every(c=>peers(p.target,c)));
      assert.ok(p.witnesses.every(w=>w.seen.every(v=>v.length>0)));
      assert.ok(p.pair.every(c=>p.witnesses.every(w=>w.seen[p.pair.indexOf(c)].some(v=>peers(c,v)))));
    }
    assert.ok(record.eliminations.some(e=>e.cell===t.map[58]&&e.digit===rename[7]));
    assert.ok(record.eliminations.some(e=>e.cell===t.map[58]&&e.digit===rename[8]));
  }
}
const truncated=find(grid,{},{maxChecks:1});
assert.equal(truncated.records.length,0);
assert.equal(truncated.incomplete,true);
assert.equal(find(Array.from({length:81},()=>[1,2,3,4,5,6,7,8,9]),{}).records.length,0);
console.log('Polarity: original, 8 symmetries, digit relabels, independent support and limits passed.');
