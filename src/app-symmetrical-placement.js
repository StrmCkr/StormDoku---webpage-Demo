/* Uniqueness deductions from verified Sudoku automorphisms. */
(function installSymmetricalPlacement(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};
  const GURTH = "Gurth's Symmetrical Placement";
  function cycleMethodName(symmetry) {
    switch (symmetry.classId) {
      case 79: return GURTH;
      case 86: return 'Windmill';
      case 37: return 'Diagonal-Mirror Symmetrical Placement';
      case 134: return 'Column-Sticks Symmetrical Placement';
      case 32: return 'Gludo';
      case 22: return 'Bludo';
      case 10: return 'Mini-Diagonals';
      default: return symmetry.name + ' Symmetrical Placement';
    }
  }
  function namedSymmetryMethod(symmetry) {
    return ({ 79: GURTH, 86: 'Windmill', 32: 'Gludo', 22: 'Bludo' })[symmetry.classId] || '';
  }
  function symmetryProofReference(symmetry) {
    return cycleMethodName(symmetry) + ' (' + (app.toyMath.formatDigitMap(symmetry.mapping) || 'digits unchanged') + ')';
  }
  const row = cell => Math.floor(cell / 9);
  const col = cell => cell % 9;
  const box = cell => 3 * Math.floor(row(cell) / 3) + Math.floor(col(cell) / 3);
  const digits = Array.from({ length: 9 }, (_, i) => i + 1);

  function combinations(values, size) {
    const result = [];
    function visit(start, picked) {
      if (picked.length === size) {
        result.push([...picked]);
        return;
      }
      for (let index = start; index <= values.length - (size - picked.length); index++) {
        picked.push(values[index]);
        visit(index + 1, picked);
        picked.pop();
      }
    }
    visit(0, []);
    return result;
  }

  function cycles(elements, map) {
    const seen = new Set();
    const result = [];
    for (const start of elements) {
      if (seen.has(start)) continue;
      const cycle = [];
      for (let item = start; !seen.has(item); item = map[item]) {
        seen.add(item);
        cycle.push(item);
      }
      result.push(cycle);
    }
    return result;
  }

  function classify(permutation) {
    return app.toyCatalog.classify(permutation);
  }

  function cycleDigitRestrictions(permutation, mapping, core) {
    const orbits = cycles(permutation.map((_, cell) => cell), permutation);
    const gcd = (a, b) => b ? gcd(b, a % b) : a;
    const order = orbits.reduce((value, orbit) => value / gcd(value, orbit.length) * orbit.length, 1);
    const periods = digits.map(start => {
      let digit = mapping[start];
      let length = 1;
      while (digit !== start && length <= 9) { digit = mapping[digit]; length++; }
      return length;
    });
    const peers = permutation.map((_, cell) => new Set(core.peersOf(cell)));
    return orbits.map(cells => {
      const returnDigits = digits.filter(digit => cells.length % periods[digit - 1] === 0);
      const peerRejected = returnDigits.filter(start => {
        let digit = start;
        const previous = [];
        for (const cell of cells) {
          if (previous.some(item => item.digit === digit && peers[cell].has(item.cell))) return true;
          previous.push({ cell, digit });
          digit = mapping[digit];
        }
        return false;
      });
      return { cells, length: cells.length, order, digitPeriods: digits.map((digit, index) => ({ digit, length: periods[index] })),
        returnDigits, peerRejected, allowedDigits: returnDigits.filter(digit => !peerRejected.includes(digit)) };
    });
  }

  function completeMapping(mapping, nonConsecutive) {
    if (nonConsecutive) {
      return [digits, [...digits].reverse()].map(order => [0, ...order])
        .find(order => digits.every(digit => !mapping[digit] || mapping[digit] === order[digit]));
    }
    if (digits.filter(digit => !mapping[digit]).length > 1) return null;
    return app.toyMath.completeDigitMapping(mapping);
  }

  function getAutomorphisms(values, core, variants = {}) {
    const preserve = permutation => app.toyCompatibility.preservesActiveVariants(permutation, core, variants);
    return app.toyCatalog.completeSearch(values, preserve).records.flatMap(record => {
      const symmetry = classify(record.permutation);
      const mapping = completeMapping(record.mapping, variants.nonConsecutive);
      if (!symmetry || !mapping || !app.toyMath.verifyDigitMap(
        app.toyMath.mapValues(values, record.permutation), values, mapping,
      )) return [];
      return [{ ...record, mapping, name: symmetry.name, classId: symmetry.M }];
    });
  }

  function houseSupport(groups, bit = ({ digit }) => 1 << digit) {
    const masks = groups.map(group => group.map(option => option.reduce((mask, item) => mask | bit(item), 0)));
    const suffix = groups.map(() => new Map());
    function completes(index, used) {
      if (index === groups.length) return true;
      const memo = suffix[index];
      if (!memo.has(used)) {
        memo.set(used, masks[index].some(mask => !(mask & used) && completes(index + 1, mask | used)));
      }
      return memo.get(used);
    }
    if (!completes(0, 0)) return null;
    let prefixes = new Set([0]);
    const supported = new Set();
    for (let index = 0; index < groups.length; index++) {
      const nextPrefixes = new Set();
      for (const [optionIndex, option] of groups[index].entries()) {
        const mask = masks[index][optionIndex];
        for (const used of prefixes) {
          if ((mask & used) || !completes(index + 1, mask | used)) continue;
          nextPrefixes.add(mask | used);
          for (const { cell, digit } of option) supported.add(cell + ':' + digit);
        }
      }
      prefixes = nextPrefixes;
    }
    return supported;
  }

  function candidateTuples(cells, following, conflicts) {
    const tuples = [];
    function visit(tuple) {
      if (tuple.length === cells.length) {
        tuples.push(tuple);
        return;
      }
      const cell = cells[tuple.length];
      for (const [digit, assignment] of following[cell].entries()) {
        if (!assignment) continue;
        const entry = { cell, digit };
        if (tuple.every(other => !conflicts(entry, other))) visit([...tuple, entry]);
      }
    }
    visit([]);
    return tuples;
  }

  function tupleDigitLocks(tuples, grid, candidates, core) {
    if (!tuples.length || tuples.some(tuple => !tuple.length)) return [];
    const guaranteed = [...new Set(tuples[0].map(item => item.digit))]
      .filter(digit => tuples.every(tuple => tuple.some(item => item.digit === digit)));
    const locks = [];
    for (const digit of guaranteed) {
      const cells = [...new Set(tuples.flatMap(tuple => tuple.filter(item => item.digit === digit)
        .map(item => item.cell)))].sort((a, b) => a - b);
      let common = new Set(core.peersOf(cells[0]));
      for (const cell of cells.slice(1)) {
        const peers = new Set(core.peersOf(cell));
        common = new Set([...common].filter(peer => peers.has(peer)));
      }
      const eliminations = [...common].filter(cell => !grid[cell] && candidates[cell]?.includes(digit))
        .map(cell => ({ cell, digit }));
      if (eliminations.length) locks.push({ digit, cells, eliminations });
    }
    return locks;
  }

  function hiddenTupleConfinements(tuples, grid, candidates, core) {
    if (!tuples.length) return [];
    const found = new Map();
    for (const [sector, house] of core.UNITS.entries()) {
      const houseCells = new Set(house);
      const local = tuples.map(tuple => tuple.filter(item => houseCells.has(item.cell)));
      const guaranteed = [...new Set(local[0].map(item => item.digit))].filter(digit =>
        !house.some(cell => grid[cell] === digit)
        && local.every(tuple => tuple.some(item => item.digit === digit)));
      if (guaranteed.length < 2) continue;
      const locations = guaranteed.map(digit => new Set(local.flatMap(tuple =>
        tuple.filter(item => item.digit === digit).map(item => item.cell))));
      for (let mask = 1; mask < (1 << guaranteed.length); mask++) {
        const selected = guaranteed.filter((_, index) => mask & (1 << index));
        if (selected.length < 2 || selected.length === 9) continue;
        const cells = new Set(locations.flatMap((values, index) => mask & (1 << index) ? [...values] : []));
        if (cells.size !== selected.length) continue;
        // A plain hidden subset already visible in the current candidates is not
        // credited to symmetry. The tuple constraints must add the confinement.
        if (!house.some(cell => !cells.has(cell) && selected.some(digit => candidates[cell]?.includes(digit)))) continue;
        const eliminations = [...cells].flatMap(cell => grid[cell] ? [] : candidates[cell]
          .filter(digit => !selected.includes(digit)).map(digit => ({ cell, digit })));
        if (!eliminations.length) continue;
        const lockedCells = [...cells].sort((a, b) => a - b);
        const lockedDigits = selected.sort((a, b) => a - b);
        const key = JSON.stringify([lockedCells, lockedDigits]);
        if (found.has(key)) found.get(key).sectors.push(sector);
        else found.set(key, { cells: lockedCells, digits: lockedDigits, sectors: [sector], eliminations });
      }
    }
    return [...found.values()];
  }

  function nakedTupleConfinements(tuples, grid, candidates, core) {
    if (!tuples.length) return [];
    const found = new Map();
    for (const [sector, house] of core.UNITS.entries()) {
      const houseSet = new Set(house);
      const supported = new Map();
      for (const tuple of tuples) {
        for (const item of tuple) {
          if (!houseSet.has(item.cell)) continue;
          if (!supported.has(item.cell)) supported.set(item.cell, new Set());
          supported.get(item.cell).add(item.digit);
        }
      }
      const cells = [...supported.keys()].sort((a, b) => a - b);
      for (let size = 2; size < cells.length && size < 9; size++) {
        for (const selectedCells of combinations(cells, size)) {
          const selectedSet = new Set(selectedCells);
          const selectedDigits = [...new Set(selectedCells.flatMap(cell => [...supported.get(cell)]))]
            .sort((a, b) => a - b);
          if (selectedDigits.length !== size) continue;
          // The support union is not enough: its members may come from
          // different legal symmetry tuples.  A naked tuple is valid only
          // when every individual legal tuple occupies all selected cells
          // with the same selected digits.  Otherwise the cells are merely
          // pooled alternatives and removing those digits from their house
          // peers is unsound.
          const exactTupleSupport = tuples.every(tuple => {
            const local = tuple.filter(item => houseSet.has(item.cell));
            const selected = local.filter(item => selectedSet.has(item.cell));
            return selected.length === size
              && new Set(selected.map(item => item.cell)).size === size
              && new Set(selected.map(item => item.digit)).size === size
              && selected.every(item => selectedDigits.includes(item.digit))
              && selectedDigits.every(digit => selected.some(item => item.digit === digit));
          });
          if (!exactTupleSupport) continue;
          // Do not report an ordinary naked tuple already visible in the grid.
          if (selectedCells.every(cell => candidates[cell].every(digit => selectedDigits.includes(digit)))) continue;
          const eliminations = house.filter(cell => !selectedSet.has(cell) && !grid[cell])
            .flatMap(cell => candidates[cell].filter(digit => selectedDigits.includes(digit))
              .map(digit => ({ cell, digit })));
          if (!eliminations.length) continue;
          const key = JSON.stringify([selectedCells, selectedDigits]);
          if (!found.has(key)) found.set(key, {
            cells: selectedCells,
            digits: selectedDigits,
            sectors: [sector],
            eliminations,
            support: selectedCells.flatMap(cell => [...supported.get(cell)]
              .map(digit => ({ cell, digit }))),
          });
          else found.get(key).sectors.push(sector);
        }
      }
    }
    return [...found.values()];
  }

  function symmetricHouse(house, following, domains, grid) {
    const remaining = new Set(house);
    const groups = [];
    const ordinaryGroups = [];
    const linkedCells = [];
    while (remaining.size) {
      const [first] = remaining;
      const assignments = following[first].filter(Boolean);
      if (!assignments.length) return null;
      const members = new Set(assignments[0].map(({ cell }) => cell).filter(cell => remaining.has(cell)));
      groups.push(assignments.map(assignment => assignment.filter(({ cell }) => members.has(cell))));
      if (members.size > 1) linkedCells.push([...members]);
      for (const cell of members) {
        remaining.delete(cell);
        ordinaryGroups.push(domains[cell].filter(digit => following[cell][digit]).map(digit => [{ cell, digit }]));
      }
    }
    if (groups.length === house.length) return null;
    const symmetric = houseSupport(groups);
    const ordinary = symmetric && houseSupport(ordinaryGroups);
    if (!ordinary) return null;
    const support = [];
    const eliminations = [];
    for (const cell of house) for (const digit of domains[cell]) {
      if (grid[cell]) continue;
      const key = cell + ':' + digit;
      if (symmetric.has(key)) support.push({ cell, digit });
      else if (ordinary.has(key)) eliminations.push({ cell, digit });
    }
    return { eliminations, support, linkedCells };
  }

  // Match an entire house against the unchanged symmetry tuples. Its supported
  // locations can form a lock even when no individual orbit contains the digit
  // in every option. Complements use that same matching, without applying moves.
  function tupleHouseConfinements(orbitGroups, grid, candidates, core) {
    const domains = grid.map((digit, cell) => digit ? [digit] : candidates[cell]);
    const intersections = [];
    const complements = [];
    for (const [sector, house] of core.UNITS.entries()) {
      const inHouse = new Set(house);
      const local = orbitGroups.filter(group => group.cells.some(cell => inHouse.has(cell))).map(group => {
        const cells = group.cells.filter(cell => inHouse.has(cell));
        const options = group.alternatives.map(tuple => tuple.filter(item => inHouse.has(item.cell)))
          .filter(tuple => tuple.length === cells.length && new Set(tuple.map(item => item.cell)).size === cells.length
            && new Set(tuple.map(item => item.digit)).size === tuple.length
            && tuple.every(item => cells.includes(item.cell) && domains[item.cell].includes(item.digit)));
        return { cells, options: [...new Map(options.map(tuple => [JSON.stringify(tuple), tuple])).values()] };
      });
      const coveredCells = local.flatMap(group => group.cells);
      if (coveredCells.length !== house.length || new Set(coveredCells).size !== house.length
        || local.some(group => !group.options.length)) continue;
      const supported = houseSupport(local.map(group => group.options));
      if (!supported) continue;
      const ordinary = houseSupport(house.map(cell => domains[cell].map(digit => [{ cell, digit }])));
      if (!ordinary) continue;
      const reservations = local.flatMap(group => {
        const options = group.options.filter(tuple => tuple.every(item => supported.has(item.cell + ':' + item.digit)));
        const reservedDigits = [...new Set(options.flatMap(tuple => tuple.map(item => item.digit)))].sort((a, b) => a - b);
        if (reservedDigits.length !== group.cells.length || group.cells.length === house.length
          || !group.cells.some(cell => !grid[cell] && domains[cell].some(digit => !reservedDigits.includes(digit)))) return [];
        const otherCells = house.filter(cell => !group.cells.includes(cell));
        const otherDigits = digits.filter(digit => !reservedDigits.includes(digit));
        const eliminations = house.flatMap(cell => grid[cell] ? [] : domains[cell].filter(digit =>
          ordinary.has(cell + ':' + digit)
          && (group.cells.includes(cell) ? !reservedDigits.includes(digit) : reservedDigits.includes(digit)))
          .map(digit => ({ cell, digit })));
        const record = { sector, reservedCells: group.cells, reservedDigits, cells: otherCells, digits: otherDigits,
          eliminations, support: house.flatMap(cell => domains[cell].filter(digit => supported.has(cell + ':' + digit))
            .map(digit => ({ cell, digit }))) };
        complements.push(record);
        return [record];
      });
      for (const digit of digits) {
        if (house.some(cell => grid[cell] === digit)) continue;
        const cells = house.filter(cell => supported.has(cell + ':' + digit));
        const ordinaryCells = house.filter(cell => ordinary.has(cell + ':' + digit));
        if (!cells.length) continue;
        for (const [targetSector, target] of core.UNITS.entries()) {
          if (targetSector === sector || !cells.every(cell => target.includes(cell))
            || ordinaryCells.every(cell => target.includes(cell))) continue;
          const eliminations = target.filter(cell => !inHouse.has(cell) && !grid[cell] && domains[cell].includes(digit))
            .map(cell => ({ cell, digit }));
          if (!eliminations.length) continue;
          intersections.push({ sector, targetSector, digit, cells, eliminations,
            support: cells.map(cell => ({ cell, digit })),
            complements: reservations.filter(record => record.digits.includes(digit) && cells.every(cell => record.cells.includes(cell))) });
        }
      }
    }
    return { intersections, complements };
  }

  // Close each assignment under all generators together. A repeated cell must
  // receive the same digit along every mapping path; no solved values are read.
  function jointSymmetryTuples(symmetries, grid, candidates, core, allowSingle = false) {
    if (symmetries.length < (allowSingle ? 1 : 2)) return null;
    const domains = grid.map((digit, cell) => digit ? [digit] : candidates[cell]);
    const following = Array.from({ length: 81 }, () => []);
    const remaining = new Set(grid.map((_, cell) => cell));
    const groups = [];
    while (remaining.size) {
      const [start] = remaining;
      const orbit = new Set([start]);
      for (const cell of orbit) for (const symmetry of symmetries) orbit.add(symmetry.permutation[cell]);
      const alternatives = [];
      for (const digit of domains[start]) {
        const assigned = new Map([[start, digit]]);
        let valid = true;
        for (const [cell, value] of assigned) {
          for (const symmetry of symmetries) {
            const next = symmetry.permutation[cell];
            const mapped = symmetry.mapping[value];
            if (!domains[next].includes(mapped)
              || (assigned.has(next) && assigned.get(next) !== mapped)
              || [...assigned].some(([other, otherDigit]) => other !== next
                && otherDigit === mapped && core.peersOf(next).includes(other))) {
              valid = false;
              break;
            }
            assigned.set(next, mapped);
          }
          if (!valid) break;
        }
        if (!valid) continue;
        const tuple = [...assigned].map(([cell, digit]) => ({ cell, digit }));
        alternatives.push(tuple);
        for (const item of tuple) following[item.cell][item.digit] = tuple;
      }
      // An inconsistent candidate state cannot supply a nonvacuous proof.
      if (!alternatives.length) return null;
      groups.push({ cells: [...orbit], alternatives });
      for (const cell of orbit) remaining.delete(cell);
    }
    return { following, groups };
  }

  // Exact cover of the digit's house counts, not a search for grid solutions.
  // Each option is a whole symmetry tuple; its occurrences consume house slots.
  function exactDigitCounts(groups, grid, candidates, core, collections = null) {
    if (!groups.length || groups.some(group => !group.alternatives.length)) return [];
    const domains = grid.map((value, cell) => value ? [value] : candidates[cell]);
    collections ||= [0, 9, 18].map(start => Array.from({ length: 9 }, (_, index) => start + index));
    const deductions = [];
    for (const sectors of collections) {
      if (sectors.length < 2 || sectors.length > 9) continue;
      const cellHouse = new Map();
      let disjoint = true;
      sectors.forEach((sector, index) => core.UNITS[sector].forEach(cell => {
        if (cellHouse.has(cell)) disjoint = false;
        cellHouse.set(cell, index);
      }));
      if (!disjoint) continue; // Overlapping houses must not be counted twice.
      for (const digit of digits) {
        const supports = source => {
          const active = [];
          for (const [groupIndex, group] of source.entries()) {
            const masks = group.alternatives.map(tuple => {
              let mask = 0;
              for (const item of tuple) {
                if (item.digit !== digit || !cellHouse.has(item.cell)) continue;
                const bit = 1 << cellHouse.get(item.cell);
                if (mask & bit) return -1;
                mask |= bit;
              }
              return mask;
            });
            if (masks.some(mask => mask !== 0)) active.push({ groupIndex, masks, distinct: [...new Set(masks.filter(mask => mask >= 0))] });
          }
          const full = (1 << sectors.length) - 1;
          const memo = active.map(() => new Map());
          const completes = (index, used) => {
            if (index === active.length) return used === full;
            if (!memo[index].has(used)) memo[index].set(used, active[index].distinct.some(mask =>
              !(mask & used) && completes(index + 1, used | mask)));
            return memo[index].get(used);
          };
          if (!completes(0, 0)) return null;
          const allowed = source.map(group => group.alternatives.map(() => true));
          let prefixes = new Set([0]);
          for (const [index, entry] of active.entries()) {
            const next = new Set();
            const supportedMasks = new Set();
            for (const mask of entry.distinct) {
              for (const used of prefixes) if (!(mask & used) && completes(index + 1, used | mask)) {
                supportedMasks.add(mask); next.add(used | mask);
              }
            }
            allowed[entry.groupIndex] = entry.masks.map(mask => supportedMasks.has(mask));
            prefixes = next;
          }
          return allowed;
        };
        const allowed = supports(groups);
        if (!allowed || allowed.every(values => values.every(Boolean))) continue;
        // Without symmetry these disjoint houses are independent: each merely
        // needs one available location. Do not credit ordinary singles to symmetry.
        const locations = sectors.map(sector => core.UNITS[sector].filter(cell => domains[cell].includes(digit)));
        if (locations.some(values => !values.length)) continue;
        const fixed = sectors.map(sector => core.UNITS[sector].find(cell => grid[cell] === digit));
        const ordinaryAllows = (cell, value) => {
          if (!cellHouse.has(cell)) return true;
          const index = cellHouse.get(cell);
          return value === digit ? fixed[index] === undefined || fixed[index] === cell
            : locations[index].some(other => other !== cell);
        };
        const support = new Map();
        groups.forEach((group, index) => group.alternatives.forEach((tuple, option) => {
          if (allowed[index][option]) for (const item of tuple) support.set(item.cell + ':' + item.digit, item);
        }));
        const eliminations = domains.flatMap((values, cell) => grid[cell] ? [] : values.flatMap(value =>
          ordinaryAllows(cell, value) && !support.has(cell + ':' + value) ? [{ cell, digit: value }] : []));
        if (!eliminations.length) continue;
        const lockedCells = [...support.values()].filter(item => item.digit === digit && cellHouse.has(item.cell))
          .map(item => item.cell).sort((a, b) => a - b);
        const allocations = groups.map((group, index) => {
          const possibleCounts = group.alternatives.map(tuple =>
            tuple.filter(item => item.digit === digit && cellHouse.has(item.cell)).length);
          const counts = possibleCounts.filter((_, option) => allowed[index][option]);
          return { cells: group.cells, possibleCounts: [...new Set(possibleCounts)].sort((a, b) => a - b),
            retainedCounts: [...new Set(counts)].sort((a, b) => a - b), min: Math.min(...counts), max: Math.max(...counts) };
        }).filter(item => item.possibleCounts.some(count => count > 0));
        deductions.push({ digit, sectors, count: sectors.length, lockedCells, allocations,
          eliminations, support: [...support.values()].filter(item => item.digit === digit && cellHouse.has(item.cell)) });
      }
    }
    return deductions;
  }

  function diagonalFixedDigit(permutation, digit, following, grid, core) {
    const boxMap = core.BOXES.map(cells => box(permutation[cells[0]]));
    const groups = cycles(core.BOXES.map((_, index) => index), boxMap).map(([index]) =>
      core.BOXES[index].map(cell => following[cell][digit]).filter(Boolean));
    // Each box cycle contributes a placement and its mirror. Distinct rows then imply distinct columns.
    const supported = houseSupport(groups, ({ cell }) => 1 << row(cell));
    if (!supported) return null;
    const cells = [...new Set(groups.flat(2).map(({ cell }) => cell))].sort((a, b) => a - b);
    const fits = cell => supported.has(cell + ':' + digit);
    return {
      cells,
      support: cells.filter(fits).map(cell => ({ cell, digit })),
      eliminations: cells.filter(cell => !grid[cell] && !fits(cell)).map(cell => ({ cell, digit })),
    };
  }

  function sticksLatinSquare(permutation, fixedDigits, following, grid, core) {
    const fixedCells = new Set(permutation.flatMap((target, cell) => target === cell ? [cell] : []));
    const lines = units => units.map(unit => unit.filter(cell => fixedCells.has(cell))).filter(line => line.length);
    const rows = lines(core.ROWS);
    const cols = lines(core.COLS);
    if (fixedDigits.length !== 3 || rows.length !== 3 || cols.length !== 3
      || [...rows, ...cols].some(line => line.length !== 3)) return null;

    const orders = app.toyMath.permutations(fixedDigits);
    const allowed = line => orders.filter(order => line.every((cell, index) => following[cell][order[index]]));
    const rowOptions = rows.map(allowed);
    const columnOptions = cols.map(allowed);
    const fillings = rowOptions[0].flatMap(a => rowOptions[1].flatMap(b => rowOptions[2]
      .filter(c => a.every((digit, index) => new Set([digit, b[index], c[index]]).size === 3))
      .map(c => [a, b, c])));
    if (!fillings.length) return null;
    const support = [];
    const eliminations = [];
    for (const [r, line] of rows.entries()) for (const [c, cell] of line.entries()) {
      if (grid[cell]) continue;
      for (const digit of fixedDigits) {
        if (fillings.some(filling => filling[r][c] === digit)) support.push({ cell, digit });
        else if (rowOptions[r].some(order => order[c] === digit)
          && columnOptions[c].some(order => order[r] === digit)) eliminations.push({ cell, digit });
      }
    }
    return { cells: [...fixedCells], support, eliminations };
  }

  function rotationalDigitCoverage(digitCycle, following, grid, core, peers) {
    const [digit] = digitCycle;
    const options = core.ROWS.map(line => {
      const fixed = line.find(cell => grid[cell] === digit);
      return (fixed === undefined ? line : [fixed]).filter(cell => following[cell][digit]);
    }).sort((a, b) => a.length - b.length);
    const variantHouses = core.UNITS.slice(27);
    const placement = [];
    const ordinary = new Set();
    const rotational = new Set();
    let ordinaryCount = 0;
    let symmetricCount = 0;
    function visit(index) {
      if (index < options.length) {
        for (const cell of options[index]) {
          if (placement.some(other => peers[cell].has(other))) continue;
          placement.push(cell);
          visit(index + 1);
          placement.pop();
        }
        return;
      }
      if (variantHouses.some(house => !placement.some(cell => house.includes(cell)))) return;
      ordinaryCount++;
      for (const cell of placement) ordinary.add(cell);
      const footprint = new Map();
      for (const cell of placement) for (const mapped of following[cell][digit]) {
        const previous = footprint.get(mapped.cell);
        if ((previous && previous !== mapped.digit)
          || (mapped.digit === digit && !placement.includes(mapped.cell))) return;
        footprint.set(mapped.cell, mapped.digit);
      }
      symmetricCount++;
      for (const [cell, value] of footprint) rotational.add(cell + ':' + value);
    }
    visit(0);
    if (!rotational.size) return null;

    const support = new Map();
    const eliminated = new Map();
    for (const cell of ordinary) {
      const supported = rotational.has(cell + ':' + digit);
      for (const item of following[cell][digit]) {
        if (grid[item.cell]) continue;
        const target = supported ? support : eliminated;
        target.set(item.cell + ':' + item.digit, item);
      }
    }
    if (!eliminated.size) return null;
    const eliminations = [...eliminated.values()].sort((a, b) => a.cell - b.cell || a.digit - b.digit);
    const cells = [...new Set([...support.values(), ...eliminations].map(({ cell }) => cell))];
    return { cells, support: [...support.values()], eliminations, ordinaryCount, symmetricCount };
  }

  function discoverMappings(givens, source, core, variants = {}) {
    if (!app.toyMath.isCompleteSolution(source)
      || givens.some((digit, cell) => digit && digit !== source[cell])) {
      return { symmetries: [], invalidMappingSource: true };
    }
    const solved = core.solveDlx(givens, 2);
    if (solved.count !== 1) return { symmetries: [], requiresUnique: true };
    if (source.some((digit, cell) => digit !== solved.solution[cell])) {
      return { symmetries: [], invalidMappingSource: true };
    }
    // Only cell permutations and digit mappings leave the discovery stage.
    return { symmetries: getAutomorphisms(source, core, variants).map(({ name, classId, permutation, mapping }) =>
      ({ name, classId, permutation: [...permutation], mapping: [...mapping] })) };
  }

  function find(givens, grid, candidates, core, variants = {}, { verifiedMappings = null } = {}) {
    if (!givens.some(Boolean) || grid.every(Boolean)) return { symmetries: [], results: [] };
    // In an equality-only puzzle, swapping any two digits absent from the givens produces a second solution.
    if (!variants.nonConsecutive && new Set(givens.filter(Boolean)).size < 8) {
      return { symmetries: [], results: [], requiresUnique: true };
    }
    // Full orbit propagation requires a symmetry of the original givens. Additional
    // discovered mappings are used only for the direct fixed-cell rule below.
    const symmetries = (verifiedMappings || getAutomorphisms(givens, core, variants)).filter(symmetry =>
      app.toyMath.verifyDigitMap(app.toyMath.mapValues(givens, symmetry.permutation), givens, symmetry.mapping));
    const fixedOnly = (verifiedMappings || []).filter(symmetry => !symmetries.includes(symmetry));
    if (!symmetries.length && !fixedOnly.length) return { symmetries, results: [] };
    if (core.countSolutionsDlx(givens, 2) !== 1) return { symmetries, results: [], requiresUnique: true };

    const cells = givens.map((_, cell) => cell);
    const domains = cells.map(cell => grid[cell] ? [grid[cell]] : candidates[cell]);
    const peers = cells.map(cell => new Set(core.peersOf(cell)));
    const conflicts = (a, b) => a.cell === b.cell ? a.digit !== b.digit
      : a.digit === b.digit && peers[a.cell].has(b.cell);
    const results = [];
    const seen = new Set();
    const rotationalReports = [];
    const coverageReports = [];
    const directReports = [];
    const tupleReports = [];
    const hiddenReports = [];
    const nakedReports = [];
    function report(name, symmetry, proofCells, reason, eliminations, placements = [], visual = {}, cellCycle = null,
      { inferPlacements = true } = {}) {
      // Every structural rule can prove a placement when its own eliminations leave
      // one current candidate. Keep that placement and its peer effects in this proof.
      const removed = new Set(eliminations.map(item => item.cell + ':' + item.digit));
      const forced = (inferPlacements ? [...new Set(eliminations.map(item => item.cell))] : []).flatMap(cell => {
        if (grid[cell] || domains[cell].length <= 1) return [];
        const remaining = domains[cell].filter(digit => !removed.has(cell + ':' + digit));
        return remaining.length === 1 ? [{ cell, digit: remaining[0] }] : [];
      });
      placements = [...new Map([...placements, ...forced].map(item => [item.cell + ':' + item.digit, item])).values()];
      if (!eliminations.length && !placements.length) return;
      const key = JSON.stringify([name, symmetry.classId, symmetry.permutation, symmetry.mapping, reason, eliminations, placements]);
      if (seen.has(key)) return;
      seen.add(key);
      results.push({ name, symmetry, cells: proofCells, reason, eliminations, placements, visual, placementPeerEliminations: [],
        cellCycle, cellCycles: cellCycle ? [cellCycle] : [] });
    }
    function collectTupleLocks(name, symmetry, tuples, reason) {
      const legal = tuples.map(tuple => [...new Map(tuple.map(item => [item.cell + ':' + item.digit, item])).values()])
        .filter(tuple => tuple.every((item, index) => domains[item.cell].includes(item.digit)
          && tuple.slice(0, index).every(other => !conflicts(item, other))));
      const locks = tupleDigitLocks(legal, grid, domains, core);
      if (locks.length) tupleReports.push({ name, symmetry, reason, legal, locks });
      for (const confinement of hiddenTupleConfinements(legal, grid, domains, core)) {
        hiddenReports.push({ symmetry, sourceMethod: name, reason, legal, confinement });
      }
      for (const confinement of nakedTupleConfinements(legal, grid, domains, core)) {
        nakedReports.push({ symmetry, sourceMethod: name, reason, legal, confinement });
      }
    }

    for (const symmetry of fixedOnly) {
      const fixedDigits = digits.filter(digit => symmetry.mapping[digit] === digit);
      for (const cell of cells) {
        if (grid[cell] || symmetry.permutation[cell] !== cell) continue;
        const retained = domains[cell].filter(digit => fixedDigits.includes(digit));
        if (!retained.length) continue;
        const eliminations = domains[cell].filter(digit => !fixedDigits.includes(digit))
          .map(digit => ({ cell, digit }));
        const placements = retained.length === 1 && domains[cell].length > 1
          ? [{ cell, digit: retained[0] }] : [];
        report(cycleMethodName(symmetry), symmetry, [cell],
          'fixed cell must map its digit to itself; allowed digits {' + fixedDigits.join('') + '}',
          eliminations, placements, { support: retained.map(digit => ({ cell, digit })) }, [cell]);
      }
    }

    for (const symmetry of symmetries) {
      const { permutation, mapping, classId } = symmetry;
      const following = Array.from({ length: 81 }, () => []);
      const digitCycles = cycles(digits, mapping);
      for (const restriction of cycleDigitRestrictions(permutation, mapping, core)) {
        const orbit = restriction.cells;
        const alternatives = [];
        for (const startDigit of domains[orbit[0]]) {
          if (!restriction.allowedDigits.includes(startDigit)) continue;
          let digit = startDigit;
          const assignment = orbit.map(cell => {
            const entry = { cell, digit };
            digit = mapping[digit];
            return entry;
          });
          if (digit !== startDigit || assignment.some((entry, index) =>
            !domains[entry.cell].includes(entry.digit)
            || assignment.slice(0, index).some(other => conflicts(entry, other)))) continue;
          alternatives.push(assignment);
          for (const entry of assignment) following[entry.cell][entry.digit] = assignment;
        }
        if (!alternatives.length) continue;
        collectTupleLocks('Cell Cycle Tuples', symmetry, alternatives, 'symmetry cell-cycle tuples');
        const eliminations = orbit.flatMap(cell => grid[cell] ? [] : domains[cell]
          .filter(digit => !following[cell][digit]).map(digit => ({ cell, digit })));
        const placements = alternatives.length === 1
          ? alternatives[0].filter(({ cell }) => !grid[cell] && domains[cell].length > 1) : [];
        let cycleReason = orbit.length === 1 ? 'fixed cell' : 'cell cycle';
        if (restriction.length < restriction.order) {
          cycleReason += '; cell cycle length ' + restriction.length + ' within symmetry order ' + restriction.order
            + '; digit cycle length must divide ' + restriction.length
            + '; returning digits {' + restriction.returnDigits.join('') + '}'
            + (restriction.peerRejected.length ? '; repeated digits {' + restriction.peerRejected.join('')
              + '} would share a house' : '') + '; allowed digits {' + restriction.allowedDigits.join('') + '}';
        }
        report(cycleMethodName(symmetry), symmetry, orbit, cycleReason, eliminations, placements,
          { support: alternatives.flat(), cycleRestrictions: [restriction] }, orbit.length > 1 ? [...orbit, orbit[0]] : orbit);
      }

      for (const [sector, house] of core.UNITS.entries()) {
        const deduction = symmetricHouse(house, following, domains, grid);
        if (!deduction?.eliminations.length) continue;
        report('Symmetric House', symmetry, house, core.sectorGroupName([sector])
          + ' must use every digit once with ' + deduction.linkedCells.map(cells => core.cellGroupName(cells)).join(' and ')
          + ' assigned by their cell cycles', deduction.eliminations, [],
        { support: deduction.support });
      }

      for (const digitCycle of digitCycles) {
        const deduction = rotationalDigitCoverage(digitCycle, following, grid, core, peers);
        if (!deduction) continue;
        const reports = classId === 79 || classId === 86 ? rotationalReports : coverageReports;
        reports.push({ symmetry, digitCycle, ...deduction });
      }

      if (classId === 37 || classId === 134) {
        const fixedDigits = digits.filter(digit => mapping[digit] === digit);
        if (classId === 37) {
          for (const digit of fixedDigits) {
            const deduction = diagonalFixedDigit(permutation, digit, following, grid, core);
            if (!deduction?.eliminations.length) continue;
            report('Diagonal Mirror Fixed Digit', symmetry, deduction.cells,
              'digit ' + digit + ' must cover every box and row with mirrored placements together',
              deduction.eliminations, [], { support: deduction.support });
          }
        } else {
          const deduction = sticksLatinSquare(permutation, fixedDigits, following, grid, core);
          if (deduction?.eliminations.length) {
            report('Sticks Latin Square', symmetry, deduction.cells,
              'each fixed row and column must use ' + fixedDigits.join('') + ' once among the stick cells',
              deduction.eliminations, [], { support: deduction.support });
          }
        }
      }

      function deductions(name, proofCells, reason, ordinary, allowed, { useMappedPeers = false, distinct = false } = {}) {
        if (!allowed.length || allowed.length === ordinary.length) return;
        collectTupleLocks(name, symmetry, allowed.map(tuple => tuple.flatMap(entry =>
          following[entry.cell][entry.digit])), reason);
        // A candidate must coexist with at least one allowed assignment of the witness cells.
        const hasSupport = (target, tuples) => tuples.some(tuple => tuple.every(entry => {
          const footprint = useMappedPeers ? following[entry.cell][entry.digit] : [entry];
          return footprint.every(other => !conflicts(target, other));
        }));
        const eliminations = cells.flatMap(cell => grid[cell] ? [] : domains[cell].flatMap(digit => {
          const target = { cell, digit };
          return following[cell][digit] && hasSupport(target, ordinary)
            && !hasSupport(target, allowed) ? [target] : [];
        }));
        if (!eliminations.length) return;
        const support = allowed.flat();
        if (distinct) directReports.push({ name, symmetry, cells: proofCells, reason, eliminations, support });
        else report(name, symmetry, proofCells, reason, eliminations, [], { support });
      }

      function miniLineDeductions(name, reason, permitsFor, options) {
        for (const [sector, line] of [...core.ROWS, ...core.COLS].entries()) {
          const groups = [];
          const ordinary = [];
          for (let offset = 0; offset < 9; offset += 3) {
            const miniLine = line.slice(offset, offset + 3);
            const tuples = candidateTuples(miniLine, following, conflicts);
            const permits = permitsFor(miniLine);
            const allowed = permits ? tuples.filter(permits) : tuples;
            groups.push(allowed);
            ordinary.push(tuples);
            if (permits) deductions(name, miniLine, reason, tuples, allowed, options);
          }
          if (groups.every((group, index) => group.length === ordinary[index].length)) continue;
          const supported = houseSupport(groups);
          const baseline = supported && houseSupport(ordinary);
          if (!baseline) continue;
          const eliminations = line.flatMap(cell => grid[cell] ? [] : domains[cell].flatMap(digit => {
            const key = cell + ':' + digit;
            return baseline.has(key) && !supported.has(key) ? [{ cell, digit }] : [];
          }));
          if (!eliminations.length) continue;
          const support = line.flatMap(cell => domains[cell].filter(digit => supported.has(cell + ':' + digit))
            .map(digit => ({ cell, digit })));
          directReports.push({ name: 'Mini-Line Digit Coverage', symmetry, cells: line, eliminations,
            reason: core.sectorGroupName([sector]) + ' must use every digit once across mini-lines. ' + reason,
            support });
        }
      }

      if ([28, 30, 32].includes(classId)) {
        const triplets = digitCycles.filter(cycle => cycle.length === 3);
        const glides = ([first, second]) => {
          const next = permutation[first];
          const axis = row(first) === row(second) ? row : col;
          return box(next) !== box(first) && axis(next) !== axis(first)
            && Math.floor(axis(next) / 3) === Math.floor(axis(first) / 3);
        };
        if (triplets.length >= 2) {
          miniLineDeductions('Gludo', 'each gliding mini-line uses 0, 1 or 3 digits of each 3-digit cycle',
            miniLine => glides(miniLine) ? tuple =>
              triplets.every(cycle => tuple.filter(({ digit }) => cycle.includes(digit)).length !== 2) : null);
        }
        // A locked digit may be in either orientation of mini-line within the gliding band or stack.
        for (const line of [...core.ROWS, ...core.COLS]) for (let offset = 0; offset < 9; offset += 3) {
          const miniLine = line.slice(offset, offset + 3);
          const first = miniLine[0];
          const next = permutation[first];
          if (box(next) === box(first) || row(next) === row(first) || col(next) === col(first)) continue;
          const axis = Math.floor(row(next) / 3) === Math.floor(row(first) / 3) ? row : col;
          if (Math.floor(axis(next) / 3) !== Math.floor(axis(first) / 3)) continue;
          const chute = cells.filter(cell => Math.floor(axis(cell) / 3) === Math.floor(axis(first) / 3));
          for (const triplet of triplets) for (const digit of triplet) {
            const options = line.filter(cell => following[cell][digit]);
            if (options.length < 2 || !options.every(cell => miniLine.includes(cell))) continue;
            collectTupleLocks('Gludo Mini-Line Shift', symmetry, options.map(cell => following[cell][digit]),
              digit + ' must occur in ' + core.cellGroupName(miniLine) + ' with its mapped digit cycle');
            const support = options.map(cell => ({ cell, digit }));
            const eliminations = [];
            for (const cell of chute) {
              if (grid[cell] || miniLine.includes(cell)) continue;
              for (const otherDigit of triplet) {
                const assignment = following[cell][otherDigit];
                if (otherDigit === digit || !assignment) continue;
                if (options.every(source => following[source][digit].some(a => assignment.some(b => conflicts(a, b))))) {
                  eliminations.push({ cell, digit: otherDigit });
                }
              }
            }
            if (eliminations.length) directReports.push({ name: 'Gludo Mini-Line Shift', symmetry, cells: miniLine,
              reason: digit + ' must occur in ' + core.cellGroupName(miniLine)
                + ' and every mapped placement conflicts with the other digit in its cycle',
              eliminations, support });
          }
        }
      }

      if ([7, 9, 10].includes(classId)) {
        const digitGroups = new Map(digitCycles.flatMap(cycle => cycle.map(digit => [digit, cycle])));
        miniLineDeductions('Mini-Diagonals', 'each affected mini-line uses three distinct digit cycles',
          ([first]) => {
            const next = permutation[first];
            // Both axes must cycle inside this box. A mini-line then meets all three cell cycles.
            if (box(next) !== box(first) || row(next) === row(first) || col(next) === col(first)) return null;
            return tuple => new Set(tuple.map(({ digit }) => digitGroups.get(digit))).size === 3;
          }, { useMappedPeers: true });
      }

      if (classId === 22) {
        const groups = new Map(digitCycles.flatMap(cycle => cycle.map(digit => [digit, cycle])));
        const crosses = (source, target) => {
          const next = permutation[source];
          const last = permutation[next];
          return (row(next) === row(target) && col(last) === col(target))
            || (col(next) === col(target) && row(last) === row(target));
        };
        const compatible = (x, y) => x.digit === y.digit || groups.get(x.digit) !== groups.get(y.digit);
        const partners = cells.map(() => new Set());
        for (const a of cells) for (let b = a + 1; b < 81; b++) {
          if (Math.floor(row(a) / 3) === Math.floor(row(b) / 3)
            || Math.floor(col(a) / 3) === Math.floor(col(b) / 3)
            || !crosses(a, b) || !crosses(b, a)) continue;
          partners[a].add(b);
          const options = candidateTuples([a, b], following, conflicts);
          deductions('Bludo', [a, b], 'different digits from the same cycle cannot coexist',
            options, options.filter(([x, y]) => compatible(x, y)), { useMappedPeers: true });
        }
        for (const a of cells) for (const b of partners[a]) for (const c of partners[b]) {
          if (!partners[a].has(c)) continue;
          const proofCells = [a, b, c];
          const options = candidateTuples(proofCells, following, conflicts);
          const allowed = options.filter(([x, y, z]) => compatible(x, y) && compatible(x, z) && compatible(y, z));
          const reason = 'each pair of against-flow cells must agree or use different digit cycles';
          deductions('Bludo Against-Flow Triple', proofCells, reason, options, allowed,
            { useMappedPeers: true, distinct: true });
        }
      }
    }
    const covered = new Set(results.filter(result => result.cellCycle || result.name === 'Symmetric House')
      .flatMap(result => result.eliminations.map(({ cell, digit }) => cell + ':' + digit)));
    const directCovered = new Set(results.flatMap(result =>
      result.eliminations.map(({ cell, digit }) => cell + ':' + digit)));
    for (const { name, symmetry, cells, reason, eliminations, support } of directReports) {
      report(name, symmetry, cells, reason, eliminations.filter(({ cell, digit }) =>
        !directCovered.has(cell + ':' + digit)), [], { support });
    }
    const halfTurnCoverage = new Set();
    for (const deduction of rotationalReports.sort((a, b) => a.symmetry.classId - b.symmetry.classId)) {
      const { symmetry, digitCycle, cells, support } = deduction;
      const eliminations = deduction.eliminations.filter(({ cell, digit }) => {
        const key = cell + ':' + digit;
        return !covered.has(key) && (symmetry.classId === 79 || !halfTurnCoverage.has(key));
      });
      if (symmetry.classId === 79) {
        for (const { cell, digit } of eliminations) halfTurnCoverage.add(cell + ':' + digit);
      }
      const reason = digitCycle.length === 1
        ? 'all positions of ' + digitCycle[0] + ' must rotate onto themselves'
        : digitCycle.join(' → ') + ' must cover every house with no cell shared by two digits';
      report('Rotational Digit Coverage', symmetry, cells, reason, eliminations, [], { support });
    }
    const earlierEffects = new Set(results.flatMap(result => result.eliminations.map(item => item.cell + ':' + item.digit)));
    for (const deduction of coverageReports) {
      const { symmetry, digitCycle, cells, support, ordinaryCount, symmetricCount } = deduction;
      const eliminations = deduction.eliminations.filter(item => !earlierEffects.has(item.cell + ':' + item.digit));
      const removed = new Set(eliminations.map(item => item.cell + ':' + item.digit));
      const placements = [...new Set(eliminations.map(item => item.cell))].flatMap(cell => {
        const remaining = domains[cell].filter(digit => !removed.has(cell + ':' + digit));
        return remaining.length === 1 && domains[cell].length > 1 ? [{ cell, digit: remaining[0] }] : [];
      });
      report('Symmetric Digit Coverage', symmetry, cells,
        'digit cycle ' + [...digitCycle, digitCycle[0]].join(' → ')
          + ': ' + ordinaryCount + ' row/column/box placements of ' + digitCycle[0]
          + '; ' + symmetricCount + ' respect the mapped placements without sharing a cell between digits'
          + '; excluded candidates have no supported placement',
        eliminations, placements, { support, coverage: { digitCycle, ordinaryCount, symmetricCount } });
    }
    for (const { name, symmetry, reason, legal, locks } of tupleReports) {
      const sourceCells = [...new Set(locks.flatMap(lock => lock.cells))];
      const support = locks.flatMap(lock => lock.cells.map(cell => ({ cell, digit: lock.digit })));
      const eliminations = [...new Map(locks.flatMap(lock => lock.eliminations)
        .map(item => [item.cell + ':' + item.digit, item])).values()];
      report(name, symmetry, sourceCells,
        reason + '; every legal tuple contains ' + locks.map(lock =>
          lock.digit + ' in ' + core.cellGroupName(lock.cells)).join(', ') + '; remove from common peers',
        eliminations, [], { support, tupleLocks: locks, legalTuples: legal }, null, { inferPlacements: false });
    }
    const symmetryKey = symmetry => JSON.stringify([symmetry.classId, symmetry.permutation, symmetry.mapping]);
    const houseEffects = new Map();
    for (const move of results.filter(move => move.name === 'Symmetric House')) {
      const key = symmetryKey(move.symmetry);
      if (!houseEffects.has(key)) houseEffects.set(key, new Set());
      for (const item of move.eliminations) houseEffects.get(key).add(item.cell + ':' + item.digit);
    }
    const reportedHidden = new Map();
    for (const { symmetry, sourceMethod, reason, legal, confinement } of hiddenReports) {
      const key = symmetryKey(symmetry);
      if (!reportedHidden.has(key)) reportedHidden.set(key, new Set(houseEffects.get(key) || []));
      const covered = reportedHidden.get(key);
      const eliminations = confinement.eliminations.filter(item => !covered.has(item.cell + ':' + item.digit));
      if (!eliminations.length) continue;
      for (const item of eliminations) covered.add(item.cell + ':' + item.digit);
      const support = legal.flat().filter(item => confinement.cells.includes(item.cell) && confinement.digits.includes(item.digit));
      report('Symmetric Hidden Tuple', symmetry, confinement.cells,
        sourceMethod + ': ' + reason + '; every legal tuple confines {' + confinement.digits.join('')
          + '} to ' + core.cellGroupName(confinement.cells) + ' in ' + core.sectorGroupName(confinement.sectors)
          + '; remove other digits from the locked cells',
        eliminations, [], { support, hiddenTuple: confinement, legalTuples: legal }, null, { inferPlacements: false });
    }
    const reportedNaked = new Map();
    for (const { symmetry, sourceMethod, reason, legal, confinement } of nakedReports) {
      const key = symmetryKey(symmetry);
      if (!reportedNaked.has(key)) reportedNaked.set(key, new Set(houseEffects.get(key) || []));
      const covered = reportedNaked.get(key);
      const eliminations = confinement.eliminations.filter(item => !covered.has(item.cell + ':' + item.digit));
      if (!eliminations.length) continue;
      for (const item of eliminations) covered.add(item.cell + ':' + item.digit);
      report('Symmetric Naked Tuple', symmetry, confinement.cells,
        sourceMethod + ': ' + reason + '; every legal tuple confines the candidates in '
          + core.cellGroupName(confinement.cells) + ' to {' + confinement.digits.join('')
          + '} in ' + core.sectorGroupName(confinement.sectors)
          + '; remove those digits from the other cells',
        eliminations, [], { support: confinement.support, nakedTuple: confinement, legalTuples: legal },
        null, { inferPlacements: false });
    }
    // Add the immediate consequences after method classification, so an existing
    // independent symmetry proof is not suppressed by a newly listed peer effect.
    for (const result of results) {
      const peerEliminations = result.placements.flatMap(({ cell, digit }) => [...peers[cell]]
        .filter(peer => !grid[peer] && domains[peer].includes(digit))
        .map(peer => ({ cell: peer, digit })));
      result.placementPeerEliminations = [...new Map(peerEliminations
        .map(item => [item.cell + ':' + item.digit, item])).values()];
      result.eliminations = [...new Map([...result.eliminations, ...peerEliminations]
        .map(item => [item.cell + ':' + item.digit, item])).values()];
    }
    // Joint constraints start from the same untouched domains as every separate
    // rule. Completed-grid-only mappings are deliberately excluded here.
    const joint = symmetries.length > 1 ? jointSymmetryTuples(symmetries, grid, domains, core) : null;
    if (joint) {
      const covered = new Set(results.flatMap(move => move.eliminations.map(item => item.cell + ':' + item.digit)));
      const descriptions = symmetries.map(symmetryProofReference).join(' & ');
      const addJoint = (proofCells, reason, eliminations, support, legalTuples) => {
        eliminations = eliminations.filter(item => !covered.has(item.cell + ':' + item.digit));
        for (const item of eliminations) covered.add(item.cell + ':' + item.digit);
        report('Joint Symmetry Constraints', symmetries[0], proofCells,
          descriptions + '; ' + reason, eliminations, [],
          { support, legalTuples, jointSymmetries: symmetries }, null, { inferPlacements: false });
      };
      for (const group of joint.groups) {
        const support = group.alternatives.flat();
        const eliminations = group.cells.flatMap(cell => grid[cell] ? [] : domains[cell]
          .filter(digit => !joint.following[cell][digit]).map(digit => ({ cell, digit })));
        addJoint(group.cells, 'every legal tuple must satisfy all verified mappings simultaneously',
          eliminations, support, group.alternatives);
        for (const lock of tupleDigitLocks(group.alternatives, grid, domains, core)) {
          addJoint(lock.cells, 'every joint tuple contains ' + lock.digit + ' in ' + core.cellGroupName(lock.cells),
            lock.eliminations, support, group.alternatives);
        }
        for (const lock of hiddenTupleConfinements(group.alternatives, grid, domains, core)) {
          addJoint(lock.cells, 'every joint tuple confines {' + lock.digits.join('') + '} to '
            + core.cellGroupName(lock.cells), lock.eliminations, support, group.alternatives);
        }
      }
      for (const [sector, house] of core.UNITS.entries()) {
        const deduction = symmetricHouse(house, joint.following, domains, grid);
        if (deduction) addJoint(house, core.sectorGroupName([sector])
          + ' must use every digit once with the joint tuples', deduction.eliminations, deduction.support);
      }
    }
    const countTuples = joint || jointSymmetryTuples(symmetries, grid, domains, core, true);
    if (countTuples) {
      const covered = new Set(results.flatMap(move => move.eliminations.map(item => item.cell + ':' + item.digit)));
      const exactCountDeductions = exactDigitCounts(countTuples.groups, grid, domains, core)
        .map(deduction => ({ deduction, allocationText: deduction.allocations.map(item =>
          core.cellGroupName(item.cells) + ': {' + item.possibleCounts.join(',') + '} → {'
          + item.retainedCounts.join(',') + '}').join(', ') }));
      const groupedExactCounts = new Map();
      for (const item of exactCountDeductions) {
        const key = [symmetryKey(symmetries[0]), item.deduction.lockedCells.join(','),
          item.deduction.sectors.join(',')].join('|');
        if (!groupedExactCounts.has(key)) groupedExactCounts.set(key, []);
        groupedExactCounts.get(key).push(item);
      }
      for (const group of groupedExactCounts.values()) {
        const first = group[0].deduction;
        const eliminations = [...new Map(group.flatMap(item => item.deduction.eliminations)
          .filter(item => !covered.has(item.cell + ':' + item.digit))
          .map(item => [item.cell + ':' + item.digit, item])).values()];
        if (!eliminations.length) continue;
        for (const item of eliminations) covered.add(item.cell + ':' + item.digit);
        const digitClauses = group.map(({ deduction }) =>
          'digit ' + deduction.digit + ' occurs exactly ' + deduction.count + ' times').join('; ');
        const allocations = group.map(item => '(' + item.deduction.digit + ') {'
          + item.allocationText + '}').join('; ');
        report('Symmetric Exact Digit Count', symmetries[0], first.lockedCells,
          digitClauses + ' in ' + core.sectorGroupName(first.sectors)
            + ', once per house; joint tuple counts ' + allocations
            + '; locked cells ' + core.cellGroupName(first.lockedCells)
            + '; exclude tuple allocations that cannot meet these counts', eliminations, [],
          { support: group.flatMap(item => item.deduction.support || []),
            exactCounts: group.map(item => item.deduction), jointSymmetries: symmetries },
          null, { inferPlacements: false });
      }
      const confinement = tupleHouseConfinements(countTuples.groups, grid, domains, core);
      for (const lock of confinement.intersections) {
        const eliminations = lock.eliminations.filter(item => !covered.has(item.cell + ':' + item.digit));
        if (!eliminations.length) continue;
        for (const item of eliminations) covered.add(item.cell + ':' + item.digit);
        const complementReason = lock.complements.map(item => '; {' + item.reservedDigits.join('') + '} reserved in '
          + core.cellGroupName(item.reservedCells) + ' leaves {' + item.digits.join('') + '} in '
          + core.cellGroupName(item.cells)).join('');
        report('Symmetric Tuple-Locked Intersection', symmetries[0], lock.cells,
          'every legal house tuple confines ' + lock.digit + ' in ' + core.sectorGroupName([lock.sector])
            + ' to ' + core.cellGroupName(lock.cells) + ', within ' + core.sectorGroupName([lock.targetSector])
            + complementReason + '; remove from the rest of the intersecting house', eliminations, [],
          { support: lock.support, tupleIntersections: [lock], jointSymmetries: symmetries }, null, { inferPlacements: false });
      }
      for (const lock of confinement.complements) {
        const eliminations = lock.eliminations.filter(item => !covered.has(item.cell + ':' + item.digit));
        if (!eliminations.length) continue;
        for (const item of eliminations) covered.add(item.cell + ':' + item.digit);
        report('Symmetric Complement Confinement', symmetries[0], [...lock.reservedCells, ...lock.cells],
          'every legal tuple reserves {' + lock.reservedDigits.join('') + '} in '
            + core.cellGroupName(lock.reservedCells) + ' of ' + core.sectorGroupName([lock.sector])
            + '; complementary cells ' + core.cellGroupName(lock.cells) + ' must contain {' + lock.digits.join('') + '}',
          eliminations, [], { support: lock.support, complementConfinements: [lock], jointSymmetries: symmetries },
          null, { inferPlacements: false });
      }
    }
    return { symmetries: [...symmetries, ...fixedOnly], results };
  }

  function findChains(givens, grid, candidates, core, variants = {}) {
    if (!givens.some(Boolean) || grid.every(Boolean)) return { symmetries: [], results: [] };
    const symmetries = getAutomorphisms(givens, core, variants).filter(({ classId }) => classId === 79);
    if (!symmetries.length) return { symmetries, results: [] };
    if (core.countSolutionsDlx(givens, 2) !== 1) return { symmetries, results: [], requiresUnique: true };

    const peers = grid.map((_, cell) => new Set(core.peersOf(cell)));
    const available = (cell, digit) => !grid[cell] && candidates[cell].includes(digit);
    const links = digits.map(digit => {
      const ends = grid.map(() => new Set());
      for (const house of core.UNITS) {
        if (house.some(cell => grid[cell] === digit)) continue;
        const positions = house.filter(cell => available(cell, digit));
        if (positions.length !== 2) continue;
        const [a, b] = positions;
        ends[a].add(b);
        ends[b].add(a);
      }
      return ends;
    });
    const results = [];
    const seen = new Set();
    const notation = (cell, digit) => '(' + digit + ')' + core.cellName(cell);
    const step = (a, digitA, b, digitB = digitA, weakDigit) => ({
      family: 'SL', walked: true, weakDigit,
      entry: { cells: [a], digits: [digitA] }, exit: { cells: [b], digits: [digitB] },
    });
    for (const symmetry of symmetries) {
      const { permutation, mapping } = symmetry;
      function report(name, cells, reason, targets, support, chains) {
        const eliminations = targets.filter(({ cell, digit }) => available(cell, digit));
        if (!eliminations.length) return;
        const key = JSON.stringify([name, [...cells].sort((a, b) => a - b),
          eliminations.map(({ cell, digit }) => cell * 10 + digit).sort((a, b) => a - b)]);
        if (seen.has(key)) return;
        seen.add(key);
        results.push({ name, symmetry, cells, reason, eliminations, placements: [],
          visual: { support, chains: chains.map(steps => ({ steps })) } });
      }
      for (const [a, image] of permutation.entries()) {
        if (a === image) continue;
        const [first, second] = candidates[a];
        if (!grid[a] && !grid[image] && candidates[a].length === 2 && mapping[first] === second) {
          const support = [a, image].flatMap(cell => [first, second].map(digit => ({ cell, digit })));
          const targets = [...peers[a]].filter(cell => peers[image].has(cell))
            .flatMap(cell => [first, second].map(digit => ({ cell, digit })));
          report('Nep', [a, image], '(' + first + '=' + second + ')' + core.cellName(a)
            + ' · half-turn swaps the two digits at ' + core.cellName(image), targets, support,
          [[step(a, first, a, second)], [step(image, first, image, second)]]);
        }
        for (const [index, digit] of digits.entries()) {
          const opposite = mapping[digit];
          if (opposite === digit) continue;
          const ends = links[index];
          for (const b of ends[a]) {
            const otherImage = permutation[b];
            const aligned = (row(a) === row(b) && row(a) !== row(image) && col(a) === col(otherImage))
              || (col(a) === col(b) && col(a) !== col(image) && row(a) === row(otherImage));
            if (a < b && aligned && new Set([a, b, image, otherImage]).size === 4) {
              report('Eel', [a, b, image, otherImage], notation(a, digit) + ' = ' + notation(b, digit)
                + ' · half-turn gives ' + notation(image, opposite) + ' = ' + notation(otherImage, opposite),
              [...[image, otherImage].map(cell => ({ cell, digit })), ...[a, b].map(cell => ({ cell, digit: opposite }))],
              [{ cell: a, digit }, { cell: b, digit }, { cell: image, digit: opposite }, { cell: otherImage, digit: opposite }],
              [[step(a, digit, b)], [step(image, opposite, otherImage)]]);
            }
            if (a >= image || peers[a].has(image)) continue;
            for (const end of ends[image]) {
              const proof = new Set([b, a, image, end]);
              if (proof.size !== 4) continue;
              const targets = [...peers[b]].filter(cell => peers[end].has(cell) && !proof.has(cell))
                .map(cell => ({ cell, digit }));
              const support = [...proof].map(cell => ({ cell, digit }));
              report('Turbo Fish', [...proof], notation(b, digit) + ' = ' + notation(a, digit)
                + ' - ' + notation(image, digit) + ' = ' + notation(end, digit) + ' · middle link by half-turn',
              targets, support, [[step(b, digit, a), step(image, digit, end, digit, digit)]]);
            }
          }
        }
      }
    }
    return { symmetries, results };
  }

  function automorphismResults(symmetries, solution) {
    const cells = solution.map((_, cell) => cell);
    return symmetries.map(symmetry => {
      const orbits = cycles(cells, symmetry.permutation);
      const fixed = orbits.filter(orbit => orbit.length === 1).flat();
      return {
        name: symmetry.name, symmetry, placements: [], eliminations: [],
        inspection: {
          solution, fixed, orbits: orbits.filter(orbit => orbit.length > 1),
        },
      };
    });
  }

  function previewStep(record, candidates, desc, orbitIndex) {
    const available = ({ cell, digit }) => candidates[cell]?.includes(digit);
    const atom = ({ cell, digit }) => cell + ':' + digit;
    if (record.inspection) {
      const { fixed, orbits, solution } = record.inspection;
      const orbit = orbits[orbitIndex];
      const cells = orbit || fixed;
      return {
        tech: 'symmetrical-placement', desc, symmetryRecord: record,
        symmetryPreview: {
          cells, removed: [], placed: [], inspection: true,
          retained: cells.map(cell => ({ cell, digit: solution[cell] })).filter(available).map(atom),
          order: orbit?.map((cell, index) => [cell, index + 1]),
        },
      };
    }
    const removed = record.eliminations.filter(available);
    const removedAtoms = new Set(removed.map(atom));
    const affected = new Set(removed.map(({ cell }) => cell));
    const remaining = [...affected].flatMap(cell => candidates[cell].map(digit => ({ cell, digit })));
    const retainedItems = [...remaining, ...(record.visual?.support || [])].filter(item =>
      available(item) && !removedAtoms.has(atom(item)));
    const placed = record.placements.filter(available);
    return {
      tech: 'symmetrical-placement',
      desc,
      symmetryRecord: record,
      symmetryPreview: {
        cells: [],
        removed,
        chains: record.visual?.chains || [],
        retained: [...new Set(retainedItems.map(atom))],
        placed: placed.map(atom),
      },
    };
  }

  function captureReport(givens, grid, candidates, variants) {
    return { givens: [...givens], grid: [...grid], candidates: candidates.map(values => [...values]), variants: { ...variants } };
  }

  function reportCompatibility(source, givens, grid, candidates, variants) {
    const samePuzzle = source && givens.every((digit, cell) => digit === source.givens[cell])
      && [...new Set([...Object.keys(source.variants), ...Object.keys(variants)])]
        .every(key => !!source.variants[key] === !!variants[key]);
    if (!samePuzzle) return { samePuzzle: false, applicable: false };
    const applicable = grid.every((digit, cell) => source.grid[cell] ? digit === source.grid[cell]
      : digit ? source.candidates[cell].includes(digit)
        : candidates[cell].every(value => source.candidates[cell].includes(value)));
    return { samePuzzle: true, applicable };
  }

  function actionStep(record, candidates, grid, desc, applicable = true, orbitIndex) {
    const step = previewStep(record, candidates, desc, orbitIndex);
    if (record.inspection) return step;
    const placements = record.placements.filter(item => !grid[item.cell] && candidates[item.cell]?.includes(item.digit));
    const items = [...record.eliminations.filter(item => !grid[item.cell] && candidates[item.cell]?.includes(item.digit)),
      ...placements.flatMap(item => candidates[item.cell].filter(digit => digit !== item.digit)
        .map(digit => ({ cell: item.cell, digit })))];
    const contradicted = record.placements.some(item => grid[item.cell] ? grid[item.cell] !== item.digit
      : !candidates[item.cell]?.includes(item.digit))
      || record.eliminations.some(item => grid[item.cell] === item.digit);
    step.symmetryApplicable = applicable && !contradicted;
    step.placements = step.symmetryApplicable ? placements : [];
    step.at = step.placements.map(item => item.cell);
    step.elim = { items: step.symmetryApplicable
      ? [...new Map(items.map(item => [item.cell + ':' + item.digit, item])).values()] : [] };
    if (step.symmetryApplicable) {
      const removed = new Set(step.elim.items.map(item => item.cell + ':' + item.digit));
      step.symmetryPreview.removed = step.elim.items;
      step.symmetryPreview.retained = step.symmetryPreview.retained.filter(atom => !removed.has(atom));
    }
    return step;
  }

  function markPreview(mark, preview, atom, isElimination) {
    if (!preview || isElimination) return false;
    if (preview.placed.has(atom)) {
      mark.classList.add('symmetry-place-digit');
      mark.title = 'Forced placement';
    } else if (preview.retained.has(atom)) {
      mark.classList.add('symmetry-keep-digit');
      mark.title = preview.inspection ? 'Mapped digit in the completed grid' : 'Candidate kept by this deduction';
    } else return false;
    return true;
  }

  function combineMoves(results) {
    const groups = new Map();
    const uniqueAtoms = items => [...new Map(items.map(item => [item.cell + ':' + item.digit, item])).values()];
    for (const record of results) {
      // A class and digit map alone do not identify the actual cell automorphism.
      // A single-entry jointSymmetries list is only metadata for that same
      // transformation; it must not split the transformation into another move.
      const jointProof = record.visual?.jointSymmetries?.length > 1
        ? record.visual.jointSymmetries.map(symmetry => [symmetry.classId, symmetry.permutation, symmetry.mapping])
        : null;
      const key = record.inspection ? record : JSON.stringify([
        record.symmetry.classId, record.symmetry.mapping, record.symmetry.permutation,
        jointProof,
      ]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(record);
    }
    return [...groups.values()].map(proofs => {
      const first = proofs[0];
      if (first.inspection) return first;
      return {
        ...first,
        // One verified transformation is one move. Individual deduction rules
        // remain available as named proof sections inside that move.
        name: proofs.length > 1 ? 'Symmetrical Placement' : first.name,
        proofs,
        cells: [...new Set(proofs.flatMap(proof => proof.cells))],
        placements: uniqueAtoms(proofs.flatMap(proof => proof.placements)),
        eliminations: (() => {
          const placements = new Set(proofs.flatMap(proof => proof.placements)
            .map(item => item.cell + ':' + item.digit));
          return uniqueAtoms(proofs.flatMap(proof => proof.eliminations))
            .filter(item => !placements.has(item.cell + ':' + item.digit));
        })(),
        placementPeerEliminations: uniqueAtoms(proofs.flatMap(proof => proof.placementPeerEliminations || [])),
        visual: {
          support: uniqueAtoms(proofs.flatMap(proof => proof.visual?.support || [])),
          tupleLocks: proofs.flatMap(proof => proof.visual?.tupleLocks || []),
          hiddenTuples: proofs.flatMap(proof => proof.visual?.hiddenTuples || (proof.visual?.hiddenTuple ? [proof.visual.hiddenTuple] : [])),
          nakedTuples: proofs.flatMap(proof => proof.visual?.nakedTuples || (proof.visual?.nakedTuple ? [proof.visual.nakedTuple] : [])),
          jointSymmetries: first.visual?.jointSymmetries,
          exactCounts: proofs.flatMap(proof => proof.visual?.exactCounts || []),
          cycleRestrictions: proofs.flatMap(proof => proof.visual?.cycleRestrictions || []),
          tupleIntersections: proofs.flatMap(proof => proof.visual?.tupleIntersections || []),
          complementConfinements: proofs.flatMap(proof => proof.visual?.complementConfinements || []),
          chains: proofs.flatMap(proof => proof.visual?.chains || []),
        },
      };
    });
  }

  function renderResults(container, results, core, onSelect, { inspection = false } = {}) {
    results = combineMoves(results);
    container.textContent = results.length ? '' : inspection
      ? 'No non-identity automorphisms of the completed grid.' : 'No placements or eliminations on the current grid.';
    const documentRef = container.ownerDocument;
    const buttons = new Map();
    let selected = null;
    const key = documentRef.createElement('p');
    key.className = 'symmetry-preview-key';
    if (results.length) container.appendChild(key);
    const reportState = documentRef.createElement('p');
    reportState.className = 'symmetry-report-state';
    reportState.hidden = true;
    if (results.length) container.appendChild(reportState);
    const syncSelection = record => {
      if (selected === record && key.textContent) return;
      const previous = buttons.get(selected);
      const current = buttons.get(record);
      previous?.classList.remove('selected');
      previous?.setAttribute('aria-pressed', 'false');
      current?.classList.add('selected');
      current?.setAttribute('aria-pressed', 'true');
      selected = record;
      if (!current) {
        key.textContent = 'Select a result to highlight it on the grid.';
        return;
      }
      key.textContent = '';
      const labels = record.inspection ? [
        ['symmetry-proof-cell', 'Fixed cells or selected orbit'],
        ['symmetry-keep-digit', 'Mapped solution digit'],
      ] : [
        ['symmetry-keep-digit', 'Candidate kept'],
        ['symmetry-remove-key', 'Candidate removed'],
      ];
      if (record.placements.length) labels.push(['symmetry-place-digit', 'Forced placement']);
      for (const [style, label] of labels) {
        const chip = documentRef.createElement('span');
        chip.className = style;
        chip.textContent = label;
        key.appendChild(chip);
      }
    };
    const groups = new Map();
    for (const result of results) {
      const classes = [...new Set((result.visual?.jointSymmetries || [result.symmetry]).map(symmetry => symmetry.classId))]
        .sort((a, b) => a - b).join(',');
      if (!groups.has(classes)) groups.set(classes, []);
      groups.get(classes).push(result);
    }

    for (const [, records] of [...groups].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))) {
      const folder = documentRef.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = true;
      const summary = documentRef.createElement('summary');
      const title = documentRef.createElement('strong');
      const proofClasses = [...new Map((records[0].visual?.jointSymmetries || [records[0].symmetry])
        .map(symmetry => [symmetry.classId, symmetry])).values()].sort((a, b) => a.classId - b.classId);
      title.textContent = proofClasses.map(symmetry => symmetry.name + ' · Class ' + symmetry.classId).join(' & ');
      const count = documentRef.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = records.length + (records.length === 1 ? ' result' : ' results');
      summary.append(title, count);
      const list = documentRef.createElement('ul');
      list.className = 'chain-list';
      const appendRecord = (record, target) => {
        const { name, symmetry, placements, eliminations } = record;
        const mapping = app.toyMath.formatDigitMap(symmetry.mapping);
        const method = namedSymmetryMethod(symmetry);
        const methodLabel = name + (method && !name.includes(method) ? ' · ' + method : '');
        const displayMethod = name === 'Symmetrical Placement' ? cycleMethodName(symmetry) : methodLabel;
        const moves = [];
        if (placements.length) moves.push('placements ' + placements.map(({ cell, digit }) =>
          core.cellName(cell) + '=' + digit).join(', '));
        if (eliminations.length) moves.push('eliminations ' + core.formatRemovals(eliminations));
        const item = documentRef.createElement('li');
        const button = documentRef.createElement('button');
        button.type = 'button';
        button.className = 'chain-result symmetry-result';
        let eurekaText = '';
        const proofGroups = new Map();
        for (const proof of (record.proofs || [record])) {
          const cycleText = proof.cellCycle?.length > 1
            ? ' · cells ' + proof.cellCycle.map(cell => core.cellName(cell)).join(' → ') : '';
          const name = proof.name === cycleMethodName(symmetry)
            ? 'Cell Cycles' : (proof.name || displayMethod);
          const repeatedReference = cycleMethodName(symmetry) + ' ('
            + (mapping || 'digits unchanged') + '); ';
          const mappingReference = repeatedReference.slice(0, -2);
          const reason = String(proof.reason || '')
            .split(repeatedReference).join('')
            .split(mappingReference).join('')
            .replace(/^\s*;\s*/, '')
            .replace(/\s*;\s*;/g, ';');
          if (!proofGroups.has(name)) proofGroups.set(name, []);
          proofGroups.get(name).push(core.cellGroupName(proof.cells) + ' · ' + reason + cycleText);
        }
        const proofSections = [...proofGroups].map(([name, texts]) => ({ name, texts }));
        if (record.inspection) {
          button.textContent = 'View symmetry · ' + (mapping || 'digits unchanged');
          eurekaText = button.textContent;
        } else {
          const lines = [];
          const eurekaLines = [displayMethod, 'Transformation: ' + (mapping || 'digits unchanged'), '', 'Proof sections:'];
          const heading = documentRef.createElement('div');
          heading.className = 'symmetry-result-heading';
          heading.textContent = displayMethod;
          button.appendChild(heading);
          lines.push(displayMethod);
          const appendLine = (label, value, className = '') => {
            const line = documentRef.createElement('div');
            line.className = 'symmetry-result-line' + (className ? ' ' + className : '');
            const labelNode = documentRef.createElement('span');
            labelNode.className = 'symmetry-result-label';
            labelNode.textContent = label;
            const valueNode = documentRef.createElement('span');
            valueNode.className = 'symmetry-result-value';
            valueNode.textContent = value;
            line.append(labelNode, valueNode);
            button.appendChild(line);
            lines.push(label + value);
          };
          appendLine('Transformation: ', mapping || 'digits unchanged');
          const effects = documentRef.createElement('div');
          effects.className = 'symmetry-result-section';
          const effectsTitle = documentRef.createElement('div');
          effectsTitle.className = 'symmetry-result-label';
          effectsTitle.textContent = 'Proof sections';
          effects.appendChild(effectsTitle);
          for (const proof of proofSections) {
            const section = documentRef.createElement('div');
            section.className = 'symmetry-proof-section';
            const sectionTitle = documentRef.createElement('div');
            sectionTitle.className = 'symmetry-proof-title';
            sectionTitle.textContent = proof.name;
            const sectionList = documentRef.createElement('ul');
            sectionList.className = 'symmetry-proof-list';
            for (const text of proof.texts) {
              const sectionItem = documentRef.createElement('li');
              sectionItem.className = 'symmetry-proof-text';
              sectionItem.textContent = text;
              sectionList.appendChild(sectionItem);
            }
            section.append(sectionTitle, sectionList);
            effects.appendChild(section);
            lines.push(proof.name + ': ' + proof.texts.join(' | '));
            eurekaLines.push(proof.name);
            proof.texts.forEach(text => eurekaLines.push('- ' + text));
          }
          button.appendChild(effects);
          const resultText = moves.join('; ');
          appendLine('Result: ', resultText, 'symmetry-result-final');
          lines.push('Result: ' + resultText);
          eurekaLines.push('', 'Result:', resultText);
          eurekaText = eurekaLines.join('\n');
          button.setAttribute('aria-label', lines.join(' | '));
        }
        button.setAttribute('aria-pressed', 'false');
        buttons.set(record, button);
        item.appendChild(button);
        if (record.inspection) {
          const selector = documentRef.createElement('select');
          selector.className = 'symmetry-orbit-select';
          selector.setAttribute('aria-label', name + ' cells to highlight');
          const addOption = (value, title) => {
            const option = documentRef.createElement('option');
            option.value = value;
            option.textContent = title;
            selector.appendChild(option);
          };
          if (record.inspection.fixed.length) {
            addOption('', 'Fixed cells · ' + core.cellGroupName(record.inspection.fixed));
          }
          for (const [index, orbit] of record.inspection.orbits.entries()) {
            const path = [...orbit, orbit[0]].map(cell => core.cellName(cell)).join(' → ');
            addOption(String(index), path);
          }
          const selectOrbit = scroll => onSelect(record, eurekaText + '\n\nSelected orbit: '
            + selector.selectedOptions[0].textContent, selector.value === '' ? undefined : Number(selector.value), scroll);
          button.addEventListener('click', () => selectOrbit(true));
          selector.addEventListener('change', () => selectOrbit(false));
          item.appendChild(selector);
        } else button.addEventListener('click', () => onSelect(record, eurekaText));
        target.appendChild(item);
      };
      records.forEach(record => appendRecord(record, list));
      folder.append(summary, list);
      container.appendChild(folder);
    }
    syncSelection(null);
    syncSelection.setReportState = state => {
      reportState.hidden = state.applicable;
      const text = state.applicable ? ''
        : 'Previous search results retained. Run Search again before applying them to the changed candidate grid.';
      if (reportState.textContent !== text) reportState.textContent = text;
    };
    return syncSelection;
  }

  app.symmetricalPlacement = {
    find, findChains, classify, getAutomorphisms, discoverMappings, automorphismResults, tupleDigitLocks, hiddenTupleConfinements, jointSymmetryTuples, exactDigitCounts, cycleDigitRestrictions, tupleHouseConfinements,
    combineMoves, renderResults, previewStep, markPreview, captureReport, reportCompatibility, actionStep,
  };
})(typeof window !== 'undefined' ? window : globalThis);
