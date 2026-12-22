const vm=require('node:vm');const assert=require('node:assert/strict');require('../src/search-worker-source');let reply;const self={postMessage:m=>{if(m.result||m.error)reply=m}};const ctx=vm.createContext({self});vm.runInContext(global.StormDokuSearchWorkerSource,ctx);
const run=(type,candidateGrid,grid,givens=Array(81).fill(0),extra={})=>{reply=null;self.onmessage({data:{id:1,type,payload:{candidateGrid,grid,givens,...extra}}});assert(reply?.result,JSON.stringify(reply));return reply.result.results};
const make=(entries,noise=[])=>{const c=Array.from({length:81},()=>[...noise]);for(const [i,d] of entries)c[i]=[...d].map(Number);return c};
const fixed=(entries)=>{const g=Array(81).fill(0);for(const [i,d] of entries)g[i]=d;return g};
const fxy=[[43,'46'],[34,'56'],[25,'68'],[70,'78'],[16,'689']];
const fc=[[43,'46'],[34,'56'],[25,'68'],[70,'78'],[69,'67'],[78,'69'],[16,'89']];
const corners=[52,53,61,62]; const grid=fixed([[53,2],[62,1]]);
const g9=fixed([[3,2],[12,1]]);
const cases=[['3-xy',grid,make([...fxy,[52,'14'],[61,'257']]),corners,[[16,6],[16,8]],{}],['3-chain',grid,make([...fc,[52,'14'],[61,'2579']]),corners,[[16,8]],{}],['9',g9,make([[0,'13'],[9,'24'],[10,'34'],[1,'35']],[1,2,3,4,5,6,7,8,9]),[0,3,9,12],[[1,3]],{enableFullGuardianLinks:false}]];
const morph=(v,f)=>{const o=[];v.forEach((x,i)=>o[f(i)]=x);return o};
const orientations=[i=>i,i=>9*Math.floor(i/9)+8-i%9,i=>72-9*Math.floor(i/9)+i%9,i=>9*(i%9)+Math.floor(i/9)];
for(const [t,g,marks,rect,expected,options] of cases){
 const c=marks.map((v,i)=>g[i]?[]:v.filter(d=>!ctx.StormDoku.peersOf(i).some(p=>g[p]===d)));
 let baseline;
 for(const f of orientations){
  const grid=morph(g,f), live=morph(c,f), givens=Array(81).fill(0);
  const key=rect.map(f).sort((a,b)=>a-b).join();
  const search=clues=>run('avoidable-uniqueness-type-'+t,live,grid,clues,options).filter(r=>r.cells.join()===key);
  const reports=search(givens);const actual=new Set(reports.flatMap(r=>r.eliminations.map(e=>e.cell+':'+e.digit)));
  assert(reports.length,t);
  for(const r of reports)for(const {cell,digit} of r.eliminations){assert(!grid[cell]);assert(live[cell].includes(digit));}
  for(const [cell,d] of expected)assert(actual.has(f(cell)+':'+d),t+' '+cell+':'+d);
  const back=new Map(Array.from({length:81},(_,i)=>[f(i),i]));
  const normalized=[...actual].map(k=>{const [i,d]=k.split(':').map(Number);return back.get(i)+':'+d;}).sort();
  if(baseline)assert.deepEqual(normalized,baseline,t);else baseline=normalized;
  g.forEach((d,i)=>{if(d){const clues=[...givens];clues[f(i)]=d;assert.equal(search(clues).length,0,t);}});
 }
 console.log(t,baseline.join(' '));
}

