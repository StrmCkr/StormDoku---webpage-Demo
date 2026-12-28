const assert=require('node:assert/strict');
require('../src/permutation-sign-core.js');
const S=StormDokuApp.permutationSign;
function perms(a){return a.length?a.flatMap(x=>perms(a.filter(y=>y!==x)).map(p=>[x,...p])):[[]]}
for(let n=2;n<=7;n++){
 const a=Array.from({length:n},(_,i)=>i+1), ps=perms(a);
 for(const p of ps){
  const q=[...p];[q[0],q[1]]=[q[1],q[0]];
  assert.equal(S.sign(q),-S.sign(p));
  const cyc=p.map(i=>i%n+1);
  assert.equal(S.sign(cyc),S.compose(S.sign(p),(-1)**(n-1)));
 }
}
assert.equal(S.productMask(S.EVEN,S.ODD),S.ODD);
assert.equal(S.productMask(S.BOTH,S.ODD),S.BOTH);
const edges={a:[{to:'b',sign:-1}],b:[{to:'a',sign:-1},{to:'c',sign:-1}],c:[{to:'b',sign:-1}]};
assert.equal(S.propagate('a',x=>edges[x]).signs.get('c'),1);
edges.c.push({to:'a',sign:-1});
assert.equal(S.propagate('a',x=>edges[x]).conflict,true);
console.log('Shared permutation signs, composition and XOR cycles passed.');
