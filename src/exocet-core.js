/* Exocet counting proofs, following David P Bird's Compendium documents 2, 9 and 14.
 * The optional incompatible-base-pair extension assumes uniqueness explicitly.
 * No solution lookup, uniqueness oracle, or general Sudoku search is used here. */
(function installExocet(global) {
  const core = global.StormDoku;
  const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const row = cell => Math.floor(cell / 9);
  const col = cell => cell % 9;
  const box = cell => Math.floor(row(cell) / 3) * 3 + Math.floor(col(cell) / 3);
  const bits = values => values.reduce((mask, digit) => mask | (1 << digit), 0);
  const atoms = items => [...new Map(items.map(item => [item.cell + ':' + item.digit, item])).values()];
  function placementsFromRemovals(domains, grid, eliminations) {
    const removed = new Map();
    for (const { cell, digit } of eliminations) {
      removed.set(cell, (removed.get(cell) || 0) | (1 << digit));
    }
    const placements = [];
    for (const [cell, mask] of removed) {
      const remaining = domains[cell].filter(digit => !(mask & (1 << digit)));
      if (!grid[cell] && remaining.length === 1) placements.push({ cell, digit: remaining[0] });
    }
    return placements;
  }
  function classify(family, extension = null, auxiliary = []) {
    return { family, extension, auxiliary: [...new Set(auxiliary)].sort() };
  }

  function coverHouses(cells) {
    if (!cells.length) return [];
    const houses = Array.from({ length: 18 }, (_, sector) => sector);
    const contains = (sector, cell) => sector < 9 ? row(cell) === sector : col(cell) === sector - 9;
    for (const a of houses) if (cells.every(cell => contains(a, cell))) return [a];
    for (const a of houses) for (const b of houses.slice(a + 1)) {
      if (cells.every(cell => contains(a, cell) || contains(b, cell))) return [a, b];
    }
    return null;
  }

  function createContext(candidateGrid, grid, options = {}) {
    const domains = grid.map((digit, cell) => digit ? [digit] : [...candidateGrid[cell]]);
    const peers = grid.map((_, cell) => new Set(core.peersOf(cell)));
    const cache = new Map();
    const rejectedHouses = new Set();
    const distinct = (a, b) => a.cell === b.cell ? a.digit === b.digit : a.digit !== b.digit || !peers[a.cell].has(b.cell);
    function feasible(items) {
      const truths = atoms(items);
      if (truths.some((item, index) => !domains[item.cell].includes(item.digit)
        || truths.slice(0, index).some(other => !distinct(item, other)))) return false;
      const fixed = new Map(truths.map(item => [item.cell, item.digit]));
      const masks = domains.map((values, cell) => fixed.has(cell) ? 1 << fixed.get(cell)
        : bits(values.filter(digit => !truths.some(item => item.digit === digit && peers[cell].has(item.cell)))));
      if (masks.some(mask => !mask)) return false;
      for (const [sector, house] of core.UNITS.entries()) {
        const local = house.map(cell => masks[cell]).sort((a, b) => popcount(a) - popcount(b));
        const key = sector + ':' + local.join(',');
        let valid = options.disableFeasibleCache ? undefined : cache.get(key);
        if (valid === undefined) {
          const failed = new Set();
          const visit = (index, used) => {
            if (index === local.length) return true;
            const memo = index * 1024 + used;
            if (failed.has(memo)) return false;
            let choices = local[index] & ~used;
            while (choices) {
              const bit = choices & -choices; choices ^= bit;
              if (visit(index + 1, used | bit)) return true;
            }
            failed.add(memo); return false;
          };
          valid = visit(0, 0);
          if (!options.disableFeasibleCache) {
            if (cache.size > 60000) cache.clear();
            cache.set(key, valid);
          }
        }
        if (!valid) { rejectedHouses.add(sector); return false; }
      }
      return true;
    }
    return { domains, peers, feasible, distinct, options, rejectedHouses,
      pomCatalogue: null,
      digitTemplateCache: new Map(), coverSupportCache: new Map() };
  }
  function popcount(mask) { let count = 0; while (mask) { mask &= mask - 1; count++; } return count; }

  // A one-digit template covers every row, column and box exactly once.
  // It is not a completed Sudoku grid or a multi-digit solution search.
  function digitTemplates(ctx, digit) {
    if (ctx.digitTemplateCache.has(digit)) return ctx.digitTemplateCache.get(digit);
    const fixed = ctx.domains.flatMap((values, cell) => values.length === 1 && values[0] === digit ? [cell] : []);
    // POM owns the variant-aware catalogue. Filter it against this search's
    // pencilmarks once per digit, retaining the existing incomplete sentinel.
    if (typeof core.pomTemplates !== 'function') {
      throw new Error('POM template catalogue must load before Exocet.');
    }
    if (!ctx.pomCatalogue) ctx.pomCatalogue = core.pomTemplates();
    const allowed = ctx.domains.map(values => values.includes(digit));
    const templates = [];
    let complete = true, inspected = 0;
    for (const template of ctx.pomCatalogue) {
      if (ctx.options.maxTemplateNodes && ++inspected > ctx.options.maxTemplateNodes) {
        complete = false; break;
      }
      const cells = template.cells;
      if (!cells.every(cell => allowed[cell]) || !fixed.every(cell => cells.includes(cell))) continue;
      templates.push(cells);
      if (templates.length > (ctx.options.maxDigitTemplates || 50000)) {
        complete = false; break;
      }
    }
    const result = complete ? templates : null;
    ctx.digitTemplateCache.set(digit, result);
    return result;
  }

  function baseTargetTemplatesCover(allTemplates, base, targets) {
    if (!allTemplates?.length) return false;
    const baseSet = new Set(base), targetSet = new Set(targets);
    const baseTemplates = allTemplates.filter(template => template.some(cell => baseSet.has(cell)));
    return baseTemplates.length > 0 && baseTemplates.every(template => {
      const inBase = template.some(cell => baseSet.has(cell));
      const inTarget = template.some(cell => targetSet.has(cell));
      return !inBase || inTarget;
    });
  }

  // The same conditional one-digit test is used for singles, mirrors and
  // simultaneous double assignments. An exhausted budget is not a false result.
  function conditionalTemplates(ctx, truths, digits, budget, collect = true) {
    const support = [];
    for (const digit of digits) {
      const templates = digitTemplates(ctx, digit);
      if (templates === null) return { complete: false };
      const required = truths.filter(item => item.digit === digit).map(item => item.cell);
      const forbidden = new Set(truths.filter(item => item.digit !== digit).map(item => item.cell));
      const cells = new Set();
      let compatible = false;
      for (const template of templates) {
        if (++budget.checks > budget.limit) return { complete: false };
        if (required.some(cell => !template.includes(cell)) || template.some(cell => forbidden.has(cell))) continue;
        compatible = true;
        if (!collect) break;
        for (const cell of template) cells.add(cell);
      }
      if (!compatible) return { complete: true, valid: false, support: [] };
      for (const cell of cells) support.push({ cell, digit });
    }
    return { complete: true, valid: true, support };
  }

  function crossTemplates(ctx, geometry, digit, baseCell) {
    const options = geometry.crossLines.map(line => core.UNITS[line].filter(cell => ctx.domains[cell].includes(digit)
      && !ctx.peers[baseCell].has(cell)));
    const templates = [];
    // Crossline templates are normally three houses (18 cells), but the
    // extended Exocet geometry may use four houses (24 cells).  Walk the
    // selected seats recursively so both forms use the same non-peer test.
    const selected = [];
    const visit = index => {
      if (index === options.length) {
        templates.push(selected.map(cell => ({ cell, digit })));
        return;
      }
      for (const cell of options[index]) {
        if (selected.some(other => other === cell || ctx.peers[other].has(cell))) continue;
        selected.push(cell); visit(index + 1); selected.pop();
      }
    };
    if (options.length) visit(0);
    return templates;
  }

  // A selected cell can cover more than one intersecting cross-house. Walk
  // actual candidate placements, reusing that cell rather than counting two
  // independent truths at a row/column intersection.
  function crossHouseAssignments(ctx, options, digit, limit = 20000) {
    const selected = [], seen = new Set(), assignments = [];
    let states = 0, complete = true;
    function visit(index) {
      if (++states > limit) { complete = false; return; }
      if (index === options.length) {
        const cells = [...selected].sort((a,b) => a-b), key = cells.join(',');
        if (!seen.has(key)) { seen.add(key); assignments.push(cells.map(cell => ({cell,digit}))); }
        return;
      }
      for (const cell of options[index]) {
        if (selected.includes(cell)) visit(index+1);
        else if (!selected.some(source => ctx.peers[cell].has(source))) {
          selected.push(cell); visit(index+1); selected.pop();
        }
        if (!complete) return;
      }
    }
    visit(0);
    return {assignments,complete,states};
  }

  function condition4Failures(ctx,geometry) {
    const {base,targets,digits,transpose}=geometry;
    const r=cell=>transpose?col(cell):row(cell),c=cell=>transpose?row(cell):col(cell);
    if(targets.every(cell=>r(cell)===r(targets[0]))&&geometry.relaxedCompanions?.length)return [];
    const at=(row,column)=>transpose?column*9+row:row*9+column;
    const proofs=[],cache=new Map();let checks=0,complete=true;
    function matches(house,truths) {
      if(++checks>(ctx.options.maxCondition4Checks || 10000)){complete=false;return false;}
      if(truths.some((item,i)=>truths.slice(0,i).some(other=>!ctx.distinct(item,other))))return false;
      const fixed=new Map(truths.map(item=>[item.cell,item.digit]));
      const masks=core.UNITS[house].map(cell=>bits(fixed.has(cell)?[fixed.get(cell)]
        :ctx.domains[cell].filter(digit=>!truths.some(item=>item.digit===digit&&ctx.peers[cell].has(item.cell)))))
        .sort((a,b)=>popcount(a)-popcount(b));
      const key=masks.join(',');if(cache.has(key))return cache.get(key);
      const failed=new Set();
      function fill(index,used) {
        if(index===masks.length)return true;
        const state=index*1024+used;if(failed.has(state))return false;
        let choices=masks[index]&~used;
        while(choices){const bit=choices&-choices;choices^=bit;if(fill(index+1,used|bit))return true;}
        failed.add(state);return false;
      }
      const result=fill(0,0);cache.set(key,result);return result;
    }
    for(const target of targets) {
      const mirrorRow=targets.every(other=>r(other)===r(target))?rowsOther(r(target),r(base[0]),Math.floor(r(base[0])/3)):r(target);
      const cells=[0,1,2].map(offset=>Math.floor(c(target)/3)*3+offset).filter(column=>column!==c(target)).map(column=>at(mirrorRow,column));
      const house=transpose?9+mirrorRow:mirrorRow;
      const targetDigits=ctx.domains[target].filter(digit=>digits.includes(digit)&&matches(house,[{cell:target,digit}]));
      if(!complete)return [];
      if(!targetDigits.length)continue;
      const basePossible=targetDigits.some(digit=>cells.some(cell=>ctx.domains[cell].some(value=>digits.includes(value)
        &&matches(house,[{cell:target,digit},{cell,digit:value}]))));
      if(!complete)return [];
      if(basePossible)continue;
      const nonBaseSupport=cells.flatMap(cell=>ctx.domains[cell].filter(value=>!digits.includes(value)
        &&targetDigits.some(digit=>matches(house,[{cell:target,digit},{cell,digit:value}])))
        .map(digit=>({cell,digit})));
      if(!complete)return [];
      if(cells.every(cell=>nonBaseSupport.some(item=>item.cell===cell)))proofs.push({condition:4,target,targetDigits,cells,house,nonBaseSupport});
    }
    return proofs;
  }

  function deadlyRectangle(ctx, base, truths, grid) {
    const pair = truths.filter(item => base.includes(item.cell)).map(item => item.digit);
    if (pair.length !== 2 || pair[0] === pair[1]
      || !base.every(cell => pair.every(digit => ctx.domains[cell].includes(digit)))) return null;
    const horizontal = row(base[0]) === row(base[1]);
    const line = horizontal ? row(base[0]) : col(base[0]);
    const fixed = new Map(truths.map(item => [item.cell, item.digit]));
    const canHold = (cell, digit) => ctx.domains[cell].includes(digit)
      && (!fixed.has(cell) || fixed.get(cell) === digit)
      && !truths.some(item => item.cell !== cell && item.digit === digit && ctx.peers[cell].has(item.cell));
    for (let other = 0; other < 9; other++) {
      if (Math.floor(other / 3) === Math.floor(line / 3)) continue;
      const danger = base.map(cell => horizontal ? other * 9 + col(cell) : row(cell) * 9 + other);
      if (danger.some(cell => grid[cell] || !pair.every(digit => ctx.domains[cell].includes(digit)))) continue;
      const sector = 18 + box(danger[0]);
      const locations = pair.map(digit => core.UNITS[sector].filter(cell => canHold(cell, digit)));
      if (locations.some(cells => !cells.length || cells.some(cell => !danger.includes(cell)))
        || !locations[0].some(a => locations[1].some(b => a !== b))) continue;
      // Both digits must fill the danger pair. Together with the base pair this
      // is a two-box rectangle whose swap preserves every classic Sudoku house.
      return { digits: [...pair].sort((a, b) => a - b), cells: [...base, ...danger], dangerCells: danger, sector };
    }
    return null;
  }

  // Universal eUR verification: EVERY legal local filling must have a second
  // filling with identical digit footprints in every touched classic house.
  function verifyUnavoidableFootprints(cells, domains, limit = 20000) {
    const units = core.UNITS.slice(0,27), houses = cells.map(cell => units.flatMap((unit, index) => unit.includes(cell) ? [index] : []));
    const order = cells.map((_, index) => index).sort((a,b) => domains[cells[a]].length - domains[cells[b]].length);
    const used = new Uint16Array(27), values = new Array(cells.length), signatures = new Map();
    let states = 0, complete = true;
    function visit(index) {
      if (++states > limit) { complete = false; return; }
      if (index === order.length) {
        const key = used.join(',');
        if (!signatures.has(key)) signatures.set(key, { masks: [...used], assignments: [] });
        const entry = signatures.get(key);
        if (entry.assignments.length < 2) entry.assignments.push([...values]);
        return;
      }
      const i = order[index];
      for (const digit of domains[cells[i]]) {
        const bit = 1 << digit;
        if (houses[i].some(house => used[house] & bit)) continue;
        houses[i].forEach(house => { used[house] |= bit; }); values[i] = digit;
        visit(index + 1); houses[i].forEach(house => { used[house] ^= bit; });
        if (!complete) return;
      }
    }
    visit(0);
    return complete && signatures.size && [...signatures.values()].every(entry => entry.assignments.length === 2)
      ? { kind: 'all-house-footprints', cells: [...cells], states, footprints: [...signatures.values()] } : null;
  }

  function verifyBivalveComplement(cells, domains) {
    const units = core.UNITS.slice(0,27), index = new Map(cells.map((cell,i) => [cell,i])), edges = cells.map(() => []), footprints = [];
    if (cells.length < 4 || cells.some(cell => domains[cell].length !== 2)) return null;
    for (const [house, unit] of units.entries()) for (const digit of DIGITS) {
      const locations = unit.filter(cell => index.has(cell) && domains[cell].includes(digit));
      if (!locations.length) continue;
      if (locations.length !== 2) return null;
      const [a,b] = locations.map(cell => index.get(cell));
      const parity = 1 ^ domains[cells[a]].indexOf(digit) ^ domains[cells[b]].indexOf(digit);
      edges[a].push([b,parity]); edges[b].push([a,parity]); footprints.push({ house, digit, cells: locations });
    }
    const values = new Array(cells.length);
    for (let root = 0; root < cells.length; root++) if (values[root] === undefined) {
      values[root] = 0; const queue = [root];
      for (let cursor = 0; cursor < queue.length; cursor++) for (const [next, parity] of edges[queue[cursor]]) {
        const value = values[queue[cursor]] ^ parity;
        if (values[next] !== undefined) { if (values[next] !== value) return null; }
        else { values[next] = value; queue.push(next); }
      }
    }
    return { kind: 'bivalve-complement', cells: [...cells], footprints,
      assignments: [cells.map((cell,i) => domains[cell][values[i]]), cells.map((cell,i) => domains[cell][1-values[i]])] };
  }

  function unavoidableWitness(ctx, base, truths, grid) {
    if (ctx.options.includeUnavoidableCompatibility === false
      || Object.values(ctx.options.variantSettings || {}).some(Boolean)
      || Object.values(core.getVariantSettings?.() || {}).some(Boolean)) return null;
    const fixed = new Map(truths.map(item => [item.cell,item.digit]));
    if (!base.every(cell => fixed.has(cell)) || !ctx.feasible(truths)) return null;
    const domains = ctx.domains.map((values, cell) => fixed.has(cell) ? [fixed.get(cell)]
      : values.filter(digit => !truths.some(item => item.digit === digit && ctx.peers[cell].has(item.cell))));
    if (domains.some(values => !values.length)) return null;
    const changed = new Set(domains.flatMap((values, cell) => !grid[cell] && !fixed.has(cell) && values.length >= 2
      && values.length <= 3 && values.length < ctx.domains[cell].length ? [cell] : []));
    if (!changed.size) return null;
    ctx.unavoidableCache ||= new Map();
    const key = domains.map(values => values.join('')).join(',');
    let found = ctx.unavoidableCache.get(key);
    if (found === undefined) {
      if ((ctx.unavoidableChecks || 0) >= (ctx.options.maxUnavoidableChecks || 256)) return null;
      ctx.unavoidableChecks = (ctx.unavoidableChecks || 0) + 1;
      const units = core.UNITS.slice(0,27), byCell = domains.map((_,cell) => units.flatMap((unit,i) => unit.includes(cell) ? [i] : []));
      const free = domains.flatMap((values,cell) => !grid[cell] && !fixed.has(cell) && values.length > 1 ? [cell] : []);
      const bivalves = free.filter(cell => domains[cell].length === 2), selected = new Set();
      const counts = Array.from({ length: 27 }, () => new Uint8Array(10));
      let states = 0; found = null;
      const classify = (cells, certificate) => {
        const digits = [...new Set(cells.flatMap(cell => domains[cell]))].sort((a,b) => a-b);
        return { family: cells.length === free.length && cells.every(cell => domains[cell].length === 2) ? 'B.U.G'
          : digits.length === 3 && cells.length >= 6 && cells.length <= 27 ? 'eUR' : 'B.U.G -Lite',
          cells: [...cells].sort((a,b) => a-b), digits, domains: cells.map(cell => ({ cell, digits: [...domains[cell]] })), certificate };
      };
      if (free.length && free.every(cell => domains[cell].length === 2)) {
        const certificate = verifyBivalveComplement(free, domains);
        if (certificate) found = classify(free, certificate);
      }
      const fits = cell => domains[cell].every(digit => byCell[cell].every(house => counts[house][digit] < 2));
      const add = (cell, delta) => {
        if (delta > 0) selected.add(cell); else selected.delete(cell);
        for (const house of byCell[cell]) for (const digit of domains[cell]) counts[house][digit] += delta;
      };
      function visit() {
        if (found || ++states > (ctx.options.maxUnavoidableStates || 5000)) return;
        let choices = null;
        for (let house = 0; house < 27; house++) for (const digit of DIGITS) if (counts[house][digit] === 1) {
          const available = units[house].filter(cell => !selected.has(cell) && bivalves.includes(cell) && domains[cell].includes(digit) && fits(cell));
          if (!available.length) return;
          if (!choices || available.length < choices.length) choices = available;
        }
        if (!choices) {
          const cells = [...selected];
          if (!cells.some(cell => changed.has(cell))) return;
          const certificate = verifyBivalveComplement(cells, domains);
          if (certificate) found = classify(cells, certificate);
          return;
        }
        for (const cell of choices) { add(cell, 1); visit(); add(cell, -1); if (found) return; }
      }
      for (const start of bivalves.filter(cell => changed.has(cell))) {
        add(start, 1); visit(); add(start, -1); if (found) break;
      }
      // Three-digit components also cover verified odd/trivalve eUR forms.
      for (let a = 1; !found && a <= 7; a++) for (let b = a + 1; !found && b <= 8; b++) for (let c = b + 1; !found && c <= 9; c++) {
        const digits = [a,b,c], eligible = new Set(free.filter(cell => domains[cell].every(digit => digits.includes(digit))));
        if (eligible.size < 6 || ![...eligible].some(cell => changed.has(cell))) continue;
        while (eligible.size && !found) {
          const queue = [eligible.values().next().value]; eligible.delete(queue[0]);
          for (let cursor = 0; cursor < queue.length; cursor++) for (const peer of ctx.peers[queue[cursor]]) if (eligible.delete(peer)) queue.push(peer);
          if (queue.length < 6 || queue.length > 27 || !queue.some(cell => changed.has(cell))) continue;
          const certificate = verifyUnavoidableFootprints(queue, domains, ctx.options.maxUnavoidableVerifyStates || 20000);
          if (certificate) found = classify(queue, certificate);
        }
      }
      if (ctx.unavoidableCache.size > 512) ctx.unavoidableCache.clear();
      ctx.unavoidableCache.set(key, found);
    }
    if (!found) return null;
    const removals = found.cells.flatMap(cell => ctx.domains[cell].filter(digit => !domains[cell].includes(digit)).map(digit => ({ cell, digit,
      by: truths.filter(item => item.digit === digit && ctx.peers[cell].has(item.cell)) })));
    if (!removals.length || removals.some(item => !item.by.length) || found.cells.some(cell => grid[cell] || fixed.has(cell))) return null;
    return { ...found, dangerCells: found.cells,
      assumedBase: base.map(cell => ({ cell, digit: fixed.get(cell) })),
      modelAssumptions: atoms(truths),
      forcedBy: atoms(removals.flatMap(item => item.by)), removedGuardians: removals };
  }

  function xRegionProofs(ctx, geometry, grid, givens) {
    if (!Array.isArray(givens) || givens.length !== 81
      || givens.some((digit, cell) => !Number.isInteger(digit) || digit < 0 || digit > 9 || (digit && grid[cell] !== digit))
      || Object.values(ctx.options.variantSettings || {}).some(Boolean)
      || Object.values(core.getVariantSettings?.() || {}).some(Boolean)) return [];
    if (givens.some((digit, cell) => digit && [...ctx.peers[cell]].some(other => givens[other] === digit))) return [];
    const { base, targets, digits, sCells, transpose } = geometry;
    if (base.length !== 2 || base.some(cell => givens[cell])) return [];
    const r = cell => transpose ? col(cell) : row(cell), c = cell => transpose ? row(cell) : col(cell);
    const at = (r, c) => transpose ? c * 9 + r : r * 9 + c;
    const band = Math.floor(r(base[0]) / 3), stack = Math.floor(c(base[0]) / 3);
    if (r(base[0]) !== r(base[1]) || Math.floor(c(base[1]) / 3) !== stack
      || targets.some(cell => Math.floor(r(cell) / 3) !== band || Math.floor(c(cell) / 3) === stack)) return [];
    const columns = geometry.crossLines.map(line => transpose ? line : line - 9);
    if (columns.length !== 3 || columns.some(value => value < 0 || value > 8)
      || new Set(columns.map(value => Math.floor(value / 3))).size !== 3
      || columns.some(value => base.some(cell => c(cell) === value))) return [];
    const bands = [0,1,2].filter(value => value !== band), proofs = [];
    for (let ra = bands[0] * 3; ra < bands[0] * 3 + 3; ra++) for (let rb = bands[1] * 3; rb < bands[1] * 3 + 3; rb++) {
      const excludedRows = [ra, rb], clearCrossings = excludedRows.flatMap(row => columns.map(col => at(row, col)));
      if (clearCrossings.some(cell => ctx.domains[cell].some(digit => digits.includes(digit)))) continue;
      const scaffoldNodes = bands.flatMap(band => columns.map(col => [0,1,2].map(offset => band * 3 + offset)
        .filter(row => !excludedRows.includes(row)).map(row => at(row, col))));
      const scaffold = scaffoldNodes.flat();
      const region = Array.from({ length: 81 }, (_, cell) => cell).filter(cell => Math.floor(r(cell) / 3) !== band
        && Math.floor(c(cell) / 3) !== stack && !excludedRows.includes(r(cell)) && !columns.includes(c(cell)));
      if (region.length !== 16 || new Set(region.map(box)).size !== 4
        || [...new Set(region.map(box))].some(value => region.filter(cell => box(cell) === value).length !== 4)) continue;
      for (let a = 0; a < digits.length; a++) for (let b = a + 1; b < digits.length; b++) {
        const pair = [digits[a], digits[b]];
        // The 2x3 arrangement consists of six two-cell mini-lines, plus six
        // excluded crossings. It does not mean a six-cell cover rectangle.
        if (sCells.some(cell => ctx.domains[cell].some(digit => digits.includes(digit)) && !scaffold.includes(cell))) continue;
        const locations = pair.map(digit => region.filter(cell => givens[cell] === digit));
        if (locations.some(cells => cells.length !== 2 || Math.floor(r(cells[0]) / 3) === Math.floor(r(cells[1]) / 3)
          || Math.floor(c(cells[0]) / 3) === Math.floor(c(cells[1]) / 3))
          || new Set(locations.flat().map(box)).size !== 4) continue;
        proofs.push({ digits: pair, region, boxes: [...new Set(region.map(box))].sort((a,b) => a-b),
          scaffold, scaffoldNodes, clearCrossings, excludedHouses: excludedRows.map(row => transpose ? 9 + row : row),
          givens: locations.flatMap((cells, index) => cells.map(cell => ({ cell, digit: pair[index] }))) });
      }
    }
    return proofs;
  }

  function assignmentSupport(geometry) {
    return { count: 0, base: geometry.base.map(() => new Set()), targets: geometry.targets.map(() => new Set()),
      cross: new Map(), mirror: new Map(), pom: new Map(), trueCounts: new Map(geometry.digits.map(digit => [digit, 0])) };
  }
  function retainAssignment(state, a, b, cross, values, mirror, pom) {
    state.count++; state.base[0].add(a); state.base[1].add(b);
    values.forEach((digit, index) => state.targets[index].add(digit));
    state.trueCounts.set(a, state.trueCounts.get(a) + 1); state.trueCounts.set(b, state.trueCounts.get(b) + 1);
    for (const [name, values] of [['cross', cross], ['mirror', mirror], ['pom', pom]]) {
      for (const item of values) state[name].set(item.cell + ':' + item.digit, item);
    }
  }
  function xRuleArgument(ctx, geometry, grid, proofs, rejected, state, count, ordinary) {
    if (!state.count || state.count === count) return null;
    const { base, targets, digits, crossLines } = geometry, extra = [];
    for (const [index, cell] of base.entries()) if (!grid[cell]) for (const digit of ctx.domains[cell]) {
      if (!state.base[index].has(digit)) extra.push({ cell, digit });
    }
    for (const [index, cell] of targets.entries()) if (!grid[cell]) for (const digit of ctx.domains[cell]) {
      if (!state.targets[index].has(digit)) extra.push({ cell, digit });
    }
    for (const cell of geometry.mirrorCells || []) if (!grid[cell]) for (const digit of ctx.domains[cell]) {
      if (!state.mirror.has(cell + ':' + digit)) extra.push({ cell, digit });
    }
    if (ctx.options.includePom !== false) for (const digit of digits) for (let cell = 0; cell < 81; cell++) {
      if (!grid[cell] && ctx.domains[cell].includes(digit) && !state.pom.has(cell + ':' + digit)) extra.push({ cell, digit });
    }
    for (const digit of digits.filter(digit => state.trueCounts.get(digit) === state.count)) {
      for (let cell = 0; cell < 81; cell++) if (!grid[cell] && ctx.domains[cell].includes(digit)
        && !base.includes(cell) && (base.every(source => ctx.peers[cell].has(source))
          || targets.every(source => ctx.peers[cell].has(source)))) extra.push({ cell, digit });
      for (const line of crossLines) for (const cell of core.UNITS[line]) {
        if (!grid[cell] && ctx.domains[cell].includes(digit) && !state.cross.has(cell + ':' + digit)) extra.push({ cell, digit });
      }
    }
    const covered = new Set(ordinary.map(item => item.cell + ':' + item.digit));
    const eliminations = atoms(extra).filter(item => !covered.has(item.cell + ':' + item.digit));
    const verified = proofs.filter(proof => rejected.has(proof.digits.join(',')));
    return { label: 'X-Rule uniqueness argument', ordinaryAssignments: count, compatibleAssignments: state.count,
      incompatiblePairs: [...new Map(verified.map(proof => [proof.digits.join(','), proof.digits])).values()],
      restrictedPairs: [], xRegions: verified, eliminations,
      mirrorEliminations: eliminations.filter(item => geometry.mirrorCells?.includes(item.cell) && !state.mirror.has(item.cell + ':' + item.digit)),
      templateEliminations: eliminations.filter(item => ctx.options.includePom !== false && digits.includes(item.digit)
        && !state.pom.has(item.cell + ':' + item.digit)),
      templateSupport: [...state.pom.values()].filter(item => eliminations.some(other => other.digit === item.digit)),
      support: atoms([...base.flatMap((cell, index) => [...state.base[index]].map(digit => ({ cell, digit }))),
        ...targets.flatMap((cell, index) => [...state.targets[index]].map(digit => ({ cell, digit }))),
        ...state.cross.values(), ...state.mirror.values()]) };
  }

  function lockedTargetPairs(ctx, cells, baseDigits, grid) {
    if (cells.some(cell => grid[cell] || !ctx.domains[cell].some(digit => baseDigits.includes(digit)))) return [];
    const locks = [];
    for (const digit of DIGITS.filter(digit => !baseDigits.includes(digit))) {
      if (!cells.every(cell => ctx.domains[cell].includes(digit))) continue;
      const sector = core.UNITS.findIndex(house => cells.every(cell => house.includes(cell))
        && house.filter(cell => ctx.domains[cell].includes(digit)).every(cell => cells.includes(cell)));
      if (sector >= 0) locks.push({ cells: [...cells], lockedDigit: digit, lockedSector: sector });
    }
    return locks;
  }

  function directRules(ctx, geometry, models, grid, mode) {
    if (!models.length || mode === 'Almost' || geometry.generalizedCross || ctx.options.includeDirectRules === false) return [];
    const { base, targets, digits, sCells } = geometry;
    const entries = [], sSet = new Set(sCells);
    const add = (rule, digit, cells, eliminations, extra = {}) => {
      if (eliminations.length) entries.push({ rule, digit, cells: [...new Set(cells)], eliminations: atoms(eliminations), ...extra });
    };
    const known = digits.filter(digit => models.every(model => model.some(item => base.includes(item.cell) && item.digit === digit)));
    for (const digit of digits) {
      const cells = sCells.filter(cell => ctx.domains[cell].includes(digit)), minimumCover = coverHouses(cells);
      const escape = [...new Set(geometry.crossLines.flatMap(line => core.UNITS[line]))]
        .filter(cell => !sSet.has(cell) && !targets.includes(cell) && !base.includes(cell) && ctx.domains[cell].includes(digit));
      const singleEscape = escape.every((cell, index) => escape.slice(index + 1).every(other => ctx.peers[cell].has(other)));
      if (minimumCover?.length === 2 && (known.includes(digit) || singleEscape)) {
        const coverPairs = [];
        for (let a = 0; a < 18; a++) for (let b = a + 1; b < 18; b++) {
          if (cells.every(cell => core.UNITS[a].includes(cell) || core.UNITS[b].includes(cell))) coverPairs.push([a,b]);
        }
        const houses = [...new Set(coverPairs.flat())];
        const eliminations = [...new Set(houses.flatMap(house => core.UNITS[house]))]
          .filter(cell => !grid[cell] && !sSet.has(cell) && ctx.domains[cell].includes(digit)).map(cell => ({ cell, digit }));
        add(11, digit, cells, eliminations, { houses, coverPairs, reason: known.includes(digit) ? 'known base digit' : 'at most one escape occurrence' });
      }
      if (known.includes(digit)) {
        const placements = models.map(model => model.filter(item => item.digit === digit && sSet.has(item.cell)).map(item => item.cell));
        if (placements.every(cells => cells.length >= 2)) {
          const eliminations = ctx.domains.flatMap((values, cell) => !grid[cell] && values.includes(digit)
            && placements.every(cells => cells.some(source => ctx.peers[cell].has(source))) ? [{ cell, digit }] : []);
          add(12, digit, placements.flat(), eliminations, { reason: 'preserve the two required S-cell occurrences' });
        }
      }
    }
    // JR mirror pairs hold the opposite target's digit and a digit false in
    // the bases. With uncertain targets, prove the pair separately per model.
    if (mode !== 'JR' && !geometry.juniorGeometry) return entries;
    const coordinateRow = cell => geometry.transpose ? col(cell) : row(cell);
    const coordinateCol = cell => geometry.transpose ? row(cell) : col(cell);
    const cellAt = (r, c) => geometry.transpose ? c * 9 + r : r * 9 + c;
    const baseRow = coordinateRow(base[0]), band = Math.floor(baseRow / 3);
    let checks = 0;
    const branches = [];
    for (const model of models) {
      const baseValues = model.filter(item => base.includes(item.cell)).map(item => item.digit);
      const actual = targets.map(cell => model.find(item => item.cell === cell))
        .filter(item => item && baseValues.includes(item.digit));
      const clauses = [];
      if (actual.length !== 2 || actual[0].digit === actual[1].digit) return entries;
      for (let index = 0; index < 2; index++) {
        const target = actual[index], opposite = actual[1 - index];
        const r = coordinateRow(target.cell), c = coordinateCol(target.cell);
        const mirrorRow = r === coordinateRow(opposite.cell) ? rowsOther(r, baseRow, band) : r;
        const companion = cellAt(mirrorRow, c), required = opposite.digit;
        if (++checks > (ctx.options.maxDirectMirrorChecks || 50000)) return entries;
        // A relaxed companion may hold this digit. In that case the usual
        // two-cell mirror theorem cannot be used for this branch.
        if (ctx.domains[companion].includes(required) && ctx.feasible([...model, { cell: companion, digit: required }])) continue;
        const cells = [0,1,2].map(offset => Math.floor(c / 3) * 3 + offset)
          .filter(other => other !== c).map(other => cellAt(mirrorRow, other));
        const choices = [];
        for (const a of ctx.domains[cells[0]]) for (const b of ctx.domains[cells[1]]) {
          if (a === b || ![a,b].includes(required) || [a,b].filter(digit => baseValues.includes(digit)).length !== 1) continue;
          if (++checks > (ctx.options.maxDirectMirrorChecks || 50000)) return entries;
          if (ctx.feasible([...model, { cell: cells[0], digit: a }, { cell: cells[1], digit: b }])) choices.push([a,b]);
        }
        if (!choices.length) continue;
        const extras = [...new Set(choices.map(values => values.find(digit => digit !== required)))];
        if (extras.length === 1) clauses.push({ digit: extras[0], cells: cells.filter((cell, index) => choices.some(values => values[index] === extras[0])) });
      }
      branches.push(clauses);
    }
    for (const digit of DIGITS) {
      if (!branches.every(clauses => clauses.some(clause => clause.digit === digit))) continue;
      const cells = [...new Set(branches.flatMap(clauses => clauses.filter(clause => clause.digit === digit)
        .sort((a,b) => a.cells.length - b.cells.length)[0].cells))];
      const eliminations = ctx.domains.flatMap((values, cell) => !grid[cell] && values.includes(digit)
        && cells.every(source => ctx.peers[cell].has(source)) ? [{ cell, digit }] : []);
      add(8, digit, cells, eliminations, { reason: 'locked in a mirror node in every base assignment' });
    }
    return entries;
  }

  function analyze(ctx, geometry, mode, grid) {
    const { base, targets, sCells, digits } = geometry;
    function mixedAllocation(digit, source, avoidTargets) {
      const choices = geometry.crossLines.map(line => core.UNITS[line].filter(cell =>
        ctx.domains[cell].includes(digit) && (cell === source || !ctx.peers[source].has(cell))
        && (!avoidTargets || !targets.includes(cell))));
      return crossHouseAssignments(ctx, choices, digit, ctx.options.maxCrossHouseStates || 20000);
    }
    function canAvoidTargetsInTemplate(digit, source, other) {
      const templates = digitTemplates(ctx, digit);
      return templates === null || templates.some(template => template.includes(source)
        && !targets.some(target => template.includes(target))
        && ctx.domains[other].some(value => value !== digit
          && ctx.feasible([...template.map(cell => ({ cell, digit })), { cell: other, digit: value }])));
    }
    const covers = digits.map(digit => ({ digit, cells: sCells.filter(cell => ctx.domains[cell].includes(digit)) }));
    for (const cover of covers) {
      cover.houses = coverHouses(cover.cells);
      if (geometry.generalizedCross) {
        // The S-cell footprint is a quick geometry filter. It cannot stand
        // in for the source-conditioned proof below.
        const footprint = crossHouseAssignments(ctx, geometry.crossLines.map(line =>
          cover.cells.filter(cell => core.UNITS[line].includes(cell))), cover.digit,
        ctx.options.maxCrossHouseStates || 20000);
        if (!footprint.complete || footprint.assignments.length) return null;
        let checkedStates = 0, fullDigitCheck = false;
        // Only the base cell taking this digit excludes it from its peers.
        // The base itself can cover an intersecting cross-house.
        for (const [index, source] of base.entries()) {
          if (!ctx.domains[source].includes(cover.digit)) continue;
          const other = base[1 - index];
          const allocation = mixedAllocation(cover.digit, source, true);
          if (!allocation.complete) return null;
          checkedStates += allocation.states;
          const canAvoid = allocation.assignments.some(assignment => ctx.domains[other].some(digit =>
            digit !== cover.digit && ctx.feasible([...assignment, { cell: source, digit: cover.digit },
              { cell: other, digit }])));
          if (canAvoid) {
            if (canAvoidTargetsInTemplate(cover.digit, source, other)) return null;
            fullDigitCheck = true;
          }
        }
        cover.capacityProof = {kind:'cross-house-capacity', crossLines:[...geometry.crossLines],
          targetAvoidingAssignments:0, checkedStates, fullDigitCheck};
      }
    }
    const rogue = covers.filter(cover => cover.houses === null && !cover.capacityProof);
    // A rogue digit appearing in only one target is a potential lock.
    // Prove that it must reach that target before restricting assignments.
    const lockedTargetRogue = (mode === 'JR' || mode === 'SR') && rogue.length === 1
      && targets.filter(cell => ctx.domains[cell].includes(rogue[0].digit)).length === 1;
    if (mode === 'Almost' ? rogue.length !== 1 : (rogue.length !== 0 && !lockedTargetRogue)) return null;
    if (lockedTargetRogue
      && base.some((source, index) => ctx.domains[source].includes(rogue[0].digit)
        && canAvoidTargetsInTemplate(rogue[0].digit, source, base[1 - index]))) return null;
    ctx.rejectedHouses.clear();
    const baseSupport = base.map(() => new Set());
    const targetSupport = targets.map(() => new Set());
    const crossSupport = new Map();
    const mirrorSupport = new Map(), uniqueMirror = new Map();
    const pomSupport = new Map(), uniquePom = new Map();
    const templateDigits = mode !== 'Almost' && ctx.options.includePom !== false ? digits : [];
    const templateBudget = { checks: 0, limit: ctx.options.maxTemplateChecks || 500000 };
    let mirrorChecks = 0;
    const trueCounts = new Map(digits.map(digit => [digit, 0]));
    const uniquenessEnabled = ctx.options.includeUniqueness === true
      && !Object.values(core.getVariantSettings?.() || {}).some(Boolean)
      && !Object.values(ctx.options.variantSettings || {}).some(Boolean);
    const xProofs = uniquenessEnabled && mode === 'JR' ? xRegionProofs(ctx, geometry, grid, ctx.options.givens) : [];
    const xState = assignmentSupport(geometry), xRejected = new Set();
    const uniqueBase = base.map(() => new Set()), uniqueTargets = targets.map(() => new Set());
    const uniqueCross = new Map(), uniqueTrueCounts = new Map(digits.map(digit => [digit, 0]));
    const pairs = new Map();
    let uniqueCount = 0;
    let count = 0, good = 0, spoiled = 0, tested = 0;
    let spoilers = null;
    const models = [], directModels = [], proofModels = [];
    const templateCache = new Map();
    const getTemplates = (digit, cell) => {
      const key = digit + ':' + cell;
      if (!templateCache.has(key)) {
        if (geometry.generalizedCross) {
          const allocation = mixedAllocation(digit, cell, false);
          if (!allocation.complete) return null;
          templateCache.set(key, allocation.assignments);
        } else templateCache.set(key, crossTemplates(ctx, geometry, digit, cell));
      }
      return templateCache.get(key);
    };
    for (const a of ctx.domains[base[0]]) for (const b of ctx.domains[base[1]]) {
      if (a === b) continue;
      const leftTemplates = getTemplates(a, base[0]), rightTemplates = getTemplates(b, base[1]);
      if (!leftTemplates || !rightTemplates) return null;
      for (const left of leftTemplates) for (const right of rightTemplates) {
        if (left.some(item => right.some(other => item.cell === other.cell))) continue;
        const cross = [...left, ...right];
        let targetAssignments;
        if (geometry.targetGroups) {
          const assignment = new Map();
          const baseValues = [];
          for (const group of geometry.targetGroups) {
            const members = cross.filter(item => group.cells.includes(item.cell));
            if (members.length !== 1) break;
            baseValues.push(members[0].digit);
            for (const cell of group.cells) assignment.set(cell, cell === members[0].cell ? members[0].digit : group.lockedDigit);
          }
          if (baseValues.length !== 2 || baseValues[0] === baseValues[1]) continue;
          targetAssignments = [targets.map(cell => assignment.get(cell))];
        } else {
          const targetOptions = targets.map(cell => {
            const forced = cross.find(item => item.cell === cell);
            return forced ? [forced.digit] : ctx.domains[cell].filter(digit => digit !== a && digit !== b);
          });
          targetAssignments = targetOptions[0].flatMap(p => targetOptions[1].map(q => [p, q]));
        }
        for (const values of targetAssignments) {
          if (!geometry.targetGroups && mode !== 'Almost'
            && (values[0] === values[1] || ![a, b].includes(values[0]) || ![a, b].includes(values[1]))) continue;
          const truths = [{ cell: base[0], digit: a }, { cell: base[1], digit: b }, ...cross,
            ...targets.map((cell, index) => ({ cell, digit: values[index] }))];
          if (++tested > (ctx.options.maxAssignments || 40000)) return null; // Never use partial enumeration as a proof.
          if (!ctx.feasible(truths)) continue;
          if (mode !== 'Almost' && ctx.options.includeDirectRules !== false) directModels.push(atoms(truths));
          const templateCheck = conditionalTemplates(ctx, truths, templateDigits, templateBudget);
          if (!templateCheck.complete) return null;
          if (!templateCheck.valid) continue;
          const templateAtoms = templateCheck.support;
          // Keep complete surviving assignments for the Almost target-footprint
          // check.  Almost proofs do not enter the component-combination
          // stream, but their assignments are still the proof certificate.
          proofModels.push(atoms(truths));
          for (const item of templateAtoms) pomSupport.set(item.cell + ':' + item.digit, item);
          if ((ctx.options.includeDouble !== false || geometry.generalizedCross) && mode !== 'Almost') models.push(atoms(truths));
          const mirrorAtoms = [];
          for (const cell of geometry.mirrorCells || []) for (const digit of ctx.domains[cell]) {
            if (++mirrorChecks > (ctx.options.maxMirrorChecks || 50000)) return null;
            const item = { cell, digit };
            if (!ctx.feasible([...truths, item])) continue;
            const mirrorDigits = templateDigits.length ? [...new Set([...templateDigits, digit])] : [];
            const check = conditionalTemplates(ctx, [...truths, item], mirrorDigits, templateBudget, false);
            if (!check.complete) return null;
            if (check.valid) mirrorAtoms.push(item);
          }
          for (const item of mirrorAtoms) mirrorSupport.set(item.cell + ':' + item.digit, item);
          count++;
          baseSupport[0].add(a); baseSupport[1].add(b);
          values.forEach((digit, index) => targetSupport[index].add(digit));
          trueCounts.set(a, trueCounts.get(a) + 1); trueCounts.set(b, trueCounts.get(b) + 1);
          for (const item of cross) crossSupport.set(item.cell + ':' + item.digit, item);
          if (xProofs.length) {
            const key = [a,b].sort((a,b) => a-b).join(',');
            if (xProofs.some(proof => proof.digits.join(',') === key)) xRejected.add(key);
            else retainAssignment(xState, a, b, cross, values, mirrorAtoms, templateAtoms);
          }
          if (uniquenessEnabled) {
            const pair = [a, b].sort((a, b) => a - b), key = pair.join(',');
            if (!pairs.has(key)) pairs.set(key, { digits: pair, ordinaryAssignments: 0, compatibleAssignments: 0, threats: new Map() });
            const entry = pairs.get(key); entry.ordinaryAssignments++;
            const rectangle = deadlyRectangle(ctx, base, truths, grid);
            const threat = rectangle ? { ...rectangle, family: 'UR' } : unavoidableWitness(ctx, base, truths, grid);
            if (threat) entry.threats.set(JSON.stringify([threat.family, threat.cells, threat.domains, threat.modelAssumptions]), threat);
            else {
              entry.compatibleAssignments++; uniqueCount++;
              uniqueBase[0].add(a); uniqueBase[1].add(b);
              values.forEach((digit, index) => uniqueTargets[index].add(digit));
              uniqueTrueCounts.set(a, uniqueTrueCounts.get(a) + 1); uniqueTrueCounts.set(b, uniqueTrueCounts.get(b) + 1);
              for (const item of cross) uniqueCross.set(item.cell + ':' + item.digit, item);
              for (const item of mirrorAtoms) uniqueMirror.set(item.cell + ':' + item.digit, item);
              for (const item of templateAtoms) uniquePom.set(item.cell + ':' + item.digit, item);
            }
          }
          const isSpoiled = mode === 'Almost' && [a, b].includes(rogue[0].digit)
            && !targets.some(cell => cross.some(item => item.cell === cell && item.digit === rogue[0].digit));
          if (isSpoiled) {
            spoiled++;
            const cells = cross.filter(item => item.digit === rogue[0].digit).map(item => item.cell);
            spoilers = spoilers === null ? cells : spoilers.filter(cell => cells.includes(cell));
          } else good++;
        }
      }
    }
    if (!count || (mode === 'Almost' && !spoiled)) return null;
    const condition4Proofs=mode==='Almost'&&!good?condition4Failures(ctx,geometry):[];
    if(mode==='Almost'&&!good&&!condition4Proofs.length)return null;
    const forcedBaseGroups=condition4Proofs.length?[{digit:rogue[0].digit,cells:base.filter((cell,index)=>baseSupport[index].has(rogue[0].digit))}]:[];
    const placements=condition4Proofs.length?atoms([
      ...(spoilers || []).map(cell=>({cell,digit:rogue[0].digit})),
      ...forcedBaseGroups.filter(group=>group.cells.length===1).map(group=>({cell:group.cells[0],digit:group.digit})),
    ]).filter(item=>!grid[item.cell]):[];
    const eliminations = [];
    for(const item of placements) {
      eliminations.push(...ctx.domains[item.cell].filter(digit=>digit!==item.digit).map(digit=>({cell:item.cell,digit})));
      for(const cell of ctx.peers[item.cell]) if(!grid[cell]&&ctx.domains[cell].includes(item.digit))eliminations.push({cell,digit:item.digit});
    }
    for (const [index, cell] of base.entries()) if (!grid[cell]) {
      for (const digit of ctx.domains[cell]) if (!baseSupport[index].has(digit)) eliminations.push({ cell, digit });
    }
    for (const [index, cell] of targets.entries()) if (!grid[cell]) {
      for (const digit of ctx.domains[cell]) if (!targetSupport[index].has(digit)) eliminations.push({ cell, digit });
    }
    // An Almost Exocet target can be a grouped footprint, not only a single
    // target cell.  Test the adjacent row/box cells against every complete
    // surviving assignment.  A candidate is a valid target-footprint
    // elimination only when it cannot coexist with any assignment already
    // accepted by the Exocet proof.
    let almostTargetGroups = null;
    if (mode === 'Almost' && proofModels.length) {
      const footprint = new Map();
      for (const target of targets) {
        const group = new Set([target]);
        // A target footprint is the target's mini-line inside its box.  Do
        // not union every row/column/box peer here: that turns a grouped
        // target into an unrelated house-wide object and overstates the
        // proof.  For the example this is exactly r8c45.
        const targetRow = Math.floor(target / 9);
        const targetBox = 18 + Math.floor(targetRow / 3) * 3 + Math.floor((target % 9) / 3);
        const rowUnit = core.UNITS[targetRow];
        const boxUnit = core.UNITS[targetBox];
        for (const cell of rowUnit.filter(candidate => boxUnit.includes(candidate))) {
          if (grid[cell] || targets.includes(cell) || base.includes(cell)) continue;
          if (!ctx.domains[cell].length) continue;
          // A grouped target contributes the non-base candidates that are
          // shared by the target cell and its mini-line companion.  This is
          // the target-footprint check, rather than a general peer sweep.
          const unsupported = ctx.domains[cell].filter(digit =>
            ctx.domains[target].includes(digit) && !digits.includes(digit)
            &&
            !proofModels.some(model => ctx.feasible([...model, { cell, digit }])));
          if (!unsupported.length) continue;
          group.add(cell);
          for (const digit of unsupported) eliminations.push({ cell, digit });
        }
        footprint.set(target, group);
      }
      almostTargetGroups = targets.map(target => ({
        cells: [...(footprint.get(target) || new Set([target]))].sort((a, b) => a - b),
      }));
    }
    const mirrorEliminations = [];
    for (const cell of geometry.mirrorCells || []) if (!grid[cell]) for (const digit of ctx.domains[cell]) {
      if (!mirrorSupport.has(cell + ':' + digit)) {
        mirrorEliminations.push({ cell, digit }); eliminations.push({ cell, digit });
      }
    }
    const templateEliminations = [];
    for (const digit of templateDigits) for (let cell = 0; cell < 81; cell++) {
      if (!grid[cell] && ctx.domains[cell].includes(digit) && !pomSupport.has(cell + ':' + digit)) {
        templateEliminations.push({ cell, digit }); eliminations.push({ cell, digit });
      }
    }
    const known = digits.filter(digit => trueCounts.get(digit) === count);
    for (const digit of known) {
      for (let cell = 0; cell < 81; cell++) if (!grid[cell] && ctx.domains[cell].includes(digit)
        && !base.includes(cell) && ((base.every(source => ctx.peers[cell].has(source)))
          || (mode !== 'Almost' && targets.every(source => ctx.peers[cell].has(source))))) eliminations.push({ cell, digit });
      for (const line of geometry.crossLines) for (const cell of core.UNITS[line]) {
        if (!grid[cell] && ctx.domains[cell].includes(digit) && !crossSupport.has(cell + ':' + digit)) eliminations.push({ cell, digit });
      }
    }
    const direct = directRules(ctx, geometry, directModels, grid, mode);
    eliminations.push(...direct.flatMap(entry => entry.eliminations));
    const directSupport = atoms(direct.flatMap(entry => entry.cells.map(cell => ({ cell, digit: entry.digit }))));
    const conditionalLocks = [], conditionalSupport = [];
    if (geometry.generalizedCross) {
      const excluded = new Set(eliminations.map(item => item.cell+':'+item.digit)), supported = new Set();
      const crossCells = new Set(geometry.crossLines.flatMap(house => core.UNITS[house]));
      const probeTemplateBudget = { checks: 0, limit: ctx.options.maxMixedTemplateProbeChecks || 150000 };
      let checks = 0;
      // Non-base candidates in the cross-houses can also prevent an
      // otherwise compatible mixed-house assignment.
      for(let cell=0;cell<81;cell++) if(!grid[cell]) for(const digit of ctx.domains[cell]) {
        if (!crossCells.has(cell) && !digits.includes(digit)) continue;
        const key=cell+':'+digit;
        if(excluded.has(key)) continue;
        let possible=false;
        for(const model of models) {
          if(++checks>(ctx.options.maxMixedProbeChecks || 30000)) return null;
          const truths = [...model, { cell, digit }];
          if (!ctx.feasible(truths)) continue;
          if (templateDigits.length && crossCells.has(cell)) {
            const check = conditionalTemplates(ctx, truths, templateDigits, probeTemplateBudget, false);
            if (check.complete && !check.valid) continue;
          }
          possible=true;
          break;
        }
        if(possible) supported.add(key);
        else {eliminations.push({cell,digit});excluded.add(key);}
      }
      for(const house of geometry.crossLines) for(const digit of digits) {
        if(!targets.some(cell=>core.UNITS[house].includes(cell)&&ctx.domains[cell].includes(digit)&&excluded.has(cell+':'+digit))) continue;
        const cells=core.UNITS[house].filter(cell=>ctx.domains[cell].includes(digit)
          && (grid[cell]===digit || supported.has(cell+':'+digit)));
        if(!cells.length) continue;
        const effects=eliminations.filter(item=>item.digit===digit && cells.every(source=>ctx.peers[item.cell].has(source)));
        if(!effects.length) continue;
        conditionalLocks.push({house,digit,cells,eliminations:atoms(effects)});
        conditionalSupport.push(...cells.map(cell=>({cell,digit})));
      }
    }
    const ordinaryEliminations = atoms(eliminations);
    if (mode === 'SR') {
      placements.push(...placementsFromRemovals(ctx.domains, grid, ordinaryEliminations));
    }
    let uniquenessArgument = null;
    if (uniquenessEnabled && uniqueCount > 0 && uniqueCount < count) {
      const extra = [];
      for (const [index, cell] of base.entries()) if (!grid[cell]) for (const digit of ctx.domains[cell]) {
        if (!uniqueBase[index].has(digit)) extra.push({ cell, digit });
      }
      for (const [index, cell] of targets.entries()) if (!grid[cell]) for (const digit of ctx.domains[cell]) {
        if (!uniqueTargets[index].has(digit)) extra.push({ cell, digit });
      }
      for (const cell of geometry.mirrorCells || []) if (!grid[cell]) for (const digit of ctx.domains[cell]) {
        if (!uniqueMirror.has(cell + ':' + digit)) extra.push({ cell, digit });
      }
      for (const digit of templateDigits) for (let cell = 0; cell < 81; cell++) {
        if (!grid[cell] && ctx.domains[cell].includes(digit) && !uniquePom.has(cell + ':' + digit)) extra.push({ cell, digit });
      }
      for (const digit of digits.filter(digit => uniqueTrueCounts.get(digit) === uniqueCount)) {
        for (let cell = 0; cell < 81; cell++) if (!grid[cell] && ctx.domains[cell].includes(digit)
          && !base.includes(cell) && (base.every(source => ctx.peers[cell].has(source))
            || (mode !== 'Almost' && targets.every(source => ctx.peers[cell].has(source))))) extra.push({ cell, digit });
        for (const line of geometry.crossLines) for (const cell of core.UNITS[line]) {
          if (!grid[cell] && ctx.domains[cell].includes(digit) && !uniqueCross.has(cell + ':' + digit)) extra.push({ cell, digit });
        }
      }
      const covered = new Set(ordinaryEliminations.map(item => item.cell + ':' + item.digit));
      const additional = atoms(extra).filter(item => !covered.has(item.cell + ':' + item.digit));
      const incompatiblePairs = [...pairs.values()].filter(pair => !pair.compatibleAssignments).map(pair => pair.digits);
      if (additional.length || incompatiblePairs.length) uniquenessArgument = {
        label: 'Uniqueness argument', ordinaryAssignments: count, compatibleAssignments: uniqueCount,
        incompatiblePairs,
        restrictedPairs: [...pairs.values()].filter(pair => pair.compatibleAssignments < pair.ordinaryAssignments)
          .map(pair => ({ ...pair, threats: [...pair.threats.values()] })),
        eliminations: additional,
        mirrorEliminations: additional.filter(item => geometry.mirrorCells?.includes(item.cell)
          && !uniqueMirror.has(item.cell + ':' + item.digit)),
        templateEliminations: additional.filter(item => templateDigits.includes(item.digit)
          && !uniquePom.has(item.cell + ':' + item.digit)),
        templateSupport: [...uniquePom.values()].filter(item => additional.some(removal => removal.digit === item.digit)),
        support: atoms([
          ...base.flatMap((cell, index) => [...uniqueBase[index]].map(digit => ({ cell, digit }))),
          ...targets.flatMap((cell, index) => [...uniqueTargets[index]].map(digit => ({ cell, digit }))),
          ...uniqueCross.values(), ...uniqueMirror.values(),
        ]),
      };
    }
    const xArgument = xRuleArgument(ctx, geometry, grid, xProofs, xRejected, xState, count, ordinaryEliminations);
    if (!ordinaryEliminations.length && !uniquenessArgument && !xArgument && !models.length) return null;
    const family = mode === 'JR' ? 'Junior Exocet' : mode === 'SR' ? 'Senior Exocet' : 'Almost Exocet';
    const extension = geometry.targetGroups && mode !== 'Almost' ? 'JE+' : condition4Proofs.length ? 'Almost · Condition 4' : null;
    const targetRoles = targets.map(cell => ({ cell,
      role: geometry.crossLines.some(line => core.UNITS[line].includes(cell)) ? 'Endo-Target' : 'Exo-Target' }));
    const crosslineCells = [...new Set(geometry.crossLines.flatMap(line => core.UNITS[line]))];
    const crosslineValues = digits.map(digit => ({ digit,
      fixed: crosslineCells.filter(cell => grid[cell] === digit),
      candidates: crosslineCells.filter(cell => !grid[cell] && ctx.domains[cell].includes(digit)) }));
    return { ...geometry, ...(almostTargetGroups ? { targetGroups: almostTargetGroups } : {}), targetRoles, mode, proofSource: 'David templates', name: extension === 'JE+' ? 'JE+' : extension === 'Almost · Condition 4' ? 'Almost Exocet · Condition 4' : family,
      classification: classify(family, extension, extension === 'JE+' ? ['AHS'] : []),
      condition4Proofs,forcedBaseGroups,placements,
      covers, rogueDigit: rogue[0]?.digit, spoilers: spoilers || [], legalAssignments: count,
      templateCheck: templateDigits.length > 0, templateEliminations, mirrorEliminations,
      directRules: direct, directSupport, conditionalLocks,
      templateSupport: [...pomSupport.values()].filter(item => templateEliminations.some(removal => removal.digit === item.digit)),
      lockedMembers: mode === 'Almost' ? [] : atoms([
        ...targets.flatMap(cell => digits
        .filter(digit => ctx.domains[cell].includes(digit) && geometry.crossLines.some(line => core.UNITS[line].includes(cell)
          && core.UNITS[line].filter(other => ctx.domains[other].includes(digit)
            && !base.some(source => ctx.peers[source].has(other))).every(other => other === cell)))
        .map(digit => ({ cell, digit }))),
        ...(lockedTargetRogue ? targets.filter(cell => ctx.domains[cell].includes(rogue[0].digit))
          .map(cell => ({ cell, digit: rogue[0].digit })) : []),
      ]),
      goodAssignments: good, spoiledAssignments: spoiled, knownDigits: known,
      crosslineValues,
      houseChecks: [...ctx.rejectedHouses].sort((a, b) => a - b),
      uniquenessArgument, xRuleArgument: xArgument, models,
      eliminations: ordinaryEliminations, support: atoms([
        ...base.flatMap((cell, index) => [...baseSupport[index]].map(digit => ({ cell, digit }))),
        ...targets.flatMap((cell, index) => [...targetSupport[index]].map(digit => ({ cell, digit }))),
        ...crossSupport.values(),
        ...mirrorSupport.values(),
        ...conditionalSupport,
      ]) };
  }

  // Intersect complete component models, never their already-derived removals.
  // Each surviving joint assignment must also satisfy every house together.
  function combine(ctx, components, mode, grid) {
    const results = [], seen = new Set();
    const queues=[[],[],[]];
    for (let i = 0; i < components.length; i++) for (let j = i + 1; j < components.length; j++) {
      const a = components[i], b = components[j];
      if (a.transpose !== b.transpose || a.base.some(cell => b.base.includes(cell))) continue;
      const coordinate = a.transpose ? col : row;
      if (Math.floor(coordinate(a.base[0]) / 3) !== Math.floor(coordinate(b.base[0]) / 3)) continue;
      if (coordinate(a.base[0]) === coordinate(b.base[0])) continue;
      queues[Number(Boolean(a.generalizedCross))+Number(Boolean(b.generalizedCross))].push([a,b]);
    }
    // Give parallel, mixed/parallel and mixed/mixed proofs turns before a
    // result cap can be filled entirely by the first category encountered.
    const pairs=[];
    for(let index=0;queues.some(queue=>index<queue.length);index++) for(const queue of queues) {
      if(index<queue.length) pairs.push(queue[index]);
    }
    for(const [a,b] of pairs) {
      const key = [a.base.join(','), b.base.join(','), a.targets.join(','), b.targets.join(','),
        a.crossLines.join(','),b.crossLines.join(',')].join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      let tested = 0, complete = true;
      const joint = [];
      const digits = [...new Set([...a.digits, ...b.digits])].sort((x, y) => x - y);
      const templateDigits = ctx.options.includePom !== false ? digits : [];
      const templateBudget = { checks: 0, limit: ctx.options.maxDoubleTemplateChecks || 500000 };
      const pomSupport = new Map();
      outer: for (const left of a.models) for (const right of b.models) {
        if (++tested > (ctx.options.maxDoubleAssignments || 12000)) { complete = false; break outer; }
        const truths = atoms([...left, ...right]);
        if (!ctx.feasible(truths)) continue;
        const check = conditionalTemplates(ctx, truths, templateDigits, templateBudget);
        if (!check.complete) { complete = false; break outer; }
        if (!check.valid) continue;
        joint.push(truths);
        for (const item of check.support) pomSupport.set(item.cell + ':' + item.digit, item);
      }
      if (!complete || !joint.length) continue;
      const support = [], eliminations = [], templateEliminations = [];
      const mirrors = new Set([...(a.mirrorCells || []), ...(b.mirrorCells || [])]);
      const ordinary = new Set([...a.eliminations, ...b.eliminations].map(item => item.cell + ':' + item.digit));
      let checks = 0;
      for (let cell = 0; cell < 81 && complete; cell++) if (!grid[cell]) for (const digit of ctx.domains[cell]) {
        const item = { cell, digit };
        let supported = false, houseSupported = false;
        for (const truths of joint) {
          if (++checks > (ctx.options.maxDoubleChecks || 60000)) { complete = false; break; }
          if (!ctx.feasible([...truths, item])) continue;
          houseSupported = true;
          const checkDigits = templateDigits.length && mirrors.has(cell) ? [...new Set([...templateDigits, digit])] : templateDigits;
          const check = conditionalTemplates(ctx, [...truths, item], checkDigits, templateBudget, false);
          if (!check.complete) { complete = false; break; }
          if (check.valid) { supported = true; break; }
        }
        if (!complete) break;
        if (supported) support.push(item);
        else if (!ordinary.has(cell + ':' + digit)) {
          eliminations.push(item);
          if (templateDigits.length && houseSupported) templateEliminations.push(item);
        }
      }
      if (!complete) continue;
      // Joint models can lock a mirror digit or cover that neither component
      // locks on its own. Recheck the structural rules against that same set.
      const jointDirect = [a,b].flatMap(component => directRules(ctx, component, joint, grid, mode));
      eliminations.push(...jointDirect.flatMap(entry => entry.eliminations)
        .filter(item => !ordinary.has(item.cell + ':' + item.digit)));
      if (!eliminations.length) continue;
      const additionalEliminations = atoms(eliminations);
      // A Double result shows its whole move, including its component effects.
      const allEliminations = atoms([...a.eliminations, ...b.eliminations, ...additionalEliminations]);
      const allDirect = [...(a.directRules || []), ...(b.directRules || []), ...jointDirect];
      const base = [...new Set([...a.base, ...b.base])], targets = [...new Set([...a.targets, ...b.targets])];
      const conditionalLocks=[...(a.conditionalLocks || []),...(b.conditionalLocks || [])];
      const cells = new Set([...base, ...targets, ...(a.mirrorCells || []), ...(b.mirrorCells || []), ...a.sCells, ...b.sCells,
        ...conditionalLocks.flatMap(lock=>lock.cells)]);
      results.push({ mode, name: mode === 'JR' ? 'Double JR' : 'Double SR', proofKind: 'double',
        classification: classify('Double Exocet', 'Joint target and cross-house proof'),
        components: [a, b].map(({ models, uniquenessArgument, xRuleArgument, ...component }) => component), base, targets,
        crossLines: [...new Set([...a.crossLines, ...b.crossLines])], digits,
        templateCheck: templateDigits.length > 0,
        templateEliminations: atoms([...(a.templateEliminations || []), ...(b.templateEliminations || []), ...templateEliminations]),
        directRules: allDirect, conditionalLocks, directSupport: atoms([...(a.directSupport || []), ...(b.directSupport || []),
          ...jointDirect.flatMap(entry => entry.cells.map(cell => ({ cell, digit: entry.digit })))]),
        mirrorEliminations: allEliminations.filter(item => mirrors.has(item.cell) && !base.includes(item.cell) && !targets.includes(item.cell)),
        templateSupport: atoms([...(a.templateSupport || []), ...(b.templateSupport || []),
          ...[...pomSupport.values()].filter(item => templateEliminations.some(removal => removal.digit === item.digit))]),
        targetGroups: [...(a.targetGroups || []), ...(b.targetGroups || [])],
        sCells: [...new Set([...a.sCells, ...b.sCells])], companions: [], spoilers: [],
        mirrorCells: [...new Set([...(a.mirrorCells || []), ...(b.mirrorCells || [])])].filter(cell => !base.includes(cell) && !targets.includes(cell)),
        covers: [...a.covers, ...b.covers], legalAssignments: joint.length,
        houseChecks: [...ctx.rejectedHouses].sort((x, y) => x - y),
        eliminations: allEliminations, additionalEliminations, support: support.filter(item => cells.has(item.cell)
          && (a.digits.includes(item.digit) || b.digits.includes(item.digit)
            || a.mirrorCells?.includes(item.cell) || b.mirrorCells?.includes(item.cell))), transpose: a.transpose });
      if (results.length >= (ctx.options.maxDoubleResults || 24)) return results;
    }
    return results;
  }

  function closedAhsNetwork(ctx, left, right, grid, inventory = null) {
    if (typeof core.ahsConstructor !== 'function') return null;
    const digits = left.digits.join(',');
    if (digits !== right.digits.join(',')) return null;
    const targetSet = new Set([...left.targets, ...right.targets]);
    const allAhs = (inventory || core.ahsConstructor(ctx.domains, { maxSize: 8, maxSizeFox: 8 }))
      .filter(ahs => !ahs.ahsAllCells.some(cell => grid[cell])
        && ahs.ahsDOF === 2
        && ahs.ahsDigits.join(',') === digits
        && ahs.ahsAllCells.some(cell => targetSet.has(cell)));
    const outside = ahs => [...new Set((ahs.rccList || [])
      .flatMap(rcc => rcc.rccDigits || [])
      .filter(digit => !left.digits.includes(digit)))].sort((a, b) => a - b);
    const choose = (items, count, start, picked, visit) => {
      if (picked.length === count) { visit([...picked]); return; }
      for (let index = start; index <= items.length - (count - picked.length); index += 1) {
        picked.push(items[index]); choose(items, count, index + 1, picked, visit); picked.pop();
      }
    };
    let found = null;
    choose(allAhs, 3, 0, [], selected => {
      if (found || new Set(selected.map(ahs => ahs.ahsSector)).size !== 3) return;
      const sets = selected.map(outside);
      if (sets.some(set => set.length !== 2)) return;
      const overlaps = [
        sets[0].filter(digit => sets[1].includes(digit)),
        sets[0].filter(digit => sets[2].includes(digit)),
        sets[1].filter(digit => sets[2].includes(digit)),
      ];
      if (overlaps.filter(pair => pair.length === 1).length !== 2
        || overlaps.some(pair => pair.length > 1)
        || overlaps.filter(pair => pair.length === 0).length !== 1) return;
      found = { nodes: selected, outsideDigits: sets, links: overlaps };
    });
    return found;
  }

  function generalizedAhsNetwork(ctx, components, grid, ahsCount = components.length + 1,
    combinationLimit = 20000, inventory = null, networkOptions = {}) {
    if (typeof core.ahsConstructor !== 'function' || components.length < 3) return null;
    const digits = components[0].digits.join(',');
    if (components.some(component => component.digits.join(',') !== digits)) return null;
    const rowOf = cell => Math.floor(cell / 9), colOf = cell => cell % 9;
    const stripOf = base => {
      if (base.every(cell => rowOf(cell) === rowOf(base[0]))) return 'band:' + Math.floor(rowOf(base[0]) / 3);
      if (base.every(cell => colOf(cell) === colOf(base[0]))) return 'stack:' + Math.floor(colOf(base[0]) / 3);
      return null;
    };
    const strip = stripOf(components[0].base);
    if (!strip || components.some(component => stripOf(component.base) !== strip)) return null;
    const allBases = components.flatMap(component => component.base);
    if (new Set(allBases).size !== allBases.length) return null;
    for (const left of components) for (const right of components) {
      if (left === right) continue;
      if (!left.targets.some(target => right.base.every(source => ctx.peers[source].has(target)))) return null;
    }
    const targetSet = new Set(components.flatMap(component => component.targets));
    const outsideByNode = new Map();
    const minAhsDof = Number.isInteger(networkOptions.minAhsDof) ? networkOptions.minAhsDof : 1;
    const maxAhsDof = Number.isInteger(networkOptions.maxAhsDof) ? networkOptions.maxAhsDof : 3;
    const allAhs = (inventory || core.ahsConstructor(ctx.domains, { maxSize: 10, maxSizeFox: 8 }))
      .filter(ahs => !ahs.ahsAllCells.some(cell => grid[cell])
        && ahs.ahsDigits.join(',') === digits
        && ahs.ahsAllCells.some(cell => targetSet.has(cell))
        && ahs.ahsDOF >= minAhsDof && ahs.ahsDOF <= maxAhsDof)
      .filter(ahs => {
        const values = [...new Set((ahs.rccList || [])
          .flatMap(rcc => rcc.rccDigits || [])
          .filter(digit => !components[0].digits.includes(digit)))].sort((a, b) => a - b);
        if (!values.length) return false;
        outsideByNode.set(ahs, values);
        return true;
      });
    const outside = ahs => [...new Set((ahs.rccList || [])
      .flatMap(rcc => rcc.rccDigits || [])
      .filter(digit => !components[0].digits.includes(digit)))].sort((a, b) => a - b);
    let combinations = 0;
    const choose = (items, count, start, picked, visit) => {
      if (combinations >= combinationLimit) return;
      if (picked.length === count) { combinations += 1; visit([...picked]); return; }
      for (let index = start; index <= items.length - (count - picked.length); index += 1) {
        picked.push(items[index]); choose(items, count, index + 1, picked, visit); picked.pop();
      }
    };
    // Build the RCC adjacency graph once. A connected RCC graph is a
    // necessary condition for the generalized AHS network and avoids
    // repeatedly rebuilding outside-digit sets during combination checks.
    const adjacency = allAhs.map((left, leftIndex) => {
      const leftDigits = new Set(outsideByNode.get(left) || []);
      return new Set(allAhs.flatMap((right, rightIndex) => {
        if (leftIndex === rightIndex) return [];
        const rightDigits = outsideByNode.get(right) || [];
        return rightDigits.some(digit => leftDigits.has(digit)) ? [rightIndex] : [];
      }));
    });
    const nodeIndex = new Map(allAhs.map((node, index) => [node, index]));
    const chooseConnected = (start, picked, visit) => {
      if (combinations >= combinationLimit) return;
      if (picked.length === ahsCount) {
        combinations += 1;
        visit([...picked]);
        return;
      }
      const remainingNeeded = ahsCount - picked.length;
      for (let index = start; index <= allAhs.length - remainingNeeded; index += 1) {
        const candidate = index;
        // Every chosen RCC node must still have a possible neighbour among
        // the selected nodes or the not-yet-selected suffix. This is only a
        // necessary connectivity check; the complete graph test below remains
        // the authoritative proof condition.
        const possible = picked.every(node => {
          const nodeIndexValue = nodeIndex.get(node);
          return picked.some(other => other !== node
            && adjacency[nodeIndexValue].has(nodeIndex.get(other)))
            || allAhs.slice(index + 1).some(other =>
              adjacency[nodeIndexValue].has(nodeIndex.get(other)));
        });
        if (!possible) continue;
        picked.push(allAhs[candidate]);
        chooseConnected(candidate + 1, picked, visit);
        picked.pop();
      }
    };
    let found = null;
    chooseConnected(0, [], selected => {
      if (found || new Set(selected.map(ahs => ahs.ahsSector)).size !== selected.length) return;
      const selectedIndexes = selected.map(node => nodeIndex.get(node));
      const connected = selectedIndexes.every(index => selectedIndexes.some(other =>
        other !== index && adjacency[index].has(other)));
      if (!connected) return;
      found = { nodes: selected,
        rccOutsideDigits: selected.map(node => outsideByNode.get(node) || []) };
    });
    return found;
  }

  function alsExocetName(baseCount) {
    return ['Exocet', 'Double Exocet', 'Triple Exocet', 'Quad Exocet'][baseCount - 1] || 'Linked Exocet';
  }

  function plainExocetLayout(record) {
    const baseCount = record.coverProof?.baseAls?.length
      || (record.proofKind === 'plain-double' ? record.components.length : 1);
    const covers = [...(record.coverProof?.covers || []), ...(record.coverProof?.extraAhs || [])];
    return { baseCount, covers: covers.slice(0, 3), almostCovers: covers.slice(3) };
  }

  function namePlainExocet(record) {
    const { almostCovers } = plainExocetLayout(record);
    if (!almostCovers.length) return record;
    const prefix = 'Almost '.repeat(almostCovers.length);
    return { ...record, name: prefix + record.name,
      classification: { ...record.classification, family: prefix + record.classification.family } };
  }

  function findLinkedNetworkResults(ctx, components, grid, options = {}) {
    if (!options.includeLinkedTemplateNetworks || components.length < 3) return [];
    const candidates = grid.flatMap((value, cell) => value ? []
      : ctx.domains[cell].map(digit => ({ cell, digit })));
    const results = [];
    const limit = options.maxLinkedTemplateNetworks || 12;
    const minAlsDof = Number.isInteger(options.minLinkedAlsDof) ? options.minLinkedAlsDof : 0;
    const maxAlsDof = Number.isInteger(options.maxLinkedAlsDof) ? options.maxLinkedAlsDof : 8;
    const primaryAhsCount = Math.max(1, Math.min(9,
      Number.isInteger(options.primaryLinkedAhs) ? options.primaryLinkedAhs : 3));
    const minPrimaryAhsDof = Number.isInteger(options.minLinkedAhsDof)
      ? options.minLinkedAhsDof : 1;
    const maxPrimaryAhsDof = Number.isInteger(options.maxLinkedAhsDof)
      ? options.maxLinkedAhsDof : 3;
    const minExtraAhsDof = Number.isInteger(options.minLinkedExtraAhsDof)
      ? options.minLinkedExtraAhsDof : minPrimaryAhsDof;
    const maxExtraAhsDof = Number.isInteger(options.maxLinkedExtraAhsDof)
      ? options.maxLinkedExtraAhsDof : maxPrimaryAhsDof;
    const eligibleComponents = components.filter(component => {
      const dof = component.alsProof?.dof ?? component.dof;
      return Number.isFinite(dof) && dof >= minAlsDof && dof <= maxAlsDof;
    });
    // Topology nodes with different digit alphabets can never participate in
    // the same network.  Bucket them before combination so the search never
    // spends time generating and rejecting cross-signature tuples.
    const componentBuckets = new Map();
    for (const component of eligibleComponents) {
      const signature = (component.digits || []).join(',');
      const bucket = componentBuckets.get(signature) || [];
      bucket.push(component);
      componentBuckets.set(signature, bucket);
    }
    const ahsInventory = options.ahsInventory || core.ahsConstructor(ctx.domains, { maxSize: 10, maxSizeFox: 8 });
    const ahsBuckets = new Map();
    for (const node of ahsInventory) {
      const signature = (node.ahsDigits || []).join(',');
      const bucket = ahsBuckets.get(signature) || [];
      bucket.push(node);
      ahsBuckets.set(signature, bucket);
    }
    const maxComponents = options.maxLinkedAls || 4;
    const minAhs = Math.max(3, options.minLinkedAhs || 3);
    const maxAhs = Math.min(9, Math.max(minAhs, options.maxLinkedAhs || 6));
    const ahsCombinationLimit = options.maxLinkedAhsChecks || 20000;
    const baseCombinationLimit = options.maxLinkedBaseChecks || 20000;
    let baseCombinations = 0;
    const choose = (items, count, start, picked, visit) => {
      if (baseCombinations >= baseCombinationLimit) return;
      if (picked.length === count) { baseCombinations += 1; visit([...picked]); return; }
      for (let index = start; index <= items.length - (count - picked.length); index += 1) {
        picked.push(items[index]); choose(items, count, index + 1, picked, visit); picked.pop();
      }
    };
    for (const bucket of componentBuckets.values()) {
      if (bucket.length < 3) continue;
      for (let count = 3; count <= Math.min(bucket.length, maxComponents) && results.length < limit; count += 1) {
      choose(bucket, count, 0, [], selected => {
        if (results.length >= limit) return;
        for (let ahsCount = minAhs; ahsCount <= maxAhs && results.length < limit; ahsCount += 1) {
          const network = generalizedAhsNetwork(ctx, selected, grid, ahsCount, ahsCombinationLimit,
            ahsBuckets.get(selected[0].digits.join(',')) || [], {
              minAhsDof: Math.min(minPrimaryAhsDof, minExtraAhsDof),
              maxAhsDof: Math.max(maxPrimaryAhsDof, maxExtraAhsDof),
            });
          if (!network) continue;
          const primaryAhs = network.nodes.slice(0, primaryAhsCount);
          const extraAhsNodes = network.nodes.slice(primaryAhsCount);
          if (primaryAhs.some(node => node.ahsDOF < minPrimaryAhsDof || node.ahsDOF > maxPrimaryAhsDof)
            || extraAhsNodes.some(node => node.ahsDOF < minExtraAhsDof || node.ahsDOF > maxExtraAhsDof)) continue;
          const digits = selected[0].digits;
          const base = selected.flatMap(component => component.base);
          const covers = coverNodesFromHouses(ctx, grid, network.nodes.map(node =>
            ({ sector: node.ahsSector, digits: node.ahsDigits })));
          const verified = verifyCoverSupport(ctx, base, digits, covers, [], candidates,
            options.maxLinkedCoverStates || 96000);
          if (!verified) continue;
          const eliminations = candidates.filter(item => !verified.support.has(coverAtomKey(item)));
          if (!eliminations.length) continue;
          // Champagne topology uses three primary AHS covers regardless of
          // the number of ALS base nodes.  Any fourth or later AHS is +K and
          // therefore belongs to the Almost branch.
          const extraAhs = Math.max(0, ahsCount - primaryAhsCount);
          const name = 'Almost '.repeat(extraAhs) + alsExocetName(count);
          results.push({
            mode: 'Plain', name: name + ' · ALS/AHS DOF', proofKind: 'linked-network',
            classification: classify(name, 'Verified ALS/AHS covers'), components: selected,
            base, targets: [], digits, crossLines: [], sCells: [], companions: [],
            spoilers: [], support: [], legalAssignments: verified.count, eliminations,
            placements: placementsFromRemovals(ctx.domains, grid, eliminations),
            coverProof: { covers, baseAls: selected.map(component => component.alsProof),
              extraAhs: extraAhs ? extraAhsNodes.map(node => ({
                sector: node.ahsSector, cells: [...node.ahsAllCells], digits: [...node.ahsDigits],
                dof: node.ahsDOF,
              })) : [], removals: eliminations },
          });
        }
      });
    }
    }
    return results;
  }

  function findPlainCovers(ctx, grid, als, options = {}) {
    const { base, digits, dof, sector } = als;
    const maxDigits = options.maxPlainBaseDigits || 6;
    if (base.length !== 2 || digits.length < 3 || digits.length > maxDigits) return [];
    const visitLimit = options.maxPlainCoverStates
      || Math.min(96000, digits.length <= 4 ? 16000 : 24000 * (digits.length - 3));
    const results = [];
    const seen = new Set();
    const offsets = core.Rx[base[0]] === core.Rx[base[1]] ? [9, 0] : [0, 9];
    const eligible = cell => !grid[cell] && !base.includes(cell)
      && base.every(source => !ctx.peers[source].has(cell));
    const eligibleCells = grid.map((_, cell) => eligible(cell));
    const usefulTarget = eligibleCells.map((allowed, cell) =>
      allowed && ctx.domains[cell].some(digit => !digits.includes(digit)));
    const baseAssignments = ctx.domains[base[0]].flatMap(first =>
      ctx.domains[base[1]].filter(second => first !== second).map(second => [
        { cell: base[0], digit: first }, { cell: base[1], digit: second },
      ]));

    function hasCoverMatching(choices, offset) {
      // Different digits in a house need different cells. Match each digit
      // to a seat using the masks of its available positions in this line.
      const masks = choices.map(items => items.reduce((mask, item) =>
        mask | (1 << (offset === 0 ? col(item.cell) : row(item.cell))), 0));
      const owners = new Int8Array(9).fill(-1);
      let seen = 0;
      function match(digitIndex) {
        let remaining = masks[digitIndex] & ~seen;
        while (remaining) {
          const bit = remaining & -remaining;
          seen |= bit;
          const seat = 31 - Math.clz32(bit);
          if (owners[seat] === -1 || match(owners[seat])) {
            owners[seat] = digitIndex;
            return true;
          }
          remaining &= ~seen;
        }
        return false;
      }
      return masks.every((_, index) => {
        seen = 0;
        return match(index);
      });
    }

    for (const offset of offsets) {
      const lines = Array.from({ length: 9 }, (_, line) => {
        const sector = line + offset;
        const choices = digits.map(digit => core.UNITS[sector].filter(cell => ctx.domains[cell].includes(digit))
          .map(cell => ({ cell, digit })));
        return { sector, choices, atoms: choices.flat(), byAssignment: new Map() };
      });
      // ALS already exposes the per-digit RCC peer footprint. Use it only as
      // a search-ordering score: it cannot reject a line triple because the
      // complete cover verifier remains the authority. Promising cover lines
      // are visited first, which matters when the result budget is bounded.
      const rccPressure = new Uint16Array(81);
      for (const rcc of als.node?.rccList || []) {
        for (const cell of rcc.rccPotentialElim || []) rccPressure[cell] += 1;
      }
      const lineTriples = [];
      for (let a = 0; a < 7; a += 1) for (let b = a + 1; b < 8; b += 1) for (let c = b + 1; c < 9; c += 1) {
        const score = [a, b, c].reduce((total, index) => total
          + lines[index].atoms.reduce((lineTotal, item) =>
            lineTotal + (eligibleCells[item.cell] ? rccPressure[item.cell] : 0), 0), 0);
        lineTriples.push({ indexes: [a, b, c], score });
      }
      lineTriples.sort((left, right) => right.score - left.score);
      function lineChoices(line, assignment) {
        if (!line.byAssignment.has(assignment)) {
          const choices = line.choices.map(items =>
            items.filter(item => assignment.every(other => ctx.distinct(item, other))));
          line.byAssignment.set(assignment, hasCoverMatching(choices, offset) ? choices : null);
        }
        return line.byAssignment.get(assignment);
      }
      for (const triple of lineTriples) {
        const [a, b, c] = triple.indexes;
        const linesUsed = [lines[a], lines[b], lines[c]];
        if (linesUsed.some(line => line.choices.some(items => !items.length))) continue;
        // Twin cover cells can lose a base digit even when every candidate
        // already belongs to the base alphabet.
        const twinLines = digits.length === 4 && base.every(cell => ctx.domains[cell].length === digits.length)
          ? linesUsed.map(line => core.UNITS[line.sector].filter(cell => !grid[cell] && !base.includes(cell)
            && ctx.domains[cell].length === digits.length && digits.every(digit => ctx.domains[cell].includes(digit))))
            .filter(cells => cells.length === 2)
          : [];
        let unsupported = twinLines.length >= 2
          ? twinLines.flatMap(cells => cells.flatMap(cell => digits.map(digit => ({ cell, digit }))))
          : [];
        if (!unsupported.length) {
          const possibleTargets = new Set(linesUsed.flatMap(line => line.atoms
            .filter(item => eligibleCells[item.cell]).map(item => item.cell)));
          if (possibleTargets.size < 2 || ![...possibleTargets].some(cell => usefulTarget[cell])) continue;
        }
        const position = cell => offset === 0 ? col(cell) : row(cell);
        const seatBit = new Uint32Array(81);
        linesUsed.forEach(({ sector }, index) => {
          for (const cell of core.UNITS[sector]) seatBit[cell] = 1 << (9 * index + position(cell));
        });
        const selected = [];
        let required = null;
        let visited = 0;
        let count = 0;
        // Every solution supplies one occurrence per digit in each cover.
        // Intersect the occupied cells across all assignments to find targets.
        const check = (choices, index, occupied, baseAssignment) => {
          if (++visited > visitLimit) return false;
          if (index === choices.length) {
            count += 1;
            required = required === null
              ? selected.flatMap(tuple => tuple.items).map(item => item.cell).filter(cell => eligibleCells[cell])
              : required.filter(cell => occupied & seatBit[cell]);
            unsupported = unsupported.filter(item => !baseAssignment.every(other => ctx.distinct(item, other))
              || !selected.every(tuple => tuple.items.every(other => ctx.distinct(item, other))));
            return unsupported.length > 0
              || (required.length >= 2 && required.some(cell => usefulTarget[cell]));
          }
          for (const tuple of choices[index]) {
            if (occupied & tuple.mask) continue;
            selected.push(tuple);
            const complete = check(choices, index + 1, occupied | tuple.mask, baseAssignment);
            selected.pop();
            if (!complete) return false;
          }
          return true;
        };
        let complete = true;
        for (const assignment of baseAssignments) {
          const groups = linesUsed.map(line => lineChoices(line, assignment));
          if (groups.some(choices => choices === null)) continue;
          // Assemble each digit's compatible placements across the three
          // covers first. The joint walk only needs to test disjoint seats
          // between distinct digits.
          const choices = [];
          for (let index = 0; index < digits.length; index++) {
            const tuples = [];
            for (const first of groups[0][index]) for (const second of groups[1][index]) {
              if (ctx.peers[first.cell].has(second.cell)) continue;
              for (const third of groups[2][index]) {
                if (ctx.peers[first.cell].has(third.cell) || ctx.peers[second.cell].has(third.cell)) continue;
                tuples.push({
                  items: [first, second, third],
                  mask: seatBit[first.cell] | seatBit[second.cell] | seatBit[third.cell],
                });
              }
            }
            if (!tuples.length) break;
            choices.push(tuples);
          }
          if (choices.length !== digits.length) continue;
          choices.sort((left, right) => left.length - right.length);
          complete = check(choices, 0, 0, assignment);
          if (!complete) break;
        }
        if (!complete || !count) continue;
        const confined = required.length >= 2 ? required : [];
        const targets = [...new Set([...confined, ...unsupported.map(item => item.cell)])].sort((left, right) => left - right);
        const eliminations = atoms([...confined.sort((left, right) => left - right).flatMap(cell => ctx.domains[cell]
          .filter(digit => !digits.includes(digit)).map(digit => ({ cell, digit }))), ...unsupported]);
        if (!eliminations.length) continue;
        const covers = linesUsed.map(({ sector, atoms }) => ({ sector, atoms }));
        const baseCandidates = grid.flatMap((value, cell) => value ? []
          : digits.filter(digit => ctx.domains[cell].includes(digit)).map(digit => ({ cell, digit })));
        const checked = verifyCoverSupport(ctx, base, digits, covers, [], baseCandidates, visitLimit);
        if (checked) {
          const removed = new Set(eliminations.map(coverAtomKey));
          for (const item of baseCandidates) {
            const key = coverAtomKey(item);
            if (!removed.has(key) && !checked.support.has(key)) eliminations.push(item);
          }
        }
        const key = eliminations.map(item => item.cell + ':' + item.digit).join(',');
        if (seen.has(key)) continue;
        seen.add(key);
        results.push({
          mode: 'Plain', name: 'Exocet · ALS/AHS DOF', proofKind: 'als-ahs-cover',
          classification: classify('Exocet', 'ALS/AHS DOF cover'),
          base, targets, digits, legalAssignments: count, eliminations,
          placements: placementsFromRemovals(ctx.domains, grid, eliminations),
          support: [], spoilers: [], sCells: [], companions: [], crossLines: [],
          alsProof: { cells: base, digits, dof, sector,
            rccList: (als.node?.rccList || []).map(rcc => ({
              digit: rcc.rccDigit, cells: [...(rcc.rccCells || [])],
              sectors: [...(rcc.rccSectors || [])],
              potentialElim: [...(rcc.rccPotentialElim || [])],
            })) },
          coverProof: { covers, removals: eliminations },
        });
      }
    }
    return results;
  }

  const coverAtomKey = ({ cell, digit }) => cell * 10 + digit;

  // Add one direct box-line consequence of the verified Exocet removals.
  // The newly found BLR candidates are not reused for another BLR pass.
  function exocetBoxLineReductions(ctx, grid, record) {
    const eliminations = record.eliminations || [];
    const removed = new Set(eliminations.map(coverAtomKey));
    const additions = new Map();
    const proofs = [];
    // A structural reduction is only an extension of the verified Exocet
    // proof when its source house is one of the verified cover houses and the
    // same digit was already removed there by that proof.  This prevents a
    // generic box/line scan from importing unrelated digits or eliminations.
    const coverSectors = new Set((record.coverProof?.covers || [])
      .map(node => node.sector).filter(Number.isInteger));
    const sourceHasDigit = (sector, digit) => {
      const unit = core.UNITS[sector] || [];
      return eliminations.some(item => item.digit === digit && unit.includes(item.cell));
    };
    const has = (cell, digit) => !grid[cell] && ctx.domains[cell].includes(digit)
      && !removed.has(coverAtomKey({ cell, digit }));
    const add = (cell, digit, proof) => {
      const key = coverAtomKey({ cell, digit });
      if (removed.has(key) || additions.has(key)) return;
      additions.set(key, { cell, digit });
      proof.eliminations.push({ cell, digit });
    };
    const scanLine = (unit, sector) => {
      if (!coverSectors.has(sector)) return;
      for (let digit = 1; digit <= 9; digit += 1) {
        if (!sourceHasDigit(sector, digit)) continue;
        const locked = unit.filter(cell => has(cell, digit));
        if (locked.length < 2) continue;
        const boxes = [...new Set(locked.map(cell => core.Bxy[cell]))];
        if (boxes.length !== 1) continue;
        const proof = { digit, sourceSector: sector, lockedCells: locked, eliminations: [] };
        for (const cell of core.BOXES[boxes[0]]) if (!unit.includes(cell)) add(cell, digit, proof);
        if (proof.eliminations.length) proofs.push(proof);
      }
    };
    core.ROWS.forEach((unit, row) => scanLine(unit, row));
    core.COLS.forEach((unit, col) => scanLine(unit, 9 + col));
    core.BOXES.forEach((unit, box) => {
      const sector = 18 + box;
      if (!coverSectors.has(sector)) return;
      for (let digit = 1; digit <= 9; digit += 1) {
        if (!sourceHasDigit(sector, digit)) continue;
        const locked = unit.filter(cell => has(cell, digit));
        if (locked.length < 2) continue;
        const rows = [...new Set(locked.map(cell => core.Rx[cell]))];
        const cols = [...new Set(locked.map(cell => core.Cy[cell]))];
        if (rows.length === 1) {
          const proof = { digit, sourceSector: 18 + box, lockedCells: locked, eliminations: [] };
          for (const cell of core.ROWS[rows[0]]) if (!unit.includes(cell)) add(cell, digit, proof);
          if (proof.eliminations.length) proofs.push(proof);
        }
        if (cols.length === 1) {
          const proof = { digit, sourceSector: 18 + box, lockedCells: locked, eliminations: [] };
          for (const cell of core.COLS[cols[0]]) if (!unit.includes(cell)) add(cell, digit, proof);
          if (proof.eliminations.length) proofs.push(proof);
        }
      }
    });
    return { eliminations: [...additions.values()], proofs };
  }

  function coverNodesFromHouses(ctx, grid, nodes) {
    return nodes.map(node => {
      const occurrences = core.UNITS[node.sector].flatMap(cell => node.digits
        .filter(digit => ctx.domains[cell].includes(digit)).map(digit => ({ cell, digit })));
      return { ...node, atoms: occurrences.filter(item => !grid[item.cell]),
        fixed: occurrences.filter(item => grid[item.cell]) };
    });
  }

  function verifyCoverSupport(ctx, base, digits, covers, baseAhs, candidates, visitLimit, checkHouses = false) {
    const nodeKey = node => [node.sector ?? '', (node.digits || []).join(','),
      (node.atoms || []).map(item => `${item.cell}:${item.digit}`).sort().join(','),
      (node.fixed || []).map(item => `${item.cell}:${item.digit}`).sort().join(',')].join('|');
    const cacheKey = [base.join(','), digits.join(','), checkHouses ? 'houses' : 'plain',
      covers.map(nodeKey).join('~'), baseAhs.map(nodeKey).join('~'),
      candidates.map(item => `${item.cell}:${item.digit}`).sort().join(',')].join('||');
    const cached = ctx.coverSupportCache?.get(cacheKey);
    if (cached) return { support: new Set(cached.support), count: cached.count };
    const choices = [...covers.map(cover => ({ ...cover, digits })), ...baseAhs]
      .flatMap(node => node.digits.map(digit => [...node.atoms, ...(node.fixed || [])]
        .filter(item => item.digit === digit)))
      .sort((a, b) => a.length - b.length);
    const support = new Set();
    const truths = [];
    let visits = 0;
    let count = 0;
    function walk(index) {
      if (support.size === candidates.length) return true;
      if (++visits > visitLimit) return false;
      if (index === choices.length) {
        count += 1;
        for (const item of candidates) {
          const id = coverAtomKey(item);
          if (!support.has(id) && truths.every(other => ctx.distinct(item, other))
            && (!checkHouses || ctx.feasible([...truths, item]))) support.add(id);
        }
        return true;
      }
      for (const item of choices[index]) {
        if (!truths.every(other => ctx.distinct(item, other))) continue;
        truths.push(item);
        const complete = walk(index + 1);
        truths.pop();
        if (!complete) return false;
      }
      return true;
    }
    function assignBase(index) {
      if (index === base.length) return walk(0);
      const cell = base[index];
      for (const digit of ctx.domains[cell]) {
        const item = { cell, digit };
        if (!truths.every(other => ctx.distinct(item, other))) continue;
        truths.push(item);
        const complete = assignBase(index + 1);
        truths.pop();
        if (!complete) return false;
      }
      return true;
    }
    if (!assignBase(0)) return null;
    if (!count) return null;
    const result = { support, count };
    if (ctx.coverSupportCache) {
      if (ctx.coverSupportCache.size >= 4000) ctx.coverSupportCache.clear();
      ctx.coverSupportCache.set(cacheKey, { support: new Set(support), count });
    }
    return result;
  }

  function preferVerifiedDoubleCovers(ctx, grid, doubles, coverResults) {
    const candidates = grid.flatMap((value, cell) => value ? []
      : ctx.domains[cell].map(digit => ({ cell, digit })));
    const groupKey = record => [...record.base].sort((a, b) => a - b).join(',');
    const groups = new Map();
    for (const record of doubles) {
      const key = groupKey(record);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(record);
    }
    const results = [];
    for (const group of groups.values()) {
      const uncovered = [];
      for (const record of group) {
        const network = record.plainDoubleProof.closedAhsNetwork;
        if (!network) {
          uncovered.push(record);
          continue;
        }
        const covers = coverNodesFromHouses(ctx, grid, network.nodes);
        const previous = atoms([...record.eliminations, ...record.components.flatMap(component => component.eliminations)]);
        const local = verifyCoverSupport(ctx, record.base, record.digits, covers, [], previous, 96000);
        const remaining = local && previous.filter(item => local.support.has(coverAtomKey(item)));
        const matched = remaining?.length
          ? verifyCoverSupport(ctx, record.base, record.digits, covers, [], remaining, 96000, true) : null;
        if (local && (!remaining.length || (matched && !matched.support.size))) {
          results.push({ ...record, eliminations: previous,
            placements: placementsFromRemovals(ctx.domains, grid, previous),
            coverProof: { covers, baseAls: record.components.map(component => component.alsProof),
              houseCheckedRemovals: remaining, removals: previous } });
        } else {
          // Keep the reciprocal-target proof available when the proposed
          // AHS footprint does not independently verify its removals.
          const { closedAhsNetwork, ...plainDoubleProof } = record.plainDoubleProof;
          uncovered.push({ ...record, name: 'Double Exocet', plainDoubleProof });
        }
      }
      if (!uncovered.length) continue;
      const record = uncovered[0];
      const components = record.components;
      const sources = coverResults.filter(single => single.digits.join() === record.digits.join()
        && components.some(component => component.base.join() === single.base.join()));
      const previous = atoms(uncovered.flatMap(item => item.eliminations));
      let replacement;
      for (const source of sources) {
        const { covers } = source.coverProof;
        const verified = verifyCoverSupport(ctx, record.base, record.digits, covers, [], candidates, 24000);
        if (!verified) continue;
        const remaining = previous.filter(item => verified.support.has(coverAtomKey(item)));
        if (remaining.length) {
          const checked = verifyCoverSupport(ctx, record.base, record.digits, covers, [], remaining, 24000, true);
          if (!checked || checked.support.size) continue;
        }
        const eliminations = atoms([...candidates.filter(item => !verified.support.has(coverAtomKey(item))), ...remaining]);
        if (!eliminations.length) continue;
        replacement = {
          mode: 'Plain', name: 'Double Exocet · ALS/AHS DOF', proofKind: 'two-als-cover-double',
          classification: classify('Double Exocet', 'Two ALS bases and verified AHS covers'),
          base: record.base, targets: [], digits: record.digits, components,
          legalAssignments: verified.count, eliminations,
          placements: placementsFromRemovals(ctx.domains, grid, eliminations),
          support: [], spoilers: [], sCells: [], companions: [], crossLines: [],
          coverProof: { covers, baseAls: components.map(component => component.alsProof),
            houseCheckedRemovals: remaining, removals: eliminations },
        };
        break;
      }
      results.push(...(replacement ? [replacement] : uncovered));
    }
    return results;
  }

  function findReciprocalAlsCovers(ctx, grid, doubles, alsBases) {
    const candidates = grid.flatMap((value, cell) => value ? []
      : ctx.domains[cell].map(digit => ({ cell, digit })));
    const results = [];
    const seen = new Set();
    let checks = 0;
    for (const record of doubles) {
      if (record.coverProof || record.proofKind !== 'plain-double') continue;
      const rowBases = record.components.every(({ base }) => base.every(cell => row(cell) === row(base[0])));
      const sectors = [...new Set(record.targets.map(cell => rowBases ? 9 + col(cell) : row(cell)))].sort((a, b) => a - b);
      if (sectors.length !== 3) continue;
      const { digits } = record;
      const bases = record.components.map(component => component.alsProof);
      const base = record.base;
      const covers = coverNodesFromHouses(ctx, grid, sectors.map(sector => ({ sector, digits })));
      const verify = (cells, proposed) =>
        verifyCoverSupport(ctx, cells, digits, [], covers, proposed, 64000);
      const baseline = verify(base, candidates);
      if (!baseline) continue;
      const removals = proof => candidates.filter(item => !proof.support.has(coverAtomKey(item)));
      const baselineRemovals = removals(baseline);
      // Test just the consequences of the displayed sets. The reciprocal
      // template result stays available for any deductions this proof lacks.
      function emit(extra, proof, eliminations) {
        if (!eliminations.length) return;
        const baseAls = [...bases, ...extra];
        const cells = baseAls.flatMap(node => node.cells);
        const key = [cells.slice().sort((a, b) => a - b).join(), sectors.join(),
          eliminations.map(coverAtomKey).join()].join('|');
        if (seen.has(key)) return;
        seen.add(key);
        const family = alsExocetName(baseAls.length);
        const placements = placementsFromRemovals(ctx.domains, grid, eliminations);
        const proofCells = new Set([...cells, ...covers.flatMap(node => node.atoms.map(item => item.cell))]);
        const removed = new Set(eliminations.map(coverAtomKey));
        // Follow only the placements established by the cover proof itself.
        // Peer removals do not generate another round of proof placements.
        const promotionPeerRemovals = atoms(placements.filter(item => proofCells.has(item.cell))
          .flatMap(({ cell, digit }) => [...ctx.peers[cell]]
            .filter(peer => !grid[peer] && ctx.domains[peer].includes(digit) && !removed.has(peer * 10 + digit))
            .map(peer => ({ cell: peer, digit }))));
        results.push({ mode: 'Plain', name: family + ' · ALS/AHS DOF', proofKind: 'reciprocal-als-cover',
          classification: classify(family, 'Verified ALS/AHS covers'),
          base: cells, targets: [], digits, crossLines: [], sCells: [], companions: [], spoilers: [],
          support: [], legalAssignments: proof.count, eliminations,
          placements, promotionPeerRemovals,
          coverProof: { covers, baseAls, removals: eliminations } });
      }
      const necessary = baselineRemovals.filter(item => bases.every(omitted => {
        const without = verify(base.filter(cell => !omitted.cells.includes(cell)), [item]);
        return without?.support.has(coverAtomKey(item));
      }));
      if (!necessary.length) continue;
      emit([], baseline, baselineRemovals);
      const eligible = (cells, values) => cells.every(cell => !base.includes(cell))
        && values.length >= 3 && values.length <= 6
        && values.filter(digit => !digits.includes(digit)).length <= 1;
      const pool = new Map();
      for (const node of alsBases) {
        if (node.base.length !== 2 || !eligible(node.base, node.digits)) continue;
        pool.set(node.base.join(), { cells: node.base, digits: node.digits, dof: node.dof });
      }
      for (const [cell, values] of ctx.domains.entries()) {
        if (!grid[cell] && eligible([cell], values)) pool.set(String(cell),
          { cells: [cell], digits: values, dof: values.length - 1 });
      }
      const extras = [...pool.values()];
      const supportedBefore = candidates.filter(item => baseline.support.has(coverAtomKey(item)));
      const singles = new Map();
      for (const node of extras) {
        if (++checks > 400) return results;
        const proof = verify([...base, ...node.cells], supportedBefore);
        if (!proof) continue;
        singles.set(node, proof);
        if (supportedBefore.some(item => !proof.support.has(coverAtomKey(item)))) {
          emit([node], proof, [...baselineRemovals, ...supportedBefore.filter(item => !proof.support.has(coverAtomKey(item)))]);
        }
      }
      for (const [index, left] of extras.entries()) for (const right of extras.slice(index + 1)) {
        if (left.cells.length !== 2 || right.cells.length !== 2 || left.digits.join() !== right.digits.join()) continue;
        if (left.cells.some(cell => right.cells.includes(cell))) continue;
        const cells = [...left.cells, ...right.cells];
        if (!core.UNITS.some(unit => cells.every(cell => unit.includes(cell)))) continue;
        const leftProof = singles.get(left), rightProof = singles.get(right);
        if (!leftProof || !rightProof) continue;
        const jointlyTested = supportedBefore.filter(item =>
          leftProof.support.has(coverAtomKey(item)) && rightProof.support.has(coverAtomKey(item)));
        if (!jointlyTested.length) continue;
        if (++checks > 400) return results;
        const proof = verify([...base, ...cells], supportedBefore);
        if (proof && jointlyTested.some(item => !proof.support.has(coverAtomKey(item)))) {
          emit([left, right], proof, [...baselineRemovals, ...supportedBefore.filter(item => !proof.support.has(coverAtomKey(item)))]);
        }
      }
    }
    return results;
  }

  function findThreeAlsCoverResults(ctx, grid, alsBases, options) {
    if (!options.includeLinkedTemplateNetworks || (options.maxLinkedAls || 3) < 3) return [];
    const groups = new Map();
    for (const als of alsBases) {
      const { base, digits } = als;
      if (base.length !== 2 || digits.length < 3 || digits.length > (options.maxPlainBaseDigits || 6)
        || box(base[0]) !== box(base[1])) continue;
      const horizontal = row(base[0]) === row(base[1]);
      if (!horizontal && col(base[0]) !== col(base[1])) continue;
      const line = horizontal ? row(base[0]) : col(base[0]);
      const groupKey = [horizontal, Math.floor(line / 3), digits.join('')].join(':');
      if (!groups.has(groupKey)) groups.set(groupKey, { horizontal, digits, lines: [[], [], []] });
      groups.get(groupKey).lines[line % 3].push(als);
    }
    const candidates = grid.flatMap((value, cell) => value ? []
      : ctx.domains[cell].map(digit => ({ cell, digit })));
    const visitLimit = options.maxLinkedCoverStates || 96000;
    const resultLimit = options.maxLinkedTemplateNetworks || 12;
    const maxChecks = options.maxThreeAlsCoverChecks || 160;
    const results = [];
    let checks = 0;
    for (const { horizontal, digits, lines } of groups.values()) {
      if (lines.some(line => !line.length)) continue;
      const houses = Array.from({ length: 9 }, (_, i) => ({ sector: i + (horizontal ? 9 : 0), digits }));
      const covers = coverNodesFromHouses(ctx, grid, houses).filter(node => {
        const size = new Set([...node.atoms, ...node.fixed].map(item => item.cell)).size;
        return size >= digits.length + 1 && size <= digits.length + 3
          && digits.every(digit => [...node.atoms, ...node.fixed].some(item => item.digit === digit));
      });
      if (covers.length < 4) continue;
      for (const first of lines[0]) for (const second of lines[1]) for (const third of lines[2]) {
        const bases = [first, second, third];
        if (new Set(bases.map(node => box(node.base[0]))).size !== 3) continue;
        const base = bases.flatMap(node => node.base);
        for (let a = 0; a < covers.length - 3; a += 1) for (let b = a + 1; b < covers.length - 2; b += 1) {
          for (let c = b + 1; c < covers.length - 1; c += 1) for (let d = c + 1; d < covers.length; d += 1) {
            const used = [covers[a], covers[b], covers[c], covers[d]];
            const footprint = new Set(used.flatMap(node => node.atoms.map(item => item.cell)));
            if (bases.some(node => !node.base.some(cell => footprint.has(cell)))) continue;
            if (++checks > maxChecks) return results;
            const joint = verifyCoverSupport(ctx, base, digits, used, [], candidates, visitLimit);
            if (!joint) continue;
            const eliminations = candidates.filter(item => !joint.support.has(coverAtomKey(item)));
            if (!eliminations.length) continue;
            let needsThree = eliminations;
            for (const omitted of bases) {
              const pair = verifyCoverSupport(ctx, base.filter(cell => !omitted.base.includes(cell)),
                digits, used, [], needsThree, visitLimit);
              needsThree = pair ? needsThree.filter(item => pair.support.has(coverAtomKey(item))) : [];
              if (!needsThree.length) break;
            }
            if (!needsThree.length) continue;
            results.push({
              mode: 'Plain', name: 'Triple Exocet · ALS/AHS DOF', proofKind: 'three-als-cover-triple',
              classification: classify('Triple Exocet', 'Three ALS bases and verified AHS covers'),
              base, targets: [], digits, crossLines: [], sCells: [], companions: [],
              spoilers: [], support: [], legalAssignments: joint.count, eliminations,
              placements: placementsFromRemovals(ctx.domains, grid, eliminations),
              coverProof: { covers: used, baseAls: bases.map(als => ({ cells: als.base, digits, dof: als.dof })),
                needsThree, removals: eliminations },
            });
            if (results.length >= resultLimit) return results;
          }
        }
      }
    }
    return results;
  }

  function createMixedCoverVerifier(ctx, grid) {
    const candidates = grid.flatMap((value, cell) => value ? []
      : ctx.domains[cell].map(digit => ({ cell, digit })));
    const words = Math.ceil(candidates.length / 32);
    const conflicts = new Map();
    const unsupportedByAtom = new Map();

    function conflictsFor(id) {
      if (!conflicts.has(id)) {
        const digit = id % 10, cell = Math.floor(id / 10);
        const blocked = new Uint8Array(810);
        // Intersecting covers may satisfy two requirements with the same atom.
        for (const other of DIGITS) if (other !== digit) blocked[cell * 10 + other] = 1;
        for (const peer of ctx.peers[cell]) blocked[peer * 10 + digit] = 1;
        conflicts.set(id, blocked);
      }
      return conflicts.get(id);
    }

    function supportMaskFor(id) {
      if (!unsupportedByAtom.has(id)) {
        const mask = new Uint32Array(words);
        const blocked = conflictsFor(id);
        candidates.forEach((item, i) => {
          if (blocked[coverAtomKey(item)]) mask[i >>> 5] |= 1 << (i & 31);
        });
        unsupportedByAtom.set(id, mask);
      }
      return unsupportedByAtom.get(id);
    }

    function verify(base, digits, covers, extras, visitLimit) {
      const groups = [
        ...base.map(cell => ctx.domains[cell].map(digit => coverAtomKey({ cell, digit }))),
        ...[...covers.map(cover => ({ ...cover, digits })), ...extras].flatMap(node =>
          node.digits.map(digit => [...node.atoms, ...(node.fixed || [])]
            .filter(item => item.digit === digit).map(coverAtomKey))),
      ].sort((a, b) => a.length - b.length);
      if (groups.some(group => !group.length)) return null;

      const domains = [Uint16Array.from(groups, group => (1 << group.length) - 1),
        ...groups.map(() => new Uint16Array(groups.length))];
      const selected = [];
      const updatesByAtom = new Map();
      const support = new Set();
      const missing = new Uint32Array(words);
      candidates.forEach((_, i) => { missing[i >>> 5] |= 1 << (i & 31); });
      let count = 0, visits = 0;

      function updatesFor(id) {
        if (!updatesByAtom.has(id)) {
          const blocked = conflictsFor(id);
          const updates = [];
          groups.forEach((group, index) => {
            const mask = group.reduce((bits, atom, i) => bits | (blocked[atom] << i), 0);
            if (mask) updates.push({ index, mask });
          });
          updatesByAtom.set(id, updates);
        }
        return updatesByAtom.get(id);
      }

      function walk(depth) {
        // Full support means there can be no elimination. A budget hit
        // with missing support is inconclusive and must return no proof.
        if (support.size === candidates.length) return true;
        if (++visits > visitLimit) return false;
        if (depth === groups.length) {
          count++;
          for (let word = 0; word < words; word++) {
            let compatible = missing[word];
            for (const mask of selected) {
              compatible &= ~mask[word];
              if (!compatible) break;
            }
            missing[word] &= ~compatible;
            while (compatible) {
              const bit = compatible & -compatible;
              const index = word * 32 + 31 - Math.clz32(bit);
              support.add(coverAtomKey(candidates[index]));
              compatible ^= bit;
            }
          }
          return true;
        }

        const current = domains[depth];
        const next = domains[depth + 1];
        // Try the tightest remaining requirement and abandon any branch
        // whose placement empties another requirement's domain.
        let group = -1, bestSize = 10;
        for (let i = 0; i < current.length; i++) {
          if (!current[i]) continue;
          const size = popcount(current[i]);
          if (size >= bestSize) continue;
          group = i;
          bestSize = size;
          if (size === 1) break;
        }
        let choices = current[group];
        while (choices) {
          const bit = choices & -choices;
          choices ^= bit;
          const id = groups[group][31 - Math.clz32(bit)];
          next.set(current);
          next[group] = 0;
          let possible = true;
          for (const { index, mask } of updatesFor(id)) {
            if (next[index] && !(next[index] &= ~mask)) {
              possible = false;
              break;
            }
          }
          if (!possible) continue;
          selected.push(supportMaskFor(id));
          const complete = walk(depth + 1);
          selected.pop();
          if (!complete) return false;
          if (support.size === candidates.length) return true;
        }
        return true;
      }

      return walk(0) && count ? { support, count } : null;
    }

    return { candidates, verify };
  }

  // Reuse the candidate-grid AHS inventory. Each digit in an AHS must occupy
  // one of its seats in its house. These clauses can refine an existing cover
  // proof without treating an AHS elimination as a new assumption.
  function findAhsRelationExtensions(ctx, grid, seeds, inventory, options = {}) {
    if (options.includeAhsRelations === false || !inventory?.length) return [];
    const selected = seeds.filter(r => r.coverProof?.covers?.length && !r.coverProof.alcCollection
      && r.eliminations?.length && r.base?.length && r.digits?.length)
      .slice(0, Math.max(0, Math.min(12, options.maxAhsRelationSeeds ?? 4)));
    if (!selected.length) return [];
    const verifier = ctx.mixedCoverVerifier ||= createMixedCoverVerifier(ctx, grid);
    const results = [], seen = new Set();
    const nodeOf = ahs => ({ sector: ahs.ahsSector, digits: [...ahs.ahsDigits], dof: ahs.ahsDOF,
      cells: [...ahs.ahsAllCells], atoms: ahs.ahsAllCells.flatMap(cell => ctx.domains[cell]
        .filter(digit => ahs.ahsDigits.includes(digit)).map(digit => ({ cell, digit }))) });
    const valid = inventory.filter(ahs => ahs.ahsDOF > 0 && ahs.ahsDigits.length >= 2
      && ahs.ahsDigits.length <= 7 && ahs.ahsAllCells.every(cell => !grid[cell]));
    // Firework links guarantee at least one seat for their digit. The two
    // outer arms need not be mutually exclusive, so keep the entire OR group.
    const fireworks = options.includeAhsFireworks !== false && core.findFireworkXors
      ? core.findFireworkXors(grid.map((v, c) => v ? [] : ctx.domains[c]), {
        ahsList: valid.filter(a => selected.some(s => a.ahsDigits.some(d => s.digits.includes(d))
          && a.ahsAllCells.some(c => s.base.includes(c) || s.targets?.includes(c))))
          .slice(0, 160),
      }) : [];
    for (const seed of selected) {
      const covers = seed.coverProof.covers;
      if (covers.some(node => !Array.isArray(node.atoms))) continue;
      const extras = (seed.coverProof.extraAhs || []).map(n => Array.isArray(n.atoms) ? n : ({ ...n,
        atoms: (n.cells || []).flatMap(cell => ctx.domains[cell].filter(d => n.digits.includes(d))
          .map(digit => ({ cell, digit }))) }));
      const baseline = verifier.verify(seed.base, seed.digits, covers, extras, 24000);
      if (!baseline || !baseline.support.size) continue;
      const focus = new Set([...seed.base, ...(seed.targets || []), ...covers.flatMap(n =>
        [...(n.atoms || []), ...(n.fixed || [])].map(a => a.cell))]);
      const existing = new Set(seed.eliminations.map(coverAtomKey));
      const nodes = valid.map(ahs => ({ ahs, hits: ahs.ahsAllCells.filter(c => focus.has(c)).length,
        shared: ahs.ahsDigits.filter(d => seed.digits.includes(d)).length }))
        .filter(n => n.hits && n.shared)
        .sort((a, b) => b.hits - a.hits || b.shared - a.shared || a.ahs.ahsDOF - b.ahs.ahsDOF)
        .slice(0, Math.max(2, Math.min(32, options.maxAhsRelationNodes ?? 12)))
        .map(n => n.ahs);
      // A shared cell or a peer contact on a common digit connects two AHSs.
      const linked = (a, b) => a.ahsSector !== b.ahsSector && (a.ahsAllCells.some(c => b.ahsAllCells.includes(c))
        || a.ahsDigits.some(d => b.ahsDigits.includes(d) && a.ahsAllCells.some(c => ctx.domains[c].includes(d)
          && b.ahsAllCells.some(v => ctx.domains[v].includes(d) && ctx.peers[c].has(v)))));
      const groups = nodes.map(a => [a]);
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
        if (linked(nodes[i], nodes[j])) groups.push([nodes[i], nodes[j]]);
      }
      // A connected third set can contribute even when neither pair adds a removal.
      const pairGroups = groups.filter(g => g.length === 2);
      for (const pair of pairGroups) for (const third of nodes) {
        if (String(third.uniqueID) <= String(pair[1].uniqueID) || pair.includes(third)
          || pair.some(a => a.ahsSector === third.ahsSector) || !pair.some(a => linked(a, third))) continue;
        groups.push([...pair, third]);
      }
      const groupKeys = new Set();
      let checks = 0;
      const tryGroup = (addedNodes, relation, bridges = []) => {
        const checked = verifier.verify(seed.base, seed.digits, covers, [...extras, ...addedNodes], 24000);
        if (!checked || seed.eliminations.some(a => checked.support.has(coverAtomKey(a)))) return;
        const additional = verifier.candidates.filter(a => baseline.support.has(coverAtomKey(a))
          && !checked.support.has(coverAtomKey(a)) && !existing.has(coverAtomKey(a)));
        if (!additional.length) return;
        const eliminations = atoms([...seed.eliminations, ...additional]);
        const signature = [...seed.base].sort((a,b) => a-b).join(',') + '|' + eliminations.map(coverAtomKey).sort().join(',');
        if (seen.has(signature)) return;
        seen.add(signature);
        results.push({ ...seed, name: seed.name + ' · ' + relation, proofKind: 'ahs-linked-extension',
          ahsRelationProof: { relation, nodes: addedNodes, bridges, additional },
          coverProof: { ...seed.coverProof, extraAhs: [...extras, ...addedNodes], removals: eliminations },
          eliminations, placements: placementsFromRemovals(ctx.domains, grid, eliminations), legalAssignments: checked.count });
      };
      if (core.findPairedAhsFireworks && nodes.length >= 2) {
        const paired = core.findPairedAhsFireworks(
          grid.map((v,c) => v ? [] : ctx.domains[c]), nodes, {maxAssignmentStates:50000,includeStructuralPairs:true});
        for (const pair of paired.records) {
          const members = pair.ahsRecords.map(s => nodes.find(a => a.ahsSector === s.ahsSector
            && a.ahsDigits.join('') === s.ahsDigits.join('')
            && a.ahsAllCells.join(',') === s.ahsAllCells.join(',')));
          if (members.every(Boolean)) tryGroup(members.map(nodeOf), 'Paired AHS',
            [{digits:pair.digits, sets:pair.ahsRecords}]);
          if (results.length >= (options.maxAhsRelationResults ?? 12)) return results;
        }
      }
      if (core.buildAhsLinks && nodes.length >= 2) {
        const links = core.buildAhsLinks(grid.map((v, c) => v ? [] : ctx.domains[c]), {
          ahsList: nodes, strongLinkSet: [], maxLinks: 64, mode: 'all',
        });
        const byId = new Map(nodes.map(n => [n.uniqueID, n]));
        const adjacency = new Map(nodes.map(n => [n.uniqueID, []]));
        for (const link of links.flat()) {
          const pair = [byId.get(link.HS_L?.uniqueID), byId.get(link.HS_R?.uniqueID)];
          if (!pair.every(Boolean) || pair[0] === pair[1]) continue;
          adjacency.get(pair[0].uniqueID).push({ next: pair[1], bridge: link.C });
          adjacency.get(pair[1].uniqueID).push({ next: pair[0], bridge: link.C });
          if (['AHS_XZ', 'AHS_XZ_RING'].includes(link.moduleKind)) {
            tryGroup(pair.map(nodeOf), link.moduleKind === 'AHS_XZ_RING' ? 'AHS - XZ Ring' : 'AHS - XZ', [link.C]);
          }
          if (results.length >= (options.maxAhsRelationResults ?? 12)) return results;
        }
        let paths = 0;
        const walk = (path, bridges) => {
          if (paths >= 16 || results.length >= (options.maxAhsRelationResults ?? 12)) return;
          if (path.length === 4) {
            paths++;
            tryGroup(path.map(nodeOf), 'AHS linked chain', bridges);
            return;
          }
          for (const edge of adjacency.get(path[path.length - 1].uniqueID) || []) {
            if (path.some(n => n.ahsSector === edge.next.ahsSector)) continue;
            walk([...path, edge.next], [...bridges, edge.bridge]);
            if (paths >= 16) break;
          }
        };
        for (const node of nodes) { walk([node], []); if (paths >= 16) break; }
      }
      // Reuse the AHS-XY finder on the local inventory and check its actual
      // source sets against the Exocet cover constraints.
      const xy = core.findAhsXyChains?.(grid.map((v, c) => v ? [] : ctx.domains[c]), {
        ahsList: nodes, maxTriples: 128, maxChains: 12,
      });
      for (const chain of xy?.chains || []) {
        const members = (chain.steps || []).map(step => step.module?.ahs).filter(Boolean);
        if (members.length && members.every(a => nodes.includes(a))) {
          tryGroup(members.map(nodeOf), chain.structureName || 'AHS - XY', chain.ahsXy?.bridges || []);
        }
        if (results.length >= (options.maxAhsRelationResults ?? 12)) return results;
      }
      for (const group of groups) {
        if (++checks > Math.min(48, options.maxAhsRelationChecks ?? 24)) break;
        const groupKey = group.map(a => a.uniqueID).sort().join(',');
        if (groupKeys.has(groupKey)) continue;
        groupKeys.add(groupKey);
        const bridges = [];
        for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) {
          if (linked(group[i], group[j])) bridges.push([group[i].uniqueID, group[j].uniqueID]);
        }
        const relation = group.length === 1 ? 'AHS' : group.length === 2 ? 'AHS linked pair' : 'AHS linked triple';
        tryGroup(group.map(nodeOf), relation, bridges);
        if (results.length >= (options.maxAhsRelationResults ?? 12)) return results;
      }
      for (const proof of fireworks.filter(p => seed.digits.includes(p.digit)
        && (p.sources?.sets || p.sources?.sectors?.every(sector =>
          !core.UNITS[sector].some(cell => grid[cell] === p.digit)))
        && [...p.left.cells, ...p.right.cells].some(c => focus.has(c))).slice(0, 12)) {
        const cells = [...new Set([...proof.left.cells, ...proof.right.cells])];
        // The cover verifier uses a compact bit mask for each requirement.
        if (!cells.length || cells.length > 9) continue;
        const clause = { digits: [proof.digit], cells,
          atoms: cells.map(cell => ({ cell, digit: proof.digit })), firework: true };
        tryGroup([clause], 'Firework', [{ digit: proof.digit, left: proof.left.cells, right: proof.right.cells,
          sets: proof.sources?.sets || [], sectors: proof.sources?.sectors || [] }]);
        if (results.length >= (options.maxAhsRelationResults ?? 12)) return results;
      }
    }
    return results;
  }

  function findMixedBaseCovers(ctx, grid, record, jointPool) {
    const { base, digits, coverProof } = record;
    if (!coverProof || digits.length < 3 || digits.length > 6) return [];
    if (!jointPool && digits.length === 4 && !record.eliminations.some(item => digits.includes(item.digit))) return [];
    const covers = coverProof.covers;
    const oppositeOffset = covers[0].sector < 9 ? 9 : 0;
    const key = coverAtomKey;
    const pool = jointPool || [];
    for (let line = 0; !jointPool && line < 9; line += 1) {
      const sector = oppositeOffset + line;
      for (const extra of DIGITS.filter(digit => !digits.includes(digit))) {
        const ahsDigits = [...digits, extra].sort((a, b) => a - b);
        const atoms = core.UNITS[sector].flatMap(cell => ctx.domains[cell]
          .filter(digit => ahsDigits.includes(digit)).map(digit => ({ cell, digit })));
        const cells = new Set(atoms.map(item => item.cell));
        if (cells.size !== ahsDigits.length + 2
          || ahsDigits.some(digit => !atoms.some(item => item.digit === digit))) continue;
        pool.push({ sector, digits: ahsDigits, dof: 2, atoms });
      }
    }
    if (!pool.length) return [];
    const { candidates, verify: verifyCover } = ctx.mixedCoverVerifier ||= createMixedCoverVerifier(ctx, grid);
    const verify = extraAhs => verifyCover(base, digits, covers, extraAhs,
      jointPool && extraAhs.length === 2 ? 96000 : 24000);

    const baseline = verify([]);
    if (!baseline || (jointPool && baseline.support.size !== candidates.length)) return [];
    function makeResult(proofKind, extraAhs, verified, added) {
      // Every inherited removal must also be unsupported by the joint proof.
      if (record.eliminations.some(item => verified.support.has(key(item)))) return null;
      const additional = candidates.filter(item => added.has(key(item)));
      const eliminations = atoms([...record.eliminations, ...additional]);
      const family = alsExocetName(coverProof.baseAls?.length || 1);
      return {
        ...record, name: family + ' · ALS/AHS DOF', proofKind,
        classification: classify(family, 'Verified extra AHS covers'),
        legalAssignments: verified.count, eliminations,
        placements: placementsFromRemovals(ctx.domains, grid, eliminations),
        coverProof: { ...coverProof, extraAhs, removals: eliminations },
      };
    }
    const doubles = new Map();
    const extensions = [];
    for (const node of pool) {
      const single = verify([node]);
      if (!single) continue;
      const added = new Set([...baseline.support].filter(id => !single.support.has(id)));
      // A cover with no removals on its own can still contribute to a joint proof.
      if (jointPool || added.size) extensions.push({ node, added });
      if (!added.size) continue;
      const outcome = node.sector + ':' + [...added].sort((a, b) => a - b).join(',');
      if (doubles.has(outcome)) continue;
      const result = makeResult('mixed-base-double', [node], single, added);
      if (result) doubles.set(outcome, result);
    }
    const results = new Map();
    for (let a = 0; a < extensions.length; a += 1) for (let b = a + 1; b < extensions.length; b += 1) {
      const left = extensions[a], right = extensions[b];
      if (left.node.sector === right.node.sector) continue;
      if (!jointPool && (![...left.added].some(id => !right.added.has(id))
        || ![...right.added].some(id => !left.added.has(id)))) continue;
      const extraAhs = [left.node, right.node];
      const joint = verify(extraAhs);
      if (!joint) continue;
      const added = new Set([...baseline.support].filter(id => !joint.support.has(id)));
      if (jointPool && (![...added].some(id => !left.added.has(id))
        || ![...added].some(id => !right.added.has(id)))) continue;
      const outcome = [...added].sort((a, b) => a - b).join(',');
      const sharedDigits = left.node.digits.join() === right.node.digits.join();
      const previous = results.get(outcome);
      if (previous && (previous.sharedDigits || !sharedDigits)) continue;
      const result = makeResult('mixed-base-cover', extraAhs, joint, added);
      if (result) results.set(outcome, { result, sharedDigits });
    }
    return [...doubles.values(), ...[...results.values()].map(entry => entry.result)];
  }

  function findJointOnlyExocets(ctx, grid, als) {
    const { base, digits, dof, sector } = als;
    if (base.length !== 2 || digits.length < 3 || digits.length > 6) return [];
    const baseLine = core.Rx[base[0]] === core.Rx[base[1]] ? core.Rx[base[0]]
      : core.Cy[base[0]] === core.Cy[base[1]] ? 9 + core.Cy[base[0]] : null;
    if (baseLine === null) return [];
    const makeNode = house => {
      const cells = core.UNITS[house].filter(cell => ctx.domains[cell].some(digit => digits.includes(digit)));
      if (cells.some(cell => base.includes(cell))) return null;
      const occurrences = cells.flatMap(cell => ctx.domains[cell].filter(digit => digits.includes(digit))
        .map(digit => ({ cell, digit })));
      if (!digits.every(digit => occurrences.some(item => item.digit === digit))) return null;
      const fixed = occurrences.filter(item => grid[item.cell]);
      const atoms = occurrences.filter(item => !grid[item.cell]);
      return { sector: house, digits, atoms, fixed, dof: cells.length - digits.length };
    };
    const lineOffset = baseLine < 9 ? 0 : 9;
    const coverOffset = 9 - lineOffset;
    const baseAhs = Array.from({ length: 9 }, (_, i) => makeNode(lineOffset + i))
      .filter(node => node && (node.dof === 1 || node.dof === 2));
    if (!baseAhs.length) return [];
    const coverLines = Array.from({ length: 9 }, (_, i) => makeNode(coverOffset + i))
      .filter(node => node && (node.dof === 1 || node.dof === 2));
    const bands = [0, 1, 2].map(band => coverLines.filter(node => Math.floor((node.sector % 9) / 3) === band));
    const results = [];
    for (const first of bands[0]) for (const second of bands[1]) for (const third of bands[2]) {
      const covers = [first, second, third];
      const coverCells = new Set(covers.flatMap(node => node.atoms.map(item => item.cell)));
      const pool = baseAhs.filter(node => node.atoms.some(item => coverCells.has(item.cell)));
      if (!pool.length) continue;
      results.push(...findMixedBaseCovers(ctx, grid, {
        mode: 'Plain', base, targets: [], digits, eliminations: [], placements: [],
        support: [], spoilers: [], sCells: [], companions: [], crossLines: [],
        alsProof: { cells: base, digits, dof, sector },
        coverProof: { covers, jointOnly: true },
      }, pool));
    }
    return results;
  }

  function findAlsAhsExocet(candidateGrid, grid, options = {}, inverseSeedsOnly = false) {
    const ctx = createContext(candidateGrid, grid, {
      ...options,
      disableFeasibleCache: options.disableFeasibleCache === true,
    });
    const results = [], seen = new Set();
    const limit = options.maxPlainChecks || 300000;
    let checks = 0;
    const empty = grid.map((value, cell) => value ? -1 : cell).filter(cell => cell >= 0);
    const alsInventory = options.alsInventory || (typeof core.alsConstructor === 'function'
      ? core.alsConstructor(candidateGrid, {
        maxSizeDOF: options.maxPlainAlsCells || 8,
        maxSizeFox: options.maxPlainAlsDigits || 8,
        searchLimit: true,
      }) : []);
    // All ordinary Champagne ALS/AHS passes use the same candidate-grid
    // snapshot. Inverse seed-only searches do not need this inventory at all:
    // they only harvest forward seed records for the reverse check.
    const sharedAhsInventory = inverseSeedsOnly ? null
      : options.ahsInventory || (typeof core.ahsConstructor === 'function'
        ? core.ahsConstructor(candidateGrid, { maxSize: 10, maxSizeFox: 8 }) : []);
    const alsBases = alsInventory
      .map(node => ({
        node,
        base: [...(node.alsAllCells || [])].sort((a, b) => a - b),
        digits: [...(node.alsDigits || [])].sort((a, b) => a - b),
        dof: node.alsDOF,
        sector: node.alsSector,
      }))
      .filter(item => item.base.length >= 1
        && item.digits.length >= 2
        && item.digits.length <= (options.maxPlainBaseDigits || 6)
        && item.base.every(cell => !grid[cell])
        && item.base.every(cell => ctx.domains[cell].some(digit => item.digits.includes(digit))));
    // A one-cell Exocet base is not an ALS record in the ordinary ALS
    // constructor, so add it explicitly.  It is still a verified base node:
    // its digit set is exactly the cell's current pencilmark set and its DOF
    // is |digits|-1.  The later template/model checks remain authoritative.
    if (options.allowSingleCellBase !== false) {
      for (const cell of empty) {
        const digits = [...ctx.domains[cell]].sort((a, b) => a - b);
        if (digits.length < 2 || digits.length > (options.maxPlainBaseDigits || 6)) continue;
        alsBases.push({ base: [cell], digits, dof: digits.length - 1,
          sector: core.UNITS.findIndex(unit => unit.includes(cell)), singleCell: true });
      }
    }
    // The generalized Exocet engine also accepts higher-DOF ALS constructs.
    // The ordinary ALS constructor intentionally returns only its standard
    // ALS records, so add verified two-cell DOF nodes from each house here.
    // These are not arbitrary pairs: their union candidate set is the node's
    // digit set and its positive DOF is recorded explicitly.
    const generalizedSeen = new Set(alsBases.map(item => item.base.join(',') + '|' + item.digits.join(',')));
    for (const unit of core.UNITS.slice(0, 27)) {
      for (let left = 0; left < unit.length; left += 1) for (let right = left + 1; right < unit.length; right += 1) {
        const base = [unit[left], unit[right]].sort((a, b) => a - b);
        if (base.some(cell => grid[cell])) continue;
        const digits = [...new Set(base.flatMap(cell => ctx.domains[cell]))].sort((a, b) => a - b);
        if (digits.length <= base.length || digits.length > (options.maxPlainBaseDigits || 6)) continue;
        const key = base.join(',') + '|' + digits.join(',');
        if (generalizedSeen.has(key)) continue;
        generalizedSeen.add(key);
        alsBases.push({ base, digits, dof: digits.length - base.length,
          sector: core.UNITS.indexOf(unit), generalized: true });
      }
    }
    // ALS construction order is implementation-dependent.  Search the
    // smallest Exocet bases first so a valid two-cell ALS is not starved by
    // larger ALS candidates before the global proof budget is reached.
    alsBases.sort((left, right) => Number(Boolean(left.singleCell)) - Number(Boolean(right.singleCell))
      || left.base.length - right.base.length
      || left.digits.length - right.digits.length
      || (left.dof ?? 99) - (right.dof ?? 99)
      || left.base.join(',').localeCompare(right.base.join(',')));
    const baseSeen = new Set();
    const distinctBases = alsBases.filter(als => {
      const baseKey = als.base.join(',') + '|' + als.digits.join(',');
      if (baseSeen.has(baseKey)) return false;
      baseSeen.add(baseKey);
      return true;
    });
    const coverResults = inverseSeedsOnly ? []
      : distinctBases.flatMap(als => findPlainCovers(ctx, grid, als, options));
    const digitTemplateCache = new Map();
    const templatesForDigit = digit => {
      if (!digitTemplateCache.has(digit)) digitTemplateCache.set(digit, digitTemplates(ctx, digit));
      return digitTemplateCache.get(digit);
    };
    // Champagne's general definition permits one base cell and one to four
    // target cells.  Keep the search bounded: target cells must be reachable
    // by an actual digit template for this base, and the number of target
    // sets is capped per base.  This avoids turning the ordinary search into
    // an unrestricted cell-combination scan.
    const combinations = function* (items, size, start = 0, picked = []) {
      if (picked.length === size) { yield picked; return; }
      for (let index = start; index <= items.length - (size - picked.length); index += 1) {
        yield* combinations(items, size, index + 1, [...picked, items[index]]);
      }
    };
    scanBases: for (const als of distinctBases) {
      const base = als.base;
      const baseDigits = als.digits;
      const templatesByBaseDigit = new Map();
      for (const digit of baseDigits) {
        const templates = templatesForDigit(digit);
        templatesByBaseDigit.set(digit, templates
          ? templates.filter(template => template.some(cell => base.includes(cell))) : []);
      }
      const targetPool = empty.filter(cell => !base.includes(cell)
        && base.every(source => !ctx.peers[source].has(cell))
        && ctx.domains[cell].some(digit => baseDigits.includes(digit))
        && baseDigits.some(digit => templatesByBaseDigit.get(digit)
          .some(template => template.includes(cell))));
      const maxTargetCells = Math.min(4, baseDigits.length, options.maxPlainTargetCells || 4);
      const minTargetCells = base.length === 1 ? 1 : 1;
      let targetSets = 0;
      for (let targetSize = minTargetCells; targetSize <= maxTargetCells; targetSize += 1) {
        for (const targets of combinations(targetPool, targetSize)) {
          if (++targetSets > (options.maxPlainTargetSets || 12000)) break;
        // Champagne's generic definition does not require the two targets
        // to be peers; JR/SR apply their own target-layout restrictions.
        const digitProof = [];
        let proofComplete = true;
        for (const digit of baseDigits) {
          const baseTemplates = templatesByBaseDigit.get(digit);
          const allTemplates = templatesForDigit(digit);
          // This proves the implication only when the digit occurs in the
          // base. Do not assume all possible base digits occur there.
          if (!baseTemplates.length || !baseTargetTemplatesCover(allTemplates, base, targets)) {
            proofComplete = false; break;
          }
          const targetTemplates = baseTemplates.filter(template => template.some(cell => targets.includes(cell)));
          digitProof.push({ digit, baseTemplates: baseTemplates.length,
            targetTemplates: targetTemplates.length, pickedTemplate: targetTemplates[0], templates: targetTemplates });
        }
        if (!proofComplete) continue;
        const models = [];
        const visitBase = (index, truths, used) => {
          if (checks > limit) return false;
          if (index < base.length) {
            for (const digit of ctx.domains[base[index]]) {
              if (!baseDigits.includes(digit) || used.has(digit)) continue;
              used.add(digit);
              if (!visitBase(index + 1, [...truths, { cell: base[index], digit }], used)) return false;
              used.delete(digit);
            }
            return true;
          }
          // Targets may hold non-base digits, and separate non-peer targets
          // may repeat a digit. Neither restriction follows from coverage.
          const targetDigits = targets.map(cell => ctx.domains[cell]);
          if (targetDigits.some(values => !values.length)) return true;
          const visitTargets = (targetIndex, values) => {
            const missing = truths.filter(item => !values.includes(item.digit));
            if (missing.length > targetDigits.length - targetIndex
              || missing.some(item => !targetDigits.slice(targetIndex).some(ds => ds.includes(item.digit)))) return true;
            if (targetIndex === targetDigits.length) {
              const baseValues = truths.map(item => item.digit);
              if (!baseValues.every(digit => values.includes(digit))) return;
              if (++checks > limit) return false;
              const candidate = [...truths, ...targets.map((cell, index) => ({ cell, digit: values[index] }))];
              if (ctx.feasible(candidate)) models.push(candidate);
              return true;
            }
            for (const digit of targetDigits[targetIndex]) {
              if (values.some((value, index) => value === digit && ctx.peers[targets[index]].has(targets[targetIndex]))) continue;
              if (visitTargets(targetIndex + 1, [...values, digit]) === false) return false;
            }
            return true;
          };
          if (visitTargets(0, []) === false) return false;
          /*
           * The old implementation explicitly enumerated two target values.
           * The recursive form above is the same test generalized to one to
           * four target cells, while preserving distinct target digits.
           */
          /* for (const first of targetDigits[0]) for (const second of targetDigits[1]) {
            if (first === second) continue;
            if (++checks > limit) return false;
            const candidate = [...truths,
              { cell: targets[0], digit: first }, { cell: targets[1], digit: second }];
            if (ctx.feasible(candidate)) models.push(candidate);
          } */
          return true;
        };
        if (!visitBase(0, [], new Set())) break scanBases;
        if (models.length < 2) continue;
        const support = atoms(models.flat());
        const supported = new Set(support.map(item => item.cell + ':' + item.digit));
        const eliminations = [];
        for (const cell of [...base, ...targets]) for (const digit of ctx.domains[cell]) {
          if (!supported.has(cell + ':' + digit)) eliminations.push({ cell, digit });
        }
        const knownDigits = baseDigits.filter(digit => models.every(model => model.some(item => item.digit === digit)));
        for (const digit of knownDigits) {
          const lockedInBase = models.every(model => model.some(item => item.digit === digit && base.includes(item.cell)));
          const lockedInTargets = models.every(model => model.some(item => item.digit === digit && targets.includes(item.cell)));
          for (const cell of empty) if (!base.includes(cell) && !targets.includes(cell)
            && lockedInBase && ctx.domains[cell].includes(digit) && base.every(source => ctx.peers[cell].has(source))) eliminations.push({ cell, digit });
          for (const cell of empty) if (!base.includes(cell) && !targets.includes(cell)
            && lockedInTargets && ctx.domains[cell].includes(digit) && targets.every(source => ctx.peers[cell].has(source))) eliminations.push({ cell, digit });
        }
        const unique = atoms(eliminations);
        if (!unique.length) continue;
        const key = base.join(',') + '|' + targets.join(',');
        if (seen.has(key)) continue;
        seen.add(key);
        results.push({ mode: 'Plain', name: 'Exocet', proofKind: 'als-base-target',
          classification: classify('Exocet', 'Champagne Exocet'),
          base, targets, digits: baseDigits, crossLines: [], sCells: [], companions: [], relaxedCompanions: [],
          mirrorCells: [], covers: [], houseChecks: [], legalAssignments: models.length, knownDigits,
          plainProof: { rule: 'Champagne Exocet', digits: digitProof,
            baseCellCount: base.length, targetCellCount: targets.length,
            assignmentRule: 'each assigned base digit reaches a target',
            representedDigits: baseDigits.filter(digit => models.every(model =>
              model.some(item => item.digit === digit && (base.includes(item.cell) || targets.includes(item.cell))))),
            targetCoverage: baseDigits.map(digit => ({ digit,
              targets: targets.filter(cell => models.some(model => model.some(item =>
                item.cell === cell && item.digit === digit))) })) },
          models, placements: [], forcedBaseGroups: [], condition4Proofs: [], directRules: [], directSupport: [],
          conditionalLocks: [], templateCheck: false, templateEliminations: [],
          // Templates validate the construct internally; they are not
          // displayed as proof cells or drawn on the board.
          templateSupport: [],
          mirrorEliminations: [], lockedMembers: [], spoilers: [], rogueDigit: undefined,
          eliminations: unique, support,
          alsProof: { cells: base, digits: baseDigits, dof: als.dof, sector: als.sector },
          // Generalized higher-DOF nodes are retained for network assembly,
          // but are not standalone Exocet results without verified AHS links.
          internalOnly: als.generalized === true });
        }
      }
    }
    const plainComponents = results.filter(record => record.mode === 'Plain' && record.proofKind === 'als-base-target');
    const componentLimit = options.maxPlainDoubleComponents || 180;
    for (let ai = 0; ai < Math.min(plainComponents.length, componentLimit); ai++) {
      for (let bi = ai + 1; bi < Math.min(plainComponents.length, componentLimit); bi++) {
        const left = plainComponents[ai], right = plainComponents[bi];
        if (left.digits.join('') !== right.digits.join('')) continue;
        // Champagne's Double/Twin definition is narrower than “two plain
        // Exocets found in the same grid”: the two bases share a band and
        // each target pair is controlled by the opposite base.  Without
        // these reciprocal controls the pair is only two independent
        // Exocets and must not be reported as a Double Exocet.
        const rowOf = cell => Math.floor(cell / 9), colOf = cell => cell % 9;
        const stripOf = base => {
          if (base.every(cell => rowOf(cell) === rowOf(base[0]))) return 'band:' + Math.floor(rowOf(base[0]) / 3);
          if (base.every(cell => colOf(cell) === colOf(base[0]))) return 'stack:' + Math.floor(colOf(base[0]) / 3);
          return null;
        };
        const leftStrip = stripOf(left.base), rightStrip = stripOf(right.base);
        // A same-stack Double is the transpose of Champagne's same-band
        // form. Accept it as the equivalent orientation, but do not loosen
        // the requirement to a merely coincidental pair of Exocets.
        if (!leftStrip || leftStrip !== rightStrip) continue;
        const oppositeControls = (targets, base) => targets.some(target =>
          base.every(source => ctx.peers[source].has(target)));
        if (!oppositeControls(left.targets, right.base)
          || !oppositeControls(right.targets, left.base)) continue;
        const leftCells = [...new Set([...left.base, ...left.targets])];
        const rightCells = [...new Set([...right.base, ...right.targets])];
        if (leftCells.some(cell => rightCells.includes(cell))) continue;
        const jointModels = [];
        const doubleTemplateBudget = { checks: 0, limit: options.maxPlainDoubleTemplateChecks || 300000 };
        let jointComplete = true;
        for (const leftModel of left.models) for (const rightModel of right.models) {
          const truths = atoms([...leftModel, ...rightModel]);
          if (truths.length !== leftModel.length + rightModel.length || !ctx.feasible(truths)) continue;
          const templateCheck = conditionalTemplates(ctx, truths, left.digits, doubleTemplateBudget, false);
          if (!templateCheck.complete) { jointComplete = false; break; }
          if (templateCheck.valid) jointModels.push(truths);
        }
        if (!jointComplete || jointModels.length < 2) continue;
        const unionCells = [...new Set([...leftCells, ...rightCells])];
        const supported = new Set(atoms(jointModels.flat()).map(item => item.cell + ':' + item.digit));
        // Shared-control cells are peers of all four base cells.  Champagne's
        // example derives the extra placements from these cells (for example
        // r7c3 and r9c4), so they belong to the Double proof rather than to
        // either single Exocet.
        const sharedControlCells = empty.filter(cell => !unionCells.includes(cell)
          && [...left.base, ...right.base].every(source => ctx.peers[source].has(cell)));
        const linkedAhs = ctx.options.includeLinkedTemplateFootprint
          ? closedAhsNetwork(ctx, left, right, grid, sharedAhsInventory) : null;
        const consequenceCells = linkedAhs
          ? [...new Set([...unionCells, ...sharedControlCells, ...empty])]
          : [...new Set([...unionCells, ...sharedControlCells])];
        const consequenceSupport = new Map();
        for (const cell of consequenceCells) for (const digit of ctx.domains[cell]) {
          let supportedHere = false;
          for (const model of jointModels) {
            const candidateTruths = [...model, { cell, digit }];
            if (!ctx.feasible(candidateTruths)) continue;
            const templateCheck = conditionalTemplates(ctx, candidateTruths, left.digits,
              doubleTemplateBudget, false);
            if (!templateCheck.complete) { jointComplete = false; break; }
            if (templateCheck.valid) { supportedHere = true; break; }
          }
          if (!jointComplete) break;
          if (supportedHere) consequenceSupport.set(cell + ':' + digit, { cell, digit });
        }
        if (!jointComplete) continue;
        const jointEliminations = atoms(consequenceCells.flatMap(cell => ctx.domains[cell]
          .filter(digit => !consequenceSupport.has(cell + ':' + digit)).map(digit => ({ cell, digit }))));
        const placements = atoms(sharedControlCells.flatMap(cell => ctx.domains[cell]
          .filter(digit => {
            const supportedDigits = ctx.domains[cell].filter(value => consequenceSupport.has(cell + ':' + value));
            return supportedDigits.length === 1 && supportedDigits[0] === digit;
          }).map(digit => ({ cell, digit }))));
        const componentEliminations = new Set([...left.eliminations, ...right.eliminations]
          .map(item => item.cell + ':' + item.digit));
        const additionalEliminations = jointEliminations.filter(item => !componentEliminations.has(item.cell + ':' + item.digit));
        if (!additionalEliminations.length && !placements.length) continue;
        const doubleRecord = { mode: 'Plain', name: linkedAhs
          ? 'Double Exocet · closed ALS/AHS network' : 'Double Exocet', proofKind: 'plain-double',
          classification: classify('Double Exocet', 'Reciprocal base control'),
          components: [left, right], base: [...left.base, ...right.base], targets: [...left.targets, ...right.targets],
          digits: left.digits, crossLines: [], sCells: [], companions: [], relaxedCompanions: [], mirrorCells: [], covers: [],
          houseChecks: [], legalAssignments: jointModels.length, models: jointModels, placements,
          additionalEliminations, eliminations: atoms([...additionalEliminations, ...placements.flatMap(item =>
            ctx.domains[item.cell].filter(digit => digit !== item.digit).map(digit => ({ cell: item.cell, digit }))) ]),
          support: atoms(jointModels.flat()), templateCheck: false, templateEliminations: [],
          templateSupport: atoms([...(left.templateSupport || []), ...(right.templateSupport || [])]),
          plainDoubleProof: { sharedDigits: left.digits, jointAssignments: jointModels.length,
            sharedControlCells, reciprocalControls: { leftTargetsByRightBase: left.targets.filter(cell =>
              right.base.every(source => ctx.peers[source].has(cell))), rightTargetsByLeftBase: right.targets.filter(cell =>
              left.base.every(source => ctx.peers[source].has(cell))) },
            ...(linkedAhs ? { closedAhsNetwork: {
              nodes: linkedAhs.nodes.map(ahs => ({ sector: ahs.ahsSector, cells: [...ahs.ahsAllCells],
                digits: [...ahs.ahsDigits], outsideDigits: linkedAhs.outsideDigits[linkedAhs.nodes.indexOf(ahs)] })),
              links: linkedAhs.links,
            } } : {}),
            additionalEliminations }, conditionalLocks: [], directRules: [], directSupport: [],
          mirrorEliminations: [], lockedMembers: [], spoilers: [], condition4Proofs: [],
          forcedBaseGroups: [], targetGroups: [], knownDigits: left.knownDigits };
        results.push(doubleRecord);
      }
    }
    // Keep verified Champagne doubles visible even when the grid contains
    // many ordinary Bi Bi results.  Previously the final slice could place
    // every Double after the result limit, making the UI show only the two
    // component Exocets and falsely suggesting that no Double was found.
    const resultLimit = options.maxResults || 120;
    const rawDoubles = results.filter(record => record.proofKind === 'plain-double');
    const baseKey = record => record.base.join(',') + '|' + record.digits.join(',');
    if (inverseSeedsOnly && rawDoubles.length) {
      // Only cover proofs for reciprocal components can enrich an inverse seed.
      const componentKeys = new Set(rawDoubles.flatMap(record => record.components.map(baseKey)));
      for (const als of distinctBases) {
        if (componentKeys.has(baseKey(als))) coverResults.push(...findPlainCovers(ctx, grid, als, options));
      }
    }
    const doubles = preferVerifiedDoubleCovers(ctx, grid, rawDoubles, coverResults);

    // Champagne's primary Exocet search can also be represented by a
    // verified ALS/AHS/ALC DOF collection.  The dedicated test engine was
    // previously exposed only as a diagnostic worker operation, so these
    // valid cover collections never reached the main Exocet button.  Keep
    // this bridge deliberately bounded and target-seeded: it must enrich
    // Champagne Exocets, not become an unrestricted ALC search and not leak
    // into David Bird's JR/JE/SR/Weak/Almost searches.
    function findAlcDofExtensions(seeds, sharedAlsInventory, sharedAhsInventory) {
      if (inverseSeedsOnly || options.includeAlcDof === false
        || !core.exocetAlcDofTest?.findDofCollections) return [];
      const seedLimit = Math.max(0, Math.min(24, options.maxAlcExocetSeeds ?? 8));
      const resultLimit = Math.max(1, Math.min(100, options.maxAlcExocetResults ?? 24));
      const selectedSeeds = seeds.filter(record => record.targets?.length
        && record.digits?.length >= 3 && record.digits.length <= 8
        && record.eliminations?.length).slice(0, seedLimit);
      if (!selectedSeeds.length || typeof core.alsConstructor !== 'function'
        || typeof core.ahsConstructor !== 'function') return [];
      const alsList = sharedAlsInventory || core.alsConstructor(candidateGrid, {
        maxSizeDOF: options.alcAlsMaxCells ?? 6,
        maxSizeFox: options.alcAlsMaxDigits ?? 6,
        searchLimit: true,
      });
      const ahsList = sharedAhsInventory || core.ahsConstructor(candidateGrid, {
        maxSize: options.alcAhsMaxCells ?? 8,
        maxSizeFox: options.alcAhsMaxDigits ?? 7,
      });
      const results = [];
      const seen = new Set();
      for (const seed of selectedSeeds) {
        if (results.length >= resultLimit) break;
        const raw = core.exocetAlcDofTest.findDofCollections(candidateGrid, {
          alsList,
          ahsList,
          targetCells: seed.targets,
          digitsFilter: seed.digits,
          alsDof: Number.isInteger(options.alcAlsDof) ? options.alcAlsDof : undefined,
          minAhs: Math.max(2, options.alcMinAhs ?? 3),
          maxAhs: Math.max(2, options.alcMaxAhs ?? options.maxLinkedAhs ?? 6),
          includeMixedDof: true,
          includeLockedSets: false,
          maxResults: Math.min(32, resultLimit - results.length),
          assignmentLimit: options.alcAssignmentLimit ?? 12000,
          alsMaxCells: options.alcAlsMaxCells ?? 6,
          alsMaxDigits: options.alcAlsMaxDigits ?? 6,
          ahsMaxCells: options.alcAhsMaxCells ?? 8,
          ahsMaxDigits: options.alcAhsMaxDigits ?? 7,
        });
        for (const collection of raw?.results || []) {
          if (!collection.eliminations?.length) continue;
          const alsNodes = collection.nodes.filter(node => node.family === 'ALS');
          const ahsNodes = collection.nodes.filter(node => node.family === 'AHS');
          if (!alsNodes.length || ahsNodes.length < 2) continue;
          const base = [...new Set(alsNodes.flatMap(node => node.cells))].sort((a, b) => a - b);
          const key = [base.join(','), seed.targets.join(','), collection.digits,
            ahsNodes.map(node => `${node.sector}:${node.cells.join(',')}`).sort().join('|'),
            collection.eliminations.map(coverAtomKey).sort().join(',')].join('|');
          if (seen.has(key)) continue;
          seen.add(key);
          const eliminations = atoms(collection.eliminations);
          results.push({
            ...seed,
            mode: 'Plain',
            name: 'Exocet · ALS/AHS DOF',
            proofKind: 'alc-dof-cover',
            proofSource: 'Strmckr ALS/AHS/ALC',
            classification: classify('Exocet', 'ALS/AHS/ALC DOF cover'),
            base,
            targets: [...seed.targets],
            digits: collection.digits.split(',').filter(Boolean).map(Number),
            eliminations,
            placements: placementsFromRemovals(ctx.domains, grid, eliminations),
            support: [],
            alsProof: { cells: base, digits: collection.digits.split(',').filter(Boolean).map(Number),
              dof: alsNodes[0].dof, sector: alsNodes[0].sector },
            coverProof: {
              baseAls: alsNodes,
              covers: ahsNodes,
              removals: eliminations,
              alcCollection: true,
              seedTargetProof: { base: seed.base, targets: seed.targets },
            },
            alcProof: { nodes: collection.nodes, inventory: raw.inventory, seed: seed.base },
            templateSupport: [],
          });
          if (results.length >= resultLimit) break;
        }
      }
      return results;
    }
    // Ordinary Exocets have their own base-to-target proof. A verified AHS
    // footprint can enrich that proof, including for higher-DOF components.
    function ordinaryResults() {
      const coversByBase = new Map();
      const mixedBaseResults = coverResults.flatMap(record => findMixedBaseCovers(ctx, grid, record));
      const jointOnlyResults = distinctBases.flatMap(als => findJointOnlyExocets(ctx, grid, als));
      const verifiedCovers = [...coverResults, ...mixedBaseResults, ...jointOnlyResults];
      for (const cover of verifiedCovers) {
        const key = baseKey(cover);
        if (!coversByBase.has(key)) coversByBase.set(key, []);
        coversByBase.get(key).push(new Set(cover.eliminations.map(coverAtomKey)));
      }
      const targetKey = (base, targets, digits) => [base.join(','), targets.join(','), digits.join(',')].join('|');
      const baseTargetProofs = new Set(plainComponents.map(record => targetKey(record.base, record.targets, record.digits)));
      const coversAll = (key, record) => (coversByBase.get(key) || [])
        .some(removals => record.eliminations.every(item => removals.has(coverAtomKey(item))));
      function coveredByAhs(record) {
        if (coversAll(baseKey(record), record)) return true;
        // A reciprocal view can duplicate the same move with base and targets
        // swapped. Keep it if it has any effects the cover proof cannot show.
        return baseTargetProofs.has(targetKey(record.targets, record.base, record.digits))
          && coversAll(baseKey({ base: record.targets, digits: record.digits }), record);
      }
      return [...verifiedCovers, ...results.filter(record => record.proofKind !== 'plain-double'
        && !record.internalOnly && !coveredByAhs(record))];
    }
    const ordinary = inverseSeedsOnly ? [] : ordinaryResults();
    // Reuse the same inventories for the topology and ALC extension passes;
    // both consume the same candidate-grid snapshot.
    const splitVariant = options.plainVariant || null;
    const runAlmostExtensions = !splitVariant || splitVariant === 'almost';
    const alcDofExtensions = !inverseSeedsOnly && runAlmostExtensions
      ? findAlcDofExtensions(plainComponents, alsInventory, sharedAhsInventory) : [];
    // Reciprocal ALS/AHS support belongs to the normal Exocet result too.
    // It is not an Almost-only extension; the old guard hid this proof whenever
    // the main button requested the regular variant.
    const reciprocalCovers = options.includeLinkedTemplateNetworks
      ? findReciprocalAlsCovers(ctx, grid, doubles, distinctBases) : [];
    const directTriples = runAlmostExtensions
      ? findThreeAlsCoverResults(ctx, grid, distinctBases, options) : [];
    // The standalone ALS/AHS path is targetless. Keep the legacy target-seeded
    // network out of this result list so its target graphics cannot be mixed
    // into the pure ALS/AHS proof.
    const linkedNetworks = findLinkedNetworkResults(ctx, plainComponents, grid,
      runAlmostExtensions
        ? { ...options, ahsInventory: sharedAhsInventory }
        : { ...options, minLinkedAhs: 3, maxLinkedAhs: 3, ahsInventory: sharedAhsInventory });
    const ahsRelations = inverseSeedsOnly ? []
      : findAhsRelationExtensions(ctx, grid, [...ordinary, ...doubles, ...linkedNetworks], sharedAhsInventory, options);
    // Strmckr's verified ALS/AHS/ALC proof is the primary explanation. Keep
    // Champagne's reciprocal/template proof as a fallback, but order it
    // after any theory-backed record for the same construction so the first
    // clickable result is the stronger proof.
    const isTheoryProof = record => Boolean(record.coverProof)
      || ['two-als-cover-double', 'three-als-cover-triple', 'reciprocal-als-cover',
        'alc-dof-cover', 'linked-network'].includes(record.proofKind);
    const primaryRecords = [...ordinary, ...doubles];
    const theoryRecords = [
      ...ahsRelations,
      ...primaryRecords.filter(isTheoryProof),
      ...reciprocalCovers,
      ...directTriples,
      ...alcDofExtensions,
      ...linkedNetworks,
    ].filter(isTheoryProof);
    // Do not leave a text-only reciprocal Double selectable when the same
    // construction already has a verified ALS/AHS proof.  The fallback is
    // useful only when no matching cover proof exists; otherwise it makes the
    // graphical result appear to be missing its ALS/AHS cells.
    const proofKey = record => [
      [...(record.base || [])].sort((a, b) => a - b).join(','),
      [...(record.digits || [])].sort((a, b) => a - b).join(','),
      (record.base || []).length > 2 ? 'multi' : 'single',
    ].join('|');
    const theoryKeys = new Set(theoryRecords.map(proofKey));
    const theoryRemovals = new Set(theoryRecords.flatMap(record =>
      (record.eliminations || []).map(coverAtomKey)));
    const fallbackRecords = primaryRecords.filter(record => !isTheoryProof(record)
      && !theoryKeys.has(proofKey(record))
      && !(record.eliminations?.length && record.eliminations.every(item => theoryRemovals.has(coverAtomKey(item)))));
    const output = [
      ...theoryRecords,
      ...fallbackRecords,
    ].slice(0, resultLimit).map(record => {
      if (!record.eliminations?.length || !record.coverProof) return record;
      // A cover house can also exclude digits outside the base alphabet.
      // Check its live seats against the complete local ALS/AHS requirements.
      // A truncated or inconsistent check contributes nothing.
      const covers = record.coverProof.covers || [];
      const extras = record.coverProof.extraAhs || [];
      if (covers.length && record.base?.length && record.digits?.length
        && [...covers, ...extras].every(node => Array.isArray(node.atoms))) {
        const verifier = ctx.mixedCoverVerifier ||= createMixedCoverVerifier(ctx, grid);
        const checked = verifier.verify(record.base, record.digits, covers, extras,
          options.maxCoverSeatChecks ?? 24000);
        if (checked) {
          const removed = new Set(record.eliminations.map(coverAtomKey));
          const seats = new Set([...covers, ...extras].flatMap(node => core.UNITS[node.sector] || []));
          const additional = verifier.candidates.filter(item => seats.has(item.cell)
            && !removed.has(coverAtomKey(item)) && !checked.support.has(coverAtomKey(item)));
          if (additional.length) {
            const eliminations = atoms([...record.eliminations, ...additional]);
            record = { ...record, eliminations,
              placements: placementsFromRemovals(ctx.domains, grid, eliminations),
              coverSeatProof: { eliminations: additional, rule: 'Joint ALS/AHS cover seats' } };
          }
        }
      }
      const blr = exocetBoxLineReductions(ctx, grid, record);
      if (!blr.eliminations.length) return record;
      const eliminations = atoms([...record.eliminations, ...blr.eliminations]);
      return { ...record, eliminations,
        placements: placementsFromRemovals(ctx.domains, grid, eliminations),
        boxLineProofs: blr.proofs,
      };
    }).map(namePlainExocet);
    const filtered = splitVariant === 'regular'
      ? output.filter(record => record.proofKind === 'ahs-linked-extension'
        || (!record.coverProof?.extraAhs?.length && !record.name?.startsWith('Almost ')))
      : splitVariant === 'almost'
        ? output.filter(record => record.coverProof?.extraAhs?.length || record.name?.startsWith('Almost '))
        : output;
    return { mode: splitVariant === 'almost' ? 'Plain-Almost' : 'Plain', results: filtered };
  }

  // Inverse Exocet is reported separately from the forward search.  Its
  // controlling side is an AHS sector; the cover side is a collection of
  // three or more same-digit ALS nodes. Forward results seed the search.
  // The displayed nodes must independently prove their own eliminations.
  function findInverseExocet(candidateGrid, grid, options = {}) {
    const ctx = createContext(candidateGrid, grid, {
      ...options,
      disableFeasibleCache: options.disableFeasibleCache === true,
    });
    const resultLimit = options.maxInverseResults || 48;
    const results = [];
    const seen = new Set();
    const reported = new Set();
    let checks = 0;
    const inverseAhsDofMin = Number.isInteger(options.minInverseAhsDof)
      ? options.minInverseAhsDof : 1;
    const inverseAhsDofMax = Number.isInteger(options.maxInverseAhsDof)
      ? options.maxInverseAhsDof : 8;
    const inverseAlsDofMin = Number.isInteger(options.minInverseAlsDof)
      ? options.minInverseAlsDof : 0;
    const inverseAlsDofMax = Number.isInteger(options.maxInverseAlsDof)
      ? options.maxInverseAlsDof : 8;
    const inverseExtraAlsDofMin = Number.isInteger(options.minInverseExtraAlsDof)
      ? options.minInverseExtraAlsDof : inverseAlsDofMin;
    const inverseExtraAlsDofMax = Number.isInteger(options.maxInverseExtraAlsDof)
      ? options.maxInverseExtraAlsDof : inverseAlsDofMax;
    const inverseAhsAllowed = node => node && node.dof >= inverseAhsDofMin
      && node.dof <= inverseAhsDofMax;
    const inverseAlsAllowed = (node, index) => {
      const min = index >= 3 ? inverseExtraAlsDofMin : inverseAlsDofMin;
      const max = index >= 3 ? inverseExtraAlsDofMax : inverseAlsDofMax;
      return node && node.dof >= min && node.dof <= max;
    };
    const inverseVariant = options.inverseVariant || null;
    const inverseReport = () => {
      const filtered = inverseVariant === 'almost'
        ? results.filter(record => record.name?.startsWith('Almost '))
        : inverseVariant === 'regular'
          ? results.filter(record => !record.name?.startsWith('Almost '))
          : results;
      return { mode: inverseVariant === 'almost' ? 'Inverse-Almost' : 'Inverse', results: filtered };
    };
    const inverseName = (controlCount, alsCount) => {
      const family = ['Inverse Exocet', 'Double Inverse Exocet', 'Triple Inverse Exocet', 'Quad Inverse Exocet'][controlCount - 1]
        || 'Inverse Exocet';
      return 'Almost '.repeat(Math.max(0, alsCount - 3)) + family;
    };
    function* combinations(items, count, start = 0, picked = []) {
      if (picked.length === count) { yield picked; return; }
      for (let index = start; index <= items.length - (count - picked.length); index += 1) {
        yield* combinations(items, count, index + 1, [...picked, items[index]]);
      }
    }
    function* coverCollections(required, extras) {
      const maxTotal = Math.max(3, Math.min(9, options.maxInverseAls || 4));
      const maxExtra = Math.min(maxTotal - required.length, extras.length);
      for (let count = 0; count <= maxExtra; count += 1) {
        for (const extra of combinations(extras, count)) yield [...required, ...extra];
      }
    }
    function certify(source, alsCovers, controllingAhs, visitLimit) {
      const { digits } = source;
      if (!controllingAhs.every(inverseAhsAllowed)
        || !alsCovers.every((node, index) => inverseAlsAllowed(node, index))) return;
      const cellsOf = nodes => [...new Set(nodes.flatMap(node => node.cells))];
      const verify = (als, ahs, proposed) => verifyCoverSupport(ctx, cellsOf(als), digits, [],
        coverNodesFromHouses(ctx, grid, ahs), proposed, visitLimit);
      const proof = verify(alsCovers, controllingAhs, source.eliminations);
      if (!proof) return;
      const eliminations = source.eliminations.filter(item => !proof.support.has(coverAtomKey(item)));
      if (!eliminations.length) return;
      // Each node must fail the same proof when removed, as witnessed by
      // at least one of the eliminations regaining support.
      if (!alsCovers.every(node => verify(alsCovers.filter(other => other !== node), controllingAhs, eliminations)?.support.size)
        || !controllingAhs.every(node => verify(alsCovers, controllingAhs.filter(other => other !== node),
          eliminations)?.support.size)) return;
      const key = [controllingAhs.map(node => node.sector + ':' + node.digits.join()).sort().join(),
        alsCovers.map(node => node.cells.join()).sort().join('|'), eliminations.map(coverAtomKey).sort().join()].join('/');
      if (reported.has(key)) return;
      reported.add(key);
      const name = inverseName(controllingAhs.length, alsCovers.length);
      results.push({ mode: 'Inverse', proofSource: 'Champagne ALS/AHS', name, proofKind: 'inverse-exocet',
        classification: classify(name, 'AHS control with ALS covers'),
        base: cellsOf(alsCovers), targets: [], digits, sCells: [], companions: [], spoilers: [],
        legalAssignments: proof.count, eliminations, placements: placementsFromRemovals(ctx.domains, grid, eliminations),
        support: [], inverseProof: { controllingAhs, alsCovers } });
    }

    // Discover controlling lines directly from the pencilmarks. Each
    // crossed box supplies a two-cell ALS from their shared digit alphabet.
    function findDirectControls() {
      const inventory = core.ahsConstructor?.(candidateGrid, { maxSize: 3, maxSizeFox: 5 }) || [];
      const groups = new Map();
      const parallel = new Map();
      for (const node of inventory) {
        const { ahsSector: sector, ahsDigits: digits, ahsAllCells: cells, ahsDOF: dof } = node;
        if (sector >= 18 || digits.length < 3 || dof < inverseAhsDofMin
          || dof > inverseAhsDofMax || cells.some(cell => grid[cell])) continue;
        const boxes = [...new Set(cells.map(box))].sort((a, b) => a - b);
        if (boxes.length !== 3) continue;
        const axisKey = [sector < 9, digits.join()].join('|');
        const key = [axisKey, boxes.join()].join('|');
        if (!groups.has(key)) groups.set(key, { boxes, digits, controls: [], axisKey });
        if (!parallel.has(axisKey)) parallel.set(axisKey, []);
        const control = { sector, cells, digits, dof };
        groups.get(key).controls.push(control);
        parallel.get(axisKey).push(control);
      }
      const directLimit = options.maxDirectInverseChecks || 240;
        const minControlCount = Math.max(1, Math.min(4, options.minInverseAhs || 1));
        const maxControlCount = Math.max(minControlCount, Math.min(4, options.maxInverseAhs || 4));
        for (const count of Array.from({ length: maxControlCount - minControlCount + 1 }, (_, i) => minControlCount + i)) {
        let checksForCount = 0;
        let extensionChecks = 0;
        let secondExtensionChecks = 0;
        let thirdExtensionChecks = 0;
        directGroups: for (const { boxes, digits, controls, axisKey } of groups.values()) {
          for (const local of combinations(controls, Math.min(count, 3))) {
            if (new Set(local.map(node => node.sector)).size !== local.length) continue;
            if (count < 4) {
              if (!scanCovers(boxes, digits, local)) break directGroups;
              continue;
            }
            // A band or stack has only three parallel control lines.
            // The fourth links to the same digit placements across it.
            for (const outer of parallel.get(axisKey)) {
              if (controls.includes(outer)) continue;
              const selected = [...local, outer].sort((a, b) => a.sector - b.sector);
              if (!scanCovers(boxes, digits, selected)) break directGroups;
            }
          }
        }
        if (results.length >= resultLimit) return;

        function scanCovers(boxes, digits, selected) {
          // Multiple controls may share cells with the covers. The verifier
          // counts each shared cell as a single assignment.
          const forbidden = count === 1 ? selected[0].cells : [];
          function coverPairs(sector) {
            const eligible = core.UNITS[sector].filter(cell => !grid[cell] && !forbidden.includes(cell)
              && ctx.domains[cell].length >= 2 && ctx.domains[cell].every(digit => digits.includes(digit)));
              return [...combinations(eligible, 2)].flatMap(pair => {
              const values = [...new Set(pair.flatMap(cell => ctx.domains[cell]))].sort((a, b) => a - b);
                const dof = values.length - 2;
                return values.length > 2 && dof >= inverseAlsDofMin && dof <= inverseAlsDofMax
                  ? [{ sector, cells: pair, digits: values, dof }] : [];
            });
          }
          const pools = boxes.map(boxIndex => coverPairs(18 + boxIndex));
          if (pools.some(pool => !pool.length)) return true;
          const extensions = new Map();
          if (extensionChecks < directLimit || secondExtensionChecks < directLimit
            || (count === 1 && thirdExtensionChecks < directLimit)) {
            for (let sector = 0; sector < core.UNITS.length; sector++) {
              for (const node of coverPairs(sector)) extensions.set(node.cells.join(), node);
            }
          }
          for (const first of pools[0]) for (const second of pools[1]) for (const third of pools[2]) {
            if (++checksForCount > directLimit || results.length >= resultLimit) return false;
            const alsCovers = [first, second, third];
            const visitLimit = count === 4 ? 120000 : count === 3 ? 64000 : 12000;
            verifyCovers(alsCovers, visitLimit);
            const coverCells = alsCovers.flatMap(node => node.cells);
            const footprint = [...coverCells, ...selected.flatMap(node => node.cells)];
            const available = [...extensions.values()].filter(extra => !extra.cells.some(cell => coverCells.includes(cell)));
            const touches = (node, cells) => node.cells.some(cell => cells.some(other => ctx.peers[cell].has(other)
              && ctx.domains[cell].some(digit => ctx.domains[other].includes(digit))));
            const connected = new Set(available.filter(node => touches(node, footprint)));
            for (const extra of connected) {
              if (extensionChecks >= directLimit || results.length >= resultLimit) break;
              extensionChecks++;
              verifyCovers([...alsCovers, extra], count === 4 ? 250000 : count === 3 ? 120000 : 64000);
            }
            secondExtensions: for (const [index, left] of available.entries()) {
              for (const right of available.slice(index + 1)) {
                if (secondExtensionChecks >= directLimit || results.length >= resultLimit) break secondExtensions;
                if (left.cells.some(cell => right.cells.includes(cell))) continue;
                const leftConnected = connected.has(left), rightConnected = connected.has(right);
                if ((!leftConnected && !rightConnected)
                  || (leftConnected !== rightConnected && !touches(left, right.cells))) continue;
                secondExtensionChecks++;
                verifyCovers([...alsCovers, left, right], count === 4 ? 400000 : count === 3 ? 250000 : 120000);
              }
            }
            if (count === 1) {
              let combinationsChecked = 0;
              for (const extra of combinations(available, 3)) {
                if (thirdExtensionChecks >= directLimit || results.length >= resultLimit
                  || ++combinationsChecked > directLimit * 16) break;
                if (new Set(extra.flatMap(node => node.cells)).size !== 6) continue;
                // Reach the added nodes from the original footprint through
                // same-digit peer links, allowing one added node to bridge another.
                const reached = extra.filter(node => connected.has(node));
                for (const node of reached) for (const other of extra) {
                  if (!reached.includes(other) && touches(other, node.cells)) reached.push(other);
                }
                if (reached.length !== extra.length) continue;
                thirdExtensionChecks++;
                verifyCovers([...alsCovers, ...extra], 250000);
              }
            }
          }
          return true;

          function verifyCovers(covers, visitLimit) {
            const footprint = [...new Set([...selected, ...covers].flatMap(node => node.cells))];
            const eliminations = footprint.flatMap(cell => ctx.domains[cell].map(digit => ({ cell, digit })));
            certify({ digits, eliminations }, covers, selected, visitLimit);
          }
        }
      }
    }
    findDirectControls();
    if (options.includeForwardSeeds === false || results.length >= resultLimit) return inverseReport();

    const forward = findAlsAhsExocet(candidateGrid, grid, {
      ...options, maxResults: Math.max(options.maxResults || 120, 240),
      includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true,
    }, true);
    const sourceRecords = forward.results.filter(record =>
      record.proofKind === 'plain-double' || record.proofKind === 'two-als-cover-double'
        || record.proofKind === 'three-als-cover-triple' || record.proofKind === 'reciprocal-als-cover');
    // A forward ALS/AHS result can supply geometry for the inverse check.
    // Retain the actual per-node digits, including different ALS alphabets
    // and fixed AHS occurrences that complete a controlling house.
    for (const source of sourceRecords) {
      const alsCovers = source.coverProof?.baseAls;
      const covers = source.coverProof?.covers;
      if (!alsCovers || alsCovers.length < 3 || alsCovers.length > (options.maxInverseAls || 4)
        || alsCovers.some((node, index) => !inverseAlsAllowed(node, index))
        || !covers?.length || covers.length > 4
        || source.coverProof.extraAhs?.length) continue;
      const controllingAhs = covers.map(cover => {
        const [node] = coverNodesFromHouses(ctx, grid, [{ sector: cover.sector, digits: cover.digits || source.digits }]);
        const cells = [...new Set([...node.atoms, ...node.fixed].map(item => item.cell))].sort((a, b) => a - b);
        return { sector: node.sector, cells, digits: node.digits, dof: cells.length - node.digits.length };
      });
      if (new Set(controllingAhs.map(node => node.sector)).size !== controllingAhs.length
        || controllingAhs.some(node => node.dof <= 0)) continue;
      certify(source, alsCovers, controllingAhs, 64000);
      if (results.length >= resultLimit) return inverseReport();
    }
    if (!sourceRecords.length || typeof core.ahsConstructor !== 'function'
      || typeof core.alsConstructor !== 'function') return inverseReport();
    const allAhs = options.ahsInventory
      || core.ahsConstructor(candidateGrid, { maxSize: 8, maxSizeFox: 8 });
    const allAls = options.alsInventory
      || core.alsConstructor(candidateGrid, { maxSizeDOF: 8, maxSizeFox: 8 });
    for (const source of sourceRecords) {
      const digits = [...source.digits];
      const componentBases = source.components?.map(component => component.base)
        || source.coverProof?.baseAls?.map(node => node.cells)
        || [];
      if (componentBases.length < 2) continue;
      const baseUnion = new Set(componentBases.flat());
      const shared = source.plainDoubleProof?.sharedControlCells || [];
      const controls = allAhs.filter(node => !node.ahsAllCells.some(cell => grid[cell])
        && node.ahsDOF > 0 && node.ahsDigits.join(',') === digits.join(',')
        && (node.ahsAllCells.some(cell => shared.includes(cell))
          || node.ahsAllCells.some(cell => source.targets?.includes(cell))));
      if (!controls.length) continue;
      const coverPool = allAls.filter(node => !node.alsAllCells.some(cell => grid[cell])
        && node.alsDOF >= inverseAlsDofMin && node.alsDOF <= inverseAlsDofMax && node.alsDigits.join(',') === digits.join(',')
        && (node.alsAllCells.some(cell => baseUnion.has(cell))
          || node.alsAllCells.some(cell => shared.includes(cell))));
      const required = componentBases.map(base => coverPool.find(node =>
        node.alsAllCells.join(',') === base.join(','))).filter(Boolean);
      if (required.length < 2) continue;
      const extras = coverPool.filter(node => !required.includes(node));
      for (const alsSet of coverCollections(required, extras)) {
        const minControlCount = Math.max(1, Math.min(4, options.minInverseAhs || 1));
        const maxControlCount = Math.max(minControlCount, Math.min(4, options.maxInverseAhs || 4));
        for (let controlCount = minControlCount; controlCount <= Math.min(maxControlCount, controls.length); controlCount += 1) {
          for (const selectedControls of combinations(controls, controlCount)) {
            if (results.length >= resultLimit || checks >= (options.maxInverseChecks || 160)) {
              return inverseReport();
            }
            const key = selectedControls.map(node => node.ahsSector).join(',') + '|'
              + alsSet.map(node => node.alsAllCells.join(',')).sort().join('|')
              + '|' + source.eliminations.map(item => item.cell + ':' + item.digit).join(',');
            if (seen.has(key)) continue;
            seen.add(key);
            checks++;
            certify(source, alsSet.map(node => ({ sector: node.alsSector, cells: node.alsAllCells,
              digits: node.alsDigits, dof: node.alsDOF })), selectedControls.map(node => ({
              sector: node.ahsSector, cells: node.ahsAllCells, digits: node.ahsDigits, dof: node.ahsDOF })), 12000);
          }
        }
      }
    }
    return inverseReport();
  }

  // Every completion uses one template for each base digit. Test the proposed
  // target removals against all disjoint templates and the local house checks.
  function weakTargetProof(ctx, digits, candidates, budget) {
    const templates = digits.map(digit => ({ digit, placements: digitTemplates(ctx, digit) }));
    if (templates.some(group => !group.placements?.length)) return null;
    templates.sort((a, b) => a.placements.length - b.placements.length);
    const occupied = new Set(), truths = [];
    let unsupported = [...candidates], models = 0;
    function visit(index) {
      if (index === templates.length) {
        if (!ctx.feasible(truths)) return true;
        models++;
        unsupported = unsupported.filter(item => occupied.has(item.cell)
          || !ctx.feasible([...truths, item]));
        return true;
      }
      const { digit, placements } = templates[index];
      for (const placement of placements) {
        if (!unsupported.length) return true;
        if (++budget.checks > budget.limit) return false;
        if (placement.some(cell => occupied.has(cell))) continue;
        for (const cell of placement) {
          occupied.add(cell);
          truths.push({ cell, digit });
        }
        const complete = visit(index + 1);
        truths.length -= placement.length;
        for (const cell of placement) occupied.delete(cell);
        if (!complete) return false;
      }
      return true;
    }
    return visit(0) && models ? { eliminations: unsupported, models } : null;
  }

  // Forum Weak Exocet (borescoper): a JE2-derived construct whose four
  // corner boxes have base-digit givens paired along opposite diagonals.
  function findWeak(candidateGrid, grid, options = {}) {
    const ctx = createContext(candidateGrid, grid, options), results = [], seen = new Set();
    const budget = { checks: 0, limit: options.maxWeakTemplateChecks || 500000 };
    const akFootprint = (base, targets, digits, crossLines, cornerBlocks, givens, lostLine) => {
      // AK mode is an extension of the published Weak geometry.  Do not
      // infer it merely from a candidate in the crossover box: the Y cells
      // must be outside the rows/columns occupied by the lost-X witnesses,
      // and the two escape footprints must be non-empty and candidate-backed.
      const baseBlock = box(base[0]);
      const lostCells = core.UNITS[lostLine] || [];
      const lostBlock = cornerBlocks.find(block =>
        core.UNITS[18 + block].some(cell => lostCells.includes(cell)
          && grid[cell] && !digits.includes(grid[cell])));
      if (lostBlock == null) return null;
      const baseBand = Math.floor(baseBlock / 3);
      const baseStack = baseBlock % 3;
      const lostBand = Math.floor(lostBlock / 3);
      if (baseBand === lostBand) return null;
      const yBlock = lostBand * 3 + baseStack;
      const xCells = lostCells.filter(cell => grid[cell] && !digits.includes(grid[cell]));
      if (!xCells.length) return null;
      const yCells = core.UNITS[18 + yBlock].filter(cell => !grid[cell]
        && !xCells.some(source => ctx.peers[cell].has(source))
        && ctx.domains[cell].some(digit => digits.includes(digit)));
      if (!yCells.length) return null;
      const lostPair = [...new Set(givens.filter(item => box(item.cell) === lostBlock)
        .map(item => item.digit))].sort((a, b) => a - b);
      if (lostPair.length !== 2) return null;
      const yPairCells = yCells.filter(cell => ctx.domains[cell].some(digit => lostPair.includes(digit)));
      if (!yPairCells.length) return null;

      // The Z escape block is the third block in the base stack.  Its cells
      // are retained as a proof footprint only when the current marks give
      // every base digit a legal seat there.  W is the corresponding
      // non-target footprint in the two target boxes.  This deliberately
      // does not apply W eliminations here; the published AK conclusion is
      // conditional on the exact Y/Z/W incidence, and a partial footprint
      // must not become a false deduction.
      const remainingBands = [0, 1, 2].filter(band => band !== baseBand && band !== lostBand);
      if (remainingBands.length !== 1) return null;
      const zBlock = remainingBands[0] * 3 + baseStack;
      const zCells = core.UNITS[18 + zBlock].filter(cell => !grid[cell]
        && ctx.domains[cell].some(digit => digits.includes(digit)));
      const targetBlocks = [...new Set(targets.map(box))];
      const wCells = targetBlocks.flatMap(block => core.UNITS[18 + block]
        .filter(cell => !grid[cell] && !targets.includes(cell)
          && ctx.domains[cell].some(digit => digits.includes(digit))));
      if (!zCells.length || !wCells.length) return null;
      return { yBlock, yCells: yPairCells, xCells, zBlock, zCells,
        wCells: [...new Set(wCells)], lostPair, digits: [...digits] };
    };
    const add = (base, targets, digits, crossLines, cornerBlocks, givens, lostLine) => {
      const proposed = targets.flatMap(cell => !grid[cell]
        ? ctx.domains[cell].filter(digit => !digits.includes(digit)).map(digit => ({cell,digit})) : []);
      if (!proposed.length) return;
      const key = JSON.stringify([base,targets,cornerBlocks]);
      if (seen.has(key)) return; seen.add(key);
      const proof = weakTargetProof(ctx, digits, proposed, budget);
      if (!proof?.eliminations.length) return;
      const ak = akFootprint(base, targets, digits, crossLines, cornerBlocks, givens, lostLine);
      results.push({ mode:'Weak', proofSource:'David templates', name:'Weak Exocet', proofKind:'weak',
        classification: classify('Weak Exocet', 'Verified target support'),
        base, targets, digits, crossLines, sCells: [...new Set(crossLines.flatMap(line=>core.UNITS[line]))],
        companions:[], relaxedCompanions:[], mirrorCells:[], covers:[], houseChecks:[],
        legalAssignments:proof.models, lockedMembers:[], placements:[], directRules:[], directSupport:[],
        templateCheck:false, templateEliminations:[], templateSupport:[], spoilers:[], rogueDigit:undefined,
        weakProof:{cornerBlocks, givens, lostLine, ak}, eliminations:proof.eliminations, support:atoms([
          ...base.flatMap(cell=>ctx.domains[cell].map(digit=>({cell,digit}))),
          ...givens, ...targets.flatMap(cell=>ctx.domains[cell].map(digit=>({cell,digit})))
        ].concat(ak ? [
          ...ak.xCells.flatMap(cell => ctx.domains[cell].map(digit => ({ cell, digit }))),
          ...ak.yCells.flatMap(cell => ctx.domains[cell].filter(digit => ak.lostPair.includes(digit)).map(digit => ({ cell, digit }))),
          ...ak.zCells.flatMap(cell => ctx.domains[cell].filter(digit => digits.includes(digit)).map(digit => ({ cell, digit }))),
          ...ak.wCells.flatMap(cell => ctx.domains[cell].filter(digit => digits.includes(digit)).map(digit => ({ cell, digit }))),
        ] : []))
      });
    };
    for (let transpose of [false,true]) {
      const at=(r,c)=>transpose?c*9+r:r*9+c;
      for (let band=0;band<3;band++) for (let baseRow=band*3;baseRow<band*3+3;baseRow++)
        for (let stack=0;stack<3;stack++) {
          const otherRows=[0,1,2].filter(x=>x!==baseRow%3);
          for (const omitted of [0,1,2]) {
            const base=[0,1,2].filter(x=>x!==omitted).map(c=>at(baseRow,stack*3+c));
            const digits=[...new Set(base.flatMap(cell=>ctx.domains[cell]))].sort((a,b)=>a-b);
            if (digits.length!==4||base.some(cell=>grid[cell])) continue;
            const otherBands=[0,1,2].filter(x=>x!==band), otherStacks=[0,1,2].filter(x=>x!==stack);
            const cornerBlocks=otherBands.flatMap(b=>otherStacks.map(s=>b*3+s));
            const cornerGivens=cornerBlocks.flatMap(block=>core.UNITS[18+block]
              .filter(cell=>grid[cell]&&digits.includes(grid[cell])).map(cell=>({cell,digit:grid[cell]})));
            if (cornerBlocks.some(block=>cornerGivens.filter(item=>box(item.cell)===block).length!==2)) continue;
            const pairs=cornerBlocks.map(block=>cornerGivens.filter(item=>box(item.cell)===block).map(item=>item.digit).sort((a,b)=>a-b).join(''));
            if (new Set(pairs).size!==2 || pairs[0]!==pairs[3] || pairs[1]!==pairs[2]) continue;
            // Corresponding target columns in the two target stacks.
            const cols=stack===0 ? [5,8] : stack===1 ? [2,8] : [0,3];
            const targets=otherRows.flatMap(r=>cols.map(c=>at(band*3+r, c)));
            const crossCols=[...new Set([...cols,stack*3+omitted])];
            const crossLines=crossCols.map(c=>transpose?c:9+c);
            const givens=cornerGivens;
            const lostLine=crossLines.find(line=>core.UNITS[line].some(cell=>grid[cell]&& !digits.includes(grid[cell])));
            if (lostLine===undefined) continue;
            add(base,targets,digits,crossLines,cornerBlocks,givens,lostLine);
          }
        }
    }
    return {mode:'Weak',results};
  }

  // David P Bird's SET/Mutant Exocet.  This is deliberately kept separate
  // from the ordinary Complex geometry: the base pair and the two targets
  // need not share the usual parallel cross-lines.  The certificate is still
  // purely local: every permitted one-digit template through either base
  // cell must reach one of the two disjoint targets.
  function findMutantExocet(candidateGrid, grid, options = {}) {
    const ctx = createContext(candidateGrid, grid, options);
    const results = [], seen = new Set();
    const maxResults = options.maxMutantResults || 48;
    const maxChecks = options.maxMutantChecks || 120000;
    let checks = 0;
    const add = (base, targets, digits, witnesses, eliminations) => {
      const unique = atoms(eliminations);
      if (!unique.length) return;
      const key = JSON.stringify([base, targets, unique]);
      if (seen.has(key)) return;
      seen.add(key);
      results.push({ mode: 'Complex-David', name: 'Mutant Exocet', proofKind: 'mutant-exocet',
        proofSource: 'David SET templates',
        classification: classify('Complex Exocet', 'Mutant · SET'),
        base, targets, digits, crossLines: [], sCells: [], companions: [], mirrorCells: [],
        covers: [], houseChecks: [], legalAssignments: witnesses.reduce((sum, item) => sum + item.count, 0),
        lockedMembers: [], placements: placementsFromRemovals(ctx.domains, grid, unique),
        directRules: [], directSupport: [], templateCheck: true, templateEliminations: unique,
        templateSupport: atoms(witnesses.flatMap(item => item.templates.flatMap(template =>
          template.map(cell => ({ cell, digit: item.digit }))))),
        spoilers: [], rogueDigit: undefined,
        mutantProof: { witnesses, base, targets },
        support: atoms([...base.flatMap(cell => digits.map(digit => ({ cell, digit }))),
          ...targets.flatMap(cell => digits.map(digit => ({ cell, digit })))]),
        eliminations: unique,
      });
    };
    for (let baseCell = 0; baseCell < 81; baseCell += 1) {
      if (grid[baseCell]) continue;
      const baseBox = box(baseCell);
      const baseHouse = core.UNITS.slice(0, 18).findIndex(unit => unit.includes(baseCell)
        && unit.some(cell => cell !== baseCell && !grid[cell] && box(cell) === baseBox));
      if (baseHouse < 0) continue;
      for (const other of core.UNITS[18 + baseBox]) {
        if (other <= baseCell || grid[other]) continue;
        const sameRow = row(other) === row(baseCell);
        const sameCol = col(other) === col(baseCell);
        if (!sameRow && !sameCol) continue;
        const base = [baseCell, other];
        const digits = [...new Set(base.flatMap(cell => ctx.domains[cell]))].sort((a, b) => a - b);
        if (digits.length < 3 || digits.length > (options.maxMutantDigits || 4)) continue;
        const targetPool = Array.from({ length: 81 }, (_, cell) => cell).filter(cell =>
          !grid[cell] && !base.includes(cell) && !ctx.peers[base[0]].has(cell)
          && !ctx.peers[base[1]].has(cell) && ctx.domains[cell].some(digit => digits.includes(digit)));
        for (let i = 0; i < targetPool.length; i += 1) for (let j = i + 1; j < targetPool.length; j += 1) {
          if (++checks > maxChecks || results.length >= maxResults) return { mode: 'Complex-David', results };
          const targets = [targetPool[i], targetPool[j]];
          if (ctx.peers[targets[0]].has(targets[1])) continue;
          const witnesses = [];
          let valid = true;
          for (const digit of digits) {
            const templates = digitTemplates(ctx, digit);
            if (!templates) return { mode: 'Complex-David', results };
            const throughBase = templates.filter(template => template.some(cell => base.includes(cell)));
            const reaching = throughBase.filter(template => template.some(cell => targets.includes(cell)));
            if (!throughBase.length || reaching.length !== throughBase.length) { valid = false; break; }
            witnesses.push({ digit, count: reaching.length, templates: reaching });
          }
          if (!valid) continue;
          const eliminations = targets.flatMap(cell => ctx.domains[cell]
            .filter(digit => !digits.includes(digit) || !witnesses.some(witness =>
              witness.templates.some(template => template.includes(cell) && witness.digit === digit)))
            .map(digit => ({ cell, digit })));
          add(base, targets, digits, witnesses, eliminations);
        }
      }
    }
    return { mode: 'Complex-David', results };
  }

  function findComplexExocet(candidateGrid, grid, options) {
    const mode = 'Complex';
    const domains = grid.map((digit, cell) => digit ? [] : [...candidateGrid[cell]]);
    const fixed = [...grid];
    const prerequisites = new Map();
    // Use one simultaneous pass of hidden singles from the supplied marks.
    for (const unit of core.UNITS) for (const digit of DIGITS) {
      if (unit.some(cell => grid[cell] === digit)) continue;
      const seats = unit.filter(cell => domains[cell].includes(digit));
      if (seats.length !== 1) continue;
      const cell = seats[0];
      if (prerequisites.has(cell) && prerequisites.get(cell) !== digit) return { mode, results: [] };
      prerequisites.set(cell, digit);
    }
    for (const [cell, digit] of prerequisites) {
      if (core.peersOf(cell).some(peer => fixed[peer] === digit || prerequisites.get(peer) === digit)) {
        return { mode, results: [] };
      }
      fixed[cell] = digit;
      domains[cell] = [];
      for (const peer of core.peersOf(cell)) domains[peer] = domains[peer].filter(value => value !== digit);
    }
    if (fixed.some((value, cell) => !value && !domains[cell].length)) return { mode, results: [] };
    const ctx = createContext(domains, fixed, options);
    const verifier = createMixedCoverVerifier(ctx, fixed);
    const results = [];
    const templateResults = new Map();
    const matchedLayouts = new Set();
    const limit = options.maxComplexResults || 96;
    const constraints = new Set();
    const prerequisiteAtoms = [...prerequisites].map(([cell, digit]) => ({ cell, digit }));
    const maxOrder = Math.min(5, options.maxLinkedAhs || 5);
    const minOrder = Math.max(4, options.minLinkedAhs || 4);

    function* combinations(values, size, start = 0, chosen = []) {
      if (chosen.length === size) { yield chosen; return; }
      for (let i = start; i <= values.length - (size - chosen.length); i++) {
        yield* combinations(values, size, i + 1, [...chosen, values[i]]);
      }
    }

    function targetProjections(base, byDigit, truthCells, eligible) {
      const witnesses = new Map();
      for (const anchor of base) for (const digit of domains[anchor]) {
        for (const template of byDigit.get(digit)) {
          if (!template.includes(anchor)) continue;
          const targetSeats = template.filter(cell => truthCells.has(cell) && eligible[cell]);
          if (!targetSeats.length) return [];
          witnesses.set(targetSeats.join(), targetSeats);
        }
      }
      return [...witnesses.values()];
    }

    function proveTemplatePairs(base, byDigit, eligible) {
      const support = new Set();
      const candidates = verifier.candidates.filter(item => eligible[item.cell] || base.includes(item.cell));
      const used = new Map([...byDigit.keys()].map(digit => [digit, new Set()]));
      const left = new Map(domains[base[0]].map(digit => [digit,
        byDigit.get(digit).filter(template => template.includes(base[0]))]));
      const right = new Map(domains[base[1]].map(digit => [digit,
        byDigit.get(digit).filter(template => template.includes(base[1]))]));
      let count = 0, visits = 0;
      for (const [a, first] of left) for (const [b, second] of right) {
        if (a === b) continue;
        for (const one of first) for (const two of second) {
          if (++visits > (options.maxComplexStates || 180000)) return null;
          if (one.some(cell => two.includes(cell))) continue;
          count++;
          used.get(a).add(one);
          used.get(b).add(two);
          for (const item of candidates) {
            if (item.digit === a ? one.includes(item.cell)
              : item.digit === b ? two.includes(item.cell)
              : !one.includes(item.cell) && !two.includes(item.cell)) support.add(coverAtomKey(item));
          }
        }
      }
      return count ? { support, count, templates: [...used].filter(([, sets]) => sets.size)
        .map(([digit, sets]) => ({ digit, cells: [...sets] })) } : null;
    }

    function localProjections(base, truthHouses, eligible) {
      const projections = new Map();
      for (const anchor of base) for (const digit of domains[anchor]) {
        const seats = truthHouses.map(sector => core.UNITS[sector].filter(cell =>
          ctx.domains[cell].includes(digit) && !ctx.peers[anchor].has(cell)));
        const { assignments, complete } = crossHouseAssignments(ctx, seats, digit, 4000);
        if (!complete) return [];
        for (const assignment of assignments) {
          const cells = assignment.map(item => item.cell).filter(cell => eligible[cell]);
          if (!cells.length) return [];
          projections.set(cells.join(), cells);
        }
      }
      return [...projections.values()];
    }

    for (const order of [4, 5]) {
      if (order < minOrder || order > maxOrder) continue;
      for (const transpose of [false, true]) {
        const baseLines = transpose ? core.ROWS : core.COLS;
        for (const line of baseLines) for (const base of combinations(line.filter(cell => !fixed[cell]), 2)) {
          if (box(base[0]) !== box(base[1])) continue;
          const digits = [...new Set(base.flatMap(cell => domains[cell]))].sort((a, b) => a - b);
          const dof = digits.length - base.length;
          if (digits.length < 3 || digits.length > 4 || dof < (options.minLinkedAlsDof ?? 0)
            || dof > (options.maxLinkedAlsDof ?? 3)) continue;
          const byDigit = new Map(digits.map(digit => [digit, digitTemplates(ctx, digit)]));
          if ([...byDigit.values()].some(templates => !templates?.length)) continue;
          let templateProof;
          const axis = transpose ? col : row;
          const lines = Array.from({ length: 9 }, (_, i) => i)
            .filter(i => base.every(cell => axis(cell) !== i)).map(i => i + (transpose ? 9 : 0));
          const eligible = fixed.map((value, cell) => !value && !base.includes(cell)
            && base.every(other => !ctx.peers[cell].has(other))
            && domains[cell].some(digit => digits.includes(digit)));
          const groupLines = transpose ? core.ROWS : core.COLS;
          const miniLines = core.BOXES.flatMap(boxCells => groupLines.map((cells, index) => ({
            sector: index + (transpose ? 0 : 9),
            cells: cells.filter(cell => boxCells.includes(cell) && eligible[cell]),
          })).filter(group => group.cells.length >= 2));
          // Start with the two verified layouts: a box crossing three
          // parallel lines, or five parallel lines. Both transpose.
          const geometries = order === 5 ? [...combinations(lines, order)] : [];
          if (order === 4) for (const parallel of combinations(lines, order - 1)) {
            for (let sector = 18; sector < 27; sector++) {
              if (base.some(cell => core.UNITS[sector].includes(cell))) continue;
              if (!parallel.some(house => core.UNITS[house].some(cell => core.UNITS[sector].includes(cell)))) continue;
              geometries.push([...parallel, sector]);
            }
          }
          for (const truthHouses of geometries) {
            const truthCells = new Set(truthHouses.flatMap(sector => core.UNITS[sector]));
            const witnesses = targetProjections(base, byDigit, truthCells, eligible);
            if (!witnesses.length) continue;
            let truthCovers, coverProjections;
            const proofs = new Map();
            const mixedBox = order === 4 ? truthHouses.at(-1) : null;
            for (const group of miniLines) {
              const cells = group.cells.filter(cell => truthCells.has(cell));
              if (cells.length < 2) continue;
              if (mixedBox !== null && cells.some(cell => !core.UNITS[mixedBox].includes(cell))) continue;
              const uncovered = witnesses.filter(witness => !witness.some(cell => cells.includes(cell)));
              if (!uncovered.length || uncovered.length === witnesses.length) continue;
              for (const singleton of uncovered[0]) {
                if (mixedBox !== null ? !core.UNITS[mixedBox].includes(singleton)
                  : !cells.some(cell => axis(cell) === axis(singleton))) continue;
                if (!uncovered.every(witness => witness.includes(singleton))
                  || witnesses.every(witness => witness.includes(singleton))) continue;
                const targets = [singleton, ...cells];
                const layoutKey = base.join() + '|' + targets.join();
                const targetDigits = DIGITS.filter(digit => !digits.includes(digit)
                  && core.UNITS[group.sector].some(cell => domains[cell].includes(digit))
                  && core.UNITS[group.sector].every(cell => fixed[cell] !== digit
                    && (!domains[cell].includes(digit) || cells.includes(cell))));
                const targetAhs = targetDigits.length
                  ? coverNodesFromHouses(ctx, fixed, [{ sector: group.sector, digits: targetDigits }]) : [];
                // Cache proofs for the same requirements across target layouts.
                const key = [base.join(), truthHouses.join(), targetAhs.length ? group.sector : '',
                  targetDigits.join()].join('|');
                if (constraints.has(key + '|' + targets.join())) continue;
                constraints.add(key + '|' + targets.join());
                coverProjections ||= localProjections(base, truthHouses, eligible);
                const coverMatch = coverProjections.length && coverProjections.every(witness =>
                  witness.some(cell => targets.includes(cell)));
                let proof;
                if (coverMatch) {
                  truthCovers ||= coverNodesFromHouses(ctx, fixed, truthHouses.map(sector => ({ sector, digits })));
                  if (!proofs.has(key)) proofs.set(key,
                    verifier.verify(base, digits, truthCovers, targetAhs, options.maxComplexStates || 180000));
                  proof = proofs.get(key);
                }
                let eliminations = proof ? verifier.candidates.filter(item => !proof.support.has(coverAtomKey(item))) : [];
                const targetCandidates = proof && order === 5 ? verifier.candidates.filter(item => cells.includes(item.cell)
                  && digits.includes(item.digit) && proof.support.has(coverAtomKey(item))) : [];
                if (targetCandidates.length) {
                  const checked = verifyCoverSupport(ctx, base, digits, truthCovers, targetAhs, targetCandidates,
                    options.maxComplexStates || 180000, true);
                  if (checked) eliminations = atoms([...eliminations,
                    ...targetCandidates.filter(item => !checked.support.has(coverAtomKey(item)))]);
                }
                const matchedCovers = eliminations.some(item => targets.includes(item.cell));
                if (!matchedCovers) {
                  if (matchedLayouts.has(layoutKey) || templateResults.has(layoutKey)) continue;
                  if (templateProof === undefined) templateProof = proveTemplatePairs(base, byDigit, eligible);
                  if (!templateProof) continue;
                  eliminations = verifier.candidates.filter(item => [...base, ...targets].includes(item.cell)
                    && !templateProof.support.has(coverAtomKey(item)));
                  if (!eliminations.some(item => targets.includes(item.cell))) continue;
                }
                const record = {
                  mode, name: 'Complex Exocet', proofKind: 'complex-exocet',
                  classification: classify('Complex Exocet', matchedCovers ? 'ALS/AHS DOF' : 'Digit templates'),
                  proofSource: matchedCovers ? 'Champagne ALS/AHS' : 'David templates',
                  base, digits, targets, targetGroups: [{ cells: [singleton] }, { cells }],
                  sCells: matchedCovers ? [...truthCells].filter(cell => !targets.includes(cell) && !base.includes(cell)
                    && digits.some(digit => ctx.domains[cell].includes(digit)
                      && base.some(anchor => domains[anchor].includes(digit) && !ctx.peers[anchor].has(cell)))) : [],
                  companions: [], spoilers: [], support: [], crossLines: truthHouses,
                  legalAssignments: matchedCovers ? proof.count : templateProof.count, eliminations,
                  placements: placementsFromRemovals(ctx.domains, fixed, eliminations),
                  alsProof: matchedCovers ? { cells: base, digits, dof } : undefined,
                  coverProof: matchedCovers ? { covers: truthCovers, extraAhs: targetAhs, removals: eliminations } : undefined,
                  complexProof: { truthHouses, prerequisites: prerequisiteAtoms,
                    templates: matchedCovers ? undefined : templateProof.templates },
                };
                if (matchedCovers) {
                  matchedLayouts.add(layoutKey);
                  templateResults.delete(layoutKey);
                  results.push(record);
                } else templateResults.set(layoutKey, record);
                if (!options.complexSource && results.length >= limit) return { mode, results };
              }
            }
          }
        }
      }
    }
    const mutantResults = options.complexSource === 'David'
      ? findMutantExocet(candidateGrid, grid, options).results
      : [];
    const selected = options.complexSource === 'Champagne'
      // Champagne Complex prefers the Strmckr ALS/AHS certificate for a
      // layout, but keeps the verified template-cover fallback when that
      // certificate is unavailable.  A matched layout has already removed
      // its template fallback above.
      ? [...results, ...templateResults.values()]
      : options.complexSource === 'David'
        ? [...templateResults.values(), ...mutantResults]
        : [...results, ...templateResults.values()];
    return { mode, results: selected.slice(0, limit) };
  }

  function findJeComposite(candidateGrid, grid, variant, options) {
    // David's JE3/JE4 names are composite forms: they are not new target
    // geometries, but two verified JE2 components sharing three or four
    // distinct target cells.  Reuse the complete JE proof engine, then keep
    // only records whose verified target union has the requested cardinality.
    const report = find(candidateGrid, grid, { ...options, mode: 'JE' });
    const targetCount = variant === 'JE3' ? 3 : variant === 'JE4' ? 4 : 2;
    const results = (report.results || []).filter(record => {
      const count = new Set(record.targets || []).size;
      if (variant === 'JE2') return count === 2;
      return count === targetCount && (record.components?.length || record.name === 'Double JE');
    }).map(record => ({
      ...record,
      mode: variant,
      name: variant === 'JE3' ? 'JE3' : variant === 'JE4' ? 'JE4' : 'JE2',
      classification: classify('Junior Exocet', variant),
      jeVariant: variant,
    }));
    return { mode: variant, results };
  }

  function find(candidateGrid, grid, { mode: requestedMode = 'JR', ...options } = {}) {
    // JE has its own report stream but shares the verified junior proof
    // engine. JR remains the ordinary two-target search; JE adds JE+ groups.
    if (['JE2', 'JE3', 'JE4'].includes(requestedMode)) {
      return findJeComposite(candidateGrid, grid, requestedMode, options);
    }
    const mode = requestedMode === 'JE' ? 'JR' : requestedMode;
    if (mode === 'Complex') return findComplexExocet(candidateGrid, grid, { ...options, complexSource: 'Champagne' });
    if (mode === 'Complex-David') {
      const report = findComplexExocet(candidateGrid, grid, { ...options, complexSource: 'David' });
      return { ...report, mode: 'Complex-David', results: report.results.map(record => ({ ...record, mode: 'Complex-David' })) };
    }
    if (mode === 'Plain') return findAlsAhsExocet(candidateGrid, grid,
      options.plainVariant ? { ...options } : options);
    if (mode === 'Plain-Almost') return findAlsAhsExocet(candidateGrid, grid, { ...options, plainVariant: 'almost' });
    if (mode === 'Inverse') return findInverseExocet(candidateGrid, grid, options);
    if (mode === 'Inverse-Almost') return findInverseExocet(candidateGrid, grid, { ...options, inverseVariant: 'almost' });
    if (mode === 'Weak') return findWeak(candidateGrid, grid, options);
    if (!['JR', 'SR', 'Almost'].includes(mode)) throw new Error('Unknown Exocet search');
    if (!Array.isArray(grid) || grid.length !== 81 || !Array.isArray(candidateGrid) || candidateGrid.length !== 81) throw new Error('Exocet needs an 81-cell grid');
    const ctx = createContext(candidateGrid, grid, options);
    if (ctx.domains.some(values => !values.length)) return { mode: requestedMode, results: [] };
    const results = [], seen = new Set(), components = [], mixedSeeds = [];
    function retain(result) {
      if (!result) return;
      const key = JSON.stringify([result.base, [...result.targets].sort((a,b) => a-b), result.crossLines]);
      if (seen.has(key)) return;
      seen.add(key);
      if (result.models.length && components.length < (options.maxDoubleComponents || 120)) components.push(result);
      const { uniquenessArgument, xRuleArgument: xArgument, models, ...ordinary } = result;
      if (requestedMode === 'JE') {
        ordinary.mode = 'JE';
        if (ordinary.name === 'Junior Exocet') ordinary.name = 'Junior Exocet · JE';
        if (ordinary.name === 'Double JR') ordinary.name = 'Double JE';
      }
      if (ordinary.eliminations.length || ordinary.placements?.length) results.push(ordinary);
      if (uniquenessArgument?.eliminations.length) {
        // A uniqueness follow-up is a selectable, standalone proof.  Keep the
        // ordinary JE effects visible in that proof as well; otherwise selecting
        // the follow-up hid valid target/template removals proved by the same
        // construct (for example the non-base target digits).  The argument's
        // own `eliminations` remains uniqueness-only for provenance.
        const complete = atoms([...ordinary.eliminations, ...uniquenessArgument.eliminations]);
        results.push({ ...ordinary, proofKind:'uniqueness', requiresUnique:true,
        name:ordinary.name+' · Base-pair compatibility · Uniqueness argument',
        uniquenessArgument, support:uniquenessArgument.support,
        templateEliminations:uniquenessArgument.templateEliminations, templateSupport:uniquenessArgument.templateSupport,
        mirrorEliminations:uniquenessArgument.mirrorEliminations, directRules:[], directSupport:[],
        ordinaryEliminations: atoms(ordinary.eliminations), uniquenessOnlyEliminations: atoms(uniquenessArgument.eliminations),
        eliminations: complete, placements:[],forcedBaseGroups:[],condition4Proofs:[] });
      }
      if (xArgument?.eliminations.length) {
        // The X-Rule is a uniqueness follow-up to the same complete JE
        // certificate. Keep the ordinary Exocet effects in the selectable
        // proof, while preserving the X-only removals separately.
        const complete = atoms([...ordinary.eliminations, ...xArgument.eliminations]);
        results.push({ ...ordinary, proofKind:'x-rule', requiresUnique:true,
        name:ordinary.name+' · X-Rule · Uniqueness argument', uniquenessArgument:xArgument,
        eliminations:complete, ordinaryEliminations:atoms(ordinary.eliminations),
        uniquenessOnlyEliminations:atoms(xArgument.eliminations),
        support:atoms([...(ordinary.support || []), ...(xArgument.support || [])]),
        templateEliminations:atoms([...(ordinary.templateEliminations || []), ...(xArgument.templateEliminations || [])]),
        templateSupport:atoms([...(ordinary.templateSupport || []), ...(xArgument.templateSupport || [])]),
        mirrorEliminations:atoms([...(ordinary.mirrorEliminations || []), ...(xArgument.mirrorEliminations || [])]),
        directRules:[], directSupport:[],
        placements:[],forcedBaseGroups:[],condition4Proofs:[] });
      }
    }
    for (const transpose of [false, true]) {
      const cellAt = (r, c) => transpose ? c * 9 + r : r * 9 + c;
      for (let band = 0; band < 3; band++) for (let baseRow = band * 3; baseRow < band * 3 + 3; baseRow++) {
        for (let stack = 0; stack < 3; stack++) for (let omitted = 0; omitted < 3; omitted++) {
          const base = [0, 1, 2].filter(offset => offset !== omitted).map(offset => cellAt(baseRow, stack * 3 + offset));
          if (base.some(cell => grid[cell])) continue;
          const baseDigits = [...new Set(base.flatMap(cell => ctx.domains[cell]))].sort((a, b) => a - b);
          if (mode === 'SR' && baseDigits.length === 5 && (options.maxBaseDigits ?? 5) >= 5) {
            findGroupedSenior(ctx, grid, { base, digits: baseDigits, transpose, stack, omitted }, retain);
          }
          if (baseDigits.length < 3 || baseDigits.length > (options.maxBaseDigits || 4)) continue;
          const otherStacks = [0, 1, 2].filter(index => index !== stack);
          for (let c1 = otherStacks[0] * 3; c1 < otherStacks[0] * 3 + 3; c1++) {
            for (let c2 = otherStacks[1] * 3; c2 < otherStacks[1] * 3 + 3; c2++) {
              const columns = [stack * 3 + omitted, c1, c2];
              const crossLines = columns.map(c => transpose ? c : 9 + c);
              if (mode === 'SR' && options.includeMixedSenior !== false) mixedSeeds.push({base,columns,baseRow,band,transpose,digits:baseDigits});
              const expanded = columns.flatMap(c => Array.from({ length: 9 }, (_, r) => cellAt(r, c)))
                .filter(cell => !base.some(source => ctx.peers[source].has(cell)));
              const pairs = [];
              if (mode !== 'SR') {
                const rows = [band * 3, band * 3 + 1, band * 3 + 2].filter(r => r !== baseRow);
                for (const r1 of rows) for (const r2 of rows) pairs.push([cellAt(r1, c1), cellAt(r2, c2)]);
              } else {
                // Senior targets may include one fixed base digit as a
                // locked target member. Keep that cell in the candidate pool
                // so the target-house lock can be verified by analyze().
                const available = expanded.filter(cell =>
                  (!grid[cell] && ctx.domains[cell].some(digit => baseDigits.includes(digit)))
                  || (grid[cell] && baseDigits.includes(grid[cell])));
                for (let a = 0; a < available.length; a++) for (let b = a + 1; b < available.length; b++) {
                  const pair = [available[a], available[b]];
                  pairs.push(pair);
                }
              }
              const constructs = pairs.map(targets => ({ targets }));
              if (mode === 'JR' && requestedMode === 'JE' && options.includeJePlus !== false) {
                const rows = [band * 3, band * 3 + 1, band * 3 + 2].filter(r => r !== baseRow);
                const objects = [c1, c2].map(c => {
                  const cells = rows.map(r => cellAt(r, c));
                  const ordinary = cells.filter(cell => cells.filter(other => other !== cell)
                    .every(other => !ctx.domains[other].some(digit => baseDigits.includes(digit)
                      && ctx.domains[cell].includes(digit)))).map(cell => ({ cells: [cell] }));
                  return [...ordinary, ...lockedTargetPairs(ctx, cells, baseDigits, grid)];
                });
                for (const left of objects[0]) for (const right of objects[1]) {
                  if (left.cells.length === 1 && right.cells.length === 1) continue;
                  const mirrorCells = [c1, c2].flatMap(c => rows.flatMap(r => [0, 1, 2]
                    .map(offset => Math.floor(c / 3) * 3 + offset).filter(other => other !== c).map(other => cellAt(r, other))));
                  constructs.push({ targets: [...left.cells, ...right.cells], targetGroups: [left, right], mirrorCells });
                }
              }
              for (const construct of constructs) {
                const { targets } = construct;
                const lockedSeniorTarget = mode === 'SR'
                  && targets.some(cell => grid[cell] && baseDigits.includes(grid[cell]));
                if (targets.some(cell => (grid[cell] && !lockedSeniorTarget)
                  || !ctx.domains[cell].some(digit => baseDigits.includes(digit)))) continue;
                const canonicalRow = cell => transpose ? col(cell) : row(cell);
                const canonicalCol = cell => transpose ? row(cell) : col(cell);
                const transferredTargets = targets.filter(cell => Math.floor(canonicalRow(cell) / 3) !== band).length;
                const juniorGeometry = mode === 'JR' || (mode === 'SR' && targets.length === 2
                  && !transferredTargets && [c1,c2].every(c => targets.some(cell => canonicalCol(cell) === c)));
                const companions = expanded.filter(cell => !targets.includes(cell)
                  && targets.some(target => canonicalRow(target) === canonicalRow(cell)));
                const relaxedCompanions = companions.filter(cell => ctx.domains[cell].some(digit => baseDigits.includes(digit)));
                if (mode === 'JR') {
                  const canonicalCol = cell => transpose ? row(cell) : col(cell);
                  if (companions.some(cell => ctx.domains[cell].some(digit => baseDigits.includes(digit)
                    && targets.some(target => canonicalCol(target) === canonicalCol(cell) && ctx.domains[target].includes(digit))))) continue;
                } else if (mode === 'SR' && relaxedCompanions.length) continue;
                // Almost keeps companion candidates in its S-cell count and
                // enumerates both outcomes. A base digit in a companion is not
                // a reason to discard that complete conditional proof.
                const sCells = expanded.filter(cell => !targets.includes(cell));
                if (juniorGeometry && !construct.mirrorCells) construct.mirrorCells = targets.flatMap(target => {
                  const r = canonicalRow(target), c = transpose ? row(target) : col(target);
                  const mirrorRow = targets.every(other => canonicalRow(other) === r) ? rowsOther(r, baseRow, band) : r;
                  return [0, 1, 2].map(offset => Math.floor(c / 3) * 3 + offset)
                    .filter(other => other !== c).map(other => cellAt(mirrorRow, other));
                });
                const result = analyze(ctx, { base, ...construct, crossLines, sCells, companions, relaxedCompanions,
                  digits: baseDigits, transpose, juniorGeometry,
                  ...(mode === 'SR' ? { targetLayout: { inBand: targets.length - transferredTargets, transferred: transferredTargets,
                    baseCrossLine: targets.filter(cell => canonicalCol(cell) === columns[0]).length } } : {}) }, mode, grid);
                retain(result);
              }
            }
          }
        }
      }
    }
    for (const seed of mixedSeeds) findMixedSenior(ctx,seed,grid,retain);
    // MSLS is David Bird's JE-side extension. Keep it out of JR and the
    // Champagne engines, but expose it through the dedicated JE button.
    if (mode === 'JR' && requestedMode === 'JE' && options.includeMslsCombination !== false && core.exocetMsls) {
      const msls = core.exocetMsls.find(candidateGrid, grid, options)
        .map(record => ({ ...record, mode: 'JE' }));
      results.unshift(...msls);
    }
    const doubles=options.includeDouble !== false && mode !== 'Almost' ? combine(ctx,components,mode,grid) : [];
    const limit=options.maxResults || 120;
    // Prefer the compact/shared-target proof when several valid Doubles use
    // the same components. Keep the other verified proofs available after it.
    doubles.sort((a, b) => (a.targets.length - b.targets.length)
      || (a.base.length - b.base.length));
    // Preserve Double proofs when the display cap is reached by single results.
    const reserve=results.length+doubles.length>limit && results.length && doubles.length && limit>1
      ? Math.min(doubles.length,limit-1,Math.max(1,Math.floor(limit/3))) : 0;
    const finalResults = reserve ? [...results.slice(0,limit-reserve),...doubles.slice(0,reserve)]
      : [...results,...doubles].slice(0,limit);
    if (requestedMode === 'JE') {
      for (const result of finalResults) {
        result.mode = 'JE';
        if (result.name === 'Junior Exocet') result.name = 'Junior Exocet · JE';
        if (result.name === 'Double JR') result.name = 'Double JE';
      }
    }
    return { mode: requestedMode, results: finalResults };
  }
  function findGroupedSenior(ctx, grid, { base, digits, transpose, stack, omitted }, emit) {
    const templates = base.map(cell => ctx.domains[cell].map(digit => {
      const placements = digitTemplates(ctx, digit)?.filter(template => template.includes(cell));
      return { digit, placements };
    }));
    if (templates.flat().some(group => !group.placements)) return;
    const singleTemplates = templates.flatMap(groups => groups.flatMap(group => group.placements));
    if (!singleTemplates.length) return;
    let models;
    function compatibleModels() {
      const result = [];
      let checks = 0;
      for (const left of templates[0]) for (const right of templates[1]) {
        if (left.digit === right.digit) continue;
        for (const a of left.placements) for (const b of right.placements) {
          if (++checks > (ctx.options.maxGroupedSeniorChecks || 20000)) return [];
          if (a.some(cell => b.includes(cell))) continue;
          const truths = [...a.map(cell => ({ cell, digit: left.digit })), ...b.map(cell => ({ cell, digit: right.digit }))];
          if (ctx.feasible(truths)) result.push(truths);
        }
      }
      return result;
    }
    const digitSupport = new Map();
    function supportAt(cell) {
      if (!digitSupport.has(cell)) digitSupport.set(cell, ctx.domains[cell].filter(digit =>
        models.some(model => ctx.feasible([...model, { cell, digit }]))));
      return digitSupport.get(cell);
    }
    const offset = transpose ? 0 : 9;
    const expanded = core.UNITS.slice(offset, offset + 9).map(unit => unit
      .filter(cell => !base.some(source => ctx.peers[source].has(cell))));
    const groupsOn = cells => {
      const available = cells.filter(cell => !grid[cell] && ctx.domains[cell].some(digit => digits.includes(digit)));
      const groups = [];
      for (const [i, a] of available.entries()) for (const [j, b] of available.entries()) {
        if (j <= i) continue;
        groups.push([a, b]);
        for (const c of available.slice(j + 1)) groups.push([a, b, c]);
      }
      return groups;
    };
    const other = [0, 1, 2].filter(index => index !== stack);
    const baseLine = stack * 3 + omitted;
    for (let first = other[0] * 3; first < other[0] * 3 + 3; first++) {
      for (let second = other[1] * 3; second < other[1] * 3 + 3; second++) {
        const crossLines = [baseLine, first, second].map(line => offset + line);
        const crossCells = [...expanded[baseLine], ...expanded[first], ...expanded[second]];
        const reports = [];
        for (const left of groupsOn(expanded[first])) for (const right of groupsOn(expanded[second])) {
          const targets = [...left, ...right];
          if (singleTemplates.some(template => !targets.some(cell => template.includes(cell)))) continue;
          const sCells = crossCells.filter(cell => !targets.includes(cell));
          const covers = digits.map(digit => {
            const cells = sCells.filter(cell => ctx.domains[cell].includes(digit));
            return { digit, cells, houses: coverHouses(cells) };
          });
          if (covers.some(cover => !cover.houses)) continue;
          models ??= compatibleModels();
          if (!models.length) return;
          // Every compatible placement of the two base digits must use
          // both groups. The two groups are alternative seats, so other
          // member cells retain any digit supported by at least one model.
          if (models.some(model => [left, right].some(group =>
            model.filter(item => group.includes(item.cell)).length !== 1))) continue;
          const eliminations = targets.flatMap(cell => ctx.domains[cell]
            .filter(digit => !supportAt(cell).includes(digit)).map(digit => ({ cell, digit })));
          if (!eliminations.length) continue;
          const support = atoms([...models.flat().filter(item => base.includes(item.cell) || sCells.includes(item.cell)),
            ...targets.flatMap(cell => supportAt(cell).filter(digit => digits.includes(digit)).map(digit => ({ cell, digit })))]);
          reports.push({ mode: 'SR', name: 'Senior Exocet', proofKind: 'grouped-senior',
            classification: classify('Senior Exocet', 'Grouped target seats'), base, targets,
            targetGroups: [{ cells: left }, { cells: right }], crossLines, digits, transpose, covers, sCells,
            companions: [], spoilers: [], support, eliminations, legalAssignments: models.length, models: [] });
        }
        // Prefer a compact group when several seat lists explain the same
        // effects, and keep distinct proofs when their effects differ.
        reports.sort((a, b) => b.eliminations.length - a.eliminations.length || a.targets.length - b.targets.length);
        const reported = [];
        for (const report of reports) {
          const effects = report.eliminations.map(coverAtomKey);
          if (reported.some(existing => effects.every(atom => existing.has(atom)))) continue;
          reported.push(new Set(effects));
          emit(report);
        }
      }
    }
  }
  function findMixedSenior(ctx, seed, grid, emit) {
    const {base,columns,baseRow,band,transpose,digits}=seed;
    const cellAt=(r,c)=>transpose?c*9+r:r*9+c;
    const canonicalRow=cell=>transpose?col(cell):row(cell);
    for(let r=band*3;r<band*3+3;r++) if(r!==baseRow) {
      // The perpendicular house is independent of the anchor's band/stack.
      // This covers mixed Senior constructs whose three parallel houses are
      // in the base band/stack but whose fourth house is outside it.
      const perpendicularIndexes=Array.from({length:9},(_,index)=>index);
      for(const perpendicularIndex of perpendicularIndexes) {
        const perpendicular=transpose?9+perpendicularIndex:perpendicularIndex;
        const crossLines=[...columns.map(c=>transpose?c:9+c),perpendicular];
        const expanded=[...new Set(crossLines.flatMap(line=>core.UNITS[line]))]
          .filter(cell=>!base.some(source=>ctx.peers[source].has(cell)));
        const available=expanded.filter(cell=>!grid[cell]&&ctx.domains[cell].some(digit=>digits.includes(digit)));
        const anchors=columns.map(c=>cellAt(r,c)).filter(cell=>available.includes(cell));
        for(const anchor of anchors) for(const other of available) {
          if(Math.floor(canonicalRow(other)/3)===band) continue;
          // The transferred target must be an actual member of the selected
          // perpendicular house.  Without this guard, merely sharing the
          // expanded S-cell pool creates unrelated false mixed-SR results.
          if(perpendicularIndex!==r) {
            if(!core.UNITS[perpendicular].includes(other)
              || !columns.some(c=>core.UNITS[transpose?c:9+c].includes(other))) continue;
          }
          const targets=[anchor,other];
          const geometry={base,targets,crossLines,digits,transpose,generalizedCross:true,juniorGeometry:false,
            targetLayout:{inBand:1,transferred:1,mixed:true,baseCrossLine:targets.filter(cell=>(transpose?row(cell):col(cell))===columns[0]).length},
            companions:[],relaxedCompanions:[],sCells:expanded.filter(cell=>!targets.includes(cell))};
          emit(analyze(ctx,geometry,'SR',grid));
        }
      }
    }
  }
  function rowsOther(targetRow, baseRow, band) { return band * 9 + 3 - targetRow - baseRow; }
  core.exocet = { find, findAlsAhsExocet, findInverseExocet, plainExocetLayout, coverHouses, analyze, combine, createContext, classify, deadlyRectangle, xRegionProofs, lockedTargetPairs, digitTemplates, conditionalTemplates, baseTargetTemplatesCover,
    directRules, crossHouseAssignments, verifyUnavoidableFootprints, verifyBivalveComplement, unavoidableWitness,
    findAhsRelationExtensions, createMixedCoverVerifier };
})(typeof window !== 'undefined' ? window : globalThis);