const missing = make([[0,'25'],[5,'27'],[18,'27'],[23,'27']]);
const rectangle = r => r.cells.join() === '0,5,18,23';
for (const transform of orientations) {
  const marks = morph(missing, transform);
  const blank = fixed([]);
  const key = [0,5,18,23].map(transform).sort((a,b)=>a-b).join();
  const matches = record => record.cells.join() === key && record.digits.join() === '2,7';
  const [record] = run('avoidable-uniqueness-type-1',marks,blank).filter(matches);
  assert.equal(record?.classification,'Avoidable Unique Rectangle Type 1.1');
  assert.equal(record.proof.missingDigit,7);
  assert.equal(JSON.stringify(record.eliminations),JSON.stringify([{cell:transform(0),digit:2}]));
  assert(!run('uniqueness',marks,blank).some(matches));
  const complete = morph(make([[0,'257'],[5,'27'],[18,'27'],[23,'27']]),transform);
  assert(run('uniqueness',complete,blank).some(matches));
  assert(!run('avoidable-uniqueness-type-1',complete,blank).some(matches));
}
const solved=fixed([[5,7],[18,7],[23,2]]);
const live=make([[0,'25']]);
assert(run('avoidable-uniqueness-type-1',live,solved).some(r=>rectangle(r)&&r.eliminations.some(e=>e.cell===0&&e.digit===2)));
assert(!run('uniqueness',live,solved).some(rectangle));

const casesMissing = [
  { type: '2.1', operation: '2-5', entries: [[0,'27'],[5,'27'],[9,'37'],[14,'23'],[10,'34']], target: 10 },
  { type: '5.1', operation: '2-5', entries: [[0,'37'],[5,'27'],[9,'27'],[14,'37'],[10,'34']], target: 10 },
  { type: '3.1', operation: '3', entries: [[0,'27'],[5,'27'],[9,'37'],[14,'24'],[10,'34'],[11,'35']], target: 11 },
];
for (const { type, operation, entries, target } of casesMissing) {
  for (const transform of orientations) {
    const grid = fixed([]);
    const marks = morph(make(entries), transform);
    const key = [0,5,9,14].map(transform).sort((a,b)=>a-b).join();
    const matches = record => record.cells.join() === key && record.digits.join() === '2,7';
    const result = run('avoidable-uniqueness-type-'+operation, marks, grid).filter(matches);
    assert.equal(result.length,1,type);
    assert.equal(result[0].classification,'Avoidable Unique Rectangle Type '+type);
    assert(result[0].proof.missingCandidates.length);
    assert.equal(JSON.stringify(result[0].eliminations),JSON.stringify([{cell:transform(target),digit:3}]));
    assert(!run('uniqueness-type-'+operation,marks,grid).some(matches));
    for (const corner of [0,5,9,14]) {
      const givens = fixed([[transform(corner),marks[transform(corner)][0]]]);
      assert(!run('avoidable-uniqueness-type-'+operation,marks,grid,givens).some(matches));
    }
  }
}
console.log('Unsolved missing-candidate AUR Types 2.1, 5.1, and 3.1 passed in all orientations.');

// r12c16 {27}: (7)r2c1=(7)r2c6, with 2 missing from r2c1.
for (const transform of orientations) {
  const grid = fixed([]);
  const marks = morph(make([[0,'27'],[5,'27'],[9,'37'],[14,'247']]), transform);
  const key = [0,5,9,14].map(transform).sort((a,b)=>a-b).join();
  const matches = record => record.cells.join() === key && record.digits.join() === '2,7';
  const search = (candidates = marks, values = grid, givens = grid) =>
    run('avoidable-uniqueness-type-4', candidates, values, givens).filter(matches);
  const [record, duplicate] = search();
  assert(record && !duplicate);
  assert.equal(record.classification, 'Avoidable Unique Rectangle Type 4.1');
  assert.equal(record.lockedDigit, 7);
  assert.equal(JSON.stringify(record.proof.missingCandidates), JSON.stringify([{cell:transform(9),digit:2}]));
  assert.equal(JSON.stringify(record.eliminations), JSON.stringify([{cell:transform(14),digit:2}]));
  assert(!run('uniqueness-type-4', marks, grid).some(matches));
  for (const corner of [0,5,9,14]) {
    assert.equal(search(marks, grid, fixed([[transform(corner),marks[transform(corner)][0]]])).length, 0);
  }
  const extraSeat = marks.slice();
  extraSeat[transform(10)] = [3,7];
  assert.equal(search(extraSeat).length, 0);
  assert.equal(search(marks, fixed([[transform(10),7]])).length, 0);
}
console.log('Unsolved missing-candidate AUR Type 4.1 sector lock passed in all orientations.');

