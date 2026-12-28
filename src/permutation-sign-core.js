/* Permutation signs and signed orientation relations, shared by parity searches. */
(function(global) {
  'use strict';
  const app=global.StormDokuApp=global.StormDokuApp||{};
  const EVEN=1, ODD=2, BOTH=3;
  function sign(values) {
    let odd=0;
    for(let i=0;i<values.length;i++)for(let j=i+1;j<values.length;j++)
      if(values[i]>values[j])odd^=1;
    return odd?-1:1;
  }
  function compose(a,b){return a*b}
  function mask(s){return s===1?EVEN:ODD}
  function productMask(a,b){
    let m=0;
    for(const x of [1,-1])for(const y of [1,-1])
      if((a&mask(x))&&(b&mask(y)))m|=mask(compose(x,y));
    return m;
  }
  // Each edge gives sign(v) = sign(u) * edge.sign. A two-item swap
  // reverses orientation. A negative product around a cycle is inconsistent.
  function propagate(start,neighbors) {
    const signs=new Map([[start,1]]),queue=[start];let conflict=false;
    for(let i=0;i<queue.length;i++)for(const e of neighbors(queue[i])){
      const s=compose(signs.get(queue[i]),e.sign);
      if(signs.has(e.to)){if(signs.get(e.to)!==s)conflict=true;}
      else {signs.set(e.to,s);queue.push(e.to);}
    }
    return {signs,queue,conflict};
  }
  app.permutationSign={sign,compose,mask,productMask,propagate,EVEN,ODD,BOTH};
})(globalThis);
