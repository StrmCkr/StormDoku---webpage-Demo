const assert=require('node:assert/strict');
global.window=globalThis;
for(const file of ['browser-core','advanced-family-core','memory-chains-core','forcing-core',
  'app-solver-hierarchy','app-rating-data','app-difficulty-data','app-difficulty-info','app-rating-runtime'])
  require('../src/'+file+'.js');
const phases=StormDokuApp.solverHierarchy.build();
const entries=StormDokuApp.difficultyInfo.flowEntries(phases);
assert.equal(entries.length,phases.length);
assert.ok(entries.every(e=>typeof e.description==='string' && !e.description.includes('undefined')));
const names=entries.map(e=>e.description);
for(const n of ['Size 2 Parity','Size 3 Parity','Size >3 Parity','Exocet · Plain',
  'Exocet · JR','Multi-Fish','MSLS','ZT-Whip','ORk-G-Braid',
  'Forcing Chain','Dynamic Forcing Net','Nishio','Bowman’s Bingo'])
  assert.ok(names.includes(n),'Missing '+n);
assert.ok(names.indexOf('Exocet · Plain')<names.indexOf('Exocet · JR'));
assert.ok(StormDokuApp.difficultyInfoData.groups.find(g=>g.category==='MENTAL FORCE AWAKENED').items.some(([n])=>n==='Forcing Chain'));
console.log('Difficulty popup:',entries.length,'ordered phases; advanced families and score bands passed.');
