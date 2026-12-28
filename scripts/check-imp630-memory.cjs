const assert=require('node:assert/strict');
require('../src/imp630-patterns.js');
require('../src/imp630-core.js');
const patterns=globalThis.StormDokuImp630Patterns, imp=globalThis.StormDokuImp630;
assert.deepEqual(patterns,require('../data/imp630-patterns.json').patterns);
function peer(a,b){return Math.floor(a/9)===Math.floor(b/9)||a%9===b%9||
  (Math.floor(a/27)===Math.floor(b/27)&&Math.floor(a%9/3)===Math.floor(b%9/3));}
function fillable(cells){
  const adj=cells.map(a=>cells.map((b,i)=>a!==b&&peer(a,b)?i:-1).filter(i=>i>=0));
  const colors=Array(cells.length).fill(-1);
  function visit(left){
    if(!left)return true;
    let best=-1, mask=0, score=5;
    for(let i=0;i<cells.length;i++)if(colors[i]<0){
      let m=0;for(const j of adj[i])if(colors[j]>=0)m|=1<<colors[j];
      let n=0;for(let x=m;x;x&=x-1)n++;
      if(n===3)return false;
      if(n>3-score){best=i;mask=m;score=3-n;}
    }
    for(let d=0;d<3;d++)if(!(mask&(1<<d))){
      colors[best]=d;if(visit(left-1))return true;colors[best]=-1;
      if(d===0&&left===cells.length)break;
    }
    return false;
  }
  return visit(cells.length);
}
for(const p of patterns)assert.equal(fillable(p.cells),false,p.id);
const p=patterns[0], cells=p.cells;
function atoms(cs,extra){return [...cs.flatMap(c=>[2,5,8].map(d=>c*10+d)),...extra];}
let guard=cells[0]*10+4;
let found=imp.sources(atoms(cells,[guard]),{maxGuardians:1,maxImp630Sources:10});
assert.ok(found.sources.some(s=>s.values.length===1&&s.values[0]===guard&&s.digits.join('')==='258'));
const transpose=cells.map(c=>c%9*9+Math.floor(c/9));
guard=transpose[0]*10+4;
found=imp.sources(atoms(transpose,[guard]),{maxGuardians:1,maxImp630Sources:10});
assert.ok(found.sources.some(s=>s.values[0]===guard&&s.transpose));
const dense=Array.from({length:81},(_,c)=>Array.from({length:9},(_,i)=>c*10+i+1)).flat();
assert.equal(imp.sources(dense).sources.length,0);
console.log('All '+patterns.length+' Imp630 diagrams independently 3-colour impossible; guardian and transpose checks passed.');
