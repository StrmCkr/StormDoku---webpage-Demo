const assert=require('node:assert/strict');
global.window=globalThis;
for(const file of ['browser-core','advanced-family-core','memory-chains-core','forcing-core',
  'app-solver-hierarchy','app-solver-phase','app-rating-data','app-rating-runtime',
  'app-step-rating','app-difficulty-data','app-difficulty-info']) require('../src/'+file+'.js');
const app=StormDokuApp, hierarchy=app.solverHierarchy;
const plan=hierarchy.build(), names=plan.map(p=>p.name);
const expected=[['single','very-easy-subsets'],['locked','hard-ahs-xz-shortcut'],
  ['xy','demanding-ahs-xy-shortcut'],['xz','brutal-ahs-chain-shortcut'],['links','brutal-ahs-chain-shortcut']];
for(const [mode,next] of expected){
  const i=names.indexOf('fireworks-'+mode);
  assert(i>=0 && i<names.indexOf(next),mode);
  assert(!hierarchy.build({maxRank:0,maxDepth:8}).some(p=>p.name==='fireworks-'+mode));
  const phase=plan[i];
  assert(app.solverPhase.allowsType(phase,new Set(['fireworks'])));
  assert(!app.solverPhase.allowsType(phase,new Set()));
  assert(app.difficultyInfo.flowEntries([phase])[0].description);
}
assert(!plan.some(p=>p.kind==='fireworks' && p.mode==='chain'));
const runtime=app.ratingRuntime.create(app.ratingData || {ranks:{},scoreBands:[],colors:{},tags:[]});
// Check the same definitions used by both the hierarchy and the per-step scorer.
const scores=hierarchy.fireworksModes.map(e=>e.score);
assert.deepEqual(scores,[1.25,7.125,8.125,10.125,10.25]);
console.log('Fireworks hierarchy, toggles, ratings and manual-only A.I.C passed.');
