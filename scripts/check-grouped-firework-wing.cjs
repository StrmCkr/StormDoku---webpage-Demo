const assert=require('node:assert/strict');
const g=require('./check-firework-aic-grid.cjs'),c=StormDoku;
const hits=c.findGroupedFireworkWings(g,100);
const hit=hits.find(ch=>ch.eliminations.some(e=>e.cell===8&&e.digit===9)
 && ch.steps[0].entry.cells[0]===4 && ch.steps[2].exit.cells[0]===44);
assert(hit,'Expected r1c5 / r5c9 Firework wing');
const gates=hit.steps[1].groupedFirework.gates;
assert.equal(gates.length,2);
for(const gate of gates){
 assert.equal(gate.pivot,72);
 assert(g[gate.pivot].includes(gate.digit));
 for(const house of gate.houses){
  const expected=Array.from({length:9},(_,i)=>house.sector<9?house.sector*9+i:i*9+house.sector-9)
    .filter(cell=>cell!==gate.pivot && g[cell].includes(gate.digit));
  assert.deepEqual(house.outside,expected);
 }
}
console.log(c.formatChainEureka(hit));
// Independently enumerate the two houses with both wing endpoints set.
const peers=Array.from({length:81},(_,i)=>new Set(c.peersOf(i)));
function possible(extra){
 const placed=[{cell:4,digit:1},{cell:44,digit:1},...extra];
 const vars=[8,9].flatMap(h=>[1,9].map(d=>({d,cells:Array.from({length:9},(_,i)=>h<9?h*9+i:i*9+h-9).filter(x=>g[x].includes(d))})));
 function walk(i){
  if(i===vars.length)return true;
  const {d,cells}=vars[i];
  for(const cell of cells){
   if(placed.some(p=>p.cell===cell?p.digit!==d:p.digit===d&&peers[cell].has(p.cell)))continue;
   placed.push({cell,digit:d});if(walk(i+1))return true;placed.pop();
  }
  return false;
 }
 return walk(0);
}
assert(possible([]));
assert(!possible([{cell:8,digit:9}]));
assert.equal(c.formatChainEureka(hit).includes('r1c9<>9'),true);
console.log('Grouped Firework regression passed.');

if(process.argv.includes('--full')){
 const report=c.findAicChains(g,{includeFirework:true,fireworksChainOnly:true,
  strongLinkTypes:[],includeAls:false,includeAhs:false,maxDepth:3,maxStates:100,maxChains:100});
 const found=report.chains.find(ch=>ch.steps.some(s=>s.groupedFirework)
  && ch.eliminations.some(e=>e.cell===8&&e.digit===9));
 assert(found,'Actual Fireworks chain search must return the proof');
 assert.match(c.formatChainEureka(found),/r1c9<>9/);
 assert.match(c.formatChainEureka(found),/\(1,9\)\[r9,c1\]/);
 console.log('Full chain search:',c.formatChainEureka(found));
}
