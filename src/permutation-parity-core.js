/* Linked three-digit box triples. No uniqueness assumption is used. */
(function (global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};
  const digits = [1,2,3,4,5,6,7,8,9];
  function permutations(values) {
    return values.flatMap(a => values.filter(b => b !== a).map(b => {
      const c = values.find(v => v !== a && v !== b);
      const p = [a,b,c];
      const sign = app.permutationSign.sign(p);
      return { values: p, sign };
    }));
  }
  function groupsFor(grid, box, orientation, ds) {
    const br = Math.floor(box / 3) * 3, bc = (box % 3) * 3;
    const cells = Array.from({length:9}, (_, i) => (br + Math.floor(i / 3)) * 9 + bc + i % 3);
    const allowed = new Set(ds);
    const support = ds.map(d => cells.filter(c => grid[c].includes(d)));
    if (support.some(s => !s.length)) return [];
    const groups = [];
    for (let a=0;a<3;a++) for (let b=0;b<3;b++) for (let c=0;c<3;c++) {
      const offsets = [a,b,c];
      const chosen = offsets.map((v,i) => orientation === 'rows'
        ? (br+i)*9+bc+v : (br+v)*9+bc+i);
      if (chosen.some(cell => !grid[cell].some(d => allowed.has(d)))) continue;
      const set = new Set(chosen);
      const naked = chosen.every(cell => grid[cell].every(d => allowed.has(d)));
      const hidden = support.every(s => s.every(cell => set.has(cell)));
      if (!naked && !hidden) continue;
      const ps = permutations(ds).filter(p => p.values.every((d,i) => grid[chosen[i]].includes(d)));
      if (ps.length) groups.push({box, cells:chosen, permutations:ps});
    }
    return groups;
  }
  function find(grid, core, options = {}) {
    if (!Array.isArray(grid) || grid.length !== 81 || grid.some(v => !Array.isArray(v) || !v.length))
      return { records: [], incomplete: false };
    const records = [], seen = new Set(), maxChecks = options.maxChecks || 30000;
    const maxResults = options.maxResults || 150;
    let checks = 0, incomplete = false;
    const peers = Array.from({length:81}, (_, c) => new Set(core.peersOf(c)));
    function examine(groups, ds, orientation, band) {
      if (++checks > maxChecks || records.length >= maxResults) { incomplete = true; return; }
      const tuples = [];
      function visit(chosen, sign) {
        if (chosen.length === groups.length) { tuples.push(chosen.map(p => p.values)); return; }
        const g = groups[chosen.length];
        for (const p of g.permutations) {
          // Distinct boxes in a band/stack cannot repeat a digit in the same line.
          // Two permutations of three symbols with no equal position differ by a 3-cycle.
          if (sign && p.sign !== sign) continue;
          if (chosen.some(q => q.values.some((d,i) => d === p.values[i]))) continue;
          // Distinct permutations of three digits with no fixed point differ
          // by a 3-cycle, whose sign is +1.
          if (sign && app.permutationSign.compose(sign,p.sign)!==1) continue;
          visit([...chosen,p], p.sign);
        }
      }
      visit([], 0);
      if (!tuples.length) return;
      const cells = groups.flatMap(g => g.cells), cellSet = new Set(cells), eliminations = [];
      for (let cell=0;cell<81;cell++) {
        if (grid[cell].length < 2) continue;
        for (const digit of grid[cell]) {
          if (!ds.includes(digit)) continue;
          const gi = groups.findIndex(g => g.cells.includes(cell));
          const impossible = gi >= 0
            ? tuples.every(t => t[gi][groups[gi].cells.indexOf(cell)] !== digit)
            : tuples.every(t => groups.some((g,j) => g.cells.some((c,i) =>
                t[j][i] === digit && peers[cell].has(c))));
          if (impossible) eliminations.push({cell,digit});
        }
      }
      // Require a genuinely linked deduction, beyond each individual triple.
      const linked = eliminations.filter(({cell,digit}) => {
        const gi = groups.findIndex(g => g.cells.includes(cell));
        if (gi >= 0) return groups[gi].permutations.some(p => p.values[groups[gi].cells.indexOf(cell)] === digit);
        return !groups.some(g => g.permutations.every(p => g.cells.some((c,i) => p.values[i] === digit && peers[cell].has(c))));
      });
      if (!linked.length) return;
      // Every chosen cell is occupied by one of the selected digits in every
      // joint permutation, including hidden sets with extra pencilmarks.
      for (const cell of cells) for (const digit of grid[cell])
        if (!ds.includes(digit) && grid[cell].length > 1) linked.push({cell,digit});
      linked.sort((a,b)=>a.cell-b.cell || a.digit-b.digit);
      const key = linked.map(x => x.cell+':'+x.digit).join(',');
      if (seen.has(key)) return;
      seen.add(key);
      records.push({orientation, band, digits:ds, groups:groups.map(g => ({
        box:g.box, cells:g.cells, signs:[...new Set(g.permutations.map(p => p.sign))]
      })), tupleCount:tuples.length, eliminations:linked, cells});
    }
    for (const orientation of ['rows','columns']) for (let band=0;band<3;band++)
      for (let a=1;a<=7;a++) for (let b=a+1;b<=8;b++) for (let c=b+1;c<=9;c++) {
        const ds=[a,b,c];
        const boxes = orientation === 'rows' ? [band*3,band*3+1,band*3+2] : [band,band+3,band+6];
        const gs=boxes.map(box => groupsFor(grid,box,orientation,ds));
        for (let i=0;i<3;i++) for (let j=i+1;j<3;j++)
          for (const g of gs[i]) for (const h of gs[j]) {
            examine([g,h],ds,orientation,band);
            if (incomplete) return {records,incomplete,checks};
          }
        for (const g of gs[0]) for (const h of gs[1]) for (const k of gs[2]) {
          examine([g,h,k],ds,orientation,band);
          if (incomplete) return {records,incomplete,checks};
        }
      }
    return {records,incomplete,checks};
  }
  app.permutationParity = {find};
})(globalThis);