// (7)r12/c16 locks 7 onto a diagonal of r12c16. The spare
// candidate in r3c1 prevents the opposite fish orientation.
for (const transform of orientations) {
  const grid = fixed([]);
  const marks = morph(make([[0,'37'],[5,'27'],[9,'27'],[14,'247'],[18,'78']]), transform);
  const key = [0,5,9,14].map(transform).sort((a,b)=>a-b).join();
  const matches = record => record.cells.join() === key && record.digits.join() === '2,7';
  const search = (candidates = marks, values = grid, givens = grid) =>
    run('avoidable-uniqueness-type-6', candidates, values, givens).filter(matches);
  const [record, duplicate] = search();
  assert(record && !duplicate);
  assert.equal(record.classification, 'Avoidable Unique Rectangle Type 6.1');
  assert.equal(record.lockedDigit, 7);
  assert.equal(record.proof.fish.length, 1);
  assert.deepEqual(Array.from(record.eliminations, ({cell,digit})=>cell+':'+digit).sort(),
    [transform(0)+':7',transform(14)+':7'].sort());
  assert(!run('uniqueness-type-6', marks, grid).some(matches));
  // Filling the missing pencilmark returns the same trade to UR Type 6.
  const complete = marks.slice();
  complete[transform(0)] = [2,3,7];
  assert.equal(search(complete).length,0);
  assert(run('uniqueness-type-6',complete,grid).some(matches));
  const extraSeat = marks.slice();
  extraSeat[transform(10)] = [3,7];
  assert.equal(search(extraSeat).length,0);
  assert.equal(search(marks,fixed([[transform(10),7]])).length,0);
  for (const corner of [0,5,9,14]) {
    assert.equal(search(marks,grid,fixed([[transform(corner),marks[transform(corner)][0]]])).length,0);
  }
}
console.log('Unsolved missing-candidate AUR Type 6.1 restricted fish passed in all orientations.');

// (7)r2c1 forces (7)r1c6 through row 1, then (2)r2c6 through column 6.
for (const transform of orientations) {
  const grid = fixed([]);
  const marks = morph(make([[0,'27'],[5,'27'],[9,'37'],[14,'247'],[10,'78'],[18,'78'],[3,'28'],[23,'78']]), transform);
  const key = [0,5,9,14].map(transform).sort((a,b)=>a-b).join();
  const matches = record => record.cells.join() === key && record.digits.join() === '2,7';
  const search = (candidates = marks, values = grid, givens = grid) =>
    run('avoidable-uniqueness-type-7', candidates, values, givens).filter(matches);
  const [record, duplicate] = search();
  assert(record && !duplicate);
  assert.equal(record.classification, 'Avoidable Unique Rectangle Type 7.1');
  assert.equal(JSON.stringify(record.eliminations), JSON.stringify([{cell:transform(9),digit:7}]));
  const links = Array.from(record.internalLinks, link =>
    link.startingDigits[0] + ':' + [...link.activeCells,...link.linkedCells].sort((a,b)=>a-b).join()).sort();
  const [rowLink, columnLink] = [[7,0,5],[2,5,14]].map(([d,a,b]) =>
    d + ':' + [transform(a),transform(b)].sort((x,y)=>x-y).join());
  assert(links.includes(columnLink));
  assert(links.every(link => link === rowLink || link === columnLink));
  for (const type of ['uniqueness-type-7','avoidable-uniqueness-type-4','avoidable-uniqueness-type-6']) {
    assert(!run(type,marks,grid).some(matches),type);
  }
  for (const [cell, digit] of [[1,7],[23,2]]) {
    const extraSeat = marks.slice();
    extraSeat[transform(cell)] = [...new Set([...extraSeat[transform(cell)],digit,8])];
    const revised = search(extraSeat);
    if (digit === 2) assert.equal(revised.length,0);
    else assert(revised.every(item => item.internalLinks.every(link => link.startingDigits[0] !== 7)));
    const filled = fixed([[transform(cell),digit]]);
    const live = marks.map((values, seat) => filled[seat] ? []
      : values.filter(value => !ctx.StormDoku.peersOf(seat).some(peer => filled[peer] === value)));
    assert.equal(search(live,filled).length,0);
  }
  for (const corner of [0,5,9,14]) {
    assert.equal(search(marks,grid,fixed([[transform(corner),marks[transform(corner)][0]]])).length,0);
  }
}
console.log('Unsolved missing-candidate AUR Type 7.1 strong links passed in all orientations.');

