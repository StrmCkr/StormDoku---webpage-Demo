global.window = global;
for (const file of ['browser-core', 'set-tools-core', 'ahs-core', 'als-core', 'app-toy-math', 'exocet-core']) require('../src/' + file);
const core = global.StormDoku;
const rows = [
  '124579 124689 124569 1267 1289 1269 45789 45789 3',
  '4579 4689 4569 367 389 369 45789 1 2',
  '1279 1289 3 127 4 5 789 789 6',
  '12459 3 12459 125 6 7 1459 2459 8',
  '6 1249 124579 8 125 124 3 24579 1479',
  '8 124 12457 9 1235 1234 14567 24567 147',
  '129 5 12689 4 129 1269 16789 3 179',
  '149 7 14689 1356 1359 1369 2 4689 149',
  '3 12469 12469 126 7 8 1469 469 5',
];
const candidates = rows.join(' ').split(' ').map(value => Array.from(value, Number));
const grid = candidates.map(values => values.length === 1 ? values[0] : 0);
const ctx = core.exocet.createContext(candidates, grid);
const digits = [1,2,4,9];
const nodes = [
  {kind:'AHS', cells:[0,9,18,27,54,63]},
  {kind:'AHS', cells:[1,10,19,37,46,73]},
  {kind:'ALS', cells:[37,46]},
  {kind:'ALS', cells:[54,63]},
  {kind:'ALS', cells:[37,41]},
];
const choices = node => digits.map(digit => node.cells.filter(cell => candidates[cell].includes(digit)).map(cell => ({cell,digit})));
const models=[];
function walk(index, truths) {
  if(index===nodes.length){models.push(truths.slice()); return;}
  const nodeChoices=choices(nodes[index]);
  function digitWalk(d, selected){
    if(d===digits.length){
      const next=[...truths,...selected];
      if(ctx.feasible(next)) walk(index+1,next);
      return;
    }
    for(const item of nodeChoices[d]) if(selected.every(other=>ctx.distinct(item,other))
      && truths.every(other=>ctx.distinct(item,other))) digitWalk(d+1,[...selected,item]);
  }
  digitWalk(0,[]);
}
walk(0,[]);
const support=new Set(models.flat().map(item=>item.cell+':'+item.digit));
const elims=[];
for(let cell=0;cell<81;cell++)for(const digit of candidates[cell])if(!support.has(cell+':'+digit))elims.push({cell,digit});
console.log(JSON.stringify({models:models.length,elims,shared:[...support].length},null,2));
