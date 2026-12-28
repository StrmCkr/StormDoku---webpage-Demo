/* Imp630: eleven's impossible three-digit diagrams, published as CLIPS
   rules by Denis Berthier. Source and limitations: docs/IMP630-SOURCE.md. */
(function (global) {
  'use strict';
  const permutations = [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
  const rowMaps = [];
  for (const swap of [0,1]) for (const a of permutations) for (const b of permutations)
    rowMaps.push([...a.map(r => swap*3+r), ...b.map(r => (1-swap)*3+r)]);
  const pop = n => { let k=0; for (;n;n&=n-1) k++; return k; };
  let compiled;
  function catalogue() {
    if (compiled) return compiled;
    if (!Array.isArray(global.StormDokuImp630Patterns)) return [];
    compiled = global.StormDokuImp630Patterns.map(({id,cells}) => {
      const masks = Array(9).fill(0);
      for (const c of cells) masks[c%9] |= 1 << Math.floor(c/9);
      const variants = [], seen = new Set();
      for (const rows of rowMaps) {
        const cols = masks.map(mask => {
          let result=0;
          for(let r=0;r<6;r++) if(mask & (1<<r)) result |= 1<<rows[r];
          return result;
        });
        const key=cols.join(',');
        if (!seen.has(key)) { seen.add(key); variants.push(cols); }
      }
      return {id,cells,variants};
    });
    return compiled;
  }
  // Each diagram is impossible with three colours. Morphing by legal row,
  // column, band, stack permutations or transpose preserves that property.
  // A live candidate outside the chosen digits is a guardian. The OR is
  // proved by the diagram, never by a completed Sudoku.
  function sources(atoms, options = {}) {
    const maxGuardians = Math.max(1, Math.min(12, options.maxGuardians || 5));
    const maxChecks = Math.max(1000, options.maxImp630Checks || 1000000);
    const maxSources = Math.max(1, options.maxImp630Sources || 200);
    const masks=Array(81).fill(0);
    for (const a of atoms) masks[Math.floor(a/10)] |= 1<<(a%10);
    // Decided values also occupy pattern cells. They are not live guardians.
    const fixed=Array.isArray(options.grid) ? options.grid : [];
    for(let c=0;c<81;c++) if(fixed[c]>=1 && fixed[c]<=9) masks[c]=1<<fixed[c];
    const patterns=catalogue(), out=[], seen=new Set();
    let checks=0, truncated=false;
    if (!patterns.length) return {sources:out,checks,truncated,unavailable:true};
    const digitTriples=[];
    for(let a=1;a<=7;a++) for(let b=a+1;b<=8;b++) for(let c=b+1;c<=9;c++)
      digitTriples.push([a,b,c]);
    // Restrict the search to two bands, or two stacks after transposition.
    outer: for (const transpose of [false,true]) for (let band1=0;band1<2;band1++)
      for(let band2=band1+1;band2<3;band2++) for(const digits of digitTriples) {
        const base=digits.reduce((m,d)=>m|(1<<d),0);
        const rows=[band1*3,band1*3+1,band1*3+2,band2*3,band2*3+1,band2*3+2];
        const cellAt=(r,c)=>transpose ? c*9+rows[r] : rows[r]*9+c;
        // Cost of placing a subset of the six rows in a target column.
        const costs=Array.from({length:9},(_,c)=>{
          const t=Array(64).fill(0);
          for(let s=1;s<64;s++) {
            const bit=s&-s, r=31-Math.clz32(bit), m=masks[cellAt(r,c)];
            t[s]= !(m&base) || (fixed[cellAt(r,c)] && !(m&base)) ? Infinity : t[s^bit]+pop(m&~base);
          }
          return t;
        });
        // Cheap lower bound: every occupied diagram cell costs at least the
        // smallest live outside-digit counts in this pair of bands.
        const available=[];
        for(let r=0;r<6;r++) for(let c=0;c<9;c++) {
          const m=masks[cellAt(r,c)];
          if(m&base) available.push(pop(m&~base));
        }
        if(available.length<10) continue;
        available.sort((a,b)=>a-b);
        if(available.slice(0,10).reduce((a,b)=>a+b,0)>maxGuardians) continue;
        for(const pattern of patterns) {
          const size=pattern.cells.length;
          if(available.length<size || available.slice(0,size).reduce((a,b)=>a+b,0)>maxGuardians) continue;
          for(const cols of pattern.variants) {
            if(++checks>maxChecks || out.length>=maxSources) { truncated=true; break outer; }
            // A source stack may map to any target stack, with any column
            // permutation inside it. Reject impossible partial mappings early.
            const choices=[0,1,2].map(s=>{
              const list=[];
              for(let dest=0;dest<3;dest++) for(const perm of permutations) {
                let cost=0;
                for(let j=0;j<3;j++) cost+=costs[dest*3+perm[j]][cols[s*3+j]];
                if(cost<=maxGuardians) list.push({dest,perm,cost});
              }
              return list;
            });
            if(choices.some(x=>!x.length)) continue;
            function visit(stack, used, cost, mapping) {
              if(out.length>=maxSources) return;
              if(stack===3) {
                const cells=[];
                for(let c=0;c<9;c++) for(let r=0;r<6;r++) if(cols[c]&(1<<r))
                  cells.push(cellAt(r,mapping[c]));
                cells.sort((a,b)=>a-b);
                const values=cells.flatMap(c=>Array.from({length:9},(_,i)=>i+1)
                  .filter(d=>(masks[c]&(1<<d)) && !(base&(1<<d))).map(d=>c*10+d)).sort((a,b)=>a-b);
                if(!values.length || values.length>maxGuardians) return;
                const key=values.join(',');
                if(seen.has(key)) return;
                seen.add(key);
                out.push({name:'Imp630 '+pattern.id+' '+digits.join(''),values,cells,digits:[...digits],
                  kind:'imp630',patternId:pattern.id,transpose});
                return;
              }
              for(const ch of choices[stack]) {
                if((used&(1<<ch.dest)) || cost+ch.cost>maxGuardians) continue;
                const next=[...mapping];
                for(let j=0;j<3;j++) next[stack*3+j]=ch.dest*3+ch.perm[j];
                visit(stack+1,used|(1<<ch.dest),cost+ch.cost,next);
                if(out.length>=maxSources) return;
              }
            }
            visit(0,0,0,[]);
          }
        }
      }
    return {sources:out,checks,truncated:truncated || out.length>=maxSources};
  }
  global.StormDokuImp630 = { catalogue, sources };
})(globalThis);
