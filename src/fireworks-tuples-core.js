(function (global) {
  'use strict';
  const core = global.StormDoku;
  // Each digit must occupy one of its exposed seats. If it occupied none,
  // the row and column would both need distinct placements in the same box.
  function findFireworkTuples(cand, size) {
    if (![3,4,5,6,7,8,9].includes(size)) return [];
    const peers=Array.from({length:81},(_,c)=>new Set(core.peersOf(c)));
    const records=[], seen=new Set();
    const box=c=>Math.floor(Math.floor(c/9)/3)*3+Math.floor(c%9/3);
    const sorted=a=>[...new Set(a)].sort((x,y)=>x-y);
    for(let pivot=0;pivot<81;pivot++){
      const r=Math.floor(pivot/9), col=pivot%9, b=box(pivot);
      const options=[];
      for(let digit=1;digit<=9;digit++){
        const row=[], column=[];
        for(let i=0;i<9;i++){
          const a=r*9+i, c=i*9+col;
          if(cand[a]?.includes(digit))row.push(a);
          if(cand[c]?.includes(digit))column.push(c);
        }
        if(!row.some(c=>box(c)===b)||!column.some(c=>box(c)===b))continue;
        const outerRow=row.filter(c=>box(c)!==b);
        const outerCol=column.filter(c=>box(c)!==b);
        // The intersection is a possible seat only when it is a candidate.
        const seats=sorted([...outerRow,...outerCol,...(cand[pivot]?.includes(digit)?[pivot]:[])]);
        if(!seats.length||seats.length>size)continue;
        options.push({digit,seats,outerRow,outerCol,
          innerRow:row.filter(c=>box(c)===b),innerCol:column.filter(c=>box(c)===b)});
      }
      function visit(start,selected,seats){
        if(selected.length===size){
          if(seats.length!==size)return;
          const digits=selected.map(s=>s.digit);
          const signature=digits.join('')+':'+seats.join(',');
          if(seen.has(signature))return;
          const eliminations=[];
          for(const cell of seats)for(const digit of cand[cell]||[])
            if(!digits.includes(digit))eliminations.push({cell,digit});
          for(const s of selected)for(let cell=0;cell<81;cell++){
            if(seats.includes(cell)||!cand[cell]?.includes(s.digit))continue;
            if(s.seats.every(v=>peers[cell].has(v)))eliminations.push({cell,digit:s.digit});
          }
          if(!eliminations.length)return;
          seen.add(signature);
          records.push({kind:'fireworks',mode:size===3?'triple':size===4?'quad':'tuple',
            relation:'locked',digits,intersection:pivot,sets:selected,seats,
            cells:sorted([...seats,...selected.flatMap(s=>[...s.innerRow,...s.innerCol])]),
            eliminations});
          return;
        }
        for(let i=start;i<options.length;i++){
          const next=sorted([...seats,...options[i].seats]);
          if(next.length<=size)visit(i+1,[...selected,options[i]],next);
        }
      }
      visit(0,[],[]);
    }
    return records;
  }
  // A Firework guarantees its digit in the intersection or one of the
  // outside arms. Different Fireworks may have different intersections.
  // If n distinct digits have only n seats in their union, those seats
  // form a locked set. No assignment enumeration is needed.
  function findOverlappingFireworks(cand, size, options = {}) {
    const peers=Array.from({length:81},(_,c)=>new Set(core.peersOf(c)));
    const proofs=options.proofs || core.findFireworkXors(cand, { ahsList: [] });
    const sorted=a=>[...new Set(a)].sort((x,y)=>x-y);
    const groups=[], keys=new Set();
    for(const p of proofs){
      const seats=sorted([...p.left.cells,...p.right.cells]);
      if(seats.length>size)continue;
      const key=p.digit+':'+seats.join(',');
      if(keys.has(key))continue;
      keys.add(key);groups.push({digit:p.digit,seats,intersection:p.intersection,source:p.sources,
        left:p.left.cells,right:p.right.cells});
    }
    const records=[],seen=new Set();
    let states=0,incomplete=false;
    const limit=Math.max(100,Number(options.maxStates)||30000);
    const maxResults=Math.max(1,Number(options.maxResults)||100);
    function visit(start,chosen,seats,digits){
      if(states++>=limit||records.length>=maxResults){incomplete=true;return;}
      if(chosen.length===size){
        if(seats.length!==size)return;
        const signature=digits.slice().sort((a,b)=>a-b).join('')+':'+seats.join(',');
        if(seen.has(signature))return;
        const eliminations=[];
        for(const cell of seats)for(const digit of cand[cell]||[])if(!digits.includes(digit))eliminations.push({cell,digit});
        for(const s of chosen)for(let cell=0;cell<81;cell++){
          if(!seats.includes(cell)&&cand[cell]?.includes(s.digit)&&s.seats.every(v=>peers[cell].has(v)))
            eliminations.push({cell,digit:s.digit});
        }
        if(!eliminations.length)return;
        seen.add(signature);
        records.push({kind:'fireworks',mode:size===3?'triple':'quad',relation:'locked',
          digits:digits.slice().sort((a,b)=>a-b),intersection:chosen[0].intersection,
          sets:chosen.map(s=>({...s,innerRow:s.source.innerRow||[],innerCol:s.source.innerCol||[]})),
          seats,cells:sorted([...seats,...chosen.flatMap(s=>[...(s.source.innerRow||[]),...(s.source.innerCol||[])])]),eliminations});
        return;
      }
      for(let i=start;i<groups.length&&!incomplete;i++){
        const g=groups[i];
        if(digits.includes(g.digit))continue;
        const next=sorted([...seats,...g.seats]);
        if(next.length>size)continue;
        visit(i+1,[...chosen,g],next,[...digits,g.digit]);
      }
    }
    visit(0,[],[],[]);
    return {records,states,incomplete};
  }
  // Compose verified Firework OR links. A weak connection is legal only
  // when every candidate in one group excludes every candidate in the other.
  function findFireworkConnections(cand, mode, options={}) {
    const proofs=options.proofs || core.findFireworkXors(cand,{ahsList:options.ahsList});
    const peers=Array.from({length:81},(_,c)=>new Set(core.peersOf(c)));
    const atoms=g=>g.cells.map(cell=>({cell,digit:g.digit}));
    const excludes=(a,b)=>a.cell===b.cell ? a.digit!==b.digit :
      a.digit===b.digit && peers[a.cell].has(b.cell);
    const weak=(a,b)=>atoms(a).every(x=>atoms(b).every(y=>excludes(x,y)));
    const key=g=>g.digit+':'+[...g.cells].sort((a,b)=>a-b).join(',');
    const links=proofs.filter(p=>p.left.cells.length&&p.right.cells.length);
    const views=links.flatMap((p,id)=>[
      {id,left:p.left,right:p.right,source:p.sources},
      {id,left:p.right,right:p.left,source:p.sources}]);
    const next=new Map();
    const limit=Math.max(100,options.maxStates||30000), maxResults=options.maxResults||100;
    let states=0,incomplete=false;
    const records=[],seen=new Set();
    function neighbors(g){
      const k=key(g);
      if(!next.has(k))next.set(k,views.filter(v=>weak(g,v.left)));
      return next.get(k);
    }
    function visit(path,used){
      if(incomplete)return;
      if(++states>limit||records.length>=maxResults){incomplete=true;return;}
      const n=path.length, first=path[0].left, last=path[n-1].right;
      const required=mode==='xz'?2:mode==='xy'?3:Math.max(3,Math.min(8,options.maxDepth||6));
      // XZ has a common endpoint digit. XY adds a different middle
      // digit, connected by the two verified weak inferences.
      const namedShape=mode==='xz' ? first.digit===last.digit
        : mode==='xy' ? first.digit===last.digit && path[1]?.left.digit!==first.digit
        : true;
      if((mode==='links'?n>=3:n===required) && namedShape){
        const support=new Set(path.flatMap(v=>[...v.left.cells,...v.right.cells]));
        const eliminations=[];
        for(let cell=0;cell<81;cell++)if(!support.has(cell))
          for(const digit of cand[cell]||[])
            if([...atoms(first),...atoms(last)].every(a=>excludes({cell,digit},a)))
              eliminations.push({cell,digit});
        const forward=path.map(v=>key(v.left)+'='+key(v.right)).join('|');
        const reverse=[...path].reverse().map(v=>key(v.right)+'='+key(v.left)).join('|');
        const sig=[forward,reverse].sort()[0];
        if(eliminations.length&&!seen.has(sig)){
          seen.add(sig);
          records.push({kind:'fireworks',relation:'connected',
            name:mode==='xz'?'Fireworks XZ':mode==='xy'?'Fireworks XY':'Fireworks Chain',
            links:path.map(({left,right,source})=>({left,right,source})),
            cells:[...support],eliminations});
        }
      }
      if(n>=required)return;
      for(const v of neighbors(last)){
        if(used.has(v.id))continue;
        const existing=new Set(path.flatMap(p=>[...atoms(p.left),...atoms(p.right)]).map(a=>a.cell*10+a.digit));
        if([...atoms(v.left),...atoms(v.right)].some(a=>existing.has(a.cell*10+a.digit)))continue;
        visit([...path,v],new Set([...used,v.id]));
        if(incomplete)return;
      }
    }
    for(const v of views){visit([v],new Set([v.id]));if(incomplete)break;}
    return {records,states,incomplete};
  }
  // Two Firework intersections, each carrying a pair of digits. The four
  // source houses are AHS restrictions. Enumerate only their local seats;
  // a digit may occupy the shared seat or two non-peer outside seats.
  function findDoubleFireworks(cand, options={}) {
    const peers=Array.from({length:81},(_,c)=>new Set(core.peersOf(c)));
    const houses=Array.from({length:18},(_,h)=>Array.from({length:9},(_,i)=>h<9?h*9+i:i*9+h-9));
    const sorted=a=>[...new Set(a)].sort((x,y)=>x-y);
    const bit=Array.from({length:81},(_,c)=>1n<<BigInt(c));
    const mask=cells=>cells.reduce((m,c)=>m|bit[c],0n);
    const peerMask=peers.map(p=>mask([...p]));
    const digitMask=Array.from({length:10},(_,d)=>mask(
      Array.from({length:81},(_,c)=>c).filter(c=>cand[c]?.includes(d))));
    const nodes=[];
    for(let r=0;r<9;r++)for(let col=0;col<9;col++){
      const pivot=r*9+col, row=houses[r], column=houses[9+col];
      if(options.pivots && !options.pivots.includes(pivot))continue;
      const ds=[];
      for(let digit=1;digit<=9;digit++){
        if(!cand[pivot]?.includes(digit))continue;
        const a=row.filter(c=>c!==pivot&&cand[c]?.includes(digit));
        const b=column.filter(c=>c!==pivot&&cand[c]?.includes(digit));
        if(!a.length||!b.length)continue;
        const placements=[[pivot]];
        for(const x of a)for(const y of b)if(!peers[x].has(y))placements.push([x,y]);
        ds.push({digit,placements,rows:[pivot,...a],cols:[pivot,...b]});
      }
      for(let i=0;i<ds.length;i++)for(let j=i+1;j<ds.length;j++){
        const pair=[ds[i],ds[j]];
        const digits=pair.map(d=>d.digit);
        const rowCells=sorted(pair.flatMap(d=>d.rows)),colCells=sorted(pair.flatMap(d=>d.cols));
        // Each arm is an actual hidden set, with positive DOF.
        if(rowCells.length<=digits.length||colCells.length<=digits.length)continue;
        if(options.maxAhsCells && Math.max(rowCells.length,colCells.length)>options.maxAhsCells)continue;
        const seats=sorted([...rowCells,...colCells]);
        nodes.push({pivot,sectors:[r,9+col],digits,pair,seats,
          sets:[{sector:r,cells:rowCells,digits},{sector:9+col,cells:colCells,digits}]});
      }
    }
    // Smaller AHSs are tried first. This also makes the result order stable.
    nodes.sort((a,b)=>a.sets.reduce((n,s)=>n+s.cells.length,0)-b.sets.reduce((n,s)=>n+s.cells.length,0)
      || a.pivot-b.pivot || a.digits[0]-b.digits[0] || a.digits[1]-b.digits[1]);
    let states=0,assignmentStates=0,incomplete=false;
    const records=[],seen=new Set(),limit=options.maxStates||50000,maxResults=options.maxResults||100;
    const assignmentLimit=options.maxAssignmentStates||5000000;
    const perPairLimit=options.maxPairStates||20000;
    const bySeat=Array.from({length:81},()=>[]);
    nodes.forEach((n,i)=>n.seats.forEach(c=>bySeat[c].push(i)));
    const pairs=[];
    for(let i=0;i<nodes.length;i++){
      const a=nodes[i],neighbors=new Set(a.seats.flatMap(c=>bySeat[c]).filter(j=>j>i));
      for(const j of neighbors){
        const b=nodes[j];
        if(a.sectors.some(h=>b.sectors.includes(h))||a.digits.some(d=>b.digits.includes(d)))continue;
        const size=Math.max(...[...a.sets,...b.sets].map(s=>s.cells.length));
        if(options.maxAhsCells && size>options.maxAhsCells)continue;
        pairs.push({a,b,size,weight:[...a.sets,...b.sets].reduce((n,s)=>n+s.cells.length,0)});
      }
    }
    pairs.sort((x,y)=>x.size-y.size||x.weight-y.weight);
    outer: for(const {a,b} of pairs){
      if(++states>limit||records.length>=maxResults){incomplete=true;break outer;}
      const ds=[...a.pair,...b.pair], occupied=new Set();
      const forbidden=[...digitMask];
      let assignments=0,cutoff=false,pairStates=0;
      // Record only complete compatible assignments. Never report a partial
      // enumeration as a proof of an elimination.
      function collect(k,path){
        if(++pairStates>perPairLimit || ++assignmentStates>assignmentLimit){cutoff=true;return;}
        if(k===ds.length){
          assignments++;
          // Intersect exclusions per complete local assignment. A digit can
          // occupy two outside seats, and a target need only see one of them.
          const occupiedMask=mask([...occupied]);
          const byDigit=new Map(ds.map((d,i)=>[d.digit,path[i]]));
          for(let digit=1;digit<=9;digit++){
            const placements=byDigit.get(digit)||[];
            const placed=mask(placements);
            const blocked=placements.reduce((m,c)=>m|peerMask[c],0n);
            const allowed=placed | (~occupiedMask & ~blocked);
            forbidden[digit]&=~allowed;
          }
          return;
        }
        for(const cs of ds[k].placements){
          if(cutoff)return;
          if(cs.some(c=>occupied.has(c)))continue;
          cs.forEach(c=>occupied.add(c));collect(k+1,[...path,cs]);cs.forEach(c=>occupied.delete(c));
        }
      }
      collect(0,[]);
      if(cutoff){
        incomplete=true;
        if(assignmentStates>assignmentLimit)break outer;
        continue;
      }
      if(!assignments)continue;
      const digits=ds.map(d=>d.digit).sort((x,y)=>x-y), eliminations=[];
      for(let c=0;c<81;c++)for(const d of cand[c]||[])
        if(forbidden[d]&bit[c])eliminations.push({cell:c,digit:d});
      if(!eliminations.length)continue;
      const sig=[a,b].map(n=>n.sectors.join(',')+':'+n.digits.join('')).sort().join('|');
      if(seen.has(sig))continue;
      seen.add(sig);
      const sets=[a,b].flatMap(n=>n.sets);
      const ahsRecords=sets.map(s=>({ahsSector:s.sector,ahsDigits:s.digits,ahsAllCells:s.cells,
        ahsDOF:s.cells.length-s.digits.length,uniqueID:'firework-'+s.sector+'-'+s.digits.join('')}));
      records.push({kind:'fireworks',mode:'dual',relation:'dual',name:'Fireworks XZ',ahsRecords,
        digits,seats:sorted([...a.seats,...b.seats]),cells:sorted([...a.seats,...b.seats]),
        sets,orientations:[a,b].map(n=>({pivot:n.pivot,sectors:n.sectors,digits:n.digits})),
        assignments,eliminations});
    }
    return {records,states,assignmentStates,incomplete};
  }
  // Two AHSs on different houses, sharing the same digits. Each digit
  // must occupy a common seat or one non-peer seat in each exclusive arm.
  function findPairedAhsFireworks(cand, inventory, options={}) {
    const peers=Array.from({length:81},(_,c)=>new Set(core.peersOf(c)));
    const sorted=a=>[...new Set(a)].sort((x,y)=>x-y);
    const bit=Array.from({length:81},(_,c)=>1n<<BigInt(c));
    const mask=a=>a.reduce((m,c)=>m|bit[c],0n);
    const peerMask=peers.map(p=>mask([...p]));
    const all=Array.from({length:10},(_,d)=>mask(Array.from({length:81},(_,c)=>c).filter(c=>cand[c]?.includes(d))));
    const groups=new Map(), records=[], seen=new Set();
    let states=0,incomplete=false;
    const limit=options.maxAssignmentStates||1000000;
    for(const hs of inventory||[]){
      if(!(hs.ahsDOF>0)||hs.ahsDigits.length<2)continue;
      const digits=sorted(hs.ahsDigits), key=digits.join('');
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(hs);
    }
    outer: for(const list of groups.values())for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
      const a=list[i],b=list[j];
      if(a.ahsSector===b.ahsSector)continue;
      const common=a.ahsAllCells.filter(c=>b.ahsAllCells.includes(c));
      const aa=a.ahsAllCells.filter(c=>!common.includes(c)),bb=b.ahsAllCells.filter(c=>!common.includes(c));
      if(!common.length||!aa.length||!bb.length)continue;
      const digits=sorted(a.ahsDigits);
      const choices=digits.map(d=>[
        ...common.filter(c=>cand[c].includes(d)).map(c=>[c]),
        ...aa.filter(c=>cand[c].includes(d)).flatMap(x=>bb.filter(c=>cand[c].includes(d)&&!peers[x].has(c)).map(y=>[x,y]))
      ]);
      if(choices.some(v=>!v.length))continue;
      const forbidden=[...all],occupied=new Set();
      let assignments=0,cutoff=false;
      function visit(k,path){
        if(++states>limit){cutoff=true;return;}
        if(k===digits.length){
          assignments++;
          const used=mask([...occupied]), byDigit=new Map(digits.map((d,i)=>[d,path[i]]));
          for(let d=1;d<=9;d++){
            const seats=byDigit.get(d)||[];
            const blocked=seats.reduce((m,c)=>m|peerMask[c],0n);
            const allowed=mask(seats)|(~used & ~blocked);
            forbidden[d]&=~allowed;
          }
          return;
        }
        for(const seats of choices[k]){
          if(cutoff)return;
          if(seats.some(c=>occupied.has(c)))continue;
          seats.forEach(c=>occupied.add(c));visit(k+1,[...path,seats]);seats.forEach(c=>occupied.delete(c));
        }
      }
      visit(0,[]);
      if(cutoff){incomplete=true;break outer;}
      if(!assignments)continue;
      const eliminations=[];
      for(let c=0;c<81;c++)for(const d of cand[c]||[])if(forbidden[d]&bit[c])eliminations.push({cell:c,digit:d});
      if(!eliminations.length && !options.includeStructuralPairs)continue;
      const sig=[a.ahsSector,b.ahsSector].sort((x,y)=>x-y).join(',')+':'+digits.join('');
      if(seen.has(sig))continue;
      seen.add(sig);
      const ahsRecords=[a,b].map(s=>({ahsSector:s.ahsSector,ahsDigits:digits,ahsAllCells:s.ahsAllCells,ahsDOF:s.ahsDOF}));
      const links=digits.map(d=>({left:{digit:d,cells:common.filter(c=>cand[c].includes(d))},
        right:{digit:d,cells:sorted([...aa,...bb]).filter(c=>cand[c].includes(d))},
        rowCells:aa.filter(c=>cand[c].includes(d)),colCells:bb.filter(c=>cand[c].includes(d)),
        source:{sectors:[a.ahsSector,b.ahsSector]}}));
      records.push({kind:'fireworks',mode:'locked',relation:'ahs-pair',name:'Fireworks',
        digits,ahsRecords,links,cells:sorted([...a.ahsAllCells,...b.ahsAllCells]),assignments,eliminations});
    }
    return {records,states,incomplete};
  }
  core.findPairedAhsFireworks=findPairedAhsFireworks;
  core.findDoubleFireworks=findDoubleFireworks;
  core.findFireworkConnections=findFireworkConnections;
  core.findFireworkTuples=findFireworkTuples;
  core.findOverlappingFireworks=findOverlappingFireworks;
})(globalThis);
