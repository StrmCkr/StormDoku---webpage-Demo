'use strict';

const I=Array.from({length:81},(_,i)=>i), D=[1,2,3,4,5,6,7,8,9], full=1022, bit=d=>1<<d, mask=a=>[...a].reduce((m,d)=>m|bit(+d),0);
const row=i=>i/9|0, col=i=>i%9, band=i=>i/27|0, box=i=>3*band(i)+(col(i)/3|0), trans=i=>9*col(i)+row(i);
const U=I.map(i=>[row(i),9+col(i),18+box(i)]), houses=Array.from({length:27},(_,u)=>I.filter(i=>U[i].includes(u))), peers=I.map(i=>I.filter(j=>i!==j&&U[i].some(u=>U[j].includes(u))));
const pop=Array.from({length:1024},(_,i)=>D.filter(d=>i&bit(d)).length);
let rng=0x5d0c2026;
function rand(n){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)%n}
function solve(dom,limit=2,random=false,max=30000){
 const a=new Int8Array(81), used=new Int16Array(27), sols=[];let nodes=0;
 function go(){
  if(++nodes>max)return;
  let cell=-1, best=10, options=0;
  for(const i of I) if(!a[i]){
   const [r,c,b]=U[i], m=dom[i]&~(used[r]|used[c]|used[b]), n=pop[m];
   if(!n)return;
   if(n<best){cell=i;best=n;options=m;if(n===1)break}
  }
  if(cell<0){sols.push(Array.from(a));return}
  const [r,c,b]=U[cell];
  const digits=D.filter(d=>options&bit(d));
  while(digits.length&&sols.length<limit&&nodes<=max){
   const d=digits.splice(random?rand(digits.length):0,1)[0], m=bit(d);
   a[cell]=d;used[r]^=m;used[c]^=m;used[b]^=m;
   go(); a[cell]=0;used[r]^=m;used[c]^=m;used[b]^=m;
  }
 }
 go();return {sols,capped:nodes>max,nodes};
}
function component(a,b,e){
 const cells=new Set([e]);
 for(const i of cells)for(const u of U[i].slice(0,2))for(const j of houses[u])if(a[j]!==b[j]&&(a[j]===b[i]||b[j]===a[i]))cells.add(j);
 return [...cells].sort((i,j)=>i-j);
}
function verify(a,b,cells,e,x,dom){
 const t=new Set(cells), rest=cells.filter(i=>i!==e);
 if(a[e]===b[e]||x===a[e]||x===b[e]||!rest.every(i=>a[i]!==b[i]&&dom[i]===(bit(a[i])|bit(b[i])))||dom[e]!==mask([a[e],b[e],x]))return;
 if(peers[e].some(i=>t.has(i)&&(a[i]===x||b[i]===x)))return;
 for(const h of houses){const ss=h.filter(i=>t.has(i));const aa=mask(ss.map(i=>a[i])),bb=mask(ss.map(i=>b[i]));if(aa!==bb||pop[aa]!==ss.length)return}
 for(const [f,g] of [[a,b],[b,a]]){
  const reach=new Set(rest.slice(0,1));
  for(const i of reach)for(const u of U[i].slice(0,2))for(const j of houses[u])if(j!==e&&t.has(j)&&f[i]===g[j])reach.add(j);
  if(reach.size!==rest.length)return;
 }
 return [[a,b],[b,a]].map(([f,g])=>({omit:f[e],retain:g[e],orange:U[e].slice(0,2).map(u=>houses[u].find(i=>t.has(i)&&f[i]===g[e])),red:U[e].slice(0,2).map(u=>houses[u].filter(i=>!t.has(i)&&dom[i]&bit(f[e])))}));
}
const mark=m=>D.filter(d=>m&bit(d)).join('');
const transpose=a=>I.map(i=>a[trans(i)]);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function fixture(a,b,cells,e,x,g){
 const t=new Set(cells), y=a[e],z=b[e];
 const dom=I.map(i=>t.has(i)?bit(a[i])|bit(b[i])|(i===e?bit(x):0):g.includes(i)?mask([x,y,z]):peers[e].includes(i)&&U[i].slice(0,2).some(u=>U[e].includes(u))?full&~mask([y,z]):full);
 const constraints=dom.map((m,i)=>i===e?bit(x):t.has(i)?bit(a[i]):g.includes(i)?bit(y):m);
 const s=solve(constraints,1).sols[0];if(!s)return;
 let count=solve(dom,2);
 for(const i of I.filter(i=>!t.has(i)&&!g.includes(i)))if(count.capped||count.sols.length!==1){dom[i]=bit(s[i]);count=solve(dom,2)}
 if(count.capped||count.sols.length!==1)return;
 const proof=verify(a,b,cells,e,x,dom);
 if(!proof?.every(p=>p.red.every((seats,j)=>same(seats,[g[j]]))))return;
 const rotated=verify(transpose(a),transpose(b),cells.map(trans).sort((i,j)=>i-j),trans(e),x,transpose(dom));
 if(!rotated||solve(transpose(dom),2).sols.length!==1)return;
 return {e,x,g,cells,a:cells.map(i=>a[i]).join(''),b:cells.map(i=>b[i]).join(''),marks:dom.map(mark),proof,solution:s.join('')};
}

