'use strict';

// Bounded witness-first research for the 12/18-cell Guardian pair.
// Run with node scripts/search-guardian-shared-seats.cjs.
const labels = ["r1c5 r1c6 r4c5 r4c6 r4c7 r5c2 r5c7 r6c2 r6c6 r6c7 r7c5 r7c6","r1c8 r1c9 r3c7 r3c8 r4c1 r4c7 r4c8 r5c1 r5c6 r5c7 r5c8 r5c9 r6c1 r6c6 r6c7 r6c8 r8c7 r8c8"];
const id=p=>(+p[1]-1)*9+(+p[3]-1);
const ids=labels.map(x=>x.split(" ").map(id));
const fills=[["276244224676","722462446267"],["491236168294268348","942161326489386284"]];
const witness=["856172394213649587974583126387924615625318479149756238432867951761295843598431762","856712349123649578974583126387924615615378294249156837432867951761295483598431762"];
const g="100800300092000507003050006087900000000010000000000700000000300900760001003500080062";
const box=i=>Math.floor(i/27)*3+Math.floor(i%9/3);
const peer=(i,j)=>i!==j&&(Math.floor(i/9)===Math.floor(j/9)||i%9===j%9||box(i)===box(j));
const bit=d=>1<<d;
function emptiedSeats(domains, assignments){
 const fixed=new Map();
 for(const [cell,digit] of assignments){
  if (!(domains[cell]&bit(digit)) || fixed.has(cell)&&fixed.get(cell)!==digit) return [cell];
  fixed.set(cell,digit);
 }
 return domains.flatMap((m,cell)=>{
  if(fixed.has(cell))m&=bit(fixed.get(cell));
  for(const [other,digit] of fixed)if(peer(cell,other))m&=~bit(digit);
  return m?[]:[cell];
 });
}
// Propagate ordinary candidate seats only. A surviving trial may still be impossible.
function ordinarySeatCheck(domains, assignments) {
  const marks = domains.slice();
  for (const [cell, digit] of assignments) {
    const mask = bit(digit);
    if (!(marks[cell] & mask)) return { empty: cell };
    marks[cell] = mask;
  }
  const placed = new Set();
  let changed;
  do {
    changed = false;
    for (let cell = 0; cell < marks.length; cell++) {
      const mask = marks[cell];
      if (!mask) return { empty: cell };
      if ((mask & (mask - 1)) || placed.has(cell)) continue;
      placed.add(cell);
      for (let other = 0; other < marks.length; other++) {
        if (!peer(cell, other) || !(marks[other] & mask)) continue;
        marks[other] &= ~mask;
        if (!marks[other]) return { empty: other };
        changed = true;
      }
    }
    for (let house = 0; house < 27; house++) {
      const seats = Array.from({ length: 81 }, (_, i) => i).filter(i =>
        house < 9 ? Math.floor(i / 9) === house : house < 18 ? i % 9 === house - 9 : box(i) === house - 18);
      for (let digit = 1; digit <= 9; digit++) {
        const mask = bit(digit);
        const possible = seats.filter(cell => marks[cell] & mask);
        if (!possible.length) return { house, digit };
        if (possible.length === 1 && marks[possible[0]] !== mask) {
          marks[possible[0]] = mask;
          changed = true;
        }
      }
    }
  } while (changed);
  return null;
}

function screenExchangePair(domains, trial, exchanges) {
  const ordinary = ordinarySeatCheck(domains, [trial]);
  const orientations = exchanges.map(exchange => [exchange.a, exchange.b].map(filling =>
    ordinarySeatCheck(domains, [trial, ...exchange.seats.map((cell, i) => [cell, filling[i]])])));
  return { ordinary, orientations, viable: !ordinary && orientations.every(sides => sides.includes(null)) };
}

