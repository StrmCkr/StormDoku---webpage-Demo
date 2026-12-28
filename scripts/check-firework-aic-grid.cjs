for(const f of ['browser-core','set-tools-core','als-core','ahs-core','parity-link-core','fireworks-core','fireworks-tuples-core','mini-sectors-core','strong-link-core','ahs-link-core','chain-core'])require('../src/'+f);
const rows=['149 8 5 7 19 23 6 2349 29','3 67 679 2569 4 8 579 1 259','2 1467 1679 3569 1569 356 34579 3479 8','5 1237 4 8 679 36 179 2679 1269','6 137 1378 349 2 34 14789 5 19','78 9 278 456 567 1 478 2467 3','178 123567 123678 256 568 9 135 36 4','489 23456 23689 1 568 2456 359 369 7','149 1456 169 456 3 7 2 8 1569'];
const g=rows.flatMap(r=>r.split(' ').map(s=>[...s].map(Number)));
module.exports=g;
if(require.main===module){
const c=StormDoku;
const hs=c.ahsConstructor(g,{searchLimit:true,maxSize:4,maxSizeFox:5,includeComposite:true});
console.log('hs',hs.length);
console.log('ordinary',c.findFireworkXors(g,{ahsList:[]}).filter(p=>p.digit===1&&p.left.cells.includes(72)).slice(0,5));
const r=c.findAicChains(g,{includeFirework:true,fireworksChainOnly:true,strongLinkTypes:[4],includeAls:false,includeAhs:false,maxDepth:3,maxStates:100000,maxChains:100});
console.log('chains',r.chains.length,JSON.stringify(r.stats),r.chains.filter(ch=>ch.eliminations.some(e=>e.cell===8&&e.digit===9)).length);
}