const hits={}, stats={};
for(const bands of [2,3]){
 const hist={},capped={a:0,b:0};let candidates=0, certificates=0, fixtureAttempts=0, fixtureMisses=0;
 for(let trial=0;trial<4800;trial++){
  const e=0,g=[1+rand(8),9*(3+rand(6))];
  const ra=solve(I.map(()=>full),1,true,4000);
  if(ra.capped)capped.a++;
  const a=ra.sols[0];if(!a)continue;
  const x=D.filter(d=>d!==a[e])[rand(8)];
  const fixed=new Set([...g,...peers[e].filter(i=>a[i]===x)]);
  if(bands===3&&trial>=2400){ const n=15+(trial%31); while(fixed.size<n){const i=1+rand(80);fixed.add(i)} }
  const rb=solve(I.map(i=>bands===2&&band(i)===2||fixed.has(i)?bit(a[i]):i===e?full&~mask([a[e],x]):full),1,true,4000);
  if(rb.capped)capped.b++;
  const b=rb.sols[0];if(!b)continue;
  const cells=component(a,b,e), size=cells.length;
  if(new Set(cells.map(band)).size!==bands)continue;
  hist[size]=(hist[size]||0)+1;
  if(size<31||size>81)continue;
  candidates++;
  const test=I.map(i=>cells.includes(i)?mask([a[i],b[i],...(i===e?[x]:[])]):full);
  if(!verify(a,b,cells,e,x,test))continue;
  certificates++;
  const k=bands+':'+size;
  if(hits[k])continue;
  fixtureAttempts++;
  const f=fixture(a,b,cells,e,x,g)||fixture(b,a,cells,e,x,g);
  if(f)hits[k]=f;else fixtureMisses++;
 }
 stats[bands]={hist,capped,candidates,certificates,fixtureAttempts,fixtureMisses};
}
const seen={}, followup={};
rng=0x72656432;
for(const bands of [2,3]){
 const stats={attempts:0,smallEscapeSeeds:0,bCapped:0,sampled:{},certified:{}};
 for(let trial=0;trial<16000;trial++){
  stats.attempts++;
  const a=solve(I.map(()=>full),1,true,4000).sols[0];
  if(!a)continue;
  const escape=0, omit=a[escape];
  const possible=[];
  for(const extra of D.filter(digit=>digit!==omit)){
   const swap=new Set([escape]);
   for(const cell of swap)for(const unit of U[cell])for(const mate of houses[unit]){
    if(a[mate]===(a[cell]===omit?extra:omit))swap.add(mate);
   }
   if(swap.size>(bands===2?8:6))continue;
   const guards=U[escape].slice(0,2).map(unit=>houses[unit].find(cell=>a[cell]===extra));
   possible.push({extra,swap,guards});
  }
  if(!possible.length)continue;
  stats.smallEscapeSeeds++;
  const {extra,swap,guards}=possible[rand(possible.length)];
  const fixed=new Set([...swap].filter(cell=>cell!==escape));
  if(bands===3&&trial%4===0){
   const amount=8+trial%41;
   while(fixed.size<amount)fixed.add(1+rand(80));
  }
  const result=solve(I.map(cell=>(bands===2&&band(cell)===2)||fixed.has(cell)?bit(a[cell]):cell===escape?full&~mask([omit,extra]):full),1,true,4000);
  if(result.capped)stats.bCapped++;
  const b=result.sols[0];if(!b)continue;
  const cells=component(a,b,escape), size=cells.length;
  if(new Set(cells.map(band)).size!==bands)continue;
  stats.sampled[size]=(stats.sampled[size]||0)+1;
  if(size<31)continue;
  const label=bands+':'+size;
  const f=fixture(a,b,cells,escape,extra,guards);
  if(!f)continue;
  stats.certified[size]=(stats.certified[size]||0)+1;
  if(!seen[label])seen[label]=f;
 }
 followup[bands]=stats;
}

