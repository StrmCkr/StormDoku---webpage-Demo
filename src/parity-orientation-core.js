(function(global){
 const app=global.StormDokuApp=global.StormDokuApp||{};
 const sets=[];
 for(let a=1;a<=7;a++)for(let b=a+1;b<=8;b++)for(let c=b+1;c<=9;c++)sets.push([a,b,c]);
 function find(grid,core,options={}){
  if(grid.length!==81||grid.some(v=>!v.length))return {records:[]};
  const peer=Array.from({length:81},(_,i)=>new Set(core.peersOf(i)));
  const records=[],seen=new Set(),max=options.maxResults||100;
  for(const axis of ['row','column']){
   const cell=(line,pos)=>axis==='row'?line*9+pos:pos*9+line;
   for(let band=0;band<3;band++)for(let mid=0;mid<3;mid++)
    for(let anchorLine=0;anchorLine<3;anchorLine++)for(let anchorPos=0;anchorPos<3;anchorPos++){
     const anchor=cell(band*3+anchorLine,mid*3+anchorPos);
     if(grid[anchor].length<2||grid[anchor].length>3)continue;
     const outer=[0,1,2].filter(x=>x!==mid);
     const otherLines=[0,1,2].filter(x=>x!==anchorLine);
     for(const ds of sets){
      if(!grid[anchor].every(d=>ds.includes(d))||grid[anchor].length!==3)continue;
      for(let external=0;external<9;external++){
       if(Math.floor(external/3)===band)continue;
       // For each anchor value, compare the two orientations of its box-to-line permutation.
       const branches=[];
       for(const d of ds){
        const orientations=[];
        for(const lines of [otherLines,[...otherLines].reverse()]){
         const sign=app.permutationSign.compose(app.permutationSign.sign([anchorLine,...lines]),
           app.permutationSign.sign([anchorLine,...otherLines]));
         const left=Array.from({length:3},(_,i)=>cell(band*3+lines[0],outer[0]*3+i))
          .filter(c=>grid[c].includes(d)&&!peer[anchor].has(c));
         const right=Array.from({length:3},(_,i)=>cell(band*3+lines[1],outer[1]*3+i))
          .filter(c=>grid[c].includes(d)&&!peer[anchor].has(c));
         const seats=[];
         for(const l of left)for(const r of right){
          if(peer[l].has(r))continue;
          const witnesses=Array.from({length:9},(_,i)=>cell(external,i)).filter(c=>grid[c].includes(d)
           &&![anchor,l,r].some(p=>peer[p].has(c)));
          if(witnesses.length)seats.push({l,r,witnesses});
         }
         if(seats.length)orientations.push({sign,seats});
        }
        branches.push({digit:d,orientations});
       }
       // This proof requires an orientation actually excluded for at least one digit.
       if(!branches.some(b=>b.orientations.length===1))continue;
       const live=branches.filter(b=>b.orientations.length);
       if(!live.length)continue;
       for(let remote=0;remote<9;remote++){
        if(Math.floor(remote/3)===band||remote===external)continue;
        const remoteCells=Array.from({length:9},(_,i)=>cell(remote,i));
        const tuples=[];
        for(const branch of live)for(const orientation of branch.orientations)for(const seat of orientation.seats){
         const fixed=[anchor,seat.l,seat.r],d=branch.digit;
         const choices=ds.map(v=>remoteCells.filter(c=>grid[c].includes(v)
          && (v!==d || false) && !fixed.some(p=>p===c||peer[p].has(c)&&v===d)));
         // The anchored digit is already in its band. The remote line must contain
         // all three digits. Exclude d from seats seeing its three placements.
         choices[ds.indexOf(d)]=remoteCells.filter(c=>grid[c].includes(d)
           &&!fixed.some(p=>p===c||peer[p].has(c)));
         for(const a of choices[0])for(const b of choices[1])if(a!==b)for(const c of choices[2])
          if(c!==a&&c!==b)tuples.push({digit:d,sign:orientation.sign,seat,remote:[a,b,c]});
        }
        if(!tuples.length)continue;
        const items=[];
        for(const d of grid[anchor])if(!tuples.some(t=>t.digit===d))items.push({cell:anchor,digit:d});
        // A remote line's three digits must occupy distinct seats. The two
        // outer-aligned seats can therefore constrain its remaining cells.
        const mandatory=new Set([anchor,...remoteCells]);
        for(const t of tuples)for(const p of [t.seat.l,t.seat.r])mandatory.add(p);
        for(const p of mandatory){
         if(p===anchor||grid[p].length<2)continue;
         const values=tuples.map(t=>{
          if(p===t.seat.l||p===t.seat.r)return t.digit;
          const j=t.remote.indexOf(p);return j>=0?ds[j]:null;
         });
         if(values.some(v=>v===null))continue;
         for(const d of grid[p])if(ds.includes(d)&&!values.includes(d))items.push({cell:p,digit:d});
        }
        if(!items.length)continue;
        const key=items.sort((a,b)=>a.cell-b.cell||a.digit-b.digit).map(x=>x.cell+':'+x.digit).join(',');
        if(seen.has(key))continue;seen.add(key);
        records.push({kind:'orientations',digits:ds,anchor,axis,band,external,remote,branches,
         tupleCount:tuples.length,eliminations:items,cells:[...new Set([anchor,
          ...branches.flatMap(b=>b.orientations.flatMap(o=>o.seats.flatMap(s=>[s.l,s.r,...s.witnesses]))),
          ...remoteCells.filter(c=>ds.some(d=>grid[c].includes(d)))])]});
        if(records.length>=max)return {records,incomplete:true};
       }
      }
     }
    }
  }
  return {records,incomplete:false};
 }
 app.parityOrientations={find};
})(globalThis);
