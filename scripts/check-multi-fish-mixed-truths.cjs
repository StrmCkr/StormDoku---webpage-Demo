const assert=require('node:assert/strict');
global.window=global;
require('../src/browser-core');
require('../src/multi-fish-core');
const c=StormDoku, m=StormDokuMultiFish;
const a=['1369 2 346 148 468 5 7 369 1689','8 1367 367 9 2 16 136 4 5',
 '5 1469 46 7 3 1468 1689 69 2','4 36789 1 258 689 3689 2369 235679 679',
 '23679 36789 235678 2458 4689 34689 123469 235679 14679',
 '2369 369 2356 245 1 7 23469 8 469','167 14678 4678 3 489 2 5 679 46789',
 '237 3478 9 6 5 48 248 1 478','26 5 2468 148 7 1489 24689 269 3'
].join(' ').split(' ').map(s=>[...s].map(Number));
const g=a.map(x=>x.length===1?x[0]:0);
const hs=(ds,off,ns)=>ns.flatMap(n=>[...ds].map(d=>({kind:'house',sector:off+n-1,digit:+d})));
const cell=(r,col)=>({kind:'cell',cell:(r-1)*9+col-1});
const old1={truths:hs('16',0,[1,2,3,7,9]),
 links:[...hs('16',18,[1,2,3,7]),...hs('1',18,[8]),...hs('6',18,[9])]};
const old2={truths:[...hs('148',9,[4,6,7,9]),...hs('48',9,[5])],
 links:[...hs('148',18,[2]),...hs('18',18,[3]),...hs('48',18,[5]),...hs('14',18,[6]),...hs('148',18,[8]),...hs('48',18,[9])]};
assert.ok(m.verify(old1,a,g,c) && m.verify(old2,a,g,c));
assert.ok(!a[72].includes(1), 'r9c1=1 is already absent');
const proof={truths:[...hs('237',9,[1,3,8]),...hs('5',18,[6])],
 links:[...hs('3',0,[1]),...hs('7',0,[7]),...hs('2',0,[9]),...hs('237',18,[4]),
 cell(4,8),cell(5,8),cell(2,3),cell(8,1)]};
const expected=['r2c3:6','r4c8:6','r4c8:9','r5c3:6','r5c3:8','r5c8:6','r5c8:9',
 'r6c3:6','r7c1:7','r7c2:7','r7c9:7','r9c7:2','r4c2:3','r4c2:7',
 'r5c2:3','r5c2:7','r6c2:3'];
const result=m.find(a,g,c,{mixedOnly:true,withStats:true,maxResults:100});
for(const r of result.reports) assert.ok(m.verify(r,a,g,c));
const removals=new Set(result.reports.flatMap(r=>r.eliminations.map(e=>c.cellName(e.cell)+':'+e.digit)));
for(const key of expected) assert.ok(removals.has(key), 'Missing combined live deduction '+key);
// Some equivalent certificates have different footprints. Check the supplied
// certificate separately and require the search to find its live deductions.
const houses=[...c.ROWS,...c.COLS,...c.BOXES];
const matches=(s,i,d)=>s.kind==='cell'?s.cell===i:s.digit===d&&houses[s.sector].includes(i);
const proved=new Set();
for(let i=0;i<81;i++) if(!g[i]) for(const d of a[i]) {
 const t=proof.truths.filter(s=>matches(s,i,d)).length, l=proof.links.filter(s=>matches(s,i,d)).length;
 if(l>t) proved.add(c.cellName(i)+':'+d);
}
assert.ok(m.verify({...proof,eliminations:[]},a,g,c));
for(const key of proved) assert.ok(removals.has(key), 'Missing live deduction '+key);
console.log('Mixed truth search verified',proved.size,'live deductions from the supplied mixed certificate.');
