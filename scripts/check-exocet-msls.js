const assert=require('node:assert/strict');
global.window=global;
for(const file of ['browser-core','app-toy-math','msls-core','exocet-core','exocet-msls-core','app-exocet-search'])require('../src/'+file);
const core=global.StormDoku,app=global.StormDokuApp,math=app.toyMath;
const {checkRendering,checkProofSwitch}=require('./exocet-render-harness');
const fixtures=require('./exocet-msls-fixtures');
const identity=Array.from({length:9},(_,i)=>i);
const rowMaps=[identity,[8,7,6,5,4,3,2,1,0],[3,5,4,7,6,8,2,0,1]];
const colMaps=[identity,[2,0,1,8,7,6,4,5,3],[6,8,7,3,4,5,1,2,0]];
const key=values=>[...values].sort((a,b)=>a-b).join(',');
const atomKey=items=>items.map(item=>item.cell+':'+item.digit).sort();
let searches=0;
for(const fixture of fixtures){
  const original=core.decode(fixture.puzzle),marksOriginal=core.allCandidates(original);
  const solved=core.solveDlx(original,2);assert.equal(solved.count,1);
  for(const rows of rowMaps)for(const cols of colMaps)for(const transpose of [false,true]){
    const layout=math.structuralPermutation(rows,cols,transpose),digit=d=>10-d;
    const grid=math.mapValues(original.map(d=>d?digit(d):0),layout);
    const marks=math.mapCandidates(marksOriginal.map(values=>values.map(digit).sort((a,b)=>a-b)),layout);
    const oracle=math.mapValues(solved.solution.map(digit),layout),before=JSON.stringify([marks,grid]);
    const oldSolve=core.solveDlx,oldCount=core.countSolutionsDlx;
    core.solveDlx=core.countSolutionsDlx=()=>{throw new Error('MSLS / JE used a completed solution as proof');};
    let records;
    try{records=core.exocetMsls.find(marks,grid);}finally{core.solveDlx=oldSolve;core.countSolutionsDlx=oldCount;}
    assert.equal(records.length,1,fixture.name+' missing or duplicated');
    const record=records[0];
    assert.equal(key(record.base),key(fixture.base.map(cell=>layout[cell])));
    assert.equal(key(record.targets),key(fixture.targets.map(cell=>layout[cell])));
    assert.deepEqual(atomKey(record.eliminations),atomKey(fixture.expected.map(([cell,d])=>({cell:layout[cell],digit:digit(d)}))));
    assert.deepEqual(record.msls.quads.map(quad=>key(quad.cells)).sort(),fixture.quads.map(cells=>key(cells.map(cell=>layout[cell]))).sort());
    assert.equal(record.requiresUnique,false);assert.equal(record.uniquenessArgument,undefined);
    assert.equal(record.msls.covers.length,16);assert.equal(record.msls.cells.length,16);
    assert.equal(record.msls.singleTruthPairs.length,16);assert.ok(record.msls.nodeProof.complete);
    assert.equal(record.msls.nodeProof.states,40);
    assert.ok(record.msls.gates.some(gate=>gate.strong&&!gate.weak),'Strong-only companion links must not become XOR');
    assert.ok(record.msls.gates.filter(gate=>gate.kind==='CQN').every(gate=>gate.strong&&gate.weak));
    for(const gate of record.msls.gates){
      const truths=gate.ends.filter(end=>end.cells.some(cell=>oracle[cell]===end.digit)).length;
      assert.ok(truths>=1);if(gate.weak)assert.equal(truths,1);
    }
    for(const item of record.eliminations)assert.notEqual(item.digit,oracle[item.cell]);
    for(const count of record.msls.outsideCounts)assert.equal(count.cells.filter(cell=>oracle[cell]===count.digit).length,count.count);
    for(const pair of record.msls.singleTruthPairs)assert.equal(pair.cells.filter(cell=>pair.digits.includes(oracle[cell])).length,1);
    for(const quad of record.msls.quads)assert.equal(key(quad.cells.map(cell=>oracle[cell])),key(record.digits));
    checkRendering(record,marks,grid);
    assert.equal(JSON.stringify([marks,grid]),before,'Compound deduction mutated the candidates');
    searches++;
  }
  const record=core.exocetMsls.find(marksOriginal,original,{includePom:false})[0];
  assert.deepEqual(atomKey(record.eliminations),atomKey(fixture.expected.map(([cell,digit])=>({cell,digit}))));
  const proof=app.exocetSearch.format(record,core);
  assert.match(proof,/MSLS 16 cells \/ 16/);assert.match(proof,/locked quads/);assert.match(proof,/no uniqueness assumption/);
  assert.ok(!/SK.loop|\bpattern\b/i.test(proof),'Use MSLS and construct terminology');
  assert.ok(!core.exocet.find(marksOriginal,original,{mode:'JR',includeDouble:false,includePom:false})
    .results.some(item=>item.proofKind==='msls-combination'), 'MSLS must not leak into JR');
  assert.ok(core.exocet.find(marksOriginal,original,{mode:'JE',includeDouble:false,includePom:false})
    .results.some(item=>item.proofKind==='msls-combination'), 'MSLS must be available from JE');
  const partial=marksOriginal.map(values=>[...values]);
  const loop=core.exocetMsls.loops(partial,original)[0];
  for(const item of loop.certificate.eliminations)partial[item.r*9+item.c]=partial[item.r*9+item.c].filter(digit=>digit!==item.digit);
  assert.equal(core.evaluateMslsCovers(partial,loop.cells,loop.covers),null,'Manual MSLS results require effects');
  assert.ok(core.verifyMslsCovers(partial,loop.cells,loop.covers),'Internal saturated proof survives prior eliminations');
  const next=core.exocetMsls.find(partial,original,{includePom:false})[0];
  assert.ok(next);assert.equal(next.eliminations.length,4,'Retain complete JE models even when JE has no additional eliminations');
  checkProofSwitch(record,next,marksOriginal,original);
  for(const item of next.eliminations)partial[item.cell]=partial[item.cell].filter(digit=>digit!==item.digit);
  assert.equal(core.exocetMsls.find(partial,original,{includePom:false}).length,0,'Do not list proof-only results');
  const budget=core.exocetMsls.find(marksOriginal,original,{maxMslsNodeStates:1,maxTemplateNodes:1})[0];
  assert.ok(budget);assert.equal(budget.msls.nodeProof.complete,false);
  assert.equal(budget.msls.singleTruthPairs.length,0);assert.equal(budget.msls.gates.filter(gate=>gate.kind==='STP').length,0);
  assert.equal(budget.templateEliminations.length,0);assert.equal(budget.templateSupport.length,0);
  assert.equal(core.exocetMsls.find(marksOriginal,original,{maxAssignments:1}).length,0,'Incomplete JE is not a certificate');
  const bad=marksOriginal.map(values=>[...values]);bad[9].push([1,2,3,4,5,6,7,8,9].find(digit=>!bad[9].includes(digit)
    &&!loop.covers.some(cover=>cover.digit===digit&&core.UNITS[cover.house].includes(9))));
  assert.equal(core.exocetMsls.find(bad,original).length,0,'Uncovered loop candidate breaks saturation');
}
const saltire=core.decode('1.......3.5.7...6...2...4.....5.9.8.....4.....9.86......3.....2.6...5.7.4.....1..');
assert.ok(core.exocetMsls.loops(core.allCandidates(saltire),saltire).length);
assert.equal(core.exocetMsls.find(core.allCandidates(saltire),saltire).length,0,'Saltire alone does not prove an Exocet');
assert.equal(core.verifyMslsCovers(Array.from({length:81},()=>[1,2]),[0,0],[{house:0,digit:1}]),null);
console.log('JE / MSLS: '+searches+' transformed specimens; exact effects, locked quads, STP, strong-only gates, outside counts, no solution access, real renderers, retained internal proofs and negative controls verified.');
