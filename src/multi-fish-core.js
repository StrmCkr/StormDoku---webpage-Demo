/* Shared-sector multi-digit fish. All deductions follow local house constraints. */
(function installMultiFish(global) {
  // Extend a rectangular line truth with one independent house-digit truth.
  // This covers mixed structures such as 237c1,237c3,237c8,5b6.
  function findMixedTruths(candidates, grid, core, options, stats, maxResults) {
    const houses=[...core.ROWS,...core.COLS,...core.BOXES];
    const live=(c,d)=>!grid[c] && candidates[c]?.includes(d);
    const digits=[1,2,3,4,5,6,7,8,9];
    const mask=(c,d)=>1n<<BigInt(c*9+d-1);
    const house=(sector,digit)=>({kind:'house',sector,digit});
    const choose=(xs,n,start=0,p=[],out=[])=>{
      if(!n){out.push(p);return out;}
      for(let i=start;i<=xs.length-n;i++) choose(xs,n-1,i+1,[...p,xs[i]],out);
      return out;
    };
    const patterns=[];
    const extras=[];
    for(let h=0;h<27;h++) for(const d of digits) {
      if(houses[h].some(c=>grid[c]===d)) continue;
      const seats=houses[h].filter(c=>live(c,d));
      if(seats.length>=1 && seats.length<=3) extras.push({h,d,seats});
    }
    for(const offset of [0,9]) for(const n of (options.compactMixed ? [2,3] : [3]))
      for(const base of choose(Array.from({length:9},(_,i)=>offset+i),n)) {
      const eligible=digits.filter(d=>base.every(h=>!houses[h].some(c=>grid[c]===d)
        && houses[h].some(c=>live(c,d))));
      for(const k of (options.compactMixed ? [2,3] : [3])) for(const ds of choose(eligible,k)) {
        const truths=base.flatMap(h=>ds.map(d=>house(h,d)));
        const atoms=truths.flatMap(t=>houses[t.sector].filter(c=>live(c,t.digit)).map(c=>({c,d:t.digit})));
        for(const {h,d,seats} of extras) if(!base.includes(h) && !ds.includes(d)) {
          patterns.push({base,ds,h,d,seats,size:atoms.length+seats.length});
        }
      }
    }
    patterns.sort((a,b)=>a.size-b.size);
    const results=[], seen=new Set();
    const budget=Math.max(1000,Number(options.mixedTruthMaxNodes)||200000);
    let nodes=0, checked=0, limited=false;
    for(const pattern of patterns) {
      if(nodes>=budget || results.length>=maxResults){limited=true;break;}
      checked++;
      const {base,ds,h,d,seats}=pattern;
      const truths=base.flatMap(s=>ds.map(v=>house(s,v))).concat(house(h,d));
      const atoms=truths.flatMap(t=>houses[t.sector].filter(c=>live(c,t.digit)).map(c=>({c,d:t.digit})));
      const p={truths,atoms,full:atoms.reduce((m,a)=>m|mask(a.c,a.d),0n)};
      const truthKeys=new Set(p.truths.map(t=>t.sector+':'+t.digit));
      const links=[];
      function add(label,as) {
        if(as.length) links.push({label,mask:as.reduce((m,a)=>m|mask(a.c,a.d),0n)});
      }
      for(const c of new Set(p.atoms.map(a=>a.c))) add({kind:'cell',cell:c},p.atoms.filter(a=>a.c===c));
      for(let h=0;h<27;h++) for(const d of new Set(p.atoms.map(a=>a.d))) {
        if(truthKeys.has(h+':'+d) || houses[h].some(c=>grid[c]===d)) continue;
        add(house(h,d),p.atoms.filter(a=>a.d===d && houses[h].includes(a.c)));
      }
      const atomMasks=p.atoms.map(a=>mask(a.c,a.d));
      const byAtom=atomMasks.map(m=>links.filter(l=>(l.mask&m)!==0n));
      const chosen=[], failed=new Set();
      let local=0, cut=false;
      function visit(left) {
        if(++nodes>budget || ++local>2500 || results.length>=maxResults){cut=true;return false;}
        if(!left) {
          if(chosen.length!==p.truths.length) return false;
          const labels=chosen.map(l=>l.label);
          if(!labels.some(l=>l.kind==='cell') || !labels.some(l=>l.kind==='house')) return false;
          const eliminations=[];
          for(let c=0;c<81;c++) if(!grid[c]) for(const d of candidates[c]||[]) {
            if(p.full&mask(c,d)) continue;
            if(labels.some(l=>l.kind==='cell'?l.cell===c:l.digit===d && houses[l.sector].includes(c)))
              eliminations.push({cell:c,digit:d});
          }
          if(!eliminations.length) return false;
          const key=eliminations.map(e=>e.cell*10+e.digit).join(',');
          if(!seen.has(key)) {
            const record={name:'Multi-Fish',digits:[...new Set(p.truths.map(t=>t.digit))].sort((a,b)=>a-b),
              truths:p.truths,links:labels,rank:0,fins:[],eliminations,solutions:null,
              baseSectors:[...new Set(p.truths.map(t=>t.sector))],
              coverSectors:[...new Set(labels.filter(l=>l.kind==='house').map(l=>l.sector))]};
            if(verify(record,candidates,grid,core)){seen.add(key);results.push(record);}
          }
          return true;
        }
        if(chosen.length>=p.truths.length) return false;
        const key=left.toString(36)+':'+chosen.length;
        if(failed.has(key)) return false;
        let choices=null;
        for(let i=0;i<atomMasks.length;i++) if(left&atomMasks[i]) {
          const valid=byAtom[i].filter(l=>(l.mask&left)===l.mask);
          if(!choices || valid.length<choices.length) choices=valid;
          if(!choices.length) break;
        }
        let found=false;
        for(const l of choices||[]) {
          chosen.push(l); found=visit(left&~l.mask)||found; chosen.pop();
          if(cut) break;
        }
        if(!found && !cut) failed.add(key);
        return found;
      }
      visit(p.full);
    }
    stats.mixedTruthNodes=nodes; stats.mixedTruthPatterns=checked; stats.mixedTruthLimited=limited;
    return results;
  }
  // A digit can have its own base and cover houses. In a saturated
  // row/column-to-box projection, every base and cover must be used once.
  // Test each house intersection for membership in a perfect matching.
  function findCapacity(candidates, grid, core, options, stats, maxResults) {
    const houses=[...core.ROWS,...core.COLS,...core.BOXES];
    const available=(c,d)=>!grid[c] && candidates[c]?.includes(d);
    const limit=Math.min(8,Math.max(2,Number(options.capacityMaxSize)||7));
    function matching(edges, forcedBase=-1, forcedCover=-1) {
      const owner=new Map();
      if(forcedBase>=0) owner.set(forcedCover,forcedBase);
      function assign(i,seen) {
        for(const k of edges[i]) {
          if(k===forcedCover || seen.has(k)) continue;
          seen.add(k);
          if(!owner.has(k)||assign(owner.get(k),seen)){owner.set(k,i);return true;}
        }
        return false;
      }
      for(let i=0;i<edges.length;i++) if(i!==forcedBase && !assign(i,new Set())) return false;
      return true;
    }
    const singles=[];
    for(let digit=1;digit<=9;digit++) for(let bf=0;bf<2;bf++) {
      const possible=Array.from({length:9},(_,i)=>bf*9+i)
        .filter(h=>!houses[h].some(c=>grid[c]===digit) && houses[h].some(c=>available(c,digit)));
      for(let mask=1;mask<(1<<possible.length);mask++) {
        const base=possible.filter((_,i)=>mask & (1<<i));
        if(base.length<1 || base.length>limit) continue;
        for(const cf of [1-bf,2]) {
          const cover=Array.from({length:9},(_,i)=>cf*9+i)
            .filter(k=>base.some(b=>houses[b].some(c=>houses[k].includes(c)&&available(c,digit))));
          if(cover.length!==base.length || cover.some(k=>houses[k].some(c=>grid[c]===digit))) continue;
          const edges=base.map(b=>cover.filter(k=>houses[b].some(c=>houses[k].includes(c)&&available(c,digit))));
          if(!matching(edges)) continue;
          const eliminations=[];
          for(const k of cover) for(const c of houses[k]) if(available(c,digit)) {
            const i=base.findIndex(b=>houses[b].includes(c));
            if(i<0 || !matching(edges,i,k)) eliminations.push({cell:c,digit});
          }
          singles.push({digit,base,cover,eliminations});
        }
      }
    }
    const reports=[], seen=new Set();
    const label=(sector,digit)=>({kind:'house',sector,digit});
    function emit(parts) {
      const eliminations=[...new Map(parts.flatMap(p=>p.eliminations)
        .map(e=>[e.cell*10+e.digit,e])).values()].sort((a,b)=>a.cell-b.cell||a.digit-b.digit);
      if(!eliminations.length) return;
      const truths=parts.flatMap(p=>p.base.map(h=>label(h,p.digit)));
      const links=parts.flatMap(p=>p.cover.map(h=>label(h,p.digit)));
      const key=truths.map(t=>t.sector*10+t.digit).sort((a,b)=>a-b).join(',')+'|'
        +links.map(t=>t.sector*10+t.digit).sort((a,b)=>a-b).join(',');
      if(seen.has(key)) return;
      seen.add(key);
      reports.push({name:'Multi-Fish',digits:parts.map(p=>p.digit).sort((a,b)=>a-b),truths,links,
        rank:0,baseSectors:[...new Set(truths.map(t=>t.sector))],
        coverSectors:[...new Set(links.map(t=>t.sector))],fins:[],eliminations,solutions:null,
        capacityProof:parts.map(({digit,base,cover})=>({digit,base,cover}))});
    }
    const productive=singles.filter(s=>s.eliminations.length);
    // A single-digit certificate belongs to Fish. Multi-Fish requires at
    // least two digits, even when one contributes no additional removal.
    const pairs=[], pairKeys=new Set();
    for(const a of productive) for(const b of singles) {
      if(a.digit===b.digit || Math.floor(a.base[0]/9)!==Math.floor(b.base[0]/9)
        || Math.floor(a.cover[0]/9)!==Math.floor(b.cover[0]/9)
        || !a.base.some(h=>b.base.includes(h))) continue;
      const key=[singles.indexOf(a),singles.indexOf(b)].sort((x,y)=>x-y).join(':');
      if(pairKeys.has(key)) continue;
      pairKeys.add(key); pairs.push([a,b]); emit([a,b]);
    }
    for(const pair of pairs) for(const c of singles) {
      if(reports.length>=maxResults*8) break;
      if(pair.some(p=>p.digit===c.digit || Math.floor(p.base[0]/9)!==Math.floor(c.base[0]/9)
        || Math.floor(p.cover[0]/9)!==Math.floor(c.cover[0]/9))
        || !pair.some(p=>p.base.some(h=>c.base.includes(h)))
        || !pair.some(p=>p.cover.some(h=>c.cover.includes(h)))) continue;
      emit([...pair,c]);
    }
    reports.sort((a,b)=>b.eliminations.length-a.eliminations.length
      || a.truths.length-b.truths.length || b.digits.length-a.digits.length);
    stats.capacityPatterns=singles.length;
    stats.capacityReports=reports.length;
    return reports.slice(0,maxResults);
  }
  // Rank-zero mixed covers with two parallel base houses. Each base/digit
  // requires one placement. Search links as an exact cover of their atoms.
  function findParallelMixed(candidates, grid, core, options, stats, maxResults) {
    const houses = [...core.ROWS, ...core.COLS, ...core.BOXES];
    const available = (c, d) => !grid[c] && candidates[c]?.includes(d);
    const maxDigits = Math.min(6, Math.max(2, Number(options.mixedMaxDigits) || 4));
    const budget = Math.max(1000, Number(options.parallelMaxNodes) || 120000);
    const results = [], seen = new Set(), patterns = [];
    const dsAll = Array.from({length: 9}, (_, i) => i + 1);
    function choose(list, n, start = 0, picked = [], out = []) {
      if (!n) { out.push(picked); return out; }
      for (let i = start; i <= list.length - n; i++) choose(list, n-1, i+1, [...picked,list[i]], out);
      return out;
    }
    const baseSizes = options.parallelBaseSize ? [options.parallelBaseSize] : [2];
    for (const offset of [0,9]) for (const baseSize of baseSizes)
      for (const base of choose(Array.from({length:9}, (_,i)=>offset+i), baseSize)) {
      const eligible = dsAll.filter(d => base.every(h => !houses[h].some(c => grid[c] === d)
        && houses[h].filter(c => available(c,d)).length >= 2));
      for (let n = 2; n <= Math.min(maxDigits, eligible.length); n++) for (const digits of choose(eligible,n)) {
        const truthAtoms = base.flatMap(h => houses[h].flatMap(c => digits.filter(d => available(c,d)).map(d => ({c,d}))));
        const density = truthAtoms.length;
        patterns.push({base,digits,truthAtoms,density});
      }
    }
    // Tight footprints first. Prefer fewer truths when densities are equal.
    patterns.sort((a,b) => a.density - b.density || a.digits.length - b.digits.length);
    let nodes = 0, checked = 0;
    for (const p of patterns) {
      if (nodes >= budget || results.length >= maxResults) break;
      checked++;
      const {base,digits,truthAtoms} = p;
      const truths = base.flatMap(sector => digits.map(digit => ({kind:'house',sector,digit})));
      const truthSet = new Set(truthAtoms.map(a => a.c*10+a.d));
      const links = [];
      const add = (label, members) => {
        if (!members.length) return;
        let mask = 0n;
        for (const a of members) mask |= 1n << BigInt(a.c*10+a.d);
        links.push({label,mask});
      };
      for (const c of new Set(truthAtoms.map(a=>a.c))) {
        add({kind:'cell',cell:c}, truthAtoms.filter(a=>a.c===c));
      }
      for (let h=0; h<27; h++) if (!base.includes(h)) for (const digit of digits) {
        add({kind:'house',sector:h,digit}, truthAtoms.filter(a=>a.d===digit && houses[h].includes(a.c)));
      }
      const full = truthAtoms.reduce((m,a)=>m | 1n << BigInt(a.c*10+a.d),0n);
      const byAtom = truthAtoms.map(a=>links.filter(l=>l.mask & (1n << BigInt(a.c*10+a.d))));
      const chosen = [], failed = new Set();
      function visit(left) {
        if (++nodes > budget || results.length >= maxResults) return false;
        if (!left) {
          if (chosen.length !== truths.length) return false;
          const labels = chosen.map(l=>l.label);
          if (!labels.some(l=>l.kind==='cell') || !labels.some(l=>l.kind==='house')) return false;
          const eliminations = [];
          for (let c=0;c<81;c++) if (!grid[c]) for (const d of candidates[c] || []) {
            if (truthSet.has(c*10+d)) continue;
            if (labels.some(l=>l.kind==='cell' ? l.cell===c : l.digit===d && houses[l.sector].includes(c))) {
              eliminations.push({cell:c,digit:d});
            }
          }
          if (!eliminations.length) return false;
          const key=eliminations.map(e=>e.cell*10+e.digit).join(',');
          if (!seen.has(key)) {
            seen.add(key);
            results.push({name:'Multi-Fish',digits,truths,links:labels,baseSectors:base,
              coverSectors:[...new Set(labels.filter(l=>l.kind==='house').map(l=>l.sector))],
              fins:[],eliminations,rank:0,solutions:null});
          }
          return true;
        }
        if (chosen.length >= truths.length) return false;
        const key=left.toString(36)+':'+chosen.length;
        if (failed.has(key)) return false;
        let choices=null;
        for (let i=0;i<truthAtoms.length;i++) {
          const a=truthAtoms[i];
          if (!(left & (1n << BigInt(a.c*10+a.d)))) continue;
          const valid=byAtom[i].filter(l=>(l.mask & left)===l.mask);
          if (!choices || valid.length<choices.length) choices=valid;
          if (!choices.length) break;
        }
        let found=false;
        for (const link of choices || []) {
          chosen.push(link);
          found=visit(left & ~link.mask) || found;
          chosen.pop();
          if (nodes >= budget || results.length >= maxResults) break;
        }
        if (!found && nodes < budget) failed.add(key);
        return found;
      }
      visit(full);
    }
    stats.parallelNodes = nodes;
    stats.parallelPatterns = checked;
    stats.parallelLimited = nodes >= budget;
    return results;
  }
  const bit = c => 1n << BigInt(c);
  const cells = mask => Array.from({ length: 81 }, (_, c) => c).filter(c => mask & bit(c));
  // Partition truth atoms into at-most-one links. With k excess links,
  // a candidate occupying more than k links outside the truths is excluded.
  function findMixed(candidates, grid, core, options, stats, maxResults) {
    const houses = [...core.ROWS, ...core.COLS, ...core.BOXES];
    const atom = (c, d) => 1n << BigInt(c * 9 + d - 1);
    const available = (c, d) => !grid[c] && candidates[c]?.includes(d);
    const results = [], seen = new Set();
    const maxNodes = Math.max(1000, Number(options.mixedMaxNodes) || 60000);
    const maxPatterns = Math.max(100, Number(options.mixedMaxPatterns) || 12000);
    const maxN = Math.min(5, Math.max(2, Number(options.mixedMaxSize) || 4));
    const maxD = Math.min(6, Math.max(2, Number(options.mixedMaxDigits) || 4));
    const digits = Array.from({ length: 9 }, (_, i) => i + 1);
    function combinations(a, n, start = 0, prefix = [], out = []) {
      if (!n) { out.push(prefix); return out; }
      for (let i = start; i <= a.length - n; i++) combinations(a, n - 1, i + 1, [...prefix, a[i]], out);
      return out;
    }
    const maxK = Math.min(3, Math.max(0, options.mixedMaxK == null ? 2 : Number(options.mixedMaxK) || 0));
    const minK = Math.min(maxK, Math.max(0, Number(options.mixedMinK) || 0));
    let nodes = 0, patterns = 0, rankNodes = 0, rankPatterns = 0, limited = false, rankStart = 0;
    const stop = () => rankNodes >= maxNodes || rankPatterns >= maxPatterns || results.length >= maxResults
      || (maxResults >= 3 && results.length - rankStart >= Math.ceil(maxResults / (maxK - minK + 1)));
    // Smaller, tighter constructions first. Each row/column contains each
    // selected digit once, and each candidate belongs to exactly one truth.
    for (let kExtra = minK; kExtra <= maxK && results.length < maxResults; kExtra++) {
      rankNodes = 0; rankPatterns = 0; rankStart = results.length;
    for (let area = 4; area <= maxN * maxD && !stop(); area++) {
      for (let n = 2; n <= maxN && !stop(); n++) for (let k = 2; k <= maxD && !stop(); k++) {
        if (n * k !== area) continue;
        for (let family = 0; family < 2 && !stop(); family++) {
          const sectors = Array.from({ length: 9 }, (_, i) => family * 9 + i);
          for (const base of combinations(sectors, n)) {
            if (stop()) break;
            const eligible = digits.filter(d => base.every(h => {
              const seats = houses[h].filter(c => available(c, d));
              return seats.length >= 2 && !houses[h].some(c => grid[c] === d);
            }));
            const sets = combinations(eligible, k);
            // Prefer fewer candidate atoms, keeping dense early grids cheap.
            const density = ds => base.reduce((s, h) => s + houses[h].reduce((v, c) => v + ds.filter(d => available(c, d)).length, 0), 0);
            sets.sort((a, b) => density(a) - density(b));
            for (const ds of sets) {
              if (stop()) break;
              const baseCells = new Set(base.flatMap(h => houses[h]));
              const extraCells = Array.from({ length: 81 }, (_, c) => c).filter(c => !grid[c] && !baseCells.has(c)
                && candidates[c]?.length >= 2 && candidates[c].every(d => ds.includes(d)));
              for (const extra of [[], ...extraCells.map(c => [c])]) {
              if (stop()) break;
              patterns++; rankPatterns++;
              const truths = base.flatMap(sector => ds.map(digit => ({ kind: 'house', sector, digit })))
                .concat(extra.map(cell => ({ kind: 'cell', cell })));
              const atoms = base.flatMap(h => houses[h].flatMap(c => ds.filter(d => available(c, d)).map(d => ({ c, d, mask: atom(c, d) }))))
                .concat(extra.flatMap(c => candidates[c].map(d => ({ c, d, mask: atom(c, d) }))));
              const full = atoms.reduce((m, a) => m | a.mask, 0n);
              const links = [];
              function add(link, members) {
                const mask = members.reduce((m, a) => m | a.mask, 0n);
                if (members.length) links.push({ ...link, mask, count: members.length });
              }
              for (let c = 0; c < 81; c++) if (!extra.includes(c)) add({ kind: 'cell', cell: c }, atoms.filter(a => a.c === c));
              for (let h = 0; h < 27; h++) {
                if (base.includes(h)) continue;
                const inHouse = new Set(houses[h]);
                for (const digit of ds) add({ kind: 'house', sector: h, digit }, atoms.filter(a => a.d === digit && inHouse.has(a.c)));
              }
              const byAtom = atoms.map(a => links.filter(l => (l.mask & a.mask) !== 0n));
              const selected = [];
              function visit(left) {
                if (stop()) return;
                nodes++; rankNodes++;
                if (!left) {
                  if (selected.length < truths.length + kExtra) {
                    // A surplus link may overlap an already covered truth.
                    // Add it only in a canonical order to avoid permutations.
                    const start = 0;
                    for (let i = start; i < links.length && !stop(); i++) {
                      if (selected.includes(links[i])) continue;
                      selected.push(links[i]); visit(0n); selected.pop();
                    }
                    return;
                  }
                  if (!selected.some(l => l.kind === 'cell') || !selected.some(l => l.kind === 'house')) return;
                  const eliminations = [];
                  for (let c = 0; c < 81; c++) if (!grid[c]) for (const d of candidates[c] || []) {
                  if (full & atom(c, d)) continue;
                    const occupiedLinks = selected.filter(l => l.kind === 'cell' ? l.cell === c : l.digit === d && houses[l.sector].includes(c)).length;
                    if (occupiedLinks > kExtra) eliminations.push({ cell: c, digit: d });
                  }
                  if (!eliminations.length) return;
                  const key = eliminations.map(e => e.cell * 10 + e.digit).join(',');
                  if (seen.has(key)) return;
                  seen.add(key);
                  const clean = selected.map(({ mask, count, ...l }) => l);
                  results.push({ name: 'Multi-Fish', digits: ds, truths, links: clean,
                    baseSectors: base, coverSectors: [...new Set(clean.filter(l => l.kind === 'house').map(l => l.sector))],
                    fins: [], eliminations, rank: kExtra, solutions: null });
                  return;
                }
                if (selected.length >= truths.length + kExtra) return;
                let choices = null;
                for (let i = 0; i < atoms.length; i++) if (left & atoms[i].mask) {
                  const valid = byAtom[i].filter(l => !selected.includes(l)
                    && (kExtra > 0 || (l.mask & left) === l.mask));
                  if (!choices || valid.length < choices.length) choices = valid;
                  if (!choices.length) return;
                }
                for (const l of choices || []) {
                  selected.push(l); visit(left & ~l.mask); selected.pop();
                  if (stop()) break;
                }
              }
              visit(full);
              }
            }
          }
        }
      }
    }
    limited ||= rankNodes >= maxNodes || rankPatterns >= maxPatterns;
    }
    stats.mixedNodes = nodes; stats.mixedPatterns = patterns;
    stats.mixedLimited = limited;
    return results;
  }
  function find(candidates, grid, core, options = {}) {
    const almost = options.almost === true;
    const maxSize = Math.min(4, Math.max(2, Number(options.maxSize) || 3));
    const maxResults = Math.max(1, Number(options.maxResults) || 30);
    const limit = Math.max(100, Number(options.maxStates) || 20000);
    const totalLimit = Math.max(100, Number(options.maxTotalStates) || 100000);
    const stats = { states: 0, pairs: 0, skipped: 0, exhausted: false };
    const finish = reports => options.withStats ? { reports, stats } : reports;
    const parallel = !almost && !options.includeLinks && options.mixed !== false
      ? findParallelMixed(candidates, grid, core, options, stats, maxResults) : [];
    const capacity = !almost && !options.includeLinks && options.mixed !== false && options.capacity !== false
      ? findCapacity(candidates, grid, core, options, stats, maxResults) : [];
    const mixedTruths = !almost && !options.includeLinks && options.mixed !== false && options.mixedTruths !== false
      ? findMixedTruths(candidates, grid, core, options, stats, maxResults) : [];
    const compactStats = {};
    const compact = !almost && !options.includeLinks && options.mixed !== false && options.mixedTruths !== false
      ? findMixedTruths(candidates, grid, core, { ...options, compactMixed: true }, compactStats, maxResults) : [];
    stats.compactMixedLimited = compactStats.mixedTruthLimited;
    const first = [...parallel, ...mixedTruths, ...compact, ...capacity];
    const mixed = first.length >= maxResults ? first.slice(0,maxResults) : !almost && !options.includeLinks && options.mixed !== false
      ? [...first, ...findMixed(candidates, grid, core, options, stats, maxResults - first.length)] : [];
    if (mixed.length >= maxResults || options.mixedOnly) return finish(mixed);
    const houses = [...core.ROWS, ...core.COLS, ...core.BOXES];
    const positions = Array(10).fill(0n);
    for (let c = 0; c < 81; c++) for (const d of grid[c] ? [grid[c]] : candidates[c] || []) positions[d] |= bit(c);
    const groups = Array.from({ length: 3 }, () => []);
    for (let family = 0; family < 3; family++) for (let mask = 1; mask < 511; mask++) {
      const ids = Array.from({ length: 9 }, (_, i) => family * 9 + i).filter((_, i) => mask & (1 << i));
      if (ids.length < 2 || ids.length > maxSize + 2) continue;
      groups[family].push({ ids, mask: ids.flatMap(h => houses[h]).reduce((m, c) => m | bit(c), 0n) });
    }
    const peers = Array.from({ length: 81 }, (_, c) => new Set(core.peersOf(c)));
    // Each base house needs the digit once. A chosen seat also excludes the
    // digit from its peers and all other digits from the seat itself.
    function solve(digits, base, cover, finAllowed, forbidden = null, required = null) {
      // Only base houses require an occurrence. Covers with k>0 do not
      // each require one of the base placements.
      const vars = digits.flatMap(digit => base.ids.map(h => ({ digit,
        seats: houses[h].filter(c => (positions[digit] & bit(c))
          && !(forbidden && forbidden.digit === digit && forbidden.cells.includes(c))) })));
      if (required) vars.push({ digit: required.digit, seats: [required.cell] });
      const chosen = [], occupied = new Map();
      let states = 0, solutions = 0, common = null;
      function compatible(c, d) {
        if (occupied.has(c)) return occupied.get(c) === d;
        return !chosen.some(v => v.digit === d && peers[c].has(v.cell));
      }
      function visit(todo) {
        if (++states > limit) { stats.skipped++; return false; }
        if (stats.states >= totalLimit) { stats.exhausted = true; return false; }
        stats.states++;
        if (!todo.length) {
          solutions++;
          const blocked = new Set();
          for (const d of digits) for (const c of cells(positions[d])) {
            if (grid[c]) continue;
            if (chosen.some(v => v.cell === c ? v.digit !== d : v.digit === d && peers[c].has(v.cell))) blocked.add(c * 10 + d);
          }
          common = common === null ? blocked : new Set([...common].filter(k => blocked.has(k)));
          return true;
        }
        let best = -1, choices;
        for (let i = 0; i < todo.length; i++) {
          const available = todo[i].seats.filter(c => compatible(c, todo[i].digit));
          if (!choices || available.length < choices.length) { best = i; choices = available; }
        }
        const v = todo[best], rest = todo.filter((_, i) => i !== best);
        for (const cell of choices) {
          const existed = occupied.has(cell);
          if (!existed) occupied.set(cell, v.digit);
          chosen.push({ cell, digit: v.digit });
          const complete = visit(rest);
          chosen.pop(); if (!existed) occupied.delete(cell);
          if (!complete) return false;
        }
        return true;
      }
      const complete = visit(vars);
      return { complete, solutions, blocked: common || new Set(), states };
    }
    const results = [...mixed], seen = new Set(mixed.map(r => r.eliminations.map(e => e.cell * 10 + e.digit).sort((a,b)=>a-b).join(','))), testedPairs = new Set();
    let examined = 0;
    const coverGroups = groups.map(g => g.filter(x => x.ids.length <= maxSize + 2).sort((a,b) => a.ids.length - b.ids.length));
    const maxDigits = Math.min(9, Math.max(2, Number(options.maxDigits) || 9));
    function* combinations(items, count, start = 0, prefix = []) {
      if (!count) { yield prefix; return; }
      for (let i = start; i <= items.length - count; i++)
        yield* combinations(items, count - 1, i + 1, [...prefix, items[i]]);
    }
    // Search small digit sets first so larger combinations cannot starve them.
    for (let digitCount = 2; digitCount <= maxDigits; digitCount++)
    for (let bf = 0; bf < 3; bf++) for (const base of groups[bf]) {
      const n = base.ids.length;
      if (n > maxSize) continue;
      for (let cf = 0; cf < 3; cf++) if (cf !== bf) for (const cover of coverGroups[cf]) {
        if (cover.ids.length < n || cover.ids.length > n + 2) continue;
        const uncovered = base.mask & ~cover.mask;
        const eligible = [];
        const singleCache = new Map();
        const single = d => {
          if (!singleCache.has(d)) singleCache.set(d, solve([d], base, cover, almost));
          return singleCache.get(d);
        };
        for (let d = 1; d <= 9; d++) {
          const fins = cells(positions[d] & uncovered);
          if (fins.length > (almost ? 1 : 0)) continue;
          if (base.ids.some(h => !(houses[h].some(c => positions[d] & bit(c))))) continue;
          if (cover.ids.some(h => !houses[h].some(c => (base.mask & positions[d]) & bit(c)))) continue;
          eligible.push({ digit: d, fins });
        }
        for (const pair of combinations(eligible, digitCount)) {
          if (++examined > (options.includeLinks ? 200 : 5000) || stats.exhausted) {
            stats.exhausted = true; return finish(results);
          }
          stats.pairs = examined;
          // Covers certify coverage, but the actual joint placements depend
          // only on the base houses and digits. Avoid solving them again for
          // every equivalent cover.
          const pairKey = base.ids.join(',') + ':' + pair.map(x => x.digit).join(',');
          if (!options.includeLinks && !almost && testedPairs.has(pairKey)) continue;
          if (almost && !pair.some(x => x.fins.length)) continue;
          const digits = pair.map(x => x.digit);
          // Different digits interact only when their house seats overlap.
          const seats = base.mask | cover.mask;
          const connected = new Set([digits[0]]);
          let changed = true;
          while (changed) {
            changed = false;
            for (const d of digits) if (!connected.has(d) && [...connected].some(e => positions[d] & positions[e] & seats)) {
              connected.add(d); changed = true;
            }
          }
          if (connected.size !== digits.length) continue;
          testedPairs.add(pairKey);
          const singles = digits.map(single);
          if (singles.some(s => !s.complete || !s.solutions)) continue;
          const joint = solve(digits, base, cover, almost);
          if (!joint.complete || !joint.solutions || (!options.includeLinks && !joint.blocked.size)) continue;
          const ordinary = new Set(singles.flatMap(s => [...s.blocked]));
          const eliminations = [...joint.blocked].filter(k => !ordinary.has(k))
            .map(k => ({ cell: Math.floor(k / 10), digit: k % 10 }));
          if (!eliminations.length && !options.includeLinks) continue;
          const key = options.includeLinks ? digits.join(',') + ':' + base.ids.join(',') + '/' + cover.ids.join(',') : eliminations.map(e => e.cell * 10 + e.digit).sort((a,b)=>a-b).join(',');
          if (seen.has(key)) continue;
          seen.add(key);
          const xorLinks = [];
          if (options.includeLinks) for (const digit of digits) {
            for (const target of cells((base.mask | cover.mask) & positions[digit])) {
              if (grid[target]) continue;
              const neighbors = cells((base.mask | cover.mask) & positions[digit])
                .filter(c => c !== target && peers[target].has(c));
              for (const house of houses) {
                const group = neighbors.filter(c => house.includes(c));
                if (!group.length) continue;
                // The endpoints are exclusive by peer geometry. Check that
                // neither can be false together and that both sides are live.
                const neither = solve(digits, base, cover, almost, { digit, cells: [...group, target] });
                if (!neither.complete || neither.solutions) continue;
                const left = solve(digits, base, cover, almost, { digit, cells: group }, { digit, cell: target });
                const right = solve(digits, base, cover, almost, { digit, cells: [target] });
                if (left.complete && right.complete && left.solutions && right.solutions) {
                  xorLinks.push({ digit, target, group }); break;
                }
              }
              if (xorLinks.length >= 8) break;
            }
          }
          if (options.includeLinks && !xorLinks.length) continue;
          results.push({ name: almost ? 'Almost Multi-Fish' : 'Multi-Fish', digit: digits[0], digits,
            baseSectors: base.ids, coverSectors: cover.ids, fins: pair.flatMap(x => x.fins.map(cell => ({ cell, digit: x.digit }))),
            eliminations, xorLinks, states: joint.states, solutions: joint.solutions });
          if (results.length >= maxResults) return finish(results);
        }
      }
    }
    return finish(results);
  }
  function describe(record, core) {
    if (!record.truths) return `Multi-Fish (${record.digits.join('')}) ${core.sectorGroupName(record.baseSectors)} / ${core.sectorGroupName(record.coverSectors)}`;
    const label = set => set.kind === 'cell' ? core.cellName(set.cell)
      : `${set.digit}${core.sectorGroupName([set.sector])}`;
    const rank = record.links.length - record.truths.length;
    return `Multi-Fish: truths ${record.truths.map(label).join(' ')} / links ${record.links.map(label).join(' ')} · k=${rank}`;
  }
  function supportCells(record, candidates, core) {
    if (!record.truths) return [];
    const houses = [...core.ROWS, ...core.COLS, ...core.BOXES];
    return [...new Set(record.truths.flatMap(t => t.kind === 'cell' ? [t.cell] : houses[t.sector].filter(c => candidates[c]?.includes(t.digit)))
      .concat(record.links.filter(l => l.kind === 'cell').map(l => l.cell)))];
  }
  function truthAtoms(record, candidates, core) {
    if (!record.truths) return null;
    const houses = [...core.ROWS, ...core.COLS, ...core.BOXES];
    return [...new Set(record.truths.flatMap(t => t.kind === 'cell'
      ? (candidates[t.cell] || []).map(d => `${t.cell}:${d}`)
      : houses[t.sector].filter(c => candidates[c]?.includes(t.digit)).map(c => `${c}:${t.digit}`)))];
  }
  function coverAtoms(record, candidates, core) {
    const houses = [...core.ROWS, ...core.COLS, ...core.BOXES];
    return [...new Set((record.links || []).flatMap(l => l.kind === 'cell'
      ? (candidates[l.cell] || []).map(d => `${l.cell}:${d}`)
      : houses[l.sector].filter(c => candidates[c]?.includes(l.digit)).map(c => `${c}:${l.digit}`)))];
  }
  // Independently check the displayed certificate against the current marks.
  // Every truth is exactly one, every link at most one. On all live atoms,
  // Link incidence must dominate truth incidence. The excess link count is
  // the capacity available beyond the truths.
  function verify(record, candidates, grid, core) {
    if (record.capacityProof) {
      const houses=[...core.ROWS,...core.COLS,...core.BOXES];
      const expected=new Set();
      for (const {digit,base,cover} of record.capacityProof) {
        if (!Number.isInteger(digit) || digit<1 || digit>9 || !base.length || base.length!==cover.length
          || new Set(base).size!==base.length || new Set(cover).size!==cover.length
          || ![0,1].some(f=>base.every(h=>Math.floor(h/9)===f))
          || ![0,1,2].some(f=>cover.every(h=>Math.floor(h/9)===f))
          || Math.floor(base[0]/9)===Math.floor(cover[0]/9)
          || [...base,...cover].some(h=>!houses[h] || houses[h].some(c=>grid[c]===digit))) return false;
        const available=c=>!grid[c] && candidates[c]?.includes(digit);
        const edges=base.map(b=>cover.filter(k=>houses[b].some(c=>available(c)&&houses[k].includes(c))));
        const match=(fi=-1,fk=-1)=>{
          const owners=new Map();
          if(fi>=0) owners.set(fk,fi);
          const assign=(i,seen)=>{
            for(const k of edges[i]) {
              if(k===fk || seen.has(k)) continue;
              seen.add(k);
              if(!owners.has(k)||assign(owners.get(k),seen)){owners.set(k,i);return true;}
            }
            return false;
          };
          for(let i=0;i<base.length;i++) if(i!==fi && !assign(i,new Set())) return false;
          return true;
        };
        if(!match()) return false;
        for(const k of cover) for(const c of houses[k]) if(available(c)) {
          const i=base.findIndex(b=>houses[b].includes(c));
          if(i<0 || !match(i,k)) expected.add(c*10+digit);
        }
      }
      return (record.eliminations || []).every(e=>expected.has(e.cell*10+e.digit));
    }
    if (!record.truths?.length || !record.links?.length) return false;
    const k = record.links.length - record.truths.length;
    if (k < 0 || (record.rank != null && record.rank !== k)) return false;
    const houses = [...core.ROWS, ...core.COLS, ...core.BOXES];
    const valid = s => s.kind === 'cell' ? Number.isInteger(s.cell) && s.cell >= 0 && s.cell < 81
      && !grid[s.cell] && !!candidates[s.cell]?.length : s.kind === 'house' && !!houses[s.sector]
      && Number.isInteger(s.digit) && s.digit >= 1 && s.digit <= 9
      && !houses[s.sector].some(c => grid[c] === s.digit) && houses[s.sector].some(c => candidates[c]?.includes(s.digit));
    if (![...record.truths, ...record.links].every(valid)) return false;
    const matches = (s, c, d) => s.kind === 'cell' ? s.cell === c : s.digit === d && houses[s.sector].includes(c);
    const permitted = new Set();
    for (let c = 0; c < 81; c++) if (!grid[c]) for (const d of candidates[c] || []) {
      const t = record.truths.filter(s => matches(s, c, d)).length;
      const l = record.links.filter(s => matches(s, c, d)).length;
      if (l < t) return false;
      if (l - t > k) permitted.add(c * 10 + d);
    }
    return (record.eliminations || []).every(e => permitted.has(e.cell * 10 + e.digit));
  }
  global.StormDokuMultiFish = { find, describe, supportCells, truthAtoms, coverAtoms, verify };
})(globalThis);
