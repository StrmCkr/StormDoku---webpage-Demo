(function(global){
  const app=global.StormDokuApp=global.StormDokuApp||{};
  // Group related certificates for display. Each removal retains its own
  // certificate; overlapping cells alone never establish a new deduction.
  function combine(records) {
    const groups=[];
    for(const record of records) {
      const digits=[...(record.digits||[])].sort((a,b)=>a-b).join('');
      const cells=new Set(record.cells||[]);
      for(const e of record.eliminations||[])cells.add(e.cell);
      const group={digits,cells,proofs:[record]};
      for(let i=0;i<groups.length;){
        const other=groups[i];
        if(other.digits!==digits||![...other.cells].some(c=>group.cells.has(c))){i++;continue;}
        for(const c of other.cells)group.cells.add(c);
        group.proofs.push(...other.proofs);groups.splice(i,1);i=0;
      }
      groups.push(group);
    }
    return groups.map(g=>{
      if(g.proofs.length===1)return g.proofs[0];
      const items=new Map(), proofs=g.proofs;
      for(let i=0;i<proofs.length;i++)for(const e of proofs[i].eliminations){
        const key=e.cell+':'+e.digit;
        if(!items.has(key))items.set(key,{...e,proofIndexes:[]});
        items.get(key).proofIndexes.push(i);
      }
      return {kind:'combined',digits:[...g.digits].map(Number),cells:[...g.cells],
        proofs,eliminations:[...items.values()].sort((a,b)=>a.cell-b.cell||a.digit-b.digit)};
    });
  }
  app.parityReports={combine};
})(globalThis);
