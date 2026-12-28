const assert=require('node:assert/strict'),fs=require('node:fs');
for(const f of ['browser-core','set-tools-core','ahs-core','parity-link-core','fireworks-core','fireworks-tuples-core','ahs-link-core','ahs-xy-core'])require('../src/'+f);
const t=fs.readFileSync(__dirname+'/check-fireworks-paired-ahs.cjs','utf8');
const rows=eval(t.match(/const rows=(\[[^;]+\]);/)[1]);
const grid=rows.join(' ').split(' ').map(s=>[...s].map(Number));
const inventory=StormDoku.ahsConstructor(grid,{searchLimit:true}).filter(a=>[0,17].includes(a.ahsSector)&&a.ahsDigits.join('')==='123');
assert.equal(inventory.length,2);
const links=StormDoku.buildAhsLinks(grid,{ahsList:inventory,strongLinkSet:[],maxLinks:100}).flat();
const paired=links.find(l=>l.pairedAhsProof);
assert(paired);
for(const key of ['80:4','80:7','25:1','15:2','0:6','8:8'])
  assert(paired.intrinsicEliminations.some(e=>e.cell+':'+e.digit===key),key);
assert(StormDoku.ahsXyHasPlacement(grid,inventory));
for(const e of paired.intrinsicEliminations)
  assert(!StormDoku.ahsXyHasPlacement(grid,inventory,e),'Independent AHS placement check');
console.log('AHS XZ paired proof and independent placement checks passed.');
