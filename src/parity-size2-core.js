/* Size 2 orientation networks. Edges are exact-one constraints. */
(function(global){
  'use strict';
  const app=global.StormDokuApp=global.StormDokuApp||{};
  function find(grid,core){
    if(!Array.isArray(grid)||grid.length!==81||grid.some(v=>!Array.isArray(v)||!v.length))
      return {records:[],conflicts:[],invalid:true};
    const peers=Array.from({length:81},(_,i)=>new Set(core.peersOf(i)));
    const graph=new Map(), pairs=new Set(), edgeKeys=new Set();
    const key=(c,d)=>c*10+d;
    const atom=k=>({cell:Math.floor(k/10),digit:k%10});
    function edge(a,b,reason){
      if(a===b)return;
      const k=[a,b].sort((x,y)=>x-y).join(':');
      if(edgeKeys.has(k))return;
      edgeKeys.add(k);
      if(!graph.has(a))graph.set(a,[]);
      if(!graph.has(b))graph.set(b,[]);
      graph.get(a).push({to:b,reason});graph.get(b).push({to:a,reason});
    }
    const biv=[];
    for(let c=0;c<81;c++)if(grid[c].length===2){
      const [a,b]=[...grid[c]].sort((x,y)=>x-y);
      biv.push({cell:c,digits:[a,b]});edge(key(c,a),key(c,b),'cell');
    }
    for(let i=0;i<biv.length;i++)for(let j=i+1;j<biv.length;j++){
      const a=biv[i],b=biv[j];
      if(peers[a.cell].has(b.cell)&&a.digits.join('')===b.digits.join('')){
        for(const d of a.digits){edge(key(a.cell,d),key(b.cell,d),'pair');pairs.add(key(a.cell,d));pairs.add(key(b.cell,d));}
      }
    }
    for(const unit of core.UNITS)for(let d=1;d<=9;d++){
      if(unit.some(c=>grid[c].length===1&&grid[c][0]===d))continue;
      const cells=unit.filter(c=>grid[c].length>1&&grid[c].includes(d));
      if(cells.length===2)edge(key(cells[0],d),key(cells[1],d),'house');
    }
    const visited=new Set(),records=[],conflicts=[];
    function incompatible(a,b){
      const x=atom(a),y=atom(b);
      return x.cell===y.cell ? x.digit!==y.digit : x.digit===y.digit&&peers[x.cell].has(y.cell);
    }
    for(const start of graph.keys()){
      if(visited.has(start))continue;
      // An XOR edge swaps the two orientations, hence has sign -1.
      const propagation=app.permutationSign.propagate(start,
        a=>(graph.get(a)||[]).map(e=>({to:e.to,sign:-1})));
      const colors=new Map([...propagation.signs].map(([k,s])=>[k,s===1?0:1]));
      const queue=propagation.queue, odd=propagation.conflict, edges=[];
      for(const a of queue) {
        visited.add(a);
        for(const e of graph.get(a)||[])edges.push({from:atom(a),to:atom(e.to),reason:e.reason});
      }
      if(!queue.some(k=>pairs.has(k)))continue;
      if(odd){conflicts.push({kind:'odd-xor-cycle',atoms:queue.map(atom)});continue;}
      const sides=[[],[]];for(const k of queue)sides[colors.get(k)].push(k);
      const clashes=[[],[]];
      for(let color=0;color<2;color++)for(let i=0;i<sides[color].length;i++)
        for(let j=i+1;j<sides[color].length;j++)
          if(incompatible(sides[color][i],sides[color][j]))
            clashes[color].push([atom(sides[color][i]),atom(sides[color][j])]);
      if(clashes[0].length&&clashes[1].length){
        conflicts.push({kind:'both-orientations-impossible',atoms:queue.map(atom)});continue;
      }
      const items=[];
      if(clashes[0].length||clashes[1].length){
        const bad=clashes[0].length?0:1;
        for(const k of sides[bad]){const a=atom(k);if(grid[a.cell].length>1)items.push(a);}
      } else {
        for(let c=0;c<81;c++)if(grid[c].length>1)for(const d of grid[c]){
          const k=key(c,d);
          if(colors.has(k))continue;
          if(sides.every(side=>side.some(v=>incompatible(k,v))))items.push({cell:c,digit:d});
        }
      }
      if(items.length)records.push({kind:'size-2-parity',sides:sides.map(v=>v.map(atom)),
        clashes,edges:edges.filter(e=>key(e.from.cell,e.from.digit)<key(e.to.cell,e.to.digit)),
        eliminations:items.sort((a,b)=>a.cell-b.cell||a.digit-b.digit)});
    }
    return {records,conflicts,invalid:false};
  }
  app.size2Parity={find};
})(globalThis);
