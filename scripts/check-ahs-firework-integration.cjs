const assert = require('node:assert/strict');
for (const f of ['browser-core','set-tools-core','als-core','ahs-core','parity-link-core',
 'ahs-xy-core','mini-sectors-core','strong-link-core','ahs-link-core','chain-core','alc-core'])
 require('../src/'+f);
const c=StormDoku;
let seed=1234;
function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
function grid(density){return Array.from({length:81},(_,i)=>{
 const r=i/9|0,k=i%9,v=(r*3+(r/3|0)+k)%9+1;
 return Array.from({length:9},(_,d)=>d+1).filter(d=>d===v||random()<density);
})}
grid(.42);
const g=grid(.42);
const hs=c.ahsConstructor(g,{maxSize:2,maxSizeFox:3,includeComposite:true,searchLimit:true});
const a=hs.find(h=>h.ahsSector===20&&h.ahsDigits.join('')==='26');
const b=hs.find(h=>h.ahsSector===17&&h.ahsDigits.join('')==='26');
assert(a&&b);
for(const [l,r] of [[a,b],[b,a]]){
 const proofs=c.ahsFireworkBetween(g,l,r);
 assert(proofs.some(p=>p.digit===2&&p.left.cells.includes(26)));
 const proof=proofs.find(p=>p.digit===2);
 for(const x of proof.left.cells)for(const y of proof.right.cells)assert(c.peersOf(x).includes(y));
 for(const mode of ['all','xy']){
  const links=c.buildAhsLinks(g,{ahsList:[l,r],strongLinkSet:[],mode,maxLinks:50}).flat();
  const link=links.find(v=>v.fireworkProof?.digit===2);
  assert(link,mode+' Firework link');
  assert(link.intrinsicEliminations.some(e=>e.cell===62&&e.digit===1));
  for(const e of link.intrinsicEliminations){
   assert(g[e.cell].includes(e.digit));
   assert(!c.ahsXyHasPlacement(g,[l,r],e),'joint AHS proof');
  }
  assert(!c.ahsXyHasPlacement(g,[l,r],{cell:62,digit:1}));
 }
}
const links=c.buildAhsLinks(g,{ahsList:[a,b],strongLinkSet:[],maxLinks:50});
const report=c.findAicChains(g,{strongLinkSet:[],ahsLinkSet:links,ahsList:[a,b],
 includeStrong:false,includeAhs:true,includeAls:false,maxDepth:2,maxStates:20000,maxChains:100});
assert(report.chains.some(ch=>ch.eliminations.some(e=>e.cell===62&&e.digit===1)),
 'AHS-XZ chain search must report the live elimination');
// Break the all-to-all peer condition without changing the source sets.
const bad=g.map(v=>[...v]);
bad[0]=[1,2];
const fakeL={ahsSector:0,ahsDigits:[1,2],ahsAllCells:[0,1,3]};
const fakeR={ahsSector:9,ahsDigits:[1,3],ahsAllCells:[0,27,40]};
bad[1]=[1,2];bad[3]=[1,2];bad[27]=[1,3];bad[40]=[1,3];
assert(!c.ahsFireworkBetween(bad,fakeL,fakeR).some(p=>p.digit===1));
seed=37;
const mixed=grid(.30);
const als=c.alsConstructor(mixed,{maxSizeDOF:2,maxSizeFox:3,searchLimit:true})
 .find(h=>h.alsSector===8&&h.alsAllCells.join(',')==='75,77,80');
const ahs=c.ahsConstructor(mixed,{maxSize:2,maxSizeFox:3,includeComposite:true,searchLimit:true})
 .find(h=>h.ahsSector===14&&h.ahsAllCells.join(',')==='23,32,59,77');
assert(als&&ahs);
const alc=c.findAlcXz(mixed,{alsList:[als],ahsList:[ahs],maxStates:100000});
assert(alc.chains.some(ch=>ch.eliminations.some(e=>e.cell===75&&e.digit===8)));
// Exercise the dedicated three-AHS XY search with a Firework bridge.
seed=92;
let xyHit;
for(let i=0;i<=5;i++){
 const pm=grid(.4);
 if(i!==5)continue;
 const inventory=c.ahsConstructor(pm,{maxSize:2,maxSizeFox:3,includeComposite:true,searchLimit:true});
 const xy=c.findAhsXyChains(pm,{ahsList:inventory,maxTriples:30000,maxChains:100});
 xyHit=xy.chains.find(ch=>ch.ahsXy.bridges.some(b=>b.kind==='Firework')
   &&ch.eliminations.some(e=>e.cell===58&&e.digit===1));
}
assert(xyHit,'Dedicated AHS-XY must retain the Firework bridge');
console.log('AHS Firework both orientations, XZ/XY link construction, negative peer condition, and overlapping ALC-XZ passed.');
