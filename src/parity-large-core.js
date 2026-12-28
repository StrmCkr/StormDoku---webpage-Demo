/* Larger linked box sets. Only complete local searches may emit deductions. */
(function (global) {
  'use strict';
  const app=global.StormDokuApp=global.StormDokuApp||{};
  function combinations(values,n) {
    const out=[];
    function visit(start,chosen) {
      if(chosen.length===n){out.push(chosen);return;}
      for(let i=start;i<=values.length-(n-chosen.length);i++)
        visit(i+1,[...chosen,values[i]]);
    }
    visit(0,[]); return out;
  }
  const sign=values=>app.permutationSign.sign(values);
  function find(grid,core,options={}) {
    if(!Array.isArray(grid)||grid.length!==81||grid.some(v=>!Array.isArray(v)||!v.length))
      return {records:[],incomplete:false};
    const min=Math.max(4,Math.min(9,Number(options.minSize)||4));
    const max=Math.max(min,Math.min(9,Number(options.maxSize)||9));
    const peers=Array.from({length:81},(_,c)=>new Set(core.peersOf(c)));
    const boxes=Array.from({length:9},(_,b)=>Array.from({length:9},(_,i)=>
      (Math.floor(b/3)*3+Math.floor(i/3))*9+b%3*3+i%3));
    const records=[], links=[], seen=new Set(), linkSeen=new Set(), stats=[];
    const maxNodes=Math.max(1000,Number(options.maxNodesPerSize)||60000);
    const maxResults=Math.max(1,Number(options.maxResults)||100);
    let incomplete=false;
    for(let size=min;size<=max;size++) {
      let nodes=0, pairs=0, truncated=false;
      const spend=()=>{if(++nodes>maxNodes){truncated=true;return false;}return true;};
      const digitSets=combinations([1,2,3,4,5,6,7,8,9],size);
      const seatSets=boxes.map(b=>combinations(b,size));
      function groups(box,ds) {
        const allowed=new Set(ds), support=ds.map(d=>boxes[box].filter(c=>grid[c].includes(d)));
        if(support.some(s=>!s.length))return [];
        const out=[];
        for(const cells of seatSets[box]) {
          const naked=cells.every(c=>grid[c].every(d=>allowed.has(d)));
          const hidden=support.every(s=>s.every(c=>cells.includes(c)));
          if((naked||hidden)&&cells.every(c=>grid[c].some(d=>allowed.has(d))))
            out.push({box,cells,kind:naked?'naked':'hidden'});
        }
        return out;
      }
      function examine(g,h,ds,axis) {
        if(!spend())return;
        pairs++;
        const cells=[...g.cells,...h.cells], values=Array(cells.length).fill(0);
        const supported=Array(cells.length).fill(0), signs=new Map();
        let count=0;
        const tuples=[];
        // Each box is a permutation of ds. Cross-box peers cannot share a digit.
        function visit(i,used) {
          if(!spend())return;
          if(i===cells.length) {
            count++;
            if(options.collectLinks && count<=512)tuples.push([...values]);
            for(let j=0;j<cells.length;j++)supported[j]|=1<<values[j];
            const key=sign(values.slice(0,size))+','+sign(values.slice(size));
            signs.set(key,(signs.get(key)||0)+1);
            return;
          }
          if(i===size)used=0;
          for(const d of ds) {
            if((used&1<<d)||!grid[cells[i]].includes(d))continue;
            let clash=false;
            if(i>=size)for(let j=0;j<size;j++)
              if(values[j]===d&&peers[cells[i]].has(cells[j])){clash=true;break;}
            if(clash)continue;
            values[i]=d;visit(i+1,used|1<<d);
            if(truncated)return;
          }
        }
        visit(0,0);
        if(truncated||!count)return;
        const products=new Set([...signs.keys()].map(k=>k.split(",").map(Number).reduce((a,b)=>a*b,1)));
        if(products.size!==1)return;
        // Compare with each box on its own, so ordinary subset deductions are excluded.
        const local=Array(cells.length).fill(0);
        for(const [offset,group] of [[0,g],[size,h]]) {
          function single(i,used) {
            if(!spend())return;
            if(i===size)return;
            for(const d of ds)if(!(used&1<<d)&&grid[group.cells[i]].includes(d)) {
              // Mark only edges belonging to a complete matching.
              function canFinish(j,mask) {
                if(!spend())return false;
                if(j===size)return true;
                return ds.some(v=>!(mask&1<<v)&&grid[group.cells[j]].includes(v)&&canFinish(j+1,mask|1<<v));
              }
              if(canFinish(i+1,used|1<<d)) {
                local[offset+i]|=1<<d;
                single(i+1,used|1<<d);
              }
              if(truncated)return;
            }
          }
          single(0,0);
          if(truncated)return;
        }
        const independentSigns=[new Set(),new Set()];
        function collectSigns(group,i,used,values,out){
          if(!spend())return;
          if(i===size){out.add(sign(values));return;}
          for(const d of ds)if(!(used&1<<d)&&grid[group.cells[i]].includes(d)){
            collectSigns(group,i+1,used|1<<d,[...values,d],out);
            if(truncated)return;
          }
        }
        collectSigns(g,0,0,[],independentSigns[0]);
        collectSigns(h,0,0,[],independentSigns[1]);
        if(truncated||new Set([...independentSigns[0]].flatMap(a=>[...independentSigns[1]].map(b=>a*b))).size<2)return;
        if(options.collectLinks && count<=512) {
          // Each endpoint is a single candidate in its locked box.
          // Check both truth values across every compatible joint tuple.
          for(let i=0;i<size;i++)for(let j=size;j<cells.length;j++)
            for(const a of ds)for(const b of ds) {
              if(!grid[cells[i]].includes(a)||!grid[cells[j]].includes(b))continue;
              let left=0,right=0,both=0;
              for(const t of tuples){left+=Number(t[i]===a);right+=Number(t[j]===b);both+=Number(t[i]===a&&t[j]===b);}
              if(!left||!right||both||left+right!==count)continue;
              const key=[cells[i]+":"+a,cells[j]+":"+b].sort().join("|");
              if(linkSeen.has(key))continue;
              linkSeen.add(key);
              links.push({kind:"large-permutation-parity",size,digits:ds,axis,groups:[g,h],
                tupleCount:count,relativeSign:[...products][0],signCounts:[...signs].map(([signs,count])=>({signs,count})),
                left:{digit:a,cells:[cells[i]]},right:{digit:b,cells:[cells[j]]}});
              if(links.length>=maxResults){truncated=true;return;}
            }
        }
        // Grouped OR endpoints are restricted to pairwise peer seats, so
        // each side can be true at most once. Verify XOR on every complete
        // joint tuple and require it to fail for independent box matchings.
        if(options.collectLinks && count<=512 && links.length<maxResults) {
          const sides=[];
          for(const group of [g,h]) for(const d of ds) {
            const seats=group.cells.filter(c=>grid[c].includes(d));
            for(let i=0;i<seats.length;i++) {
              const variants=[[seats[i]],...seats.slice(i+1).map(c=>[seats[i],c])];
              for(const cs of variants) {
                let truth=0n;
                for(let t=0;t<tuples.length;t++) {
                  if(!spend())return;
                  const v=tuples[t];
                  if(cs.some(c=>v[cells.indexOf(c)]===d))truth|=1n<<BigInt(t);
                }
                if(truth!==0n && truth!==((1n<<BigInt(count))-1n))
                  sides.push({digit:d,cells:cs,truth});
              }
            }
          }
          const full=(1n<<BigInt(count))-1n;
          for(let i=0;i<sides.length;i++)for(let j=i+1;j<sides.length;j++){
            if(!spend())return;
            const l=sides[i],r=sides[j];
            if(l.cells.length===1&&r.cells.length===1)continue;
            if((l.truth^r.truth)!==full)continue;
            // An ordinary peer/cell XOR needs no permutation certificate.
            let ordinary=true;
            for(const a of l.cells)for(const b of r.cells)
              if(a===b ? l.digit===r.digit : l.digit!==r.digit||!peers[a].has(b))ordinary=false;
            if(ordinary)continue;
            const key=[l.digit+':'+l.cells.join(','),r.digit+':'+r.cells.join(',')].sort().join('|');
            if(linkSeen.has(key))continue;
            linkSeen.add(key);
            links.push({kind:'large-permutation-parity',size,digits:ds,axis,groups:[g,h],
              tupleCount:count,relativeSign:[...products][0],
              left:{digit:l.digit,cells:l.cells},right:{digit:r.digit,cells:r.cells}});
            if(links.length>=maxResults){truncated=true;return;}
          }
        }
        if(options.linksOnly)return;
        const eliminations=[];
        for(let i=0;i<cells.length;i++) if(grid[cells[i]].length>1) {
          for(const d of ds)if((local[i]&1<<d)&&!(supported[i]&1<<d))
            eliminations.push({cell:cells[i],digit:d});
          // Both locked sets assign every selected seat a digit in ds.
          for(const d of grid[cells[i]])if(!ds.includes(d))
            eliminations.push({cell:cells[i],digit:d});
        }
        // An external candidate is removed only when every joint assignment sees it.
        // Revisit complete assignments only when there are external candidates to test.
        const outside=[];
        for(let c=0;c<81;c++)if(!cells.includes(c)&&grid[c].length>1)
          for(const d of ds)if(grid[c].includes(d) &&
            (g.cells.some(v=>peers[c].has(v))||h.cells.some(v=>peers[c].has(v))))
            outside.push({cell:c,digit:d,possible:false});
        function outsideVisit(i,used) {
          if(!spend())return;
          if(i===cells.length) {
            for(const item of outside) if(!cells.some((c,j)=>values[j]===item.digit&&peers[item.cell].has(c)))
              item.possible=true;
            return;
          }
          if(i===size)used=0;
          for(const d of ds) {
            if((used&1<<d)||!grid[cells[i]].includes(d))continue;
            if(i>=size&&g.cells.some((c,j)=>values[j]===d&&peers[cells[i]].has(c)))continue;
            values[i]=d;outsideVisit(i+1,used|1<<d);
            if(truncated)return;
          }
        }
        if(outside.length)outsideVisit(0,0);
        if(truncated)return;
        for(const item of outside)if(!item.possible) {
          const seesGroup=group=>group.cells.every(c=>peers[item.cell].has(c)||!grid[c].includes(item.digit));
          if(!seesGroup(g)&&!seesGroup(h))eliminations.push({cell:item.cell,digit:item.digit});
        }
        if(!eliminations.length)return;
        eliminations.sort((a,b)=>a.cell-b.cell||a.digit-b.digit);
        const key=eliminations.map(e=>e.cell+':'+e.digit).join(',');
        if(seen.has(key))return;
        seen.add(key);
        records.push({kind:'large-parity',size,digits:ds,axis,groups:[g,h],cells,
          relativeSign:[...products][0],tupleCount:count,signCounts:[...signs].map(([signs,count])=>({signs,count})),eliminations});
      }
      function examineNetwork(gs,ds,axis) {
        if(!spend())return;
        pairs++;
        const cells=gs.flatMap(g=>g.cells), values=Array(cells.length).fill(0);
        const supported=Array(cells.length).fill(0), local=Array(cells.length).fill(0);
        const products=new Set(); let count=0;
        const blocked=Array.from({length:10},()=>null);
        function enumerate(i,used,independent) {
          if(!spend())return;
          if(i===cells.length) {
            for(let j=0;j<cells.length;j++)(independent?local:supported)[j]|=1<<values[j];
            if(!independent) {
              count++;
              const excluded=Array.from({length:10},()=>new Set());
              for(let j=0;j<cells.length;j++)for(const peer of peers[cells[j]])excluded[values[j]].add(peer);
              for(const d of ds){
                if(blocked[d]===null)blocked[d]=excluded[d];
                else for(const c of blocked[d])if(!excluded[d].has(c))blocked[d].delete(c);
              }
              products.add(gs.map((_,j)=>sign(values.slice(j*size,(j+1)*size))).reduce((a,b)=>a*b,1));
            }
            return;
          }
          if(i%size===0)used=0;
          for(const d of ds) {
            if((used&1<<d)||!grid[cells[i]].includes(d))continue;
            if(!independent && cells.slice(0,i-i%size).some((c,j)=>values[j]===d&&peers[cells[i]].has(c)))continue;
            values[i]=d;enumerate(i+1,used|1<<d,independent);
            if(truncated)return;
          }
        }
        enumerate(0,0,false);
        if(truncated||!count||products.size!==1)return;
        enumerate(0,0,true);
        if(truncated)return;
        const eliminations=[];
        for(let i=0;i<cells.length;i++)if(grid[cells[i]].length>1){
          for(const d of grid[cells[i]])if(!ds.includes(d)||((local[i]&1<<d)&&!(supported[i]&1<<d)))
            eliminations.push({cell:cells[i],digit:d});
        }
        for(let c=0;c<81;c++)if(!cells.includes(c)&&grid[c].length>1)for(const d of ds){
          if(!grid[c].includes(d)||!blocked[d]?.has(c))continue;
          const single=gs.some((g,j)=>g.cells.every((v,i)=>
            !(local[j*size+i]&1<<d)||peers[v].has(c)));
          if(!single)eliminations.push({cell:c,digit:d});
        }
        // Require a deduction attributable to linking the sets.
        if(!eliminations.some(e=>ds.includes(e.digit)))return;
        const key=eliminations.map(e=>e.cell+':'+e.digit).sort().join(',');
        if(seen.has(key))return;
        seen.add(key);
        records.push({kind:'large-parity',size,digits:ds,axis,groups:gs,cells,
          relativeSign:[...products][0],tupleCount:count,signCounts:[],eliminations,networkBoxes:gs.map(g=>g.box)});
      }
      outer: for(const ds of digitSets) {
        const gs=boxes.map((_,b)=>groups(b,ds));
        if(!options.linksOnly) {
          for(const boxesInLine of [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8]]) {
            for(const a of gs[boxesInLine[0]])for(const b of gs[boxesInLine[1]])for(const c of gs[boxesInLine[2]]) {
              examineNetwork([a,b,c],ds,boxesInLine[1]-boxesInLine[0]===1?'rows':'columns');
              if(truncated||records.length>=maxResults){truncated=true;break outer;}
            }
          }
        }
        for(let a=0;a<9;a++)for(let b=a+1;b<9;b++) {
          const sameBand=Math.floor(a/3)===Math.floor(b/3);
          const sameStack=a%3===b%3;
          if(!sameBand&&!sameStack)continue;
          for(const g of gs[a])for(const h of gs[b]) {
            examine(g,h,ds,sameBand?'rows':'columns');
            if(truncated||records.length>=maxResults||links.length>=maxResults){truncated=true;break outer;}
          }
        }

        if(!options.linksOnly && (options.maxNetworkBoxes ?? 9)>=3) {
          const maxBoxes=Math.max(3,Math.min(9,Number(options.maxNetworkBoxes)||9));
          const adjacent=(a,b)=>Math.floor(a/3)===Math.floor(b/3)||a%3===b%3;
          const available=Array.from({length:9},(_,i)=>i).filter(i=>gs[i].length);
          for(let n=3;n<=maxBoxes;n++)for(const bs of combinations(available,n)){
            if(n===3&&(bs.every(b=>Math.floor(b/3)===Math.floor(bs[0]/3))
              ||bs.every(b=>b%3===bs[0]%3)))continue;
            const reached=new Set([bs[0]]);
            let changed=true;
            while(changed){changed=false;for(const b of bs)if(!reached.has(b)
              &&[...reached].some(a=>adjacent(a,b))){reached.add(b);changed=true;}}
            if(reached.size!==bs.length)continue;
            function choose(i,chosen){
              if(truncated||records.length>=maxResults)return;
              if(i===bs.length){examineNetwork(chosen,ds,'network');return;}
              for(const g of gs[bs[i]]){if(!spend())return;choose(i+1,[...chosen,g]);}
            }
            choose(0,[]);
            if(truncated||records.length>=maxResults){truncated=true;break outer;}
          }
        }

      }
      stats.push({size,nodes,pairs,truncated});
      incomplete ||= truncated;
      if(records.length>=maxResults||links.length>=maxResults)break;
    }
    return {records,links,incomplete,stats};
  }
  app.largeParity={find,sign};
})(globalThis);