// r1c3=3 removes the first guardian and forces r3c4=3 in c4.
// That forced placement removes the second guardian at r2c6.
for (const transform of orientations) {
  const grid = fixed([]);
  const entries = [2,3,17,21,34,36,49,55,68,78].map(cell => [cell,'345']);
  const marks = morph(make([...entries,[0,'27'],[5,'27'],[9,'37'],[14,'23']], [4,5]), transform);
  const key = [0,5,9,14].map(transform).sort((a,b)=>a-b).join();
  const matches = record => record.cells.join() === key && record.digits.join() === '2,7';
  const search = (candidates = marks, givens = grid) =>
    run('avoidable-uniqueness-type-8', candidates, grid, givens).filter(matches);
  const hits = search();
  assert.deepEqual(Array.from(hits, r=>r.externalCell).sort((a,b)=>a-b), [2,21,36].map(transform).sort((a,b)=>a-b));
  const record = hits.find(r=>r.externalCell === transform(2));
  assert.equal(record.classification, 'Avoidable Unique Rectangle Type 8.1');
  assert.equal(JSON.stringify(record.eliminations), JSON.stringify([{cell:transform(2),digit:3}]));
  assert.equal(Array.from(record.guardianCells).sort((a,b)=>a-b).join(),[9,14].map(transform).sort((a,b)=>a-b).join());
  assert(record.forcingPlacements.some(placement=>placement.cell === transform(21) && placement.digit === 3));
  assert(!run('uniqueness-type-8',marks,grid).some(matches));
  assert(!run('avoidable-uniqueness-type-2-5',marks,grid)
    .some(r=>matches(r)&&r.eliminations.some(e=>e.cell === transform(2) && e.digit === 3)));
  const extraSeat = marks.slice();
  extraSeat[transform(30)] = [3,4,5];
  assert(!search(extraSeat).some(r=>r.externalCell === transform(2)));
  for (const corner of [0,5,9,14]) {
    assert.equal(search(marks,fixed([[transform(corner),marks[transform(corner)][0]]])).length,0);
  }
}
console.log('Unsolved missing-candidate AUR Type 8.1 external guardians passed in all orientations.');

// Either (3)r1c1 sees r1c2 directly, or (4)r2c1 forces
// (3)r2c2 through the bivalue {34}. Both cases remove (3)r1c2.
for (const transform of orientations) {
  const grid = fixed([]);
  const entries = [[0,'13'],[3,'12'],[9,'24'],[12,'12'],[10,'34'],[1,'35']];
  const marks = morph(make(entries,[1,2,3,4,5,6,7,8,9]),transform);
  const key = [0,3,9,12].map(transform).sort((a,b)=>a-b).join();
  const matches = record => record.cells.join() === key && record.digits.join() === '1,2';
  const search = (candidates = marks, givens = grid) =>
    run('avoidable-uniqueness-type-9', candidates, grid, givens).filter(matches);
  const [record, duplicate] = search();
  assert(record && !duplicate);
  assert.equal(record.classification, 'Avoidable Unique Rectangle Type 9.1');
  const expected = [[1,3],[2,3],[11,3],[18,3],[19,3],[20,3],
    [2,4],[11,4],[13,4],[14,4],[15,4],[16,4],[17,4],[18,4],[19,4],[20,4]];
  assert.deepEqual(Array.from(record.eliminations, ({cell,digit}) => cell + ':' + digit).sort(),
    expected.map(([cell,digit]) => transform(cell) + ':' + digit).sort());
  assert(record.eliminations.every(({cell,digit}) => !grid[cell] && marks[cell].includes(digit)));
  assert(!run('uniqueness-type-9',marks,grid,grid,{enableFullGuardianLinks:false}).some(matches));
  const broken = marks.slice();
  broken[transform(10)] = [3,4,6,7,8,9];
  assert(!search(broken).some(r=>r.eliminations.some(e=>e.cell === transform(1) && e.digit === 3)));
  for (const corner of [0,3,9,12]) {
    assert.equal(search(marks,fixed([[transform(corner),marks[transform(corner)][0]]])).length,0);
  }
}
console.log('Unsolved missing-candidate AUR Type 9.1 guardian chains passed in all orientations.');
