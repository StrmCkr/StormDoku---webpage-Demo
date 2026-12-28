const assert = require('node:assert/strict');
require('../src/memory-chains-core.js');
const mem = globalThis.StormDokuMemory;
const shapes = mem.getTridagonShapes();
const perms = [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
function peers(a,b) {
  return Math.floor(a/9) === Math.floor(b/9) || a%9 === b%9
    || (Math.floor(a/27) === Math.floor(b/27) && Math.floor(a%9/3) === Math.floor(b%9/3));
}
// Independently enumerate all three-digit fillings of each shape.
function fillable(cells) {
  const values = [];
  function visit(i) {
    if (i === cells.length) return true;
    for (let d=0;d<3;d++) {
      if (values.some((v,j)=>v===d && peers(cells[i],cells[j]))) continue;
      values.push(d);
      if (visit(i+1)) return true;
      values.pop();
    }
    return false;
  }
  return visit(0);
}
assert.equal(shapes.length, 5832);
for (const shape of shapes) assert.equal(fillable(shape), false);
const shape = shapes[0];
const atoms = shape.flatMap(c => [1,2,3].map(d=>c*10+d));
atoms.push(shape[0]*10+4);
const source = mem.tridagonSources(atoms).find(s => s.digits.join('') === '123'
  && s.cells.every(c=>shape.includes(c)));
assert.ok(source);
assert.deepEqual(source.values, [shape[0]*10+4]);
assert.equal(mem.tridagonSources(atoms.filter(a=>a%10!==4)).length, 0);
assert.equal(mem.tridagonSources(Array.from({length:81},(_,c)=>Array.from({length:9},(_,i)=>c*10+i+1)).flat()).length,0);
// Two alternatives reach the same endpoint by separate partial whips.
const atoms2 = [11,22,12,24,33,34];
const conflicts = new Map(atoms2.map(a=>[a,new Set()]));
for (const [a,b] of [[11,22],[11,12],[12,33],[22,24],[24,33],[33,34]]) {
  conflicts.get(a).add(b); conflicts.get(b).add(a);
}
const variables = [
  { name:'OR', values:[11,22] }, { name:'A', values:[12,33] },
  { name:'B', values:[24,33] }
];
const forced = mem.findOrk('ork-forcing-whip', { atoms:atoms2, variables, conflicts },
  { maxDepth:3, maxStates:50000, maxResults:100 });
assert.ok(forced.results.some(r=>r.forcedEndpoint===33 && r.target===34
  && r.placements[0].digit===3 && r.branches.length===2));
console.log('All 5,832 Tridagon shapes are impossible with three digits. Guardian extraction passed.');
