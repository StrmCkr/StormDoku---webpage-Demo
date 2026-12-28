(function (global) {
  'use strict';
  const core=global.StormDoku;
  // The dedicated Fireworks chain always needs a Firework seed. Every
  // auxiliary family is explicitly opt-in, just as in the AIC controls.
  function chainOptions(payload = {}) {
    const strongLinkTypes = Array.isArray(payload.strongLinkTypes)
      ? [...new Set(payload.strongLinkTypes.filter(t => Number.isInteger(t) && t >= 0 && t <= 7))]
      : [0, 1, 2, 3, 4];
    return {
      strongLinkTypes, includeFirework:true, fireworksChainOnly:true,
      includeAls:payload.includeAls === true, includeAhs:payload.includeAhs === true,
      includeAlmostMsls:payload.includeAlmostMsls === true,
      includeParity:payload.includeParity === true, includeLargeParity:payload.includeLargeParity === true,
      includeAlmostMultiFish:payload.includeAlmostMultiFish === true,
      includeChromatic:payload.includeChromatic === true, chromaticOptions:payload.chromaticOptions,
      almostFish:payload.almostFish || {grid:payload.grid,fishXorOnly:true},
      maxDepth:Math.min(8,Math.max(2,Number(payload.maxDepth)||6)), maxChains:100,maxStates:60000,
    };
  }
  core.fireworksChainOptions=chainOptions;
  function find(cand,mode,options={}) {
    if(mode==='locked'){
      // One Firework link is sufficient for each result. Combining links
      // produces a larger locked set, which belongs to the other searches.
      const proofs=options.proofs || core.findFireworkXors(cand,{ahsList:options.ahsList});
      const records=[],seen=new Set();
      const peers=Array.from({length:81},(_,c)=>new Set(core.peersOf(c)));
      for(const proof of proofs){
        const support=[...new Set([...proof.left.cells,...proof.right.cells])].sort((a,b)=>a-b);
        const key=proof.digit+':'+[proof.left.cells.slice().sort((a,b)=>a-b).join(','),proof.right.cells.slice().sort((a,b)=>a-b).join(',')].sort().join('/');
        if(seen.has(key))continue;
        const eliminations=[];
        for(let cell=0;cell<81;cell++){
          if(support.includes(cell)||!cand[cell]?.includes(proof.digit))continue;
          if(support.every(c=>peers[cell].has(c)))eliminations.push({cell,digit:proof.digit});
        }
        if(!eliminations.length)continue;
        seen.add(key);
        records.push({kind:'fireworks',mode,relation:'connected',name:'Fireworks',
          links:[{left:proof.left,right:proof.right,source:proof.sources,
            rowCells:proof.rowCells,colCells:proof.colCells}],
          ahsRecords:proof.sources?.sets?.map(s=>({ahsSector:proof.sources.sectors[proof.sources.sets.indexOf(s)],
            ahsDigits:s.digits,ahsAllCells:s.cells})),
          cells:support,digit:proof.digit,eliminations});
      }
      const paired=core.findPairedAhsFireworks(cand,options.ahsList || [],options);
      return {records:[...paired.records,...records],incomplete:paired.incomplete,states:proofs.length+paired.states};
    }
    if(['triple','quad'].includes(mode)){
      return core.findOverlappingFireworks(cand,mode==='triple'?3:4,options);
    }
    if(mode==='xz')return core.findDoubleFireworks(cand,options);
    if(['xy','links'].includes(mode))return core.findFireworkConnections(cand,mode,options);
    if(mode!=='single')return {records:[],incomplete:false};
    const records=[];
    const box=c=>Math.floor(Math.floor(c/9)/3)*3+Math.floor(c%9/3);
    for(let cell=0;cell<81;cell++)for(const digit of cand[cell]||[]){
      if(cand[cell].length<2)continue;
      const row=Math.floor(cell/9),col=cell%9,b=box(cell);
      const rowSeats=[],colSeats=[];
      for(let i=0;i<9;i++){
        const r=row*9+i,c=i*9+col;
        if(cand[r]?.includes(digit))rowSeats.push(r);
        if(cand[c]?.includes(digit))colSeats.push(c);
      }
      if(!rowSeats.length||!colSeats.length||rowSeats.some(c=>box(c)!==b)||colSeats.some(c=>box(c)!==b))continue;
      // Both house requirements force the intersection into this box.
      // Its digit is therefore absent from every peer of the intersection.
      const peerCells=new Set(core.peersOf(cell));
      const eliminations=cand[cell].filter(d=>d!==digit).map(d=>({cell,digit:d}));
      for(const peer of peerCells)if(cand[peer]?.includes(digit))eliminations.push({cell:peer,digit});
      records.push({kind:'fireworks',mode,relation:'placement',placements:[{cell,digit}],
        eliminations,
        intersection:cell,digit,cells:[...new Set([...rowSeats,...colSeats])],
        sources:{sectors:[row,9+col,18+b],rowSeats,colSeats}});
    }
    // Single is the one-digit row/column/box placement search. Multi-digit
    // AHS certificates belong to the separate Fireworks searches.
    return {records,incomplete:false,states:records.length};
  }
  function describe(record){
    if(record.relation==='placement')return 'Firework Single: '+record.digit+' in '
      +core.cellGroupName(record.sources.rowSeats)+' / '+core.cellGroupName(record.sources.colSeats)
      +' within '+core.sectorGroupName([record.sources.sectors[2]])+' => '
      +core.cellGroupName([record.intersection])+'='+record.digit
      +(record.eliminations.length?' Â· '+core.formatRemovals(record.eliminations):'');
    if(record.relation==='dual'){
      const pairs=record.orientations.map(o=>{
        const sets=record.sets.filter(s=>o.sectors.includes(s.sector));
        const common=sets[0].cells.filter(c=>sets[1].cells.includes(c));
        return '('+o.digits.join('')+') '+sets.map(s=>core.cellGroupName(s.cells)).join(' / ')
          +' · intersection '+core.cellGroupName(common);
      });
      return 'Fireworks XZ: '+pairs.join(' - ')+' => '+core.formatRemovals(record.eliminations);
    }
    if(record.relation==='locked')return 'Fireworks ('+record.digits.length+'): '
      +record.digits.join('')+' in '+core.cellGroupName(record.seats)+' · '
      +record.sets.map(s=>'('+s.digit+') '+core.cellGroupName(s.seats)).join(' / ')
      +' => '+core.formatRemovals(record.eliminations);
    if(record.relation==='ahs-pair')return 'Fireworks: '+record.ahsRecords.map(s=>
      'AHS {'+s.ahsDigits.join('')+'} '+core.cellGroupName(s.ahsAllCells)).join(' / ')
      +' => '+core.formatRemovals(record.eliminations);
    if(record.relation==='connected'){
      const group=s=>'('+s.digit+')'+core.cellGroupName(s.cells);
      return record.name+': '+record.links.map(l=>group(l.left)+' OR '+group(l.right)).join(' - ')
        +' => '+core.formatRemovals(record.eliminations);
    }
    const group=s=>'('+s.digit+')'+core.cellGroupName(s.cells);
    const edge=record.links[0],source=edge.sources;
    return 'Firework Single: '+group(record.left)+' OR '+group(record.right)
      +(source?.sectors?' Â· '+core.sectorGroupName(source.sectors):'');
  }
  function marks(record,cand){
    if(record.relation==='placement')return [...new Set(record.cells.map(c=>`${c}:${record.digit}`))];
    if(record.relation==='dual')return [...new Set(record.sets.flatMap(s=>
      s.cells.flatMap(c=>s.digits.filter(d=>cand[c]?.includes(d)).map(d=>c+':'+d))))];
    if(['connected','ahs-pair'].includes(record.relation))return [...new Set(record.links.flatMap(l=>
      [...l.left.cells,...l.right.cells,...(l.source?.innerRow||[]),...(l.source?.innerCol||[])]
        .filter(c=>cand[c]?.includes(l.left.digit)).map(c=>c+':'+l.left.digit)))];
    return [...new Set((record.sets||[]).flatMap(s=>[...new Set([
      ...(s.seats||[]),...(s.innerRow||s.source?.innerRow||[]),...(s.innerCol||s.source?.innerCol||[]),
      ...(s.left||[]),...(s.right||[]),...(s.source?.sets||[]).flatMap(set=>set.cells||[])])]
      .filter(c=>cand[c]?.includes(s.digit)).map(c=>`${c}:${s.digit}`)))];
  }
  core.findFireworks=find;core.describeFireworks=describe;core.fireworkMarks=marks;
})(globalThis);
