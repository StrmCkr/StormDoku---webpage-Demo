/* Anti-GSP: a unique puzzle cannot have a symmetric clue set whose
   symmetry is incompatible with the Sudoku houses. */
(function installAntiSym(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};
  const digits = Array.from({ length: 9 }, (_, i) => i + 1);
  const cells = Array.from({ length: 81 }, (_, i) => i);
  const bit = d => 1 << (d - 1);
  const box = c => 3 * Math.floor(c / 27) + Math.floor((c % 9) / 3);
  const houses = [
    ...digits.map((_, r) => cells.filter(c => Math.floor(c / 9) === r)),
    ...digits.map((_, k) => cells.filter(c => c % 9 === k)),
    ...digits.map((_, b) => cells.filter(c => box(c) === b)),
  ];
  const houseName = h => h < 9 ? 'r' + (h + 1) : h < 18 ? 'c' + (h - 8) : 'b' + (h - 17);
  const cellName = c => 'r' + (Math.floor(c / 9) + 1) + 'c' + (c % 9 + 1);
  function* involutions(partial) {
    const m = [...partial];
    function* visit() {
      const a = digits.find(d => !m[d]);
      if (!a) { yield [...m]; return; }
      for (const b of digits) {
        if (m[b]) continue;
        m[a] = b; m[b] = a;
        yield* visit();
        m[a] = 0; m[b] = 0;
      }
    }
    yield* visit();
  }
  function symmetricClues(givens, p, m) {
    return cells.every(c => (givens[c] ? m[givens[c]] : 0) === (givens[p[c]] || 0));
  }
  function restoredClues(givens, p, m, target, digit) {
    const copy = [...givens]; copy[target] = digit;
    return symmetricClues(copy, p, m);
  }
  // Each orbit has a variable whose options assign all its cells. House
  // matching removes options without an all-different completion.
  function impossible(p, m, givens) {
    const orbitOf = new Array(81), orbits = [], domains = [];
    for (const c of cells) {
      if (orbitOf[c] !== undefined) continue;
      const other = p[c];
      if (p[other] !== c) return null;
      const orbit = other === c ? [c] : [c, other];
      const id = orbits.length;
      orbit.forEach(x => { orbitOf[x] = id; });
      orbits.push(orbit);
      domains.push(digits.map(d => orbit.length === 1 ? [d] : [d, m[d]])
        .filter((values, i) => (orbit.length !== 1 || m[digits[i]] === digits[i])
          && values.every((d, j) => !givens[orbit[j]] || givens[orbit[j]] === d)));
      if (!domains[id].length) return { kind: 'orbit', cells: orbit, reason: 'No mapped digit fits the fixed cell or clues.' };
    }
    const trace = [];
    let changed = true;
    while (changed) {
      changed = false;
      for (let h = 0; h < houses.length; h++) {
        const ids = [...new Set(houses[h].map(c => orbitOf[c]))];
        const options = ids.map(id => domains[id].map((values, index) => {
          const inHouse = orbits[id].flatMap((c, j) => houses[h].includes(c) ? [values[j]] : []);
          const mask = inHouse.reduce((v, d) => v | bit(d), 0);
          return { index, mask, valid: new Set(inHouse).size === inHouse.length };
        }).filter(o => o.valid));
        const memo = new Map();
        function finish(i, used) {
          if (i === ids.length) return true;
          const key = i * 512 + used;
          if (!memo.has(key)) memo.set(key, options[i].some(o => !(o.mask & used) && finish(i + 1, used | o.mask)));
          return memo.get(key);
        }
        if (!finish(0, 0)) return { kind: 'house', house: houseName(h), cells: houses[h], trace,
          reason: houseName(h) + ' has no all-different assignment under the mapping.' };
        let prefixes = new Set([0]);
        for (let i = 0; i < ids.length; i++) {
          const next = new Set(), supported = new Set();
          for (const o of options[i]) for (const used of prefixes) {
            if (!(o.mask & used) && finish(i + 1, used | o.mask)) {
              supported.add(o.index); next.add(used | o.mask);
            }
          }
          const id = ids[i], kept = domains[id].filter((_, j) => supported.has(j));
          if (kept.length !== domains[id].length) {
            trace.push({ house: houseName(h), cells: orbits[id], kept });
            domains[id] = kept; changed = true;
          }
          prefixes = next;
        }
      }
    }
    return null;
  }
  function find(givens, grid, candidates, core, variants = {}, { onProgress, discoverySolution = null } = {}) {
    if (Object.entries(variants).some(([k, v]) => v && k !== 'sukaku') || variants.sukaku)
      return { results: [], unsupported: true };
    if (!givens.some(Boolean) || grid.every(Boolean)) return { results: [] };
    if (core.countSolutionsDlx(givens, 2) !== 1) return { results: [], requiresUnique: true };
    if (discoverySolution && (!app.toyMath.isCompleteSolution(discoverySolution)
      || core.solveDlx(givens, 2).solution?.some((d, c) => d !== discoverySolution[c])))
      return { results: [], invalidMappingSource: true };
    const maps = app.toyMath.cachedMiniLexLayoutMaps().rowMaps;
    const inv = a => a.every((v, i) => a[v] === i);
    const involutive = maps.filter(inv);
    const clues = cells.filter(c => givens[c]);
    const results = [], seen = new Set(), moves = new Set();
    let checked = 0;
    function inspect(rowMap, colMap, transposed) {
      if ((++checked % 50000) === 0) onProgress?.({ stage: 'Anti Sym mappings', checked });
      const target = c => app.toyMath.structuralTargetCell(Math.floor(c / 9), c % 9, rowMap, colMap, transposed);
      const missing = [];
      const m = new Array(10).fill(0);
      for (const c of clues) {
        const t = target(c), a = givens[c], b = givens[t];
        if (target(t) !== c) return;
        if (!b) {
          missing.push({ source: c, cell: t, digit: a });
          if (missing.length > 2) return;
          continue;
        }
        if ((m[a] && m[a] !== b) || (m[b] && m[b] !== a)) return;
        m[a] = b; m[b] = a;
      }
      if (!missing.length || missing.some(x => grid[x.cell])) return;
      function complete(index, partial, additions) {
        if (index < missing.length) {
          const item = missing[index], a = item.digit;
          for (const d of candidates[item.cell] || []) {
            if ((partial[a] && partial[a] !== d) || (partial[d] && partial[d] !== a)) continue;
            const next = [...partial]; next[a] = d; next[d] = a;
            complete(index + 1, next, [...additions, { cell: item.cell, digit: d }]);
          }
          return;
        }
        const p = app.toyMath.structuralPermutation(rowMap, colMap, transposed);
        const restored = [...givens];
        for (const a of additions) restored[a.cell] = a.digit;
        for (const mapping of involutions(partial)) {
          if (discoverySolution && !cells.every(c => mapping[discoverySolution[c]] === discoverySolution[p[c]])) continue;
          if (!symmetricClues(restored, p, mapping)) continue;
          const key = JSON.stringify([additions, p, mapping]);
          if (seen.has(key)) continue;
          seen.add(key);
          const proof = impossible(p, mapping, restored);
          if (!proof) continue;
          if (additions.length === 1) {
            const move = additions[0].cell + ':' + additions[0].digit;
            if (moves.has(move)) continue;
            moves.add(move);
            results.push({ source: missing[0].source, ...additions[0], mapping, permutation: p, proof,
              name: 'Anti Sym', eliminations: additions });
          } else {
            // A forbidden pair gives a weak link. A house lock can turn
            // that link into direct eliminations.
            const [a, b] = additions;
            const elim = [];
            let lockHouse = null;
            if (a.digit !== b.digit) for (let h = 0; h < houses.length; h++) {
              const house = houses[h];
              if (!house.includes(a.cell) || !house.includes(b.cell)) continue;
              const pair = [a.digit, b.digit];
              const seats = house.filter(c => (grid[c] ? [grid[c]] : candidates[c] || []).some(d => pair.includes(d)));
              if (seats.length !== 2 || !seats.includes(a.cell) || !seats.includes(b.cell)) continue;
              if (!(candidates[a.cell] || []).includes(b.digit) || !(candidates[b.cell] || []).includes(a.digit)) continue;
              elim.push(a, b); lockHouse = houseName(h); break;
            }
            if (!elim.length) continue;
            const move = elim.map(x => x.cell + ':' + x.digit).sort().join(',');
            if (moves.has(move)) continue;
            moves.add(move);
            results.push({ source: missing[0].source, ...a, mapping, permutation: p, proof,
              name: 'Anti Sym', weakLink: additions, eliminations: elim,
              sources: missing.map(x => x.source), lockHouse });
          }
        }
      }
      complete(0, m, []);
    }
    for (const r of involutive) for (const c of involutive) inspect(r, c, false);
    for (const r of maps) {
      const c = new Array(9);
      r.forEach((v, i) => { c[v] = i; });
      inspect(r, c, true);
    }
    return { results };
  }
  function describe(r) {
    const pairs = digits.filter(d => r.mapping[d] > d).map(d => d + '↔' + r.mapping[d]);
    const fixed = digits.filter(d => r.mapping[d] === d);
    const mapping = [...pairs, ...fixed.map(d => d + '↔' + d)].join(' ');
    const trace = (r.proof.trace || []).map(t => t.house + ' restricts '
      + t.cells.map(cellName).join('/') + ' to ' + t.kept.map(v => v.join('')).join('/'));
    const reason = [...trace, r.proof.reason].join('; ');
    if (r.weakLink) return 'Anti Sym: ' + r.weakLink.map(x => '(' + x.digit + ')' + cellName(x.cell)).join(' NAND ')
      + '; ' + mapping + '; restored symmetry impossible. ' + reason + (r.lockHouse ? ' Both digits are locked in ' + r.lockHouse + '.' : '') + ' => ' + r.eliminations.map(x => cellName(x.cell) + '<>' + x.digit).join(', ');
    return 'Anti Sym: ' + cellName(r.source) + '=' + r.mapping[r.digit] + ' ↔ ' + cellName(r.cell)
      + '; ' + mapping
      + '; restored symmetry impossible. ' + reason + ' => ' + cellName(r.cell) + '<>' + r.digit;
  }
  function step(r, candidates, grid) {
    const items = r.eliminations.filter(x => !grid[x.cell] && candidates[x.cell]?.includes(x.digit));
    const proofCells = [...(r.proof.cells || []), ...(r.proof.trace || []).flatMap(t => t.cells)];
    return { tech: 'anti-sym', name: 'Anti Sym', desc: describe(r), at: [...(r.sources || [r.source]), ...r.eliminations.map(x => x.cell), r.cell],
      antiSymRecord: r, symmetryApplicable: true,
      symmetryPreview: {
        cells: [...new Set([...(r.sources || [r.source]), ...proofCells, ...items.map(x => x.cell)])],
        order: [], removed: items,
        retained: [...new Set([...(r.sources || [r.source]), ...proofCells])]
          .flatMap(c => (candidates[c] || []).map(d => c + ':' + d))
          .filter(atom => !items.some(x => atom === x.cell + ':' + x.digit)),
        placed: [], chains: [],
      }, elim: { items } };
  }
  app.antiSym = { find, impossible, restoredClues, symmetricClues, describe, step };
})(typeof window !== 'undefined' ? window : globalThis);
