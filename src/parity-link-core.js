/* XOR certificates from linked box triples. No uniqueness assumption. */
(function (global) {
  'use strict';
  const core = global.StormDoku;
  if (!core) throw new Error('StormDoku core must load first');

  function findParityXorProofs(grid) {
    const peers = Array.from({length:81}, (_, c) => new Set(core.peersOf(c)));
    const result = [], seen = new Set();
    const triples = [];
    for (let a=1;a<=7;a++) for (let b=a+1;b<=8;b++) for (let c=b+1;c<=9;c++)
      triples.push([a,b,c]);

    function groups(box, orientation, ds) {
      const br=Math.floor(box/3)*3, bc=box%3*3;
      const boxCells=Array.from({length:9},(_,i)=>(br+Math.floor(i/3))*9+bc+i%3);
      const support=ds.map(d=>boxCells.filter(c=>grid[c].includes(d)));
      if (support.some(s=>!s.length)) return [];
      const out=[];
      for(let a=0;a<3;a++) for(let b=0;b<3;b++) for(let c=0;c<3;c++) {
        const offsets=[a,b,c];
        const cells=offsets.map((v,i)=>orientation==='rows'
          ? (br+i)*9+bc+v : (br+v)*9+bc+i);
        if(cells.some(x=>!grid[x].some(d=>ds.includes(d)))) continue;
        const naked=cells.every(x=>grid[x].every(d=>ds.includes(d)));
        const hidden=support.every(s=>s.every(x=>cells.includes(x)));
        if(!naked && !hidden) continue;
        const permutations=[];
        for(const x of ds) for(const y of ds) {
          if(x===y) continue;
          const z=ds.find(d=>d!==x && d!==y), values=[x,y,z];
          if(values.every((d,i)=>grid[cells[i]].includes(d))) permutations.push(values);
        }
        if(permutations.length) out.push({box,cells,permutations});
      }
      return out;
    }
    function examine(g,h,ds,orientation) {
      const independent=[];
      for(const p of g.permutations) for(const q of h.permutations)
        independent.push([p,q]);
      // A fixed-point-free permutation of three elements is a 3-cycle.
      // Its relative sign is +1 in the aligned box orientations.
      const legal=independent.filter(([p,q])=>p.every((d,i)=>d!==q[i]) &&
        global.StormDokuApp.permutationSign.compose(
          global.StormDokuApp.permutationSign.sign(p),
          global.StormDokuApp.permutationSign.sign(q))===1);
      if(!legal.length || legal.length===independent.length) return;
      const cells=[...g.cells,...h.cells];
      const sides=[];
      for(const digit of ds) {
        const seats=cells.filter(c=>grid[c].includes(digit));
        for(let mask=1;mask<(1<<seats.length);mask++) {
          const chosen=seats.filter((_,i)=>mask & (1<<i));
          if(!chosen.every((c,i)=>chosen.slice(i+1).every(v=>peers[c].has(v)))) continue;
          const has=([p,q])=>g.cells.some((c,i)=>chosen.includes(c)&&p[i]===digit)
            || h.cells.some((c,i)=>chosen.includes(c)&&q[i]===digit);
          const bits=legal.map(has);
          if(bits.every(Boolean) || bits.every(v=>!v)) continue;
          sides.push({digit,cells:chosen,bits,independent:independent.map(has)});
        }
      }
      const byPattern=new Map();
      for(const s of sides) {
        const key=s.bits.map(Number).join('');
        if(!byPattern.has(key)) byPattern.set(key,[]);
        byPattern.get(key).push(s);
      }
      for(const left of sides) {
        const inverse=left.bits.map(v=>Number(!v)).join('');
        for(const right of byPattern.get(inverse)||[]) {
          if(left.independent.every((v,i)=>v!==right.independent[i])) continue;
          const sideKey=s=>s.digit+':'+[...s.cells].sort((a,b)=>a-b).join(',');
          const lk=sideKey(left), rk=sideKey(right);
          if(lk===rk) continue;
          const key=[lk,rk].sort().join('|');
          if(seen.has(key)) continue;
          seen.add(key);
          result.push({
            kind:'permutation-parity', digits:[...ds], orientation,
            groups:[{box:g.box,cells:[...g.cells]},{box:h.box,cells:[...h.cells]}],
            tupleCount:legal.length,
            left:{digit:left.digit,cells:[...left.cells]},
            right:{digit:right.digit,cells:[...right.cells]},
          });
        }
      }
    }
    for(const orientation of ['rows','columns']) for(let band=0;band<3;band++) {
      const boxes=orientation==='rows' ? [band*3,band*3+1,band*3+2] : [band,band+3,band+6];
      for(const ds of triples) {
        const gs=boxes.map(box=>groups(box,orientation,ds));
        for(let i=0;i<3;i++) for(let j=i+1;j<3;j++)
          for(const g of gs[i]) for(const h of gs[j]) examine(g,h,ds,orientation);
      }
    }
    return result;
  }
  core.findParityXorProofs=findParityXorProofs;
})(globalThis);

