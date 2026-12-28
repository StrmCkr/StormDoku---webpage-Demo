/* Target-based candidate chains. Each step records the exact variable and
   earlier truths that exclude its other values. No solution is consulted. */
(function installMemoryChains(global) {
  'use strict';
  const modes = Object.freeze([
    ['biv-chain', 'Bivalue Chain'], ['z-chain', 'Z-Chain'], ['t-chain', 'T-Chain'], ['zt-chain', 'ZT-Chain'], ['g-chain', 'G-Chain'],
    ['z-whip', 'Z-Whip'], ['t-whip', 'T-Whip'], ['whip', 'ZT-Whip'], ['g-whip', 'G-Whip'],
    ['z-braid', 'Z-Braid'], ['t-braid', 'T-Braid'], ['braid', 'ZT-Braid'], ['g-braid', 'G-Braid'],
    ['ork-forcing-whip', 'ORk-Forcing-Whip'], ['ork-contrad-whip', 'ORk-Contrad-Whip'],
    ['ork-whip', 'ORk-Whip'], ['ork-braid', 'ORk-Braid'],
    ['ork-forcing-gwhip', 'ORk-Forcing-G-Whip'], ['ork-contrad-gwhip', 'ORk-Contrad-G-Whip'],
    ['ork-gwhip', 'ORk-G-Whip'], ['ork-gbraid', 'ORk-G-Braid'],
  ]);
  const cellName = c => `r${Math.floor(c / 9) + 1}c${c % 9 + 1}`;
  const atomName = a => `(${a % 10})${cellName(Math.floor(a / 10))}`;
  function model(candidates, grid, core) {
    const atoms = [], variables = [], conflicts = new Map();
    const live = Array.from({ length: 81 }, (_, c) => grid?.[c] ? [] : candidates[c] || []);
    for (let c = 0; c < 81; c++) for (const d of live[c]) atoms.push(c * 10 + d);
    for (let c = 0; c < 81; c++) if (live[c].length)
      variables.push({ name: cellName(c), values: live[c].map(d => c * 10 + d) });
    for (const [i, unit] of core.UNITS.entries()) for (let d = 1; d <= 9; d++) {
      if (unit.some(c => grid?.[c] === d)) continue;
      const values = unit.filter(c => live[c].includes(d)).map(c => c * 10 + d);
      if (!values.length) return null;
      const house = core.variantUnitName?.(i) || (i < 9 ? `r${i + 1}` : i < 18 ? `c${i - 8}` : `b${i - 17}`);
      variables.push({ name: `${d} in ${house}`, values });
    }
    for (const a of atoms) {
      const c = Math.floor(a / 10), d = a % 10, peers = new Set(core.peersOf(c));
      conflicts.set(a, new Set(atoms.filter(b => b !== a && (Math.floor(b / 10) === c
        || (b % 10 === d && peers.has(Math.floor(b / 10)))))));
    }
    return { atoms, variables, conflicts };
  }
  function find(mode, candidates, grid, core, options = {}) {
    if (!modes.some(([id]) => id === mode)) return { results: [], incomplete: false };
    const m = model(candidates, grid, core);
    if (!m) return { results: [], incomplete: false, inconsistent: true };
    const { atoms, variables, conflicts } = m;
    if (['ork-forcing-gwhip','ork-contrad-gwhip','ork-gwhip','ork-gbraid'].includes(mode))
      return findOrk(mode, m, { ...options, core, grid, grouped: true });
    if (mode.startsWith('ork-')) return findOrk(mode, m, { ...options, core, grid });
    if (mode === 'z-chain') return findZChain(m, options);
    if (mode === 'g-chain') return findGroupedChain(m, core, options);
    if (mode === 'g-whip') return findMemoryGWhip(m, core, options);
    if (['t-chain', 'zt-chain', 'z-whip', 'z-braid', 't-braid', 'whip', 'braid', 't-whip'].includes(mode))
      return findTypedMemory(mode, m, options);

    const maxDepth = Math.max(2, Math.min(40, options.maxDepth || 5));
    const maxStates = Math.max(100, options.maxStates || 50000);
    const maxResults = Math.max(1, options.maxResults || 20);
    const results = [], found = new Set();
    const variableIndex = new Map();
    for (let i = 0; i < variables.length; i++) for (const a of variables[i].values) {
      if (!variableIndex.has(a)) variableIndex.set(a, []);
      variableIndex.get(a).push(i);
    }
    const linkedVariables = groups => {
      const ids = new Set();
      for (const group of groups) {
        const first = group[0];
        for (const a of conflicts.get(first) || []) {
          if (!group.every(b => conflicts.get(b)?.has(a))) continue;
          for (const i of variableIndex.get(a) || []) ids.add(i);
        }
      }
      return [...ids].sort((a,b) => variables[a].values.length - variables[b].values.length || a-b);
    };
    let states = 0, incomplete = false, skipped = false, targetStates = 0, depthStates = 0;
    const targets = (options.targets || atoms).filter(a => conflicts.has(a)).slice().sort((a, b) => {
      const cost = x => Math.min(...(variableIndex.get(x) || []).map(i => variables[i].values.length));
      return cost(a) - cost(b) || a - b;
    });
    const perTargetLimit = Math.max(32, Math.min(512, Math.floor(maxStates / Math.max(1, targets.length))));
    const perDepthLimit = Math.max(100, Math.floor(maxStates / maxDepth));
    const linked = (a, b) => conflicts.get(a)?.has(b) === true;
    const blocks = (value, group) => group.length > 0 && group.every(a => linked(value, a));
    const grouped = mode === 'g-whip' || mode === 'g-braid';
    const braid = mode === 'braid' || mode === 'g-braid';
    const biv = mode === 'biv-chain';
    const z = mode === 'z-chain';
    const t = mode === 't-whip';
    function save(target, steps) {
      const signature = target + '|' + steps.map(s => s.variable + ':' + (s.right || []).join(',')).join('/');
      if (found.has(signature)) return;
      found.add(signature);
      const support = [target, ...steps.flatMap(s => [s.left, ...s.right,
        ...s.excluded.flatMap(e => [e.atom, ...e.by])])];
      results.push({ mode, target, steps, cells: [...new Set(support.map(a => Math.floor(a / 10)))] });
    }
    // Iterative depth keeps short proofs ahead of long ones.
    for (let depth = 1; depth <= maxDepth && !incomplete && results.length < maxResults; depth++) {
      depthStates = 0;
      for (const target of targets) {
        if (depthStates >= perDepthLimit) { skipped = true; break; }
        targetStates = 0;
        const visited = new Set();
        function walk(previous, history, steps, used) {
          if (targetStates >= perTargetLimit || depthStates >= perDepthLimit) { skipped = true; return; }
          if (states >= maxStates) { incomplete = true; return; }
          states++; targetStates++; depthStates++;
          const sig = previous.join(',') + '|' + history.map(g => g.join(',')).join('/') + '|' + [...used].sort((a,b) => a-b).join(',');
          if (visited.has(sig)) return;
          visited.add(sig);
          const links = braid ? [[target], ...history] : [previous];
          // Bivalue chains use only consecutive links. Z-chains may also
          // discard candidates seeing the target. T-whips retain earlier
          // right candidates, with the target used again at the final step.
          const prefixMemory = biv ? [previous]
            : z ? [[target], previous]
            : t ? [...history, previous]
            : [[target], ...history, previous];
          for (const i of linkedVariables(links)) {
            if (incomplete || results.length >= maxResults) return;
            if (used.has(i)) continue;
            const variable = variables[i];
            // A Z-chain uses variables that are bivalue after removing
            // candidates incompatible with Z. The target itself cannot
            // belong to a chain variable.
            if (biv && variable.values.length !== 2) continue;
            if (z && variable.values.filter(a => !linked(a, target)).length !== 2) continue;
            if ((biv || z) && variable.values.includes(target)) continue;
            const left = variable.values.find(a => links.some(g => blocks(a, g)));
            if (left === undefined) continue;
            function partition(memory) {
              const excluded = [], remaining = [];
              for (const a of variable.values) {
                const by = memory.find(g => blocks(a, g));
                if (by) excluded.push({ atom: a, by: [...by] });
                else remaining.push(a);
              }
              return { excluded, remaining };
            }
            let { excluded, remaining } = partition(prefixMemory);
            const terminal = t ? partition([[target], ...history, previous]) : { excluded, remaining };
            const step = { variable: variable.name, left, excluded, right: remaining,
              linkedTo: links.find(g => blocks(left, g)) };
            const usedEarlier = steps.some((s, j) => j < steps.length - 1
              && s.right.some(a => blocks(left, [a])));
            const genuineBraid = usedEarlier && !blocks(left, previous);
            const hadBraid = steps.some(s => s.braided);
            const hadGroup = steps.some(s => s.right.length > 1);
            step.braided = genuineBraid;
            if (!terminal.remaining.length) {
              const targetUsed = terminal.excluded.some(e => e.by.includes(target));
              const validEnd = biv ? variable.values.length === 2 && targetUsed === false
                : z ? targetUsed : t ? targetUsed
                : mode === 'g-braid' ? hadGroup && (hadBraid || genuineBraid)
                : grouped ? hadGroup : braid ? (hadBraid || genuineBraid) : true;
              // A bivalue-chain closes through a right value linked to Z.
              if (!biv && validEnd && steps.length + 1 === depth) {
                save(target, [...steps, { ...step, excluded: terminal.excluded, right: [] }]);
              }
              continue;
            }
            if ((biv || z) && terminal.remaining.length === 1
                && linked(terminal.remaining[0], target)
                && (!biv || variable.values.length === 2)) {
              if (steps.length + 1 === depth) save(target, [ ...steps, { ...step,
                right: terminal.remaining, closesTarget: true } ]);
              continue;
            }
            if (steps.length + 1 >= depth || (!grouped && remaining.length !== 1)) continue;
            if (biv && variable.values.length !== 2) continue;
            if (grouped && remaining.length > 1) {
              const cells = remaining.map(a => Math.floor(a / 10));
              if (!remaining.every(a => a % 10 === remaining[0] % 10)
                || !core.UNITS.some(unit => cells.every(c => unit.includes(c)))) continue;
            }
            if (remaining.some(a => a === target || history.some(g => g.length === 1 && g[0] === a))) continue;
            walk(remaining, [...history, remaining], [...steps, step], new Set([...used, i]));
          }
        }
        if (t) {
          // A t-whip starts with a target-independent bivalue variable.
          for (let i = 0; i < variables.length && !incomplete && results.length < maxResults; i++) {
            const v = variables[i];
            if (v.values.length !== 2 || v.values.includes(target)) continue;
            for (const [left, right] of [v.values, [...v.values].reverse()]) {
              if (depth < 2 || !linked(target, left)) continue;
              const seed = { variable: v.name, left, right: [right], excluded: [{ atom: left, by: [target] }], linkedTo: [target] };
              walk([right], [[right]], [seed], new Set([i]));
            }
          }
        } else walk([target], [], [], new Set());
        if (incomplete || results.length >= maxResults) break;
      }
    }
    return { results: results.map(record => ({ ...record, memoryLinks: drawingLinks(record) })),
      incomplete: incomplete || skipped || results.length >= maxResults, states };
  }
  // A tridagon is four box transversals in two bands and two stacks.
  // An odd number of reversed permutations makes the three-colour
  // restriction impossible. The finite certificate is checked once below.
  let tridagonShapes;
  function getTridagonShapes() {
    if (tridagonShapes) return tridagonShapes;
    const perms = [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
    const odd = p => ((p[0]>p[1]) + (p[0]>p[2]) + (p[1]>p[2])) % 2;
    const out = [];
    for (let b1=0;b1<3;b1++) for (let b2=b1+1;b2<3;b2++)
      for (let s1=0;s1<3;s1++) for (let s2=s1+1;s2<3;s2++)
        for (const a of perms) for (const b of perms)
          for (const c of perms) for (const d of perms) {
            const ps = [a,b,c,d];
            if (ps.reduce((n,p) => n + odd(p), 0) % 2 !== 1) continue;
            const cells = ps.flatMap((p,k) => p.map((col,row) =>
              ((k < 2 ? b1 : b2)*3 + row)*9 + (k%2 ? s2 : s1)*3 + col));
            out.push(cells);
          }
    tridagonShapes = out;
    return out;
  }
  function tridagonSources(atoms, options = {}) {
    const masks = Array(81).fill(0);
    for (const a of atoms) masks[Math.floor(a/10)] |= 1 << (a%10);
    const out = [], seen = new Set();
    const maxGuardians = Math.max(1, Math.min(12, options.maxGuardians || 5));
    const countBits = n => { let count = 0; for (;n;n &= n-1) count++; return count; };
    for (const cells of getTridagonShapes()) {
      if (cells.some(c => !masks[c])) continue;
      // A three-digit restriction can retain at most three candidates
      // per cell. Dense grids cannot have a small guardian set.
      if (cells.reduce((n,c) => n + Math.max(0,countBits(masks[c])-3),0) > maxGuardians) continue;
      const union = cells.reduce((m,c) => m | masks[c],0);
      const ds = Array.from({length:9},(_,i)=>i+1).filter(d=>union & (1<<d));
      if (ds.length < 3) continue;
      for (let i=0;i<ds.length;i++) for (let j=i+1;j<ds.length;j++)
        for (let k=j+1;k<ds.length;k++) {
          const base = (1<<ds[i]) | (1<<ds[j]) | (1<<ds[k]);
          if (cells.some(c => !(masks[c] & base))) continue;
          const values = cells.flatMap(c => Array.from({length:9},(_,n)=>n+1)
            .filter(d => (masks[c] & (1<<d)) && !(base & (1<<d))).map(d => c*10+d))
            .sort((a,b)=>a-b);
          if (!values.length || values.length > maxGuardians) continue;
          const key = values.join(',');
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({ name: 'Tridagon ' + [ds[i],ds[j],ds[k]].join(''),
            values, cells: [...cells], digits: [ds[i],ds[j],ds[k]], kind: 'tridagon' });
        }
    }
    return out;
  }
  // OR relations must have a certificate. Exact-one variables and impossible
  // tridagons supply separate, explicitly identified certificates.
  function chromaticSources(atoms, options = {}) {
    const cand = Array.from({ length: 81 }, () => []);
    for (const a of atoms) cand[Math.floor(a / 10)].push(a % 10);
    const sources = [];
    // Reuse the two existing search engines rather than treating every graph
    // as a Tridagon. Their certificates are independently checked here.
    for (const engine of [global.StormChromaticCore, global.StormChromaticAlsCore]) {
      if (!engine?.find || !engine.certifyOr) continue;
      const report = engine.find(cand, { unitType: 'box', minDigits: 3, maxDigits: 3,
        minSectors: 2, maxSectors: 4, maxCells: 20, maxTests: 2000, maxResults: 12 });
      for (const record of report.results || []) {
        const certificate = global.StormChromaticCore.certifyOr(cand, record.cells, record.digits);
        if (certificate && engine === global.StormChromaticAlsCore) {
          if (!record.alsNodes?.length) continue;
          certificate.kind = 'chromatic-als';
          certificate.name = 'ALS DOF chromatic graph ' + certificate.digits.join('');
          certificate.alsNodes = record.alsNodes;
        }
        if (certificate && certificate.values.length <= (options.maxGuardians || 5))
          sources.push(certificate);
      }
    }
    return sources;
  }
  function findOrk(mode, { atoms, variables, conflicts }, options = {}) {
    const linked = (a,b) => conflicts.get(a)?.has(b) === true;
    const depth = Math.max(2, Math.min(40, options.maxDepth || 5));
    const limit = Math.max(100, options.maxStates || 50000);
    const maxResults = Math.max(1, options.maxResults || 20);
    const grouped = options.grouped === true;
    const blocks = (a, group) => group.length > 0 && group.every(b => linked(a,b));
    const validGroup = group => group.length <= 1 || (grouped
      && group.every(a => a % 10 === group[0] % 10)
      && options.core?.UNITS.some(unit => group.every(a => unit.includes(Math.floor(a / 10)))));
    const byAtom = new Map();
    variables.forEach((v,i) => v.values.forEach(a => {
      if (!byAtom.has(a)) byAtom.set(a, []);
      byAtom.get(a).push(i);
    }));
    // The values of every exact-one variable form a proven OR. Do not
    // manufacture an OR from an arbitrary set of candidates.
    const imp630 = global.StormDokuImp630?.sources(atoms, options) || { sources: [], unavailable: true };
    const sources = [...tridagonSources(atoms, options), ...imp630.sources, ...chromaticSources(atoms, options),
      ...variables.filter(v => v.values.length >= 2).map(v => ({ ...v, kind: 'exact-one' }))]
      .sort((a,b) => a.values.length - b.values.length
        || Number(b.kind === 'tridagon') - Number(a.kind === 'tridagon'));
    const results = [], found = new Set();
    let states = 0, incomplete = false;
    function tick() {
      if (++states > limit) { incomplete = true; return false; }
      return true;
    }
    function nextSteps(target, rights, previous, used, braid = false) {
      const links = braid ? [[target], ...rights] : [previous];
      const ids = new Set();
      for (const group of links) for (const b of conflicts.get(group[0]) || [])
        if (blocks(b,group)) for (const i of byAtom.get(b) || []) ids.add(i);
      const out = [];
      for (const i of ids) {
        if (!tick()) break;
        if (used.has(i)) continue;
        const v = variables[i];
        if (v.values.includes(target)) continue;
        const memory = [[target], ...rights];
        const free = v.values.filter(a => !memory.some(g => blocks(a,g)));
        if (!validGroup(free)) continue;
        const left = v.values.find(a => links.some(g => blocks(a,g)));
        if (left === undefined) continue;
        const excluded = v.values.filter(a => !free.includes(a)).map(a => ({
          atom: a, by: memory.filter(g => blocks(a,g)).flat()
        }));
        out.push({ i, step: { variable: v.name, left,
          linkedTo: links.filter(g => blocks(left,g)).flat(), excluded, right: free } });
      }
      return out;
    }
    function save(target, steps, source, branches, forcedEndpoint = null) {
        const key = target + '|' + (forcedEndpoint ?? '') + '|' + source.name + '|' + (source.values || []).join(',') + '|' + steps.map(s => s.variable).join('/');
      if (found.has(key)) return;
      found.add(key);
      const support = [target, ...source.values, ...(source.cells || []).map(c => c*10), ...steps.flatMap(s => [
        s.left, ...s.right, ...s.linkedTo, ...s.excluded.flatMap(e => [e.atom,...e.by])
      ])];
      if (branches) for (const branch of branches) {
        support.push(...branch.steps.flatMap(s => [s.left, ...s.right, ...s.linkedTo,
          ...s.excluded.flatMap(e => [e.atom,...e.by])]), ...[branch.end].flat());
      }
      const record = { mode, target, steps, forcedEndpoint,
        placements: forcedEndpoint == null ? [] : [{ cell: Math.floor(forcedEndpoint/10), digit: forcedEndpoint%10 }],
        orSource: { name: source.name, values: source.values,
        kind: source.kind, cells: source.cells, digits: source.digits, patternId: source.patternId, transpose: source.transpose, alsNodes: source.alsNodes },
        branches, cells: [...new Set(support.map(a => Math.floor(a / 10)))] };
      record.memoryLinks = drawingLinks(record);
      results.push(record);
    }
    if (mode === 'ork-forcing-whip' || mode === 'ork-forcing-gwhip') {
      // Each OR alternative supplies its own partial whip. Only shared
      // endpoints or a candidate conflicting with every endpoint are used.
      for (const source of sources) {
        const branches = [];
        for (const target of source.values) {
          const queue = [{ rights: [], steps: [], used: new Set() }];
          const ends = new Map([[String(target), { target, end: target, steps: [] }]]);
          for (let h = 0; h < queue.length && !incomplete; h++) {
            const n = queue[h], prev = n.rights.at(-1) ?? [target];
            if (n.rights.length >= depth - 1) continue;
            for (const {i,step} of nextSteps(target,n.rights,prev,n.used)) {
              if (!step.right.length) continue;
              const end = step.right.length === 1 ? step.right[0] : step.right;
              if (n.rights.some(g => g.join(',') === step.right.join(','))) continue;
              const steps = [...n.steps, step];
              if (!ends.has(String(end))) ends.set(String(end), { target, end, steps });
              queue.push({ rights: [...n.rights,step.right], steps, used: new Set([...n.used,i]) });
            }
          }
          branches.push(ends);
          if (incomplete) break;
        }
        if (incomplete) break;
        if (branches.length !== source.values.length) continue;
        // A common endpoint is true in every alternative. Express its
        // consequences as live candidate removals for the normal Apply path.
        for (const end of branches[0].keys()) {
          if (!branches.every(ends => ends.has(end))) continue;
          const endpoint = end.split(',').map(Number);
          for (const other of atoms) {
            if (!blocks(other,endpoint)) continue;
            save(other, [], source, branches.map(ends => ends.get(end)),
              String(end).includes(',') ? null : Number(end));
            if (results.length >= maxResults) break;
          }
          if (results.length >= maxResults) break;
        }
        if (results.length >= maxResults) { incomplete = true; break; }
        for (const target of options.targets || atoms) {
          if (!conflicts.has(target)) continue;
          if (source.values.includes(target)) continue;
          const selected = branches.map(ends => [...ends.values()].find(b => blocks(target,[b.end].flat())));
          if (selected.every(Boolean)) save(target, [], source, selected);
          if (results.length >= maxResults) break;
        }
        if (results.length >= maxResults) { incomplete = true; break; }
      }
      return { results, incomplete: incomplete || Boolean(imp630.truncated || imp630.unavailable), states, imp630: { checks: imp630.checks, sources: imp630.sources.length, truncated: !!imp630.truncated, unavailable: !!imp630.unavailable } };
    }
    for (const target of options.targets || atoms) {
      if (!conflicts.has(target)) continue;
      const queue = [{ rights: [], steps: [], used: new Set(), source: null }];
      const seen = new Set();
      for (let h = 0; h < queue.length && !incomplete; h++) {
        const n = queue[h];
        if (n.steps.length >= depth - 1) continue;
        const prev = n.rights.at(-1) ?? [target];
        const memory = [[target], ...n.rights];
        if (!n.source) for (const source of sources) {
          if (!tick()) break;
          const free = source.values.filter(a => !memory.some(g => blocks(a,g)));
          if (!validGroup(free) || free.includes(target)) continue;
          const entryLinks = mode === 'ork-braid' || mode === 'ork-gbraid' ? [[target], ...n.rights] : [prev];
          if (!source.values.some(a => entryLinks.some(g => blocks(a,g)))) continue;
          if (['ork-contrad-whip','ork-contrad-gwhip'].includes(mode) && free.length) continue;
          if (!free.length) {
            if (n.steps.length) save(target, n.steps, source);
          } else if (!['ork-contrad-whip','ork-contrad-gwhip'].includes(mode)) {
            const right = free;
            const left = source.values.find(a => entryLinks.some(g => blocks(a,g)));
            const step = { variable: 'OR: ' + source.name, left,
              linkedTo: entryLinks.filter(g => blocks(left,g)).flat(), excluded: source.values.filter(a => !right.includes(a)).map(a => ({
                atom: a, by: memory.filter(g => blocks(a,g)).flat()
              })), right, orStep: true };
            queue.push({ rights: [...n.rights,right], steps: [...n.steps,step],
              used: new Set(n.used), source });
          }
        }
        for (const {i,step} of nextSteps(target,n.rights,prev,n.used,['ork-braid','ork-gbraid'].includes(mode))) {
          if (!step.right.length) {
            if (n.source && n.steps.length) save(target,[...n.steps,step],n.source);
            continue;
          }
          const right = step.right;
          if (n.rights.some(g => g.join(',') === right.join(','))) continue;
          const rights = [...n.rights,right], used = new Set([...n.used,i]);
          const key = rights.join(',') + '|' + (n.source?.name || '') + '|' + [...used].sort((a,b)=>a-b);
          if (!seen.has(key)) {
            seen.add(key);
            queue.push({ rights, used, source: n.source, steps: [...n.steps,step] });
          }
        }
        if (results.length >= maxResults) { incomplete = true; break; }
      }
      if (incomplete) break;
    }
    return { results: results.slice(0,maxResults), incomplete: incomplete || Boolean(imp630.truncated || imp630.unavailable), states, imp630: { checks: imp630.checks, sources: imp630.sources.length, truncated: !!imp630.truncated, unavailable: !!imp630.unavailable } };
  }
  // Berthier's Z memory retains the target; T memory retains previous
  // right-linking candidates. Braids may link to any earlier right value.
  // The recorded exclusions are the entire proof, using exact-one variables.
  function findTypedMemory(mode, { atoms, variables, conflicts }, options) {
    const z = ['zt-chain', 'z-whip', 'whip', 'z-braid', 'braid'].includes(mode);
    const t = ['t-chain', 'zt-chain', 't-whip', 't-braid', 'whip', 'braid'].includes(mode);
    const braid = ['z-braid', 't-braid', 'braid'].includes(mode);
    const chain = ['t-chain', 'zt-chain'].includes(mode);
    const depth = Math.max(2, Math.min(40, options.maxDepth || 5));
    const limit = Math.max(100, options.maxStates || 50000);
    const maxResults = Math.max(1, options.maxResults || 20);
    const linked = (a,b) => conflicts.get(a)?.has(b) === true;
    const byAtom = new Map();
    variables.forEach((v,i) => v.values.forEach(a => {
      if (!byAtom.has(a)) byAtom.set(a, []);
      byAtom.get(a).push(i);
    }));
    const results = [];
    let states = 0, incomplete = false;
    for (const target of [...new Set(options.targets || atoms)].filter(a => conflicts.has(a))) {
      const queue = [{ rights: [], steps: [], used: new Set() }];
      const seen = new Set();
      let found = false;
      for (let head = 0; head < queue.length && !found; head++) {
        const node = queue[head], last = node.rights.at(-1);
        const links = last === undefined ? [target] : braid
          ? [...(z ? [target] : []), ...node.rights] : [last];
        const ids = new Set();
        for (const a of links) for (const b of conflicts.get(a) || [])
          for (const i of byAtom.get(b) || []) ids.add(i);
        for (const i of ids) {
          if (++states > limit) { incomplete = true; break; }
          if (node.used.has(i)) continue;
          const v = variables[i];
          if (v.values.includes(target)) continue;
          const memory = [...(z || last === undefined ? [target] : []),
            ...(t || braid ? node.rights : [])];
          const left = v.values.find(a => links.some(b => linked(a,b)));
          if (left === undefined) continue;
          // In a chain without Z memory the last variable must be
          // incompatible with Z under the earlier right values.
          const compatible = v.values.filter(a => !memory.some(b => linked(a,b)));
          const remaining = compatible.filter(a => a !== left);
          const excluded = v.values.filter(a => !compatible.includes(a) || a === left).map(a => ({
            atom: a, by: [...new Set([...memory, ...links])].filter(b => linked(a,b)
              && (memory.includes(b) || a === left)),
          })).filter(e => e.by.length);
          const linkedTo = links.filter(b => linked(left,b));
          if (mode === 'zt-chain' && node.steps.length) {
            const closing = v.values.find(a => a !== left && linked(a,target)
              && v.values.every(b => b === a || b === left || memory.some(c => linked(b,c))));
            if (closing !== undefined) {
              const step = { variable: v.name, left, linkedTo, excluded,
                right: [closing], closesTarget: true };
              const steps = [...node.steps, step];
              const cells = [...new Set([target, ...steps.flatMap(s =>
                [s.left, ...s.right, ...s.linkedTo, ...s.excluded.flatMap(e => [e.atom,...e.by])])]
                .map(a => Math.floor(a / 10)))];
              const record = { mode, target, steps, cells };
              results.push({ ...record, memoryLinks: drawingLinks(record) });
              found = true; break;
            }
          }
          if (!compatible.length && !chain && node.steps.length) {
            const step = { variable: v.name, left, linkedTo, excluded, right: [] };
            const steps = [...node.steps, step];
            const cells = [...new Set([target, ...steps.flatMap(s =>
              [s.left, ...s.right, ...s.linkedTo, ...s.excluded.flatMap(e => [e.atom,...e.by])])]
              .map(a => Math.floor(a / 10)))];
            const record = { mode, target, steps, cells };
            results.push({ ...record, memoryLinks: drawingLinks(record) });
            found = true; break;
          }
          if (remaining.length !== 1 || remaining[0] === target) continue;
          const right = remaining[0];
          if (chain && linked(right,target) && node.steps.length) {
            const steps = [...node.steps, { variable: v.name, left, linkedTo, excluded,
              right: [right], closesTarget: true }];
            const cells = [...new Set([target, ...steps.flatMap(s =>
              [s.left, ...s.right, ...s.linkedTo, ...s.excluded.flatMap(e => [e.atom,...e.by])])]
              .map(a => Math.floor(a / 10)))];
            const record = { mode, target, steps, cells };
            results.push({ ...record, memoryLinks: drawingLinks(record) });
            found = true; break;
          }
          if (node.steps.length + 1 >= depth || node.rights.includes(right)
            || !linked(left, last === undefined ? target : last) && !braid) continue;
          const steps = [...node.steps, { variable: v.name, left, linkedTo, excluded, right: [right] }];
          const rights = [...node.rights, right], used = new Set([...node.used, i]);
          const key = rights.join(',') + '|' + [...used].sort((a,b)=>a-b).join(',');
          if (!seen.has(key)) { seen.add(key); queue.push({ rights, steps, used }); }
        }
        if (incomplete) break;
      }
      if (incomplete || results.length >= maxResults) { incomplete = true; break; }
    }
    return { results, incomplete, states };
  }
  // Under the target, each variable has a left candidate linked to
  // the previous right candidate. Every other candidate except the
  // right candidate must conflict with the target.
  function findZChain({ atoms, variables, conflicts }, options) {
    const linked = (a,b) => conflicts.get(a)?.has(b) === true;
    const maxDepth = Math.max(2, Math.min(40, options.maxDepth || 5));
    const maxStates = Math.max(100, options.maxStates || 50000);
    const maxResults = Math.max(1, options.maxResults || 20);
    const byAtom = new Map();
    variables.forEach((v,i) => v.values.forEach(a => {
      if (!byAtom.has(a)) byAtom.set(a, []);
      byAtom.get(a).push(i);
    }));
    const results = [];
    let states = 0, incomplete = false;
    const targets = [...new Set(options.targets || atoms)].filter(a => conflicts.has(a));
    for (const target of targets) {
      const queue = [{ previous: target, steps: [], used: new Set() }];
      let found = false;
      for (let head = 0; head < queue.length && !found; head++) {
        const node = queue[head];
        const ids = new Set();
        for (const a of conflicts.get(node.previous) || [])
          for (const i of byAtom.get(a) || []) ids.add(i);
        for (const i of ids) {
          if (node.used.has(i)) continue;
          if (states >= maxStates) { incomplete = true; break; }
          states++;
          const v = variables[i];
          if (v.values.includes(target)) continue;
          for (const left of v.values) {
            if (!linked(left, node.previous)) continue;
            const free = v.values.filter(a => a !== left && !linked(a, target));
            if (free.length > 1) continue;
            const right = free.length ? free[0] : v.values.find(a => a !== left);
            if (right === undefined) continue;
            const closesTarget = linked(right, target);
            if (!closesTarget && (linked(right, node.previous) || node.steps.length + 1 >= maxDepth)) continue;
            const excluded = v.values.filter(a => a !== left && a !== right)
              .map(a => ({ atom: a, by: [target] }));
            const step = { variable: v.name, left, right: [right],
              linkedTo: [node.previous], excluded, closesTarget };
            const steps = [...node.steps, step];
            if (closesTarget) {
              if (steps.length < 2) continue;
              const cells = [...new Set([target, ...steps.flatMap(s =>
                [s.left, ...s.right, ...s.linkedTo, ...s.excluded.map(e => e.atom)])]
                .map(a => Math.floor(a / 10)))];
              const record = { mode: 'z-chain', target, steps, cells };
              results.push({ ...record, memoryLinks: drawingLinks(record) });
              found = true; break;
            }
            if (node.steps.some(s => s.right.includes(right))) continue;
            queue.push({ previous: right, steps, used: new Set([...node.used, i]) });
          }
          if (found) break;
        }
        if (incomplete) break;
      }
      if (incomplete || results.length >= maxResults) { incomplete = true; break; }
    }
    return { results, incomplete, states };
  }
  // Each remembered right group is a disjunction. A candidate is blocked
  // only when it conflicts with every member of one remembered group.
  function findMemoryGWhip({ atoms, variables, conflicts }, core, options) {
    const maxDepth = Math.max(2, Math.min(40, options.maxDepth || 16));
    const maxStates = Math.max(100, options.maxStates || 50000);
    const maxResults = Math.max(1, options.maxResults || 20);
    const linked = (a,b) => conflicts.get(a)?.has(b) === true;
    const validGroup = values => values.length <= 1 || (
      values.every(a => a % 10 === values[0] % 10)
      && core.UNITS.some(unit => values.every(a => unit.includes(Math.floor(a / 10)))));
    const byAtom = new Map();
    variables.forEach((v, i) => v.values.forEach(a => {
      if (!byAtom.has(a)) byAtom.set(a, []);
      byAtom.get(a).push(i);
    }));
    const results = [], targets = (options.targets || atoms).filter(a => conflicts.has(a));
    let states = 0, incomplete = false;
    const beamWidth = Math.max(8, Math.min(2048, options.beamWidth || 1024));
    const perTarget = options.targets ? maxStates : Math.max(256, Math.min(200000, options.perTargetStates || Math.floor(maxStates / Math.max(1, targets.length))));
    for (const target of targets) {
      let beam = [{ previous: [target], memory: [[target]], steps: [], used: new Set() }];
      const seen = new Set();
      let local = 0, found = false;
      for (let depth = 0; depth < maxDepth && beam.length && !found; depth++) {
        const next = [];
        for (const node of beam) {
          const ids = new Set();
          for (const a of conflicts.get(node.previous[0]) || []) {
            if (!node.previous.every(b => linked(a,b))) continue;
            for (const i of byAtom.get(a) || []) ids.add(i);
          }
          for (const i of ids) {
            if (node.used.has(i)) continue;
            if (states >= maxStates || local >= perTarget) { incomplete = true; break; }
            states++; local++;
            const v = variables[i], excluded = [], remaining = [];
            if (v.values.includes(target)) continue;
            let left = null;
            for (const a of v.values) {
              const by = node.memory.find(group => group.every(b => linked(a,b)));
              if (by) {
                excluded.push({ atom: a, by: [...by] });
                if (node.previous.every(b => linked(a,b))) left = a;
              } else remaining.push(a);
            }
            if (left === null || !validGroup(remaining)) continue;
            const step = { variable: v.name, left, linkedTo: [...node.previous], excluded, right: remaining };
            const steps = [...node.steps, step];
            if (!remaining.length) {
              const support = [target, ...steps.flatMap(s => [s.left, ...s.right,
                ...s.linkedTo, ...s.excluded.flatMap(e => [e.atom, ...e.by])])];
              const record = { mode: 'g-whip', target, steps,
                cells: [...new Set(support.map(a => Math.floor(a / 10)))] };
              results.push({ ...record, memoryLinks: drawingLinks(record) });
              found = true; break;
            }
            const used = new Set([...node.used, i]);
            const memory = [...node.memory, remaining];
            const key = remaining.join(',') + '|' + memory.map(g => g.join(',')).sort().join('/');
            if (seen.has(key)) continue;
            seen.add(key);
            // Favor groups that constrain many other candidates.
            const reach = atoms.reduce((n,a) => n + (remaining.every(b => linked(a,b)) ? 1 : 0), 0);
            const future = new Set();
            for (const a of conflicts.get(remaining[0]) || []) {
              if (remaining.every(b => linked(a,b))) for (const j of byAtom.get(a) || []) future.add(j);
            }
            let best = 9, singles = 0;
            for (const j of future) {
              if (used.has(j) || variables[j].values.includes(target)) continue;
              const free = variables[j].values.filter(a => !memory.some(g => g.every(b => linked(a,b))));
              if (validGroup(free)) { best = Math.min(best, free.length); if (free.length <= 1) singles++; }
            }
            next.push({ previous: remaining, memory, steps, used,
              score: -30 * best + Math.min(20, singles) + reach / 10 - 3 * (remaining.length - 1) });
          }
          if (found || states >= maxStates || local >= perTarget) break;
        }
        if (states >= maxStates || local >= perTarget) { incomplete = true; break; }
        if (next.length > beamWidth) incomplete = true;
        beam = next.sort((a,b) => b.score - a.score).slice(0, beamWidth);
      }
      if (states >= maxStates || results.length >= maxResults) { incomplete = true; break; }
    }
    return { results, incomplete, states };
  }
  // A grouped bivalue chain splits an exact-one variable into two
  // disjunctions. Each group must be a single candidate or a same-digit
  // group in one house. Consecutive groups must conflict pairwise.
  function findGroupedChain({ atoms, variables, conflicts }, core, options) {
    const limit = Math.max(100, options.maxStates || 50000);
    const depth = Math.max(2, Math.min(40, options.maxDepth || 5));
    const maxResults = Math.max(1, options.maxResults || 20);
    const linked = (a,b) => conflicts.get(a)?.has(b) === true;
    const blocks = (a,b) => a.length && b.length && a.every(x => b.every(y => linked(x,y)));
    const valid = g => g.length === 1 || (g.length > 1
      && g.every(a => a % 10 === g[0] % 10)
      && core.UNITS.some(u => g.every(a => u.includes(Math.floor(a / 10)))));
    const pairs = [];
    for (const v of variables) {
      const splits = [];
      for (const a of v.values) splits.push([[a], v.values.filter(b => b !== a)]);
      // Split a house-digit variable at its intersections with other houses.
      for (const u of core.UNITS) {
        const a = v.values.filter(x => u.includes(Math.floor(x / 10)));
        const b = v.values.filter(x => !u.includes(Math.floor(x / 10)));
        splits.push([a,b]);
      }
      const seen = new Set();
      for (const [a,b] of splits) {
        if (!valid(a) || !valid(b)) continue;
        const key = a.join(',') + '/' + b.join(',');
        if (seen.has(key)) continue;
        seen.add(key);
        pairs.push({ variable: v.name, a, b });
        pairs.push({ variable: v.name, a: b, b: a });
      }
    }
    let states = 0, incomplete = false;
    const results = [], found = new Set();
    for (let length = 2; length <= depth && !incomplete && results.length < maxResults; length++) {
      for (const target of options.targets || atoms) {
        function visit(prev, steps, used, grouped) {
          if (++states > limit) { incomplete = true; return; }
          for (const pair of pairs) {
            if (incomplete || results.length >= maxResults) return;
            if (used.has(pair.variable) || !blocks(prev, pair.a)) continue;
            if (pair.b.includes(target) || pair.a.includes(target)) continue;
            const step = { variable: pair.variable, left: pair.a[0],
              linkedTo: [...prev], excluded: [], right: [...pair.b],
              leftGroup: [...pair.a] };
            const hasGroup = grouped || pair.a.length > 1 || pair.b.length > 1;
            const next = [...steps, step];
            if (next.length === length) {
              if (!hasGroup || !blocks(pair.b, [target])) continue;
              const key = target + '|' + next.map(s => s.variable + ':' + s.right.join(',')).join('/');
              if (found.has(key)) continue;
              found.add(key); step.closesTarget = true;
              const cells = [...new Set([target, ...next.flatMap(s => [...s.leftGroup, ...s.right, ...s.linkedTo])]
                .map(a => Math.floor(a / 10)))];
              const record = { mode: 'g-chain', target, steps: next, cells };
              results.push({ ...record, memoryLinks: drawingLinks(record) });
            } else if (!next.some(s => s.right.some(a => prev.includes(a)))) {
              visit(pair.b, next, new Set([...used, pair.variable]), hasGroup);
            }
          }
        }
        visit([target], [], new Set(), false);
        if (incomplete || results.length >= maxResults) break;
      }
    }
    return { results, states, incomplete: incomplete || results.length >= maxResults };
  }
  function describe(record) {
    const target = atomName(record.target);
    const group = a => a.map(atomName).join(' or ');
    const lines = record.steps.map(s => `${s.variable} · linked ${group(s.leftGroup || [s.left])} to ${(s.linkedTo.length ? group(s.linkedTo) : 'bivalue start')} · `
      + s.excluded.map(e => `${atomName(e.atom)} blocked by ${group(e.by)}`).join('; ')
      + (s.right.length ? ` · remaining ${group(s.right)}` : ' · no candidate remains'));
    if (record.orSource) {
      lines.unshift('Proven OR in ' + record.orSource.name + ' · ' + group(record.orSource.values));
      if (record.orSource.kind === 'tridagon') {
        const source = record.orSource;
        lines.splice(1, 0, 'Tridagon cells ' + source.cells.map(cellName).join(', ')
          + ' · base digits ' + source.digits.join('')
          + ' · the four box transversals have odd permutation parity.'
          + ' Three digits cannot fill this pattern, so at least one listed guardian is true.');
      } else if (record.orSource.kind === 'imp630') {
        const source = record.orSource;
        lines.splice(1, 0, 'Imp630 ' + source.patternId + ' · cells '
          + source.cells.map(cellName).join(', ') + ' · base digits ' + source.digits.join('')
          + ' · this published three-digit pattern is impossible, so at least one guardian is true.');
      } else if (record.orSource.kind?.startsWith('chromatic')) {
        const source = record.orSource;
        lines.splice(1, 0, 'Non-colourable cells ' + source.cells.map(cellName).join(', ')
          + ' · colours ' + source.digits.join('')
          + (source.alsNodes ? ' · backed by ' + source.alsNodes.length + ' ALS/DOF nodes' : '')
          + ' · at least one listed guardian must be true.');
      } else lines.splice(1, 0, 'The listed candidates cover every value of this exact-one variable.');
      if (record.forcedEndpoint != null)
        lines.push('Every OR alternative forces ' + atomName(record.forcedEndpoint)
          + ' · excludes ' + target + '.');
      if (record.branches) for (const branch of record.branches) {
        lines.push('Branch ' + atomName(branch.target) + ' → ' + group([branch.end].flat())
          + ' · ' + branch.steps.map(s => s.variable + ' → ' + group(s.right)).join(' → ')
          + (record.forcedEndpoint != null ? ' · shared endpoint' : ' · endpoint conflicts with ' + target));
        for (const step of branch.steps) lines.push('  ' + step.variable + ' · '
          + step.excluded.map(e => atomName(e.atom) + ' blocked by ' + e.by.map(atomName).join(' or ')).join(' · ')
          + ' · remaining ' + step.right.map(atomName).join(' or '));
      }
    }
    return { title: `${modes.find(([id]) => id === record.mode)?.[1]} · ${target} false`, lines,
      result: `${cellName(Math.floor(record.target / 10))}<>${record.target % 10}`
        + (record.forcedEndpoint == null ? '' : ' · forced ' + atomName(record.forcedEndpoint)) };
  }
  function drawingLinks(record) {
    const links = [];
    const point = a => ({ cell: Math.floor(a / 10), digit: a % 10 });
    const seen = new Set();
    function add(a, b, kind) {
      if (a === b) return;
      const key = [Math.min(a,b), Math.max(a,b), kind].join(':');
      if (seen.has(key)) return;
      seen.add(key); links.push({ from: point(a), to: point(b), kind });
    }
    if (record.branches) for (const branch of record.branches) {
      links.push(...drawingLinks({ target: branch.target, steps: branch.steps }));
      if (record.forcedEndpoint == null) for (const end of [branch.end].flat()) add(record.target, end, 'weak');
    }
    if (record.forcedEndpoint != null) add(record.target, record.forcedEndpoint, 'weak');
    for (const step of record.steps) {
      for (const a of step.linkedTo) for (const b of step.leftGroup || [step.left]) add(a, b, 'weak');
      for (const e of step.excluded) for (const a of e.by) add(a, e.atom, 'weak');
      // The remaining value is forced within this variable after the
      // recorded exclusions. The solid edge is conditional on those exclusions.
      if (step.orStep) continue; // An OR certificate need not be an exact-one link.
      if (step.leftGroup) {
        for (const a of step.leftGroup) for (const b of step.right) add(a, b, 'strong');
      } else if (step.right.length === 1) add(step.left, step.right[0], 'strong');
      else if (step.right.length > 1) for (const b of step.right) add(step.left, b, 'strong');
    }
    const last = record.steps.at(-1);
    if (last?.closesTarget) for (const a of last.right)
      add(a, record.target, 'weak');
    return links;
  }
  global.StormDokuMemory = { modes, find, describe, model, drawingLinks,
    getTridagonShapes, tridagonSources, chromaticSources, findOrk };
})(globalThis);
