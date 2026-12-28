const assert = require('node:assert/strict');
require('../src/browser-core.js');
require('../src/memory-chains-core.js');
const core = globalThis.StormDoku, mem = globalThis.StormDokuMemory;
const solution = Array.from({length:81}, (_,c)=>(Math.floor(c/9)*3+Math.floor(c/27)+c%9)%9+1);
let seed=719;
function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
function completion(candidates, cell, digit) {
  const grid=Array(81).fill(0); grid[cell]=digit;
  function visit(){
    let best=-1, choices=null;
    for(let c=0;c<81;c++) if(!grid[c]){
      const ds=candidates[c].filter(d=>core.peersOf(c).every(p=>grid[p]!==d));
      if(!ds.length)return false;
      if(!choices||ds.length<choices.length){best=c;choices=ds;}
    }
    if(best<0)return true;
    for(const d of choices){grid[best]=d;if(visit())return true;}
    grid[best]=0;return false;
  }
  return visit();
}
const positiveFixtures = new Map();
for(const [mode] of mem.modes){
 let count=0;
 for(let trial=0;trial<30&&!count;trial++){
  const candidates=solution.map(d=>{
   const s=new Set([d]), n=2+Math.floor(random()*3);
   while(s.size<n)s.add(1+Math.floor(random()*9));
   return [...s].sort((a,b)=>a-b);
  });
  const report=mem.find(mode,candidates,Array(81).fill(0),core,{maxDepth:4,maxStates:50000,maxResults:2});
  for(const r of report.results){
   const cell=Math.floor(r.target/10),digit=r.target%10;
   assert.notEqual(solution[cell],digit,mode+' removed known solution');
   assert.equal(completion(candidates,cell,digit),false,mode+' has completion');
   assert.ok(mem.drawingLinks(r).length,mode+' missing drawing');
   positiveFixtures.set(mode, candidates);
   count++;
  }
 }
 assert.ok(count,mode+' no positive result');
 console.log(mode+': independently checked '+count+' eliminations');
}

// Check the packaged offline worker exposes the same search and proof data.
const vm = require('node:vm');
const { buildSearchWorkerSource } = require('./build-search-worker.js');
let reply;
const context = vm.createContext({ self: { postMessage(message) { reply = message; } }, console, setTimeout, clearTimeout });
vm.runInContext(buildSearchWorkerSource(), context);
assert.ok(context.StormDokuMemory);
assert.deepEqual(Array.from(context.StormDokuMemory.modes, m => m[0]), mem.modes.map(m => m[0]));
console.log('Offline worker contains all Memory Chains searches.');

// Exercise the real worker message handler, including variant configuration.
const messages = [];
const worker = { postMessage: message => messages.push(message) };
const sandbox = vm.createContext({ self: worker, console, setTimeout, clearTimeout });
vm.runInContext(buildSearchWorkerSource(), sandbox);
const marks = solution.map(d => [d, d % 9 + 1]);
for (const [mode] of mem.modes) {
  messages.length = 0;
  worker.onmessage({ data: { id: mode, type: 'memory-chains', payload: {
    mode, candidateGrid: positiveFixtures.get(mode), grid: Array(81).fill(0), variantSettings: {},
    limits: { maxDepth: 4, maxStates: 50000, maxResults: 2 }
  } } });
  const response = messages.find(m => m.id === mode && (m.result || m.error));
  assert.ok(response && response.result && Array.isArray(response.result.results), mode + ' worker failed');
  assert.equal(response.result.inconsistent, undefined, mode + ' unexpected inconsistent grid');
  assert.ok(response.result.results.length, mode + ' worker missed positive fixture');
  assert.ok(response.result.results.every(r => r.memoryLinks?.length && (r.steps.length
    || r.branches?.every(b => Number.isInteger(b.end)
      || (Array.isArray(b.end) && b.end.length && b.end.every(Number.isInteger))))),
    mode + ' missing proof or drawing');
}
console.log('All ' + mem.modes.length + ' Memory Chains worker message routes passed.');
