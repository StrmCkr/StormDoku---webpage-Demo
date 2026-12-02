const assert=require('node:assert/strict');
global.window=global;
for(const file of ['browser-core','exocet-core','app-exocet-search','app-highlighted-move','app-highlighted-move-actions','app-promotion-controller','app-cycle-application'])require('../src/'+file);
const core=global.StormDoku,app=global.StormDokuApp,f=require('./exocet-condition4-fixture');
const marks=f.rows.join(' ').split(' ').map(v=>[...v].map(Number)),grid=marks.map(v=>v.length===1?v[0]:0),oracle=core.solveDlx(grid,2).solution;
const record=core.exocet.find(marks,grid,{mode:'Almost'}).results.find(item=>f.base.every(cell=>item.base.includes(cell)));
const state={core,puzzle:[...grid],promotedValues:Array(81).fill(0),cand:core.cloneCandidates(marks),cycle:0,
  activeStep:null,lastRemoved:[],promotionQueue:[],undoStack:[],redoStack:[],log:[]};
const promotions=app.promotionController.create({core,state});
Object.assign(state,{verifyEliminationsByCompletion(items){assert.ok(items.every(item=>oracle[item.cell]!==item.digit));return {ok:true,errors:[]};},
  queuePromotions:promotions.queuePromotions,setStatus(){},appendStep:step=>state.log.push(step.desc),
  displayTech:()=>record.name,promotionSummary:items=>items.length+' placements',boardIsComplete:()=>false});
let applicable=true;
const refresh=()=>{state.activeStep=app.exocetSearch.stepFromRecord(record,state.cand,state.puzzle,'Condition 4 proof',applicable);};
const resolution=app.highlightedMove.create({beforeResolve:refresh,getContext:()=>({activeStep:state.activeStep,
  selectedAhsDofChainRecord:()=>null,selectedAhsDofNetRecord:()=>null,selectedAlsDofRecord:()=>null,
  selectedHydraRecord:()=>null,selectedFishStep:()=>null,selectedBoxLineStep:()=>null,selectedSubsetStep:()=>null,selectedChainStep:()=>null})});
const cycle=app.cycleApplication.create({getContext:()=>state});
const actions=app.highlightedMoveActions.create({getHighlightedMoveStep:resolution.highlightedMoveStep,getBoardComplete:()=>false,
  getPromotionQueue:()=>state.promotionQueue,getCandidates:()=>state.cand,setStatus(){},
  snapshotState:()=>({cand:core.cloneCandidates(state.cand),puzzle:[...state.puzzle]}),applyCycleChoice:cycle.apply,
  clearSearchResultsAfterApply:refresh,render:refresh,getHighlightedEurekaText:()=>state.activeStep?.desc,
  getLogEntries:()=>state.log,renderActionButtons(){}});
refresh();assert.ok(actions.canApply(resolution.highlightedMoveStep()));
assert.ok(actions.applyHighlightedMove());assert.deepEqual(state.cand[66],[1]);
assert.ok(state.promotionQueue.some(item=>item.cell===66&&item.digit===1));
assert.equal(state.undoStack.length,1);assert.equal(state.log.length,1);
assert.equal(actions.canApply(resolution.highlightedMoveStep()),false,'Do not apply or queue the same placement twice');
assert.ok(promotions.applyQueuedPromotions().some(item=>item.cell===66&&item.digit===1));
assert.equal(state.puzzle[66],1);assert.equal(actions.canApply(resolution.highlightedMoveStep()),false);
// The proof still supplies a real placement if earlier work already removed
// every exclusion but has not yet queued the singleton for promotion.
state.puzzle=[...grid];state.promotedValues=Array(81).fill(0);state.cand=core.cloneCandidates(marks);state.promotionQueue=[];
core.applyEliminations(state.cand,{items:record.eliminations});refresh();
assert.equal(state.activeStep.elim.items.length,0);assert.ok(actions.canApply(resolution.highlightedMoveStep()));
assert.ok(actions.applyHighlightedMove());assert.ok(state.promotionQueue.some(item=>item.cell===66&&item.digit===1));
assert.equal(actions.canApply(resolution.highlightedMoveStep()),false);
applicable=false;refresh();assert.equal(resolution.highlightedMoveStep(),null);assert.equal(actions.applyHighlightedMove(),false);
console.log('Condition 4 Apply passed: complete removals, placement promotion, undo/log, placement-only queueing and stale/repeat protection.');
