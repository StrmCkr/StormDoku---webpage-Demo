const core = (require('../src/browser-core.js'), globalThis.StormDoku);
require('../src/memory-chains-core.js');
const rows = [
'235 235 6 1239 139 7 125 4 8',
'2357 8 9 123 13 4 12567 1256 1257',
'27 4 1 5 6 8 9 3 27',
'6 9 2345 13 7 15 12458 1258 12345',
'8 135 7 4 2 1569 156 156 1359',
'2345 1235 2345 8 139 1569 12456 7 123459',
'1 6 245 7 8 3 245 9 245',
'259 7 8 19 4 129 3 125 6',
'2349 23 234 6 5 129 12478 128 1247'
];
const marks=rows.flatMap(r=>r.split(' ').map(s=>[...s].map(Number)));
const grid=marks.map(v=>v.length===1?v[0]:0);
const candidates=marks.map(v=>v.length===1?[]:v);

const atom=(r,c,d)=>((r-1)*9+c-1)*10+d;
const {variables,conflicts}=globalThis.StormDokuMemory.model(candidates,grid,core);
const target=atom(2,7,2);
// Exact-one variables along the supplied proof, ending at r6c1.
const route=['r3c9','r3c1','2 in r1','9 in c4','r8c1','r1c1','r1c2','r1c7','r2c9','5 in c8','r5c7','r6c7','r6c1'];
let previous=[target], memory=[target], proof=[];
for(const name of route){
 const variable=variables.find(v=>v.name===name);
 if(!variable) throw Error('Missing '+name);
 const linked=(a,b)=>conflicts.get(a)?.has(b);
 const left=variable.values.filter(a=>previous.length && previous.every(b=>linked(a,b)));
 const blocked=variable.values.filter(a=>memory.some(b=>linked(a,b)));
 const remaining=variable.values.filter(a=>!blocked.includes(a));
 console.log(name, 'left',left,'remaining',remaining);
 if(!left.length) throw Error('No link to previous at '+name);
 proof.push({name,left,blocked,remaining});
 if(!remaining.length) break;
 previous=remaining; memory.push(...remaining);
}
if(proof.at(-1).remaining.length) throw Error('No contradiction');
console.log('Supplied route verified, target r2c7<>2');


const report=globalThis.StormDokuMemory.find('g-whip',candidates,grid,core,
 {targets:[target],maxDepth:16,maxStates:1000000,maxResults:1});
if (!report.results.some(r => r.target === target && r.steps.length >= 13 && r.memoryLinks.length))
 throw Error('Missing deep G-Whip');
console.log('Targeted automatic search verified',report.results[0].steps.length,'steps');
