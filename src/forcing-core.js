/* Bounded forcing searches. Every deduction is derived from live candidates. */
(function installForcing(global) {
  const modes = Object.freeze([
    ['forcing-chain', 'Forcing Chain'], ['dynamic-forcing-chain', 'Dynamic Forcing Chain'],
    ['forcing-net', 'Forcing Net'], ['dynamic-forcing-net', 'Dynamic Forcing Net'],
    ['nishio', 'Nishio'], ['bowmans-bingo', "Bowman’s Bingo"],
  ]);

  function find(mode, candidates, core, fixedGrid = Array(81).fill(0), limits = {}) {
    const index = modes.findIndex(([key]) => key === mode);
    if (index < 0) return null;
    if (mode === 'nishio' || mode === 'bowmans-bingo')
      return findContradiction(mode, candidates, core, fixedGrid, limits);
    const dynamic = index === 1 || index === 3;
    const net = index >= 2;
    const groups = [];
    const groupNames = [];
    const atoms = Array.from({ length: 810 }, () => null);
    const key = (cell, digit) => cell * 10 + digit;
    for (let cell = 0; cell < 81; cell++) {
      const group = (candidates[cell] || []).map(d => key(cell, d));
      for (const atom of group) atoms[atom] = { cell, digit: atom % 10 };
      if (group.length) { groups.push(group); groupNames.push(`r${Math.floor(cell / 9) + 1}c${cell % 9 + 1}`); }
    }
    for (const [unitIndex, unit] of core.UNITS.entries()) for (let d = 1; d <= 9; d++) {
      if (unit.some(c => fixedGrid[c] === d)) continue;
      const group = unit.map(c => key(c, d)).filter(a => atoms[a]);
      if (!group.length) return null;
      groups.push(group);
      groupNames.push(`${d} in ${core.variantUnitName?.(unitIndex) || (unitIndex < 9 ? `r${unitIndex + 1}` : unitIndex < 18 ? `c${unitIndex - 8}` : `b${unitIndex - 17}`)}`);
    }
    const membership = Array.from({ length: 810 }, () => []);
    groups.forEach((g, i) => g.forEach(a => membership[a].push(i)));
    const weak = Array.from({ length: 810 }, () => []);
    const strong = Array.from({ length: 810 }, () => []);
    for (let a = 0; a < 810; a++) if (atoms[a]) {
      weak[a] = [...new Set(membership[a].flatMap(i => groups[i]).filter(b => b !== a))];
      strong[a] = [...new Set(membership[a].filter(i => groups[i].length === 2)
        .flatMap(i => groups[i]).filter(b => b !== a))];
    }
    const maxDepth = Math.max(1, Math.min(200, Math.round(Number(limits.maxDepth) || 40)));
    function propagate(seed) {
      const state = new Int8Array(810);
      const queue = [];
      const proof = [];
      const depths = new Uint16Array(810);
      let depthLimited = false;
      let conflict = false;
      let conflictParents = [];
      let conflictEdge = null;
      function put(a, value, parents, rule, groupId = null) {
        const depth = parents.length ? 1 + Math.max(...parents.map(p => depths[p])) : 0;
        if (depth > maxDepth) { depthLimited = true; return; }
        if (state[a] === -value) {
          conflict = true;
          conflictParents = [a, ...parents];
          conflictEdge = { parents, atom: a, value, rule, groupId };
          return;
        }
        if (state[a]) return;
        state[a] = value;
        depths[a] = depth;
        queue.push(a);
        proof.push({ atom: a, value, parents, rule, groupId });
      }
      put(seed, 1, [], 'assumption');
      for (let i = 0; i < queue.length && !conflict; i++) {
        const a = queue[i];
        if (state[a] === 1) {
          for (const b of weak[a]) put(b, -1, [a], 'weak link', membership[a].find(i => groups[i].includes(b)) ?? null);
        } else {
          for (const b of strong[a]) put(b, 1, [a], 'strong link', membership[a].find(i => groups[i].length === 2 && groups[i].includes(b)) ?? null);
          if (dynamic) for (const gi of membership[a]) {
            const group = groups[gi];
            if (group.some(b => state[b] === 1)) continue;
            const left = group.filter(b => state[b] !== -1);
            if (!left.length) { conflict = true; conflictParents = [...group]; conflictEdge = { parents: [...group], atom: null, value: null, rule: 'empty candidate group', groupId: gi }; break; }
            if (left.length === 1) put(left[0], 1, group.filter(b => b !== left[0]), 'remaining candidate', gi);
          }
        }
      }
      return { state, proof, conflict, conflictParents, conflictEdge, depthLimited };
    }
    const seeds = groups.filter(g => net ? g.length >= 3 && g.length <= 4 : g.length === 2);
    const seen = new Set();
    const maxSeeds = limits.maxSeeds || 250;
    let tried = 0;
    const results = [];
    const resultKeys = new Set();
    for (const group of seeds) {
      const signature = [...group].sort((a, b) => a - b).join(',');
      if (seen.has(signature)) continue;
      seen.add(signature);
      if (++tried > maxSeeds) break;
      const branches = group.map(seed => ({ seed, ...propagate(seed) }));
      const live = branches.filter(b => !b.conflict);
      if (!live.length) continue;
      const eliminations = [];
      const add = a => {
        if (atoms[a] && !eliminations.some(e => e.cell === atoms[a].cell && e.digit === atoms[a].digit)) {
          eliminations.push(atoms[a]);
        }
      };
      for (const branch of branches) if (branch.conflict) add(branch.seed);
      for (let a = 0; a < 810; a++) if (atoms[a]) {
        if (live.every(b => b.state[a] === -1)) add(a);
        if (live.every(b => b.state[a] === 1)) {
          for (const other of groups.find(g => g.includes(a) && g.every(b => atoms[b].cell === atoms[a].cell)) || []) {
            if (other !== a) add(other);
          }
        }
      }
      if (eliminations.length) {
        const record = { mode, name: modes[index][1], eliminations,
        seedGroupName: groupNames[groups.indexOf(group)],
        branches: branches.map(({ seed, proof, conflict, conflictParents, conflictEdge, state }) => ({
          assumption: atoms[seed], proof, conflict, conflictParents, conflictEdge,
          witnesses: eliminations.map(e => {
            const target = key(e.cell, e.digit);
            if (state[target] === -1) return { target, witness: target };
            const placed = (candidates[e.cell] || []).map(d => key(e.cell, d)).find(a => a !== target && state[a] === 1);
            return placed === undefined ? null : { target, witness: placed };
          }).filter(Boolean),
          conclusions: eliminations.map(e => key(e.cell, e.digit)),
        })),
        cells: [...new Set(branches.flatMap(b => b.proof.map(p => atoms[p.atom].cell)))],
        groupNames };
        if (!limits.collectAll) return record;
        const signature = eliminations.map(e => key(e.cell, e.digit)).sort((a,b) => a-b).join(',')
          + '|' + signatureForGroup(group);
        if (!resultKeys.has(signature)) {
          resultKeys.add(signature);
          results.push(record);
          if (results.length >= (limits.maxResults || 30)) break;
        }
      }
    }
    return limits.collectAll ? results : null;
  }
  // Single-assumption proofs. Nishio tracks only the assumed digit.
  // Bowman's Bingo follows all cell and house singles under the assumption.
  function findContradiction(mode, candidates, core, grid, limits) {
    const singleDigit = mode === 'nishio';
    const key = (c,d) => c * 10 + d;
    const atoms = Array.from({length:810}, () => null);
    const all = [];
    for (let c=0;c<81;c++) if (!grid?.[c]) for (const d of candidates[c] || []) {
      const a=key(c,d); atoms[a]={cell:c,digit:d}; all.push(a);
    }
    const groups=[], groupNames=[];
    function addGroup(values,name) { groups.push(values); groupNames.push(name); }
    if (!singleDigit) for (let c=0;c<81;c++) {
      const values=(candidates[c] || []).map(d=>key(c,d)).filter(a=>atoms[a]);
      if (values.length) addGroup(values, `r${Math.floor(c/9)+1}c${c%9+1}`);
    }
    for (const [i,unit] of core.UNITS.entries()) for (let d=1;d<=9;d++) {
      if (unit.some(c=>grid?.[c]===d)) continue;
      const values=unit.map(c=>key(c,d)).filter(a=>atoms[a]);
      addGroup(values, `${d} in ${core.variantUnitName?.(i) || (i<9?'r'+(i+1):i<18?'c'+(i-8):'b'+(i-17))}`);
    }
    const membership=Array.from({length:810},()=>[]);
    groups.forEach((g,i)=>g.forEach(a=>membership[a].push(i)));
    const maxDepth=Math.max(1,Math.min(200,Math.round(Number(limits.maxDepth)||40)));
    const maxSeeds=Math.max(1,Number(limits.maxSeeds)||250);
    const results=[];
    for (const seed of all.slice(0,maxSeeds)) {
      const digit=seed%10;
      const relevant=a=>!singleDigit || a%10===digit;
      const empty=groups.findIndex(g=>!g.length); // An already inconsistent board has no new proof.
      if (empty>=0) return limits.collectAll ? [] : null;
      const state=new Int8Array(810), depth=new Uint16Array(810), queue=[], proof=[];
      let conflict=false, conflictParents=[], conflictEdge=null, limited=false;
      function put(a,value,parents,rule,groupId=null) {
        const next=parents.length?1+Math.max(...parents.map(p=>depth[p])):0;
        if (next>maxDepth) { limited=true; return; }
        if (state[a]===-value) {
          conflict=true; conflictParents=[a,...parents];
          conflictEdge={parents,atom:a,value,rule,groupId}; return;
        }
        if (state[a]) return;
        state[a]=value; depth[a]=next; queue.push(a);
        proof.push({atom:a,value,parents,rule,groupId});
      }
      put(seed,1,[],'assumption');
      // Initial singles also belong to the proof, including their house.
      for (let i=0;i<groups.length && !conflict;i++) {
        const g=groups[i];
        if (g.length===1 && relevant(g[0])) put(g[0],1,[],'remaining candidate',i);
      }
      for (let h=0;h<queue.length && !conflict;h++) {
        const a=queue[h], {cell,digit:d}=atoms[a];
        if (state[a]===1) {
          const peers=new Set(core.peersOf(cell));
          for (const b of all) if (b!==a && relevant(b)
            && (atoms[b].cell===cell || (atoms[b].digit===d && peers.has(atoms[b].cell)))) {
            const gi=membership[a].find(i=>groups[i].includes(b)) ?? null;
            put(b,-1,[a],'weak link',gi);
            if (conflict) break;
          }
        } else for (const gi of membership[a]) {
          const g=groups[gi];
          if (g.some(b=>state[b]===1)) continue;
          const left=g.filter(b=>state[b]!==-1);
          if (!left.length) {
            conflict=true; conflictParents=[...g];
            conflictEdge={parents:[...g],atom:null,value:null,rule:'empty candidate group',groupId:gi}; break;
          }
          if (left.length===1) put(left[0],1,g.filter(b=>b!==left[0]),'remaining candidate',gi);
          if (conflict) break;
        }
      }
      if (!conflict || limited) continue;
      const record={mode,name:modes.find(m=>m[0]===mode)[1],eliminations:[atoms[seed]],
        seedGroupName: singleDigit ? `Digit ${digit} · single-digit contradiction` : 'Single-assumption contradiction',
        branches:[{assumption:atoms[seed],proof,conflict,conflictParents,conflictEdge,witnesses:[],conclusions:[seed]}],
        cells:[...new Set(proof.map(p=>atoms[p.atom].cell))],groupNames};
      if (!limits.collectAll) return record;
      results.push(record);
      if (results.length >= (limits.maxResults || 30)) break;
    }
    return limits.collectAll ? results : null;
  }
  function signatureForGroup(group) { return [...group].sort((a,b) => a-b).join(','); }
  function findAll(mode, candidates, core, grid, limits = {}) {
    return find(mode, candidates, core, grid, { ...limits, collectAll: true }) || [];
  }
  function drawingLinks(record, selectedBranch = null, selectedAtom = null) {
    const links = [], seen = new Set();
    for (const [branchIndex, branch] of (record?.branches || []).entries()) {
      if (Number.isInteger(selectedBranch) && selectedBranch !== branchIndex) continue;
      const byAtom = new Map(branch.proof.map(p => [p.atom, p]));
      const roots = branch.conflict ? branch.conflictParents : (branch.witnesses || []).filter(w => selectedAtom == null || w.target === selectedAtom).map(w => w.witness);
      const visited = new Set();
      function visit(atom) {
        if (visited.has(atom)) return;
        visited.add(atom);
        const node = byAtom.get(atom);
        if (!node) return;
        for (const parent of node.parents) {
          visit(parent);
          const from = byAtom.get(parent);
          if (!from) continue;
          const key = `${branchIndex}:${parent}:${atom}:${node.rule}`;
          if (seen.has(key)) continue;
          seen.add(key);
          links.push({ from: { cell: Math.floor(parent / 10), digit: parent % 10 },
            to: { cell: Math.floor(atom / 10), digit: atom % 10 },
            kind: node.rule === 'weak link' ? 'weak' : 'strong',
            joint: node.parents.length > 1, branchIndex });
        }
      }
      for (const atom of roots || []) visit(atom);
      if (branch.conflictEdge && branch.conflictEdge.atom != null) {
        const { parents, atom, rule } = branch.conflictEdge;
        for (const parent of parents) {
          const key = `${branchIndex}:${parent}:${atom}:${rule}`;
          if (seen.has(key)) continue;
          seen.add(key);
          links.push({ from: { cell: Math.floor(parent / 10), digit: parent % 10 },
            to: { cell: Math.floor(atom / 10), digit: atom % 10 },
            kind: rule === 'weak link' ? 'weak' : 'strong', joint: parents.length > 1, branchIndex });
        }
      }
    }
    return links;
  }
  function branchProof(record, index, selectedAtom = null) {
    const branch = record?.branches?.[index];
    if (!branch) return [];
    const nodes = new Map(branch.proof.map(p => [p.atom, p]));
    const visited = new Set(), ordered = [];
    function visit(atom) {
      if (visited.has(atom)) return;
      visited.add(atom);
      const node = nodes.get(atom);
      if (!node) return;
      for (const parent of node.parents) visit(parent);
      ordered.push(node);
    }
    for (const root of branch.conflict ? branch.conflictParents : (branch.witnesses || []).filter(w => selectedAtom == null || w.target === selectedAtom).map(w => w.witness)) visit(root);
    if (branch.conflictEdge) for (const parent of branch.conflictEdge.parents) visit(parent);
    return ordered;
  }
  function describeBranch(record, index, target = null) {
    const branch = record?.branches?.[index];
    if (!branch) return null;
    const show = a => `(${a % 10})r${Math.floor(a / 90) + 1}c${Math.floor(a / 10) % 9 + 1}`;
    const signed = (a, value) => `${show(a)} ${value === 1 ? 'true' : 'false'}`;
    const groupName = id => record.groupNames?.[id] || 'candidate group';
    const nodes = branchProof(record, index, target);
    const numbers = new Map(nodes.map((node, i) => [node.atom, i + 1]));
    const lines = nodes.map((node, i) => ({
      atom: node.atom, number: i + 1,
      text: node.rule === 'assumption' ? `Assume ${signed(node.atom, 1)}`
        : `${node.parents.map(a => '#' + numbers.get(a) + ' ' + signed(a, node.value === -1 ? 1 : -1)).join(' + ')} → ${signed(node.atom, node.value)} · ${groupName(node.groupId)} · ${node.rule}`,
    }));
    const edge = branch.conflict ? branch.conflictEdge : null;
    const witness = branch.witnesses?.find(w => w.target === target);
    const end = branch.conflict ? `Contradiction${edge?.atom != null ? ' at ' + show(edge.atom) : ''}. The assumption is false.`
      : witness ? `${show(witness.target)} is false${witness.witness !== witness.target ? ' because ' + show(witness.witness) + ' is true' : ''}.`
        : 'Select an elimination to see its proof.';
    // A chain has a single predecessor at every step. Verify the actual
    // dependencies, so a multi-parent deduction is never flattened into a chain.
    const linear = nodes.length > 0 && nodes[0].rule === 'assumption'
      && nodes.slice(1).every((node, i) => node.parents.length === 1 && node.parents[0] === nodes[i].atom)
      && (!edge || (edge.atom != null && edge.parents.length === 1
        && edge.parents[0] === nodes.at(-1).atom && numbers.has(edge.atom)));
    const chain = linear ? nodes.map(node => signed(node.atom, node.value)).join(' → ')
      + (edge ? ' → contradiction' : '') : null;
    if (edge) {
      const parents = edge.parents.map(a => '#' + numbers.get(a) + ' ' + show(a)).join(' + ');
      lines.push({ number: lines.length + 1, atom: edge.atom,
        text: `${parents} → ${edge.atom == null ? 'empty ' + groupName(edge.groupId) : signed(edge.atom, edge.value)} · ${edge.rule} (conflict)` });
    }
    return { lines, end, chain, linear };
  }
  function describeCase(record) {
    const show = x => `(${x.digit})r${Math.floor(x.cell / 9) + 1}c${x.cell % 9 + 1}`;
    if (record.mode === 'nishio' || record.mode === 'bowmans-bingo')
      return `Assume ${show(record.branches[0].assumption)} is true and follow ${record.mode === 'nishio' ? 'that digit only' : 'all candidates'} to a contradiction.`;
    const alternatives = record.branches.map(b => show(b.assumption));
    const house = record.seedGroupName || 'candidate group';
    return `Exactly one of ${alternatives.join(' / ')} is true in ${house}.`;
  }
  global.StormDokuForcing = { modes, find, findAll, drawingLinks, branchProof, describeBranch, describeCase };
})(globalThis);