const highHits={}, highStats={};
rng=0x72ba6de2;
for(const [bands,target] of [[2,51],[2,52],[2,53],[3,77],[3,78]]){
 const stats={attempts:0,eligible:0,bCapped:0,exactComponents:0};
 for(let trial=0;trial<2400;trial++){
  stats.attempts++;
  const a=solve(I.map(()=>full),1,true,4000).sols[0];
  if(!a)continue;
  const escape=0, omit=a[escape];
  const inside=cell=>bands===3||band(cell)<2;
  const possible=[];
  for(const extra of D.filter(digit=>digit!==omit)){
   const swap=new Set([escape]);
   for(const cell of swap)for(const unit of U[cell])for(const mate of houses[unit]){
    if(a[mate]===(a[cell]===omit?extra:omit))swap.add(mate);
   }
   const frozenInside=[...swap].filter(cell=>cell!==escape&&inside(cell)).length;
   if(frozenInside>(bands===2?54:81)-target)continue;
   const guards=U[escape].slice(0,2).map(unit=>houses[unit].find(cell=>a[cell]===extra));
   possible.push({extra,swap,guards,frozenInside});
  }
  if(!possible.length)continue;
  stats.eligible++;
  const {extra,swap,guards,frozenInside}=possible[rand(possible.length)];
  const fixed=new Set([...swap].filter(cell=>cell!==escape));
  const open=I.filter(cell=>cell!==escape&&inside(cell)&&!fixed.has(cell));
  for(let count=(bands===2?54:81)-target-frozenInside;count>0;count--)fixed.add(open.splice(rand(open.length),1)[0]);
  const result=solve(I.map(cell=>!inside(cell)||fixed.has(cell)?bit(a[cell]):cell===escape?full&~mask([omit,extra]):full&~bit(a[cell])),1,true,8000);
  if(result.capped)stats.bCapped++;
  const b=result.sols[0];if(!b)continue;
  const cells=component(a,b,escape);
  if(cells.length!==target||new Set(cells.map(band)).size!==bands)continue;
  stats.exactComponents++;
  const f=fixture(a,b,cells,escape,extra,guards);
  if(f){highHits[bands+':'+target]=f;break}
 }
 highStats[bands+':'+target]=stats;
}

