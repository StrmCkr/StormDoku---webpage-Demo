const assert=require('node:assert/strict'),fs=require('node:fs');
for(const f of ['browser-core','set-tools-core','als-core','ahs-core','parity-link-core','fireworks-core','fireworks-tuples-core','ahs-link-core','ahs-xy-core','mini-sectors-core','strong-link-core','chain-core','alc-core']) require('../src/'+f);
const t=fs.readFileSync(__dirname+'/check-fireworks-paired-ahs.cjs','utf8');
const rows=eval(t.match(/const rows=(\[[^;]+\]);/)[1]);
const g=rows.join(' ').split(' ').map(s=>[...s].map(Number));
const c=StormDoku;
const hs=c.ahsConstructor(g,{searchLimit:true}).filter(a=>[0,17].includes(a.ahsSector)&&a.ahsDigits.join('')==='123');
const ls=c.alsConstructor(g,{searchLimit:true,maxSizeDOF:1,maxSizeFox:2});
// Isolate the paired-set route from unrelated graph-search results.
c.findAicChains=()=>({chains:[],stats:{}});
for(const search of [c.findAlcXy,c.findAlcChain]){
 const result=search(g,{ahsList:hs,alsList:ls,strongLinkSet:[],maxPairedAlcStates:200000});
 const hits=result.chains.filter(ch=>ch.pairedAhsProof);
 assert(hits.length,'Expected paired AHS + ALS result');
 assert(hits.every(ch=>ch.eliminations.length&&ch.eliminations.every(e=>g[e.cell].includes(e.digit))));
}
console.log('ALC XY and Chain paired AHS pencilmark regression passed.');
