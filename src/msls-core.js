/* Multi-digit fish: cell truths covered by sector-digit constraints. */
(function (global) {
  'use strict';
  const core = global.StormDoku;
  const cellName = id => `r${Math.floor(id / 9) + 1}c${id % 9 + 1}`;
  // Reuse the solver's canonical sector table when the browser/worker has
  // loaded it. The fallback keeps this core independently testable.
  let houses = core.UNITS
    ? core.UNITS.map(unit => [...unit])
    : Array.from({length:27}, (_, h) => Array.from({length:9}, (_, p) =>
      h < 9 ? h * 9 + p : h < 18 ? p * 9 + h - 9 :
        Math.floor((h - 18) / 3) * 27 + (h - 18) % 3 * 3 + Math.floor(p / 3) * 9 + p % 3));
  let cellHouses = Array.from({length:81}, (_, id) => houses
    .map((unit, house) => unit.includes(id) ? house : -1)
    .filter(house => house >= 0));
  // Sector indexes above the classic 27 are assigned in the current
  // variation order.  When a variation is toggled, the same index can refer
  // to a different unit, so geometry caches must not survive that transition.
  const geometryCombinations=new Map(), geometryCells=new Map();
  const geometryMasks=new Map();
  let houseSignature = houses.map(unit => unit.join(',')).join('|');
  const syncHouses = () => {
    if (!core.UNITS) return;
    const nextHouses = core.UNITS.map(unit => [...unit]);
    const nextSignature = nextHouses.map(unit => unit.join(',')).join('|');
    if (nextSignature !== houseSignature) {
      geometryCombinations.clear();
      geometryCells.clear();
      geometryMasks.clear();
      houseSignature = nextSignature;
    }
    houses = nextHouses;
    cellHouses = Array.from({length:81}, (_, id) => houses
      .map((unit, house) => unit.includes(id) ? house : -1)
      .filter(house => house >= 0));
  };
  const normalize = grid => (Array.isArray(grid[0]?.[0]) ? grid.flat() : grid)
    .map(values => values.length > 1 ? [...values] : []);
  const sector = h => core.variantUnitName?.(h)
    ? {kind:'variant-sector', index:h, name:core.variantUnitName(h)}
    : {kind:h < 9 ? 'row' : h < 18 ? 'column' : 'box', index:h % 9};
  const sectorName = h => core.variantUnitName?.(h)
    || `${h < 9 ? 'r' : h < 18 ? 'c' : 'b'}${h % 9 + 1}`;
  // Geometry is independent of the candidate grid. Build it once and reuse
  // it across searches; only candidate masks remain search-specific.
  const familySectors = family => family < 3
    ? Array.from({length:9}, (_, index) => family * 9 + index)
    : Array.from({length:Math.max(0, houses.length - 27)}, (_, index) => index + 27);
  const activeFamilies = () => [0, 1, 2, ...(houses.length > 27 ? [3] : [])];
  function sectorCombinations(families,size,requireEach=false){
    const selectedHouses=families.flatMap(familySectors);
    const key=`${selectedHouses.join(',')}:${size}:${requireEach}`;
    if(geometryCombinations.has(key)) return geometryCombinations.get(key);
    const out=[];
    function walk(start,chosen,mask){
      if(chosen.length===size){
        if(!requireEach || mask===((1<<families.length)-1)) out.push(chosen);
        return;
      }
      for(let i=start;i<=selectedHouses.length-(size-chosen.length);i++){
        const house=selectedHouses[i], bit=families.indexOf(Math.floor(house/9));
        walk(i+1,[...chosen,house],mask|(bit<0?0:1<<bit));
      }
    }
    walk(0,[],0);
    geometryCombinations.set(key,out);
    return out;
  }
  function unionGeometry(sectors){
    const key=sectors.slice().sort((a,b)=>a-b).join(',');
    if(geometryCells.has(key)) return geometryCells.get(key);
    const cells=[...new Set(sectors.flatMap(h=>houses[h]))].sort((a,b)=>a-b);
    geometryCells.set(key,cells);
    return cells;
  }

  function greedyCellName(ids) {
    const unique = [...new Set(ids)].sort((a,b)=>a-b);
    if (typeof core.cellGroupName === 'function') return core.cellGroupName(unique);
    return unique.map(cellName).join(',');
  }

  function compareResults(a, b) {
    return a.ns - b.ns
      || a.dc - b.dc

      || a.eliminations.length - b.eliminations.length
      || a.cellIds.join(',').localeCompare(b.cellIds.join(','))
      || a.links.map(x => x.id).join('|').localeCompare(b.links.map(x => x.id).join('|'));
  }

  const componentKey = values => [...new Set(values || [])].sort((a, b) => a - b).join(',');
  function buildComponentIndex(options = {}) {
    const als = (options.alsInventory || []).map(node => ({
      family: 'ALS', id: node.uniqueID, cells: [...(node.alsAllCells || node.cells || [])].sort((a, b) => a - b),
      digits: [...(node.alsDigits || node.digits || [])].sort((a, b) => a - b),
      dof: Number(node.alsDOF ?? node.dof), sector: node.alsSector ?? node.sector, source: node,
    })).filter(node => node.cells.length && node.digits.length);
    const ahs = (options.ahsInventory || []).map(node => ({
      family: 'AHS', id: node.uniqueID, cells: [...(node.ahsAllCells || node.cells || [])].sort((a, b) => a - b),
      digits: [...(node.ahsDigits || node.digits || [])].sort((a, b) => a - b),
      dof: Number(node.ahsDOF ?? node.dof), sector: node.ahsSector ?? node.sector, source: node,
    })).filter(node => node.cells.length && node.digits.length);
    const alsByCells = new Map();
    for (const node of als) {
      const bucket = alsByCells.get(componentKey(node.cells)) || [];
      bucket.push(node);
      alsByCells.set(componentKey(node.cells), bucket);
    }
    const componentSeeds = [];
    for (const node of als) {
      const matchingAhs = ahs.filter(candidate => candidate.sector !== node.sector
        && candidate.digits.join(',') === node.digits.join(','));
      if (!matchingAhs.length) continue;
      const allowedHousesByDigit = new Map();
      for (const digit of node.digits) {
        const housesForDigit = new Set(matchingAhs
          .filter(candidate => candidate.digits.includes(digit))
          .map(candidate => candidate.sector));
        if (housesForDigit.size) allowedHousesByDigit.set(digit, housesForDigit);
      }
      if (allowedHousesByDigit.size === node.digits.length) {
        componentSeeds.push({ cells: node.cells, allowedHousesByDigit, source: node });
      }
    }
    return { als, ahs, alsByCells, componentSeeds };
  }

  function matchComponents(cells, covers, index) {
    if (!index?.als.length) return null;
    const base = index.alsByCells.get(componentKey(cells)) || [];
    if (!base.length) return null;
    const coverByHouse = new Map();
    for (const cover of covers) {
      const digits = coverByHouse.get(cover.house) || new Set();
      digits.add(cover.digit);
      coverByHouse.set(cover.house, digits);
    }
    const matches = [];
    for (const als of base) {
      const ahs = index.ahs.filter(node => {
        if (node.sector === als.sector) return false;
        if (node.digits.join(',') !== als.digits.join(',')) return false;
        const selected = coverByHouse.get(node.sector);
        return selected && node.digits.every(digit => selected.has(digit));
      });
      if (ahs.length) matches.push({ als, ahs });
    }
    return matches.length ? matches : null;
  }

  // Every base cell requires one truth. Each selected cover admits at most
  // one truth. An assumed candidate consumes its covers and (if internal)
  // its cell; a deficit in the remaining cover capacity proves it false.
  function evaluate(grid, cells, covers, searchData = null, allowProofOnly = false) {
    const base = new Set(cells), counts = Array.from({length:81}, () => new Uint8Array(10));
    covers = [...new Map(covers.map(x => [`${x.house}:${x.digit}`, x])).values()];
    for (const {house, digit} of covers) {
      const candidates = searchData?.digitSectorCells?.[digit - 1]?.[house]
        || houses[house].filter(id => grid[id].includes(digit));
      for (const id of candidates) counts[id][digit]++;
    }
    if (cells.some(id => !grid[id].length || grid[id].some(d => !counts[id][d]))) return null;
    const coverDelta = covers.length - cells.length;
    if (coverDelta < 0) return null;
    const eliminations = [];
    for (let id=0; id<81; id++) for (const digit of grid[id]) {
      if (counts[id][digit] > coverDelta + (base.has(id) ? 1 : 0)) {
        eliminations.push({r:Math.floor(id/9), c:id%9, digit});
      }
    }
    if (!eliminations.length && !allowProofOnly) return null;
    const grouped = new Map();
    for (const {house, digit} of covers) {
      if (!grouped.has(house)) grouped.set(house, []);
      grouped.get(house).push(digit);
    }
    const links = [...grouped].sort((a,b)=>a[0]-b[0]).map(([h, digits]) => ({
      id:`${h}:${digits.sort((a,b)=>a-b).join('')}`, house:h, kind:'Cover', sector:sector(h), digits,
      cellIds:houses[h].filter(id => base.has(id) && grid[id].some(d=>digits.includes(d))),
      coverCellIds:houses[h].slice(),
    }));
    const coverCells = [...new Set(links.flatMap(link => link.coverCellIds))].sort((a,b)=>a-b);
    const coverAtoms = [];
    for (const link of links) for (const id of link.coverCellIds) {
      for (const digit of link.digits) if (grid[id].includes(digit)) coverAtoms.push(`${id}:${digit}`);
    }
    const coverKinds=new Set(covers.map(({house})=>house < 9 ? 'row' : house < 18 ? 'column' : 'box'));
    const model=coverDelta===1 ? 'MS-AHS'
      : coverDelta===0 && coverKinds.has('box') ? 'MS-LS'
      : coverDelta===0 ? 'MS-NS' : 'MSLS';
    return {className:coverDelta ? 'Almost Naked Set' : 'Naked Set', form:'Multi-digit Fish', model,
      ns:cells.length, dc:covers.length, hs:counts.filter(x=>x.some(n=>n>0)).length,
      cellIds:[...cells].sort((a,b)=>a-b), baseCellIds:[...cells].sort((a,b)=>a-b),
      coverCellIds:coverCells, coverAtoms, links, eliminations, safetyFlags:[]};
  }

  function findMsls(input, options={}) {
    syncHouses();
    const grid=normalize(input), results=[], seen=new Set(), tested=new Set(), cache=new Map();
    const digitSectorCells=Array.from({length:9},(_,digit)=>houses.map(unit=>
      unit.filter(id=>grid[id].includes(digit+1))));
    const sectorCombinationCells=new Map();
    const unionCells=sectors=>{
      const key=`u:${sectors.slice().sort((a,b)=>a-b).join(',')}`;
      if(sectorCombinationCells.has(key)) return sectorCombinationCells.get(key);
      const cells=unionGeometry(sectors);
      sectorCombinationCells.set(key,cells);
      return cells;
    };
    const intersectCells=(left,right)=>{
      const key=`i:${left.slice().sort((a,b)=>a-b).join(',')}/${right.slice().sort((a,b)=>a-b).join(',')}`;
      if(sectorCombinationCells.has(key)) return sectorCombinationCells.get(key);
      const rightSet=new Set(right), cells=left.filter(id=>rightSet.has(id));
      sectorCombinationCells.set(key,cells);
      return cells;
    };
    const bitCount=mask=>{
      let count=0;
      while(mask){ mask&=mask-1n; count++; }
      return count;
    };
    if (!geometryMasks.size) {
      for (let h=0;h<houses.length;h++) {
        geometryMasks.set(h,houses[h].reduce((mask,id)=>mask | (1n<<BigInt(id)),0n));
      }
    }
    const liveMask=grid.reduce((mask,values,id)=>values.length ? mask | (1n<<BigInt(id)) : mask,0n);
    const sectorMask=sectors=>sectors.reduce((mask,h)=>mask | geometryMasks.get(h),0n);
    const cellsFromMask=mask=>{
      const cells=[];
      for(let id=0;mask;id++,mask>>=1n) if(mask & 1n) cells.push(id);
      return cells;
    };
    const coverMasks=new Map();
    function masksFor(families,size,requireEach=false) {
      const key=families.join(',')+':'+size+':'+requireEach;
      if (!coverMasks.has(key)) {
        // Distinct sector combinations can describe the same union.
        const unique=new Map();
        for(const sectors of sectorCombinations(families,size,requireEach)) {
          const mask=sectorMask(sectors) & liveMask;
          if(!unique.has(mask)) unique.set(mask,mask);
        }
        coverMasks.set(key,[...unique.values()]);
      }
      return coverMasks.get(key);
    }
    const visitedCoreMasks=new Set(), removedCoreMasks=new Set();
    function intersectionCandidates(baseMask,families,size,requireEach=false) {
      const candidates=[], local=new Set();
      for(const coverMask of masksFor(families,size,requireEach)) {
        const mask=baseMask & coverMask;
        if(removedCoreMasks.has(mask) || local.has(mask)) continue;
        local.add(mask);
        const size=bitCount(mask);
        if(size>=2 && size<=maxCells) candidates.push({mask,size});
      }
      return candidates.sort((a,b)=>a.size-b.size);
    }
    function inspectIntersection(mask,removeOne) {
      if(visitedCoreMasks.has(mask) && (!removeOne || removedCoreMasks.has(mask))) return;
      const wasVisited=visitedCoreMasks.has(mask);
      visitedCoreMasks.add(mask);
      const cells=cellsFromMask(mask);
      if(!wasVisited) inspect(cells);
      if(removeOne) removedCoreMasks.add(mask);
      if(removeOne && (options.maxRemovedCells ?? 1)>0) {
        for(let i=0;i<cells.length && !truncated;i++) inspect(cells.filter((_,j)=>j!==i));
      }
    }
    const searchData={digitSectorCells};
    const componentIndex = buildComponentIndex(options);
    const componentSeeds = options.componentMatching === false ? []
      : componentIndex.componentSeeds.filter(seed =>
        seed.cells.length >= 2 && seed.cells.length <= (options.maxCells ?? 81));
    const maxStates=options.maxStates ?? 2000000, maxResults=options.maxResults ?? 5000;
    const maxCells=options.maxCells ?? 81, maxLinks=options.maxLinks ?? 81;
    const maxK=options.maxK ?? 1, maxBaseSectors=options.maxBaseSectors ?? 3;
    const maxCoverSectors=options.maxCoverSectors ?? maxBaseSectors;
    const allowMixedCovers=options.mixedCovers !== false;
    const minBaseSectors=Math.max(1,Math.min(maxBaseSectors,options.minBaseSectors ?? 1));
    const minCoverSectors=Math.max(1,Math.min(maxCoverSectors,options.minCoverSectors ?? 1));
    let states=0, truncated=false;
    function budget() {
      if (options.shouldStop?.()) { truncated=true; return false; }
      if (states >= maxStates || results.length >= maxResults) { truncated=true; return false; }
      states++; return true;
    }
    function minimumCover(ids, digit, allowedHousesByDigit = null) {
      const allowed = allowedHousesByDigit?.get(digit) || null;
      const key=ids.join(',') + '|' + (allowed ? [...allowed].sort((a,b)=>a-b).join(',') : '*');
      if (cache.has(key)) return cache.get(key);
      const masks=new Map();
      ids.forEach((id,i)=>cellHouses[id].forEach(h=>{
        if (allowed && !allowed.has(h)) return;
        masks.set(h,(masks.get(h)||0n)|(1n<<BigInt(i)));
      }));
      if (allowed && !masks.size) return [];
      let best=allowed
        ? [...masks.keys()]
        : Array.from(new Set(ids.map(id=>Math.floor(id/9))));
      if (options.fastCover && ids.length>=10) {
        best=[];
        let left=(1n<<BigInt(ids.length))-1n;
        while (left) {
          let chosen=null, gainBest=0;
          for (const [house, mask] of masks) {
            const gain=mask & left;
            const gainCount=bitCount(gain);
            if (gainCount>gainBest) { chosen=house; gainBest=gainCount; }
          }
          if (chosen===null) break;
          best.push(chosen);
          left &= ~masks.get(chosen);
        }
      }
      let alternatives=new Map([[best.join(','),best]]);
      const shallowest=new Map(), gainsCache=new Map();
      function walk(left, chosen) {
        if (!left) {
          if(chosen.length<best.length) { best=chosen; alternatives=new Map(); }
          if(chosen.length===best.length) alternatives.set([...chosen].sort((a,b)=>a-b).join(','),chosen);
          return;
        }
        if(chosen.length>=best.length || !budget()) return;
        const previous=shallowest.get(left);
        if(previous!==undefined && previous<chosen.length) return;
        shallowest.set(left,chosen.length);
        let bound=gainsCache.get(left);
        if(bound===undefined) {
          let gain=0;
          for(const mask of masks.values()) gain=Math.max(gain,bitCount(mask & left));
          bound=gain ? Math.ceil(bitCount(left)/gain) : Infinity;
          gainsCache.set(left,bound);
        }
        if(chosen.length+bound>best.length) return;
        let i=0; while (!(left & (1n<<BigInt(i)))) i++;
        for (const h of cellHouses[ids[i]]) {
          if (allowed && !allowed.has(h)) continue;
          walk(left & ~masks.get(h), [...chosen,h]);
        }
      }
      walk((1n<<BigInt(ids.length))-1n, []);
      const choices=[...alternatives.values()];
      if (!truncated) cache.set(key,choices);
      return choices;
    }
    function record(cells, covers) {
      if (covers.length>maxLinks) return;
      if (options.onStructure) {
        options.onStructure(cells, covers);
        if (options.structuresOnly) return;
      }
      const result=evaluate(grid,cells,covers,searchData);
      if (!result || covers.length - cells.length > maxK) return;
      const componentMatches = matchComponents(cells, covers, componentIndex);
      if (componentMatches) result.componentMatches = componentMatches.map(match => ({
        als: { cells: match.als.cells, digits: match.als.digits, dof: match.als.dof, sector: match.als.sector },
        ahs: match.ahs.map(node => ({ cells: node.cells, digits: node.digits, dof: node.dof, sector: node.sector })),
      }));
      const key=cells.join(',')+'|'+result.links.map(x=>x.id).join('|');
      if (!seen.has(key)) { seen.add(key); results.push(result); }
    }
    function inspect(cells, allowedHousesByDigit = null) {
      cells=[...new Set(cells)].filter(id=>grid[id].length).sort((a,b)=>a-b);
      if(cells.length<2 || cells.length>maxCells) return;
      const restrictionKey = allowedHousesByDigit
        ? [...allowedHousesByDigit.entries()]
          .sort((a,b)=>a[0]-b[0])
          .map(([digit,houses])=>`${digit}:${[...houses].sort((a,b)=>a-b).join('.')}`)
          .join('|')
        : '*';
      const key=`${cells.join(',')}|${restrictionKey}`;
      if(tested.has(key)) return; tested.add(key);
      if(!budget()) return;
      // A greedy cover is an upper bound, so it cannot safely reject a core.
      // Each house covers at most maxGain remaining seats. The resulting
      // lower bound can reject impossible cores without losing valid covers.
      let lowerLinks=0;
      for(let d=1;d<=9;d++) {
        const ids=cells.filter(id=>grid[id].includes(d));
        if(!ids.length) continue;
        const allowed=allowedHousesByDigit?.get(d) || null;
        const gains=new Map();
        for(const id of ids) {
          let covered=false;
          for(const h of cellHouses[id]) {
            if(allowed && !allowed.has(h)) continue;
            covered=true;
            gains.set(h,(gains.get(h)||0)+1);
          }
          if(!covered) return;
        }
        const maxGain=Math.max(...gains.values());
        lowerLinks+=Math.ceil(ids.length/maxGain);
        if(lowerLinks>cells.length+maxK) return;
      }
      const covers=[], choices=[];
      for(let d=1;d<=9;d++) {
        const ids=cells.filter(id=>grid[id].includes(d));
        if(ids.length) {
          const variants=minimumCover(ids,d,allowedHousesByDigit).map(hs=>hs.map(h=>({house:h,digit:d})));
          choices.push(variants); covers.push(...variants[0]);
        }
        if(truncated) return;
      }
      if(covers.length>cells.length+maxK || covers.length<cells.length) return;
      function combine(i, selected) {
        if(!budget()) return;
        if(i===choices.length) { record(cells,selected); return; }
        for(const choice of choices[i]) { combine(i+1,[...selected,...choice]); if(truncated) return; }
      }
      combine(0,[]);
      // Equivalent row/column/box covers can yield different eliminations.
      for(let i=0;i<covers.length;i++) {
        const current=covers[i];
        const support=cells.filter(id=>grid[id].includes(current.digit) && houses[current.house].includes(id));
        for(const h of cellHouses[support[0]]) {
          if(h===current.house || !support.every(id=>houses[h].includes(id))) continue;
          record(cells,covers.map((x,j)=>j===i?{house:h,digit:x.digit}:x));
        }
      }
    }
    if (options.baseCellSets) for (const cells of options.baseCellSets) { inspect(cells); if(truncated) break; }
    else {
      // Existing ALS records are verified cell truth sets. Try them before
      // broad sector unions so a component-backed MSLS is found before the
      // generic search consumes its state budget.
      for (const seed of componentSeeds) {
        if (truncated) break;
        inspect(seed.cells, seed.allowedHousesByDigit);
      }
      // Breadth by base-sector count. Removing a cell permits incomplete and
      // irregular cores; selected cells need not form a filled rectangle.
      // Full base-sector unions remain useful for the smaller classic forms;
      // when the four-sector search is enabled, prioritize the intersection
      // model below so its larger MSLS cores are not starved by this pass.
      const classicMax = maxBaseSectors >= 4 ? 0 : Math.min(3,maxBaseSectors);
      for(let size=minBaseSectors;size<=classicMax && !truncated;size++) {
        for(const family of activeFamilies()) {
          if (truncated) break;
          for(const selected of sectorCombinations([family],size)) {
            if(truncated) break;
            const cells=unionCells(selected).filter(id=>grid[id].length);
            inspect(cells);
            if ((options.maxRemovedCells ?? 1)>0) for(let i=0;i<cells.length && !truncated;i++) inspect(cells.filter((_,j)=>j!==i));
          }
        }
      }
      // Multifish/MSLS cores can be the intersection of base sectors with a
      // second sector family. The cover sectors are still discovered by the
      // normal minimum-cover pass, so this only supplies the candidate core.
      const intersectionMin = maxBaseSectors >= 4 ? minBaseSectors : maxBaseSectors + 1;
      const baseSizes = Array.from({length: Math.max(0, maxBaseSectors - intersectionMin + 1)}, (_, i) => intersectionMin + i)
        .sort((a,b) => b - a);
      for(const baseSize of baseSizes) {
        if (truncated) break;
        for(const baseFamily of activeFamilies()) {
          if (truncated) break;
          function chooseBase(start, selectedBase) {
            if(truncated) return;
            if(selectedBase.length===baseSize) {
              const baseMask=sectorMask(selectedBase) & liveMask;
              for(const coverFamily of activeFamilies()) {
                if (truncated) break;
                if(coverFamily===baseFamily) continue;
                for(let coverSize=maxCoverSectors;coverSize>=minCoverSectors && !truncated;coverSize--) {
                  const coverCandidates=intersectionCandidates(baseMask,[coverFamily],coverSize);
                  for(const candidate of coverCandidates) {
                    if(truncated) break;
                    inspectIntersection(candidate.mask,true);
                  }
                }
              }
              if (allowMixedCovers && maxCoverSectors >= 2) {
                const mixedFamilies=activeFamilies().filter(f=>f!==baseFamily);
                for(let coverSize=maxCoverSectors;coverSize>=Math.max(2,minCoverSectors) && !truncated;coverSize--) {
                  const coverCandidates=intersectionCandidates(baseMask,mixedFamilies,coverSize,true);
                  for(const candidate of coverCandidates) {
                    if(truncated) break;
                    inspectIntersection(candidate.mask,false);
                  }
                }
              }
              return;
            }
            const end=baseFamily*9+9;
            for(let h=start;h<end && !truncated;h++) chooseBase(h+1,[...selectedBase,h]);
          }
          chooseBase(baseFamily*9,[]);
        }
      }
    }
    results.sort(compareResults);
    return {results, stats:{links:cache.size, results:results.length, states, cores:tested.size, truncated}};
  }

  // Hidden MSLS treats each selected sector/digit as a required truth and
  // searches a pencilmark-only exact-cover model over the selected AHS rows
  // and cover sectors. A candidate may satisfy two sector/digit demands at
  // an intersection (for example, a row/column crossing). The search is a
  // relaxation of a full Sudoku: it enforces selected sector demands and
  // single occupancy per cell, so deductions remain valid without using a
  // completed solution.
  function findMslsHidden(input, options={}) {
    syncHouses();
    const grid=normalize(input), results=[], seen=new Set();
    const minBase=Math.max(2,Math.min(5,options.minBaseSectors ?? 3));
    const maxBase=Math.max(minBase,Math.min(5,options.maxBaseSectors ?? 5));
    const minCover=Math.max(2,Math.min(5,options.minCoverSectors ?? minBase));
    const maxCover=Math.max(minCover,Math.min(5,options.maxCoverSectors ?? maxBase));
    const minDigits=Math.max(2,Math.min(8,options.minDigits ?? 2));
    const maxDigits=Math.max(minDigits,Math.min(8,options.maxDigits ?? 4));
    const maxStates=options.maxStates ?? 5000000;
    const maxResults=options.maxResults ?? 10000;
    const maxStructures=options.maxStructures ?? 50000;
    let states=0, structures=0, truncated=false, incompleteStructures=0;
    const baseSectors=Array.from({length:18},(_,i)=>i); // rows and columns
    const coverSectors=Array.isArray(options.coverSectors)
      ? options.coverSectors.filter(h=>Number.isInteger(h)&&h>=18&&h<27)
      : Array.from({length:9},(_,i)=>i+18); // boxes
    const minimumAhsIntersections=Math.max(1,Math.min(4,options.minimumAhsIntersections ?? 2));
    const ahsByDigits=new Map();
    const inventory=options.ahsInventory || (typeof core.ahsConstructor==='function'
      ? core.ahsConstructor(grid,{maxSize:8,maxSizeFox:8}) : []);
    for(const node of inventory) {
      const digits=[...(node.ahsDigits||node.digits||[])].sort((a,b)=>a-b);
      const sectorId=node.ahsSector ?? node.sector;
      if(digits.length<minDigits || digits.length>maxDigits || !Number.isInteger(sectorId)) continue;
      const key=digits.join(',');
      const group=ahsByDigits.get(key) || new Map();
      group.set(sectorId,{sector:sectorId,digits,cells:[...(node.ahsAllCells||node.cells||[])],dof:Number(node.ahsDOF ?? node.dof)});
      ahsByDigits.set(key,group);
    }
    const choose=(items,size,callback,start=0,selected=[])=>{
      if(selected.length===size){callback(selected);return;}
      for(let i=start;i<=items.length-(size-selected.length);i++)
        choose(items,size,callback,i+1,[...selected,items[i]]);
    };
    function evaluateStructure(digits,baseNodes,coverIds) {
      if(truncated) return;
      if(++structures>maxStructures){truncated=true;return;}
      const selectedHouses=[...baseNodes.map(x=>x.sector),...coverIds];
      const demands=[];
      for(let h=0;h<selectedHouses.length;h++) for(const digit of digits) {
        const house=houses[selectedHouses[h]];
        // A selected cover house contributes a requirement only for digits
        // that have at least one live candidate seat in that house.
        if(!house.some(cell=>grid[cell].includes(digit))) continue;
        if(house.some(cell=>grid[cell].length===1 && grid[cell][0]===digit)) continue;
        demands.push({house:selectedHouses[h],digit});
      }
      if(!demands.length || demands.length>60) return;
      const demandIndex=new Map(demands.map((x,i)=>[`${x.house}:${x.digit}`,i]));
      const optionByKey=new Map();
      for(const demand of demands) for(const cell of houses[demand.house]) {
        if(!grid[cell].includes(demand.digit)) continue;
        const key=`${cell}:${demand.digit}`;
        if(optionByKey.has(key)) continue;
        const covered=[];
        for(const otherHouse of cellHouses[cell]) for(const digit of digits) {
          const index=demandIndex.get(`${otherHouse}:${digit}`);
          if(index!==undefined && digit===demand.digit) covered.push(index);
        }
        if(covered.length) optionByKey.set(key,{cell,digit:demand.digit,covered});
      }
      const optionsList=[...optionByKey.values()];
      const fullMask=(1n<<BigInt(demands.length))-1n;
      const byDemand=demands.map((_,index)=>optionsList.map((option,i)=>
        option.covered.includes(index)?i:-1).filter(i=>i>=0));
      const usedCells=new Set(), selectedOptions=[];
      const supported=new Set(), occupiedCount=new Uint32Array(81);
      let assignments=0, localStates=0, localTruncated=false;
      function walk(mask) {
        if(truncated || localTruncated) return;
        if(++localStates>Math.max(1000,Math.min(500000,options.maxStatesPerStructure ?? 100000))) {
          localTruncated=true; return;
        }
        if(mask===fullMask) {
          assignments++;
          for(const index of selectedOptions) supported.add(`${optionsList[index].cell}:${optionsList[index].digit}`);
          for(const cell of usedCells) occupiedCount[cell]++;
          return;
        }
        let best=null, bestCount=Infinity;
        for(let d=0;d<demands.length;d++) if(!(mask&(1n<<BigInt(d)))) {
          const available=byDemand[d].filter(index=>{
            const option=optionsList[index];
            return !usedCells.has(option.cell) && option.covered.every(bit=>!(mask&(1n<<BigInt(bit))));
          });
          if(available.length<bestCount){best=available;bestCount=available.length;if(!bestCount)return;}
        }
        for(const index of best||[]) {
          const option=optionsList[index];
          usedCells.add(option.cell); selectedOptions.push(index);
          let next=mask;
          for(const bit of option.covered) next|=1n<<BigInt(bit);
          walk(next);
          selectedOptions.pop(); usedCells.delete(option.cell);
          if(truncated || localTruncated) return;
        }
      }
      walk(0n);
      states+=localStates;
      // A single structure can have a large number of compatible tuples.
      // Skip that structure when its local budget is exhausted, then keep
      // searching other structures; do not let one hard case starve the scan.
      if(localTruncated){incompleteStructures++;return;}
      if(states>=maxStates){truncated=true;return;}
      if(!assignments) return;
      const affected=new Set(selectedHouses.flatMap(h=>houses[h]));
      const eliminations=[];
      for(const cell of affected) for(const digit of grid[cell]) {
        if(digits.includes(digit) && !supported.has(`${cell}:${digit}`))
          eliminations.push({r:Math.floor(cell/9),c:cell%9,digit});
        else if(!digits.includes(digit) && occupiedCount[cell]===assignments)
          eliminations.push({r:Math.floor(cell/9),c:cell%9,digit});
      }
      if(!eliminations.length) return;
      const key=eliminations.map(x=>`${x.r*9+x.c}:${x.digit}`).sort().join('|');
      if(seen.has(key)) return;
      seen.add(key);
      const baseCellIds=[...new Set(baseNodes.flatMap(node=>node.cells))].sort((a,b)=>a-b);
      const coverCellIds=[...new Set(coverIds.flatMap(h=>houses[h]))].sort((a,b)=>a-b);
      results.push({model:'MSLS-HS',className:'Hidden Multi-Sector Locked Set',form:'Hidden MSLS',digits:[...digits],
        baseSectors:baseNodes.map(node=>node.sector),coverSectors:[...coverIds],
        ahsNodes:baseNodes.map(node=>({sector:node.sector,digits:[...digits],cells:[...node.cells],dof:node.dof})),
        ns:baseNodes.length,dc:coverIds.length,assignmentCount:assignments,cellIds:baseCellIds,baseCellIds,
        coverCellIds,coverAtoms:[],links:coverIds.map(h=>({id:`hs:${h}:${digits.join('')}`,house:h,kind:'AHS cover',sector:sector(h),digits:[...digits],cellIds:[],coverCellIds:houses[h].slice()})),
        eliminations,safetyFlags:[]});
      if(results.length>=maxResults) truncated=true;
    }
    const orderedGroups=[...ahsByDigits.entries()].sort((a,b)=>{
      const ad=a[0].split(',').length,bd=b[0].split(',').length;
      return bd-ad || b[1].size-a[1].size || a[0].localeCompare(b[0]);
    });
    outer: for(const [key,sectorMap] of orderedGroups) {
      const digits=key.split(',').map(Number);
      const baseNodes=[...sectorMap.values()].filter(node=>baseSectors.includes(node.sector)).sort((a,b)=>a.sector-b.sector);
      if(baseNodes.length<minBase) continue;
      const possibleCovers=coverSectors.filter(h=>true);
      const baseSizes=options.matchDigitCount
        ? (digits.length>=minBase&&digits.length<=maxBase?[digits.length]:[])
        : Array.from({length:maxBase-minBase+1},(_,i)=>minBase+i)
          .sort((a,b)=>Math.abs(a-digits.length)-Math.abs(b-digits.length)||a-b);
      for(const n of baseSizes) {
        if(n>baseNodes.length) continue;
        choose(baseNodes,n,selectedBase=>{
          if(truncated) return;
          const intersectingCovers=possibleCovers.filter(h=>selectedBase.filter(node=>
            node.cells.some(cell=>houses[h].includes(cell))).length>=minimumAhsIntersections);
          if(intersectingCovers.length<minCover) return;
          const coverSets=[];
          const coverSizes=options.matchDigitCount
            ? (digits.length>=minCover&&digits.length<=maxCover?[digits.length]:[])
            : Array.from({length:maxCover-minCover+1},(_,i)=>minCover+i);
          for(const m of coverSizes) choose(intersectingCovers,m,selectedCover=>coverSets.push(selectedCover));
          const baseCells=new Set(selectedBase.flatMap(node=>node.cells));
          coverSets.sort((a,b)=>{
            const score=set=>set.reduce((sum,h)=>sum+houses[h].filter(cell=>baseCells.has(cell)).length,0);
            return score(b)-score(a)||a.join(',').localeCompare(b.join(','));
          });
          const orderedCovers=coverSets.filter(set=>set.length===n).concat(coverSets.filter(set=>set.length!==n));
          for(const selectedCover of orderedCovers) {
            if(truncated) return;
            evaluateStructure(digits,selectedBase,selectedCover);
          }
        });
        if(truncated) break;
      }
      if(truncated) break outer;
    }
    results.sort((a,b)=>a.digits.length-b.digits.length || a.baseSectors.length-b.baseSectors.length
      || a.eliminations.length-b.eliminations.length || a.eliminations.map(x=>x.r*9+x.c+':'+x.digit).join('|')
        .localeCompare(b.eliminations.map(x=>x.r*9+x.c+':'+x.digit).join('|')));
    return {results,stats:{results:results.length,states,structures,truncated,
      incompleteStructures, incomplete:truncated||incompleteStructures>0}};
  }
  function formatMsls(result) {
    if(result.model==='MSLS-HS') {
      const selected=(result.ahsNodes||[]).map(node=>`${sectorName(node.sector)} AHS {${node.digits.join('')}} ${greedyCellName(node.cells)}`).join(' + ');
      const cover=(result.coverSectors||[]).map(sectorName).join(',');
      const elims=(result.eliminations||[]).map(x=>`${cellName(x.r*9+x.c)}<>${x.digit}`).join(', ');
      return `MSLS-HS · AHS ${selected}; covers ${cover}; ${result.assignmentCount} compatible assignments => ${elims}`;
    }
    const links=result.links.map(x=>`${x.digits.join('')}${sectorName(x.house ?? (x.sector.kind === 'row' ? x.sector.index : x.sector.kind === 'column' ? 9 + x.sector.index : 18 + x.sector.index))}`).join(', ');
    const cells = greedyCellName(result.baseCellIds || result.cellIds || []);
    const name=result.model || 'MSLS';
    return `${name} ${result.ns} x ${result.dc}: ${result.ns} Cells ${cells}; ${result.dc} Links ${links} => ${result.eliminations.map(x=>`${cellName(x.r*9+x.c)}<>${x.digit}`).join(', ')}`;
  }
  function findMsAhs(input, options={}) {
    const report=findMsls(input, options);
    return {...report, results:report.results.map(result=>({...result, model:'MS-AHS'}))};
  }
  core.findMsls=findMsls;
  // A spare cover seat gives an XOR only when every possible truth is
  // accounted for exactly once, apart from the single surplus contribution.
  function almostMslsXor(input, cells, covers) {
    syncHouses();
    const raw=Array.isArray(input[0]?.[0]) ? input.flat() : input;
    if (!Array.isArray(raw) || raw.length!==81 || !cells.length
      || new Set(cells).size!==cells.length || covers.length!==cells.length+1
      || new Set(covers.map(c=>c.house+':'+c.digit)).size!==covers.length
      || cells.some(id=>!Number.isInteger(id)||id<0||id>=81||raw[id].length<2)
      || covers.some(c=>!houses[c.house]||!Number.isInteger(c.digit)||c.digit<1||c.digit>9
        || houses[c.house].some(id=>raw[id].length===1 && raw[id][0]===c.digit))) return null;
    const base=new Set(cells), overlap=[], escape=[];
    for(let id=0;id<81;id++) {
      if(raw[id].length<2) continue;
      for(const digit of raw[id]) {
        const n=covers.filter(c=>c.digit===digit && houses[c.house].includes(id)).length;
        if(base.has(id)) {
          if(n<1 || n>2) return null;
          if(n===2) overlap.push({cell:id,digit});
        } else {
          if(n>1) return null;
          if(n===1) escape.push({cell:id,digit});
        }
      }
    }
    // The chain walker currently represents each side with a single digit.
    if(!overlap.length || !escape.length || new Set(overlap.map(a=>a.digit)).size!==1
      || new Set(escape.map(a=>a.digit)).size!==1) return null;
    return {kind:'almost-msls', baseCells:[...cells], covers:covers.map(c=>({...c,
      cells:houses[c.house].filter(id=>raw[id].length>1 && raw[id].includes(c.digit))})),
      overlap, escape};
  }
  core.verifyAlmostMslsXor=almostMslsXor;
  core.findAlmostMslsXors=(grid, options={})=>{
    syncHouses();
    const links=[], seen=new Set(), seeds=[];
    const add=cells=>{
      const key=[...cells].sort((a,b)=>a-b).join(',');
      if(cells.length>=2 && cells.length<=12 && !seen.has(key)) { seen.add(key); seeds.push(cells); }
    };
    for(const cells of options.baseCellSets || []) add(cells);
    const als=options.alsList || core.alsConstructor?.(grid,{maxSizeDOF:3,maxSizeFox:4,searchLimit:true}) || [];
    const ahs=options.ahsList || core.ahsConstructor?.(grid,{maxSize:4,maxSizeFox:4}) || [];
    for(let i=0;i<Math.min(160,Math.max(als.length,ahs.length));i++) {
      if(als[i]) add(als[i].alsAllCells || als[i].cells || []);
      if(ahs[i]) add(ahs[i].ahsAllCells || ahs[i].cells || []);
    }
    // Include small sector intersections, including non-ALS cell sets.
    const raw=Array.isArray(grid[0]?.[0]) ? grid.flat() : grid;
    for(const unit of houses) {
      const live=unit.filter(id=>raw[id].length>1);
      if(live.length<=12) add(live);
    }
    const keys=new Set(), limit=Math.max(1,Math.min(200,options.maxLinks || 80));
    let examined=0, proposals=0;
    findMsls(grid,{baseCellSets:seeds.slice(0,512),maxCells:12,maxLinks:13,maxK:1,
      maxStates:12000,maxResults:1,structuresOnly:true,
      shouldStop:()=>links.length>=limit || examined>=1000 || proposals>=5000,
      onStructure:(cells,covers)=>{
        examined++;
        const accept=trial=>{
          if(++proposals>5000 || links.length>=limit) return;
          const proof=almostMslsXor(grid,cells,trial);
          if(!proof) return;
          const key=[proof.overlap,proof.escape].map(a=>a.map(x=>x.cell+':'+x.digit).sort().join(',')).sort().join('|');
          if(keys.has(key)) return;
          keys.add(key); links.push(proof);
        };
        if(covers.length===cells.length+1) accept(covers);
        if(covers.length!==cells.length) return;
        const existing=new Set(covers.map(c=>c.house+':'+c.digit)), extra=new Map();
        for(const id of cells) for(const digit of raw[id]) {
          if(!covers.some(c=>c.digit===digit && houses[c.house].includes(id))) continue;
          for(const house of cellHouses[id]) {
            const key=house+':'+digit;
            if(!existing.has(key)) extra.set(key,{house,digit});
          }
        }
        for(const seat of extra.values()) {
          if(proposals>=5000 || links.length>=limit) break;
          accept([...covers,seat]);
        }
      }});
    return links;
  };
  core.findMslsHidden=findMslsHidden;
  core.findMsAhs=findMsAhs;
  core.formatMsls=formatMsls;
  core.evaluateMslsCovers=(grid,cells,covers)=>{syncHouses();return evaluate(normalize(grid),cells,covers);};
  // Internal compound deductions still need a saturated cover certificate
  // after its first eliminations have already been made. Search results
  // continue to require an actual effect.
  core.verifyMslsCovers=(grid,cells,covers)=>{
    syncHouses();
    if(new Set(cells).size!==cells.length || cells.some(cell=>!Number.isInteger(cell)||cell<0||cell>=81)
      || covers.some(item=>!Number.isInteger(item.house)||!houses[item.house]||!Number.isInteger(item.digit)||item.digit<1||item.digit>9))return null;
    return evaluate(normalize(grid),cells,covers,null,true);
  };
})(globalThis);