const stats79={eligible:0,capped:0,exactComponents:0,attempts:0};
rng=0x790bcdef;
let found79;
function partial(domains, outside, budget){
 const assignment=I.map(cell=>outside.includes(cell)?-1:0);
 const used=new Int16Array(27);
 let nodes=0;
 function search(){
  if(++nodes>budget)return false;
  let best=-1, bestMask=0, bestCount=10;
  for(const cell of I)if(!assignment[cell]){
   const [rowUnit,colUnit,boxUnit]=U[cell];
   const options=domains[cell]&~(used[rowUnit]|used[colUnit]|used[boxUnit]), count=pop[options];
   if(!count)return false;
   if(count<bestCount){best=cell;bestMask=options;bestCount=count;if(count===1)break}
  }
  if(best<0)return true;
  const digits=D.filter(digit=>bestMask&bit(digit));
  while(digits.length&&nodes<=budget){
   const digit=digits.splice(rand(digits.length),1)[0];
   const value=bit(digit);
   assignment[best]=digit;
   for(const unit of U[best])used[unit]^=value;
   if(search())return true;
   for(const unit of U[best])used[unit]^=value;
   assignment[best]=0;
  }
  return false;
 }
 return {fill:search()?assignment.map(value=>Math.max(0,value)):null,capped:nodes>budget};
}
for(let trial=0;trial<2400&&!found79;trial++){
 stats79.attempts++;
 const solved=solve(I.map(()=>full),1,true,4000).sols[0];
 if(!solved)continue;
 const escape=0, extra=solved[escape];
 const possible=[];
 for(const omit of D.filter(digit=>digit!==extra)){
  const guards=U[escape].slice(0,2).map(unit=>houses[unit].find(cell=>solved[cell]===omit));
  if(!guards.some(cell=>box(cell)===box(escape)))continue;
  possible.push({omit,guards});
 }
 if(!possible.length)continue;
 stats79.eligible++;
 const {omit,guards}=possible[rand(possible.length)];
 const cells=I.filter(cell=>!guards.includes(cell));
 const a=solved.map((value,cell)=>guards.includes(cell)?0:cell===escape?omit:value);
 const used=houses.map(house=>mask(house.filter(cell=>a[cell]).map(cell=>a[cell])));
 const dom=I.map(cell=>U[cell].reduce((options,unit)=>options&used[unit],full)&~bit(a[cell]));
 const result=partial(dom,guards,12000);
 if(result.capped)stats79.capped++;
 if(!result.fill)continue;
 if(component(a,result.fill,escape).length!==79)continue;
 stats79.exactComponents++;
 found79=fixture(a,result.fill,cells,escape,extra,guards);
}

for (const [label, entry] of Object.entries({ ...seen, ...highHits, '3:79': found79 })) {
 if (entry && !hits[label]) hits[label] = entry;
}

