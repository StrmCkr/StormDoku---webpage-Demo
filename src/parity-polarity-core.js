/* Size-three polarity by local house permutation relations only.
   No digit templates, full-grid placements or Sudoku solver are used.
   The proof joins six individual house relations.
   The proof joins only six individual house relations. The sign of each
   surviving permutation is (-1) raised to its inversion count. */
(function(global) {
  const app=global.StormDokuApp=global.StormDokuApp||{};
  const houses=Array.from({length:27},(_,h)=>Array.from({length:9},(_,i)=>
    h<9?h*9+i:h<18?i*9+h-9:
      (Math.floor((h-18)/3)*3+Math.floor(i/3))*9+((h-18)%3)*3+i%3));
  function peer(a,b) {
    return Math.floor(a/9)===Math.floor(b/9)||a%9===b%9||
      Math.floor(a/27)*3+Math.floor(a%9/3)===Math.floor(b/27)*3+Math.floor(b%9/3);
  }
  const sign=p=>app.permutationSign.sign(p);
  // A relation contains the three seats of the digits, in digit order.
  function relation(grid,h,ds,hidden) {
    const cells=houses[h], available=cells.filter(c=>ds.some(d=>grid[c].includes(d)));
    if(hidden&&available.length!==3)return null;
    const tuples=[];
    for(const a of cells)if(grid[a].includes(ds[0]))
      for(const b of cells)if(b!==a&&grid[b].includes(ds[1]))
        for(const c of cells)if(c!==a&&c!==b&&grid[c].includes(ds[2]))
          tuples.push([a,b,c]);
    if(!tuples.length)return null;
    return {house:h,cells:hidden?available:null,tuples};
  }
  // Equality on shared seats, and inequality for equal digits in peers.
  function compatible(a,b) {
    for(let i=0;i<3;i++) {
      if(a[i]!==b[i]&&peer(a[i],b[i]))return false;
      for(let j=0;j<3;j++)if(i!==j&&a[i]===b[j])return false;
    }
    return true;
  }
  function find(grid,core,options={}) {
    if(!Array.isArray(grid)||grid.length!==81||grid.some(v=>!Array.isArray(v)||!v.length))
      return {records:[],incomplete:false};
    const records=[],seen=new Set(), maxChecks=options.maxChecks||2000000;
    let checks=0,incomplete=false;
    for(let a=1;a<=7;a++)for(let b=a+1;b<=8;b++)for(let c=b+1;c<=9;c++) {
      const ds=[a,b,c], cache=new Map();
      const get=(h,hidden)=> {
        const k=h+':'+hidden;
        if(!cache.has(k))cache.set(k,relation(grid,h,ds,hidden));
        return cache.get(k);
      };
      for(const transpose of [false,true]) {
        const line=n=>transpose?9+n:n;
        const box=(band,stack)=>18+(transpose?stack*3+band:band*3+stack);
        for(let band=0;band<3;band++)for(let s=0;s<3;s++)for(let t=s+1;t<3;t++) {
          const left=get(box(band,s),true),right=get(box(band,t),true);
          if(!left||!right)continue;
          for(let k=0;k<3;k++) {
            const anchor=get(line(3*band+k),true);
            if(!anchor)continue;
            for(let remote=0;remote<3;remote++)if(remote!==band) {
              const auxBand=3-band-remote;
              const aux1=get(box(auxBand,s),false),aux2=get(box(auxBand,t),false);
              if(!aux1||!aux2)continue;
              for(let z=0;z<3;z++) {
                const target=get(line(3*remote+z),true);
                if(!target)continue;
                const main=[left,right,anchor,target];
                // If each box has one seat per line, the two box orders
                // are derangements of one another. In S3 a derangement is
                // a 3-cycle, so their relative sign is +1.
                const lineOf=cell=>transpose?cell%9:Math.floor(cell/9);
                const aligned=[left,right].every(g=>new Set(g.cells.map(lineOf)).size===3);
                const alignedSign=(g,p)=>sign([...g.cells].sort((a,b)=>lineOf(a)-lineOf(b))
                  .map(cell=>p.indexOf(cell)));
                const rows=[];
                function test(x,y) {
                  if(++checks>maxChecks){incomplete=true;return false}
                  return compatible(x,y);
                }
                function join(chosen) {
                  if(incomplete)return;
                  if(chosen.length<4) {
                    for(const p of main[chosen.length].tuples) {
                      if(chosen.length===1 && aligned &&
                        app.permutationSign.compose(alignedSign(left,chosen[0]),alignedSign(right,p))!==1)continue;
                      if(chosen.every(q=>test(p,q)))join([...chosen,p]);
                      if(incomplete)return;
                    }
                    return;
                  }
                  // Project the two auxiliary box relations onto the four
                  // hidden triples, then join their remaining tuples.
                  const u=aux1.tuples.filter(p=>chosen.every(q=>test(p,q)));
                  if(incomplete||!u.length)return;
                  const v=aux2.tuples.filter(p=>chosen.every(q=>test(p,q)));
                  if(incomplete||!v.length)return;
                  let pairs=0;
                  for(const x of u)for(const y of v) {
                    if(test(x,y))pairs++;
                    if(incomplete)return;
                  }
                  if(!pairs)return;
                  const p=chosen[3];
                  rows.push({permutations:chosen.map((p,j)=>main[j].cells.map(cell=>ds[p.indexOf(cell)]).join('')),
                    signs:chosen.map((p,j)=>sign(main[j].cells.map(cell=>p.indexOf(cell)))),auxPairs:pairs});
                }
                join([]);
                if(incomplete)return {records,incomplete,checks};
                if(!rows.length)continue;
                // Project the linked relations onto the target's permutation sign.
                // Apply only the sign identity to the target's local matchings.
                const signs=new Set(rows.map(r=>r.signs[3]));
                const allowed=target.tuples.filter(p=>signs.has(sign(target.cells.map(cell=>p.indexOf(cell)))));
                if(!allowed.length||signs.size===2)continue;
                const supported=target.cells.map(cell=>new Set(allowed.map(p=>ds[p.indexOf(cell)])));
                const items=[];
                target.cells.forEach((cell,i)=>{
                  if(grid[cell].length>1)for(const digit of ds)
                    if(grid[cell].includes(digit)&&!supported[i].has(digit))items.push({cell,digit});
                });
                if(!items.length)continue;
                // Propagate a shared label through a naked pair of seats.
                // In every surviving permutation, anchorCell holds A. If two
                // cells in a house both see an A seat, they contain B and C.
                // A third cell seeing anchorCell and the pair cannot hold A,
                // B or C. The certificate is retained for each such removal.
                const pairProofs=[];
                const states=rows.map(row=>{
                  const values=new Map();
                  main.forEach((g,j)=>g.cells.forEach((cell,k)=>values.set(cell,Number(row.permutations[j][k]))));
                  return values;
                });
                for(const anchorCell of anchor.cells)for(let h=0;h<27;h++){
                  const seats=houses[h].filter(cell=>cell!==anchorCell &&
                    grid[cell].length>0 && grid[cell].every(d=>ds.includes(d)));
                  if(seats.length<2)continue;
                  for(let i=0;i<seats.length;i++)for(let j=i+1;j<seats.length;j++){
                    const pair=[seats[i],seats[j]];
                    const witnesses=states.map(values=>{
                      const a=values.get(anchorCell);
                      const occupied=[...values].filter(([,v])=>v===a).map(([cell])=>cell);
                      return {a,seen:pair.map(cell=>occupied.filter(p=>p!==cell&&peer(p,cell)))};
                    });
                    if(witnesses.some(w=>w.seen.some(v=>!v.length)))continue;
                    for(const cell of houses[h]){
                      if(cell===anchorCell||pair.includes(cell)||grid[cell].length<2||!peer(cell,anchorCell))continue;
                      const removed=grid[cell].filter(d=>ds.includes(d)).map(d=>({cell,digit:d}));
                      if(!removed.length)continue;
                      pairProofs.push({anchorCell,house:h,pair,target:cell,witnesses,eliminations:removed});
                    }
                  }
                }
                for(const proof of pairProofs)for(const e of proof.eliminations)
                  if(!items.some(v=>v.cell===e.cell&&v.digit===e.digit))items.push(e);
                items.sort((a,b)=>a.cell-b.cell||a.digit-b.digit);
                const key=items.map(x=>x.cell+':'+x.digit).sort().join(',');
                if(seen.has(key))continue;
                seen.add(key);
                const groups=main.map((g,j)=>({house:g.house,cells:g.cells,
                  signs:[...new Set(rows.map(r=>r.signs[j]))]}));
                records.push({kind:'polarity',digits:ds,groups,targetHouse:target.house,
                  auxiliaryHouses:[aux1.house,aux2.house],targetSigns:[...signs],rows,pairProofs,
                  cells:[...new Set([...main.flatMap(g=>g.cells), ...pairProofs.flatMap(p=>[p.anchorCell,...p.pair,p.target]),
                    ...houses[aux1.house].filter(i=>ds.some(d=>grid[i].includes(d))),
                    ...houses[aux2.house].filter(i=>ds.some(d=>grid[i].includes(d)))])],
                  eliminations:items});
                if(records.length>=(options.maxResults||100))return {records,incomplete:true,checks};
              }
            }
          }
        }
      }
    }
    return {records,incomplete,checks};
  }
  app.parityPolarity={find};
})(globalThis);