// Firework certificates use two required digit groups and their intersection.
// Each side is an OR of candidate atoms. The two outside groups must both
// contain the digit when the intersection is OFF.
(function (global) {
  'use strict';
  const core = global.StormDoku;
  // A digit belongs to each AHS exactly once. The common seats and the
  // union of the exclusive seats form an XOR when every common seat sees
  // every exclusive seat. The exclusive arms may both be occupied.
  core.ahsFireworkBetween = function (cand, left, right) {
    if (!left || !right || left.ahsSector === right.ahsSector) return [];
    const proofs = [];
    for (const digit of left.ahsDigits || []) {
      if (!(right.ahsDigits || []).includes(digit)) continue;
      const a = left.ahsAllCells.filter(c => cand[c]?.includes(digit));
      const b = right.ahsAllCells.filter(c => cand[c]?.includes(digit));
      const common = a.filter(c => b.includes(c));
      const armA = a.filter(c => !common.includes(c));
      const armB = b.filter(c => !common.includes(c));
      if (!common.length || !armA.length || !armB.length) continue;
      const outside = [...new Set([...armA, ...armB])].sort((x,y)=>x-y);
      if (!common.every(c => outside.every(o => core.peersOf(c).includes(o)))) continue;
      proofs.push({kind:'firework', digit, intersection:common.length === 1 ? common[0] : null,
        intersectionCells:common, rowCells:armA, colCells:armB,
        left:{digit,cells:common}, right:{digit,cells:outside},
        sources:{sectors:[left.ahsSector,right.ahsSector],
          sets:[left,right].map(v=>({id:v.uniqueID,cells:[...v.ahsAllCells],
            digits:[...v.ahsDigits],dof:v.ahsDOF}))}});
    }
    return proofs;
  };
  // Yield indexed AHS proofs incrementally for bounded chain searches.
  core.iterateAhsFireworkXors = function* (cand, inventory) {
    const byAtom = new Map(), pairs = new Set();
    for (const hs of inventory) {
      if (!(hs.ahsDOF > 0) || hs.ahsDigits.length < 2) continue;
      for (const digit of hs.ahsDigits) {
        const cells = hs.ahsAllCells.filter(c => cand[c]?.includes(digit));
        const refs = new Set(cells.flatMap(c => byAtom.get(c * 10 + digit) || []));
        for (const other of refs) {
          if (other.ahsSector === hs.ahsSector) continue;
          const key = [String(other.uniqueID),String(hs.uniqueID)].sort().join('|') + ':' + digit;
          if (pairs.has(key)) continue;
          pairs.add(key);
          for (const proof of core.ahsFireworkBetween(cand,hs,other)) {
            if (proof.digit === digit) yield proof;
          }
        }
        for (const cell of cells) {
          const key = cell * 10 + digit;
          if (!byAtom.has(key)) byAtom.set(key, []);
          byAtom.get(key).push(hs);
        }
      }
    }
  };
  core.findFireworkXors = function (cand, options = {}) {
    const proofs = [], seen = new Set();
    const peers = Array.from({ length: 81 }, (_, c) => new Set(core.peersOf(c)));
    const sorted = a => [...new Set(a)].sort((x,y) => x-y);
    function add(digit, common, a, b, sources) {
      if (!common.length || !a.length || !b.length) return;
      const outside = sorted([...a, ...b]);
      if (common.some(c => outside.some(v => !peers[c].has(v)))) return;
      const key = digit + ':' + sorted(common).join(',') + '/' + outside.join(',') + (sources.sets ? '/AHS:' + sources.sets.map(v => v.id).sort().join(',') : '');
      if (seen.has(key)) return;
      seen.add(key);
      proofs.push({ kind: 'firework', digit, intersection: common.length === 1 ? common[0] : null,
        intersectionCells: sorted(common), rowCells: [...a], colCells: [...b], sources,
        left: { digit, cells: sorted(common) }, right: { digit, cells: outside } });
    }
    // R & C / B²: the two inner arms are in the same box.
    // If X is off, both arms cannot supply the digit together, so at
    // least one outer arm must supply it. If X is on, both outer arms
    // are off. The outer arms may both be on when X is off.
    if (!options.onlyAhs) for (let cell = 0; cell < 81; cell++) for (const digit of cand[cell] || []) {
      const row = Math.floor(cell / 9), col = cell % 9;
      const box = c => Math.floor(Math.floor(c / 9) / 3) * 3 + Math.floor(c % 9 / 3);
      const innerRow = [], innerCol = [], outerRow = [], outerCol = [];
      for (let i = 0; i < 9; i++) {
        const r = row * 9 + i, c = i * 9 + col;
        if (r !== cell && cand[r]?.includes(digit)) (box(r) === box(cell) ? innerRow : outerRow).push(r);
        if (c !== cell && cand[c]?.includes(digit)) (box(c) === box(cell) ? innerCol : outerCol).push(c);
      }
      if (!innerRow.length || !innerCol.length || !outerRow.length || !outerCol.length) continue;
      add(digit, [cell], outerRow, outerCol, {
        sectors: [row, 9 + col, 18 + box(cell)], innerRow, innerCol,
      });
    }
    // AHS form. A selected digit is required in each source house. Index
    // by candidate atom to avoid comparing unrelated AHSs.
    const inventory = options.ahsList || core.ahsConstructor?.(cand) || [];
    for (const proof of core.iterateAhsFireworkXors(cand, inventory)) {
      add(proof.digit, proof.left.cells, proof.rowCells, proof.colCells, proof.sources);
    }
    return proofs;
  };
})(globalThis);