const trial=[[67,9]];
const orientations=ids.map((ss,k)=>fills[k].map(f=>[...trial,...ss.map((cell,i)=>[cell,+f[i]])]));
const domains=board=>[...board].map((d,i)=>+d?bit(+d):[...board].reduce((m,p,j)=>+p&&peer(i,j)?m&~bit(+p):m,1022));
const full=Array(81).fill(1022);
function solve(dom,limit=2,random=false,budget=6500){
 const a=Array(81).fill(0),used=Array(27).fill(0),sols=[];let n=0;
 const hs=a.map((_,i)=>[Math.floor(i/9),9+i%9,18+box(i)]);
 function go(){if(++n>budget)return;let i=-1,ds=null,k=10;
 for(let j=0;j<81;j++)if(!a[j]){let [r,c,b]=hs[j],m=dom[j]&~(used[r]|used[c]|used[b]),opts=[];for(;m;m&=m-1)opts.push(31-Math.clz32(m&-m));if(!opts.length)return;if(opts.length<k){i=j;ds=opts;k=opts.length;if(k===1)break;}}
 if(i<0){sols.push(a.join(""));return;}while(ds.length&&sols.length<limit&&n<=budget){let d=ds.splice(random?rand(ds.length):0,1)[0];a[i]=d;for(let h of hs[i])used[h]^=bit(d);go();for(let h of hs[i])used[h]^=bit(d);a[i]=0;}}
 go();return {sols,capped:n>budget};
}
let seed=946621;function rand(n){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)%n;}
const scope=[...new Set([21,77,67,...Array.from({length:27},(_,i)=>27+i),...ids.flat()])];
const req=Array(81).fill(0);req[67]=bit(9);
for(const sides of orientations)for(const ass of sides)for(const [i,d] of ass)req[i]|=bit(d);
for(let i of scope)for(let w of witness)req[i]|=bit(+w[i]);
const allowed=req.map((m,i)=>{let a=1022;for(let j=0;j<81;j++)if(peer(i,j))a&=~req[j];return m&&(m&(m-1))?0:m?a&m:a;});
function pool(s){return [...s].map((v,i)=>allowed[i]&bit(+v)?v:"0").join("");}
function screen(d){return orientations.map(sides=>sides.map(ass=>emptiedSeats(d,ass)));}
const controls=witness.map((w,k)=>({valid:!emptiedSeats(full,[...w].map((d,i)=>[i,+d])).length,active:ids.map((ss,i)=>fills[i].includes(ss.map(j=>w[j]).join(""))),r9c6:+w[77],r3c4:+w[21]}));
if (require.main === module) {
const seen=new Set(),data=[];
for(const mode of ["nearby","alternateSeats"]){let r={mode,seeds:0,distinct:0,multi:0,unique:0,capped:0,rejected:0,ordinaryRejected:0,max:0,hits:[]};for(let t=0;t<2048;t++){let p=[...g].map((x,i)=>i===67?"2":+x&&rand(100)<[12,28,48,68][t%4]?x:"0");if(mode==="alternateSeats"){p[21]=String([3,4,5,6,7,8,9][rand(7)]);p[77]=String([1,2,3,4,5,6,8][rand(7)]);}let [s]=solve(domains(p.join("")),1,true).sols;if(!s)continue;r.seeds++;let a=pool(s);if(seen.has(a))continue;seen.add(a);r.distinct++;r.max=Math.max(r.max,a.replace(/0/g,"").length);let d=domains(a);if(!screen(d).every(sides=>sides.some(e=>!e.length))){r.rejected++;continue;}if (ordinarySeatCheck(d,trial) || !orientations.every(sides=>sides.some(ass=>ordinarySeatCheck(d,ass)===null))) { r.ordinaryRejected++; continue; } let q=solve(d);if(q.sols.length===2)r.multi++;else if(q.capped)r.capped++;else if(q.sols.length===1){r.unique++;r.hits.push(a);}}data.push(r);}
const assert = require("node:assert/strict");
const regression = full.slice();
regression[77] = bit(7) | bit(9);
regression[21] = bit(1) | bit(2);
const failures = screen(regression);
assert(controls.every((control, i) => control.valid && control.active[i] && !control.active[1 - i]));
assert(failures[0].every(seats => seats.includes(77)));
assert(failures[1].every(seats => seats.includes(21)));
console.log(JSON.stringify({ controls, data, eligible: allowed.filter(Boolean).length, failures }, null, 2));

}
module.exports = { emptiedSeats, ordinarySeatCheck, screenExchangePair };