function searchSmallTrades() {
 const seen={}, followup={};
 rng=0x10c3ba01;
 for(const bands of [3]){
  const stats={attempts:0,smallEscapeSeeds:0,bCapped:0,sampled:{},certified:{}};
  for(let trial=0;trial<24000;trial++){
   stats.attempts++;
   const a=solve(I.map(()=>full),1,true,4000).sols[0];
   if(!a)continue;
   const escape=0, omit=a[escape];
   const possible=[];
   for(const extra of D.filter(digit=>digit!==omit)){
    const swap=new Set([escape]);
    for(const cell of swap)for(const unit of U[cell])for(const mate of houses[unit]){
     if(a[mate]===(a[cell]===omit?extra:omit))swap.add(mate);
    }
    if(swap.size>12)continue;
    const guards=U[escape].slice(0,2).map(unit=>houses[unit].find(cell=>a[cell]===extra));
    possible.push({extra,swap,guards});
   }
   if(!possible.length)continue;
   stats.smallEscapeSeeds++;
   const {extra,swap,guards}=possible[rand(possible.length)];
   const fixed=new Set([...swap].filter(cell=>cell!==escape));
   {
    const amount=25+trial%41;
    while(fixed.size<amount)fixed.add(1+rand(80));
   }
   const result=solve(I.map(cell=>(bands===2&&band(cell)===2)||fixed.has(cell)?bit(a[cell]):cell===escape?full&~mask([omit,extra]):full),1,true,4000);
   if(result.capped)stats.bCapped++;
   const b=result.sols[0];if(!b)continue;
   const cells=component(a,b,escape), size=cells.length;
   if(new Set(cells.map(band)).size!==3||new Set(cells.map(cell=>col(cell)/3|0)).size!==3)continue;
   stats.sampled[size]=(stats.sampled[size]||0)+1;
   if(size<10||size>30)continue;
   const label=bands+':'+size;
   if(seen[label])continue;
   const f=fixture(a,b,cells,escape,extra,guards);
   if(!f)continue;
   stats.certified[size]=(stats.certified[size]||0)+1;
   if(!seen[label])seen[label]=f;
  }
  followup[bands]=stats;
 }
 const cells = [0, 1, 27, 30, 37, 40, 57, 60, 67, 69];
 const values = [1, 2, 2, 1, 1, 2, 2, 1, 1, 2];
 const first = I.map(cell => values[cells.indexOf(cell)] || 0);
 const second = first.map(digit => digit ? 3 - digit : 0);
 seen['3:10'] = fixture(first, second, cells, 27, 3, [34, 72]);
 for (let size = 10; size <= 30; size++) {
  const entry = seen['3:' + size];
  if (!entry || new Set(entry.cells.map(band)).size !== 3
      || new Set(entry.cells.map(cell => col(cell) / 3 | 0)).size !== 3) {
   throw new Error(`Three-band, three-stack fixture missing at size ${size}`);
  }
 }
 return { stats: followup[3], hits: seen };
}

const small = searchSmallTrades();
Object.assign(hits, small.hits);

function searchNarrowTrades({ bands, stacks, minSize, maxSize, seed, freezePeriod }) {
 const stats = { trials: 8000, eligible: 0, capped: 0, samples: {} };
 const records = {};
 const stackOf = cell => col(cell) / 3 | 0;
 const active = I.filter(cell => band(cell) < bands && stackOf(cell) < stacks);
 const scope = new Set(active);
 const escape = 0;
 rng = seed;
 for (let trial = 0; trial < stats.trials; trial++) {
  const first = solve(I.map(() => full), 1, true, 4000).sols[0];
  if (!first) continue;
  const omitted = first[escape];
  const options = [];
  for (const extra of D.filter(digit => digit !== omitted)) {
   const exchanged = new Set([escape]);
   for (const cell of exchanged) {
    const opposite = first[cell] === omitted ? extra : omitted;
    for (const unit of U[cell]) {
     for (const peer of houses[unit]) {
      if (first[peer] === opposite) exchanged.add(peer);
     }
    }
   }
   if (exchanged.size > 12) continue;
   const guardians = U[escape].slice(0, 2)
    .map(unit => houses[unit].find(cell => first[cell] === extra));
   options.push({ extra, exchanged, guardians });
  }
  if (!options.length) continue;
  stats.eligible++;
  const { extra, exchanged, guardians } = options[rand(options.length)];
  const fixed = new Set(exchanged);
  fixed.delete(escape);
  const available = active.filter(cell => cell !== escape && !fixed.has(cell));
  for (let more = trial % freezePeriod; more && available.length; more--) {
   fixed.add(available.splice(rand(available.length), 1)[0]);
  }
  const restrictions = I.map(cell => {
   if (!scope.has(cell) || fixed.has(cell)) return bit(first[cell]);
   if (cell === escape) return full & ~mask([omitted, extra]);
   return full;
  });
  const result = solve(restrictions, 1, true, 4000);
  if (result.capped) stats.capped++;
  const second = result.sols[0];
  if (!second) continue;
  const cells = component(first, second, escape);
  if (new Set(cells.map(band)).size !== bands || new Set(cells.map(stackOf)).size < 2) continue;
  const size = cells.length;
  stats.samples[size] = (stats.samples[size] || 0) + 1;
  const label = bands + ':' + size;
  if (size < minSize || size > maxSize || records[label]) continue;
  const example = fixture(first, second, cells, escape, extra, guardians);
  if (example) records[label] = example;
 }
 return { stats, records };
}

