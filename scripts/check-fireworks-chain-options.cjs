const assert=require('node:assert/strict');
for(const f of ['browser-core','set-tools-core','parity-link-core','fireworks-core'])require('../src/'+f);
const c=StormDoku;
const off=c.fireworksChainOptions({strongLinkTypes:[0,1,2],grid:Array(81).fill(0)});
for(const name of ['includeAls','includeAhs','includeAlmostMsls','includeParity','includeLargeParity','includeAlmostMultiFish','includeChromatic'])assert.equal(off[name],false,name);
assert(!off.strongLinkTypes.includes(7));assert.equal(off.includeFirework,true);
const on=c.fireworksChainOptions({strongLinkTypes:[1,7,7],includeAls:true,includeAhs:true,
 includeAlmostMsls:true,includeParity:true,includeLargeParity:true,includeAlmostMultiFish:true,includeChromatic:true});
for(const name of ['includeAls','includeAhs','includeAlmostMsls','includeParity','includeLargeParity','includeAlmostMultiFish','includeChromatic'])assert.equal(on[name],true,name);
assert.deepEqual(on.strongLinkTypes,[1,7]);
const cand=Array.from({length:81},()=>[]);
for(const i of [0,6,7,8,17,26,80])cand[i]=[1,2];
for(const f of ['mini-sectors-core','strong-link-core','chain-core'])require('../src/'+f);
const inventory=c.buildLinkInventory(cand,{...off,includeAls:false,includeAhs:false});
assert(inventory.links.some(l=>l.linkTypeName==='FIREWORK'));
assert(inventory.links.every(l=>l.family==='SL'&&[0,1,2,13].includes(l.linkType)));
console.log('Fireworks chain auxiliary toggles and inventory passed.');
