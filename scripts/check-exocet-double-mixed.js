const assert=require('node:assert/strict');
global.window=global;
for(const file of ['browser-core','app-toy-math','exocet-core','app-exocet-search'])require('../src/'+file);
const core=global.StormDoku,app=global.StormDokuApp,f=require('./exocet-double-mixed-fixture');
const {checkRendering,checkProofSwitch}=require('./exocet-render-harness');
const original=f.rows.join(' ').split(' ').map(v=>[...v].map(Number));
const identity=Array.from({length:9},(_,i)=>i),rows=[identity,[8,7,6,5,4,3,2,1,0],[3,5,4,7,6,8,2,0,1]],
  cols=[identity,[2,0,1,8,7,6,4,5,3],[6,8,7,3,4,5,1,2,0]];
const sorted=values=>[...values].sort((a,b)=>a-b).join(',');
let proofs=0;
for(const r of rows)for(const c of cols)for(const transpose of [false,true]) {
  const layout=app.toyMath.structuralPermutation(r,c,transpose),relabel=d=>10-d;
  const marks=app.toyMath.mapCandidates(original.map(values=>values.map(relabel)),layout),grid=Array(81).fill(0);
  const mapLine=line=>core.UNITS.findIndex(unit=>sorted(unit)===sorted(core.UNITS[line].map(cell=>layout[cell])));
  const before=JSON.stringify([marks,grid]);
  const solve=core.solveDlx,count=core.countSolutionsDlx;
  core.solveDlx=core.countSolutionsDlx=()=>{throw Error('Double mixed Senior cannot use a solution');};
  try {
    for(const includePom of [false,true]) {
      const singles=core.exocet.find(marks,grid,{mode:'SR',includeDouble:false,includePom}).results;
      const pick=part=>singles.find(item=>sorted(item.base)===sorted(part.base.map(cell=>layout[cell]))
        &&sorted(item.targets)===sorted(part.targets.map(cell=>layout[cell]))&&sorted(item.crossLines)===sorted(part.crossLines.map(mapLine)));
      const records=[f.a,f.b,f.alternateB,f.parallelB].map(pick);
      assert.ok(records.every(Boolean),'Every selected component must have its own verified proof');
      const ctx=core.exocet.createContext(marks,grid,{includePom});
      const components=records.map(record=>core.exocet.analyze(ctx,record,'SR',grid));
      const combined=[];
      for(const index of [1,3]) {
        const result=core.exocet.combine(ctx,[components[0],components[index]],'SR',grid)[0];
        assert.ok(result&&result.additionalEliminations.length);
        assert.equal(result.eliminations.length,174,'Keep all component and joint removals');
        const effects=new Set(result.eliminations.map(item=>item.cell+':'+item.digit));
        const componentEffects = new Set(result.components.flatMap(component => component.eliminations)
          .map(item => item.cell + ':' + item.digit));
        for (const effect of componentEffects) assert.ok(effects.has(effect));
        const jointEffects = new Set(result.additionalEliminations.map(item => item.cell + ':' + item.digit));
        assert.deepEqual(jointEffects, new Set([...effects].filter(effect => !componentEffects.has(effect))));
        for(const expected of f.expected)assert.ok(effects.has(layout[expected.cell]+':'+relabel(expected.digit)));
        assert.ok(result.conditionalLocks.length);
        const step=checkRendering(result,marks,grid);
        for(const lock of result.conditionalLocks)for(const cell of lock.cells)assert.ok(
          effects.has(cell+':'+lock.digit)||step.exocetPreview.marks.has(cell+':'+lock.digit),'Lost an actual target-house source candidate');
        const expectedCross=result.sCells.filter(cell=>!result.base.includes(cell)&&!result.targets.includes(cell)&&!result.mirrorCells.includes(cell));
        assert.equal(sorted(step.exocetPreview.cross),sorted(expectedCross));
        const text=app.exocetSearch.format(result,core);
        for(const component of result.components)assert.ok(text.includes(core.sectorGroupName(component.crossLines)));
        assert.ok(text.includes('Target-house locks'));
        for(const seed of [f.seed,f.seed.map(d=>d===3?4:d===4?3:d)]) {
          const witness=app.toyMath.mapValues(seed.map(relabel),layout);
          for(const effect of result.eliminations)assert.notEqual(witness[effect.cell],effect.digit);
        }
        combined.push(result);proofs++;
      }
      // The same targets can have different second-component cross-houses.
      const alternatives=core.exocet.combine(ctx,components.slice(0,3),'SR',grid);
      assert.equal(alternatives.length,2,'Do not collapse distinct second-component cross-house proofs');
      assert.notEqual(sorted(alternatives[0].components[1].crossLines),sorted(alternatives[1].components[1].crossLines));
      checkProofSwitch(alternatives[0],alternatives[1],marks,grid);
      const limited=core.exocet.createContext(marks,grid,{includePom,maxDoubleChecks:1});
      assert.equal(core.exocet.combine(limited,components.slice(0,2),'SR',grid).length,0);
    }
    const report=core.exocet.find(marks,grid,{mode:'SR'});
    const doubles=report.results.filter(item=>item.proofKind==='double');
    assert.ok(doubles.some(item=>item.components.filter(c=>c.generalizedCross).length===1),'Default search must show mixed/parallel Doubles');
    assert.ok(doubles.some(item=>item.components.every(c=>c.generalizedCross)),'Default limit must not crowd out mixed/mixed Doubles');
    if(r===identity&&c===identity&&!transpose) {
      const capped=core.exocet.find(marks,grid,{mode:'SR',maxResults:60});
      assert.equal(capped.results.length,60);
      assert.ok(capped.results.some(item=>item.proofKind==='double'&&item.components.every(c=>c.generalizedCross)),
        'The overall report limit must preserve mixed Double results as well');
    }
  } finally {core.solveDlx=solve;core.countSolutionsDlx=count;}
  assert.equal(JSON.stringify([marks,grid]),before);
}
console.log('Double mixed Senior: '+proofs+' transformed mixed/mixed and mixed/parallel proofs passed, full removals, actual source highlights, proof switching, distinct cross-houses and budget guards.');