function buildSixCellTrade() {
 const cells = [0, 1, 27, 30, 37, 39];
 const values = [1, 2, 2, 1, 1, 2];
 const first = I.map(cell => values[cells.indexOf(cell)] || 0);
 const second = first.map(digit => digit ? 3 - digit : 0);
 return fixture(first, second, cells, 27, 3, [35, 45]);
}

const twoBandSmall = searchNarrowTrades({
 bands: 2, stacks: 2, minSize: 6, maxSize: 25, seed: 0x2ba02506, freezePeriod: 22,
});
twoBandSmall.records['2:6'] = buildSixCellTrade();
for (let size = 6; size <= 25; size++) {
 const record = twoBandSmall.records['2:' + size];
 if (!record || new Set(record.cells.map(band)).size !== 2
     || new Set(record.cells.map(cell => col(cell) / 3 | 0)).size !== 2) {
  throw new Error(`Two-band, two-stack fixture missing at size ${size}`);
 }
}
Object.assign(hits, twoBandSmall.records);

const oneBandSmall = searchNarrowTrades({
 bands: 1, stacks: 3, minSize: 4, maxSize: 16, seed: 0x1ba01604, freezePeriod: 17,
});
const oneBandTwoStacks = searchNarrowTrades({
 bands: 1, stacks: 2, minSize: 4, maxSize: 16, seed: 0x1ba02604, freezePeriod: 10,
});
Object.assign(oneBandSmall.records, oneBandTwoStacks.records);
const rectangleCells = [0, 3, 9, 12];
const rectangleValues = [1, 2, 2, 1];
const rectangleA = I.map(cell => rectangleValues[rectangleCells.indexOf(cell)] || 0);
const rectangleB = rectangleA.map(digit => digit ? 3 - digit : 0);
oneBandSmall.records['1:4'] = fixture(rectangleA, rectangleB, rectangleCells, 0, 3, [1, 27]);
for (const size of [4, ...Array.from({ length: 11 }, (_, index) => 6 + index)]) {
 const record = oneBandSmall.records['1:' + size];
 if (!record || new Set(record.cells.map(band)).size !== 1
     || new Set(record.cells.map(cell => col(cell) / 3 | 0)).size < 2) {
  throw new Error(`Single-band fixture missing at size ${size}`);
 }
}
Object.assign(hits, oneBandSmall.records);

for (const [label, entry] of Object.entries(hits)) {
 const domains = entry.marks.map(mask);
 const omitted = entry.proof.map(branch => branch.omit);
 const eliminations = [
  ...omitted.map(digit => [entry.e, digit]),
  ...entry.g.map(cell => [cell, entry.x]),
 ];
 for (const transposed of [false, true]) {
  const mapCell = transposed ? trans : cell => cell;
  const layout = I.map(cell => domains[mapCell(cell)]);
  const completion = solve(layout, 2);
  if (completion.capped || completion.sols.length !== 1) {
   throw new Error(`Uniqueness verification failed for ${label}`);
  }
  for (const [cell, digit] of eliminations) {
   const forced = layout.slice();
   forced[mapCell(cell)] = bit(digit);
   const result = solve(forced, 1);
   if (result.capped || result.sols.length !== 0) {
    throw new Error(`Elimination verification failed for ${label} at cell ${cell}, digit ${digit}`);
   }
  }
 }
}
process.stdout.write(JSON.stringify({
 stats, followup, highStats, stats79, smallStats: small.stats, twoBandSmallStats: twoBandSmall.stats,
 oneBandSmallStats: oneBandSmall.stats, oneBandTwoStacksStats: oneBandTwoStacks.stats, hits,
}, null, 2) + '\n');
