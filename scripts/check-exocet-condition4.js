const assert=require('node:assert/strict');
global.window=global;
for(const file of ['browser-core','app-toy-math','exocet-core','app-exocet-search'])require('../src/'+file);
const core=global.StormDoku,app=global.StormDokuApp,f=require('./exocet-condition4-fixture');
const {checkRendering,checkProofSwitch}=require('./exocet-render-harness');
const original=f.rows.join(' ').split(' ').map(v=>[...v].map(Number)),originalGrid=original.map(v=>v.length===1?v[0]:0);
const solved=core.solveDlx(originalGrid,2);assert.equal(solved.count,1);
const identity=Array.from({length:9},(_,i)=>i),rows=[identity,[8,7,6,5,4,3,2,1,0],[3,5,4,7,6,8,2,0,1]],
  cols=[identity,[2,0,1,8,7,6,4,5,3],[6,8,7,3,4,5,1,2,0]];
const sorted=values=>[...values].sort((a,b)=>a-b).join(',');let searches=0;
for(const r of rows)for(const c of cols)for(const transpose of [false,true]) {
  const layout=app.toyMath.structuralPermutation(r,c,transpose),relabel=d=>10-d;
  const marks=app.toyMath.mapCandidates(original.map(v=>v.map(relabel)),layout);
  const grid=app.toyMath.mapValues(originalGrid.map(d=>d?relabel(d):0),layout),before=JSON.stringify([marks,grid]);
  const solve=core.solveDlx,count=core.countSolutionsDlx;
  core.solveDlx=core.countSolutionsDlx=()=>{throw Error('Condition 4 must not read a solution');};
  let report;
  try {report=core.exocet.find(marks,grid,{mode:'Almost'});}
  finally {core.solveDlx=solve;core.countSolutionsDlx=count;}
  const record=report.results.find(item=>sorted(item.base)===sorted(f.base.map(cell=>layout[cell]))
    &&sorted(item.targets)===sorted(f.targets.map(cell=>layout[cell])));
  assert.ok(record&&record.condition4Proofs.length);
  assert.equal(record.goodAssignments,0);assert.ok(record.spoiledAssignments>0);
  assert.equal(record.requiresUnique,undefined);assert.equal(record.templateCheck,false);
  const proof=record.condition4Proofs.find(item=>item.target===layout[f.mirrorTarget]);
  assert.ok(proof);assert.equal(sorted(proof.cells),sorted(f.mirror.map(cell=>layout[cell])));
  assert.equal(proof.house,core.UNITS.findIndex(unit=>sorted(unit)===sorted(core.UNITS[f.mirrorHouse].map(cell=>layout[cell]))));
  assert.deepEqual(new Set(proof.nonBaseSupport.map(item=>item.cell+':'+item.digit)),
    new Set([{cell:6,digit:6},{cell:8,digit:5}].map(item=>layout[item.cell]+':'+relabel(item.digit))));
  assert.equal(record.forcedBaseGroups.length,1);
  assert.equal(record.forcedBaseGroups[0].digit,relabel(1));
  assert.equal(sorted(record.forcedBaseGroups[0].cells),sorted(f.base.map(cell=>layout[cell])));
  assert.deepEqual(record.placements,[{cell:layout[66],digit:relabel(1)}]);
  const expected=new Set(marks[layout[66]].filter(d=>d!==relabel(1)).map(d=>layout[66]+':'+d));
  for(let cell=0;cell<81;cell++)if(!grid[cell]&&marks[cell].includes(relabel(1))&&(
    core.peersOf(layout[66]).includes(cell)||f.base.every(source=>core.peersOf(layout[source]).includes(cell))
    ||f.targets.map(source=>layout[source]).includes(cell)))expected.add(cell+':'+relabel(1));
  assert.deepEqual(new Set(record.eliminations.map(item=>item.cell+':'+item.digit)),expected,
    'Include placement exclusions, both peer sets, and the rogue-off targets in the same move');
  const text=app.exocetSearch.format(record,core);
  assert.ok(text.includes('Condition 4')&&text.includes('ordinary JE is impossible')&&text.includes('must be true'));
  assert.ok(!text.includes(core.cellGroupName([layout[66]])+'='+relabel(1)));
  const step=checkRendering(record,marks,grid);
  assert.equal(step.exocetPreview.marks.get(layout[66]+':'+relabel(1)),'placement');
  for(const cell of f.base)assert.equal(step.exocetPreview.marks.get(layout[cell]+':'+relabel(1)),'locked');
  const other=report.results.find(item=>item!==record&&item.condition4Proofs.length);
  if(other)checkProofSwitch(record,other,marks,grid);
  const witness=app.toyMath.mapValues(solved.solution.map(relabel),layout);
  for(const item of report.results) {
    for(const effect of item.eliminations)assert.notEqual(witness[effect.cell],effect.digit);
    for(const placement of item.placements)assert.equal(witness[placement.cell],placement.digit);
  }
  assert.equal(JSON.stringify([marks,grid]),before);searches++;
}
const match=report=>report.results.find(item=>sorted(item.base)===sorted(f.base)&&sorted(item.targets)===sorted(f.targets));
for(const options of [{maxAssignments:1},{maxCondition4Checks:1}])assert.equal(match(core.exocet.find(original,originalGrid,{mode:'Almost',...options})),undefined);
const changed=original.map(values=>[...values]);changed[4].push(5);
const changedReport=core.exocet.find(changed,originalGrid,{mode:'Almost'});
assert.ok(!match(changedReport)?.condition4Proofs.length,'Restoring a non-base escape breaks the condition 4 certificate');
console.log('Almost JE condition 4: '+searches+' transformed proofs passed, grouped base truth, r8c4 placement, complete exclusions, mirror highlights and negative controls.');
