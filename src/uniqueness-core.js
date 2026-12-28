/* Type 1 unavoidable-set search for uniqueness-based candidate eliminations. */
(function installUniquenessCore(global) {
  'use strict';

  const core = global.StormDoku;
  const TARGET_SIZES = new Set([4, 6, 8, 10, 12, 14, 16, 18]);
  const TYPE2_TARGET_SIZES = new Set([4, 6, 8, 10, 12, 14, 16, 18]);
  const EXTENDED_TYPE1_TARGET_SIZES = new Set(
    Array.from({ length: 22 }, (_, index) => index + 6),
  );
  const EXTENDED_TYPE1_MAPPED_SIZES = new Set([6, 8, 10, 12, 14, 16, 18]);

  function isType1Exception(values, pair) {
    const coreCount = pair.filter(digit => values.includes(digit)).length;
    const extraCount = values.filter(digit => !pair.includes(digit)).length;
    return coreCount > 0 && extraCount > 0;
  }

  function classicUnits() {
    return [...core.ROWS, ...core.COLS, ...core.BOXES];
  }

  function commonExtraDigitEliminations(candidates, cells, zCells, digit, peerSets) {
    const formation = new Set(cells);
    return [...peerSets[zCells[0]]]
      .filter(cell => !formation.has(cell) && candidates[cell].includes(digit)
        && zCells.every(source => peerSets[source].has(cell)))
      .map(cell => ({ cell, digit }));
  }

  function connectedTradeCells(exception, baseCells, unitByCell, units) {
    const baseSet = new Set(baseCells);
    const connected = new Set([exception]);
    const queue = [exception];
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      for (const unitIndex of unitByCell.get(queue[cursor]) || []) {
        for (const cell of units[unitIndex]) {
          if (!baseSet.has(cell) || connected.has(cell)) continue;
          connected.add(cell);
          queue.push(cell);
        }
      }
    }
    return [...connected].filter(cell => cell !== exception).sort((a, b) => a - b);
  }

  function tradeIsBalanced(cells, signs, units) {
    for (const unit of units) {
      let balance = 0;
      for (let i = 0; i < cells.length; i += 1) {
        if (unit.includes(cells[i])) balance += signs[i];
      }
      if (balance !== 0) return false;
    }
    return true;
  }

  function makeSpatialGenerators() {
    const generators = [];
    const add = mapper => generators.push(Array.from({ length: 81 }, (_, cell) => mapper(cell)));
    for (let band = 0; band < 3; band += 1) {
      for (let a = 0; a < 3; a += 1) {
        for (let b = a + 1; b < 3; b += 1) {
          add(cell => {
            const row = (cell / 9) | 0;
            const col = cell % 9;
            const local = row % 3;
            const mapped = row === band * 3 + a ? band * 3 + b
              : row === band * 3 + b ? band * 3 + a : row;
            return mapped * 9 + col;
          });
        }
      }
    }
    for (let a = 0; a < 3; a += 1) {
      for (let b = a + 1; b < 3; b += 1) {
        add(cell => {
          const row = (cell / 9) | 0;
          const col = cell % 9;
          const band = (row / 3) | 0;
          const mappedBand = band === a ? b : band === b ? a : band;
          return (mappedBand * 3 + row % 3) * 9 + col;
        });
        add(cell => {
          const row = (cell / 9) | 0;
          const col = cell % 9;
          const stack = (col / 3) | 0;
          const mappedStack = stack === a ? b : stack === b ? a : stack;
          return row * 9 + mappedStack * 3 + col % 3;
        });
      }
    }
    for (let stack = 0; stack < 3; stack += 1) {
      for (let a = 0; a < 3; a += 1) {
        for (let b = a + 1; b < 3; b += 1) {
          add(cell => {
            const row = (cell / 9) | 0;
            const col = cell % 9;
            const mapped = col === stack * 3 + a ? stack * 3 + b
              : col === stack * 3 + b ? stack * 3 + a : col;
            return row * 9 + mapped;
          });
        }
      }
    }
    add(cell => (cell % 9) * 9 + ((cell / 9) | 0));
    return generators;
  }

  const SPATIAL_GENERATORS = makeSpatialGenerators();

  function isType1Pattern(record, candidateGrid, units) {
    const cells = record.cells;
    const pair = record.digits;
    if (!TARGET_SIZES.has(cells.length) || new Set(cells).size !== cells.length) return false;
    for (const cell of cells) {
      const values = candidateGrid[cell] || [];
      if (cell === record.exception) {
        if (!isType1Exception(values, pair)) return false;
      } else if (values.length !== pair.length || !pair.every(digit => values.includes(digit))) {
        return false;
      }
    }
    return tradeIsBalanced(cells, record.signs, units);
  }

  function verifyIsomorphismInvariance(record, candidateGrid) {
    const units = classicUnits();
    for (const map of SPATIAL_GENERATORS) {
      const mappedCandidates = new Array(81);
      for (let cell = 0; cell < 81; cell += 1) mappedCandidates[map[cell]] = candidateGrid[cell];
      const mappedRecord = {
        ...record,
        cells: record.cells.map(cell => map[cell]),
        exception: map[record.exception],
      };
      if (!isType1Pattern(mappedRecord, mappedCandidates, units)) return false;
    }
    for (let digit = 1; digit < 9; digit += 1) {
      const mapDigit = value => value === digit ? digit + 1 : value === digit + 1 ? digit : value;
      const mappedCandidates = candidateGrid.map(values => values.map(mapDigit).sort((a, b) => a - b));
      const mappedRecord = { ...record, digits: record.digits.map(mapDigit) };
      if (!isType1Pattern(mappedRecord, mappedCandidates, units)) return false;
    }
    return true;
  }

  function variantAssignmentIsLegal(cells, signs, digits) {
    const assigned = new Array(81).fill(0);
    for (const reverse of [false, true]) {
      assigned.fill(0);
      for (let i = 0; i < cells.length; i += 1) {
        const digit = digits[reverse ? signs[i] < 0 ? 0 : 1 : signs[i] > 0 ? 0 : 1];
        if (!core.canPlace(assigned, cells[i], digit)) return false;
        assigned[cells[i]] = digit;
      }
    }
    return true;
  }

  function exposedPairTemplates(cells, pair) {
    const assignments = [];
    const assigned = new Array(81).fill(0);
    const visit = index => {
      if (assignments.length > 2) return;
      if (index >= cells.length) {
        assignments.push(cells.map(cell => assigned[cell]));
        return;
      }
      const cell = cells[index];
      for (const digit of pair) {
        if (!core.canPlace(assigned, cell, digit)) continue;
        assigned[cell] = digit;
        visit(index + 1);
        assigned[cell] = 0;
        if (assignments.length > 2) return;
      }
    };
    visit(0);
    if (assignments.length !== 2) return null;
    const inverse = assignments[0].map(digit => pair[0] + pair[1] - digit);
    const isInverse = assignments[1].every((digit, index) => digit === inverse[index]);
    return isInverse ? assignments : null;
  }

  function findUniquenessType1(candidateGrid, options = {}) {
    const candidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const variantSettings = core.getVariantSettings?.() || {};
    const unsupportedVariants = [
      'diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive',
    ]
      .filter(name => variantSettings[name]);
    if (unsupportedVariants.length) {
      return {
        results: [],
        unsupportedVariants,
        stats: {
          candidatePairs: 0,
          states: 0,
          balancedTrades: 0,
          isomorphismGenerators: SPATIAL_GENERATORS.length + 8,
          transformChecks: 0,
          sizeCounts: Object.fromEntries([...TARGET_SIZES].map(size => [size, 0])),
          targetSizes: [...TARGET_SIZES].sort((a, b) => a - b),
        },
      };
    }
    const units = core.UNITS;
    const scopes = [Array.from({ length: 81 }, (_, cell) => cell)];
    const results = [];
    const resultKeys = new Set();
    let states = 0;
    let testedPairs = 0;
    let completedTrades = 0;

    for (let first = 1; first <= 9; first += 1) {
      for (let second = first + 1; second <= 9; second += 1) {
        testedPairs += 1;
        const pair = [first, second];
        const exactPair = new Set(candidates.flatMap((values, cell) =>
          values.length === 2 && values[0] === first && values[1] === second ? [cell] : []));
        const exceptions = candidates.flatMap((values, cell) =>
          isType1Exception(values, pair) ? [cell] : []);
        if (!exactPair.size || !exceptions.length) continue;

        for (const scope of scopes) {
          const scopeSet = new Set(scope);
          const unitsInScope = units.filter(unit => unit.some(cell => scopeSet.has(cell)));
          const unitByCell = new Map(scope.map(cell => [cell, []]));
          unitsInScope.forEach((unit, unitIndex) => {
            for (const cell of unit) unitByCell.get(cell)?.push(unitIndex);
          });

          for (const exception of exceptions) {
            if (!scopeSet.has(exception)) continue;
            const baseCells = connectedTradeCells(exception,
              scope.filter(cell => exactPair.has(cell)), unitByCell, unitsInScope);
            if (baseCells.length < 3) continue;
            const seenStates = new Set();
            const selected = new Map([[exception, 1]]);
            const balances = new Int8Array(unitsInScope.length);
            for (const unitIndex of unitByCell.get(exception)) balances[unitIndex] = 1;

            const recordIfType1 = () => {
              const cells = [...selected.keys()].sort((a, b) => a - b);
              if (!TARGET_SIZES.has(cells.length)) return;
              // Route four-corner trades missing one base digit to AUR 1.1.
              if (cells.length === 4 && !pair.every(digit => candidates[exception].includes(digit))) return;
              const signs = cells.map(cell => selected.get(cell));
              if (!variantAssignmentIsLegal(cells, signs, pair)) return;
              const key = `${first},${second}:${exception}:${cells.join(',')}`;
              if (resultKeys.has(key)) return;
              const record = {
                tech: 'uniqueness-type-1',
                classification: 'Uniqueness Type 1',
                type: 1,
                size: cells.length,
                digits: pair,
                cells,
                signs,
                exception,
                eliminations: pair.filter(digit => candidates[exception].includes(digit))
                  .map(digit => ({ cell: exception, digit })),
                scope: 'connected trade',
              };
              if (!verifyIsomorphismInvariance(record, candidates)) {
                throw new Error('A Type 1 unavoidable set failed the Sudoku-isomorphism invariant check.');
              }
              resultKeys.add(key);
              results.push(record);
            };

            const visit = () => {
              states += 1;
              if ((states & 8191) === 0) options.onProgress?.({ stage: 'type-1', states, results: results.length });
              const stateKey = [...selected.entries()].sort((a, b) => a[0] - b[0])
                .map(([cell, sign]) => `${cell}:${sign}`).join(',');
              if (seenStates.has(stateKey)) return;
              seenStates.add(stateKey);

              let chosenUnit = -1;
              let choices = null;
              for (let index = 0; index < balances.length; index += 1) {
                const balance = balances[index];
                if (!balance) continue;
                const neededSign = balance > 0 ? -1 : 1;
                const candidatesInUnit = baseCells.filter(cell => !selected.has(cell)
                  && unitByCell.get(cell).includes(index));
                if (!candidatesInUnit.length) return;
                if (!choices || candidatesInUnit.length < choices.length) {
                  chosenUnit = index;
                  choices = candidatesInUnit.map(cell => [cell, neededSign]);
                }
              }

              if (chosenUnit === -1) {
                completedTrades += 1;
                recordIfType1();
                return;
              }

              if (selected.size >= 18) return;
              for (const [cell, sign] of choices) {
                selected.set(cell, sign);
                for (const unitIndex of unitByCell.get(cell)) balances[unitIndex] += sign;
                visit();
                for (const unitIndex of unitByCell.get(cell)) balances[unitIndex] -= sign;
                selected.delete(cell);
              }
            };

            visit();
          }
        }
      }
    }

    return {
      results,
      stats: {
        candidatePairs: testedPairs,
        states,
        balancedTrades: completedTrades,
        isomorphismGenerators: SPATIAL_GENERATORS.length + 8,
        transformChecks: results.length * (SPATIAL_GENERATORS.length + 8),
        sizeCounts: Object.fromEntries([...TARGET_SIZES].sort((a, b) => a - b)
          .map(size => [size, results.filter(record => record.size === size).length])),
        targetSizes: [...TARGET_SIZES].sort((a, b) => a - b),
      },
    };
  }

  // Avoidable UR Type 1.  Current solved values are not treated as original
  // givens: they are the partial state that may be exchanged by the two
  // deadly completions.  Only the original givens are immutable.
  function findAvoidableUniquenessType1(candidateGrid, grid = [], givens = [], options = {}) {
    const candidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [], seen = new Set();
    const add = (cells, floor, ceiling, digits, exception, proof) => {
      if (cells.some(cell => original.has(cell))) return;
      if (!Number.isInteger(exception) || !candidates[exception].includes(digits[0])) return;
      const key = JSON.stringify([cells.sort((a, b) => a - b), digits, exception]);
      if (seen.has(key)) return;
      seen.add(key);
      results.push({
        tech: 'uniqueness-avoidable-type-1',
        classification: 'Avoidable Unique Rectangle Type 1.1',
        type: 'avoidable-1', cells: cells.slice(), floor, ceiling, digits,
        exception, proof,
        eliminations: [{ cell: exception, digit: digits[0] }],
        support: cells.flatMap(cell => grid[cell]
          ? [{ cell, digit: grid[cell] }]
          : digits.filter(digit => candidates[cell].includes(digit)).map(digit => ({ cell, digit }))),
      });
    };
    const validRectangle = (r1, r2, c1, c2) => {
      const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
      return new Set(cells.map(cell => Math.floor(Math.floor(cell / 9) / 3) * 3 + Math.floor((cell % 9) / 3))).size === 2
        ? cells : null;
    };
    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = validRectangle(r1, r2, c1, c2);
        if (!cells || cells.some(cell => original.has(cell))) continue;
        if (cells.every(cell => !grid[cell]) && !Object.values(core.getVariantSettings?.() || {}).some(Boolean)) {
          for (const exception of cells) {
            const anchors = cells.filter(cell => cell !== exception);
            const pair = candidates[anchors[0]];
            if (pair.length !== 2 || !anchors.every(cell =>
              candidates[cell].length === 2 && pair.every(digit => candidates[cell].includes(digit)))) continue;
            const values = candidates[exception];
            const present = pair.filter(digit => values.includes(digit));
            if (present.length !== 1 || !isType1Exception(values, pair)) continue;
            const missingDigit = pair.find(digit => digit !== present[0]);
            add(cells, [], [exception], [present[0], missingDigit], exception, { missingDigit });
          }
        }
        const orientations = [
          [[cells[0], cells[1]], [cells[2], cells[3]]],
          [[cells[2], cells[3]], [cells[0], cells[1]]],
          [[cells[0], cells[2]], [cells[1], cells[3]]],
          [[cells[1], cells[3]], [cells[0], cells[2]]],
        ];
        for (const [floor, roof] of orientations) {
          if (!floor.every(cell => grid[cell]) || !roof.some(cell => grid[cell])) continue;
          if (floor.some(cell => original.has(cell)) || roof.some(cell => original.has(cell))) continue;
          const [aCell, bCell] = floor, [cCell, dCell] = roof;
          const a = grid[aCell], b = grid[bCell];
          if (!a || !b || a === b) continue;
          const checks = [[cCell, dCell, a, b], [dCell, cCell, b, a]];
          for (const [solvedCell, exception, extra, solvedDigit] of checks) {
            if (grid[solvedCell] !== solvedDigit || grid[exception]) continue;
            const values = candidates[exception];
            if (!values.includes(extra) || values.includes(solvedDigit)
              || !values.some(digit => digit !== a && digit !== b)) continue;
            add(cells, floor, roof, [extra, solvedDigit], exception, {
              solvedCell, solvedDigit, alternate: extra,
              statement: 'the alternate value would complete the two interchangeable completions',
            });
          }
        }
      }
    return { mode: 'Avoidable UR Type 1.1', results };
  }

  function* missingCandidateRoofs(cells, candidates, grid) {
    if (cells.some(cell => grid[cell]) || Object.values(core.getVariantSettings?.() || {}).some(Boolean)) return;
    const signs = [1, -1, -1, 1];
    for (let left = 0; left < 3; left += 1) for (let right = left + 1; right < 4; right += 1) {
      const roof = [cells[left], cells[right]];
      const anchors = cells.filter(cell => !roof.includes(cell));
      const pair = candidates[anchors[0]];
      if (pair.length !== 2 || candidates[anchors[1]].join() !== pair.join()) continue;
      const extras = roof.map(cell => candidates[cell].filter(digit => !pair.includes(digit)));
      if (extras.some(values => !values.length)) continue;
      const missing = roof.flatMap(cell => pair.filter(digit => !candidates[cell].includes(digit))
        .map(digit => ({ cell, digit })));
      if (!missing.length || ![1, -1].some(direction => cells.every((cell, index) =>
        candidates[cell].includes(pair[signs[index] === direction ? 0 : 1])))) continue;
      yield { roof, pair, extras, missing };
    }
  }

  function findAvoidableUniquenessType2And5(candidateGrid, grid = [], givens = [], options = {}) {
    const candidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const peerSets = Array.from({ length: 81 }, (_, cell) => new Set(core.peersOf(cell)));
    const results = [], seen = new Set();
    const add = (cells, floor, roof, digits, extra, missingCandidates = []) => {
      const [first, second] = roof;
      const eliminations = [...peerSets[first]].filter(cell => peerSets[second].has(cell)
        && !cells.includes(cell) && !grid[cell] && !original.has(cell)
        && candidates[cell].includes(extra)).map(cell => ({ cell, digit: extra }));
      if (!eliminations.length) return;
      const type = peerSets[first].has(second) ? 2 : 5;
      const key = JSON.stringify([cells, floor, roof, extra]);
      if (seen.has(key)) return;
      seen.add(key);
      results.push({
        tech: 'uniqueness-avoidable-type-' + type,
        classification: 'Avoidable Unique Rectangle Type ' + type + '.1',
        type: 'avoidable-' + type, cells: cells.slice(), floor, ceiling: roof,
        digits, extraDigit: extra, zCells: roof,
        proof: { sharedDigit: extra, ceiling: roof, missingCandidates },
        eliminations, support: cells.flatMap(cell => candidates[cell].map(digit => ({ cell, digit }))),
      });
    };
    const validRectangle = (r1, r2, c1, c2) => {
      const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
      const boxes = new Set(cells.map(cell => Math.floor(Math.floor(cell / 9) / 3) * 3 + Math.floor((cell % 9) / 3)));
      return boxes.size === 2 ? cells : null;
    };
    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = validRectangle(r1, r2, c1, c2);
        if (!cells || cells.some(cell => original.has(cell))) continue;
        for (const { roof, pair, extras, missing } of missingCandidateRoofs(cells, candidates, grid)) {
          if (extras.every(values => values.length === 1) && extras[0][0] === extras[1][0]) {
            add(cells, [], roof, pair, extras[0][0], missing);
          }
        }
        const orientations = [
          [[cells[0], cells[1]], [cells[2], cells[3]]],
          [[cells[2], cells[3]], [cells[0], cells[1]]],
          [[cells[0], cells[2]], [cells[1], cells[3]]],
          [[cells[1], cells[3]], [cells[0], cells[2]]],
        ];
        for (const [floor, roof] of orientations) {
          if (!floor.every(cell => grid[cell]) || roof.some(cell => grid[cell])) continue;
          const a = grid[floor[0]], b = grid[floor[1]];
          if (!a || !b || a === b) continue;
          for (const [cCell, dCell] of [[roof[0], roof[1]], [roof[1], roof[0]]]) {
            const cValues = candidates[cCell], dValues = candidates[dCell];
            const shared = [...new Set(cValues.filter(digit => dValues.includes(digit)))].filter(digit => digit !== a && digit !== b);
            if (cValues.length !== 2 || dValues.length !== 2 || shared.length !== 1) continue;
            const extra = shared[0];
            if (!cValues.includes(b) || !cValues.includes(extra) || !dValues.includes(a) || !dValues.includes(extra)) continue;
            add(cells, floor, [cCell, dCell], [a, b], extra);
          }
        }
      }
    return { mode: 'Avoidable UR Type 2 | 5', results };
  }

  function findAvoidableUniquenessType3(candidateGrid, grid = [], givens = [], options = {}) {
    const candidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [], seen = new Set();
    const combinations = (items, count, start = 0, chosen = [], output = []) => {
      if (chosen.length === count) { output.push(chosen.slice()); return output; }
      for (let index = start; index <= items.length - (count - chosen.length); index += 1)
        combinations(items, count, index + 1, [...chosen, items[index]], output);
      return output;
    };
    const addSubsets = (cells, floor, roof, digits, extras, missingCandidates = []) => {
      const [cCell, dCell] = roof;
      for (const unit of core.UNITS.filter(house => house.includes(cCell) && house.includes(dCell))) {
        const eligible = unit.filter(cell => !cells.includes(cell) && !grid[cell] && !original.has(cell) && candidates[cell].length
          && candidates[cell].every(digit => extras.includes(digit)));
        const subsetSize = extras.length - 1;
        if (eligible.length < subsetSize) continue;
        for (const subset of combinations(eligible, subsetSize)) {
          const chosen = new Set(subset);
          const eliminations = unit.filter(cell => !cells.includes(cell) && !chosen.has(cell) && !grid[cell] && !original.has(cell))
            .flatMap(cell => candidates[cell].filter(digit => extras.includes(digit)).map(digit => ({ cell, digit })));
          if (!eliminations.length) continue;
          const key = JSON.stringify([cells.slice().sort((u, v) => u - v), cCell, dCell, unit, digits, extras, eliminations]);
          if (seen.has(key)) continue;
          seen.add(key);
          results.push({
            tech: 'uniqueness-avoidable-type-3', classification: 'Avoidable Unique Rectangle Type 3.1', type: 'avoidable-3',
            cells: cells.slice(), floor, ceiling: roof, digits, plusCells: [cCell, dCell], plusDigits: extras,
            subsetCells: subset, subsetHouse: unit,
            proof: { statement: 'the ceiling extras form a pseudo-cell and a naked subset', cCell, dCell, missingCandidates },
            eliminations, support: [cCell, dCell, ...subset].flatMap(cell => candidates[cell].map(digit => ({ cell, digit }))),
          });
        }
      }
    };
    const validRectangle = (r1, r2, c1, c2) => {
      const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
      return new Set(cells.map(cell => Math.floor(Math.floor(cell / 9) / 3) * 3 + Math.floor((cell % 9) / 3))).size === 2 ? cells : null;
    };
    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = validRectangle(r1, r2, c1, c2);
        if (!cells || cells.some(cell => original.has(cell))) continue;
        for (const { roof, pair, extras, missing } of missingCandidateRoofs(cells, candidates, grid)) {
          const plusDigits = [...new Set(extras.flat())].sort((a, b) => a - b);
          if (plusDigits.length >= 2) addSubsets(cells, [], roof, pair, plusDigits, missing);
        }
        const orientations = [
          [[cells[0], cells[1]], [cells[2], cells[3]]],
          [[cells[2], cells[3]], [cells[0], cells[1]]],
          [[cells[0], cells[2]], [cells[1], cells[3]]],
          [[cells[1], cells[3]], [cells[0], cells[2]]],
        ];
        for (const [floor, roof] of orientations) {
          if (!floor.every(cell => grid[cell]) || roof.some(cell => grid[cell])) continue;
          const a = grid[floor[0]], b = grid[floor[1]];
          if (!a || !b || a === b) continue;
          for (const [cCell, dCell] of [[roof[0], roof[1]], [roof[1], roof[0]]]) {
            const cValues = candidates[cCell], dValues = candidates[dCell];
            if (!cValues.includes(b) || !dValues.includes(a) || cValues.includes(a) || dValues.includes(b)) continue;
            const x = cValues.filter(digit => digit !== b), y = dValues.filter(digit => digit !== a);
            const extras = [...new Set([...x, ...y])].sort((left, right) => left - right);
            if (extras.length < 2 || !x.length || !y.length) continue;
            addSubsets(cells, floor, [cCell, dCell], [a, b], extras);
          }
        }
      }
    return { mode: 'Avoidable UR Type 3', results };
  }

  // Restored candidates are evidence for the trade. Apply deductions only
  // to candidates that still exist on the actual board.
  function liveAvoidableEliminations(record, candidateGrid, grid, givens) {
    return (record.eliminations || []).filter(({ cell, digit }) =>
      !grid[cell] && !givens[cell] && candidateGrid?.[cell]?.includes(digit));
  }

  function restoreAvoidableRoof(virtual, floor, roof, grid) {
    for (let index = 0; index < roof.length; index += 1) {
      const cell = roof[index];
      const digit = grid[floor[index]];
      // Restore only the alternate seat blocked by the solved floor itself.
      if (!virtual[cell].includes(grid[floor[1 - index]])) return false;
      if (!virtual[cell].includes(digit)) {
        if (core.peersOf(cell).some(peer => !floor.includes(peer) && grid[peer] === digit)) return false;
        virtual[cell] = [...virtual[cell], digit].sort((a, b) => a - b);
      }
    }
    return true;
  }

  function findAvoidableUniquenessType3Als(candidateGrid, grid = [], givens = [], options = {}) {
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const results = [], seen = new Set();
    const matches = (left, right) => left.length === right.length && left.every(cell => right.includes(cell));
    const addForRectangle = (cells, floor, roof, a, b) => {
      if (cells.some(cell => original.has(cell))) return;
      const virtual = baseCandidates.map(values => values.slice());
      virtual[floor[0]] = [a, b]; virtual[floor[1]] = [a, b];
      if (['xy', 'chain'].includes(options.variant)
        && !restoreAvoidableRoof(virtual, floor, roof, grid)) return;
      const alsList = core.alsConstructor(virtual, { maxSizeDOF: 8, maxSizeFox: 8, searchLimit: true });
      const suffix = options.variant === 'xz' ? 'Xz' : options.variant === 'xy' ? 'Xy' : options.variant === 'chain' ? 'AlsChain' : '';
      const finder = suffix ? core['findUniquenessType3' + suffix] : core.findUniquenessType3;
      const report = finder(virtual, { alsList, maxResults: options.maxResults || 400 });
      for (const record of report.results || []) {
        if (!matches(record.cells || [], cells)) continue;
        const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
        if (!eliminations.length) continue;
        const key = JSON.stringify([record.cells.slice().sort((x, y) => x - y), record.alsCells, record.rccDigits, eliminations]);
        if (seen.has(key)) continue;
        seen.add(key);
        results.push({ ...record, eliminations,
          tech: 'uniqueness-avoidable-type-3-' + (options.variant || 'als'),
          classification: 'Avoidable Unique Rectangle Type 3.1' + (options.variant ? ' ALS-' + options.variant.toUpperCase() : ' - ALS'),
          type: 'avoidable-3-' + (options.variant || 'als'), avoidable: true,
          floor, ceiling: roof, originalCells: cells.slice(),
          proof: { statement: 'the partial construct is completed with the two interchangeable floor states', floor, roof },
        });
      }
    };
    const rectangle = (r1, r2, c1, c2) => {
      const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
      const boxes = new Set(cells.map(cell => Math.floor(Math.floor(cell / 9) / 3) * 3 + Math.floor((cell % 9) / 3)));
      return boxes.size === 2 ? cells : null;
    };
    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = rectangle(r1, r2, c1, c2);
        if (!cells || cells.some(cell => original.has(cell))) continue;
        const orientations = [
          [[cells[0], cells[1]], [cells[2], cells[3]]], [[cells[2], cells[3]], [cells[0], cells[1]]],
          [[cells[0], cells[2]], [cells[1], cells[3]]], [[cells[1], cells[3]], [cells[0], cells[2]]],
        ];
        for (const [floor, roof] of orientations) {
          if (!floor.every(cell => grid[cell]) || roof.some(cell => grid[cell])) continue;
          const a = grid[floor[0]], b = grid[floor[1]];
          if (a && b && a !== b) addForRectangle(cells, floor, roof, a, b);
        }
      }
    return { mode: 'Avoidable UR Type 3 ' + (options.variant ? options.variant.toUpperCase() : 'ALS'), results };
  }

  function findAvoidableUniquenessType4(candidateGrid, grid = [], givens = [], options = {}) {
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const results = [], seen = new Set();
    const rectangle = (r1, r2, c1, c2) => {
      const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
      return new Set(cells.map(cell => Math.floor(Math.floor(cell / 9) / 3) * 3 + Math.floor((cell % 9) / 3))).size === 2 ? cells : null;
    };
    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = rectangle(r1, r2, c1, c2);
        if (!cells || cells.some(cell => original.has(cell))) continue;
        for (const { roof, pair, missing } of missingCandidateRoofs(cells, baseCandidates, grid)) {
          if (missing.length !== 1) continue;
          const [{ cell: missingCell, digit: missingDigit }] = missing;
          const lockedDigit = pair.find(digit => digit !== missingDigit);
          const target = roof.find(cell => cell !== missingCell);
          const targetUnits = core.UNITS.flatMap((house, index) =>
            roof.every(cell => house.includes(cell)) && house.every(cell =>
              !grid[cell] || grid[cell] !== lockedDigit) && house.every(cell =>
              roof.includes(cell) || !baseCandidates[cell].includes(lockedDigit)) ? [index] : []);
          if (!targetUnits.length || !baseCandidates[target].includes(missingDigit)) continue;
          // If the target takes the missing digit, the sector lock seats
          // the other digit at the opposite roof and completes the trade.
          results.push({
            tech: 'uniqueness-avoidable-type-4',
            classification: 'Avoidable Unique Rectangle Type 4.1',
            type: 'avoidable-4', avoidable: true, cells: cells.slice(),
            floor: [], ceiling: roof, digits: pair, lockedDigit,
            targetCells: roof, targetUnit: targetUnits[0], targetUnits,
            proof: { missingCandidates: missing },
            eliminations: [{ cell: target, digit: missingDigit }],
            support: cells.flatMap(cell => pair.filter(digit => baseCandidates[cell].includes(digit))
              .map(digit => ({ cell, digit }))),
          });
        }
        const orientations = [
          [[cells[0], cells[1]], [cells[2], cells[3]]], [[cells[2], cells[3]], [cells[0], cells[1]]],
          [[cells[0], cells[2]], [cells[1], cells[3]]], [[cells[1], cells[3]], [cells[0], cells[2]]],
        ];
        for (const [floor, roof] of orientations) {
          if (!floor.every(cell => grid[cell]) || roof.some(cell => grid[cell])) continue;
          const a = grid[floor[0]], b = grid[floor[1]];
          if (!a || !b || a === b) continue;
          const virtual = baseCandidates.map(values => values.slice());
          virtual[floor[0]] = [a, b]; virtual[floor[1]] = [a, b];
          const report = core.findUniquenessType4(virtual, { maxResults: 400 });
          for (const record of report.results || []) {
            if (!record.cells || record.cells.length !== 4 || !record.cells.every(cell => cells.includes(cell))) continue;
            const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
            if (!eliminations.length) continue;
            const key = JSON.stringify([cells.slice().sort((x, y) => x - y), record.lockedDigit, eliminations]);
            if (seen.has(key)) continue;
            seen.add(key);
            results.push({ ...record, eliminations, tech: 'uniqueness-avoidable-type-4', classification: 'Avoidable Unique Rectangle Type 4.1',
              type: 'avoidable-4', avoidable: true, floor, ceiling: roof, originalCells: cells.slice(),
              proof: { statement: 'the partial construct preserves the sector lock', floor, roof } });
          }
        }
      }
    return { mode: 'Avoidable UR Type 4', results };
  }

  function findAvoidableUniquenessType6(candidateGrid, grid = [], givens = [], options = {}) {
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const baseCandidates = Array.from({ length: 81 }, (_, cell) => [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const results = [], seen = new Set();
    const rectangle = (r1, r2, c1, c2) => {
      const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
      return new Set(cells.map(cell => Math.floor(Math.floor(cell / 9) / 3) * 3 + Math.floor((cell % 9) / 3))).size === 2 ? cells : null;
    };
    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = rectangle(r1, r2, c1, c2);
        if (!cells || cells.some(cell => original.has(cell))) continue;
        for (const { roof, pair, missing } of missingCandidateRoofs(cells, baseCandidates, grid)) {
          const [first, second] = roof;
          if (first === cells[0] ? second !== cells[3] : first !== cells[1] || second !== cells[2]) continue;
          const lockedDigit = pair.find(digit => cells.every(cell => baseCandidates[cell].includes(digit)));
          if (lockedDigit == null) continue;
          const restricted = unit => core.UNITS[unit].every(cell =>
            grid[cell] !== lockedDigit && (cells.includes(cell) || !baseCandidates[cell].includes(lockedDigit)));
          const rows = [r1, r2], cols = [9 + c1, 9 + c2];
          const fish = [];
          if (rows.every(restricted)) fish.push({ bases: rows, covers: cols });
          if (cols.every(restricted)) fish.push({ bases: cols, covers: rows });
          if (!fish.length) continue;
          // Either roof taking the fish digit forces the other roof to
          // take it too, completing the one live orientation of the trade.
          results.push({
            tech: 'uniqueness-avoidable-type-6',
            classification: 'Avoidable Unique Rectangle Type 6.1',
            type: 'avoidable-6', avoidable: true, cells: cells.slice(),
            floor: [], ceiling: roof, digits: pair, lockedDigit,
            targetCells: roof, anchorCells: cells.filter(cell => !roof.includes(cell)),
            proof: { missingCandidates: missing, fish },
            eliminations: roof.map(cell => ({ cell, digit: lockedDigit })),
            support: cells.map(cell => ({ cell, digit: lockedDigit })),
          });
        }
        const orientations = [
          [[cells[0], cells[1]], [cells[2], cells[3]]], [[cells[2], cells[3]], [cells[0], cells[1]]],
          [[cells[0], cells[2]], [cells[1], cells[3]]], [[cells[1], cells[3]], [cells[0], cells[2]]],
        ];
        for (const [floor, roof] of orientations) {
          if (!floor.every(cell => grid[cell]) || roof.some(cell => grid[cell])) continue;
          const a = grid[floor[0]], b = grid[floor[1]];
          if (!a || !b || a === b) continue;
          const virtual = baseCandidates.map(values => values.slice());
          virtual[floor[0]] = [a, b]; virtual[floor[1]] = [a, b];
          const report = core.findUniquenessType6(virtual, { maxResults: 400 });
          for (const record of report.results || []) {
            if (!record.cells || record.cells.length !== 4 || !record.cells.every(cell => cells.includes(cell))) continue;
            const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
            if (!eliminations.length) continue;
            const key = JSON.stringify([cells.slice().sort((x, y) => x - y), record.lockedDigit, eliminations]);
            if (seen.has(key)) continue;
            seen.add(key);
            results.push({ ...record, eliminations, tech: 'uniqueness-avoidable-type-6', classification: 'Avoidable Unique Rectangle Type 6.1',
              type: 'avoidable-6', avoidable: true, floor, ceiling: roof, originalCells: cells.slice(),
              proof: { statement: 'the partial construct preserves the restricted-fish condition', floor, roof } });
          }
        }
      }
    return { mode: 'Avoidable UR Type 6', results };
  }

  function missingCandidateStrongLinkProof(cells, pair, candidates, grid) {
    const links = core.UNITS.flatMap((house, unit) => pair.flatMap(digit => {
      if (house.some(cell => grid[cell] === digit)) return [];
      const seats = house.filter(cell => !grid[cell] && candidates[cell].includes(digit));
      if (seats.length !== 2 || !seats.every(cell => cells.includes(cell))) return [];
      return [{ digit, unit, seats }];
    }));
    const eliminations = [], internalLinks = new Set();
    for (const cell of cells) for (const digit of pair) {
      if (!candidates[cell].includes(digit)) continue;
      const remaining = new Map(cells.map(corner => [corner, new Set(candidates[corner])]));
      remaining.set(cell, new Set([digit]));
      const used = new Set();
      let changed;
      do {
        changed = false;
        for (const [corner, values] of remaining) {
          if (values.size !== 1) continue;
          const [value] = values;
          for (const peer of core.peersOf(corner)) {
            if (remaining.get(peer)?.delete(value)) changed = true;
          }
        }
        for (const link of links) {
          const seats = link.seats.filter(seat => remaining.get(seat).has(link.digit));
          if (seats.length === 1 && remaining.get(seats[0]).size > 1) {
            remaining.set(seats[0], new Set([link.digit]));
            used.add(link);
            changed = true;
          }
        }
      } while (changed && [...remaining.values()].every(values => values.size));
      if (!used.size || ![1, -1].some(direction => cells.every((corner, index) => {
        const values = remaining.get(corner);
        const sign = index === 0 || index === 3 ? 1 : -1;
        return values.size === 1 && values.has(pair[sign === direction ? 0 : 1]);
      }))) continue;
      eliminations.push({ cell, digit });
      for (const link of used) internalLinks.add(link);
    }
    return { eliminations, internalLinks: [...internalLinks].map(({ digit, unit, seats }) => ({
      startingDigits: [digit], linkDigits: [digit], activeCells: [seats[0]],
      linkedCells: [seats[1]], originSector: [unit],
    })) };
  }

  function findAvoidableUniquenessType7(candidateGrid, grid = [], givens = [], options = {}) {
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const baseCandidates = Array.from({ length: 81 }, (_, cell) => [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const results = [], seen = new Set();
    const rectangle = (r1, r2, c1, c2) => {
      const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
      return new Set(cells.map(cell => Math.floor(Math.floor(cell / 9) / 3) * 3 + Math.floor((cell % 9) / 3))).size === 2 ? cells : null;
    };
    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = rectangle(r1, r2, c1, c2);
        if (!cells || cells.some(cell => original.has(cell))) continue;
        for (const { roof, pair, missing } of missingCandidateRoofs(cells, baseCandidates, grid)) {
          const { eliminations, internalLinks } = missingCandidateStrongLinkProof(cells, pair, baseCandidates, grid);
          if (!eliminations.length) continue;
          results.push({
            tech: 'uniqueness-avoidable-type-7', type: 'avoidable-7', avoidable: true,
            classification: 'Avoidable Unique Rectangle Type 7.1',
            cells: cells.slice(), floor: [], ceiling: roof, digits: pair, internalLinks,
            proof: { missingCandidates: missing }, eliminations,
          });
        }
        const orientations = [
          [[cells[0], cells[1]], [cells[2], cells[3]]], [[cells[2], cells[3]], [cells[0], cells[1]]],
          [[cells[0], cells[2]], [cells[1], cells[3]]], [[cells[1], cells[3]], [cells[0], cells[2]]],
        ];
        for (const [floor, roof] of orientations) {
          if (!floor.every(cell => grid[cell]) || roof.some(cell => grid[cell])) continue;
          const a = grid[floor[0]], b = grid[floor[1]];
          if (!a || !b || a === b) continue;
          const virtual = baseCandidates.map(values => values.slice());
          virtual[floor[0]] = [a, b]; virtual[floor[1]] = [a, b];
          const report = core.findUniquenessType7(virtual, { maxResults: 400 });
          for (const record of report.results || []) {
            if (!record.cells || record.cells.length !== 4 || !record.cells.every(cell => cells.includes(cell))) continue;
            const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
            if (!eliminations.length) continue;
            const key = JSON.stringify([cells.slice().sort((x, y) => x - y), record.internalLinks, eliminations]);
            if (seen.has(key)) continue;
            seen.add(key);
            results.push({ ...record, eliminations, tech: 'uniqueness-avoidable-type-7', classification: 'Avoidable Unique Rectangle Type 7.1',
              type: 'avoidable-7', avoidable: true, floor, ceiling: roof, originalCells: cells.slice(),
              proof: { statement: 'the partial construct preserves the internal strong-link proof', floor, roof } });
          }
        }
      }
    return { mode: 'Avoidable UR Type 7', results };
  }

  function findAvoidableUniquenessType8(candidateGrid, grid = [], givens = [], options = {}) {
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const baseCandidates = Array.from({ length: 81 }, (_, cell) => [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const results = [], seen = new Set();
    const digitLocations = Array.from({ length: 10 }, (_, digit) =>
      core.UNITS.map(house => house.some(cell => grid[cell] === digit || givens[cell] === digit)
        ? [] : house.filter(cell => !grid[cell] && !givens[cell] && baseCandidates[cell].includes(digit))));
    const branches = new Map();
    const depthLimit = Math.max(1, Math.min(8, Number(options.maxDepth) || 4));
    const rectangle = (r1, r2, c1, c2) => {
      const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
      return new Set(cells.map(cell => Math.floor(Math.floor(cell / 9) / 3) * 3 + Math.floor((cell % 9) / 3))).size === 2 ? cells : null;
    };
    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = rectangle(r1, r2, c1, c2);
        if (!cells || cells.some(cell => original.has(cell))) continue;
        for (const { roof, pair, extras, missing } of missingCandidateRoofs(cells, baseCandidates, grid)) {
          const [digit] = extras[0];
          if (!extras.every(values => values.length === 1 && values[0] === digit)) continue;
          const guardians = roof.map(cell => ({ cell, digit }));
          for (const [root, values] of baseCandidates.entries()) {
            if (cells.includes(root) || grid[root] || original.has(root)
              || values.length < 2 || !values.includes(digit)) continue;
            const peers = core.peersOf(root);
            if (roof.every(cell => peers.includes(cell))
              || peers.some(cell => grid[cell] === digit || givens[cell] === digit)) continue;
            const branchKey = root * 10 + digit;
            if (!branches.has(branchKey)) branches.set(branchKey,
              assumeGuardianOn(baseCandidates, digitLocations[digit], root, digit, depthLimit));
            const branch = branches.get(branchKey);
            if (!branch || !roof.every(cell => branch.off[cell])) continue;
            const forcing = guardianForcingRecord(branch, root, digit, guardians);
            if (!forcing.forcingPlacements.length) continue;
            results.push({
              ...forcing, tech: 'uniqueness-avoidable-type-8', type: 'avoidable-8', avoidable: true,
              classification: 'Avoidable Unique Rectangle Type 8.1',
              cells: cells.slice(), floor: [], ceiling: roof, digits: pair, guardianCells: roof,
              proof: { missingCandidates: missing },
              eliminations: [{ cell: root, digit }],
            });
          }
        }
        const orientations = [
          [[cells[0], cells[1]], [cells[2], cells[3]]], [[cells[2], cells[3]], [cells[0], cells[1]]],
          [[cells[0], cells[2]], [cells[1], cells[3]]], [[cells[1], cells[3]], [cells[0], cells[2]]],
        ];
        for (const [floor, roof] of orientations) {
          if (!floor.every(cell => grid[cell]) || roof.some(cell => grid[cell])) continue;
          const a = grid[floor[0]], b = grid[floor[1]];
          if (!a || !b || a === b) continue;
          const virtual = baseCandidates.map(values => values.slice());
          virtual[floor[0]] = [a, b]; virtual[floor[1]] = [a, b];
          const report = core.findUniquenessType8(virtual, { maxResults: 400 });
          for (const record of report.results || []) {
            if (!record.cells || record.cells.length !== 4 || !record.cells.every(cell => cells.includes(cell))) continue;
            const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
            if (!eliminations.length) continue;
            const key = JSON.stringify([cells.slice().sort((x, y) => x - y), record.guardDigits, record.guardianCells, eliminations]);
            if (seen.has(key)) continue;
            seen.add(key);
            results.push({ ...record, eliminations, tech: 'uniqueness-avoidable-type-8', classification: 'Avoidable Unique Rectangle Type 8.1',
              type: 'avoidable-8', avoidable: true, floor, ceiling: roof, originalCells: cells.slice(),
              proof: { statement: 'the partial construct preserves the external guardian proof', floor, roof } });
          }
        }
      }
    return { mode: 'Avoidable UR Type 8', results };
  }

  // Avoidable eUR Type 1: temporarily restore one solved, non-given cell as
  // a bivalve and reuse the verified extended Type 1 formation search.  The
  // restored value is only a partial-state assumption; original givens are
  // never admitted into the construct.
  function findAvoidableExtendedUniquenessType1(candidateGrid, grid = [], givens = [], options = {}) {
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [], seen = new Set();
    for (let cell = 0; cell < 81; cell += 1) {
      const value = grid[cell];
      if (!value || original.has(cell)) continue;
      for (let partner = 1; partner <= 9; partner += 1) {
        if (partner === value) continue;
        const virtual = baseCandidates.map(values => values.slice());
        virtual[cell] = [Math.min(value, partner), Math.max(value, partner)];
        const report = findExtendedUniquenessType1(virtual, options);
        for (const record of report.results || []) {
          if (!record.cells?.includes(cell) || record.cells.some(candidateCell => original.has(candidateCell))) continue;
          const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
          if (!eliminations.length) continue;
          const key = JSON.stringify([record.cells.slice().sort((a, b) => a - b), record.digits, record.exception, cell]);
          if (seen.has(key)) continue;
          seen.add(key);
          results.push({ ...record, eliminations,
            tech: 'uniqueness-avoidable-extended-type-1',
            classification: 'Avoidable Extended Unique Rectangle Type 1.1',
            type: 'avoidable-extended-1', avoidable: true,
            floor: [cell], originalCells: record.cells.slice(),
            proof: { statement: 'the solved non-given cell may be restored as a bivalve without changing the original givens',
              restoredCell: cell, restoredValue: value, restoredPair: virtual[cell] },
          });
        }
      }
    }
    return { mode: 'Avoidable eUR Type 1.1', results };
  }

  function findAvoidableUniquenessType9(candidateGrid, grid = [], givens = [], options = {}) {
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const results = [], seen = new Set();
    const live = baseCandidates.map((values, cell) => grid[cell] || givens[cell] ? [] : values);
    let guardianSearch;
    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
        if (new Set(cells.map(cell => Math.floor(Math.floor(cell / 9) / 3) * 3 + Math.floor((cell % 9) / 3))).size !== 2
          || cells.some(cell => original.has(cell))) continue;
        for (const { roof, pair, extras, missing } of missingCandidateRoofs(cells, live, grid)) {
          const digits = [...new Set(extras.flat())].sort((a, b) => a - b);
          if (digits.length !== 2) continue;
          const guardians = digits.map(digit => ({
            digit, cells: roof.filter((_, index) => extras[index].includes(digit)),
          }));
          guardianSearch ??= createGuardianAic(live, options);
          const proof = guardianSearch.analyze(cells, guardians);
          if (!proof) continue;
          const eliminations = liveAvoidableEliminations(proof, candidateGrid, grid, givens);
          if (!eliminations.length) continue;
          results.push({
            ...proof, eliminations, guardians, cells: cells.slice(), digits: pair,
            floor: [], ceiling: roof, avoidable: true,
            tech: 'uniqueness-avoidable-type-9', type: 'avoidable-9',
            classification: 'Avoidable Unique Rectangle Type 9.1',
            proof: { missingCandidates: missing },
          });
        }
        for (const [floor, roof] of [[[cells[0], cells[1]], [cells[2], cells[3]]], [[cells[2], cells[3]], [cells[0], cells[1]]],
          [[cells[0], cells[2]], [cells[1], cells[3]]], [[cells[1], cells[3]], [cells[0], cells[2]]]]) {
          if (!floor.every(cell => grid[cell]) || roof.some(cell => grid[cell])) continue;
          const [a, b] = floor.map(cell => grid[cell]);
          if (!a || !b || a === b) continue;
          const virtual = baseCandidates.map(values => values.slice());
          virtual[floor[0]] = [a, b]; virtual[floor[1]] = [a, b];
          if (!restoreAvoidableRoof(virtual, floor, roof, grid)) continue;
          const report = core.findUniquenessType9(virtual, { ...options, maxResults: 400 });
          for (const record of report.results || []) {
            if (record.cells?.length !== 4 || !record.cells.every(cell => cells.includes(cell))) continue;
            const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
            if (!eliminations.length) continue;
            const key = JSON.stringify([cells.slice().sort((x, y) => x - y), record.digits, eliminations]);
            if (seen.has(key) || !eliminations?.length) continue;
            seen.add(key);
            results.push({ ...record, eliminations, tech: 'uniqueness-avoidable-type-9', classification: 'Avoidable Unique Rectangle Type 9.1',
              type: 'avoidable-9', avoidable: true, floor, ceiling: roof, originalCells: cells.slice(),
              proof: { statement: 'the partial construct preserves the open-chain or guardian-ring proof', floor, roof } });
          }
        }
      }
    return { mode: 'Avoidable UR Type 9', results };
  }

  function findAvoidableExtendedUniquenessType2And5(candidateGrid, grid = [], givens = [], options = {}) {
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [], seen = new Set();
    for (let cell = 0; cell < 81; cell += 1) {
      const value = grid[cell];
      if (!value || original.has(cell)) continue;
      for (let partner = 1; partner <= 9; partner += 1) {
        if (partner === value) continue;
        const virtual = baseCandidates.map(values => values.slice());
        virtual[cell] = [Math.min(value, partner), Math.max(value, partner)];
        const report = findExtendedUniquenessType2And5(virtual, options);
        for (const record of report.results || []) {
          if (!record.cells?.includes(cell) || record.cells.some(candidateCell => original.has(candidateCell))) continue;
          const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
          if (!eliminations.length) continue;
          const key = JSON.stringify([record.cells.slice().sort((a, b) => a - b), record.type, record.digits, record.extraDigit, eliminations]);
          if (seen.has(key)) continue;
          seen.add(key);
          results.push({ ...record, eliminations,
            tech: 'uniqueness-avoidable-extended-type-' + record.type,
            classification: 'Avoidable Extended Unique Rectangle Type ' + record.type + '.1',
            type: 'avoidable-extended-' + record.type, avoidable: true,
            floor: [cell], originalCells: record.cells.slice(),
            proof: { statement: 'the partial construct preserves the extended shared-escape proof',
              restoredCell: cell, restoredValue: value, restoredPair: virtual[cell] },
          });
        }
      }
    }
    return { mode: 'Avoidable eUR Type 2 | 5', results };
  }

  function findAvoidableExtendedUniquenessType3Als(candidateGrid, grid = [], givens = [], options = {}) {
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [], seen = new Set();
    const variant = options.variant || 'als';
    const suffix = variant === 'xz' ? 'Xz' : variant === 'xy' ? 'Xy' : variant === 'chain' ? 'AlsChain' : '';
    const finderName = suffix ? 'findUniquenessType3' + suffix : 'findUniquenessType3';
    for (let cell = 0; cell < 81; cell += 1) {
      const value = grid[cell];
      if (!value || original.has(cell)) continue;
      for (let partner = 1; partner <= 9; partner += 1) {
        if (partner === value) continue;
        const virtual = baseCandidates.map(values => values.slice());
        virtual[cell] = [Math.min(value, partner), Math.max(value, partner)];
        const alsList = core.alsConstructor(virtual, { maxSizeDOF: 8, maxSizeFox: 8, searchLimit: true });
        const report = core[finderName](virtual, { ...options, alsList, extended: true, maxResults: options.maxResults || 300 });
        for (const record of report.results || []) {
          if (!record.cells?.includes(cell) || record.cells.some(candidateCell => original.has(candidateCell))) continue;
          const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
          if (!eliminations.length) continue;
          const key = JSON.stringify([record.cells.slice().sort((a, b) => a - b), record.alsCells, record.rccDigits, eliminations]);
          if (seen.has(key)) continue;
          seen.add(key);
          results.push({ ...record, eliminations,
            tech: 'uniqueness-avoidable-extended-type-3-' + variant,
            classification: 'Avoidable Extended Unique Rectangle Type 3.1' + (variant === 'als' ? ' - ALS' : ' ALS-' + variant.toUpperCase()),
            type: 'avoidable-extended-3-' + variant, avoidable: true,
            floor: [cell], originalCells: record.cells.slice(),
            proof: { statement: 'the partial extended construct preserves the ALS proof',
              restoredCell: cell, restoredValue: value, restoredPair: virtual[cell] },
          });
        }
      }
    }
    return { mode: 'Avoidable eUR Type 3 ' + (variant === 'als' ? 'ALS' : 'ALS-' + variant.toUpperCase()), results };
  }

  function findAvoidableExtendedUniquenessType4(candidateGrid, grid = [], givens = [], options = {}) {
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [], seen = new Set();
    for (let cell = 0; cell < 81; cell += 1) {
      const value = grid[cell];
      if (!value || original.has(cell)) continue;
      for (let partner = 1; partner <= 9; partner += 1) {
        if (partner === value) continue;
        const virtual = baseCandidates.map(values => values.slice());
        virtual[cell] = [Math.min(value, partner), Math.max(value, partner)];
        const report = findExtendedUniquenessType4(virtual, options);
        for (const record of report.results || []) {
          if (!record.cells?.includes(cell) || record.cells.some(candidateCell => original.has(candidateCell))) continue;
          const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
          if (!eliminations.length) continue;
          const key = JSON.stringify([record.cells.slice().sort((a, b) => a - b), record.lockedDigit, eliminations]);
          if (seen.has(key)) continue;
          seen.add(key);
          results.push({ ...record, eliminations,
            tech: 'uniqueness-avoidable-extended-type-4',
            classification: 'Avoidable Extended Unique Rectangle Type 4.1',
            type: 'avoidable-extended-4', avoidable: true,
            floor: [cell], originalCells: record.cells.slice(),
            proof: { statement: 'the partial extended construct preserves the sector-lock proof',
              restoredCell: cell, restoredValue: value, restoredPair: virtual[cell] },
          });
        }
      }
    }
    return { mode: 'Avoidable eUR Type 4', results };
  }

  function findAvoidableExtendedUniquenessType6(candidateGrid, grid = [], givens = [], options = {}) {
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [], seen = new Set();
    for (let cell = 0; cell < 81; cell += 1) {
      const value = grid[cell];
      if (!value || original.has(cell)) continue;
      for (let partner = 1; partner <= 9; partner += 1) {
        if (partner === value) continue;
        const virtual = baseCandidates.map(values => values.slice());
        virtual[cell] = [Math.min(value, partner), Math.max(value, partner)];
        const report = findExtendedUniquenessType6(virtual, options);
        for (const record of report.results || []) {
          if (!record.cells?.includes(cell) || record.cells.some(candidateCell => original.has(candidateCell))) continue;
          const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
          if (!eliminations.length) continue;
          const key = JSON.stringify([record.cells.slice().sort((a, b) => a - b), record.lockedDigit, eliminations]);
          if (seen.has(key)) continue;
          seen.add(key);
          results.push({ ...record, eliminations,
            tech: 'uniqueness-avoidable-extended-type-6',
            classification: 'Avoidable Extended Unique Rectangle Type 6.1',
            type: 'avoidable-extended-6', avoidable: true,
            floor: [cell], originalCells: record.cells.slice(),
            proof: { statement: 'the partial extended construct preserves the restricted-fish proof',
              restoredCell: cell, restoredValue: value, restoredPair: virtual[cell] },
          });
        }
      }
    }
    return { mode: 'Avoidable eUR Type 6', results };
  }

  function findAvoidableExtendedUniquenessType7(candidateGrid, grid = [], givens = [], options = {}) {
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [], seen = new Set();
    for (let cell = 0; cell < 81; cell += 1) {
      const value = grid[cell];
      if (!value || original.has(cell)) continue;
      for (let partner = 1; partner <= 9; partner += 1) {
        if (partner === value) continue;
        const virtual = baseCandidates.map(values => values.slice());
        virtual[cell] = [Math.min(value, partner), Math.max(value, partner)];
        const report = findExtendedUniquenessType7(virtual, options);
        for (const record of report.results || []) {
          if (!record.cells?.includes(cell) || record.cells.some(candidateCell => original.has(candidateCell))) continue;
          const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
          if (!eliminations.length) continue;
          const key = JSON.stringify([record.cells.slice().sort((a, b) => a - b), eliminations]);
          if (seen.has(key)) continue;
          seen.add(key);
          results.push({ ...record, eliminations, tech: 'uniqueness-avoidable-extended-type-7', classification: 'Avoidable Extended Unique Rectangle Type 7.1', type: 'avoidable-extended-7', avoidable: true, floor: [cell], originalCells: record.cells.slice(), proof: { statement: 'the partial extended construct preserves the internal strong-link proof', restoredCell: cell, restoredValue: value, restoredPair: virtual[cell] } });
        }
      }
    }
    return { mode: 'Avoidable eUR Type 7', results };
  }

  function findAvoidableExtendedUniquenessType8(candidateGrid, grid = [], givens = [], options = {}) {
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [], seen = new Set();
    for (let cell = 0; cell < 81; cell += 1) {
      const value = grid[cell];
      if (!value || original.has(cell)) continue;
      for (let partner = 1; partner <= 9; partner += 1) {
        if (partner === value) continue;
        const virtual = baseCandidates.map(values => values.slice());
        virtual[cell] = [Math.min(value, partner), Math.max(value, partner)];
        const report = findExtendedUniquenessType8(virtual, options);
        for (const record of report.results || []) {
          if (!record.cells?.includes(cell) || record.cells.some(candidateCell => original.has(candidateCell))) continue;
          const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
          if (!eliminations.length) continue;
          const key = JSON.stringify([record.cells.slice().sort((a, b) => a - b), eliminations]);
          if (seen.has(key)) continue;
          seen.add(key);
          results.push({ ...record, eliminations, tech: 'uniqueness-avoidable-extended-type-8', classification: 'Avoidable Extended Unique Rectangle Type 8.1', type: 'avoidable-extended-8', avoidable: true, floor: [cell], originalCells: record.cells.slice(), proof: { statement: 'the partial extended construct preserves the external-guardian proof', restoredCell: cell, restoredValue: value, restoredPair: virtual[cell] } });
        }
      }
    }
    return { mode: 'Avoidable eUR Type 8', results };
  }

  function findAvoidableExtendedUniquenessType9(candidateGrid, grid = [], givens = [], options = {}) {
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [], seen = new Set();
    for (let cell = 0; cell < 81; cell += 1) {
      const value = grid[cell];
      if (!value || original.has(cell)) continue;
      for (let partner = 1; partner <= 9; partner += 1) {
        if (partner === value) continue;
        const virtual = baseCandidates.map(values => values.slice());
        virtual[cell] = [Math.min(value, partner), Math.max(value, partner)];
        const report = findUniquenessType9(virtual, { ...options, extended: true });
        for (const record of report.results || []) {
          if (!record.cells?.includes(cell) || record.cells.some(candidateCell => original.has(candidateCell))) continue;
          const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
          if (!eliminations.length) continue;
          const key = JSON.stringify([record.cells.slice().sort((a, b) => a - b), eliminations]);
          if (seen.has(key)) continue;
          seen.add(key);
          results.push({ ...record, eliminations, tech: 'uniqueness-avoidable-extended-type-9', classification: 'Avoidable Extended Unique Rectangle Type 9.1', type: 'avoidable-extended-9', avoidable: true, floor: [cell], originalCells: record.cells.slice(), proof: { statement: 'the partial extended construct preserves the open-chain or guardian-ring proof', restoredCell: cell, restoredValue: value, restoredPair: virtual[cell] } });
        }
      }
    }
    return { mode: 'Avoidable eUR Type 9', results };
  }

  // Extended Type 1 uses a duplicated two-row trade.  For 2m cells, the
  // m columns carry m distinct bivalue edges, each repeated in both rows.
  // Those edges must form one cycle over the m base digits.  Five exact
  // bivalues plus one extra-candidate cell is the m=3 (six-cell) case.
  function countExtendedPairTemplates(cells, pairByCell) {
    const assigned = new Array(81).fill(0);
    let count = 0;
    const visit = index => {
      if (count > 2) return;
      if (index >= cells.length) {
        count += 1;
        return;
      }
      const cell = cells[index];
      for (const digit of pairByCell.get(cell)) {
        if (!core.canPlace(assigned, cell, digit)) continue;
        assigned[cell] = digit;
        visit(index + 1);
        assigned[cell] = 0;
      }
    };
    visit(0);
    return count;
  }

  function isExtendedType1Pattern(record, candidateGrid) {
    const cells = [...new Set(record.cells || [])];
    const baseDigits = [...new Set(record.digits || [])].sort((a, b) => a - b);
    const size = cells.length;
    const edgeCount = size / 2;
    if (!EXTENDED_TYPE1_TARGET_SIZES.has(size) || size % 2 !== 0
      || !EXTENDED_TYPE1_MAPPED_SIZES.has(size)
      || baseDigits.length !== edgeCount
      || !Number.isInteger(record.exception) || !cells.includes(record.exception)) return false;

    const rows = [...new Set(cells.map(cell => Math.floor(cell / 9)))];
    const cols = [...new Set(cells.map(cell => cell % 9))];
    if (!((rows.length === 2 && cols.length === edgeCount)
      || (rows.length === edgeCount && cols.length === 2))) return false;
    if (!cells.every(cell => rows.includes(Math.floor(cell / 9))
      && cols.includes(cell % 9))) return false;

    const pairByCell = new Map();
    for (const cell of cells) {
      const values = [...new Set(candidateGrid[cell] || [])].sort((a, b) => a - b);
      const pair = cell === record.exception && record.exceptionPair?.length === 2
        ? [...record.exceptionPair].sort((a, b) => a - b)
        : values.filter(digit => baseDigits.includes(digit));
      if (pair.length !== 2 || !pair.every(digit => values.includes(digit))) return false;
      if (cell !== record.exception && (values.length !== 2
        || pair.some((digit, index) => digit !== values[index]))) return false;
      if (cell === record.exception && values.length <= 2) return false;
      pairByCell.set(cell, pair);
    }

    const longAxis = rows.length === 2 ? rows : cols;
    const shortAxis = rows.length === 2 ? cols : rows;
    const edgeKeys = new Set();
    for (const line of longAxis) {
      const linePairs = cells.filter(cell => (rows.length === 2
        ? Math.floor(cell / 9) === line : cell % 9 === line))
        .map(cell => pairByCell.get(cell).join(','));
      if (new Set(linePairs).size !== edgeCount) return false;
      linePairs.forEach(key => edgeKeys.add(key));
    }
    if (edgeKeys.size !== edgeCount) return false;
    for (const line of shortAxis) {
      const linePairs = cells.filter(cell => (rows.length === 2
        ? cell % 9 === line : Math.floor(cell / 9) === line))
        .map(cell => pairByCell.get(cell).join(','));
      if (linePairs.length !== 2 || linePairs[0] !== linePairs[1]) return false;
    }

    const degree = new Map(baseDigits.map(digit => [digit, 0]));
    const adjacency = new Map(baseDigits.map(digit => [digit, new Set()]));
    for (const key of edgeKeys) {
      const [left, right] = key.split(',').map(Number);
      if (!degree.has(left) || !degree.has(right) || left === right) return false;
      degree.set(left, degree.get(left) + 1);
      degree.set(right, degree.get(right) + 1);
      adjacency.get(left).add(right);
      adjacency.get(right).add(left);
    }
    if ([...degree.values()].some(value => value !== 2)) return false;
    const reached = new Set();
    const queue = [baseDigits[0]];
    while (queue.length) {
      const digit = queue.shift();
      if (reached.has(digit)) continue;
      reached.add(digit);
      queue.push(...adjacency.get(digit));
    }
    if (reached.size !== baseDigits.length) return false;
    if (countExtendedPairTemplates(cells, pairByCell) !== 2) return false;

    const exceptionValues = candidateGrid[record.exception] || [];
    const exceptionPair = pairByCell.get(record.exception) || [];
    const extraDigits = exceptionValues.filter(digit => !exceptionPair.includes(digit));
    return extraDigits.length > 0
      && (record.extraDigits || extraDigits).every(digit => extraDigits.includes(digit))
      && (record.eliminations || []).every(item => item.cell === record.exception
        && baseDigits.includes(item.digit));
  }

  function verifyExtendedType1Isomorphism(record, candidateGrid) {
    for (const map of SPATIAL_GENERATORS) {
      const mappedCandidates = new Array(81);
      for (let cell = 0; cell < 81; cell += 1) mappedCandidates[map[cell]] = candidateGrid[cell];
      const mappedRecord = {
        ...record,
        cells: record.cells.map(cell => map[cell]),
        exception: map[record.exception],
        eliminations: (record.eliminations || []).map(item => ({ ...item, cell: map[item.cell] })),
      };
      if (!isExtendedType1Pattern(mappedRecord, mappedCandidates)) {
        return false;
      }
    }
    for (let digit = 1; digit < 9; digit += 1) {
      const mapDigit = value => value === digit ? digit + 1
        : value === digit + 1 ? digit : value;
      const mappedCandidates = candidateGrid.map(values => values.map(mapDigit).sort((a, b) => a - b));
      const mappedRecord = {
        ...record,
        digits: record.digits.map(mapDigit),
        exceptionPair: (record.exceptionPair || []).map(mapDigit),
        extraDigits: (record.extraDigits || []).map(mapDigit),
        eliminations: (record.eliminations || []).map(item => ({ ...item, digit: mapDigit(item.digit) })),
      };
      if (!isExtendedType1Pattern(mappedRecord, mappedCandidates)) {
        return false;
      }
    }
    return true;
  }

  function findExtendedUniquenessType1(candidateGrid, options = {}) {
    const candidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const variantSettings = core.getVariantSettings?.() || {};
    const unsupportedVariants = [
      'diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive',
    ].filter(name => variantSettings[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const results = [];
    const resultKeys = new Set();
    let checkedLayouts = 0;
    const units = classicUnits();
    const unitByCell = candidates.map((_, cell) =>
      units.flatMap((unit, index) => unit.includes(cell) ? [index] : []));
    for (const digits of extendedBaseDigitSets()) {
      const eligible = new Set(candidates.flatMap((values, cell) =>
        values.length >= 2 && values.filter(digit => digits.includes(digit)).length >= 2 ? [cell] : []));
      const exceptions = new Set([...eligible].filter(cell =>
        candidates[cell].some(digit => !digits.includes(digit))));
      for (const exception of exceptions) {
        const allowed = new Set([...eligible].filter(cell => cell === exception || !exceptions.has(cell)));
        visitVerifiedExtendedTrades({
          candidates, pair: digits, eligible: allowed, plusCellsForPair: new Set([exception]),
          units, unitByCell,
          onState() { checkedLayouts += 1; },
          accept(cells) {
            const key = `${digits.join(',')}:${cells.join(',')}:${exception}`;
            if (resultKeys.has(key)) return;
            resultKeys.add(key);
            const exceptionPair = candidates[exception].filter(digit => digits.includes(digit));
            results.push({
              tech: 'uniqueness-extended-type-1', classification: 'Extended Uniqueness Type 1',
              type: 'extended-1', size: cells.length, digits, cells, exception, exceptionPair,
              extraDigits: candidates[exception].filter(digit => !digits.includes(digit)),
              eliminations: exceptionPair.map(digit => ({ cell: exception, digit })),
            });
          },
        });
      }
    }
    for (const size of EXTENDED_TYPE1_MAPPED_SIZES) {
      const edgeCount = size / 2;
      for (let rowA = 0; rowA < 9; rowA += 1) {
        for (let rowB = rowA + 1; rowB < 9; rowB += 1) {
          const chooseColumns = (start, selected) => {
            if (selected.length === edgeCount) {
              const cells = selected.flatMap(col => [rowA * 9 + col, rowB * 9 + col]);
              checkedLayouts += 1;
              const exceptions = cells.filter(cell => candidates[cell].length > 2);
              if (exceptions.length !== 1) return;
              const exception = exceptions[0];
              const digits = new Set();
              let exceptionPair = null;
              for (const col of selected) {
                const top = candidates[rowA * 9 + col];
                const bottom = candidates[rowB * 9 + col];
                const topExact = top.length === 2;
                const bottomExact = bottom.length === 2;
                if (topExact === bottomExact) {
                  if (!topExact || top.join(',') !== bottom.join(',')) return;
                  top.forEach(digit => digits.add(digit));
                } else {
                  const exact = topExact ? top : bottom;
                  const extra = topExact ? bottom : top;
                  if (extra.filter(digit => exact.includes(digit)).length !== 2) return;
                  exact.forEach(digit => digits.add(digit));
                  exceptionPair = [...exact];
                }
              }
              const baseDigits = [...digits].sort((a, b) => a - b);
              if (!exceptionPair) return;
              const record = {
                tech: 'uniqueness-extended-type-1',
                classification: 'Extended Uniqueness Type 1',
                type: 'extended-1',
                size,
                digits: baseDigits,
                cells: [...cells].sort((a, b) => a - b),
                exception,
                exceptionPair,
                extraDigits: candidates[exception].filter(digit => !exceptionPair.includes(digit)),
                eliminations: exceptionPair
                  .map(digit => ({ cell: exception, digit })),
                scope: `two-row ${edgeCount}-column cycle trade`,
              };
              if (!record.extraDigits.length || !isExtendedType1Pattern(record, candidates)) return;
              const key = `${baseDigits.join(',')}:${record.cells.join(',')}:${exception}`;
              if (resultKeys.has(key)) return;
              if (!verifyExtendedType1Isomorphism(record, candidates)) {
                throw new Error('An Extended Type 1 unavoidable set failed the Sudoku-isomorphism invariant check.');
              }
              resultKeys.add(key);
              results.push(record);
              return;
            }
            for (let col = start; col <= 9 - (edgeCount - selected.length); col += 1) {
              chooseColumns(col + 1, [...selected, col]);
            }
          };
          chooseColumns(0, []);
        }
      }
    }
    return {
      results,
      stats: {
        checkedLayouts,
        targetSizes: [...EXTENDED_TYPE1_TARGET_SIZES],
        mappedSizes: [...EXTENDED_TYPE1_MAPPED_SIZES],
        unmappedSizes: [...EXTENDED_TYPE1_TARGET_SIZES]
          .filter(size => !EXTENDED_TYPE1_MAPPED_SIZES.has(size)),
        sizeCounts: Object.fromEntries([...EXTENDED_TYPE1_TARGET_SIZES]
          .map(size => [size, results.filter(record => record.size === size).length])),
        isomorphismGenerators: SPATIAL_GENERATORS.length + 8,
        transformChecks: results.length * (SPATIAL_GENERATORS.length + 8),
      },
    };
  }

  function type2PatternIsValid(record, candidateGrid, units) {
    if (!TYPE2_TARGET_SIZES.has(record.cells.length)
      || new Set(record.cells).size !== record.cells.length
      || record.zCells.length < 2
      || record.zCells.some(cell => !record.cells.includes(cell))) return false;
    const pair = record.digits;
    const pairSet = new Set(pair);
    const zCells = new Set(record.zCells);
    for (const cell of record.cells) {
      const values = candidateGrid[cell] || [];
      if (zCells.has(cell)) {
        if (values.length !== 3 || !pair.every(digit => values.includes(digit))
          || !values.includes(record.extraDigit)) return false;
      } else if (values.length !== 2 || !pair.every(digit => values.includes(digit))) {
        return false;
      }
    }
    if (pairSet.has(record.extraDigit)
      || !tradeIsBalanced(record.cells, record.signs, units)
      || !variantAssignmentIsLegal(record.cells, record.signs, pair)) return false;
    const commonPeers = new Set(core.peersOf(record.zCells[0]));
    for (const cell of record.zCells.slice(1)) {
      const peers = new Set(core.peersOf(cell));
      for (const peer of commonPeers) if (!peers.has(peer)) commonPeers.delete(peer);
    }
    return record.eliminations.length > 0 && record.eliminations.every(item =>
      commonPeers.has(item.cell)
      && item.digit === record.extraDigit
      && candidateGrid[item.cell]?.includes(item.digit));
  }

  function verifyType2IsomorphismInvariance(record, candidateGrid) {
    const units = classicUnits();
    for (const map of SPATIAL_GENERATORS) {
      const mappedCandidates = new Array(81);
      for (let cell = 0; cell < 81; cell += 1) mappedCandidates[map[cell]] = candidateGrid[cell];
      const mappedRecord = {
        ...record,
        cells: record.cells.map(cell => map[cell]),
        zCells: record.zCells.map(cell => map[cell]),
        eliminations: record.eliminations.map(item => ({ ...item, cell: map[item.cell] })),
      };
      if (!type2PatternIsValid(mappedRecord, mappedCandidates, units)) return false;
    }
    for (let digit = 1; digit < 9; digit += 1) {
      const mapDigit = value => value === digit ? digit + 1 : value === digit + 1 ? digit : value;
      const mappedCandidates = candidateGrid.map(values => values.map(mapDigit).sort((a, b) => a - b));
      const mappedRecord = {
        ...record,
        digits: record.digits.map(mapDigit),
        extraDigit: mapDigit(record.extraDigit),
        eliminations: record.eliminations.map(item => ({ ...item, digit: mapDigit(item.digit) })),
      };
      if (!type2PatternIsValid(mappedRecord, mappedCandidates, units)) return false;
    }
    return true;
  }

  function findUniquenessType2And5(candidateGrid, options = {}) {
    const candidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const variantSettings = core.getVariantSettings?.() || {};
    const unsupportedVariants = [
      'diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive',
    ].filter(name => variantSettings[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const units = classicUnits();
    const peerSets = Array.from({ length: 81 }, (_, cell) => new Set(core.peersOf(cell)));
    const unitByCell = new Map(Array.from({ length: 81 }, (_, cell) => [cell, []]));
    units.forEach((unit, unitIndex) => {
      for (const cell of unit) unitByCell.get(cell).push(unitIndex);
    });
    const results = [];
    const resultKeys = new Set();
    let states = 0;
    let checkedTrades = 0;

    for (let first = 1; first <= 9; first += 1) {
      for (let second = first + 1; second <= 9; second += 1) {
        const pair = [first, second];
        const exactPair = new Set(candidates.flatMap((values, cell) =>
          values.length === 2 && pair.every(digit => values.includes(digit)) ? [cell] : []));
        if (!exactPair.size) continue;

        for (let extraDigit = 1; extraDigit <= 9; extraDigit += 1) {
          if (pair.includes(extraDigit)) continue;
          const plusTwoCells = new Set(candidates.flatMap((values, cell) =>
            values.length === 3 && pair.every(digit => values.includes(digit))
              && values.includes(extraDigit) ? [cell] : []));
          if (plusTwoCells.size < 2) continue;
          const eligible = new Set([...exactPair, ...plusTwoCells]);
          const unitsInScope = units;

          const connectedCells = start => {
            const connected = new Set([start]);
            const queue = [start];
            for (let cursor = 0; cursor < queue.length; cursor += 1) {
              for (const unitIndex of unitByCell.get(queue[cursor])) {
                for (const cell of unitsInScope[unitIndex]) {
                  if (!eligible.has(cell) || connected.has(cell)) continue;
                  connected.add(cell);
                  queue.push(cell);
                }
              }
            }
            return [...connected];
          };

          for (const start of plusTwoCells) {
            const tradeCells = connectedCells(start);
            const selected = new Map([[start, 1]]);
            const balances = new Int8Array(units.length);
            for (const unitIndex of unitByCell.get(start)) balances[unitIndex] = 1;
            const seenStates = new Set();

            const recordTrade = () => {
              const cells = [...selected.keys()].sort((a, b) => a - b);
              if (!TYPE2_TARGET_SIZES.has(cells.length)) return;
              const zCells = cells.filter(cell => plusTwoCells.has(cell));
              if (zCells.length < 2 || zCells.length > 3) return;
              const signs = cells.map(cell => selected.get(cell));
              if (!variantAssignmentIsLegal(cells, signs, pair)) return;
              checkedTrades += 1;
              const selectedCells = new Set(cells);
              const forward = cells.map((cell, index) => `${cell}:${signs[index]}`).join(',');
              const reverse = cells.map((cell, index) => `${cell}:${-signs[index]}`).join(',');
              const canonicalSigns = forward < reverse ? forward : reverse;
              const addRecord = (type, eliminations) => {
                if (!eliminations.length) return;
                const key = `${type}:${first},${second},${extraDigit}:${cells.join(',')}:${canonicalSigns}`;
                if (resultKeys.has(key)) return;
                const record = {
                  tech: `uniqueness-type-${type}`,
                  classification: `Unique Rectangle Type ${type}`,
                  type,
                  size: cells.length,
                  digits: pair,
                  extraDigit,
                  cells,
                  signs,
                  zCells,
                  eliminations,
                };
                resultKeys.add(key);
                results.push(record);
              };

              if (zCells.length === 2
                && units.some(unit => zCells.every(cell => unit.includes(cell)))) {
                const type2Eliminations = commonExtraDigitEliminations(
                  candidates, cells, zCells, extraDigit, peerSets,
                );
                if (type2Eliminations.length) {
                  const record = {
                    tech: 'uniqueness-type-2', classification: 'Unique Rectangle Type 2',
                    type: 2, size: cells.length, digits: pair, extraDigit,
                    cells, signs, zCells, eliminations: type2Eliminations,
                  };
                  if (!verifyType2IsomorphismInvariance(record, candidates)) {
                    throw new Error('A Type 2 unavoidable set failed the Sudoku-isomorphism invariant check.');
                  }
                  addRecord(2, type2Eliminations);
                }
              }

              // Type 5 scales over the same balanced 4–18-cell pair trades.
              // For a four-cell UR, the classic diagonal/two-roof and
              // three-roof cases need one fewer roof peer: the remaining roof
              // is forced when the target takes z. For larger trades, require
              // the target to see every z-roof so its placement removes z
              // from the whole selected trade, leaving an exact pair trade.
              let requiredRoofPeers = null;
              if (cells.length === 4 && zCells.length === 2) {
                const diagonal = (zCells.includes(cells[0]) && zCells.includes(cells[3]))
                  || (zCells.includes(cells[1]) && zCells.includes(cells[2]));
                if (diagonal) requiredRoofPeers = 1;
              } else if (cells.length === 4 && zCells.length === 3) {
                requiredRoofPeers = 2;
              } else if (cells.length >= 6) {
                requiredRoofPeers = zCells.length;
              }
              if (requiredRoofPeers === null) return;

              const type5Eliminations = candidates.flatMap((values, cell) => {
                if (selectedCells.has(cell) || !values.includes(extraDigit)) return [];
                const peerSet = new Set(core.peersOf(cell));
                const seenRoofCells = zCells.reduce((count, roofCell) =>
                  count + Number(peerSet.has(roofCell)), 0);
                return seenRoofCells >= requiredRoofPeers
                  ? [{ cell, digit: extraDigit }]
                  : [];
              });
              addRecord(5, type5Eliminations);
            };

            const visit = () => {
              states += 1;
              if ((states & 8191) === 0) options.onProgress?.({ stage: 'type-2', states, results: results.length });
              const stateKey = [...selected.entries()].sort((a, b) => a[0] - b[0])
                .map(([cell, sign]) => `${cell}:${sign}`).join(',');
              if (seenStates.has(stateKey)) return;
              seenStates.add(stateKey);

              let chosenUnit = -1;
              let choices = null;
              for (let index = 0; index < balances.length; index += 1) {
                const balance = balances[index];
                if (!balance) continue;
                const neededSign = balance > 0 ? -1 : 1;
                const candidatesInUnit = tradeCells.filter(cell => !selected.has(cell)
                  && unitByCell.get(cell).includes(index));
                if (!candidatesInUnit.length) return;
                if (!choices || candidatesInUnit.length < choices.length) {
                  chosenUnit = index;
                  choices = candidatesInUnit.map(cell => [cell, neededSign]);
                }
              }
              if (chosenUnit === -1) {
                recordTrade();
                return;
              }
              if (selected.size >= 18) return;
              for (const [cell, sign] of choices) {
                selected.set(cell, sign);
                for (const unitIndex of unitByCell.get(cell)) balances[unitIndex] += sign;
                visit();
                for (const unitIndex of unitByCell.get(cell)) balances[unitIndex] -= sign;
                selected.delete(cell);
              }
            };
            visit();
          }
        }
      }
    }
    return { results, stats: { states, checkedTrades, targetSizes: [...TYPE2_TARGET_SIZES].sort((a, b) => a - b) } };
  }

  function filterUniquenessReport(candidateGrid, options, type) {
    const report = findUniquenessType2And5(candidateGrid, options);
    return { ...report, results: (report.results || []).filter(record => record.type === type) };
  }

  function findUniquenessType2(candidateGrid, options = {}) {
    return filterUniquenessReport(candidateGrid, options, 2);
  }

  function findUniquenessType5(candidateGrid, options = {}) {
    return filterUniquenessReport(candidateGrid, options, 5);
  }

  // With z removed, every legal filling must have an alternative that
  // preserves the same digit set in every row, column and box.
  function forcesExtendedTrade(cells, domains, unitByCell, unitCount) {
    const ordered = [...cells].sort((a, b) => domains[a].length - domains[b].length);
    const used = new Uint8Array(unitCount);
    const signatures = new Map();
    function visit(index) {
      const cell = ordered[index];
      if (cell === undefined) {
        const key = used.join('');
        signatures.set(key, Math.min(2, (signatures.get(key) || 0) + 1));
        return;
      }
      const houses = unitByCell[cell];
      for (const digit of domains[cell]) {
        if (houses.some(unit => used[unit] & digit)) continue;
        for (const unit of houses) used[unit] |= digit;
        visit(index + 1);
        for (const unit of houses) used[unit] ^= digit;
      }
    }
    visit(0);
    return signatures.size > 0 && [...signatures.values()].every(count => count === 2);
  }

  function walkExtendedTrades({ domains, units, unitByCell, isRoof, peerSets, start, targets, onState, accept,
    digitMask = 7, minCells = 6, maxCells = 27 }) {
    const left = new Uint8Array(units.length);
    const right = new Uint8Array(units.length);
    const selected = new Set();
    const eligible = units.map(unit => unit.filter(cell => domains[cell].length
      && (!isRoof[cell] || (cell > start && (!targets || targets.some(target => peerSets[target].has(cell)))))));

    function add(cell, x, y, usedDigits, remainingTargets) {
      if (remainingTargets && isRoof[cell]) {
        remainingTargets = remainingTargets.filter(target => peerSets[target].has(cell));
        if (!remainingTargets.length) return;
      }
      selected.add(cell);
      for (const unit of unitByCell[cell]) {
        left[unit] |= x;
        right[unit] |= y;
      }
      visit(usedDigits | x | y, remainingTargets);
      for (const unit of unitByCell[cell]) {
        left[unit] ^= x;
        right[unit] ^= y;
      }
      selected.delete(cell);
    }

    function visit(usedDigits, remainingTargets) {
      if (onState() === false) return;
      let choices = null;
      for (let unit = 0; unit < units.length; unit += 1) {
        const missing = left[unit] ^ right[unit];
        for (const digit of [1, 2, 4]) {
          if (!(missing & digit)) continue;
          if (selected.size === maxCells) return;
          const needsLeft = Boolean(right[unit] & digit);
          const moves = [];
          for (const cell of eligible[unit]) {
            if (selected.has(cell) || !domains[cell].includes(digit)) continue;
            for (const other of domains[cell]) {
              if (other === digit) continue;
              const x = needsLeft ? digit : other;
              const y = needsLeft ? other : digit;
              if (unitByCell[cell].some(house => (left[house] & x) || (right[house] & y))) continue;
              moves.push([cell, x, y]);
            }
          }
          if (!moves.length) return;
          if (!choices || moves.length < choices.length) choices = moves;
        }
      }
      if (choices) {
        for (const [cell, x, y] of choices) add(cell, x, y, usedDigits, remainingTargets);
        return;
      }
      if (selected.size < minCells || usedDigits !== digitMask) return;
      const cells = [...selected].sort((x, y) => x - y);
      accept(cells);
    }

    for (const x of domains[start]) {
      for (const y of domains[start]) {
        if (x < y) add(start, x, y, 0, targets);
      }
    }
  }

  function* extendedBaseDigitSets() {
    for (let a = 1; a <= 7; a += 1) {
      for (let b = a + 1; b <= 8; b += 1) {
        for (let c = b + 1; c <= 9; c += 1) yield [a, b, c];
      }
    }
  }

  function findExtendedUniquenessType2And5(candidateGrid, options = {}) {
    const variantSettings = core.getVariantSettings?.() || {};
    const unsupportedVariants = [
      'diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive',
    ].filter(name => variantSettings[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const candidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])]);
    const units = classicUnits();
    const unitByCell = candidates.map((_, cell) =>
      units.flatMap((unit, index) => unit.includes(cell) ? [index] : []));
    const peerSets = candidates.map((_, cell) => new Set(core.peersOf(cell)));
    const results = [];
    let states = 0;

    for (let a = 1; a <= 7; a += 1) {
      for (let b = a + 1; b <= 8; b += 1) {
        for (let c = b + 1; c <= 9; c += 1) {
          const digits = [a, b, c];
          for (let extraDigit = 1; extraDigit <= 9; extraDigit += 1) {
            if (digits.includes(extraDigit)) continue;
            const domains = candidates.map(values => {
              const base = values.filter(digit => digit !== extraDigit);
              if (base.length < 2 || !base.every(digit => digits.includes(digit))) return [];
              return base.map(digit => 1 << digits.indexOf(digit));
            });
            const isRoof = candidates.map(values => values.includes(extraDigit));
            const roofs = domains.flatMap((domain, cell) => domain.length && isRoof[cell] ? [cell] : []);
            if (roofs.length < 2 || !domains.some((domain, cell) => domain.length && !isRoof[cell])) continue;

            const checked = new Set();
            for (const start of roofs) {
              const targets = [...peerSets[start]].filter(cell => isRoof[cell]);
              if (!targets.some(target => roofs.some(cell => cell > start && peerSets[target].has(cell)))) continue;
              walkExtendedTrades({
                domains, units, unitByCell, isRoof, peerSets, start, targets,
                onState() {
                  states += 1;
                  if ((states & 8191) === 0) options.onProgress?.({
                    stage: 'extended-type-2-5', states, results: results.length,
                  });
                },
                accept(cells) {
                  const zCells = cells.filter(cell => isRoof[cell]);
                  if (zCells.length < 2 || zCells.length === cells.length) return;
                  const key = cells.join(',');
                  if (checked.has(key)) return;
                  checked.add(key);
                  const eliminations = commonExtraDigitEliminations(candidates, cells, zCells, extraDigit, peerSets);
                  if (!eliminations.length || !forcesExtendedTrade(cells, domains, unitByCell, units.length)) return;
                  const type = zCells.length === 2 && peerSets[zCells[0]].has(zCells[1]) ? 2 : 5;
                  results.push({
                    tech: 'uniqueness-extended-type-2-5',
                    classification: `Extended Unique Rectangle Type ${type}`,
                    type, extended: true, size: cells.length, cells, digits, extraDigit, zCells, eliminations,
                  });
                },
              });
            }
          }
        }
      }
    }
    return { results, stats: { states, targetSizes: [...EXTENDED_TYPE1_TARGET_SIZES] } };
  }

  function hasType3LocalAssignment(tradeCells, candidates, pair, alsCells,
    requiredDigit = null, requiredDigitCells = [], forbiddenAlsDigit = null,
    forcedAssignments = []) {
    const tradeSet = new Set(tradeCells);
    const requiredSet = new Set(requiredDigitCells);
    const forcedByCell = new Map(forcedAssignments.map(item => [item.cell, item.digit]));
    const peers = new Map(tradeCells.map(cell => [cell, new Set(core.peersOf(cell))]));
    const tradeOrder = [...tradeCells].sort((left, right) =>
      candidates[left].length - candidates[right].length
      || peers.get(right).size - peers.get(left).size);
    const assigned = new Map();

    const alsHasAssignment = () => {
      const domains = alsCells.map(cell => {
        const fixed = assigned.get(cell);
        let domain = fixed === undefined
          ? candidates[cell].filter(digit => !(digit === requiredDigit && requiredSet.has(cell)))
          : [fixed];
        if (forbiddenAlsDigit !== null) {
          domain = domain.filter(digit => digit !== forbiddenAlsDigit);
        }
        domain = domain.filter(digit => !tradeCells.some(other => other !== cell
          && peers.get(other).has(cell) && assigned.get(other) === digit));
        return { cell, domain };
      }).sort((left, right) => left.domain.length - right.domain.length);
      if (domains.some(entry => !entry.domain.length)) return false;
      const digitOwner = new Map();
      const augment = (index, visited) => {
        for (const digit of domains[index].domain) {
          if (visited.has(digit)) continue;
          visited.add(digit);
          if (!digitOwner.has(digit) || augment(digitOwner.get(digit), visited)) {
            digitOwner.set(digit, index);
            return true;
          }
        }
        return false;
      };
      for (let index = 0; index < domains.length; index += 1) {
        if (!augment(index, new Set())) return false;
      }
      return true;
    };

    const visit = (index, hasExtra) => {
      if (index === tradeOrder.length) return hasExtra && alsHasAssignment();
      const cell = tradeOrder[index];
      const domain = candidates[cell].filter(digit =>
        !(digit === requiredDigit && requiredSet.has(cell))
        && (!forcedByCell.has(cell) || forcedByCell.get(cell) === digit));
      for (const digit of domain) {
        if ([...peers.get(cell)].some(peer => assigned.get(peer) === digit)) continue;
        const nextHasExtra = hasExtra || (tradeSet.has(cell) && !pair.includes(digit));
        assigned.set(cell, digit);
        const canStillBreakTrade = nextHasExtra || tradeOrder.slice(index + 1).some(other =>
          candidates[other].some(value => !pair.includes(value)
            && !(value === requiredDigit && requiredSet.has(other))
            && ![...peers.get(other)].some(peer => assigned.get(peer) === value)));
        if (canStillBreakTrade && visit(index + 1, nextHasExtra)) {
          assigned.delete(cell);
          return true;
        }
        assigned.delete(cell);
      }
      return false;
    };
    return visit(0, false);
  }

  function visitVerifiedExtendedTrades({
    candidates, pair, eligible, plusCellsForPair, units, unitByCell, onState, accept,
  }) {
    const domains = candidates.map((values, cell) => eligible.has(cell)
      ? values.filter(digit => pair.includes(digit)).map(digit => 1 << pair.indexOf(digit)) : []);
    const isRoof = candidates.map((_, cell) => plusCellsForPair.has(cell));
    const checked = new Set();
    for (const start of plusCellsForPair) {
      walkExtendedTrades({
        domains, units, unitByCell, isRoof, start, onState,
        accept(cells) {
          const key = cells.join(',');
          if (checked.has(key)) return;
          checked.add(key);
          if (forcesExtendedTrade(cells, domains, unitByCell, units.length)) accept(cells);
        },
      });
    }
  }

  function findUniquenessType3(candidateGrid, options = {}) {
    const candidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const variantSettings = core.getVariantSettings?.() || {};
    const unsupportedVariants = [
      'diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive',
    ].filter(name => variantSettings[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const units = classicUnits();
    const alsList = options.alsList || core.alsConstructor(candidates, {
      maxSizeDOF: 8,
      maxSizeFox: 8,
      searchLimit: true,
    });
    const results = [];
    const seen = new Set();
    let balancedTradesChecked = 0;
    let localStatesChecked = 0;
    let tradeStatesVisited = 0;
    const unitByCell = new Map(Array.from({ length: 81 }, (_, cell) => [cell, []]));
    units.forEach((unit, unitIndex) => {
      for (const cell of unit) unitByCell.get(cell).push(unitIndex);
    });
    const extended = options.extended === true;
    const sizes = extended ? EXTENDED_TYPE1_TARGET_SIZES : TARGET_SIZES;
    const targetSizes = [...sizes];
    const extendedUnitsByCell = [...unitByCell.values()];
    const baseDigitSets = extended ? [...extendedBaseDigitSets()] : Array.from({ length: 8 }, (_, i) =>
      Array.from({ length: 8 - i }, (_, j) => [i + 1, i + j + 2])).flat();

    for (const als of alsList) {
      const sector = units[als.alsSector];
      const alsCells = als.alsAllCells || [];
      const alsDigits = [...new Set(als.alsDigits || [])].sort((a, b) => a - b);
      if (!sector || !alsCells.length || als.alsDOF !== 1 || !alsDigits.length) continue;
      const alsDigitSet = new Set(alsDigits);
      const alsLocationsByDigit = new Map(alsDigits.map(digit => [digit,
        alsCells.filter(cell => candidates[cell].includes(digit))]));

      for (const pair of baseDigitSets) {
        const eligible = new Set();
        const plusCellsForPair = new Set();
        for (let cell = 0; cell < 81; cell += 1) {
          const values = candidates[cell];
          const base = values.filter(digit => pair.includes(digit));
          if (base.length < 2 || (extended && alsCells.includes(cell))) continue;
          const extras = values.filter(digit => !pair.includes(digit));
          if (extras.length > alsDigits.length) continue;
          if (extras.length) {
            if (extras.some(digit => !alsDigitSet.has(digit))) continue;
            const peers = new Set(core.peersOf(cell));
            if (!extras.every(digit => (alsLocationsByDigit.get(digit) || []).length
              && alsLocationsByDigit.get(digit).every(alsCell => peers.has(alsCell)))) continue;
          }
          eligible.add(cell);
          if (extras.length) plusCellsForPair.add(cell);
        }
        if (plusCellsForPair.size < 1) continue;

        const recordTrade = (cells, signs) => {
          if (!sizes.has(cells.length)) return;
          // A Type 3 ALS is an auxiliary structure, separate from the
          // UR trade. Sharing even one cell invalidates that structure.
          if (cells.some(cell => alsCells.includes(cell))) return;
          if (!extended && !variantAssignmentIsLegal(cells, signs, pair)) return;
          const plusCells = cells.filter(cell => plusCellsForPair.has(cell));
          const plusDigits = [...new Set(plusCells.flatMap(cell =>
            candidates[cell].filter(digit => !pair.includes(digit))))].sort((a, b) => a - b);
          if (!plusDigits.length || plusDigits.some(digit => !alsDigitSet.has(digit))) return;

          balancedTradesChecked += 1;
          if (extended && !hasType3LocalAssignment(cells, candidates, pair, alsCells)) return;
          const eliminationsByCandidate = new Map();
          const eliminationSources = {};
          const alsLockedDigitSources = {};
          const triggeringDigits = [];
          const selectedCells = new Set([...cells, ...alsCells]);
          for (const digit of plusDigits) {
            const urLocations = plusCells.filter(cell => candidates[cell].includes(digit));
            const alsLocations = alsCells.filter(cell => candidates[cell].includes(digit));
            if (!urLocations.length || !alsLocations.length) continue;
            if (!urLocations.every(cell => alsLocations.every(alsCell =>
              core.peersOf(cell).includes(alsCell)))) continue;
            const locations = [...new Set([...urLocations, ...alsLocations])];
            localStatesChecked += 1;
            if (!hasType3LocalAssignment(cells, candidates, pair, alsCells)) continue;
            if (hasType3LocalAssignment(cells, candidates, pair, alsCells, digit, locations)) continue;

            // If forbidding this digit at its ALS locations leaves no
            // trade-breaking assignment, the digit is forced into the
            // ALS locations. It is then locked there and can be removed
            // from every cell that sees all of them.
            const forcedIntoAls = !hasType3LocalAssignment(
              cells, candidates, pair, alsCells, digit, alsLocations,
            );
            if (forcedIntoAls) alsLockedDigitSources[digit] = alsLocations;
            const appendPeerEliminations = sourceLocations => {
              if (!sourceLocations.length) return [];
              let peers = new Set(core.peersOf(sourceLocations[0]));
              for (const sourceCell of sourceLocations.slice(1)) {
                const sourcePeers = new Set(core.peersOf(sourceCell));
                for (const peer of peers) if (!sourcePeers.has(peer)) peers.delete(peer);
              }
              const eliminations = [...peers]
                .filter(cell => !selectedCells.has(cell) && candidates[cell].includes(digit))
                .map(cell => ({ cell, digit }));
              for (const elimination of eliminations) {
                eliminationsByCandidate.set(`${elimination.cell}:${elimination.digit}`, elimination);
              }
              return eliminations;
            };
            // Preserve the ordinary locked-source inference and add the
            // ALS-only peer trigger when the local assignment proves it.
            const eliminations = appendPeerEliminations(locations);
            const alsEliminations = forcedIntoAls
              ? appendPeerEliminations(alsLocations) : [];
            if (!eliminations.length && !alsEliminations.length) continue;
            triggeringDigits.push(digit);
            eliminationSources[digit] = locations;
          }

          // The UR extra set has n digits for an n-cell ALS.  A
          // trade-breaking UR assignment uses one of those digits, so
          // the remaining n ALS digits include the sole surplus ALS
          // digit.  It is therefore locked to its ALS locations as well.
          const plusDigitSet = new Set(plusDigits);
          const surplusAlsDigits = alsDigits.filter(digit => !plusDigitSet.has(digit));
          for (const digit of surplusAlsDigits) {
            const alsLocations = alsCells.filter(cell => candidates[cell].includes(digit));
            localStatesChecked += 1;
            const canBreakTradeWithoutSurplusDigit = hasType3LocalAssignment(
              cells, candidates, pair, alsCells, null, [], digit,
            );
            if (alsLocations.length && !canBreakTradeWithoutSurplusDigit) {
              alsLockedDigitSources[digit] = alsLocations;
              let lockedPeers = new Set(core.peersOf(alsLocations[0]));
              for (const alsCell of alsLocations.slice(1)) {
                const peers = new Set(core.peersOf(alsCell));
                for (const peer of lockedPeers) if (!peers.has(peer)) lockedPeers.delete(peer);
              }
              for (const cell of lockedPeers) {
                if (alsCells.includes(cell) || !candidates[cell].includes(digit)) continue;
                eliminationsByCandidate.set(`${cell}:${digit}`, { cell, digit });
              }
              eliminationSources[digit] = alsLocations;
            }
          }

          // If the UR has only one possible extra digit, that digit is
          // required to break the deadly pattern. When every UR source
          // for it sees every ALS copy, it is locked out of the ALS.
          if (plusDigits.length === 1) {
            const digit = plusDigits[0];
            const urLocations = plusCells.filter(cell => candidates[cell].includes(digit));
            const alsLocations = alsCells.filter(cell => candidates[cell].includes(digit));
            const allSourcesSeeAls = urLocations.length && alsLocations.length
              && urLocations.every(cell => {
                const peers = new Set(core.peersOf(cell));
                return alsLocations.every(alsCell => peers.has(alsCell));
              });
            if (allSourcesSeeAls && !hasType3LocalAssignment(
              cells, candidates, pair, alsCells, digit, urLocations,
            )) {
              alsLockedDigitSources[digit] = alsLocations;
              eliminationSources[digit] = [...new Set([...urLocations, ...alsLocations])];
              for (const cell of alsLocations) {
                eliminationsByCandidate.set(`${cell}:${digit}`, { cell, digit });
              }
            }
          }
          if (hasType3LocalAssignment(cells, candidates, pair, alsCells)) {
            for (const cell of cells) {
              for (const digit of candidates[cell]) {
                localStatesChecked += 1;
                if (hasType3LocalAssignment(cells, candidates, pair, alsCells,
                  null, [], null, [{ cell, digit }])) continue;
                eliminationsByCandidate.set(`${cell}:${digit}`, { cell, digit });
              }
            }
          }
          if (!eliminationsByCandidate.size) return;

          const tradeKey = extended ? cells.join(',') : cells.map((cell, index) => `${cell}:${signs[index]}`).join(',');
          const reverseKey = extended ? tradeKey : cells.map((cell, index) => `${cell}:${-signs[index]}`).join(',');
          const key = `${pair.join(',')}:${tradeKey < reverseKey ? tradeKey : reverseKey}:`
            + `${als.alsSector}:${alsCells.slice().sort((a, b) => a - b).join(',')}`;
          if (seen.has(key)) return;
          seen.add(key);
          const locations = [...new Set(Object.values(eliminationSources).flat())]
            .sort((left, right) => left - right);
          results.push({
            tech: extended ? 'uniqueness-extended-type-3' : 'uniqueness-type-3',
            classification: extended ? 'Extended Unique Rectangle Type 3' : 'Unique Rectangle Type 3',
            type: 3,
            size: cells.length,
            digits: pair,
            cells,
            ...(extended ? { extended: true } : { signs }),
            plusCells,
            plusDigits,
            alsCells: [...alsCells],
            alsDigits: [...alsDigits],
            alsExclusionDigits: surplusAlsDigits.filter(digit =>
              [...eliminationsByCandidate.values()].some(item => item.digit === digit)),
            alsRecord: {
              uniqueID: als.uniqueID,
              alsAllCells: [...alsCells],
              alsDigits: [...alsDigits],
            },
            alsSector: als.alsSector,
            extraDigit: triggeringDigits[0],
            extraDigits: triggeringDigits,
            locations,
            eliminationsByDigit: eliminationSources,
            alsLockedDigitSources,
            eliminations: [...eliminationsByCandidate.values()],
          });
        };

        if (extended) {
          visitVerifiedExtendedTrades({
            candidates, pair, eligible, plusCellsForPair, units, unitByCell: extendedUnitsByCell,
            onState() {
              tradeStatesVisited += 1;
              if ((tradeStatesVisited & 8191) === 0) options.onProgress?.({
                stage: 'extended-type-3', states: tradeStatesVisited, results: results.length,
              });
            },
            accept: recordTrade,
          });
          continue;
        }

        const connectedCells = start => {
          const connected = new Set([start]);
          const queue = [start];
          for (let cursor = 0; cursor < queue.length; cursor += 1) {
            for (const unitIndex of unitByCell.get(queue[cursor])) {
              for (const cell of units[unitIndex]) {
                if (!eligible.has(cell) || connected.has(cell)) continue;
                connected.add(cell);
                queue.push(cell);
              }
            }
          }
          return [...connected];
        };

        for (const start of plusCellsForPair) {
          const component = connectedCells(start);
          const selected = new Map([[start, 1]]);
          const balances = new Int8Array(units.length);
          for (const unitIndex of unitByCell.get(start)) balances[unitIndex] = 1;
          const visitedStates = new Set();

          const visit = () => {
            const stateKey = [...selected.entries()].sort((a, b) => a[0] - b[0])
              .map(([cell, sign]) => `${cell}:${sign}`).join(',');
            if (visitedStates.has(stateKey)) return;
            visitedStates.add(stateKey);
            tradeStatesVisited += 1;
            if ((tradeStatesVisited & 8191) === 0) {
              options.onProgress?.({ stage: 'type-3-trades', states: tradeStatesVisited,
                results: results.length, sizes: targetSizes });
            }

            let chosenUnit = -1;
            let choices = null;
            for (let index = 0; index < balances.length; index += 1) {
              const balance = balances[index];
              if (!balance) continue;
              const neededSign = balance > 0 ? -1 : 1;
              const candidatesInUnit = component.filter(cell => !selected.has(cell)
                && unitByCell.get(cell).includes(index));
              if (!candidatesInUnit.length) return;
              if (!choices || candidatesInUnit.length < choices.length) {
                chosenUnit = index;
                choices = candidatesInUnit.map(cell => [cell, neededSign]);
              }
            }
            if (chosenUnit === -1) {
              const cells = [...selected.keys()].sort((a, b) => a - b);
              recordTrade(cells, cells.map(cell => selected.get(cell)));
              return;
            }
            if (selected.size >= 18) return;
            for (const [cell, sign] of choices) {
              selected.set(cell, sign);
              for (const unitIndex of unitByCell.get(cell)) balances[unitIndex] += sign;
              visit();
              for (const unitIndex of unitByCell.get(cell)) balances[unitIndex] -= sign;
              selected.delete(cell);
            }
          };
          visit();
        }
      }
    }
    options.onProgress?.({ stage: 'type-3', states: localStatesChecked, results: results.length });
    return { results, stats: { states: tradeStatesVisited, balancedTradesChecked, localStatesChecked, targetSizes } };
  }

  function* restrictedFishCycles(candidates, onState) {
    // Each participating row and column has exactly two locations for the
    // digit. A connected cycle gives two disjoint alternating placements.
    for (let digit = 1; digit <= 9; digit += 1) {
      const rowCandidates = core.ROWS.map(row => row.filter(cell => candidates[cell].includes(digit)));
      for (let rowMask = 1; rowMask < (1 << 9); rowMask += 1) {
        onState();
        const rows = [];
        for (let row = 0; row < 9; row += 1) if (rowMask & (1 << row)) rows.push(row);
        const order = rows.length;
        if (order < 2 || order * 2 > 18 || !TARGET_SIZES.has(order * 2)) continue;
        if (rows.some(row => rowCandidates[row].length !== 2)) continue;
        const columns = [...new Set(rows.flatMap(row => rowCandidates[row].map(cell => cell % 9)))].sort((a, b) => a - b);
        if (columns.length !== order) continue;
        const columnSet = new Set(columns);
        if (columns.some(col => core.COLS[col].some(cell => candidates[cell].includes(digit)
          && !rows.includes((cell / 9) | 0)))) continue;
        const cells = rows.flatMap(row => rowCandidates[row]).sort((a, b) => a - b);
        if (cells.length !== order * 2) continue;
        const columnDegrees = new Map(columns.map(col => [col, 0]));
        for (const cell of cells) columnDegrees.set(cell % 9, columnDegrees.get(cell % 9) + 1);
        if (columns.some(col => columnDegrees.get(col) !== 2)) continue;

        const reachedRows = new Set([rows[0]]);
        const reachedCols = new Set();
        const queue = [{ axis: 'row', index: rows[0] }];
        for (let cursor = 0; cursor < queue.length; cursor += 1) {
          const item = queue[cursor];
          if (item.axis === 'row') {
            for (const cell of rowCandidates[item.index]) {
              const col = cell % 9;
              if (!reachedCols.has(col)) {
                reachedCols.add(col);
                queue.push({ axis: 'col', index: col });
              }
            }
          } else {
            for (const cell of core.COLS[item.index]) {
              const row = (cell / 9) | 0;
              if (rows.includes(row) && candidates[cell].includes(digit) && !reachedRows.has(row)) {
                reachedRows.add(row);
                queue.push({ axis: 'row', index: row });
              }
            }
          }
        }
        if (reachedRows.size !== order || reachedCols.size !== order) continue;

        const matchings = [];
        const chooseMatching = (index, usedColumns, selected) => {
          if (matchings.length > 2) return;
          if (index === rows.length) {
            if (usedColumns.size === order) matchings.push([...selected]);
            return;
          }
          for (const cell of rowCandidates[rows[index]]) {
            const col = cell % 9;
            if (!columnSet.has(col) || usedColumns.has(col)) continue;
            usedColumns.add(col);
            selected.push(cell);
            chooseMatching(index + 1, usedColumns, selected);
            selected.pop();
            usedColumns.delete(col);
          }
        };
        chooseMatching(0, new Set(), []);
        if (matchings.length !== 2) continue;
        const matchingSets = matchings.map(matching => new Set(matching));
        if (matchings[0].some(cell => matchingSets[1].has(cell))) continue;

        yield { digit, cells, matchingSets };
      }
    }
  }

  function findUniquenessType6(candidateGrid, options = {}) {
    const candidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const variantSettings = core.getVariantSettings?.() || {};
    const unsupportedVariants = [
      'diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive',
    ].filter(name => variantSettings[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const units = classicUnits();
    const results = [];
    const seen = new Set();
    let states = 0;
    const targetSizes = [...TARGET_SIZES].sort((a, b) => a - b);

    for (const { digit, cells, matchingSets } of restrictedFishCycles(candidates, () => { states += 1; })) {
    for (let otherDigit = 1; otherDigit <= 9; otherDigit += 1) {
      if (otherDigit === digit || !cells.every(cell => candidates[cell].includes(otherDigit))) continue;
      const pair = [Math.min(digit, otherDigit), Math.max(digit, otherDigit)];
      const surplusCells = cells.filter(cell => candidates[cell].some(value => !pair.includes(value)));
      if (!surplusCells.length) continue;
      const surplusSide = matchingSets.findIndex(matching => surplusCells.every(cell => matching.has(cell)));
      if (surplusSide < 0) continue;
      const targetCells = surplusCells;
      const anchorCells = cells.filter(cell => !matchingSets[surplusSide].has(cell));
      const signsByCell = new Map([
        ...[...matchingSets[surplusSide]].map(cell => [cell, 1]),
        ...[...matchingSets[1 - surplusSide]].map(cell => [cell, -1]),
      ]);
      const signs = cells.map(cell => signsByCell.get(cell));
      if (!tradeIsBalanced(cells, signs, units)
        || !variantAssignmentIsLegal(cells, signs, pair)) continue;
      const eliminations = targetCells.map(cell => ({ cell, digit }));
      const key = `${pair.join(',')}:${cells.join(',')}:${targetCells.join(',')}:${digit}`;
      if (seen.has(key)) continue;
      seen.add(key);
      results.push({
        tech: 'uniqueness-type-6',
        classification: 'Unique Rectangle Type 6',
        type: 6,
        size: cells.length,
        digits: pair,
        cells,
        signs,
        anchorCells,
        targetCells,
        lockedDigit: digit,
        excludedDigit: digit,
        variation: 'scaled row-column restricted fish',
        eliminations,
      });
    }
    }
    options.onProgress?.({ stage: 'type-6', states, results: results.length, sizes: targetSizes });
    return { results, stats: { states, targetSizes } };
  }

  function findExtendedUniquenessType6(candidateGrid, options = {}) {
    const variantSettings = core.getVariantSettings?.() || {};
    const unsupportedVariants = [
      'diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive',
    ].filter(name => variantSettings[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const candidates = Array.from({ length: 81 }, (_, cell) => [...new Set(candidateGrid?.[cell] || [])]);
    const units = classicUnits();
    const unitByCell = candidates.map((_, cell) =>
      units.flatMap((unit, index) => unit.includes(cell) ? [index] : []));
    const digitSets = [...extendedBaseDigitSets()];
    const targetSizes = [...EXTENDED_TYPE1_TARGET_SIZES];
    const results = [];
    const seen = new Set();
    let states = 0;
    const onState = () => {
      states += 1;
      if ((states & 8191) === 0) options.onProgress?.({
        stage: 'extended-type-6', states, results: results.length, sizes: targetSizes,
      });
    };

    for (const { digit, cells: fishCells, matchingSets } of restrictedFishCycles(candidates, onState)) {
      for (const digits of digitSets) {
        if (!digits.includes(digit)) continue;
        const hasExtra = candidates.map(values => values.some(value => !digits.includes(value)));
        const baseCells = candidates.flatMap((values, cell) =>
          values.length >= 2 && !hasExtra[cell] ? [cell] : []);
        if (baseCells.length < fishCells.length / 2) continue;
        const targetCells = fishCells.filter(cell => hasExtra[cell]);
        if (!targetCells.length || targetCells.some(cell =>
          candidates[cell].filter(value => digits.includes(value)).length < 2)) continue;
        const surplusSide = matchingSets.findIndex(matching => targetCells.every(cell => matching.has(cell)));
        if (surplusSide < 0) continue;

        // A target taking the fish digit forces that whole matching. This
        // occupies every surplus cell and leaves only the trade's base digits.
        const targetSet = new Set(targetCells);
        const eligible = new Set([...baseCells, ...targetCells]);
        visitVerifiedExtendedTrades({
          candidates, pair: digits, eligible, plusCellsForPair: targetSet, units, unitByCell, onState,
          accept(cells) {
            if (!fishCells.every(cell => cells.includes(cell))) return;
            const key = `${digits.join(',')}:${cells.join(',')}:${targetCells.join(',')}:${digit}`;
            if (seen.has(key)) return;
            seen.add(key);
            results.push({
              tech: 'uniqueness-extended-type-6', classification: 'Extended Unique Rectangle Type 6',
              type: 6, extended: true, size: cells.length, digits, cells,
              fishCells, targetCells, anchorCells: [...matchingSets[1 - surplusSide]],
              lockedDigit: digit, excludedDigit: digit,
              variation: 'scaled row-column restricted fish',
              eliminations: targetCells.map(cell => ({ cell, digit })),
            });
          },
        });
      }
    }
    options.onProgress?.({ stage: 'extended-type-6', states, results: results.length, sizes: targetSizes });
    return { results, stats: { states, targetSizes } };
  }

  function findUniquenessType7(candidateGrid, options = {}) {
    const extended = options.extended === true;
    const stage = extended ? 'extended-type-7' : 'type-7';
    const candidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const variantSettings = core.getVariantSettings?.() || {};
    const unsupportedVariants = [
      'diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive',
    ].filter(name => variantSettings[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };
    if (typeof core.buildStrongLinks !== 'function') {
      throw new Error('The strong-link builder is unavailable for Hidden Unique Rectangle search.');
    }

    const units = classicUnits();
    const peerSets = Array.from({ length: 81 }, (_, cell) => new Set(core.peersOf(cell)));
    const unitByCell = new Map(Array.from({ length: 81 }, (_, cell) => [cell, []]));
    units.forEach((unit, unitIndex) => {
      for (const cell of unit) unitByCell.get(cell).push(unitIndex);
    });
    const strongLinkSet = core.buildStrongLinks(candidates, { strongLinkTypes: [0, 1, 2, 3, 4] });
    const strongLinks = strongLinkSet.slice(0, 4).flat();
    const bivalveLinks = strongLinkSet[4];
    const linksByDigit = new Map();
    for (const link of strongLinks) {
      const digit = Number(link.startingDigits?.[0] ?? link.linkDigits?.[0]);
      if (!Number.isInteger(digit) || digit < 1 || digit > 9) continue;
      if (!linksByDigit.has(digit)) linksByDigit.set(digit, []);
      linksByDigit.get(digit).push(link);
    }

    const results = [];
    const seenTrades = new Set();
    let states = 0;
    let checkedTrades = 0;
    let propagationStates = 0;
    const targetSizes = [...(extended ? EXTENDED_TYPE1_TARGET_SIZES : TARGET_SIZES)];

    const forceTradePattern = (cells, pair, signs, internalLinks, startCell, startDigit) => {
      const tradeSet = new Set(cells);
      const status = new Map();
      const keyOf = (cell, digit) => `${cell}:${digit}`;
      let contradiction = false;
      let changed = false;
      const setFalse = (cell, digit) => {
        const key = keyOf(cell, digit);
        if (status.get(key) === 1) { contradiction = true; return false; }
        if (status.get(key) === -1) return false;
        status.set(key, -1);
        changed = true;
        return true;
      };
      const setTrue = (cell, digit) => {
        if (!tradeSet.has(cell) || !candidates[cell].includes(digit)) {
          contradiction = true;
          return;
        }
        const key = keyOf(cell, digit);
        if (status.get(key) === -1) { contradiction = true; return; }
        if (status.get(key) === 1) return;
        status.set(key, 1);
        changed = true;
        for (const otherDigit of candidates[cell]) {
          if (otherDigit !== digit) setFalse(cell, otherDigit);
        }
        for (const peer of cells) {
          if (peer !== cell && peerSets[cell].has(peer)
            && candidates[peer].includes(digit)) setFalse(peer, digit);
        }
      };

      const linksUsed = new Set();
      setTrue(startCell, startDigit);
      let keepGoing = !contradiction;
      while (keepGoing && !contradiction) {
        changed = false;
        for (const cell of cells) {
          const remaining = candidates[cell].filter(digit => status.get(keyOf(cell, digit)) !== -1);
          if (!remaining.length) { contradiction = true; break; }
          if (remaining.length === 1) setTrue(cell, remaining[0]);
        }
        if (contradiction) break;

        for (const link of internalLinks) {
          const digit = Number(link.startingDigits?.[0] ?? link.linkDigits?.[0]);
          // A strong-link gate guarantees one placement in the union of its
          // endpoint groups. Groups can overlap (notably ERI at its I cell),
          // so applying XOR to the two groups separately would reject a
          // placement in that shared cell. Cell-level peer constraints
          // already enforce at-most-one; propagate the exhaustive union.
          const linkCells = [...new Set([...(link.activeCells || []), ...(link.linkedCells || [])])]
            .filter(cell => candidates[cell].includes(digit));
          const trueCells = linkCells.filter(cell => status.get(keyOf(cell, digit)) === 1);
          const unresolved = linkCells.filter(cell => status.get(keyOf(cell, digit)) == null);
          if (trueCells.length > 1 || (!trueCells.length && !unresolved.length)) {
            contradiction = true;
            break;
          }
          if (!trueCells.length && unresolved.length === 1) {
            setTrue(unresolved[0], digit);
            linksUsed.add(link.id);
          }
          if (contradiction) break;
        }
        keepGoing = changed;
      }
      if (contradiction) return null;

      const assignment = cells.map(cell => {
        const selected = pair.filter(digit => status.get(keyOf(cell, digit)) === 1);
        return selected.length === 1 ? selected[0] : null;
      });
      if (assignment.some(digit => digit == null)) return null;
      if (!signs) return [...linksUsed];
      const matchesSign = multiplier => cells.every((_, index) =>
        assignment[index] === pair[signs[index] * multiplier > 0 ? 0 : 1]);
      if (!matchesSign(1) && !matchesSign(-1)) return null;
      return [...linksUsed];
    };

    const recordTrade = (cells, pair, signs, pairLinks) => {
      if (!targetSizes.includes(cells.length)) return;
      if (!cells.some(cell => candidates[cell].some(digit => !pair.includes(digit)))) return;
      if (signs && !variantAssignmentIsLegal(cells, signs, pair)) return;
      const selectedCells = new Set(cells);
      const internalLinks = pairLinks.filter(link => {
        const left = link.activeCells || [];
        const right = link.linkedCells || [];
        return left.length && right.length
          && [...left, ...right].every(cell => selectedCells.has(cell));
      });
      if (!internalLinks.length) return;
      checkedTrades += 1;
      const forward = signs ? cells.map((cell, index) => `${cell}:${signs[index]}`).join(',') : '';
      const reverse = signs ? cells.map((cell, index) => `${cell}:${-signs[index]}`).join(',') : '';
      const canonicalSigns = forward < reverse ? forward : reverse;
      const tradeKey = `${pair.join(',')}:${cells.join(',')}:${canonicalSigns}`;
      if (seenTrades.has(tradeKey)) return;
      const eliminations = new Map();
      const usedLinkIds = new Set();
      for (const cell of cells) {
        for (const digit of pair) {
          if (!candidates[cell].includes(digit)) continue;
          propagationStates += 1;
          const used = forceTradePattern(cells, pair, signs, internalLinks, cell, digit);
          if (!used) continue;
          eliminations.set(`${cell}:${digit}`, { cell, digit });
          for (const id of used) usedLinkIds.add(id);
        }
      }
      if (!eliminations.size) return;
      seenTrades.add(tradeKey);
      const linksUsed = internalLinks.filter(link => usedLinkIds.has(link.id));
      const tradeBivalves = bivalveLinks.filter(link => selectedCells.has(link.activeCells[0]));
      const internalRings = tradeBivalves.length && typeof core.findAicChains === 'function'
        ? core.findAicChains(candidates, {
          strongLinkTypes: [0, 4],
          strongLinkSet: [
            internalLinks.filter(link => Number(link.linkType) === 0), [], [], [], tradeBivalves,
          ],
          includeAls: false,
          minDepth: 2,
          maxDepth: 3,
        }).chains.filter(chain => chain.isRing
          && chain.steps.some(step => Number(step.linkType) === 4)
          && chain.steps.some(step => Number(step.linkType) === 0))
        : [];
      const contributingRings = [];
      for (const ring of internalRings) {
        if (!ring.eliminations.some(({ cell, digit }) => !eliminations.has(`${cell}:${digit}`))) continue;
        contributingRings.push(ring);
        for (const item of ring.eliminations) {
          eliminations.set(`${item.cell}:${item.digit}`, item);
        }
      }
      results.push({
        tech: extended ? 'uniqueness-extended-type-7' : 'uniqueness-type-7',
        classification: extended ? 'Hidden Extended Unique Rectangle' : 'Hidden Unique Rectangle',
        type: 7,
        size: cells.length,
        digits: pair,
        cells,
        bivalueCells: cells.filter(cell => candidates[cell].length === 2),
        ...(extended ? { extended: true } : { signs }),
        internalLinks: linksUsed,
        internalRings: contributingRings,
        eliminations: [...eliminations.values()],
      });
    };

    if (extended) {
      const housesByCell = [...unitByCell.values()];
      const isRoof = candidates.map(() => false);
      const onState = () => {
        states += 1;
        if ((states & 8191) === 0) options.onProgress?.({
          stage, states, results: results.length, checkedTrades, propagationStates, sizes: targetSizes,
        });
      };
      for (const digits of extendedBaseDigitSets()) {
        const domains = candidates.map(values => {
          const base = values.filter(digit => digits.includes(digit));
          return base.length < 2 ? [] : base.map(digit => 1 << digits.indexOf(digit));
        });
        if (!candidates.some((values, cell) => domains[cell].length
          && values.length > domains[cell].length)) continue;
        const links = digits.flatMap(digit => linksByDigit.get(digit) || []);
        const seeds = new Map();
        for (const link of links) {
          const left = link.activeCells || [];
          const right = link.linkedCells || [];
          if (Number(link.linkType) !== 0 || left.length !== 1 || right.length !== 1) continue;
          const [start, partner] = [left[0], right[0]].sort((a, b) => a - b);
          if (start === partner || !domains[start].length || !domains[partner].length) continue;
          if (!seeds.has(start)) seeds.set(start, new Set());
          seeds.get(start).add(partner);
        }

        const checked = new Set();
        for (const [start, partners] of seeds) {
          walkExtendedTrades({
            domains, units, unitByCell: housesByCell, isRoof, start, onState,
            accept(cells) {
              if (!cells.some(cell => partners.has(cell))) return;
              if (!cells.some(cell => candidates[cell].length > domains[cell].length)) return;
              const key = cells.join(',');
              if (checked.has(key)) return;
              checked.add(key);
              if (!forcesExtendedTrade(cells, domains, housesByCell, units.length)) return;
              recordTrade(cells, digits, null, links);
            },
          });
        }
      }
      options.onProgress?.({ stage, states, results: results.length,
        checkedTrades, propagationStates, sizes: targetSizes });
      return { results, stats: { states, checkedTrades, propagationStates, targetSizes } };
    }

    for (let first = 1; first <= 8; first += 1) {
      for (let second = first + 1; second <= 9; second += 1) {
        const pair = [first, second];
        const visitedStates = new Set();
        const eligible = new Set(candidates.flatMap((values, cell) =>
          pair.every(digit => values.includes(digit)) ? [cell] : []));
        const connectedCells = start => {
          const connected = new Set([start]);
          const queue = [start];
          for (let cursor = 0; cursor < queue.length; cursor += 1) {
            for (const unitIndex of unitByCell.get(queue[cursor])) {
              for (const cell of units[unitIndex]) {
                if (!eligible.has(cell) || connected.has(cell)) continue;
                connected.add(cell);
                queue.push(cell);
              }
            }
          }
          return [...connected];
        };

        const pairLinks = [...new Map([...(linksByDigit.get(first) || []), ...(linksByDigit.get(second) || [])]
          .map(link => [link.id, link])).values()];
        const seedLinks = pairLinks.filter(link => Number(link.linkType) === 0
          && (link.activeCells || []).length === 1 && (link.linkedCells || []).length === 1
          && eligible.has(link.activeCells[0]) && eligible.has(link.linkedCells[0]));
        if (!seedLinks.length) continue;
        for (const seedLink of seedLinks) {
          const digit = Number(seedLink.startingDigits?.[0] ?? seedLink.linkDigits?.[0]);
          const activeCell = seedLink.activeCells[0];
          const linkedCell = seedLink.linkedCells[0];
          const activeSign = digit === first ? 1 : -1;
          const selected = new Map([[activeCell, activeSign], [linkedCell, -activeSign]]);
          if (selected.size !== 2) continue;
          const component = connectedCells(activeCell);
          if (!component.includes(linkedCell)) continue;
          const balances = new Int8Array(units.length);
          for (const [cell, sign] of selected) {
            for (const unitIndex of unitByCell.get(cell)) balances[unitIndex] += sign;
          }
          const visit = () => {
            states += 1;
            if ((states & 8191) === 0) options.onProgress?.({
              stage: 'type-7-trades', states, results: results.length,
              checkedTrades, propagationStates, sizes: targetSizes,
            });
            const entries = [...selected.entries()].sort((a, b) => a[0] - b[0]);
            const forward = entries.map(([cell, sign]) => `${cell}:${sign}`).join(',');
            const reverse = entries.map(([cell, sign]) => `${cell}:${-sign}`).join(',');
            const stateKey = forward < reverse ? forward : reverse;
            if (visitedStates.has(stateKey)) return;
            visitedStates.add(stateKey);
            let chosenUnit = -1;
            let choices = null;
            for (let index = 0; index < balances.length; index += 1) {
              const balance = balances[index];
              if (!balance) continue;
              const neededSign = balance > 0 ? -1 : 1;
              const candidatesInUnit = component.filter(cell => !selected.has(cell)
                && unitByCell.get(cell).includes(index));
              if (!candidatesInUnit.length) return;
              if (!choices || candidatesInUnit.length < choices.length) {
                chosenUnit = index;
                choices = candidatesInUnit.map(cell => [cell, neededSign]);
              }
            }
            if (chosenUnit === -1) {
              const cells = [...selected.keys()].sort((a, b) => a - b);
              recordTrade(cells, pair, cells.map(cell => selected.get(cell)), pairLinks);
              return;
            }
            if (selected.size >= 18) return;
            for (const [cell, sign] of choices) {
              selected.set(cell, sign);
              for (const unitIndex of unitByCell.get(cell)) balances[unitIndex] += sign;
              visit();
              for (const unitIndex of unitByCell.get(cell)) balances[unitIndex] -= sign;
              selected.delete(cell);
            }
          };
          visit();
        }
      }
    }
    options.onProgress?.({ stage: 'type-7', states, results: results.length,
      checkedTrades, propagationStates, sizes: targetSizes });
    return { results, stats: { states, checkedTrades, propagationStates, targetSizes } };
  }

  // External Unique Rectangle (Type 8).
  // An external ON assumption can force a balanced two-digit trade.
  // Each touched unit must contain the same digits after the trade is swapped.
  function assumeGuardianOn(candidates, locations, root, digit, depthLimit, keepPrefix = false) {
    const off = new Int8Array(81);
    const on = new Int8Array(81);
    const offBy = new Int16Array(81).fill(-1);
    const placements = [];
    const queue = [[root, 1]];
    const finish = contradiction => contradiction && !keepPrefix ? null : {
      off, on, offBy, placements, contradiction,
      locations: locations.map(cells => cells.filter(cell => !off[cell])),
    };
    on[root] = 1;
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      const [cell, depth] = queue[cursor];
      const peers = core.peersOf(cell);
      if (peers.some(peer => on[peer])) return finish(true);
      for (const peer of peers) {
        if (candidates[peer].includes(digit) && !off[peer]) {
          off[peer] = 1;
          offBy[peer] = cell;
        }
      }
      for (const [sector, original] of locations.entries()) {
        if (!original.length) continue;
        const remaining = original.filter(cell => !off[cell]);
        if (!remaining.length) return finish(true);
        // Only propagate singles newly forced by the assumption.
        if (depth >= depthLimit || original.length < 2 || remaining.length !== 1) continue;
        const next = remaining[0];
        if (on[next]) continue;
        on[next] = 1;
        queue.push([next, depth + 1]);
        placements.push({
          cell: next, digit, sector,
          blockers: original.filter(cell => cell !== next).map(cell => ({ cell, source: offBy[cell] })),
        });
      }
    }
    return finish(false);
  }

  function guardianForcingRecord(branch, root, digit, guardianAtoms, extraOnCells = []) {
    const needed = new Set();
    const placementByCell = new Map(branch.placements.map(item => [item.cell, item]));
    function addPlacement(cell) {
      const placement = placementByCell.get(cell);
      if (!placement || needed.has(cell)) return;
      needed.add(cell);
      for (const blocker of placement.blockers) addPlacement(blocker.source);
    }
    for (const item of guardianAtoms) addPlacement(item.digit === digit ? branch.offBy[item.cell] : item.cell);
    for (const cell of extraOnCells) addPlacement(cell);
    return {
      externalCell: root, externalDigit: digit, breakerDigit: digit, guardianAtoms,
      breakerCells: guardianAtoms.filter(item => item.digit === digit).map(item => item.cell),
      forcingPlacements: branch.placements.filter(item => needed.has(item.cell)),
    };
  }

  function groupGuardianAssumptions(results) {
    const byProof = new Map();
    for (const record of results) {
      // Group only assumptions that produce the same block and placement
      // sequence. The actual assumed cell is interchangeable in this proof.
      const key = JSON.stringify([
        record.digits, record.cells, record.breakerDigit, record.breakerCells, record.guardianAtoms,
        record.forcingSectors, record.basePairs, record.assignments,
        record.forcingPlacements?.map(item => [item.cell, item.sector, item.blockers.map(blocker =>
          [blocker.cell, blocker.source === record.externalCell ? -1 : blocker.source])]),
      ]);
      if (!byProof.has(key)) byProof.set(key, []);
      byProof.get(key).push(record);
    }
    const merged = new Set();
    for (const records of byProof.values()) {
      const available = new Map(records.map(record => [record.externalCell, record]));
      while (available.size > 1) {
        let group = [];
        for (const root of available.keys()) {
          const box = core.BOXES.find(unit => unit.includes(root));
          for (const line of [core.ROWS[Math.floor(root / 9)], core.COLS[root % 9]]) {
            const cells = line.filter(cell => available.has(cell) && box.includes(cell));
            if (cells.length > group.length) group = cells;
          }
        }
        if (group.length < 2) break;
        const members = group.map(cell => available.get(cell));
        const [record] = members;
        record.externalCells = group;
        record.eliminations = members.flatMap(member => member.eliminations);
        for (const cell of group) available.delete(cell);
        for (const member of members.slice(1)) merged.add(member);
      }
    }
    if (merged.size) results.splice(0, results.length, ...results.filter(record => !merged.has(record)));
    return results;
  }

  function createExternalGuardianSearch(candidates, depth = 4, keepPrefix = false) {
    const units = classicUnits();
    const locations = Array.from({ length: 10 }, (_, digit) =>
      units.map(unit => unit.filter(cell => candidates[cell].includes(digit))));
    const cache = new Map();
    return (cells, guardians) => {
      if (!guardians.length) return [];
      const selected = new Set(cells);
      const results = [];
      for (const [cell, values] of candidates.entries()) {
        if (values.length < 2 || selected.has(cell)) continue;
        for (const digit of values) {
          const key = cell * 10 + digit;
          if (!cache.has(key)) {
            cache.set(key, assumeGuardianOn(candidates, locations[digit], cell, digit, depth, keepPrefix));
          }
          const branch = cache.get(key);
          if (!branch || !guardians.every(item => item.digit === digit ? branch.off[item.cell] : branch.on[item.cell])) continue;
          results.push({ ...guardianForcingRecord(branch, cell, digit, guardians), eliminations: [{ cell, digit }] });
        }
      }
      const pairDigits = [...new Set(cells.flatMap(cell => candidates[cell]))];
      return results.concat(findPairedExternalGuardians(candidates, cells, pairDigits));
    };
  }

  // Direct paired guardians are shared by UR-family searches that reuse the
  // external-guardian engine. Each guardian is the third occurrence of the
  // same digit in a house containing two cells of the trade. The two guardians
  // must use the same house orientation (rows, columns, or boxes), and the
  // common peers inside the trade are the legal eliminations.
  function findPairedExternalGuardians(candidates, cells, digits, targetSizes = TARGET_SIZES) {
    const units = classicUnits();
    const formation = new Set(cells);
    if (cells.length < 4 || !targetSizes.has(cells.length)) return [];
    const pair = [...new Set(digits)].sort((a, b) => a - b);
    if (pair.length !== 2) return [];
    const templates = exposedPairTemplates(cells, pair);
    if (!templates) return [];
    const signs = templates[0].map(value => value === pair[0] ? 1 : -1);
    if (!tradeIsBalanced(cells, signs, units)) return [];
    const results = [];
    const seen = new Set();
    for (const digit of pair) {
      const optionsByHouse = [];
      for (let unitIndex = 0; unitIndex < units.length; unitIndex += 1) {
        const unit = units[unitIndex];
        const inside = unit.filter(cell => formation.has(cell) && candidates[cell].includes(digit));
        if (inside.length !== 2) continue;
        const locations = unit.filter(cell => candidates[cell].includes(digit));
        if (locations.length !== 3) continue;
        const externalCell = locations.find(cell => !formation.has(cell));
        if (!Number.isInteger(externalCell)) continue;
        optionsByHouse.push({ unitIndex, externalCell });
      }
      for (let left = 0; left < optionsByHouse.length; left += 1) {
        for (let right = left + 1; right < optionsByHouse.length; right += 1) {
          const first = optionsByHouse[left];
          const second = optionsByHouse[right];
          if (first.externalCell === second.externalCell
            || Math.floor(first.unitIndex / 9) !== Math.floor(second.unitIndex / 9)) continue;
          const sameBand = Math.floor(first.externalCell / 27) === Math.floor(second.externalCell / 27);
          const sameStack = Math.floor((first.externalCell % 9) / 3)
            === Math.floor((second.externalCell % 9) / 3);
          if (!sameBand && !sameStack) continue;
          const guardianCells = [first.externalCell, second.externalCell].sort((a, b) => a - b);
          const targets = cells.filter(cell => candidates[cell].includes(digit)
            && core.peersOf(guardianCells[0]).includes(cell)
            && core.peersOf(guardianCells[1]).includes(cell));
          if (!targets.length) continue;
          const key = `${cells.join(',')}:${digit}:${guardianCells.join(',')}:${targets.join(',')}`;
          if (seen.has(key)) continue;
          seen.add(key);
          results.push({
            externalCell: guardianCells[0], externalCells: guardianCells,
            externalDigit: digit, breakerDigit: digit, breakerCells: guardianCells,
            guardianCells, guardianPair: true, externalMode: 'guardian-pair',
            eliminations: targets.map(cell => ({ cell, digit })),
          });
        }
      }
    }
    return results;
  }

  function findDoubleGuardianRectangles(candidateGrid, { grid = [], includeAll = false } = {}) {
    const unsupportedVariants = [
      'diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive',
    ].filter(name => core.getVariantSettings?.()[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const candidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])]);
    const fixed = grid.map(digit => Number(digit) || 0);
    const domains = candidates.map((values, cell) => fixed[cell] ? [fixed[cell]]
      : values.filter(digit => !core.peersOf(cell).some(peer => fixed[peer] === digit)));
    const results = [];
    function canOmit(corners, digit) {
      function place(index, used) {
        return index === corners.length || domains[corners[index]].some(value =>
          !(used & (1 << value)) && place(index + 1, used | (1 << value)));
      }
      return place(0, 1 << digit);
    }

    function report(anchors, corners, digits, proof) {
      const { branches } = proof;
      if (!branches.length) return;
      // A seat occupied in every guardian branch keeps only the branch digits.
      const placements = branches.map(branch =>
        [branch.lineSeats, branch.secondSeats].filter(seats => seats.length === 1).map(seats => seats[0])
          .concat(branch.additionalRedSeats || []));
      const retained = branches.map(branch => branch.digit);
      const eliminations = placements[0].filter(cell => !fixed[cell]
        && placements.every(seats => seats.includes(cell))).flatMap(cell =>
        domains[cell].filter(digit => !retained.includes(digit)).map(digit => ({ cell, digit })));
      if (proof.escape) {
        eliminations.push(...domains[proof.escape.cell].filter(digit => digit !== proof.escape.digit)
          .map(digit => ({ cell: proof.escape.cell, digit })));
      }
      if (!eliminations.length && !includeAll) return;
      results.push({
        tech: 'uniqueness-double-guardian', classification: 'Double Guardian',
        type: 'double-guardian', size: anchors.length + corners.length, digits,
        cells: [...anchors, ...corners].sort((a, b) => a - b),
        doubleGuardian: proof,
        eliminations,
      });
    }

    function commonOrangeCover(anchors, corners, digits, escapes, crossLines, crossHouses, lineName) {
      for (let i = 0; i < crossLines.length - 1; i += 1) {
        for (let j = i + 1; j < crossLines.length; j += 1) {
          const orange = [crossLines[i], crossLines[j]];
          const outside = crossLines.filter((_, index) => index !== i && index !== j)
            .flatMap(house => house.cells);
          const branches = escapes.map(escape => ({
            ...escape,
            secondSeats: outside.filter(cell => domains[cell].includes(escape.digit)),
          })).filter(branch => branch.secondSeats.length);
          // With exactly one outside seat per possible digit, the orange
          // count is exactly two. Keep every viable escape branch.
          if (branches.some(branch => branch.secondSeats.length !== 1)) continue;
          report(anchors, corners, digits, {
            orangeCells: orange.flatMap(house => house.cells).sort((a, b) => a - b),
            orangeHouses: orange.map(house => lineName + (house.index + 1)),
            crossHouses,
            orangeCount: 2,
            branches,
          });
        }
      }
    }

    function digitOrangeCovers(anchors, corners, digits, escapes, crossLines, crossHouses, lineName) {
      const orangeCount = digits.length - 2;
      // An omitted digit needs one occurrence per perpendicular house beyond
      // its anchor occurrence. Each support line can supply at most one.
      const supports = escapes.map(escape => ({
        ...escape,
        houses: crossLines.map(house => ({
          ...house,
          seats: house.cells.filter(cell => domains[cell].includes(escape.digit)),
        })).filter(house => house.seats.length),
      })).filter(escape => escape.houses.length > orangeCount);
      // When the support count matches the required occurrences, every support
      // line is used. A singleton line leaves the rest as orange covers.
      if (!supports.length || supports.some(escape => escape.houses.length !== orangeCount + 1)) return;
      const singleSeats = escape => escape.houses.filter(house => house.seats.length === 1)
        .map(house => house.seats[0]);
      for (const seat of singleSeats(supports[0])) {
        if (!supports.every(escape => singleSeats(escape).includes(seat))) continue;
        const branches = supports.map(({ digit, lineSeats, houses }) => {
          const orange = houses.filter(house => !house.cells.includes(seat));
          return {
            digit, lineSeats, secondSeats: [seat],
            orangeHouses: orange.map(house => lineName + (house.index + 1)),
            orangeCells: orange.flatMap(house => house.cells).sort((a, b) => a - b),
            orangeAtoms: orange.flatMap(house => house.seats.map(cell => `${cell}:${digit}`)),
          };
        });
        report(anchors, corners, digits, {
          orangeCells: [...new Set(branches.flatMap(branch => branch.orangeCells))].sort((a, b) => a - b),
          crossHouses,
          orangeCount,
          branches,
        });
      }
    }

    function sharedLineOrangeCover(anchors, corners, digits, escapes, crossLines, crossHouses) {
      const orangeCount = digits.length - 1;
      const branches = escapes.filter(({ digit }) =>
        crossLines.filter(({ cells }) => cells.some(cell => domains[cell].includes(digit))).length >= orangeCount);
      const lineSeat = branches[0]?.lineSeats[0];
      if (!branches.length || branches.some(({ lineSeats }) => lineSeats.length !== 1 || lineSeats[0] !== lineSeat)) return;
      // The closed line supplies one copy in the selected houses. The
      // open line supplies its omitted digit at the shared red seat.
      const orangeCells = crossLines.flatMap(({ cells }) => cells).sort((a, b) => a - b);
      report(anchors, corners, digits, {
        crossHouses, orangeCells, orangeCount, sharedLineSeat: lineSeat,
        branches: branches.map(branch => ({ ...branch, secondSeats: [],
          orangeAtoms: orangeCells.filter(cell => domains[cell].includes(branch.digit))
            .map(cell => `${cell}:${branch.digit}`) })),
      });
    }

    function templateOrangeCover(anchors, corners, digits, escapes, crossLines, crossHouses) {
      const outside = crossLines.flatMap(({ cells }) => cells).sort((a, b) => a - b);
      // A digit omitted in the open trade must still have a placement in
      // every row, column and box. Keep all such placements for each branch.
      const branches = escapes.flatMap(({ digit, lineSeats }) => {
        const rows = core.ROWS.map(row => row.filter(cell =>
          !corners.includes(cell) && domains[cell].includes(digit))).sort((a, b) => a.length - b.length);
        const occurrences = Array(81).fill(0);
        const cells = [];
        let templateCount = 0;
        function place(row, columns, boxes) {
          if (row === 9) {
            templateCount++;
            for (const cell of cells) occurrences[cell]++;
            return;
          }
          for (const cell of rows[row]) {
            const column = 1 << (cell % 9);
            const box = 1 << (Math.floor(cell / 27) * 3 + Math.floor(cell % 9 / 3));
            if ((columns & column) || (boxes & box)) continue;
            cells.push(cell);
            place(row + 1, columns | column, boxes | box);
            cells.pop();
          }
        }
        place(0, 0, 0);
        if (!templateCount) return [];
        return [{ digit, lineSeats: lineSeats.filter(cell => occurrences[cell]), templateCount,
          required: outside.filter(cell => occurrences[cell] === templateCount),
          supported: outside.filter(cell => occurrences[cell]) }];
      });
      if (branches.length < 2) return;
      const sharedSecondRedSeats = branches[0].required.filter(seat => branches.every(branch => branch.required.includes(seat)));
      if (!sharedSecondRedSeats.length) return;
      const [secondSeat, ...additionalRedSeats] = sharedSecondRedSeats;
      const proofBranches = branches.map(({ digit, lineSeats, templateCount, supported }) => {
        const orangeCells = supported.filter(cell => !sharedSecondRedSeats.includes(cell));
        return { digit, lineSeats, secondSeats: [secondSeat], additionalRedSeats, templateCount, orangeCells,
          orangeAtoms: orangeCells.map(cell => `${cell}:${digit}`) };
      });
      report(anchors, corners, digits, {
        crossHouses, orangeCount: digits.length - 1 - sharedSecondRedSeats.length,
        orangeCells: [...new Set(proofBranches.flatMap(branch => branch.orangeCells))].sort((a, b) => a - b),
        placementCover: true, sharedSecondRedSeats, branches: proofBranches,
      });
    }

    function scanLongerTrades(lines, lineName, crossName) {
      for (const [anchorIndex, line] of lines.entries()) {
        const groups = new Map();
        line.forEach((cell, offset) => {
          // The min/max certificate is not inherently limited to four through
          // seven digits.  Three-digit trades have one orange occurrence and
          // eight-digit trades have six; both are valid when the perpendicular
          // houses provide the required seats.  Let the certificate below
          // decide instead of silently dropping those sizes here.
          if (fixed[cell] || domains[cell].length < 3 || domains[cell].length > 8) return;
          const key = [...domains[cell]].sort((a, b) => a - b).join('');
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(offset);
        });
        const scopes = [...groups].map(([key, offsets]) => ({ digits: [...key].map(Number), offsets }));
        const slots = line.flatMap((cell, index) =>
          !fixed[cell] && domains[cell].length >= 2 && domains[cell].length <= 8 ? [index] : []);
        // A naked set can have different masks at different seats. A swap
        // still works if each parallel pair has the same trade-digit mask.
        function collectMaskedScopes(offsets, start, union) {
          if (offsets.length >= 5 && union.size === offsets.length
            && offsets.some(offset => domains[line[offset]].length !== union.size)) {
            scopes.push({ digits: [...union].sort((a, b) => a - b), offsets });
          }
          if (offsets.length === 8 || union.size > 8 || offsets.length + slots.length - start < Math.max(5, union.size)) return;
          for (let j = start; j < slots.length; j++) {
            const offset = slots[j];
            collectMaskedScopes([...offsets, offset], j + 1, new Set([...union, ...domains[line[offset]]]));
          }
        }
        collectMaskedScopes([], 0, new Set());
        for (const { digits, offsets } of scopes) {
          if (offsets.length !== digits.length) continue;
          if (new Set(offsets.map(offset => Math.floor(offset / 3))).size !== 3) continue;
          const anchors = offsets.map(offset => line[offset]);
          const bandStart = anchorIndex - anchorIndex % 3;
          for (let openIndex = bandStart; openIndex < bandStart + 3; openIndex += 1) {
            if (openIndex === anchorIndex) continue;
            const openLine = lines[openIndex];
            const corners = offsets.map(offset => openLine[offset]);
            if (!corners.every((cell, index) => !fixed[cell]
              && digits.every(digit => domains[cell].includes(digit) === domains[anchors[index]].includes(digit)))) continue;
            const lineRegion = openLine.filter(cell => !corners.includes(cell));
            const crossLines = lines.flatMap((house, index) =>
              index === anchorIndex || index === openIndex ? []
                : [{ index, cells: offsets.map(offset => house[offset]) }]);
            if ([...lineRegion, ...crossLines.flatMap(house => house.cells)]
              .some(cell => !domains[cell].length)) continue;
            // The two lines share a band or stack. Swapping them preserves the boxes.
            // Omitted digits still need every perpendicular house covered.
            const escapes = digits.flatMap(digit => {
              const lineSeats = lineRegion.filter(cell => domains[cell].includes(digit));
              if (!lineSeats.length || !canOmit(corners, digit)) return [];
              return [{ digit, lineSeats }];
            });
            const crossHouses = offsets.map(offset => crossName + (offset + 1));
            const scan = digits.length === 4 ? commonOrangeCover : digitOrangeCovers;
            const before = results.length;
            scan(anchors, corners, digits, escapes, crossLines, crossHouses, lineName);
            if (digits.length >= 5 && escapes.length >= 2 && results.length === before) {
              templateOrangeCover(anchors, corners, digits, escapes, crossLines, crossHouses);
            }
            if (digits.length >= 5 && results.length === before) {
              sharedLineOrangeCover(anchors, corners, digits, escapes, crossLines, crossHouses);
            }
          }
        }
      }
    }

    const footprints = [[0, 1], [0, 2], [1, 2], [0, 1, 2]];
    for (const lines of [core.ROWS, core.COLS]) {
      for (const [anchorIndex, line] of lines.entries()) {
        for (let boxStart = 0; boxStart < 9; boxStart += 3) {
          for (const footprint of footprints) {
            const offsets = footprint.map(offset => boxStart + offset);
            const anchors = offsets.map(offset => line[offset]);
            const digits = [...domains[anchors[0]]].sort((a, b) => a - b);
            if (digits.length !== offsets.length || !anchors.every(cell => !fixed[cell]
              && domains[cell].length === digits.length
              && digits.every(digit => domains[cell].includes(digit)))) continue;
            for (const [openIndex, openLine] of lines.entries()) {
              if (Math.floor(anchorIndex / 3) === Math.floor(openIndex / 3)) continue;
              const corners = offsets.map(offset => openLine[offset]);
              if (!corners.every(cell => !fixed[cell]
                && digits.every(digit => domains[cell].includes(digit)))) continue;
              const openBox = core.BOXES.find(box => box.includes(corners[0]));
              // A remaining intersection cell could satisfy both houses by itself.
              const shared = openLine.filter(cell => openBox.includes(cell) && !corners.includes(cell));
              if (shared.some(cell => !domains[cell].length
                || digits.some(digit => domains[cell].includes(digit)))) continue;
              const lineGuardRegion = openLine.filter(cell => !openBox.includes(cell));
              const boxGuardRegion = openBox.filter(cell => !openLine.includes(cell));
              // An empty domain without a visible fixed digit has unknown occupancy.
              if ([...lineGuardRegion, ...boxGuardRegion].some(cell => !domains[cell].length)) continue;
              const orangeBoxes = core.BOXES.flatMap((box, index) =>
                box !== openBox && lineGuardRegion.some(cell => box.includes(cell)) ? [index] : []);
              const orangeCells = orangeBoxes.flatMap(index => core.BOXES[index]
                .filter(cell => !openLine.includes(cell))).sort((a, b) => a - b);
              // If both mini-lines use the same digits, exchanging their values
              // preserves every house, and all cells admit the exchanged digits.
              // A missing digit therefore needs one outside seat in each group.
              const branches = digits.flatMap(digit => {
                const lineSeats = lineGuardRegion.filter(cell => domains[cell].includes(digit));
                const secondSeats = boxGuardRegion.filter(cell => domains[cell].includes(digit));
                return lineSeats.length && secondSeats.length && canOmit(corners, digit)
                  ? [{ digit, lineSeats, secondSeats }] : [];
              });
              report(anchors, corners, digits, {
                orangeCells,
                orangeHouses: orangeBoxes.map(box => 'b' + (box + 1)),
                orangeCount: 1,
                branches,
              });
            }
          }
        }
      }
    }
    function scanBandTrades() {
      const rowOf = cell => Math.floor(cell / 9);
      const colOf = cell => cell % 9;
      const lineIndices = cell => [rowOf(cell), 9 + colOf(cell)];
      const lines = [...core.ROWS, ...core.COLS];
      const scopes = [core.ROWS, core.COLS].flatMap((houses, orientation) => {
        const bandOf = cell => Math.floor((orientation === 0 ? rowOf(cell) : colOf(cell)) / 3);
        const pools = [0, 1, 2].map(band => houses.slice(band * 3, band * 3 + 3).flat()
          .filter(cell => !fixed[cell] && domains[cell].length === 2));
        const single = pools.map((pool, band) => ({ pool, bandOf, bands: [band], twoBand: false }));
        const paired = [[0, 1], [0, 2], [1, 2]].map(bands => ({
          pool: bands.flatMap(band => pools[band]), bandOf, bands, twoBand: true,
        }));
        return [...single, ...paired].filter(({ pool, twoBand }) => pool.length >= (twoBand ? 15 : 16));
      });
      const fullBoardPool = domains.flatMap((marks, cell) =>
        !fixed[cell] && marks.length === 2 ? [cell] : []);
      if (fullBoardPool.length >= 29) scopes.push({ pool: fullBoardPool, fullBoard: true });

      function certifyTrade({ pool, twoBand, fullBoard, projected }, escapeCell, pair) {
        const pairAt = cell => cell === escapeCell ? pair : projected?.get(cell) || domains[cell];
        const seats = Array.from({ length: 18 }, () => Array.from({ length: 10 }, () => []));
        for (const cell of [...pool, escapeCell]) for (const digit of pairAt(cell)) {
          for (const line of lineIndices(cell)) seats[line][digit].push(cell);
        }
        const cells = [escapeCell];
        const assignment = new Map([[escapeCell, pair[0]]]);
        for (let position = 0; position < cells.length; position += 1) {
          const cell = cells[position];
          for (const digit of pairAt(cell)) for (const line of lineIndices(cell)) {
            const linked = seats[line][digit];
            if (linked.length !== 2) return null;
            const neighbor = linked.find(candidate => candidate !== cell);
            const value = assignment.get(cell) === digit
              ? pairAt(neighbor).find(candidate => candidate !== digit) : digit;
            if (!assignment.has(neighbor)) {
              cells.push(neighbor);
              assignment.set(neighbor, value);
            } else if (assignment.get(neighbor) !== value) {
              return null;
            }
          }
          if (cells.length > (fullBoard ? 79 : twoBand ? 29 : 25)) return null;
        }
        const digits = [...new Set(cells.flatMap(pairAt))].sort((a, b) => a - b);
        const extra = domains[escapeCell].find(value => !pair.includes(value));
        const eightDigitTrade = digits.length === 8 && (cells.length === 20
          || ((cells.length === 17 || cells.length === 19) && !digits.includes(extra)));
        const nineDigitTrade = digits.length === 9 && ([18, 21, 22, 23, 24, 25].includes(cells.length)
          || (projected && cells.length === 20));
        const twoBandTrade = (cells.length === 16 && digits.length === 8)
          || (cells.length === 26 && digits.length === 7)
          || (cells.length >= 27 && digits.length === 8);
        if (fullBoard ? cells.length < 30
          : twoBand ? !twoBandTrade : !(eightDigitTrade || nineDigitTrade)) return null;
        const alternate = new Map(cells.map(cell =>
          [cell, pairAt(cell).find(digit => digit !== assignment.get(cell))]));
        // The escape digit can appear elsewhere in the trade, provided it
        // can occupy the escape cell in either orientation.
        const escapePeers = core.peersOf(escapeCell);
        const blocked = escapePeers.some(cell => assignment.get(cell) === extra || alternate.get(cell) === extra);
        if (blocked) return null;
        for (const box of core.BOXES) {
          const members = cells.filter(cell => box.includes(cell));
          const before = members.map(cell => assignment.get(cell)).sort((a, b) => a - b);
          const after = members.map(cell => alternate.get(cell)).sort((a, b) => a - b);
          if (new Set(before).size !== members.length || before.join() !== after.join()) return null;
        }

        // Choosing A at a cell rules out B at the linked seat for its A digit.
        // Check reachability in both directions with the escape cell removed.
        const remaining = cells.filter(cell => cell !== escapeCell);
        const outgoing = new Map(remaining.map(cell => [cell, lineIndices(cell)
          .flatMap(line => seats[line][assignment.get(cell)])
          .filter(neighbor => neighbor !== cell && neighbor !== escapeCell)]));
        const incoming = new Map(remaining.map(cell => [cell, []]));
        for (const [cell, neighbors] of outgoing) {
          for (const neighbor of neighbors) incoming.get(neighbor).push(cell);
        }
        function reachesAll(edges) {
          const reached = new Set([remaining[0]]);
          for (const cell of reached) for (const neighbor of edges.get(cell)) reached.add(neighbor);
          return reached.size === remaining.length;
        }
        if (!reachesAll(outgoing) || !reachesAll(incoming)) return null;
        return { cells, digits, extra, fillings: [assignment, alternate] };
      }

      const seen = new Set();
      function reportTrade(trade, escapeCell, extra, pair, surplus = []) {
          const { cells, digits, fillings } = trade;
          const affected = lineIndices(escapeCell).map(line => lines[line]);
          const outside = affected.map(line => line.filter(cell => !cells.includes(cell)));
          if (outside.flat().some(cell => !domains[cell].length)) return;
          const branches = fillings.map(filling => {
            const digit = filling.get(escapeCell);
            const orangeDigit = pair.find(value => value !== digit);
            const orangeCells = affected.map(line =>
              line.find(cell => filling.get(cell) === orangeDigit));
            return {
              digit, orangeDigit, orangeCells,
              orangeAtoms: orangeCells.map(cell => cell + ':' + orangeDigit),
              lineSeats: outside[0].filter(cell => domains[cell].includes(digit)),
              secondSeats: outside[1].filter(cell => domains[cell].includes(digit)),
            };
          });
          if (branches.some(branch => branch.lineSeats.length !== 1 || branch.secondSeats.length !== 1)) return;
          const tradeCells = cells.slice().sort((a, b) => a - b);
          const key = [escapeCell, extra, tradeCells.join(',')].join(':');
          if (seen.has(key)) return;
          seen.add(key);
          report(tradeCells, [], digits, {
            escape: { cell: escapeCell, digit: extra },
            fillings: fillings.map(filling => tradeCells.map(cell => filling.get(cell))),
            orangeCells: [...new Set(branches.flatMap(branch => branch.orangeCells))].sort((a, b) => a - b),
            orangeCount: 2,
            branches,
            ...(surplus.length && { surplus }),
          });
      }

      for (const [escapeCell, marks] of domains.entries()) {
        if (fixed[escapeCell] || marks.length !== 3) continue;
        const matchingScopes = scopes.filter(({ bands, bandOf, fullBoard }) =>
          fullBoard || bands.includes(bandOf(escapeCell)));
        for (const scope of matchingScopes) for (const extra of marks) {
          const pair = marks.filter(digit => digit !== extra);
          const trade = certifyTrade(scope, escapeCell, pair);
          if (trade) reportTrade(trade, escapeCell, extra, pair);
        }
      }

      // A pair of sector fillings proposes a trade. Only the separate exhaustive
      // check on the original trade-cell marks certifies the wider domains.
      const houseIds = domains.map((_, cell) => [rowOf(cell), 9 + colOf(cell),
        18 + 3 * Math.floor(rowOf(cell) / 3) + Math.floor(colOf(cell) / 3)]);
      function enumerate(cells, visit, budget) {
        const used = new Uint16Array(27), values = new Uint8Array(81);
        const open = cells.slice();
        function search(depth) {
          if (--budget < 0) return false;
          if (depth === open.length) return visit(values);
          let best = depth, options = [], min = 10;
          for (let k = depth; k < open.length; k++) {
            const cell = open[k];
            const legal = domains[cell].filter(digit => houseIds[cell].every(id => !(used[id] & (1 << digit))));
            if (!legal.length) return true;
            if (legal.length < min) { best = k; options = legal; min = legal.length; }
          }
          [open[depth], open[best]] = [open[best], open[depth]];
          const cell = open[depth];
          for (const digit of options) {
            values[cell] = digit;
            houseIds[cell].forEach(id => { used[id] |= 1 << digit; });
            const complete = search(depth + 1);
            houseIds[cell].forEach(id => { used[id] ^= 1 << digit; });
            if (!complete) return false;
          }
          [open[depth], open[best]] = [open[best], open[depth]];
          return true;
        }
        return search(0);
      }

      for (const lines of [core.ROWS, core.COLS]) for (const start of [0, 3, 6]) {
        const sector = lines.slice(start, start + 3).flat();
        if (sector.filter(cell => domains[cell].length > 1).length < 18
          || !sector.some(cell => domains[cell].length > 2)) continue;
        const models = [];
        enumerate(sector, values => { models.push(values.slice()); return models.length < 16; }, 6000);
        for (const [index, a] of models.entries()) for (const b of models.slice(index + 1)) {
          const changed = sector.filter(cell => a[cell] !== b[cell]);
          // The projected surplus-mark extension is deliberately bounded to
          // the newly verified 20--25 cell family.  Smaller trades belong to
          // the older, separately certified forms and must not be relabelled
          // by this exploratory route.
          if (changed.length < 20 || changed.length > 25) continue;
          for (const line of lines.slice(start, start + 3)) for (const red of line.filter(cell => changed.includes(cell))) {
            const projected = new Map(changed.filter(cell => cell !== red).map(cell => [cell, [a[cell], b[cell]]]));
            const pair = [a[red], b[red]];
            for (const escape of line.filter(cell => !fixed[cell] && !changed.includes(cell)
              && pair.every(digit => domains[cell].includes(digit)))) {
              const extra = a[escape];
              if (domains[escape].length !== 3 || pair.includes(extra)) continue;
              const trade = certifyTrade({ pool: [...projected.keys()], projected }, escape, pair);
              if (!trade || trade.cells.length !== changed.length) continue;
              const surplus = [...projected].flatMap(([cell, marks]) => domains[cell]
                .filter(digit => !marks.includes(digit)).map(digit => ({ cell, digit })));
              // Require a genuine surplus-mark witness.  A single widened
              // mark is too weak to distinguish this route from the older
              // ordinary trade forms and can appear transiently before
              // Basics has finished.
              if (surplus.length < 4) continue;
              const valid = enumerate(trade.cells, values => trade.fillings.some(filling => trade.cells.every(cell =>
                values[cell] === filling.get(cell) || (cell === escape && values[cell] === extra))), 8000);
              if (valid) reportTrade(trade, escape, extra, pair, surplus);
            }
          }
        }
      }
    }

    function scanConnectedTwoDigitTrades() {
      const cellRows = cell => Math.floor(cell / 9);
      const cellCols = cell => cell % 9;
      const lineIndices = cell => [cellRows(cell), 9 + cellCols(cell)];
      const lines = [...core.ROWS, ...core.COLS];
      const seen = new Set();

      function componentFor(escapeCell, pair) {
        const pairKey = pair.join(',');
        const cells = new Set([escapeCell]);
        const queue = [escapeCell];
        while (queue.length) {
          const cell = queue.shift();
          for (const line of lineIndices(cell)) {
            for (const peer of lines[line]) {
              if (peer === escapeCell || cells.has(peer)) continue;
              if (domains[peer].length !== 2
                || domains[peer].slice().sort((a, b) => a - b).join(',') !== pairKey) continue;
              cells.add(peer);
              queue.push(peer);
            }
          }
        }
        return [...cells].sort((a, b) => a - b);
      }

      function buildFillings(cells, escapeCell, pair) {
        const trade = new Set(cells);
        const assignment = new Map([[escapeCell, pair[0]]]);
        const queue = [escapeCell];
        while (queue.length) {
          const cell = queue.shift();
          const opposite = assignment.get(cell) === pair[0] ? pair[1] : pair[0];
          for (const line of lineIndices(cell)) {
            const peers = lines[line].filter(candidate => trade.has(candidate) && candidate !== cell);
            for (const peer of peers) {
              if (assignment.has(peer)) {
                if (assignment.get(peer) !== opposite) return null;
              } else {
                assignment.set(peer, opposite);
                queue.push(peer);
              }
            }
          }
        }
        if (assignment.size !== cells.length) return null;
        const alternate = new Map(cells.map(cell =>
          [cell, pair.find(digit => digit !== assignment.get(cell))]));
        for (const unit of core.CLASSIC_UNITS || [...core.ROWS, ...core.COLS, ...core.BOXES]) {
          const members = cells.filter(cell => unit.includes(cell));
          if (!members.length) continue;
          const before = members.map(cell => assignment.get(cell)).sort((a, b) => a - b);
          const after = members.map(cell => alternate.get(cell)).sort((a, b) => a - b);
          if (new Set(before).size !== members.length || before.join() !== after.join()) return null;
        }
        return [assignment, alternate];
      }

      for (const [escapeCell, marks] of domains.entries()) {
        if (fixed[escapeCell] || marks.length !== 3) continue;
        for (const extra of marks) {
          const pair = marks.filter(digit => digit !== extra).sort((a, b) => a - b);
          const cells = componentFor(escapeCell, pair);
          if (cells.length < 4 || cells.length > 79) continue;
          const fillings = buildFillings(cells, escapeCell, pair);
          if (!fillings) continue;
          const trade = new Set(cells);
          if (core.peersOf(escapeCell).some(cell => trade.has(cell)
            && (fillings[0].get(cell) === extra || fillings[1].get(cell) === extra))) continue;
          const affected = lineIndices(escapeCell).map(line => lines[line]);
          const branches = fillings.map(filling => {
            const digit = filling.get(escapeCell);
            const orangeDigit = pair.find(value => value !== digit);
            const orangeCells = affected.map(line =>
              line.find(cell => trade.has(cell) && filling.get(cell) === orangeDigit));
            return {
              digit, orangeDigit, orangeCells,
              orangeAtoms: orangeCells.map(cell => cell + ':' + orangeDigit),
              lineSeats: affected[0].filter(cell => !trade.has(cell) && domains[cell].includes(digit)),
              secondSeats: affected[1].filter(cell => !trade.has(cell) && domains[cell].includes(digit)),
            };
          });
          if (branches.some(branch => branch.orangeCells.some(cell => cell === undefined)
            || branch.lineSeats.length !== 1 || branch.secondSeats.length !== 1)) continue;
          const key = [escapeCell, extra, cells.join(',')].join(':');
          if (seen.has(key)) continue;
          seen.add(key);
          report(cells, [], pair, {
            escape: { cell: escapeCell, digit: extra },
            fillings: fillings.map(filling => cells.map(cell => filling.get(cell))),
            orangeCells: [...new Set(branches.flatMap(branch => branch.orangeCells))]
              .sort((a, b) => a - b),
            orangeCount: 2,
            branches,
          });
        }
      }
    }

    scanBandTrades();
    scanConnectedTwoDigitTrades();
    scanLongerTrades(core.ROWS, 'r', 'c');
    scanLongerTrades(core.COLS, 'c', 'r');
    return { results };
  }

  function findTuplePincerJoins(candidateGrid, grid, domains) {
    const results = [];
    const mask = digits => digits.reduce((value, digit) => value | (1 << digit), 0);
    const masks = domains.map(mask);
    const bitAt = cell => 1 << (cell % 27);
    const partAt = cell => Math.floor(cell / 27);
    const bands = [0, 1, 2];
    const lines = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    const inBand = (line, band) => Math.floor(line / 3) === band;
    const houses = [...core.ROWS, ...core.COLS, ...core.BOXES];
    const peers = Array.from({ length: 81 }, (_, cell) => new Set(core.peersOf(cell)));

    function placements(digit) {
      const order = core.ROWS.map(row => row.filter(cell => masks[cell] & (1 << digit)))
        .sort((a, b) => a.length - b.length);
      const choices = [];
      const cells = [];
      function visit(columns, boxes) {
        if (choices.length >= 1500) return;
        if (cells.length === 9) {
          const occupied = [0, 0, 0];
          for (const cell of cells) occupied[partAt(cell)] |= bitAt(cell);
          choices.push({ cells: cells.slice(), occupied });
          return;
        }
        for (const cell of order[cells.length]) {
          const colBit = 1 << (cell % 9);
          const boxBit = 1 << (partAt(cell) * 3 + Math.floor(cell % 9 / 3));
          if ((columns & colBit) || (boxes & boxBit)) continue;
          cells.push(cell);
          visit(columns | colBit, boxes | boxBit);
          cells.pop();
        }
      }
      visit(0, 0);
      return choices;
    }

    function visitHouseMatchings(cells, support, work, visit) {
      const picked = new Uint16Array(cells.length);
      function match(position, used) {
        if (--work.left < 0) return;
        if (position === cells.length) {
          visit(picked);
          return;
        }
        let candidates = support[cells[position]] & ~used;
        while (candidates && work.left >= 0) {
          const bit = candidates & -candidates;
          candidates ^= bit;
          picked[position] = bit;
          match(position + 1, used | bit);
        }
      }
      match(0, 0);
    }

    function remainingSupports(selected, occupied, digits, witnesses, work, sweeps, trace) {
      let support = new Uint16Array(81);
      for (let digit = 1; digit <= 9; digit++) {
        if (digits.includes(digit)) continue;
        if (!witnesses.has(digit)) witnesses.set(digit, placements(digit));
        const choices = witnesses.get(digit);
        if (choices.length >= 1500) return undefined;
        const available = [0, 0, 0];
        for (const choice of choices) {
          if (--work.left < 0) return undefined;
          if (choice.occupied.some((bits, part) => bits & occupied[part])) continue;
          choice.occupied.forEach((bits, part) => { available[part] |= bits; });
        }
        if (!available.some(Boolean)) {
          if (trace) trace.failure = { digit, placements: choices.map(choice => choice.cells) };
          return null;
        }
        for (let cell = 0; cell < 81; cell++) {
          if (available[partAt(cell)] & bitAt(cell)) support[cell] |= 1 << digit;
        }
      }
      if (trace) trace.initial = Array.from(support);

      // For each house retain every candidate that belongs to at least one
      // matching of its remaining cells and digits. Use the intersection of
      // the houses' marks for the next sweep, without assuming uniqueness.
      for (let sweep = 0; sweep < sweeps; sweep++) {
        const next = support.slice();
        for (const [houseIndex, house] of houses.entries()) {
          const cells = house.filter(cell => !selected[cell]);
          const seen = new Uint16Array(cells.length);
          let matched = false;
          visitHouseMatchings(cells, support, work, picked => {
            matched = true;
            for (let i = 0; i < cells.length; i++) seen[i] |= picked[i];
          });
          if (work.left < 0) return undefined;
          if (!matched) {
            if (trace) trace.failure = { house: houseIndex, sweep, cells, masks: cells.map(cell => support[cell]) };
            return null;
          }
          if (trace) {
            const removals = cells.flatMap((cell, i) => {
              const removed = next[cell] & ~seen[i];
              return removed ? [{ cell, removed }] : [];
            });
            if (removals.length) trace.steps.push({
              house: houseIndex, sweep, cells, masks: cells.map(cell => support[cell]), removals,
            });
          }
          cells.forEach((cell, i) => { next[cell] &= seen[i]; });
        }
        const empty = next.findIndex((value, cell) => !value && !selected[cell]);
        if (empty !== -1) {
          if (trace) trace.failure = { empty, sweep };
          return null;
        }
        if (next.every((value, cell) => value === support[cell])) return next;
        support = next;
      }
      return support;
    }

    function certify({ digits, pair, upperGreen, grey, top, lower, orange, red, overlap, witnesses }, sweeps = 0, collect = false) {
      const tupleMask = mask(digits);
      const required = masks.flatMap((value, cell) => value && !(value & ~tupleMask) ? [cell] : []);
      const support = Array.from({ length: 4 }, () => new Uint16Array(81));
      const totals = [0, 0, 0, 0];
      const models = [];
      const selected = new Uint8Array(81);
      const [one, two, three] = digits.map(digit => witnesses.get(digit));
      if ([one, two, three].some(choices => choices.length >= 1500)) return;

      let examined = 0;
      const workLimit = 250000;
      const matchingWork = { left: 600000 };
      // Keep a complete trace or announce that the display limit was reached.
      // The certificate itself runs against its existing work limits.
      let proofBranches = collect ? null : [];
      for (const a of one) for (const b of two) {
        if (a.occupied.some((bits, part) => bits & b.occupied[part])) continue;
        const occupied = a.occupied.map((bits, part) => bits | b.occupied[part]);
        for (const c of three) {
          if (++examined > workLimit) return;
          if (occupied.some((bits, part) => bits & c.occupied[part])) continue;
          if (required.some(cell => !((occupied[partAt(cell)] | c.occupied[partAt(cell)]) & bitAt(cell)))) continue;
          const choices = [a, b, c];
          choices.forEach(({ cells }, i) => cells.forEach(cell => { selected[cell] = digits[i]; }));
          const purple = lower.every(cell => pair.includes(selected[cell]));
          const gray = grey.every((cell, i) => selected[cell] && (masks[cell] & (1 << selected[upperGreen[i]]))
            && (masks[upperGreen[i]] & (1 << selected[cell])));
          const category = Number(purple) + 2 * Number(gray);
          if (proofBranches?.length === 320) proofBranches = null;
          const trace = proofBranches ? { tuple: Array.from(selected), category, steps: [] } : null;
          const remainder = sweeps ? remainingSupports(selected, occupied.map((bits, part) => bits | c.occupied[part]),
            digits, witnesses, matchingWork, sweeps, trace) : null;
          if (remainder === undefined) return;
          if (trace) {
            trace.passed = !sweeps || remainder !== null;
            if (trace.passed) trace.support = masks.map((value, cell) => selected[cell] ? 1 << selected[cell]
              : remainder ? remainder[cell] : value & ~tupleMask);
            if (trace.support) trace.support = Array.from(trace.support);
            proofBranches.push(trace);
          }
          if (sweeps && remainder === null) {
            for (const { cells } of choices) for (const cell of cells) selected[cell] = 0;
            continue;
          }

          totals[category]++;
          if (collect) {
            if (models.length >= 120) return;
            models.push({ selected: selected.slice(), remainder, category });
          }
          masks.forEach((value, cell) => {
            support[category][cell] |= selected[cell] ? 1 << selected[cell]
              : remainder ? remainder[cell] : value & ~tupleMask;
          });
          for (const { cells } of choices) for (const cell of cells) selected[cell] = 0;
        }
      }
      if (!totals[0] || !totals[1] || !totals[2]) return;
      if (collect) return models;
      const eliminations = candidateGrid.flatMap((_, cell) => grid[cell] ? [] : domains[cell]
        .filter(digit => (support[1][cell] & support[2][cell] & ~support[0][cell]) & (1 << digit))
        .map(digit => ({ cell, digit })));
      if (!eliminations.length) return !sweeps;
      const cells = [...top, ...lower, ...upperGreen, ...grey].sort((a, b) => a - b);
      results.push({
        tech: 'uniqueness-entangled-guardians', classification: 'Pincer–Tuple Guardians', type: 'double-guardian',
        cells, digits, eliminations,
        tuplePincer: { purple: [...top, ...lower], grey: [...upperGreen, ...grey], pair, orange, red, totals,
          remainingHouseMatches: Boolean(sweeps), branchProof: { overlap, branches: proofBranches } },
      });
    }

    function alignedExchanges(purple, grey, digits) {
      const tupleMask = mask(digits);
      const key = cells => cells.slice().sort((a, b) => a - b).join();
      const seen = new Set([key(purple), key(grey)]);
      const exchanges = [];
      for (const lineSet of [core.ROWS, core.COLS]) {
        for (let a = 0; a < 8; a++) for (let b = a + 1; b < 9; b++) {
          const common = lines.filter(i => {
            const bits = masks[lineSet[a][i]] & masks[lineSet[b][i]] & tupleMask;
            return Boolean(bits & (bits - 1));
          });
          function add(indices) {
            if (!inBand(a, Math.floor(b / 3)) && indices.some(i => !inBand(i, Math.floor(indices[0] / 3)))) return;
            const left = indices.map(i => lineSet[a][i]);
            const right = indices.map(i => lineSet[b][i]);
            const id = key([...left, ...right]);
            if (seen.has(id)) return;
            seen.add(id);
            exchanges.push({ left, right, cells: [...left, ...right] });
          }
          for (let i = 0; i < common.length - 1; i++) for (let j = i + 1; j < common.length; j++) {
            add([common[i], common[j]]);
            for (let k = j + 1; k < common.length; k++) add([common[i], common[j], common[k]]);
          }
        }
      }
      return exchanges;
    }

    function findThreeExchangeJoins(pincer) {
      const { digits, pair, top, lower, upperGreen, grey, orange, red } = pincer;
      const purple = [...top, ...lower];
      const greyTrade = [...upperGreen, ...grey];
      const exchanges = alignedExchanges(purple, greyTrade, digits);
      if (!exchanges.length) return;
      const models = certify(pincer, 1, true);
      if (!models) return;
      const rules = houses.map((_, index) => [index]);
      for (let a = 0; a < houses.length - 1; a++) for (let b = a + 1; b < houses.length; b++) {
        if (houses[a].some(cell => houses[b].includes(cell))) rules.push([a, b]);
      }
      const work = { left: 900000 };
      for (const model of models) {
        const { selected, category } = model;
        model.trades = new Map();
        if (category & 1) model.trades.set(0, pair);
        if (category & 2) model.trades.set(1, digits);
        exchanges.forEach(({ left, right }, index) => {
          const values = left.map(cell => selected[cell]);
          const other = right.map(cell => selected[cell]);
          if (values.some(digit => !digit) || mask(values) !== mask(other)) return;
          if (left.every((cell, i) => (masks[cell] & (1 << other[i])) && (masks[right[i]] & (1 << values[i])))) {
            model.trades.set(index + 2, values.sort((a, b) => a - b));
          }
        });
        model.checkedHouses = new Map();
        model.checkedRules = new Map();
      }
      const alternatives = [...new Set(models.flatMap(model => [...model.trades.keys()]))];
      if (alternatives.length < 3) return;

      function matches(model, house) {
        if (!model.checkedHouses.has(house)) {
          const cells = houses[house].filter(cell => !model.selected[cell]);
          const options = [];
          visitHouseMatchings(cells, model.remainder, work, picked => { options.push(picked.slice()); });
          model.checkedHouses.set(house, { cells, options });
        }
        return model.checkedHouses.get(house);
      }

      function rejects(model, ruleIndex) {
        if (model.checkedRules.has(ruleIndex)) return model.checkedRules.get(ruleIndex);
        const [a, b] = rules[ruleIndex];
        const left = matches(model, a);
        let fails = !left.options.length;
        if (!fails && b != null) {
          const right = matches(model, b);
          // Two partial matchings must agree at shared cells and obey peer
          // conflicts across the houses. A completion supplies such a pair.
          fails = !left.options.some(x => right.options.some(y => {
            if (--work.left < 0) return true;
            return left.cells.every((cell, i) => right.cells.every((other, j) => cell === other ? x[i] === y[j]
              : x[i] !== y[j] || !peers[cell].has(other)));
          }));
        }
        model.checkedRules.set(ruleIndex, fails);
        return fails;
      }

      function findChecks(cases, gaps, only, third) {
        const options = gaps.length ? rules.flatMap((_, i) => gaps.some(model => rejects(model, i)) ? [i] : []) : [];
        const checks = gaps.length ? options.flatMap((a, i) => [[a], ...options.slice(i + 1).map(b => [a, b])]) : [[]];
        for (const check of checks) {
          if (work.left < 0) return null;
          const passes = model => !check.some(i => rejects(model, i));
          if (gaps.some(passes) || !only.every(group => group.some(passes))) continue;
          const survivors = cases.filter(passes);
          if (work.left < 0) return null;
          // Exclude every pair of available aligned exchanges, including
          // alternative exchanges beyond the three selected for this proof.
          const pairCovers = alternatives.some((a, i) => alternatives.slice(i + 1)
            .some(b => survivors.every(model => model.trades.has(a) || model.trades.has(b))));
          if (pairCovers) continue;
          const counts = [0, 1, third].map(id => survivors.filter(model =>
            model.trades.has(id) && [0, 1, third].every(other => other === id || !model.trades.has(other))).length);
          return { check, counts, survivors };
        }
        return null;
      }

      for (let cell = 0; cell < 81 && work.left >= 0; cell++) {
        if (grid[cell]) continue;
        for (const digit of domains[cell]) {
          const bit = 1 << digit;
          const cases = models.filter(model => (model.selected[cell] ? 1 << model.selected[cell] : model.remainder[cell]) & bit);
          if (cases.length < 3 || !cases.some(model => model.trades.has(0) && !model.trades.has(1))
              || !cases.some(model => model.trades.has(1) && !model.trades.has(0))) continue;
          for (const third of alternatives.filter(id => id >= 2)) {
            const members = [0, 1, third];
            const gaps = cases.filter(model => members.every(id => !model.trades.has(id)));
            const only = members.map(id => cases.filter(model => model.trades.has(id)
              && members.every(other => other === id || !model.trades.has(other))));
            if (only.some(group => !group.length)) continue;
            const proof = findChecks(cases, gaps, only, third);
            if (!proof) continue;
            const thirdCells = exchanges[third - 2].cells;
            const thirdDigits = [...new Set(cases.flatMap(model => model.trades.get(third) || []))].sort((a, b) => a - b);
            const countSeats = proof.survivors.map(model => ({
              exchanges: members.flatMap((id, index) => model.trades.has(id) ? [index + 1] : []),
              digits: digits.map(value => ({
                digit: value,
                orange: orange.filter(seat => model.selected[seat] === value),
                red: red.filter(seat => model.selected[seat] === value),
              })),
            }));
            results.push({
              tech: 'uniqueness-entangled-guardians', classification: 'Pincer–Tuple Guardians', type: 'double-guardian',
              cells: [...new Set([...purple, ...greyTrade, ...thirdCells])].sort((a, b) => a - b),
              digits, eliminations: [{ cell, digit }],
              tuplePincer: { purple, grey: greyTrade, pair, orange, red, remainingHouseMatches: true,
                third: { cells: thirdCells, digits: thirdDigits }, checks: proof.check.map(i => rules[i]),
                counts: proof.counts, countSeats },
            });
            break;
          }
        }
      }
    }

    const checked = new Set();
    const witnesses = new Map();
    for (const transposed of [false, true]) {
      const cell = (row, col) => transposed ? 9 * col + row : 9 * row + col;
      const lockedTriple = cells => {
        const digits = [...new Set(cells.flatMap(i => domains[i]))].sort((a, b) => a - b);
        return digits.length === 3 ? digits : null;
      };
      for (const column of lines) for (const greenBand of bands) {
        const verticalGreen = lines.filter(row => inBand(row, greenBand)).map(row => cell(row, column));
        const digits = lockedTriple(verticalGreen);
        if (!digits) continue;
        const tupleMask = mask(digits);
        const stack = Math.floor(column / 3);
        const pincerCols = lines.filter(col => inBand(col, stack) && col !== column);
        for (const upperBand of bands.filter(band => band !== greenBand)) {
          const lowerBand = bands.find(band => band !== upperBand && band !== greenBand);
          for (const greenRow of lines.filter(row => inBand(row, upperBand))) {
            for (const greenStack of bands.filter(band => band !== stack)) {
              const greenCols = lines.filter(col => inBand(col, greenStack));
              const upperGreen = greenCols.map(col => cell(greenRow, col));
              if (upperGreen.some(i => domains[i].length < 2 || masks[i] & ~tupleMask)) continue;
              for (const topRow of lines.filter(row => row !== greenRow && inBand(row, upperBand))) {
                const top = pincerCols.map(col => cell(topRow, col));
                const pair = domains[top[0]];
                if (pair.length !== 2 || masks[top[0]] !== masks[top[1]] || masks[top[0]] & ~tupleMask) continue;
                const pairMask = masks[top[0]];
                for (const lowerRow of lines.filter(row => inBand(row, lowerBand))) {
                  const lower = pincerCols.map(col => cell(lowerRow, col));
                  if (lower.some(i => (masks[i] & pairMask) !== pairMask)) continue;
                  const grey = greenCols.map(col => cell(lowerRow, col));
                  if (grey.some((i, j) => domains[i].filter(digit => masks[upperGreen[j]] & (1 << digit)).length < 2)) continue;
                  const key = [...top, ...lower, ...upperGreen, ...grey].join();
                  if (checked.has(key)) continue;
                  checked.add(key);
                  const orange = [], red = [], overlap = [];
                  for (const row of lines.filter(row => inBand(row, lowerBand))) for (const col of lines) {
                    if (row !== lowerRow && !inBand(col, stack)) orange.push(cell(row, col));
                    if ((row === lowerRow) !== inBand(col, stack)) red.push(cell(row, col));
                    if (row === lowerRow && inBand(col, stack)) overlap.push(cell(row, col));
                  }
                  for (const digit of digits) if (!witnesses.has(digit)) witnesses.set(digit, placements(digit));
                  const pincer = { digits, pair, upperGreen, grey, top, lower, orange, red, overlap, witnesses };
                  if (certify(pincer)) certify(pincer, 4);
                  findThreeExchangeJoins(pincer);
                }
              }
            }
          }
        }
      }
    }
    const covered = new Set(results.filter(record => !record.tuplePincer.third)
      .flatMap(record => record.eliminations.map(({ cell, digit }) => cell * 10 + digit)));
    return results.filter(record => !record.tuplePincer.third
      || record.eliminations.every(({ cell, digit }) => !covered.has(cell * 10 + digit)));
  }

  function findEntangledGuardians(candidateGrid, { grid = [], layeredOnly = false } = {}) {
    const { results: certificates, unsupportedVariants } = findDoubleGuardianRectangles(candidateGrid, { grid, includeAll: true });
    if (unsupportedVariants?.length) return { results: [], unsupportedVariants };
    const peers = Array.from({ length: 81 }, (_, cell) => new Set(core.peersOf(cell)));
    const domains = peers.map((neighbors, cell) => grid[cell] ? [grid[cell]]
      : [...new Set(candidateGrid[cell] || [])].filter(digit => ![...neighbors].some(peer => grid[peer] === digit)));
    const tupleJoins = layeredOnly ? [] : findTuplePincerJoins(candidateGrid, grid, domains);
    if (certificates.length < 2) return { results: tupleJoins };
    const conflicts = (a, b) => a.cell === b.cell ? a.digit !== b.digit
      : a.digit === b.digit && peers[a.cell].has(b.cell);
    const atomKey = ({ cell, digit }) => cell * 10 + digit;
    const candidates = candidateGrid.flatMap((marks, cell) => grid[cell] ? []
      : (marks || []).filter(digit => ![...peers[cell]].some(peer => grid[peer] === digit))
        .map(digit => ({ cell, digit })));
    const makeComponents = includeOrange => certificates.map(record => ({
      record,
      // Every completion must realize one choice of a red seat in each house.
      ways: record.doubleGuardian.branches.flatMap(({ digit, lineSeats, secondSeats, additionalRedSeats = [], orangeCells, orangeDigit }) =>
        lineSeats.flatMap(cell => secondSeats.flatMap(other => {
          const proof = record.doubleGuardian;
          const atoms = [{ cell, digit }, { cell: other, digit }, ...additionalRedSeats.map(cell => ({ cell, digit }))];
          if (proof.escape) {
            atoms.push(proof.escape);
            if (includeOrange) atoms.push(...orangeCells.map(cell => ({ cell, digit: orangeDigit })));
          }
          // A one-copy cover also contributes a choice of exactly one orange seat.
          const orange = includeOrange && proof.orangeCount === 1 ? proof.orangeCells.filter(i =>
            grid[i] ? grid[i] === digit : candidateGrid[i]?.includes(digit)
              && ![...peers[i]].some(peer => grid[peer] === digit)) : [null];
          return orange.flatMap(i => {
            const placement = i === null ? atoms : [...atoms, { cell: i, digit }];
            return placement.some((a, j) => placement.slice(j + 1).some(b => conflicts(a, b)))
              ? [] : [{ digit, atoms: placement }];
          });
        }))),
    })).filter(({ ways }) => ways.length);
    const components = makeComponents(false);
    const blocks = (way, candidate) => way.atoms.some(atom => conflicts(atom, candidate));
    const compatibleWays = (a, b) => !a.atoms.some(u => b.atoms.some(v => conflicts(u, v)));
    function layeredSeatChoices(ways) {
      const splits = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
      for (const split of splits) {
        const pairs = split.map(([i, j]) => ways[i].flatMap(left =>
          ways[j].filter(right => compatibleWays(left, right)).map(right => ({ atoms: [...left.atoms, ...right.atoms] }))));
        if (pairs.some((pair, i) => !pair.length
          || pair.length === ways[split[i][0]].length * ways[split[i][1]].length)) continue;
        if (common(pairs[0]).some(a => common(pairs[1]).some(b => conflicts(a, b)))) continue;

        const clashes = new Map();
        const pending = new Set();
        for (const [i, left] of pairs[0].entries()) for (const [j, right] of pairs[1].entries()) {
          const pairing = i * pairs[1].length + j;
          pending.add(pairing);
          for (const a of left.atoms) for (const b of right.atoms) {
            if (!conflicts(a, b)) continue;
            const key = `${atomKey(a)}:${atomKey(b)}`;
            if (!clashes.has(key)) clashes.set(key, { a, b, pairings: new Set() });
            clashes.get(key).pairings.add(pairing);
          }
        }
        const cover = [];
        // Keep the published proof short. Every pairing must be covered even
        // if the greedy selection fails to find a short certificate.
        while (pending.size && cover.length < 4) {
          const best = [...clashes.values()].reduce((best, clash) => {
            const count = [...clash.pairings].filter(pairing => pending.has(pairing)).length;
            return count > best.count ? { clash, count } : best;
          }, { count: 0 });
          if (!best.clash) break;
          const { a, b, pairings } = best.clash;
          cover.push([a, b]);
          for (const pairing of pairings) pending.delete(pairing);
        }
        if (pending.size) continue;
        const choices = pairs.map((pair, side) => {
          const signatures = [...new Map(pair.map(({ atoms }) => {
            const indices = cover.flatMap((clash, index) =>
              atoms.some(atom => atomKey(atom) === atomKey(clash[side])) ? [index] : []);
            return [indices.join(), indices];
          })).values()];
          return signatures.filter(indices => !signatures.some(other =>
            other.length < indices.length && other.every(index => indices.includes(index))));
        });
        if (choices.every(layer => layer.length >= 2)) return { split, cover, choices };
      }
      return null;
    }
    const pairWitness = (left, right) => {
      for (const a of left) for (const b of right) if (compatibleWays(a, b)) return [a, b];
      return null;
    };
    function jointWitness(ways, links) {
      const order = ways.map((options, index) => ({ options, index })).sort((a, b) => a.options.length - b.options.length);
      const picked = [];
      function visit(depth) {
        if (depth === order.length) return true;
        const { options, index } = order[depth];
        for (const way of options) {
          if (!picked.every((other, i) => {
            const previous = order[i].index;
            return links && !links.some(edge => edge.includes(index) && edge.includes(previous))
              || compatibleWays(way, other);
          })) continue;
          picked.push(way);
          if (visit(depth + 1)) return true;
          picked.pop();
        }
        return false;
      }
      if (!visit(0)) return null;
      const witness = [];
      order.forEach(({ index }, i) => { witness[index] = picked[i]; });
      return witness;
    }
    const common = ways => ways[0].atoms.filter(atom => ways.every(way => way.atoms.some(other => atomKey(atom) === atomKey(other))));
    const joinSeatWays = (left, right) => left.flatMap(a =>
      right.filter(b => compatibleWays(a, b)).map(b => ({ atoms: [...a.atoms, ...b.atoms] })));
    function coveringSeats(seats, ways) {
      const needed = new Set(ways);
      const cover = [];
      while (needed.size) {
        const best = seats.reduce((best, atom) => {
          const blocked = [...needed].filter(way => blocks(way, atom));
          return blocked.length > best.blocked.length ? { atom, blocked } : best;
        }, { blocked: [] });
        if (!best.blocked.length) return null;
        cover.push(best.atom);
        for (const way of best.blocked) needed.delete(way);
      }
      return cover;
    }
    function threeLayerProof(ways, counts) {
      const indices = [0, 1, 2, 3, 4];
      const joins = ways.map((left, i) => ways.map((right, j) =>
        i === j ? [] : joinSeatWays(left, right)));
      let best = null;
      for (const shared of indices) {
        const rest = indices.filter(i => i !== shared);
        for (let a = 0; a < rest.length; a++) for (let b = 0; b < rest.length; b++) {
          if (a === b) continue;
          const [x, y] = [rest[a], rest[b]];
          const split = [[shared, x], rest.filter(i => i !== x && i !== y), [y, shared]];
          const layers = split.map(([i, j]) => joins[i][j]);
          if (layers.some((layer, index) => {
            const [i, j] = split[index];
            return !layer.length || layer.length === ways[i].length * ways[j].length;
          })) continue;
          const witnesses = [[0, 1], [0, 2], [1, 2]].map(([i, j]) => pairWitness(layers[i], layers[j]));
          if (witnesses.some(witness => !witness)) continue;
          const combined = joinSeatWays(layers[0], layers[1]);
          const seats = common(combined);
          const thirdAtoms = [...new Map(layers[2].flatMap(way => way.atoms)
            .map(atom => [atomKey(atom), atom])).values()];
          for (const forced of thirdAtoms) {
            const closing = coveringSeats(combined.flatMap(way => way.atoms).filter(atom => conflicts(atom, forced)), combined);
            if (!closing || closing.length > 3) continue;
            const missing = layers[2].filter(way => !way.atoms.some(atom => atomKey(atom) === atomKey(forced)));
            if (!missing.length) continue;
            const premises = coveringSeats(seats, missing);
            if (!premises || premises.length > 3 || layers[2].every(way => premises.some(atom => blocks(way, atom)))) continue;
            const red = counts[y].doubleGuardian.branches.some(branch => branch.digit === forced.digit
              && [...branch.lineSeats, ...branch.secondSeats, ...(branch.additionalRedSeats || [])].includes(forced.cell));
            const score = premises.length + closing.length - Number(red) - Number(closing.some(atom => atom.cell === forced.cell));
            if (!best || score < best.score) best = { split, shared, premises, forced, closing, witnesses, score };
          }
        }
      }
      return best;
    }
    const omissions = ways => [...new Set(ways.map(way => way.digit))].sort((a, b) => a - b);
    const targets = candidates.filter(candidate => !components.some(({ ways }) => ways.every(way => blocks(way, candidate))));
    const sectors = components.filter(({ record }) => record.doubleGuardian.orangeHouses?.length && !record.doubleGuardian.escape);
    const results = [];

    for (let i = 0; i < sectors.length; i++) for (let j = i + 1; j < sectors.length; j++) {
      const [a, b] = [sectors[i], sectors[j]];
      if (a.record.cells.join() === b.record.cells.join()
        || a.record.doubleGuardian.orangeCells.join() === b.record.doubleGuardian.orangeCells.join()) continue;
      const compatible = a.ways.map(x => b.ways.map(y => !x.atoms.some(u => y.atoms.some(v => conflicts(u, v)))));
      if (!compatible.some(row => row.some(Boolean)) || compatible.every(row => row.every(Boolean))) continue;

      const proofs = targets.flatMap(candidate => {
        const left = a.ways.filter(way => !blocks(way, candidate));
        const right = b.ways.filter(way => !blocks(way, candidate));
        if (left.some(x => right.some(y => compatible[a.ways.indexOf(x)][b.ways.indexOf(y)]))) return [];
        const forcedLeft = common(left), forcedRight = common(right);
        const leftConflict = forcedLeft.find(u => forcedRight.some(v => conflicts(u, v)));
        return [{
          candidate,
          omissions: [left, right].map(omissions),
          conflict: leftConflict ? [leftConflict, forcedRight.find(v => conflicts(leftConflict, v))] : null,
        }];
      });
      if (!proofs.length) continue;
      const trade = [a.record, b.record];
      results.push({
        tech: 'uniqueness-entangled-guardians', classification: 'Entangled Guardians', type: 'double-guardian',
        cells: [...new Set(trade.flatMap(record => record.cells))].sort((x, y) => x - y),
        digits: [...new Set(trade.flatMap(record => record.digits))].sort((x, y) => x - y),
        entangledGuardians: { trade, proofs },
        eliminations: proofs.map(proof => proof.candidate),
      });
    }

    const full = makeComponents(true);
    const sectorCounts = full.filter(({ record }) => record.doubleGuardian.orangeHouses?.length
      && record.doubleGuardian.orangeCount === 1 && !record.doubleGuardian.escape);
    const joinable = [...sectorCounts, ...full.filter(({ record }) => record.doubleGuardian.escape)];
    const genericJoinable = full.filter(({ record }) =>
      record.doubleGuardian.orangeHouses?.length || record.doubleGuardian.escape);
    const threeLayerResults = [];
    const genericLayeredResults = [];
    // General N-way layer search.  The existing 3/4/5-construct forms have
    // shorter named certificates; this bounded pass extends the same finite
    // count-branch rule to larger collections and keeps only minimal sets:
    // every N-1 subset has a compatible witness, while all N have none.
    if (layeredOnly && genericJoinable.length >= 6) {
      const maxGenericLayers = Math.min(9, genericJoinable.length);
      const maxGenericResults = 12;
      for (const candidate of targets) {
        if (genericLayeredResults.length >= maxGenericResults) break;
        const available = genericJoinable.map(component => component.ways.filter(way => !blocks(way, candidate)));
        if (available.some(ways => !ways.length)) continue;
        for (let targetSize = 6; targetSize <= maxGenericLayers; targetSize += 1) {
          if (genericLayeredResults.length >= maxGenericResults) break;
          const selected = [];
          const visit = start => {
            if (genericLayeredResults.length >= maxGenericResults) return;
            if (selected.length === targetSize) {
              const trade = selected.map(index => genericJoinable[index].record);
              const orangeKeys = trade.map(record => record.doubleGuardian.orangeCells.join());
              if (new Set(trade.map(record => record.cells.join())).size !== targetSize
                || new Set(orangeKeys).size < 2) return;
              const ways = selected.map(index => available[index]);
              if (jointWitness(ways)) return;
              const subsetWitnesses = ways.map((_, omitted) =>
                jointWitness(ways.filter((__, index) => index !== omitted)));
              if (subsetWitnesses.some(witness => !witness)) return;
              const orangeFrequency = new Map();
              for (const key of orangeKeys) orangeFrequency.set(key, (orangeFrequency.get(key) || 0) + 1);
              const sharedOrange = [...orangeFrequency.entries()]
                .filter(([, count]) => count > 1)
                .map(([key]) => key.split(',').filter(Boolean).map(Number));
              const redFrequency = new Map();
              for (const record of trade) {
                for (const cell of [...new Set(record.doubleGuardian.branches.flatMap(branch => [
                  ...branch.lineSeats,
                  ...branch.secondSeats,
                  ...(branch.additionalRedSeats || []),
                ]))]) redFrequency.set(cell, (redFrequency.get(cell) || 0) + 1);
              }
              const sharedRed = [...redFrequency.entries()]
                .filter(([, count]) => count > 1)
                .map(([cell]) => Number(cell));
              genericLayeredResults.push({
                tech: 'uniqueness-layered-entangled-guardians',
                classification: 'Layered Entangled Guardians',
                type: 'double-guardian',
                cells: [...new Set(trade.flatMap(record => record.cells))].sort((a, b) => a - b),
                digits: [...new Set(trade.flatMap(record => record.digits))].sort((a, b) => a - b),
                layered: {
                  trade,
                  proof: {
                    candidate,
                    generic: {
                      requiredCount: targetSize,
                      omittedWitnesses: subsetWitnesses,
                      sharedOrange,
                      sharedRed,
                    },
                  },
                },
                eliminations: [candidate],
              });
              return;
            }
            for (let index = start; index <= joinable.length - (targetSize - selected.length); index += 1) {
              const record = genericJoinable[index].record;
              if (selected.some(previous => {
                const other = genericJoinable[previous].record;
                return other.cells.join() === record.cells.join()
                  || other.doubleGuardian.orangeCells.join() === record.doubleGuardian.orangeCells.join();
              })) continue;
              selected.push(index);
              visit(index + 1);
              selected.pop();
              if (genericLayeredResults.length >= maxGenericResults) return;
            }
          };
          visit(0);
        }
      }
    }
    if (layeredOnly && joinable.length >= 5) for (const candidate of targets) {
      const narrowed = joinable.map(component => component.ways.filter(way => !blocks(way, candidate)));
      if (narrowed.some(ways => !ways.length)) continue;
      function select(indices, start) {
        if (indices.length === 5) {
          const ways = indices.map(i => narrowed[i]);
          const counts = indices.map(i => joinable[i].record);
          if (jointWitness(ways) || !jointWitness(indices.map(i => joinable[i].ways))) return null;
          const countWitnesses = ways.map((_, i) => jointWitness(ways.filter((_, j) => i !== j)));
          if (countWitnesses.some(witness => !witness)) return null;
          const threeLayers = threeLayerProof(ways, counts);
          if (!threeLayers) return null;
          return {
            tech: 'uniqueness-layered-entangled-guardians',
            classification: 'Layered Entangled Guardians',
            type: 'double-guardian',
            cells: [...new Set(counts.flatMap(record => record.cells))].sort((a, b) => a - b),
            digits: [...new Set(counts.flatMap(record => record.digits))].sort((a, b) => a - b),
            layered: { trade: counts, proof: { candidate, threeLayers, countWitnesses } },
            eliminations: [candidate],
          };
        }
        for (let i = start; i <= joinable.length - 5 + indices.length; i++) {
          const record = joinable[i].record;
          if (indices.some(j => joinable[j].record.cells.join() === record.cells.join()
            || joinable[j].record.doubleGuardian.orangeCells.join() === record.doubleGuardian.orangeCells.join())) continue;
          const result = select([...indices, i], i + 1);
          if (result) return result;
        }
        return null;
      }
      const record = select([], 0);
      if (record) threeLayerResults.push(record);
    }
    const pairIndices = [[0, 1], [0, 2], [1, 2]];
    const fourCountLinks = [...pairIndices, [0, 3], [1, 3], [2, 3]];
    const countIndices = [0, 1, 2, 3];
    const stars = countIndices.map(center => fourCountLinks.filter(edge => edge.includes(center)));
    const paths = fourCountLinks.flatMap(([left, right]) => {
      const [first, second] = countIndices.filter(index => index !== left && index !== right);
      return [
        [[left, right], [left, first], [right, second]],
        [[left, right], [left, second], [right, first]],
      ];
    });
    if (joinable.length >= 3) {
      for (const candidate of targets) {
        const remaining = new Map(full.map(component => [component, component.ways.filter(way => !blocks(way, candidate))]));
        // Reject the candidate if *any* available one- or two-count proof suffices.
        if (full.some((a, i) => remaining.get(a).length === 0
          || full.slice(i + 1).some(b => !pairWitness(remaining.get(a), remaining.get(b))))) continue;
        for (let i = 0; i < joinable.length; i++) for (let j = i + 1; j < joinable.length; j++) for (let k = j + 1; k < joinable.length; k++) {
          const selected = [joinable[i], joinable[j], joinable[k]];
          const trade = selected.map(component => component.record);
          const escapeCount = trade.filter(record => record.doubleGuardian.escape).length;
          if (new Set(trade.map(record => record.cells.join())).size !== 3
            || new Set(trade.map(record => record.doubleGuardian.orangeCells.join())).size !== 3) continue;
          const ways = selected.map(component => remaining.get(component));
          if (jointWitness(ways) || !jointWitness(selected.map(component => component.ways))) continue;

          let path = null;
          if (escapeCount) {
            const indices = [0, 1, 2];
            const isRed = (index, { cell, digit }) => trade[index].doubleGuardian.branches.some(branch =>
              branch.digit === digit && (branch.lineSeats.includes(cell) || branch.secondSeats.includes(cell)));
            for (const source of indices.filter(index => trade[index].doubleGuardian.escape)) {
              const others = indices.filter(index => index !== source);
              for (const premise of common(ways[source]).filter(atom => isRed(source, atom))) {
                for (const middle of others) {
                  const target = others.find(index => index !== middle);
                  const narrowed = ways[middle].filter(way => !blocks(way, premise));
                  if (!narrowed.length || narrowed.length === ways[middle].length) continue;
                  const mandatory = common(narrowed);
                  const blocked = ways[target].map(way => {
                    const red = way.atoms.find(atom => isRed(target, atom)
                      && mandatory.some(other => conflicts(atom, other)));
                    return red && { red, by: mandatory.find(atom => conflicts(atom, red)) };
                  });
                  if (!blocked.every(Boolean)) continue;
                  const forced = mandatory.filter(atom => blocked.some(({ by }) => atom === by)).map(atom => ({
                    ...atom,
                    role: isRed(middle, atom) ? 'red'
                      : atom.cell === trade[middle].doubleGuardian.escape?.cell ? 'escape' : 'orange',
                  }));
                  const opposing = [...new Map(blocked.map(({ red }) => [atomKey(red), red])).values()]
                    .sort((a, b) => atomKey(a) - atomKey(b));
                  path = { source, middle, target, premise, forced, opposing, omissions: omissions(narrowed) };
                  break;
                }
                if (path) break;
              }
              if (path) break;
            }
          }
          let link = null;
          // Where possible, explain the rejected triple by one forced placement
          // narrowing both of the other proofs, then an unavoidable peer clash.
          for (let n = 0; n < 3 && !path && !link; n++) for (const pivot of common(ways[n])) {
            const others = [0, 1, 2].filter(i => i !== n);
            const [left, right] = others.map(index => ways[index].filter(way => !blocks(way, pivot)));
            if (!left.length || !right.length || pairWitness(left, right)) continue;
            const forced = common(left).find(atom => right.every(way => blocks(way, atom)));
            if (!forced) continue;
            const opposing = [...new Map(right.map(way => way.atoms.find(atom => conflicts(atom, forced)))
              .map(atom => [atomKey(atom), atom])).values()].sort((a, b) => atomKey(a) - atomKey(b));
            link = { source: n, pivot, others, omissions: [left, right].map(omissions), forced, opposing };
            break;
          }
          results.push({
            tech: 'uniqueness-entangled-guardians', classification: 'Entangled Guardians', type: 'double-guardian',
            cells: [...new Set(trade.flatMap(record => record.cells))].sort((a, b) => a - b),
            digits: [...new Set(trade.flatMap(record => record.digits))].sort((a, b) => a - b),
            entangledGuardians: { trade, proofs: [{ candidate, omissions: ways.map(omissions), link, path,
              pairWitnesses: pairIndices.map(([x, y]) => pairWitness(ways[x], ways[y])) }] },
            eliminations: [candidate],
          });
        }

        if (joinable.length < 4) continue;
        let smaller = false;
        for (let i = 0; i < full.length && !smaller; i++) for (let j = i + 1; j < full.length && !smaller; j++) {
          for (let k = j + 1; k < full.length; k++) {
            if (!jointWitness([full[i], full[j], full[k]].map(component => remaining.get(component)))) {
              smaller = true;
              break;
            }
          }
        }
        if (smaller) continue;

        for (let i = 0; i < sectorCounts.length; i++) for (let j = i + 1; j < joinable.length; j++) {
          for (let k = j + 1; k < joinable.length; k++) for (let l = k + 1; l < joinable.length; l++) {
            const selected = [joinable[i], joinable[j], joinable[k], joinable[l]];
            const trade = selected.map(component => component.record);
            if (new Set(trade.map(record => record.cells.join())).size !== 4
              || new Set(trade.map(record => record.doubleGuardian.orangeCells.join())).size !== 4) continue;
            const ways = selected.map(component => remaining.get(component));
            if (jointWitness(ways) || !jointWitness(selected.map(component => component.ways))) continue;
            // Dropping links relaxes the proof. A failing tree therefore
            // suffices, even if the full compatibility graph has a cycle.
            const tree = trade.some(record => record.doubleGuardian.escape)
              ? [...stars, ...paths].find(edges => !jointWitness(ways, edges))
                ?.map(([left, right]) => [Math.min(left, right), Math.max(left, right)])
                .sort(([left, right], [otherLeft, otherRight]) => left - otherLeft || right - otherRight)
              : null;

            const routes = [];
            // A single forced placement from one count can fix an atom of a
            // second count. Look for two such routes that use disjoint pairs.
            for (let source = 0; source < 4; source++) for (const premise of common(ways[source])) {
              for (let target = 0; target < 4; target++) {
                if (target === source) continue;
                const filtered = ways[target].filter(way => !blocks(way, premise));
                if (!filtered.length || filtered.length === ways[target].length) continue;
                const before = new Set(common(ways[target]).map(atomKey));
                for (const forced of common(filtered)) if (!before.has(atomKey(forced))) {
                  routes.push({ source, target, premise, forced });
                }
              }
            }
            let links = null;
            for (const a of routes) {
              const b = routes.find(b => new Set([a.source, a.target, b.source, b.target]).size === 4
                && conflicts(a.forced, b.forced));
              if (b) { links = [a, b]; break; }
            }
            results.push({
              tech: 'uniqueness-entangled-guardians', classification: 'Entangled Guardians', type: 'double-guardian',
              cells: [...new Set(trade.flatMap(record => record.cells))].sort((a, b) => a - b),
              digits: [...new Set(trade.flatMap(record => record.digits))].sort((a, b) => a - b),
              entangledGuardians: { trade, proofs: [{ candidate, omissions: ways.map(omissions), links, tree,
                ...(layeredOnly && !links && { seatChoices: layeredSeatChoices(ways) }),
                tripleWitnesses: ways.map((_, index) => jointWitness(ways.filter((_, i) => i !== index))) }] },
              eliminations: [candidate],
            });
          }
        }
      }
    }
    if (!results.length && !threeLayerResults.length && !genericLayeredResults.length) return { results: tupleJoins };
    const type5 = [
      ...findUniquenessType5(candidateGrid).results,
      ...findExtendedUniquenessType2And5(candidateGrid).results.filter(record => record.type === 5),
      ...findDoubleDoubleTrades(candidateGrid, { grid }).results,
    ];
    const covered = new Set(type5.flatMap(record => record.eliminations.map(atomKey)));
    return { results: [...tupleJoins,
      ...genericLayeredResults.filter(record => !covered.has(atomKey(record.eliminations[0]))),
      ...threeLayerResults.filter(record => !covered.has(atomKey(record.eliminations[0]))), ...results.flatMap(record => {
      const proofs = record.entangledGuardians.proofs.filter(proof => !covered.has(atomKey(proof.candidate)));
      if (layeredOnly) return proofs.flatMap(proof => {
        // Each count is necessary in the local proof.
        if ((!proof.links && !proof.seatChoices) || !proof.tripleWitnesses?.every(Boolean)) return [];
        return [{
          ...record,
          tech: 'uniqueness-layered-entangled-guardians',
          classification: 'Layered Entangled Guardians',
          entangledGuardians: undefined,
          layered: { trade: record.entangledGuardians.trade, proof },
          eliminations: [proof.candidate],
        }];
      });
      return proofs.length ? [{ ...record, entangledGuardians: { ...record.entangledGuardians, proofs },
        eliminations: proofs.map(proof => proof.candidate) }] : [];
    })] };
  }

  function findDoubleDoubleTrades(candidateGrid, { grid = [] } = {}) {
    const unsupportedVariants = ['diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive']
      .filter(name => core.getVariantSettings?.()[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const peers = Array.from({ length: 81 }, (_, cell) => core.peersOf(cell));
    const domains = peers.map((neighbors, cell) => grid[cell] ? []
      : [...new Set(candidateGrid?.[cell] || [])].filter(digit => !neighbors.some(peer => grid[peer] === digit)));
    const units = [...core.ROWS, ...core.COLS, ...core.BOXES];
    const rowOf = cell => Math.floor(cell / 9);
    const colOf = cell => cell % 9;
    const boxOf = cell => Math.floor(cell / 27) * 3 + Math.floor((cell % 9) / 3);
    const found = new Map();

    function certify(cells, pair, rectangles, pivots) {
      const escapes = cells.filter(cell => domains[cell].length === 3);
      if (escapes.length !== 2) return;
      const digit = domains[escapes[0]].find(value => !pair.includes(value));
      if (!domains[escapes[1]].includes(digit)) return;

      // Both colours must occur once in every affected house.
      const affected = units.map(unit => cells.filter(cell => unit.includes(cell))).filter(group => group.length);
      if (affected.some(group => group.length !== 2)) return;
      const sides = new Map([[cells[0], 0]]);
      for (const [cell, side] of sides) for (const group of affected) {
        if (!group.includes(cell)) continue;
        const other = group.find(peer => peer !== cell);
        if (!sides.has(other)) sides.set(other, 1 - side);
        else if (sides.get(other) === side) return;
      }
      if (sides.size !== cells.length) return;
      const eliminations = peers[escapes[0]].filter(cell => !sides.has(cell)
        && peers[escapes[1]].includes(cell) && domains[cell].includes(digit))
        .map(cell => ({ cell, digit }));
      if (!eliminations.length) return;

      const key = `${pair.join(',')}:${cells.join(',')}:${digit}`;
      const existing = found.get(key);
      // Prefer a decomposition that shows an elimination at a cancelled cell.
      const covers = shared => eliminations.filter(item => shared.includes(item.cell)).length;
      if (existing && covers(existing.doubleDouble.pivots) >= covers(pivots)) return;
      found.set(key, {
        tech: 'uniqueness-double-double', classification: 'Double Double', type: 'double-guardian',
        size: cells.length, digits: pair, cells, eliminations,
        doubleDouble: {
          pivot: pivots[0], pivots, escapes, digit, rectangles,
          fillings: [0, 1].map(side => cells.map(cell => pair[sides.get(cell) ^ side])),
        },
      });
    }

    for (let pivot = 0; pivot < 81; pivot++) {
      const row = Math.floor(pivot / 9), column = pivot % 9;
      const byPair = new Map();
      for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
        if (r === row || c === column) continue;
        const corners = [row * 9 + c, r * 9 + column, r * 9 + c];
        if (new Set([pivot, ...corners].map(boxOf)).size !== 2) continue;
        if (corners.some(cell => domains[cell].length < 2 || domains[cell].length > 3)) continue;
        const anchor = corners.find(cell => domains[cell].length === 2);
        if (anchor === undefined) continue;
        const pair = domains[anchor].slice().sort((a, b) => a - b);
        if (!corners.every(cell => pair.every(digit => domains[cell].includes(digit)))) continue;
        const key = pair.join(',');
        if (!byPair.has(key)) byPair.set(key, { pair, rectangles: [] });
        byPair.get(key).rectangles.push(corners);
      }

      for (const { pair, rectangles } of byPair.values()) {
        for (let i = 0; i < rectangles.length; i++) for (let j = i + 1; j < rectangles.length; j++) {
          const left = rectangles[i], right = rectangles[j];
          if (left.some(cell => right.includes(cell))) continue;
          const cells = [...left, ...right].sort((a, b) => a - b);
          certify(cells, pair, [left, right].map(group => [pivot, ...group].sort((a, b) => a - b)), [pivot]);
        }
      }
    }

    function isRectangle(cells) {
      return new Set(cells).size === 4 && new Set(cells.map(rowOf)).size === 2
        && new Set(cells.map(colOf)).size === 2 && new Set(cells.map(boxOf)).size === 2;
    }

    function certifyThreeRectangles(path, pair) {
      // Fold each end rectangle's three consecutive cells into its fourth
      // corner. Two disjoint folds must leave the middle rectangle.
      const ears = path.flatMap((_, i) => {
        const corners = [path[i], path[(i + 1) % 8], path[(i + 2) % 8]];
        const [first, middle, last] = corners;
        const pivot = rowOf(first) === rowOf(middle)
          ? rowOf(last) * 9 + colOf(first) : rowOf(first) * 9 + colOf(last);
        const rectangle = [...corners, pivot];
        return !path.includes(pivot) && isRectangle(rectangle) ? [{ corners, pivot, rectangle }] : [];
      });
      for (let i = 0; i < ears.length; i++) for (let j = i + 1; j < ears.length; j++) {
        const [a, b] = [ears[i], ears[j]];
        if (a.corners.some(cell => b.corners.includes(cell))) continue;
        const middle = path.filter(cell => !a.corners.includes(cell) && !b.corners.includes(cell))
          .concat(a.pivot, b.pivot);
        if (!isRectangle(middle)) continue;
        const ordered = [a, b].sort((x, y) => Math.min(...x.rectangle) - Math.min(...y.rectangle));
        certify(path.slice().sort((x, y) => x - y), pair,
          [ordered[0].rectangle, middle, ordered[1].rectangle].map(group => group.slice().sort((x, y) => x - y)),
          ordered.map(ear => ear.pivot));
      }
    }

    function certifyFourRectangles(path, pair) {
      const cells = path.slice().sort((a, b) => a - b);
      function fold(cycle, rectangles, pivots) {
        if (cycle.length === 4) {
          if (isRectangle(cycle)) certify(cells, pair,
            [...rectangles, cycle].map(group => group.slice().sort((a, b) => a - b)), pivots);
          return;
        }
        for (let i = 0; i < cycle.length; i++) {
          const rotated = cycle.slice(i).concat(cycle.slice(0, i));
          const [first, middle, last] = rotated;
          const pivot = rowOf(first) === rowOf(middle)
            ? rowOf(last) * 9 + colOf(first) : rowOf(first) * 9 + colOf(last);
          if (cells.includes(pivot) || pivots.includes(pivot)) continue;
          const rectangle = [first, middle, last, pivot];
          if (isRectangle(rectangle)) fold([pivot, ...rotated.slice(3)], [...rectangles, rectangle], [...pivots, pivot]);
        }
      }
      fold(path, [], []);
    }

    for (let a = 1; a <= 8; a++) for (let b = a + 1; b <= 9; b++) {
      const pair = [a, b];
      const eligible = domains.flatMap((marks, cell) => marks.length >= 2 && marks.length <= 3
        && pair.every(digit => marks.includes(digit)) ? [cell] : []);
      if (eligible.filter(cell => domains[cell].length === 2).length < 6) continue;
      const extras = new Map();
      for (const cell of eligible.filter(i => domains[i].length === 3)) {
        const extra = domains[cell].find(digit => !pair.includes(digit));
        if (!extras.has(extra)) extras.set(extra, []);
        extras.get(extra).push(cell);
      }
      for (const [extra, escapes] of extras) {
        if (escapes.length < 2) continue;
        const pool = eligible.filter(i => domains[i].length === 2 || domains[i].includes(extra));
        const rows = core.ROWS.map(row => row.filter(i => pool.includes(i)));
        const cols = core.COLS.map(col => col.filter(i => pool.includes(i)));
        const rowCount = rows.filter(row => row.length >= 2).length;
        const colCount = cols.filter(col => col.length >= 2).length;
        const binaryCount = pool.filter(cell => domains[cell].length === 2).length;
        for (const size of [8, 10]) {
          if (rowCount < size / 2 || colCount < size / 2 || binaryCount < size - 2) continue;
          for (const start of pool) {
            const path = [start];
            function walk(nEscapes) {
              if (path.length === size) {
                if (nEscapes === 2) {
                  if (size === 8) certifyThreeRectangles(path, pair);
                  else certifyFourRectangles(path, pair);
                }
                return;
              }
              const cell = path[path.length - 1];
              const neighbors = path.length % 2 ? rows[rowOf(cell)] : cols[colOf(cell)];
              for (const peer of neighbors) {
                if (peer <= start || path.includes(peer)) continue;
                if ((path.length === size - 1) !== (colOf(peer) === colOf(start))) continue;
                const nextEscapes = nEscapes + (domains[peer].length === 3 ? 1 : 0);
                if (nextEscapes > 2 || nextEscapes + size - 1 - path.length < 2) continue;
                if (path.filter(i => rowOf(i) === rowOf(peer)).length >= 2
                  || path.filter(i => colOf(i) === colOf(peer)).length >= 2
                  || path.filter(i => boxOf(i) === boxOf(peer)).length >= 2) continue;
                path.push(peer);
                walk(nextEscapes);
                path.pop();
              }
            }
            walk(domains[start].length === 3 ? 1 : 0);
          }
        }
      }
    }
    return { results: [...found.values()] };
  }

  function certifyHiddenRectangleInternal(cells, signs, locks, target, digit, locked, candidates, peers, mixed = false) {
    const expected = new Map(cells.map((cell, index) => [cell, signs[index] > 0 ? digit : locked]));
    if (expected.get(target) !== digit) return null;
    const placements = [{ cell: target, digit }];
    const assigned = new Map([[target, digit]]);
    const houseLocks = [];
    const bivalueCells = [];

    function place(cell, value) {
      if (expected.get(cell) !== value) return false;
      placements.push({ cell, digit: value });
      assigned.set(cell, value);
      return true;
    }

    for (let cursor = 0; cursor < placements.length; cursor += 1) {
      const { cell, digit: value } = placements[cursor];
      for (const lock of locks) {
        const lockDigit = lock.digit ?? locked;
        const blocked = lock.seats.find(seat => (seat === cell && value !== lockDigit)
          || (mixed && value === lockDigit && peers[cell].has(seat)));
        if (blocked === undefined) continue;
        const other = lock.seats.find(seat => seat !== blocked);
        if (assigned.has(other)) continue;
        if (!place(other, lockDigit)) return null;
        houseLocks.push(lock);
      }
      for (const other of cells) {
        if (assigned.has(other) || candidates[other].size !== 2 || !peers[cell].has(other)
          || !candidates[other].has(digit) || !candidates[other].has(locked)) continue;
        if (!place(other, value === digit ? locked : digit)) return null;
        bivalueCells.push(other);
      }
    }
    return assigned.size === cells.length && houseLocks.length
      ? { houseLocks, bivalueCells, placements }
      : null;
  }

  function* hiddenRectangleHouseCovers(cells, locks) {
    const byCell = new Map(cells.map(cell => [cell, locks.filter(lock => lock.seats.includes(cell))]));
    if (cells.some(cell => !byCell.get(cell).length)
      || cells.every(cell => byCell.get(cell).some(lock => !lock.guardians.length))) return;
    const selected = [];
    const coverage = new Uint8Array(81);
    const visited = new Set();

    function* visit(houses) {
      if (visited.has(houses)) return;
      visited.add(houses);
      if (selected.some(lock => lock.seats.every(cell => coverage[cell] > 1))) return;
      let next;
      for (const cell of cells) {
        if (coverage[cell]) continue;
        const choices = byCell.get(cell);
        if (!next || choices.length < next.length) next = choices;
      }
      if (!next) {
        yield [...selected].sort((a, b) => a.house - b.house);
        return;
      }
      for (const lock of next) {
        selected.push(lock);
        for (const cell of lock.seats) coverage[cell] += 1;
        yield* visit(houses | (1 << lock.house));
        for (const cell of lock.seats) coverage[cell] -= 1;
        selected.pop();
      }
    }

    yield* visit(0);
  }

  function certifyHiddenFish(cells, signs, locks, target, peers, candidates) {
    if (!cells.includes(target)
      || cells.some((cell, index) => signs[index] < 0 && candidates[cell].size !== 2)) return null;
    const fishSeats = [1, -1].map(sign => cells.filter((_, index) => signs[index] === sign));
    const on = new Set([target]);
    const used = [];
    for (const cell of on) {
      for (const lock of locks) {
        const blocked = lock.seats.find(seat => peers[cell].has(seat));
        if (blocked === undefined) continue;
        const next = lock.seats.find(seat => seat !== blocked);
        if (on.has(next)) continue;
        if (!fishSeats[0].includes(next)) return null;
        on.add(next);
        used.push(lock);
      }
    }
    return used.length && fishSeats[0].every(cell => on.has(cell))
      ? { fishSeats, houseLocks: used, trial: [...on] }
      : null;
  }

  function findHiddenRectangles(candidateGrid, { onProgress, external = false, type4 = false, type7 = false, fish = false } = {}) {
    const unsupportedVariants = ['diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive']
      .filter(name => core.getVariantSettings?.()[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const units = classicUnits();
    const candidates = Array.from({ length: 81 }, (_, cell) => new Set(candidateGrid?.[cell] || []));
    const housesByCell = candidates.map((_, cell) =>
      units.flatMap((unit, house) => unit.includes(cell) ? [house] : []));
    const peers = candidates.map((_, cell) => new Set(core.peersOf(cell)));
    const locations = Array.from({ length: 10 }, (_, digit) =>
      units.map(unit => unit.filter(cell => candidates[cell].has(digit))));
    const results = new Map();
    let states = 0;

    for (let locked = 1; locked <= 9; locked += 1) {
      for (let digit = 1; digit <= 9; digit += 1) {
        if (locked === digit) continue;
        const locks = locations[fish ? digit : locked].flatMap((seats, house) => {
          if (seats.length !== 2 || !seats.every(cell => candidates[cell].has(fish ? locked : digit))) return [];
          return [{ house, seats, guardians: locations[digit][house].filter(cell => !seats.includes(cell)) }];
        });
        if (!locks.length) continue;
        const secondLocks = type7 ? locations[digit].flatMap((seats, house) =>
          seats.length === 2 && seats.every(cell => candidates[cell].has(locked))
            ? [{ house, seats, digit }] : []) : [];
        if (type7 && !secondLocks.length) continue;
        const internalLocks = type7 ? [...locks, ...secondLocks] : locks;
        const bivalues = candidates.flatMap((values, cell) =>
          values.size === 2 && values.has(locked) && values.has(digit) ? [cell] : []);

        for (const [target, values] of candidates.entries()) {
          if (values.size < 2 || !values.has(digit)) continue;
          const usable = external ? locks.filter(lock => lock.guardians.every(cell => peers[target].has(cell))) : [];
          const pairedLocks = type4 ? locks.filter(({ seats }) =>
            seats[0] === target && seats.every(cell => candidates[cell].size > 2)) : [];
          const canUseInternal = !external && (type4 ? pairedLocks.length > 0
            : fish ? values.size > 2 && values.has(locked)
              : type7 ? values.has(locked) : locks.some(lock => lock.seats.includes(target)));
          if (!external && !canUseInternal) continue;
          if (!canUseInternal && !usable.some(lock => lock.guardians.length)) continue;
          const pool = [...new Set(type4 ? [...pairedLocks.flatMap(lock => lock.seats), ...bivalues] : canUseInternal
            ? [...internalLocks.flatMap(lock => lock.seats), ...bivalues, ...(type7 || fish ? [target] : [])]
            : usable.flatMap(lock => lock.seats))].sort((a, b) => a - b);
          const seatsByHouse = units.map((_, house) => pool.filter(cell => housesByCell[cell].includes(house)));
          const members = new Map();
          const counts = new Uint8Array(units.length);
          const balances = new Int8Array(units.length);
          const visited = new Set();

          function add(cell, sign, start) {
            if (cell < start || members.has(cell) || (cell === target && sign < 0)
              || (sign > 0 && peers[target].has(cell))) return;
            const houses = housesByCell[cell];
            if (houses.some(house => counts[house] === 2)) return;
            members.set(cell, sign);
            for (const house of houses) {
              counts[house] += 1;
              balances[house] += sign;
            }
            visit(start);
            for (const house of houses) {
              counts[house] -= 1;
              balances[house] -= sign;
            }
            members.delete(cell);
          }

          function visit(start) {
            const cells = [...members.keys()].sort((a, b) => a - b);
            const signs = cells.map(cell => members.get(cell));
            const stateKey = cells.map((cell, index) => cell + ':' + signs[index]).join(',');
            if (visited.has(stateKey)) return;
            visited.add(stateKey);
            states += 1;
            if ((states & 8191) === 0) {
              onProgress?.({ stage: fish ? 'hidden-rectangle-type-6'
                : type7 ? 'hidden-rectangle-type-7' : type4 ? 'hidden-rectangle-type-4'
                : external ? 'hidden-rectangle-type-2-5' : 'hidden-rectangle-type-1',
                states, results: results.size });
            }
            let next = null;
            for (let house = 0; house < units.length; house += 1) {
              if (!balances[house]) continue;
              if (members.size === 18) return;
              const sign = -balances[house];
              const choices = seatsByHouse[house].filter(cell => cell >= start && !members.has(cell)
                && (cell !== target || sign > 0) && (sign < 0 || !peers[target].has(cell))
                && housesByCell[cell].every(unit => counts[unit] < 2));
              if (!choices.length) return;
              if (!next || choices.length < next.choices.length) next = { sign, choices };
            }
            if (next) {
              for (const cell of next.choices) add(cell, next.sign, start);
              return;
            }
            if (!TARGET_SIZES.has(cells.length) || !tradeIsBalanced(cells, signs, units)
              || !variantAssignmentIsLegal(cells, signs, [digit, locked])) return;
            const tradeLocks = (external ? usable : internalLocks).filter(lock => lock.seats.every(cell => members.has(cell)));
            const digits = [digit, locked].sort((a, b) => a - b);
            const key = digits.join(',') + '/' + cells.join(',') + '/' + target + ':' + digit;
            function report(houseLocks, internal, fishProof) {
              let guardianGroups = external ? [...new Map(houseLocks.filter(lock => lock.guardians.length)
                .map(({ guardians }) => [guardians.join(','), guardians])).values()] : [];
              guardianGroups = guardianGroups.filter(group => !guardianGroups.some(other =>
                group.length < other.length && group.every(cell => other.includes(cell))));
              const guardianCells = [...new Set(guardianGroups.flat())].sort((a, b) => a - b);
              const type = fish ? 6 : type7 ? 7 : type4 ? 4 : internal ? 1 : guardianGroups.length === 1 ? 2 : 5;
              const seatKey = houseLocks.map(lock => lock.seats.join(',')).sort().join('|');
              const guardianKey = guardianGroups.map(group => group.join(',')).sort().join('|');
              const proofKey = internal ? key : [key, seatKey, guardianKey].join('/');
              if (results.has(proofKey)) return;
              results.set(proofKey, {
                tech: `hidden-rectangle-type-${type}`, classification: `Hidden Rectangle Type ${type}`,
                type: `hidden-rectangle-${type}`, size: cells.length, digits, cells,
                lockedDigit: fish ? digit : locked, guardianDigit: digit, guardianCells, guardianGroups, houseLocks,
                ...(fishProof ? { fishSeats: fishProof.fishSeats, fishTrial: fishProof.trial } : {}),
                ...(internal ? { internalProof: {
                  bivalueCells: internal.bivalueCells, placements: internal.placements,
                } } : {}),
                assignments: [signs.map(sign => sign > 0 ? digit : locked),
                  signs.map(sign => sign > 0 ? locked : digit)],
                eliminations: (type4 ? houseLocks[0].seats : [target]).map(cell => ({ cell, digit })),
              });
            }
            if (fish) {
              const proof = certifyHiddenFish(cells, signs, tradeLocks, target, peers, candidates);
              if (proof) report(proof.houseLocks, null, proof);
            } else if (type4) {
              // Either target taking the other digit forces the locked digit
              // into its mate. The remaining trade cells already hold the pair.
              for (const lock of pairedLocks) {
                if (lock.seats.every(cell => members.has(cell))
                  && cells.every(cell => lock.seats.includes(cell) || candidates[cell].size === 2)) {
                  report([lock]);
                }
              }
            } else if (external) {
              for (const houseLocks of hiddenRectangleHouseCovers(cells, tradeLocks)) report(houseLocks);
            } else {
              const certify = selectedLocks => certifyHiddenRectangleInternal(cells, signs, selectedLocks,
                target, digit, locked, candidates, peers, type7);
              const internal = certify(tradeLocks);
              if (type7 && internal && (
                !digits.every(value => internal.houseLocks.some(lock => (lock.digit ?? locked) === value))
                || digits.some(value => certify(tradeLocks.filter(lock => (lock.digit ?? locked) === value))))) return;
              if (internal) report(internal.houseLocks, internal);
            }
          }

          for (const start of pool) {
            add(start, 1, start);
            add(start, -1, start);
          }
        }
      }
    }
    return { results: [...results.values()].sort((a, b) => a.size - b.size), stats: { states } };
  }

  function findHiddenRectangleType3(candidateGrid, { mode = 'ahs', onProgress } = {}) {
    const unsupportedVariants = ['diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive']
      .filter(name => core.getVariantSettings?.()[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };
    const minNodes = { ahs: 1, xz: 2, xy: 3, chain: 4 }[mode];
    if (!minNodes) throw new Error('Unknown Hidden Rectangle Type 3 search');
    const maxNodes = mode === 'chain' ? 8 : minNodes;
    const units = classicUnits();
    const candidates = Array.from({ length: 81 }, (_, cell) => candidateGrid?.[cell] || []);
    const unitByCell = candidates.map((_, cell) =>
      units.flatMap((unit, house) => unit.includes(cell) ? [house] : []));
    const nodes = core.ahsConstructor(candidates, { searchLimit: true, onProgress })
      .filter(node => node.ahsDigits.length >= 2);
    const byCell = candidates.map(() => []);
    for (const node of nodes) for (const cell of node.ahsAllCells) byCell[cell].push(node);
    const results = new Map();
    const trades = new Map();
    let states = 0;

    function findTrades(terminal, hole) {
      const pair = terminal.ahsDigits;
      const seats = terminal.ahsAllCells.filter(cell => cell !== hole);
      const key = pair.join(',') + '/' + seats.join(',') + '/' + hole;
      if (trades.has(key)) return trades.get(key);
      const found = new Map();
      trades.set(key, found);
      if (!seats.every(cell => pair.every(digit => candidates[cell].includes(digit)))
        || !seats.some(cell => candidates[cell].length > 2)) return found;
      const domains = candidates.map((values, cell) => cell !== hole
        && (seats.includes(cell) || values.length === 2)
        && pair.every(digit => values.includes(digit)) ? [1, 2] : []);
      walkExtendedTrades({
        domains, units, unitByCell,
        isRoof: candidates.map(() => false), start: seats[0],
        digitMask: 3, minCells: 4, maxCells: 18,
        onState() { states += 1; },
        accept(cells) {
          if (!TARGET_SIZES.has(cells.length) || !cells.includes(seats[1])) return;
          const templates = exposedPairTemplates(cells, pair);
          if (!templates) return;
          const signs = templates[0].map(digit => digit === pair[0] ? 1 : -1);
          if (tradeIsBalanced(cells, signs, units)) found.set(cells.join(','), { cells, templates });
        },
      });
      return found;
    }

    for (const terminal of nodes) {
      if (terminal.ahsDigits.length !== 2) continue;
      const digits = terminal.ahsDigits;
      for (const hole of terminal.ahsAllCells) {
        for (const { cells, templates } of findTrades(terminal, hole).values()) {
          const tradeCells = new Set(cells);
          const seenTargets = new Set();
          const path = [{ node: terminal, hole }];

          function visit() {
            const { node, hole } = path[path.length - 1];
            states += 1;
            if ((states & 8191) === 0) onProgress?.({ stage: 'hidden-rectangle-type-3', states, results: results.size });
            if (path.length >= minNodes) {
              const ahsLocks = [...path].reverse();
              const ahsRecords = ahsLocks.map(entry => entry.node);
              for (const digit of candidates[hole]) {
                const atom = hole + ':' + digit;
                if (node.ahsDigits.includes(digit) || seenTargets.has(atom)) continue;
                // Check that the trial admits the trade locally. A failed
                // house matching is an ordinary contradiction, not a UR.
                if (!templates.some(assignment => core.ahsXyHasPlacement(candidates, ahsRecords,
                  [{ cell: hole, digit }, ...cells.map((cell, index) => ({ cell, digit: assignment[index] }))]))) continue;
                const key = [digits.join(','), cells.join(','), atom,
                  ahsLocks.map(entry => [entry.node.ahsAllCells.join(','), entry.node.ahsDigits.join(','), entry.hole].join(':')).join('|')].join('/');
                seenTargets.add(atom);
                results.set(key, {
                  tech: 'hidden-rectangle-type-3', classification: 'Hidden Rectangle Type 3',
                  type: 'hidden-rectangle-3', mode, size: cells.length, cells, digits, ahsLocks, ahsRecords,
                  eliminations: [{ cell: hole, digit }],
                });
              }
            }
            if (path.length >= maxNodes) return;
            for (const previous of byCell[hole]) {
              if (previous.ahsSector === node.ahsSector || path.some(entry => entry.node === previous)
                || previous.ahsAllCells.some(cell => tradeCells.has(cell))
                || previous.ahsAllCells.filter(cell => node.ahsAllCells.includes(cell)).length !== 1) continue;
              // Occupying the shared seat with any digit of the preceding
              // AHS must spend the following AHS's only spare seat.
              if (previous.ahsDigits.some(digit =>
                candidates[hole].includes(digit) && node.ahsDigits.includes(digit))) continue;
              for (const entry of previous.ahsAllCells) {
                if (path.some(item => item.hole === entry)) continue;
                path.push({ node: previous, hole: entry });
                visit();
                path.pop();
              }
            }
          }

          visit();
        }
      }
    }
    return { results: [...results.values()], stats: { states } };
  }

  function* hiddenGuardianAhsSupports(nodes, candidates, linked) {
    if (!linked) {
      for (const node of nodes) yield { nodes: [node], targetCells: node.ahsAllCells };
      return;
    }
    const byCell = candidates.map(() => []);
    for (const node of nodes) for (const cell of node.ahsAllCells) byCell[cell].push(node);
    for (const first of nodes) for (const bridge of first.ahsAllCells) {
      for (const second of byCell[bridge]) {
        if (first.ahsSector === second.ahsSector
          || first.ahsAllCells.filter(cell => second.ahsAllCells.includes(cell)).length !== 1
          || first.ahsDigits.some(digit => second.ahsDigits.includes(digit) && candidates[bridge].includes(digit))) continue;
        yield { nodes: [first, second], bridge, targetCells: first.ahsAllCells.filter(cell => cell !== bridge) };
      }
    }
  }

  function findHiddenRectangleGuardianTrade(candidateGrid, { onProgress, linked = false } = {}) {
    const unsupportedVariants = ['diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive']
      .filter(name => core.getVariantSettings?.()[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };
    const units = classicUnits();
    const candidates = Array.from({ length: 81 }, (_, cell) => candidateGrid?.[cell] || []);
    const peers = candidates.map((_, cell) => new Set(core.peersOf(cell)));
    const unitByCell = candidates.map((_, cell) => units.flatMap((unit, house) => unit.includes(cell) ? [house] : []));
    const locations = Array.from({ length: 10 }, (_, digit) =>
      units.map(unit => unit.filter(cell => candidates[cell].includes(digit))));
    const locksByDigit = locations.map((digitHouses, digit) => units.flatMap((_, house) => {
      if (digitHouses[house].length < 2) return [];
      return locations.flatMap((houses, lockedDigit) => {
        const seats = houses[house];
        return lockedDigit !== digit && seats.length === 2 && seats.every(cell => digitHouses[house].includes(cell))
          ? [{ house, seats, lockedDigit, guardians: digitHouses[house].filter(cell => !seats.includes(cell)) }]
          : [];
      });
    }));
    const nodes = core.ahsConstructor(candidates, { searchLimit: true, onProgress })
      .filter(node => node.ahsDigits.length >= 2);
    const results = new Map();
    let states = 0;

    const type = linked ? 9 : 8;
    for (const { nodes: support, targetCells, bridge } of hiddenGuardianAhsSupports(nodes, candidates, linked)) {
      const [first] = support;
      const ahs = support[support.length - 1];
      const ahsCells = new Set(support.flatMap(node => node.ahsAllCells));
      for (const target of targetCells) for (const trialDigit of candidates[target]) {
        if (first.ahsDigits.includes(trialDigit)) continue;
        const trial = { cell: target, digit: trialDigit };
        if (!core.ahsXyHasPlacement(candidates, support, trial)) continue;
        for (const digit of ahs.ahsDigits) {
          const simple = { ...ahs, ahsDigits: [digit] };
          const gate = new Map();
          let ahsForcedSeats;
          function guardianOff(cell) {
            if (cell === target) return 'trial';
            if (!gate.has(cell)) {
              const joint = [trial, { cell, digit }];
              const touchesAhs = ahsCells.has(cell)
                || support.some(node => node.ahsAllCells.some(seat =>
                  candidates[seat].includes(digit) && peers[cell].has(seat)));
              const off = touchesAhs && !core.ahsXyHasPlacement(candidates, support, joint);
              const needsMatching = off && (linked
                ? support.every(node => core.ahsXyHasPlacement(candidates, [node], joint))
                : core.ahsXyHasPlacement(candidates, [simple], joint))
                && core.ahsXyHasPlacement(candidates, support, { cell, digit });
              gate.set(cell, off ? (needsMatching ? 'matching' : 'link') : null);
            }
            return gate.get(cell);
          }
          const usable = locksByDigit[digit].filter(lock =>
            lock.seats.every(cell => !ahsCells.has(cell)) && lock.guardians.every(cell => guardianOff(cell)));
          const pairedDigits = new Set(usable.filter(lock =>
            lock.guardians.some(cell => guardianOff(cell) === 'matching')).map(lock => lock.lockedDigit));

          for (const lockedDigit of pairedDigits) {
            const locks = usable.filter(lock => lock.lockedDigit === lockedDigit);
            const eligible = new Set(locks.flatMap(lock => lock.seats));
            if (eligible.size < 4) continue;
            const digits = [digit, lockedDigit].sort((a, b) => a - b);
            const domains = candidates.map((_, cell) => eligible.has(cell) ? [1, 2] : []);
            const seenTrades = new Set();
            const isRoof = candidates.map(() => false);
            for (const start of eligible) {
              walkExtendedTrades({
                domains, units, unitByCell, isRoof, start, digitMask: 3, minCells: 4, maxCells: 18,
                onState() {
                  states += 1;
                  if ((states & 8191) === 0) onProgress?.({
                    stage: `hidden-rectangle-type-${type}`, states, results: results.size,
                  });
                },
                accept(cells) {
                  const trade = cells.join(',');
                  if (!TARGET_SIZES.has(cells.length) || seenTrades.has(trade)) return;
                  seenTrades.add(trade);
                  if (!cells.some(cell => candidates[cell].length > 2)) return;
                  const templates = exposedPairTemplates(cells, digits);
                  if (!templates || !tradeIsBalanced(cells, templates[0].map(d => d === digit ? 1 : -1), units)) return;
                  if (!templates.some(values => core.ahsXyHasPlacement(candidates, support, [trial,
                    ...cells.map((cell, index) => ({ cell, digit: values[index] }))]))) return;
                  const tradeLocks = locks.filter(lock => lock.seats.every(cell => cells.includes(cell)));
                  for (const houseLocks of hiddenRectangleHouseCovers(cells, tradeLocks)) {
                    const guardianCells = [...new Set(houseLocks.flatMap(lock => lock.guardians))].sort((a, b) => a - b);
                    const ahsGuardians = guardianCells.filter(cell => guardianOff(cell) === 'matching');
                    if (!ahsGuardians.length) continue;
                    const supportKey = support.map(node => node.ahsAllCells.join(',') + ':' + node.ahsDigits.join(',')).join('|');
                    const key = [digits.join(','), trade, target, trialDigit, digit, guardianCells.join(','), supportKey,
                      houseLocks.map(lock => lock.seats.join(',')).sort().join('|')].join('/');
                    if (results.has(key)) continue;
                    ahsForcedSeats ??= ahs.ahsAllCells.filter(cell => candidates[cell].includes(digit)
                      && core.ahsXyHasPlacement(candidates, support, [trial, { cell, digit }]));
                    results.set(key, {
                      tech: `hidden-rectangle-type-${type}`, classification: `Hidden Rectangle Type ${type}`,
                      type: `hidden-rectangle-${type}`, size: cells.length, digits, cells, lockedDigit, houseLocks,
                      guardianDigit: digit, guardianCells, ahsGuardians, ahsRecord: first, ahsForcedSeats,
                      ...(linked ? { ahsRecords: support, ahsBridge: bridge } : {}),
                      eliminations: [trial],
                    });
                  }
                },
              });
            }
          }
        }
      }
    }
    return { results: [...results.values()], stats: { states } };
  }

  function findHiddenRectangleType9(candidateGrid, options) {
    const report = findHiddenRectangleGuardianTrade(candidateGrid, { ...options, linked: true });
    if (!report.results.length) return report;
    const moveKey = ({ cells, digits, eliminations: [{ cell, digit }] }) =>
      [cells.join(','), digits.join(','), cell, digit].join('/');
    const singleMoves = new Set(findHiddenRectangleGuardianTrade(candidateGrid).results.map(moveKey));
    const byProof = new Map();
    for (const record of report.results) {
      const move = moveKey(record);
      if (singleMoves.has(move)) continue;
      const seats = record.houseLocks.map(lock => lock.seats.join(',')).sort().join('|');
      const key = [move, record.guardianDigit, record.guardianCells.join(','), record.ahsBridge, seats].join('/');
      if (!byProof.has(key)) byProof.set(key, []);
      byProof.get(key).push(record);
    }
    // A larger AHS in the same proof can restate a smaller one. Keep
    // different guardian covers, but suppress these larger restatements.
    return { ...report, results: [...byProof.values()].flatMap(proofs => proofs.filter(record =>
      !proofs.some(other => other !== record
        && other.ahsRecords.some((node, index) => node.ahsDigits.length < record.ahsRecords[index].ahsDigits.length)
        && other.ahsRecords.every((node, index) => {
          const larger = record.ahsRecords[index];
          return node.ahsDigits.every(digit => larger.ahsDigits.includes(digit))
            && node.ahsAllCells.every(cell => larger.ahsAllCells.includes(cell));
        })))) };
  }

  function findHiddenRectangleType6(candidateGrid, options = {}) {
    const unsupportedVariants = ['diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive']
      .filter(name => core.getVariantSettings?.()[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const units = classicUnits();
    const candidates = Array.from({ length: 81 }, (_, cell) => new Set(candidateGrid?.[cell] || []));
    const results = [];
    for (let digit = 1; digit <= 9; digit += 1) {
      const linksByCell = candidates.map(() => []);
      for (const [house, unit] of units.entries()) {
        const seats = unit.filter(cell => candidates[cell].has(digit));
        if (seats.length !== 2 || seats.some(cell => candidates[cell].size < 2)) continue;
        const lock = { house, seats };
        for (const cell of seats) linksByCell[cell].push(lock);
      }

      const visited = new Set();
      for (const [start, links] of linksByCell.entries()) {
        if (!links.length || visited.has(start)) continue;
        const cells = [start];
        const signsByCell = new Map([[start, 1]]);
        const houseLocks = [];
        visited.add(start);
        // Each two-seat house requires opposite truth values for the fish
        // digit. A spanning tree suffices to certify both placements.
        for (let cursor = 0; cursor < cells.length; cursor += 1) {
          const cell = cells[cursor];
          for (const lock of linksByCell[cell]) {
            const next = lock.seats.find(seat => seat !== cell);
            if (visited.has(next)) continue;
            visited.add(next);
            cells.push(next);
            signsByCell.set(next, -signsByCell.get(cell));
            houseLocks.push(lock);
          }
        }
        if (!TARGET_SIZES.has(cells.length)) continue;
        cells.sort((a, b) => a - b);
        const signs = cells.map(cell => signsByCell.get(cell));
        if (!tradeIsBalanced(cells, signs, units)) continue;

        for (const other of candidates[start]) {
          if (other === digit || !cells.every(cell => candidates[cell].has(other))) continue;
          const targets = cells.filter(cell => candidates[cell].size > 2);
          if (!targets.length) continue;
          const targetSign = signsByCell.get(targets[0]);
          if (!targets.every(cell => signsByCell.get(cell) === targetSign)) continue;
          if (!variantAssignmentIsLegal(cells, signs, [digit, other])) continue;
          results.push({
            tech: 'hidden-rectangle-type-6', classification: 'Hidden Rectangle Type 6',
            type: 'hidden-rectangle-6', size: cells.length, digits: [digit, other].sort((a, b) => a - b),
            cells, lockedDigit: digit, guardianCells: [], houseLocks,
            fishSeats: [targetSign, -targetSign].map(sign => cells.filter(cell => signsByCell.get(cell) === sign)),
            eliminations: targets.map(cell => ({ cell, digit })),
          });
        }
      }
    }
    const fullFishKeys = new Set(results.flatMap(record => record.eliminations.map(({ cell, digit }) =>
      [record.digits.join(','), record.cells.join(','), cell, digit].join('/'))));
    const conditional = findHiddenRectangles(candidateGrid, { ...options, fish: true });
    for (const record of conditional.results) {
      const { cell, digit } = record.eliminations[0];
      if (!fullFishKeys.has([record.digits.join(','), record.cells.join(','), cell, digit].join('/'))) {
        results.push(record);
      }
    }
    const trades = new Map();
    for (const proof of results) {
      const key = proof.digits.join(',') + '/' + proof.cells.join(',');
      if (!trades.has(key)) trades.set(key, []);
      trades.get(key).push(proof);
    }
    const grouped = [...trades.values()].map(proofs => {
      const [first] = proofs;
      if (proofs.length === 1) return first;
      const eliminations = [...new Map(proofs.flatMap(proof => proof.eliminations)
        .map(item => [item.cell + ':' + item.digit, item])).values()];
      eliminations.sort((a, b) => a.cell - b.cell || a.digit - b.digit);
      return {
        ...first,
        fishProofs: proofs.map(({ lockedDigit, houseLocks, fishSeats, fishTrial }) =>
          ({ lockedDigit, houseLocks, fishSeats, fishTrial })),
        eliminations,
      };
    });
    return { results: grouped, stats: conditional.stats };
  }

  // Avoidable Hidden Rectangle Type 1. A solved non-given floor is restored
  // to the two trade digits, then the ordinary hidden-rectangle proof is
  // checked against that partial state. The reported elimination remains on
  // the current pencilmarks.
  function findAvoidableHiddenRectangle(candidateGrid, grid = [], givens = [], options = {},
    hiddenOptions = {}, allowedTypes = new Set([1])) {
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [];
    const seen = new Set();
    const validRectangle = (r1, r2, c1, c2) => {
      const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
      const boxes = new Set(cells.map(cell => Math.floor(Math.floor(cell / 9) / 3) * 3
        + Math.floor((cell % 9) / 3)));
      return boxes.size === 2 ? cells : null;
    };
    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = validRectangle(r1, r2, c1, c2);
        if (!cells) continue;
        const orientations = [
          [[cells[0], cells[1]], [cells[2], cells[3]]],
          [[cells[2], cells[3]], [cells[0], cells[1]]],
          [[cells[0], cells[2]], [cells[1], cells[3]]],
          [[cells[1], cells[3]], [cells[0], cells[2]]],
        ];
        for (const [floor, ceiling] of orientations) {
          if (!floor.every(cell => grid[cell]) || ceiling.some(cell => grid[cell])) continue;
          if (floor.some(cell => original.has(cell)) || ceiling.some(cell => original.has(cell))) continue;
          const digits = [grid[floor[0]], grid[floor[1]]];
          if (!digits[0] || !digits[1] || digits[0] === digits[1]) continue;
          const virtual = candidateGrid.map(values => [...(values || [])]);
          for (const cell of floor) {
            virtual[cell] = [...new Set([...virtual[cell], ...digits])].sort((a, b) => a - b);
          }
          const hidden = findHiddenRectangles(virtual, { ...options, ...hiddenOptions });
          for (const record of hidden.results || []) {
            const hiddenType = Number(String(record.type).replace('hidden-rectangle-', ''));
            if (!allowedTypes.has(hiddenType)
              || [...record.cells].sort((a, b) => a - b).join(',') !== [...cells].sort((a, b) => a - b).join(',')) continue;
            const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
            if (!eliminations.length) continue;
            const key = JSON.stringify([cells.slice().sort((a, b) => a - b), floor, eliminations]);
            if (seen.has(key)) continue;
            seen.add(key);
            results.push({
              ...record, eliminations,
              tech: 'uniqueness-avoidable-hidden-type-' + hiddenType,
              classification: 'Avoidable Hidden Rectangle Type ' + hiddenType + '.1',
              type: 'avoidable-hidden-' + hiddenType,
              floor: [...floor],
              ceiling: [...ceiling],
              originalCells: [...cells],
              avoidable: true,
              proof: {
                statement: 'restoring the non-given solved floor creates the hidden rectangle trade',
                restoredFloor: floor.map(cell => ({ cell, digit: grid[cell] })),
              },
            });
          }
        }
      }
    return { mode: 'Avoidable Hidden Rectangle', results };
  }

  function findAvoidableHiddenRectangleType1(candidateGrid, grid = [], givens = [], options = {}) {
    const unsupportedVariants = ['diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive']
      .filter(name => core.getVariantSettings?.()[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const restored = findAvoidableHiddenRectangle(candidateGrid, grid, givens, options, {}, new Set([1]));
    const units = classicUnits();
    const candidates = Array.from({ length: 81 }, (_, cell) =>
      new Set(grid[cell] || givens[cell] ? [] : candidateGrid?.[cell] || []));
    const peers = candidates.map((_, cell) => new Set(core.peersOf(cell)));
    const locksByDigit = Array.from({ length: 10 }, (_, digit) => units.flatMap((unit, house) => {
      if (!digit || unit.some(cell => grid[cell] === digit || givens[cell] === digit)) return [];
      const seats = unit.filter(cell => candidates[cell].has(digit));
      return seats.length === 2 ? [{ house, seats, digit }] : [];
    }));
    const missingDigitResults = [];
    const boxOf = cell => Math.floor(Math.floor(cell / 9) / 3) * 3 + Math.floor((cell % 9) / 3);

    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
        if (new Set(cells.map(boxOf)).size !== 2 || cells.some(cell => !candidates[cell].size)) continue;
        for (const locked of candidates[cells[0]]) {
          if (!cells.every(cell => candidates[cell].has(locked))) continue;
          const locks = locksByDigit[locked].filter(lock => lock.seats.every(cell => cells.includes(cell)));
          if (!locks.length) continue;
          for (let digit = 1; digit <= 9; digit += 1) {
            if (digit === locked || cells.filter(cell => candidates[cell].has(digit)).length !== 3) continue;
            const absent = cells.find(cell => !candidates[cell].has(digit));
            // Both sides of the trade must preserve the puzzle's original clues.
            if (cells.some(cell => [...peers[cell]].some(peer => givens[peer] === digit || givens[peer] === locked))) continue;
            for (const target of cells) {
              if (!candidates[target].has(digit) || candidates[target].size <= 2
                || !peers[target].has(absent) || cells[3 - cells.indexOf(target)] === absent) continue;
              const signs = cells.map((cell, index) => cell === target || cells[3 - index] === target ? 1 : -1);
              const internal = certifyHiddenRectangleInternal(cells, signs, locks,
                target, digit, locked, candidates, peers, true);
              if (!internal) continue;
              const assignment = signs.map(sign => sign > 0 ? digit : locked);
              const digits = [locked, digit].sort((a, b) => a - b);
              const { houseLocks, bivalueCells, placements } = internal;
              missingDigitResults.push({
                tech: 'uniqueness-avoidable-hidden-type-1',
                classification: 'Avoidable Hidden Rectangle Type 1.1',
                type: 'avoidable-hidden-1', size: 4, digits, cells,
                floor: [], ceiling: [absent], avoidable: true,
                lockedDigit: locked, houseLocks, internalProof: { bivalueCells, placements },
                assignments: [assignment, assignment.map(value => value === digit ? locked : digit)],
                eliminations: [{ cell: target, digit }],
                proof: {
                  statement: 'assuming the target digit forces a swappable trade through live sector locks',
                  missingCell: absent, missingDigit: digit, lockedDigit: locked,
                },
              });
            }
          }
        }
      }
    return { mode: 'Avoidable Hidden Rectangle', results: [...restored.results, ...missingDigitResults] };
  }

  function findAvoidableHiddenRectangleType2And5(candidateGrid, grid = [], givens = [], options = {}) {
    const unsupportedVariants = ['diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive']
      .filter(name => core.getVariantSettings?.()[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const restored = findAvoidableHiddenRectangle(candidateGrid, grid, givens, options, { external: true }, new Set([2, 5]));
    const units = classicUnits();
    const live = Array.from({ length: 81 }, (_, cell) =>
      new Set(grid[cell] || givens[cell] ? [] : candidateGrid?.[cell] || []));
    const peers = live.map((_, cell) => new Set(core.peersOf(cell)));
    const locations = Array.from({ length: 10 }, (_, digit) => units.map(unit =>
      unit.some(cell => grid[cell] === digit || givens[cell] === digit)
        ? [] : unit.filter(cell => live[cell].has(digit))));
    const boxOf = cell => Math.floor(cell / 27) * 3 + Math.floor((cell % 9) / 3);
    const results = new Map();
    let states = 0;

    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
        if (new Set(cells.map(boxOf)).size !== 2 || cells.some(cell => live[cell].size < 2)) continue;
        const openDigits = Array.from({ length: 10 }, (_, digit) =>
          cells.filter(cell => live[cell].has(digit)));
        const full = openDigits.flatMap((seats, digit) => seats.length === 4 ? [digit] : []);
        const partial = openDigits.flatMap((seats, digit) => seats.length === 3 ? [digit] : []);
        if (!full.length || !partial.length) continue;
        const sectors = units.flatMap((unit, house) => {
          const seats = cells.filter(cell => unit.includes(cell));
          return seats.length === 2 ? [{ house, seats }] : [];
        });

        for (const absentDigit of partial) for (const fullDigit of full) {
          const missingCell = cells.find(cell => !live[cell].has(absentDigit));
          const assignment = cells.map((cell, index) =>
            (index === 0 || index === 3) === (missingCell === cells[0] || missingCell === cells[3])
              ? fullDigit : absentDigit);
          const swap = assignment.map(digit => digit === fullDigit ? absentDigit : fullDigit);
          const digits = [fullDigit, absentDigit].sort((a, b) => a - b);
          const assignmentSigns = assignment.map(value => value === fullDigit ? 1 : -1);
          if (!variantAssignmentIsLegal(cells, assignmentSigns, [fullDigit, absentDigit])) continue;
          for (const guardianDigit of digits) {
            const lockedDigit = digits.find(digit => digit !== guardianDigit);
            const locks = sectors.flatMap(({ house, seats }) => {
              const lockedSeats = locations[lockedDigit][house];
              const guardianSeats = locations[guardianDigit][house];
              if (!lockedSeats.length || !guardianSeats.some(cell => seats.includes(cell))
                || lockedSeats.some(cell => !seats.includes(cell))) return [];
              return [{ house, seats, lockedSeats,
                guardians: guardianSeats.filter(cell => !seats.includes(cell)) }];
            });
            for (const houseLocks of hiddenRectangleHouseCovers(cells, locks)) {
              const groups = [...new Map(houseLocks.filter(lock => lock.guardians.length)
                .map(lock => [lock.guardians.join(','), lock.guardians])).values()];
              const guardianGroups = groups.filter(group => !groups.some(other =>
                group.length < other.length && group.every(cell => other.includes(cell))));
              const guardianCells = [...new Set(guardianGroups.flat())].sort((a, b) => a - b);
              if (!guardianCells.length) continue;
              const type = guardianGroups.length === 1 ? 2 : 5;
              for (const target of peers[guardianCells[0]]) {
                if (!live[target].has(guardianDigit) || !guardianCells.every(cell => peers[target].has(cell))) continue;
                // Only report a guardian proof when the trial leaves the live side of the trade possible.
                if (cells.some((cell, index) => cell === target ? assignment[index] !== guardianDigit
                  : assignment[index] === guardianDigit && peers[target].has(cell))) continue;
                const key = [digits.join(''), cells.join(','), target, guardianDigit,
                  houseLocks.map(lock => lock.seats.join(',')).sort().join('|'),
                  guardianGroups.map(group => group.join(',')).sort().join('|')].join('/');
                if (results.has(key)) continue;
                results.set(key, {
                  tech: 'uniqueness-avoidable-hidden-type-' + type,
                  classification: 'Avoidable Hidden Rectangle Type ' + type + '.1',
                  type: 'avoidable-hidden-' + type, size: 4, digits, cells,
                  floor: [], ceiling: [missingCell], avoidable: true, lockedDigit, guardianDigit,
                  guardianCells, guardianGroups, houseLocks, assignments: [assignment, swap],
                  eliminations: [{ cell: target, digit: guardianDigit }],
                  proof: { missingCell, missingDigit: absentDigit,
                    statement: 'the trial switches off all external guardians and each selected sector must place both digits in its rectangle seats' },
                });
              }
            }
          }
        }
        states += 1;
        if ((states & 255) === 0) options.onProgress?.({ states, results: results.size });
      }
    return { ...restored, results: [...restored.results, ...results.values()] };
  }

  // Avoidable Hidden Rectangle Type 3. Restore the two solved, non-given
  // floor cells as a bivalent pair, then reuse the four Type 3 proof modes.
  function findAvoidableHiddenRectangleType3(candidateGrid, grid = [], givens = [], options = {}) {
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [], seen = new Set();
    const variant = options.variant || 'ahs';
    const rectangle = (r1, r2, c1, c2) => {
      const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
      const boxes = new Set(cells.map(cell => Math.floor(Math.floor(cell / 9) / 3) * 3
        + Math.floor((cell % 9) / 3)));
      return boxes.size === 2 ? cells : null;
    };
    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = rectangle(r1, r2, c1, c2);
        if (!cells || cells.some(cell => original.has(cell))) continue;
        const orientations = [
          [[cells[0], cells[1]], [cells[2], cells[3]]],
          [[cells[2], cells[3]], [cells[0], cells[1]]],
          [[cells[0], cells[2]], [cells[1], cells[3]]],
          [[cells[1], cells[3]], [cells[0], cells[2]]],
        ];
        for (const [floor, ceiling] of orientations) {
          if (!floor.every(cell => grid[cell]) || ceiling.some(cell => grid[cell])) continue;
          const [a, b] = floor.map(cell => grid[cell]);
          if (!a || !b || a === b) continue;
          const virtual = baseCandidates.map(values => values.slice());
          virtual[floor[0]] = [Math.min(a, b), Math.max(a, b)];
          virtual[floor[1]] = [Math.min(a, b), Math.max(a, b)];
          const report = findHiddenRectangleType3(virtual, {
            ...options, mode: variant, maxResults: options.maxResults || 300,
          });
          for (const record of report.results || []) {
            if (!record.cells?.length || record.cells.length !== 4
              || record.cells.slice().sort((x, y) => x - y).join(',')
                !== cells.slice().sort((x, y) => x - y).join(',')
              || record.cells.some(cell => original.has(cell))
              || !record.eliminations?.length) continue;
            const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
            if (!eliminations.length) continue;
            const key = JSON.stringify([cells.slice().sort((x, y) => x - y), variant,
              record.ahsLocks, eliminations]);
            if (seen.has(key)) continue;
            seen.add(key);
            results.push({ ...record, eliminations,
              tech: 'uniqueness-avoidable-hidden-type-3-' + variant,
              classification: 'Avoidable Hidden Rectangle Type 3.1 ' + variant.toUpperCase(),
              type: 'avoidable-hidden-3-' + variant, avoidable: true,
              floor: [...floor], ceiling: [...ceiling], originalCells: [...cells],
              proof: { statement: 'the restored non-given floor preserves the Hidden Rectangle Type 3 proof',
                restoredFloor: floor.map(cell => ({ cell, digit: grid[cell] })), variant },
            });
          }
        }
      }
    return { mode: 'Avoidable Hidden Rectangle Type 3 ' + variant.toUpperCase(), results };
  }

  function findAvoidableHiddenRectangleType4(candidateGrid, grid = [], givens = [], options = {}) {
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [], seen = new Set();
    const rectangle = (r1, r2, c1, c2) => {
      const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
      return new Set(cells.map(cell => Math.floor(Math.floor(cell / 9) / 3)
        * 3 + Math.floor((cell % 9) / 3))).size === 2 ? cells : null;
    };

    // An avoidable Type 4 may have one missing roof candidate.  Reinsert only
    // that candidate for the Type 4 proof; all reported eliminations must still
    // be present in the original live pencilmarks.
    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = rectangle(r1, r2, c1, c2);
        if (!cells || cells.some(cell => original.has(cell))) continue;
        const open = Array.from({ length: 10 }, () => []);
        for (const digit of baseCandidates[cells[0]]) {
          const count = cells.filter(cell => baseCandidates[cell].includes(digit)).length;
          if (count === 3 || count === 4) open[digit] = cells.filter(cell => baseCandidates[cell].includes(digit));
        }
        const full = open.flatMap((seats, digit) => seats?.length === 4 ? [digit] : []);
        const partial = open.flatMap((seats, digit) => seats?.length === 3 ? [digit] : []);
        if (!full.length || !partial.length) continue;
        for (const fullDigit of full) for (const missingDigit of partial) {
          const missingCell = cells.find(cell => !baseCandidates[cell].includes(missingDigit));
          if (missingCell === undefined) continue;
          const virtual = baseCandidates.map(values => values.slice());
          virtual[missingCell].push(missingDigit);
          virtual[missingCell].sort((a, b) => a - b);
          const report = findHiddenRectangles(virtual, { ...options, type4: true });
          for (const record of report.results || []) {
            if (!record.cells || record.cells.slice().sort((a, b) => a - b).join(',')
              !== cells.slice().sort((a, b) => a - b).join(',')
              || record.digits?.join(',') !== [fullDigit, missingDigit].sort((a, b) => a - b).join(',')) continue;
            const eliminations = (record.eliminations || []).filter(({ cell, digit }) =>
              !original.has(cell) && baseCandidates[cell].includes(digit));
            if (!eliminations.length) continue;
            const key = JSON.stringify([cells.slice().sort((a, b) => a - b),
              fullDigit, missingDigit, missingCell, record.houseLocks, eliminations]);
            if (seen.has(key)) continue;
            seen.add(key);
            results.push({ ...record, eliminations,
              tech: 'uniqueness-avoidable-hidden-type-4',
              classification: 'Avoidable Hidden Rectangle Type 4.1',
              type: 'avoidable-hidden-4', avoidable: true,
              originalCells: [...cells], floor: [], ceiling: [missingCell],
              proof: { missingCell, missingDigit,
                statement: 'the missing roof candidate is restored only for the Type 4 strong-link check; the live elimination remains valid on the original pencilmarks' },
            });
          }
        }
      }
    return { mode: 'Avoidable Hidden Rectangle Type 4', results };
  }

  function findAvoidableHiddenRectangleType6(candidateGrid, grid = [], givens = [], options = {}) {
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [], seen = new Set();
    const rectangle = (r1, r2, c1, c2) => {
      const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
      return new Set(cells.map(cell => Math.floor(Math.floor(cell / 9) / 3) * 3
        + Math.floor((cell % 9) / 3))).size === 2 ? cells : null;
    };
    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = rectangle(r1, r2, c1, c2);
        if (!cells || cells.some(cell => original.has(cell))) continue;
        const orientations = [
          [[cells[0], cells[1]], [cells[2], cells[3]]], [[cells[2], cells[3]], [cells[0], cells[1]]],
          [[cells[0], cells[2]], [cells[1], cells[3]]], [[cells[1], cells[3]], [cells[0], cells[2]]],
        ];
        for (const [floor, ceiling] of orientations) {
          if (!floor.every(cell => grid[cell]) || ceiling.some(cell => grid[cell])) continue;
          const [a, b] = floor.map(cell => grid[cell]);
          if (!a || !b || a === b) continue;
          const virtual = baseCandidates.map(values => values.slice());
          virtual[floor[0]] = [Math.min(a, b), Math.max(a, b)];
          virtual[floor[1]] = [Math.min(a, b), Math.max(a, b)];
          const report = findHiddenRectangleType6(virtual, options);
          for (const record of report.results || []) {
            if (!record.cells || record.cells.length !== 4
              || record.cells.slice().sort((x, y) => x - y).join(',')
                !== cells.slice().sort((x, y) => x - y).join(',')
              || record.cells.some(cell => original.has(cell))
              || !record.eliminations?.length) continue;
            const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
            if (!eliminations.length) continue;
            const key = JSON.stringify([cells.slice().sort((x, y) => x - y), record.digits,
              record.fishSeats, eliminations]);
            if (seen.has(key)) continue;
            seen.add(key);
            results.push({ ...record, eliminations,
              tech: 'uniqueness-avoidable-hidden-type-6', classification: 'Avoidable Hidden Rectangle Type 6.1',
              type: 'avoidable-hidden-6', avoidable: true, floor: [...floor], ceiling: [...ceiling],
              originalCells: [...cells],
              proof: { statement: 'the restored non-given floor preserves the restricted-fish proof',
                restoredFloor: floor.map(cell => ({ cell, digit: grid[cell] })) },
            });
          }
        }
      }
    return { mode: 'Avoidable Hidden Rectangle Type 6', results };
  }

  function findAvoidableHiddenRectangleType7(candidateGrid, grid = [], givens = [], options = {}) {
    return findAvoidableHiddenRectangle(candidateGrid, grid, givens, options,
      { type7: true }, new Set([7]));
  }

  function findAvoidableHiddenRectangleType8(candidateGrid, grid = [], givens = [], options = {}) {
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [], seen = new Set();
    const rectangle = (r1, r2, c1, c2) => {
      const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
      return new Set(cells.map(cell => Math.floor(Math.floor(cell / 9) / 3) * 3
        + Math.floor((cell % 9) / 3))).size === 2 ? cells : null;
    };
    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = rectangle(r1, r2, c1, c2);
        if (!cells || cells.some(cell => original.has(cell))) continue;
        const orientations = [
          [[cells[0], cells[1]], [cells[2], cells[3]]], [[cells[2], cells[3]], [cells[0], cells[1]]],
          [[cells[0], cells[2]], [cells[1], cells[3]]], [[cells[1], cells[3]], [cells[0], cells[2]]],
        ];
        for (const [floor, ceiling] of orientations) {
          if (!floor.every(cell => grid[cell]) || ceiling.some(cell => grid[cell])) continue;
          const [a, b] = floor.map(cell => grid[cell]);
          if (!a || !b || a === b) continue;
          const virtual = baseCandidates.map(values => values.slice());
          virtual[floor[0]] = [Math.min(a, b), Math.max(a, b)];
          virtual[floor[1]] = [Math.min(a, b), Math.max(a, b)];
          const report = findHiddenRectangleGuardianTrade(virtual, options);
          for (const record of report.results || []) {
            if (!record.cells || record.cells.length !== 4
              || record.cells.slice().sort((x, y) => x - y).join(',')
                !== cells.slice().sort((x, y) => x - y).join(',')
              || record.cells.some(cell => original.has(cell))
              || !record.eliminations?.length) continue;
            const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
            if (!eliminations.length) continue;
            const key = JSON.stringify([cells.slice().sort((x, y) => x - y), record.guardDigits,
              record.guardianCells, eliminations]);
            if (seen.has(key)) continue;
            seen.add(key);
            results.push({ ...record, eliminations,
              tech: 'uniqueness-avoidable-hidden-type-8', classification: 'Avoidable Hidden Rectangle Type 8.1',
              type: 'avoidable-hidden-8', avoidable: true, floor: [...floor], ceiling: [...ceiling],
              originalCells: [...cells],
              proof: { statement: 'the restored non-given floor preserves the external guardian trade',
                restoredFloor: floor.map(cell => ({ cell, digit: grid[cell] })) },
            });
          }
        }
      }
    return { mode: 'Avoidable Hidden Rectangle Type 8', results };
  }

  function findAvoidableHiddenRectangleType9(candidateGrid, grid = [], givens = [], options = {}) {
    const baseCandidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const original = new Set((givens || []).map((value, cell) => value ? cell : -1));
    const results = [], seen = new Set();
    const rectangle = (r1, r2, c1, c2) => {
      const cells = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
      return new Set(cells.map(cell => Math.floor(Math.floor(cell / 9) / 3) * 3
        + Math.floor((cell % 9) / 3))).size === 2 ? cells : null;
    };
    for (let r1 = 0; r1 < 8; r1 += 1) for (let r2 = r1 + 1; r2 < 9; r2 += 1)
      for (let c1 = 0; c1 < 8; c1 += 1) for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
        const cells = rectangle(r1, r2, c1, c2);
        if (!cells || cells.some(cell => original.has(cell))) continue;
        const orientations = [
          [[cells[0], cells[1]], [cells[2], cells[3]]], [[cells[2], cells[3]], [cells[0], cells[1]]],
          [[cells[0], cells[2]], [cells[1], cells[3]]], [[cells[1], cells[3]], [cells[0], cells[2]]],
        ];
        for (const [floor, ceiling] of orientations) {
          if (!floor.every(cell => grid[cell]) || ceiling.some(cell => grid[cell])) continue;
          const [a, b] = floor.map(cell => grid[cell]);
          if (!a || !b || a === b) continue;
          const virtual = baseCandidates.map(values => values.slice());
          virtual[floor[0]] = [Math.min(a, b), Math.max(a, b)];
          virtual[floor[1]] = [Math.min(a, b), Math.max(a, b)];
          const report = findHiddenRectangleType9(virtual, options);
          for (const record of report.results || []) {
            if (!record.cells || record.cells.length !== 4
              || record.cells.slice().sort((x, y) => x - y).join(',')
                !== cells.slice().sort((x, y) => x - y).join(',')
              || record.cells.some(cell => original.has(cell))
              || !record.eliminations?.length) continue;
            const eliminations = liveAvoidableEliminations(record, candidateGrid, grid, givens);
            if (!eliminations.length) continue;
            const key = JSON.stringify([cells.slice().sort((x, y) => x - y), record.guardDigits,
              record.guardianCells, record.ahsRecords, eliminations]);
            if (seen.has(key)) continue;
            seen.add(key);
            results.push({ ...record, eliminations,
              tech: 'uniqueness-avoidable-hidden-type-9', classification: 'Avoidable Hidden Rectangle Type 9.1',
              type: 'avoidable-hidden-9', avoidable: true, floor: [...floor], ceiling: [...ceiling],
              originalCells: [...cells],
              proof: { statement: 'the restored non-given floor preserves the linked external guardian proof',
                restoredFloor: floor.map(cell => ({ cell, digit: grid[cell] })) },
            });
          }
        }
      }
    return { mode: 'Avoidable Hidden Rectangle Type 9', results };
  }

  function findUniquenessType8(candidateGrid, options = {}) {
    const extended = options.extended === true;
    const stage = extended ? 'extended-type-8' : 'type-8';
    const candidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])]);
    const unsupportedVariants = [
      'diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive',
    ].filter(name => core.getVariantSettings?.()[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const units = classicUnits();
    // A balanced 16-cell trade fills eight rows and eight columns with
    // both digits. The remaining row and column would require both digits
    // to occupy their one shared cell.
    const supportedSizes = extended ? EXTENDED_TYPE1_TARGET_SIZES
      : new Set([...TARGET_SIZES].filter(size => size !== 16));
    const targetSizes = [...supportedSizes];
    const results = [];
    const digitLocations = Array.from({ length: 10 }, (_, digit) =>
      units.map(unit => unit.filter(cell => candidates[cell].includes(digit))));
    const maxDepth = Math.max(1, Math.min(8, Number(options.maxDepth) || 4));
    let states = 0;

    const assumeOn = (root, digit, depthLimit) =>
      assumeGuardianOn(candidates, digitLocations[digit], root, digit, depthLimit, true);

    // If either digit is absent from a cell, its sector link forces that
    // digit into the opposite cell. A placed digit excludes the other digit
    // in its cell. Test whether a cell can escape both template digits.
    function canEscapePair(start, links) {
      const truths = new Int8Array(162);
      const queue = [[start * 2, -1], [start * 2 + 1, -1]];
      for (let cursor = 0; cursor < queue.length; cursor += 1) {
        const [atom, truth] = queue[cursor];
        if (truths[atom] === -truth) return false;
        if (truths[atom]) continue;
        truths[atom] = truth;
        for (const neighbor of links[atom]) queue.push([neighbor, -truth]);
        if (truth === 1) queue.push([atom ^ 1, -1]);
      }
      return true;
    }

    const reported = new Set();
    function report(root, digit, cells, digits, templates, signs, breakerCells, forcingSectors, branch) {
      const key = `${root}:${digit}:${digits.join(',')}:${cells.join(',')}`;
      if (reported.has(key)) return;
      reported.add(key);
      results.push({
        tech: extended ? 'uniqueness-extended-type-8' : 'uniqueness-type-8',
        classification: extended ? 'External Extended Unique Rectangle' : 'External Unique Rectangle',
        type: 8,
        size: cells.length,
        digits,
        cells,
        ...(extended ? { extended: true } : {
          signs,
          templates: templates.map(assignment => ({ cells, digits, assignment })),
        }),
        fullyExposed: true,
        interchangeable: true,
        ...guardianForcingRecord(branch, root, digit, breakerCells.map(cell => ({ cell, digit }))),
        forcingSectors,
        externalMode: 'forcing-chain',
        eliminations: [{ cell: root, digit }],
      });
    }

    // A third digit can guard the trade inside its cells. This also permits
    // an 18-cell trade, whose two template digits already use every row and
    // column and therefore cannot be assumed ON outside it.
    function checkInternalGuardians(root, digit, branch) {
      const { off } = branch;
      const pairsByCell = candidates.map((values, cell) => {
        if (cell === root) return '';
        const remaining = off[cell] ? values.filter(value => value !== digit) : values;
        return remaining.length === 2 && !remaining.includes(digit)
          ? [...remaining].sort((left, right) => left - right).join('') : '';
      });
      const visited = new Set();
      for (let start = 0; start < 81; start += 1) {
        const pair = pairsByCell[start];
        if (!pair || !off[start] || visited.has(start)) continue;
        const cells = [start];
        visited.add(start);
        for (let cursor = 0; cursor < cells.length; cursor += 1) {
          for (const peer of core.peersOf(cells[cursor])) {
            if (visited.has(peer) || pairsByCell[peer] !== pair) continue;
            visited.add(peer);
            cells.push(peer);
          }
        }
        if (!supportedSizes.has(cells.length)) continue;
        cells.sort((left, right) => left - right);
        const digits = [...pair].map(Number);
        const templates = exposedPairTemplates(cells, digits);
        if (!templates) continue;
        const signs = templates[0].map(value => value === digits[0] ? 1 : -1);
        if (!tradeIsBalanced(cells, signs, units)) continue;
        const guardians = cells.filter(cell => off[cell]);
        report(root, digit, cells, digits, templates, signs, guardians, [], branch);
      }
    }

    const extendedSearch = extended ? makeExtendedGuardianSearch({
      candidates, units, digitLocations, report, onState: () => {
        states += 1;
        if ((states & 8191) === 0) options.onProgress?.({ stage, states, results: results.length });
      },
    }) : null;

    for (let depth = 1; depth <= maxDepth; depth += 1) {
      for (let root = 0; root < candidates.length; root += 1) {
        if (candidates[root].length < 2) continue;
        for (const digit of candidates[root]) {
          states += 1;
          if (states % 64 === 0) options.onProgress?.({ stage, states, results: results.length });
          const branch = assumeOn(root, digit, depth);
          if (!branch) continue;
          if (extendedSearch) {
            extendedSearch(root, digit, branch);
            continue;
          }
          checkInternalGuardians(root, digit, branch);
          // A later contradiction does not undo a completed internal-guardian
          // proof. Sector lock searches still require a consistent branch.
          if (branch.contradiction) continue;
          for (let other = 1; other <= 9; other += 1) {
            if (other === digit) continue;
            const pair = [digit, other];
            const eligible = candidates.map((values, cell) =>
              cell !== root && !branch.off[cell] && values.includes(digit) && values.includes(other));
            const links = Array.from({ length: 162 }, () => []);
            const lockedSectors = [];
            const branchLocations = [branch.locations, digitLocations[other]];
            for (const [index, sectors] of branchLocations.entries()) {
              for (const [sector, cells] of sectors.entries()) {
                if (cells.length !== 2 || !cells.every(cell => eligible[cell])) continue;
                const [left, right] = cells.map(cell => cell * 2 + index);
                links[left].push(right);
                links[right].push(left);
                if (index === 0 && digitLocations[digit][sector].length > 2) {
                  lockedSectors.push({ sector, cells });
                }
              }
            }
            const seen = new Set();
            // Each component starts from a lock created by this branch.
            for (const lock of lockedSectors) {
              if (seen.has(lock.cells[0])) continue;
              const cells = [lock.cells[0]];
              const component = new Set(cells);
              for (let cursor = 0; cursor < cells.length; cursor += 1) {
                const cell = cells[cursor];
                for (const atom of [...links[cell * 2], ...links[cell * 2 + 1]]) {
                  const neighbor = atom >> 1;
                  if (component.has(neighbor)) continue;
                  component.add(neighbor);
                  cells.push(neighbor);
                }
              }
              for (const cell of cells) seen.add(cell);
              if (!supportedSizes.has(cells.length)) continue;
              cells.sort((left, right) => left - right);
              const digits = [...pair].sort((left, right) => left - right);
              const templates = exposedPairTemplates(cells, digits);
              if (!templates) continue;
              const signs = templates[0].map(value => value === digits[0] ? 1 : -1);
              if (!tradeIsBalanced(cells, signs, units)
                || cells.some(cell => canEscapePair(cell, links))) continue;
  
              // All outside copies in these sectors were actually removed by
              // the assumption. Only the assumption is a real elimination.
              const requiredLocks = lockedSectors.filter(entry => component.has(entry.cells[0]));
              const removedLinks = [];
              for (let index = requiredLocks.length - 1; index >= 0; index -= 1) {
                const [left, right] = requiredLocks[index].cells.map(cell => cell * 2);
                links[left].splice(links[left].indexOf(right), 1);
                links[right].splice(links[right].indexOf(left), 1);
                if (cells.every(cell => !canEscapePair(cell, links))) {
                  requiredLocks.splice(index, 1);
                  removedLinks.push([left, right]);
                  continue;
                }
                links[left].push(right);
                links[right].push(left);
              }
              for (const [left, right] of removedLinks) {
                links[left].push(right);
                links[right].push(left);
              }
              if (!requiredLocks.length) continue;
              const forcingSectors = requiredLocks.map(entry => entry.sector);
              const breakerCells = [...new Set(forcingSectors.flatMap(sector =>
                digitLocations[digit][sector].filter(cell => branch.off[cell])))].sort((a, b) => a - b);
              report(root, digit, cells, digits, templates, signs, breakerCells, forcingSectors, branch);
            }
          }
        }
      }
    }

    // Paired external guardians: when a candidate from the UR digit pair is
    // the only third occurrence in two different houses, at least one of the
    // two external cells must carry that digit. Any UR cell seeing both
    // guardians therefore cannot carry it. This is the direct guardian form;
    // it does not require a forcing-chain prefix from either guardian.
    if (!extended) for (const base of [...results]) {
      for (const proof of findPairedExternalGuardians(candidates, base.cells, base.digits)) {
        results.push({ ...base, ...proof, forcingPlacements: [], forcingSectors: [] });
      }
    }
    if (extended) for (const base of [...results]) {
      for (const proof of findPairedExternalGuardians(candidates, base.cells, base.digits, supportedSizes)) {
        results.push({ ...base, ...proof, forcingPlacements: [], forcingSectors: [] });
      }
    }

    groupGuardianAssumptions(results);
    options.onProgress?.({ stage, states, results: results.length, targetSizes });
    return { results, stats: { states, targetSizes } };
  }

  function makeExtendedGuardianSearch({ candidates, units, digitLocations, report, onState }) {
    const housesByCell = candidates.map((_, cell) =>
      units.flatMap((unit, index) => unit.includes(cell) ? [index] : []));
    const digitSets = [...extendedBaseDigitSets()];
    const masks = candidates.map(values => values.reduce((mask, digit) => mask | (1 << digit), 0));
    const seenBranches = new Set();

    function sectorProof(cells, digits, digit, branch) {
      const formation = new Set(cells);
      const positions = new Map(cells.map((cell, index) => [cell, index]));
      const peers = cells.map(cell => core.peersOf(cell).filter(peer => formation.has(peer))
        .map(peer => positions.get(peer)));
      const baseMask = digits.reduce((mask, value) => mask | (1 << value), 0);
      const branchBit = 1 << digit;
      const closedSectors = locations => digits.flatMap(value =>
        (value === digit ? locations : digitLocations[value]).flatMap(copies =>
          copies.length && copies.every(cell => formation.has(cell))
            ? [{ bit: 1 << value, cells: copies.map(cell => positions.get(cell)) }] : []));
      const original = cells.map(cell => masks[cell]);
      const reduced = cells.map(cell => branch.on[cell] ? branchBit
        : branch.off[cell] ? masks[cell] & ~branchBit : masks[cell]);

      function propagate(domains, sectors) {
        let changed;
        do {
          changed = false;
          for (let index = 0; index < domains.length; index += 1) {
            const mask = domains[index];
            if (!mask) return false;
            if (mask & (mask - 1)) continue;
            for (const peer of peers[index]) {
              if (!(domains[peer] & mask)) continue;
              domains[peer] &= ~mask;
              changed = true;
              if (!domains[peer]) return false;
            }
          }
          for (const { bit, cells: copies } of sectors) {
            const remaining = copies.filter(index => domains[index] & bit);
            if (!remaining.length) return false;
            if (remaining.length === 1 && domains[remaining[0]] !== bit) {
              domains[remaining[0]] = bit;
              changed = true;
            }
          }
        } while (changed);
        return true;
      }

      const canEscape = (domains, sectors) => domains.some((mask, index) => {
        if (!(mask & ~baseMask)) return false;
        const forced = [...domains];
        forced[index] &= ~baseMask;
        return propagate(forced, sectors);
      });
      const sectors = closedSectors(branch.locations);
      if (canEscape(reduced, sectors) || !canEscape(original, closedSectors(digitLocations[digit]))) return false;

      // Reject a branch that merely contradicts Sudoku instead of exposing
      // a filling of the formation. The trade verifier guarantees a swap.
      function hasFilling(domains) {
        if (!propagate(domains, sectors)) return false;
        let choice = -1;
        for (let index = 0; index < domains.length; index += 1) {
          if (domains[index] & (domains[index] - 1)) { choice = index; break; }
        }
        if (choice === -1) return true;
        for (let mask = domains[choice]; mask; mask &= mask - 1) {
          const next = [...domains];
          next[choice] = mask & -mask;
          if (hasFilling(next)) return true;
        }
        return false;
      }
      return hasFilling(reduced.map(mask => mask & baseMask));
    }

    return (root, digit, branch) => {
      const branchKey = `${root}:${digit}:${branch.off.join('')}:${branch.on.join('')}`;
      if (seenBranches.has(branchKey)) return;
      seenBranches.add(branchKey);
      const changedSectors = branch.locations.flatMap((copies, sector) =>
        copies.length === 2 && digitLocations[digit][sector].length > copies.length
          && !copies.includes(root) ? [sector] : []);
      for (const digits of digitSets) {
        const internalGuardians = !digits.includes(digit);
        if (!internalGuardians && (branch.contradiction || !changedSectors.length)) continue;
        const baseMask = digits.reduce((mask, value) => mask | (1 << value), 0);
        const eligible = new Set();
        const changedCells = new Set();
        const domains = candidates.map((values, cell) => {
          if (cell === root) return [];
          const base = values.filter(value => digits.includes(value));
          if (base.length < 2) return [];
          if (internalGuardians) {
            const extra = masks[cell] & ~baseMask;
            if (extra && !(branch.off[cell] && extra === (1 << digit))) return [];
            if (extra) changedCells.add(cell);
          }
          eligible.add(cell);
          return base.map(value => 1 << digits.indexOf(value));
        });
        if (eligible.size < 6) continue;
        if (internalGuardians) {
          visitVerifiedExtendedTrades({
            candidates, pair: digits, eligible, plusCellsForPair: changedCells, units,
            unitByCell: housesByCell, onState,
            accept(cells) {
              report(root, digit, cells, digits, null, null, cells.filter(cell => changedCells.has(cell)), [], branch);
            },
          });
          continue;
        }
        if (![...eligible].some(cell => masks[cell] & ~baseMask)) continue;
        const locks = changedSectors.filter(sector => branch.locations[sector].every(cell => eligible.has(cell)));
        const checked = new Set();
        const isRoof = candidates.map(() => false);
        for (const start of new Set(locks.map(sector => branch.locations[sector][0]))) {
          walkExtendedTrades({
            domains, units, unitByCell: housesByCell, isRoof, start, onState,
            accept(cells) {
              const key = cells.join(',');
              if (checked.has(key) || !cells.some(cell => masks[cell] & ~baseMask)) return;
              checked.add(key);
              const formation = new Set(cells);
              const forcingSectors = locks.filter(sector => branch.locations[sector].every(cell => formation.has(cell))
                && digitLocations[digit][sector].some(cell => !formation.has(cell) && branch.off[cell]));
              if (!forcingSectors.length || !sectorProof(cells, digits, digit, branch)
                || !forcesExtendedTrade(cells, domains, housesByCell, units.length)) return;
              const guardians = [...new Set(forcingSectors.flatMap(sector =>
                digitLocations[digit][sector].filter(cell => branch.off[cell])))].sort((a, b) => a - b);
              report(root, digit, cells, digits, null, null, guardians, forcingSectors, branch);
            },
          });
        }
      }
    };
  }

  function findUniquenessType4(candidateGrid, options = {}) {
    const candidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const variantSettings = core.getVariantSettings?.() || {};
    const unsupportedVariants = [
      'diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive',
    ].filter(name => variantSettings[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const units = classicUnits();
    const unitByCell = new Map(Array.from({ length: 81 }, (_, cell) => [cell, []]));
    units.forEach((unit, unitIndex) => {
      for (const cell of unit) unitByCell.get(cell).push(unitIndex);
    });
    const targetSizes = [...TARGET_SIZES].sort((a, b) => a - b);
    const results = [];
    const seen = new Set();
    let states = 0;
    let checkedSeeds = 0;

    for (let first = 1; first <= 8; first += 1) {
      for (let second = first + 1; second <= 9; second += 1) {
        const pair = [first, second];
        const exactCells = new Set(candidates.flatMap((values, cell) =>
          values.length === 2 && pair.every(digit => values.includes(digit)) ? [cell] : []));
        const semiLockedCells = new Set(candidates.flatMap((values, cell) =>
          values.length > 2 && pair.every(digit => values.includes(digit)) ? [cell] : []));
        if (exactCells.size < 2 || semiLockedCells.size < 2) continue;

        const eligible = new Set([...exactCells, ...semiLockedCells]);
        const connectedCells = start => {
          const connected = new Set([start]);
          const queue = [start];
          for (let cursor = 0; cursor < queue.length; cursor += 1) {
            for (const unitIndex of unitByCell.get(queue[cursor])) {
              for (const cell of units[unitIndex]) {
                if (!eligible.has(cell) || connected.has(cell)) continue;
                connected.add(cell);
                queue.push(cell);
              }
            }
          }
          return [...connected];
        };

        for (let targetUnitIndex = 0; targetUnitIndex < units.length; targetUnitIndex += 1) {
          const targetUnit = units[targetUnitIndex];
          const targetChoices = targetUnit.filter(cell => semiLockedCells.has(cell));
          for (let targetAIndex = 0; targetAIndex < targetChoices.length; targetAIndex += 1) {
            for (let targetBIndex = targetAIndex + 1; targetBIndex < targetChoices.length; targetBIndex += 1) {
              const targetCells = [targetChoices[targetAIndex], targetChoices[targetBIndex]];
              for (const lockedDigit of pair) {
                const restrictedLocations = targetUnit.filter(cell => candidates[cell].includes(lockedDigit));
                if (restrictedLocations.length !== 2
                  || !targetCells.every(cell => restrictedLocations.includes(cell))) continue;
                const excludedDigit = pair.find(digit => digit !== lockedDigit);

                for (let anchorUnitIndex = 0; anchorUnitIndex < units.length; anchorUnitIndex += 1) {
                  if (anchorUnitIndex === targetUnitIndex) continue;
                  const anchorUnit = units[anchorUnitIndex];
                  const anchorChoices = anchorUnit.filter(cell => exactCells.has(cell)
                    && !targetCells.includes(cell));
                  for (let anchorAIndex = 0; anchorAIndex < anchorChoices.length; anchorAIndex += 1) {
                    for (let anchorBIndex = anchorAIndex + 1; anchorBIndex < anchorChoices.length; anchorBIndex += 1) {
                      const anchorCells = [anchorChoices[anchorAIndex], anchorChoices[anchorBIndex]];
                      const anchorDigitRestricted = pair.some(digit => {
                        const locations = anchorUnit.filter(cell => candidates[cell].includes(digit));
                        return locations.length === 2 && anchorCells.every(cell => locations.includes(cell));
                      });
                      if (!anchorDigitRestricted) continue;
                      const seedCells = [...new Set([...anchorCells, ...targetCells])].sort((a, b) => a - b);
                      if (seedCells.length !== 4) continue;

                      const seedSignsByCell = new Map();
                      for (let patternMask = 0; patternMask < 8; patternMask += 1) {
                        const pattern = [1, ...[0, 1, 2].map(bit =>
                          (patternMask >> bit) & 1 ? 1 : -1)];
                        const signs = new Map(seedCells.map((cell, index) => [cell, pattern[index]]));
                        if (!tradeIsBalanced(seedCells, seedCells.map(cell => signs.get(cell)), units)) continue;
                        if (!variantAssignmentIsLegal(seedCells, seedCells.map(cell => signs.get(cell)), pair)) continue;
                        seedSignsByCell.set(seedCells.map(cell => `${cell}:${signs.get(cell)}`).join(','), signs);
                      }
                      if (!seedSignsByCell.size) continue;
                      checkedSeeds += 1;

                      const seedKey = `${pair.join(',')}:${anchorCells.join(',')}:`
                        + `${targetCells.join(',')}:${lockedDigit}`;
                      for (const seed of seedSignsByCell.values()) {
                        const component = connectedCells(seedCells[0]);
                        const selected = new Map(seed);
                        const balances = new Int8Array(units.length);
                        for (const [cell, sign] of selected) {
                          for (const unitIndex of unitByCell.get(cell)) balances[unitIndex] += sign;
                        }
                        const visited = new Set();

                        const recordTrade = () => {
                          const cells = [...selected.keys()].sort((a, b) => a - b);
                          if (!TARGET_SIZES.has(cells.length)) return;
                          const signs = cells.map(cell => selected.get(cell));
                          if (!variantAssignmentIsLegal(cells, signs, pair)) return;
                          const eliminations = targetCells
                            .filter(cell => candidates[cell].includes(excludedDigit))
                            .map(cell => ({ cell, digit: excludedDigit }));
                          if (!eliminations.length) return;
                          const forward = cells.map((cell, index) => `${cell}:${signs[index]}`).join(',');
                          const reverse = cells.map((cell, index) => `${cell}:${-signs[index]}`).join(',');
                          const key = `${seedKey}:${cells.join(',')}:${forward < reverse ? forward : reverse}`;
                          if (seen.has(key)) return;
                          seen.add(key);
                          results.push({
                            tech: 'uniqueness-type-4',
                            classification: 'Unique Rectangle Type 4',
                            type: 4,
                            size: cells.length,
                            digits: pair,
                            cells,
                            signs,
                            anchorCells,
                            targetCells,
                            lockedDigit,
                            excludedDigit,
                            anchorUnit: anchorUnitIndex,
                            targetUnit: targetUnitIndex,
                            eliminations,
                          });
                        };

                        const visit = () => {
                          states += 1;
                          if ((states & 8191) === 0) options.onProgress?.({
                            stage: 'type-4-trades', states, results: results.length, sizes: targetSizes,
                          });
                          const stateKey = [...selected.entries()].sort((a, b) => a[0] - b[0])
                            .map(([cell, sign]) => `${cell}:${sign}`).join(',');
                          if (visited.has(stateKey)) return;
                          visited.add(stateKey);
                          let choices = null;
                          for (let unitIndex = 0; unitIndex < balances.length; unitIndex += 1) {
                            if (!balances[unitIndex]) continue;
                            const neededSign = balances[unitIndex] > 0 ? -1 : 1;
                            const available = component.filter(cell => !selected.has(cell)
                              && unitByCell.get(cell).includes(unitIndex));
                            if (!available.length) return;
                            if (!choices || available.length < choices.length) {
                              choices = available.map(cell => [cell, neededSign]);
                            }
                          }
                          if (!choices) {
                            recordTrade();
                            return;
                          }
                          if (selected.size >= 18) return;
                          for (const [cell, sign] of choices) {
                            selected.set(cell, sign);
                            for (const unitIndex of unitByCell.get(cell)) balances[unitIndex] += sign;
                            visit();
                            for (const unitIndex of unitByCell.get(cell)) balances[unitIndex] -= sign;
                            selected.delete(cell);
                          }
                        };
                        visit();
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    options.onProgress?.({ stage: 'type-4', states, results: results.length, sizes: targetSizes });
    return { results, stats: { states, checkedSeeds, targetSizes } };
  }

  function findExtendedUniquenessType4(candidateGrid, options = {}) {
    const variantSettings = core.getVariantSettings?.() || {};
    const unsupportedVariants = [
      'diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive',
    ].filter(name => variantSettings[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const candidates = Array.from({ length: 81 }, (_, cell) => [...new Set(candidateGrid?.[cell] || [])]);
    const units = classicUnits();
    const unitByCell = candidates.map((_, cell) =>
      units.flatMap((unit, index) => unit.includes(cell) ? [index] : []));
    const sectorLocks = units.flatMap((unit, targetUnit) =>
      Array.from({ length: 9 }, (_, index) => {
        const lockedDigit = index + 1;
        const targetCells = unit.filter(cell => candidates[cell].includes(lockedDigit));
        return { targetCells, lockedDigit, targetUnit };
      }).filter(({ targetCells }) => targetCells.length === 2
        && targetCells.every(cell => candidates[cell].length >= 3)));
    const results = [];
    const seen = new Set();
    const targetSizes = [...EXTENDED_TYPE1_TARGET_SIZES];
    let states = 0;

    for (const digits of extendedBaseDigitSets()) {
      const exact = new Set(candidates.flatMap((values, cell) =>
        values.length >= 2 && values.every(digit => digits.includes(digit)) ? [cell] : []));
      if (exact.size < 4) continue;
      for (const { targetCells, lockedDigit, targetUnit } of sectorLocks) {
        if (!digits.includes(lockedDigit) || !targetCells.every(cell => !exact.has(cell)
          && candidates[cell].filter(digit => digits.includes(digit)).length >= 2)) continue;
        const eligible = new Set([...exact, ...targetCells]);
        visitVerifiedExtendedTrades({
          candidates, pair: digits, eligible, plusCellsForPair: new Set(targetCells), units, unitByCell,
          onState() {
            states += 1;
            if ((states & 8191) === 0) options.onProgress?.({
              stage: 'extended-type-4', states, results: results.length, sizes: targetSizes,
            });
          },
          accept(cells) {
            if (!targetCells.every(cell => cells.includes(cell))) return;
            const key = `${digits.join(',')}:${cells.join(',')}:${targetCells.join(',')}:${lockedDigit}`;
            if (seen.has(key)) return;
            seen.add(key);
            // The sector needs the locked digit at one target. Any base digit
            // at the other target leaves the entire verified trade in its
            // base domains, so that other target must use an extra digit.
            const eliminations = targetCells.flatMap(cell => candidates[cell]
              .filter(digit => digit !== lockedDigit && digits.includes(digit))
              .map(digit => ({ cell, digit })));
            results.push({
              tech: 'uniqueness-extended-type-4', classification: 'Extended Unique Rectangle Type 4',
              type: 4, extended: true, size: cells.length, digits, cells,
              targetCells, lockedDigit, targetUnit, eliminations,
            });
          },
        });
      }
    }
    options.onProgress?.({ stage: 'extended-type-4', states, results: results.length, sizes: targetSizes });
    return { results, stats: { states, targetSizes } };
  }

  function hasType3MultiAlsAssignment(tradeCells, candidates, pair, alsGroups,
    forbidden = new Set(), forcedAssignments = []) {
    const allAlsCells = alsGroups.flatMap(group => group.cells);
    const forcedByCell = new Map(forcedAssignments.map(item => [item.cell, item.digit]));
    const baseStructureCells = [...tradeCells, ...allAlsCells];
    if (new Set(baseStructureCells).size !== baseStructureCells.length) return false;
    const structureCells = [...new Set([...baseStructureCells, ...forcedByCell.keys()])];
    const tradeSet = new Set(tradeCells);
    const alsCellSet = new Set(allAlsCells);
    const peerSets = new Map(structureCells.map(cell => [cell, new Set(core.peersOf(cell))]));
    const domains = new Map(structureCells.map(cell => [cell,
      candidates[cell].filter(digit => !forbidden.has(`${cell}:${digit}`)
        && (!forcedByCell.has(cell) || forcedByCell.get(cell) === digit))]));
    if (structureCells.some(cell => !domains.get(cell).length)) return false;
    const tradeOrder = [...tradeCells].sort((left, right) =>
      domains.get(left).length - domains.get(right).length);
    const alsOrder = allAlsCells.filter(cell => !tradeSet.has(cell)).sort((left, right) =>
      domains.get(left).length - domains.get(right).length);
    const forcedOrder = [...forcedByCell.keys()].filter(cell =>
      !tradeSet.has(cell) && !alsCellSet.has(cell));
    const order = [...tradeOrder, ...alsOrder, ...forcedOrder];
    const assigned = new Map();
    const canStillBreakTrade = index => tradeOrder.slice(index).some(cell =>
      domains.get(cell).some(digit => !pair.includes(digit)
        && ![...peerSets.get(cell)].some(peer => assigned.get(peer) === digit)));
    const visit = (index, hasExtra) => {
      if (index === order.length) return hasExtra;
      if (!hasExtra && !canStillBreakTrade(index)) return false;
      const cell = order[index];
      for (const digit of domains.get(cell)) {
        if ([...peerSets.get(cell)].some(peer => assigned.get(peer) === digit)) continue;
        assigned.set(cell, digit);
        if (visit(index + 1, hasExtra || (tradeSet.has(cell) && !pair.includes(digit)))) {
          assigned.delete(cell);
          return true;
        }
        assigned.delete(cell);
      }
      return false;
    };
    return visit(0, false);
  }

  function findUniquenessType3AlsPath(candidateGrid, options = {}, pathLength = 2) {
    const isAlsChainSearch = pathLength === 'chain';
    const extended = options.extended === true;
    const extendedSuffix = isAlsChainSearch ? 'chain' : pathLength === 2 ? 'xz' : 'xy';
    const candidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const variantSettings = core.getVariantSettings?.() || {};
    const unsupportedVariants = [
      'diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive',
    ].filter(name => variantSettings[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };

    const units = classicUnits();
    const alsList = options.alsList || core.alsConstructor(candidates, {
      maxSizeDOF: 8, maxSizeFox: 8, searchLimit: true,
    });
    const alsPaths = [];
    const pairConnections = new Map();
    const pairableAls = alsList.filter(als => als.alsDOF === 1);
    for (let leftIndex = 0; leftIndex < pairableAls.length; leftIndex += 1) {
      const left = pairableAls[leftIndex];
      for (let rightIndex = leftIndex + 1; rightIndex < pairableAls.length; rightIndex += 1) {
        const right = pairableAls[rightIndex];
        const leftCells = [...left.alsAllCells];
        const rightCells = [...right.alsAllCells];
        if (leftCells.some(cell => rightCells.includes(cell))) continue;
        const bridges = [...new Set(left.alsDigits.filter(digit => right.alsDigits.includes(digit))) ]
          .map(digit => ({
            digit,
            leftCells: leftCells.filter(cell => candidates[cell].includes(digit)),
            rightCells: rightCells.filter(cell => candidates[cell].includes(digit)),
          }))
          .filter(bridge => bridge.leftCells.length && bridge.rightCells.length
            && bridge.leftCells.every(a => bridge.rightCells.every(b => core.peersOf(a).includes(b))));
        if (!bridges.length) continue;
        const toRecord = als => ({
          uniqueID: als.uniqueID,
          alsAllCells: [...als.alsAllCells],
          alsDigits: [...als.alsDigits],
        });
        const connection = {
          left: { ...toRecord(left), cells: leftCells, digits: [...left.alsDigits] },
          right: { ...toRecord(right), cells: rightCells, digits: [...right.alsDigits] },
          bridges,
        };
        for (const als of [connection.left, connection.right]) {
          const bucket = pairConnections.get(als.uniqueID) || [];
          bucket.push(connection);
          pairConnections.set(als.uniqueID, bucket);
        }
      }
    }

    if (pathLength === 2) {
      const seenPairs = new Set();
      for (const connections of pairConnections.values()) {
        for (const connection of connections) {
          const key = [connection.left.uniqueID, connection.right.uniqueID].sort().join('|');
          if (seenPairs.has(key)) continue;
          seenPairs.add(key);
          const restrictedDigits = connection.bridges.map(bridge => bridge.digit);
          alsPaths.push({
            link: { C: { restrictedDigits, digits: restrictedDigits, bridges: connection.bridges } },
            groups: [connection.left, connection.right],
          });
        }
      }
    } else {
      const seenPaths = new Set();
      let pathStatesVisited = 0;
      const walkAlsPath = (groups, links, usedCells) => {
        pathStatesVisited += 1;
        if (isAlsChainSearch && (pathStatesVisited & 8191) === 0) {
          options.onProgress?.({ stage: 'type-3-chain-paths', states: pathStatesVisited,
            results: alsPaths.length, depth: groups.length });
        }
        if ((!isAlsChainSearch && groups.length === pathLength)
          || (isAlsChainSearch && groups.length >= 4)) {
          const forward = groups.map((group, index) =>
            `${group.uniqueID}:${index < links.length ? links[index].digit : ''}`).join('>');
          const reverse = [...groups].reverse().map((group, index) =>
            `${group.uniqueID}:${index < links.length ? links[links.length - 1 - index].digit : ''}`).join('>');
          const key = forward < reverse ? forward : reverse;
          if (!seenPaths.has(key)) {
            seenPaths.add(key);
            const bridges = links.map(link => link.bridge);
            const restrictedDigits = bridges.map(bridge => bridge.digit);
            alsPaths.push({
              link: { C: { restrictedDigits, digits: restrictedDigits, bridges } },
              groups: [...groups],
            });
          }
          if (!isAlsChainSearch) return;
        }
        if (!isAlsChainSearch && groups.length >= pathLength) return;
        if (isAlsChainSearch && groups.length >= pairableAls.length) return;
        const current = groups[groups.length - 1];
        for (const connection of pairConnections.get(current.uniqueID) || []) {
          const next = connection.left.uniqueID === current.uniqueID ? connection.right : connection.left;
          if (groups.some(group => group.uniqueID === next.uniqueID)
            || next.cells.some(cell => usedCells.has(cell))) continue;
          for (const bridge of connection.bridges) {
            if (links.length && links[links.length - 1].digit === bridge.digit) continue;
            const nextCells = new Set(usedCells);
            next.cells.forEach(cell => nextCells.add(cell));
            walkAlsPath([...groups, next], [...links, { digit: bridge.digit, bridge }], nextCells);
          }
        }
      };
      const startedConnections = new Set();
      for (const connections of pairConnections.values()) {
        for (const connection of connections) {
          if (startedConnections.has(connection)) continue;
          startedConnections.add(connection);
          for (const [start, next] of [[connection.left, connection.right],
            [connection.right, connection.left]]) {
            for (const bridge of connection.bridges) {
              walkAlsPath([start, next], [{ digit: bridge.digit, bridge }],
                new Set([...start.cells, ...next.cells]));
            }
          }
        }
      }
    }

    const results = [];
    const seen = new Set();
    const unitByCell = new Map(Array.from({ length: 81 }, (_, cell) => [cell, []]));
    units.forEach((unit, unitIndex) => {
      for (const cell of unit) unitByCell.get(cell).push(unitIndex);
    });
    let tradeStatesVisited = 0;
    let balancedTradesChecked = 0;
    let localStatesChecked = 0;
    const sizes = extended ? EXTENDED_TYPE1_TARGET_SIZES : TARGET_SIZES;
    const targetSizes = [...sizes];
    const extendedUnitsByCell = [...unitByCell.values()];
    const baseDigitSets = extended ? [...extendedBaseDigitSets()] : Array.from({ length: 8 }, (_, i) =>
      Array.from({ length: 8 - i }, (_, j) => [i + 1, i + j + 2])).flat();

    for (const { link, groups } of alsPaths) {
      const currentPathLength = groups.length;
      const groupDigits = [...new Set(groups.flatMap(group => group.digits))].sort((a, b) => a - b);
      const groupLocations = groups.map(group => new Map(group.digits.map(digit => [digit,
        group.cells.filter(cell => candidates[cell].includes(digit))])));
      const linkedSides = (cell, digit) => groups.map((group, index) => {
        const locations = groupLocations[index].get(digit) || [];
        return locations.length && locations.every(alsCell => core.peersOf(cell).includes(alsCell))
          ? index : -1;
      }).filter(index => index >= 0);
      const disjointAlsCells = groups.flatMap(group => group.cells);

      for (const pair of baseDigitSets) {
        const eligible = new Set();
        const plusCellsForPair = new Set();
        const sidesByCellDigit = new Map();
        for (let cell = 0; cell < 81; cell += 1) {
          if (disjointAlsCells.includes(cell)) continue;
          const values = candidates[cell];
          if (values.filter(digit => pair.includes(digit)).length < 2) continue;
          const extras = values.filter(digit => !pair.includes(digit));
          if (extras.length > groupDigits.length) continue;
          if (extras.some(digit => !groupDigits.includes(digit))) continue;
          let compatible = true;
          for (const digit of extras) {
            const sides = linkedSides(cell, digit);
            if (!sides.length) { compatible = false; break; }
            sidesByCellDigit.set(`${cell}:${digit}`, sides);
          }
          if (!compatible) continue;
          eligible.add(cell);
          if (extras.length) plusCellsForPair.add(cell);
        }
        if (plusCellsForPair.size < 2) continue;

        const recordTrade = (cells, signs) => {
          if (!sizes.has(cells.length)) return;
          // Keep every Type 3 path node disjoint from the UR trade. The
          // initial candidate scan already excludes ALS cells, but this
          // guards the complete selected trade at the shared boundary.
          if (cells.some(cell => disjointAlsCells.includes(cell))) return;
          if (!extended && !variantAssignmentIsLegal(cells, signs, pair)) return;
          const plusCells = cells.filter(cell => plusCellsForPair.has(cell));
          const plusDigits = [...new Set(plusCells.flatMap(cell =>
            candidates[cell].filter(digit => !pair.includes(digit))))].sort((a, b) => a - b);
          if (!plusDigits.length || plusDigits.some(digit => !groupDigits.includes(digit))) return;
          const plusDigitSet = new Set(plusDigits);
          if (currentPathLength >= 3
            && (link.C?.restrictedDigits || []).some(digit => plusDigitSet.has(digit))) return;
          const urAlsLinks = [...new Map(plusCells.flatMap(cell =>
            candidates[cell].filter(digit => !pair.includes(digit)).flatMap(digit =>
              (sidesByCellDigit.get(`${cell}:${digit}`) || []).map(alsIndex => ({
                cell, digit, alsIndex,
              }))))
            .map(item => [`${item.cell}:${item.digit}:${item.alsIndex}`, item])).values()];
          const usedSides = new Set();
          for (const cell of plusCells) {
            for (const digit of candidates[cell].filter(value => !pair.includes(value))) {
              for (const side of sidesByCellDigit.get(`${cell}:${digit}`) || []) usedSides.add(side);
            }
          }
          if (usedSides.size < currentPathLength) return;
          balancedTradesChecked += 1;

          const allStructureCells = [...cells, ...disjointAlsCells];
          if (!hasType3MultiAlsAssignment(cells, candidates, pair, groups)) return;
          const eliminations = new Map();
          const lockedSources = {};
          const lockedAlsDigits = new Set();
          const lockedAlsCandidatesByGroup = groups.map(() => new Map());
          const eliminationsByAls = groups.map(() => new Map());
          for (const [alsIndex, group] of groups.entries()) {
            for (const cell of group.cells) {
              for (const digit of candidates[cell]) {
                localStatesChecked += 1;
                if (hasType3MultiAlsAssignment(cells, candidates, pair, groups, new Set(), [
                  { cell, digit },
                ])) continue;
                const elimination = { cell, digit };
                eliminations.set(`${cell}:${digit}`, elimination);
                eliminationsByAls[alsIndex].set(`${cell}:${digit}`, elimination);
              }
            }
          }
          for (const cell of cells) {
            for (const digit of candidates[cell]) {
              localStatesChecked += 1;
              if (hasType3MultiAlsAssignment(cells, candidates, pair, groups, new Set(), [
                { cell, digit },
              ])) continue;
              eliminations.set(`${cell}:${digit}`, { cell, digit });
            }
          }
          const consideredDigits = [...new Set([...plusDigits, ...groupDigits,
            ...(link.C?.restrictedDigits || []), ...(link.C?.digits || [])])];
          for (const digit of consideredDigits) {
            const locations = allStructureCells.filter(cell => candidates[cell].includes(digit));
            if (!locations.length) continue;
            const forbidden = new Set(locations.map(cell => `${cell}:${digit}`));
            localStatesChecked += 1;
            const globallyLocked = !hasType3MultiAlsAssignment(
              cells, candidates, pair, groups, forbidden);
            if (globallyLocked) lockedSources[digit] = locations;
            for (const [alsIndex, group] of groups.entries()) {
              const alsLocations = group.cells.filter(cell => candidates[cell].includes(digit));
              if (!alsLocations.length) continue;
              const forbiddenFromAls = new Set(alsLocations.map(cell => `${cell}:${digit}`));
              localStatesChecked += 1;
              if (hasType3MultiAlsAssignment(cells, candidates, pair, groups, forbiddenFromAls)) continue;
              lockedAlsDigits.add(digit);
              lockedAlsCandidatesByGroup[alsIndex].set(digit, alsLocations);
              let alsPeers = new Set(core.peersOf(alsLocations[0]));
              for (const source of alsLocations.slice(1)) {
                const sourcePeers = new Set(core.peersOf(source));
                for (const peer of alsPeers) if (!sourcePeers.has(peer)) alsPeers.delete(peer);
              }
              for (const target of alsPeers) {
                if (!candidates[target].includes(digit)) continue;
                if (cells.includes(target)) {
                  localStatesChecked += 1;
                  if (hasType3MultiAlsAssignment(cells, candidates, pair, groups, new Set(), [
                    { cell: target, digit },
                  ])) continue;
                }
                const elimination = { cell: target, digit };
                eliminations.set(`${target}:${digit}`, elimination);
                eliminationsByAls[alsIndex].set(`${target}:${digit}`, elimination);
              }
            }
            if (globallyLocked) {
              let commonPeers = new Set(core.peersOf(locations[0]));
              for (const source of locations.slice(1)) {
                const peers = new Set(core.peersOf(source));
                for (const peer of commonPeers) if (!peers.has(peer)) commonPeers.delete(peer);
              }
              for (const target of commonPeers) {
                if (!candidates[target].includes(digit)) continue;
                if (cells.includes(target)) {
                  localStatesChecked += 1;
                  if (hasType3MultiAlsAssignment(cells, candidates, pair, groups, new Set(), [
                    { cell: target, digit },
                  ])) continue;
                }
                eliminations.set(`${target}:${digit}`, { cell: target, digit });
              }
            }
          }
          for (const [bridgeIndex, bridge] of (link.C?.bridges || []).entries()) {
            const rccSources = [...bridge.leftCells, ...bridge.rightCells];
            if (!rccSources.length) continue;
            let commonPeers = new Set(core.peersOf(rccSources[0]));
            for (const source of rccSources.slice(1)) {
              const sourcePeers = new Set(core.peersOf(source));
              for (const peer of commonPeers) if (!sourcePeers.has(peer)) commonPeers.delete(peer);
            }
            for (const target of commonPeers) {
              if (!candidates[target].includes(bridge.digit)) continue;
              localStatesChecked += 1;
              if (hasType3MultiAlsAssignment(cells, candidates, pair, groups, new Set(), [
                { cell: target, digit: bridge.digit },
              ])) continue;
              const elimination = { cell: target, digit: bridge.digit };
              eliminations.set(`${target}:${bridge.digit}`, elimination);
              for (const alsIndex of [bridgeIndex, bridgeIndex + 1]) {
                eliminationsByAls[alsIndex]?.set(`${target}:${bridge.digit}`, elimination);
              }
            }
          }
          if (!eliminations.size) return;

          const alsExclusionDigits = [...lockedAlsDigits]
            .filter(digit => !plusDigitSet.has(digit));
          const tradeKey = extended ? cells.join(',') : cells.map((cell, index) => `${cell}:${signs[index]}`).join(',');
          const reverseKey = extended ? tradeKey : cells.map((cell, index) => `${cell}:${-signs[index]}`).join(',');
          let pathKey = groups.map(group => group.uniqueID).sort().join('|');
          if (currentPathLength > 3) {
            const edges = link.C?.bridges || [];
            const forwardPath = groups.map((group, index) =>
              `${group.uniqueID}:${index < edges.length ? edges[index].digit : ''}`).join('>');
            const reversePath = [...groups].reverse().map((group, index) =>
              `${group.uniqueID}:${index < edges.length ? edges[edges.length - 1 - index].digit : ''}`).join('>');
            pathKey = forwardPath < reversePath ? forwardPath : reversePath;
          }
          const key = `${pair.join(',')}:${tradeKey < reverseKey ? tradeKey : reverseKey}:` + pathKey;
          if (seen.has(key)) return;
          seen.add(key);
          const records = groups.map(group => ({
            uniqueID: group.uniqueID,
            alsAllCells: [...group.alsAllCells],
            alsDigits: [...group.alsDigits],
          }));
          const subtype = currentPathLength === 2 ? 'b' : currentPathLength === 3 ? 'c' : 'd';
          results.push({
            tech: extended ? `uniqueness-extended-type-3-${extendedSuffix}` : currentPathLength === 2 ? 'uniqueness-type-3-xz'
              : currentPathLength === 3 ? 'uniqueness-type-3-xy' : 'uniqueness-type-3-chain',
            classification: extended
              ? `Extended Unique Rectangle Type 3 ALS-${isAlsChainSearch ? 'Chain' : extendedSuffix.toUpperCase()}`
              : `Unique Rectangle Type 3${subtype} ALS-${currentPathLength === 2
              ? 'XZ' : currentPathLength === 3 ? 'XY' : 'Chain'}`,
            type: 3,
            subtype,
            size: cells.length,
            digits: pair,
            cells,
            ...(extended ? { extended: true } : { signs }),
            plusCells,
            plusDigits,
            urAlsLinks,
            alsLockedCandidates: lockedAlsCandidatesByGroup.flatMap((byDigit, alsIndex) =>
              [...byDigit.entries()]
                .filter(([digit]) => [...eliminationsByAls[alsIndex].values()]
                  .some(item => item.digit === digit))
                .flatMap(([digit, lockedCells]) =>
                  lockedCells.map(cell => ({ cell, digit, alsIndex })))),
            alsRecords: records,
            alsCells: [...new Set(disjointAlsCells)],
            alsDigits: groupDigits,
            alsExclusionDigits,
            rccDigits: [...(link.C?.restrictedDigits || [])],
            rccConnections: (link.C?.bridges || []).map(bridge => ({
              digit: bridge.digit,
              leftCells: [...bridge.leftCells],
              rightCells: [...bridge.rightCells],
            })),
            lockedDigitSources: lockedSources,
            eliminationsByAls: eliminationsByAls.map(items => [...items.values()]),
            eliminations: [...eliminations.values()],
          });
        };

        if (extended) {
          visitVerifiedExtendedTrades({
            candidates, pair, eligible, plusCellsForPair, units, unitByCell: extendedUnitsByCell,
            onState() {
              tradeStatesVisited += 1;
              if ((tradeStatesVisited & 8191) === 0) options.onProgress?.({
                stage: `extended-type-3-${extendedSuffix}`, states: tradeStatesVisited, results: results.length,
              });
            },
            accept: recordTrade,
          });
          continue;
        }

        const connectedCells = start => {
          const connected = new Set([start]);
          const queue = [start];
          for (let cursor = 0; cursor < queue.length; cursor += 1) {
            for (const unitIndex of unitByCell.get(queue[cursor])) {
              for (const cell of units[unitIndex]) {
                if (!eligible.has(cell) || connected.has(cell)) continue;
                connected.add(cell);
                queue.push(cell);
              }
            }
          }
          return [...connected];
        };

        const starts = [...plusCellsForPair];
        for (const start of starts) {
          const component = connectedCells(start);
          const selected = new Map([[start, 1]]);
          const balances = new Int8Array(units.length);
          for (const unitIndex of unitByCell.get(start)) balances[unitIndex] = 1;
          const visitedStates = new Set();

          const visit = () => {
            const stateKey = [...selected.entries()].sort((a, b) => a[0] - b[0])
              .map(([cell, sign]) => `${cell}:${sign}`).join(',');
            if (visitedStates.has(stateKey)) return;
            visitedStates.add(stateKey);
            tradeStatesVisited += 1;
            if ((tradeStatesVisited & 8191) === 0) {
              options.onProgress?.({ stage: 'type-3-xz-trades', states: tradeStatesVisited,
                results: results.length, sizes: targetSizes });
            }
            let chosenUnit = -1;
            let choices = null;
            for (let index = 0; index < balances.length; index += 1) {
              const balance = balances[index];
              if (!balance) continue;
              const neededSign = balance > 0 ? -1 : 1;
              const candidatesInUnit = component.filter(cell => !selected.has(cell)
                && unitByCell.get(cell).includes(index));
              if (!candidatesInUnit.length) return;
              if (!choices || candidatesInUnit.length < choices.length) {
                choices = candidatesInUnit.map(cell => [cell, neededSign]);
                chosenUnit = index;
              }
            }
            if (chosenUnit === -1) {
              const cells = [...selected.keys()].sort((a, b) => a - b);
              recordTrade(cells, cells.map(cell => selected.get(cell)));
              return;
            }
            if (selected.size >= 18) return;
            for (const [cell, sign] of choices) {
              selected.set(cell, sign);
              for (const unitIndex of unitByCell.get(cell)) balances[unitIndex] += sign;
              visit();
              for (const unitIndex of unitByCell.get(cell)) balances[unitIndex] -= sign;
              selected.delete(cell);
            }
          };
          visit();
        }
      }
    }
    options.onProgress?.({ stage: extended ? `extended-type-3-${extendedSuffix}` : pathLength === 2 ? 'type-3-xz'
      : pathLength === 3 ? 'type-3-xy' : 'type-3-chain',
      states: localStatesChecked, results: results.length });
    return { results, stats: { states: tradeStatesVisited, balancedTradesChecked, localStatesChecked,
      alsRccPairs: alsPaths.length, targetSizes } };
  }

  function findUniquenessType3Xz(candidateGrid, options = {}) {
    return findUniquenessType3AlsPath(candidateGrid, options, 2);
  }

  function findUniquenessType3Xy(candidateGrid, options = {}) {
    return findUniquenessType3AlsPath(candidateGrid, options, 3);
  }

  function findUniquenessType3AlsChain(candidateGrid, options = {}) {
    return findUniquenessType3AlsPath(candidateGrid, options, 'chain');
  }

  function createGuardianAic(candidates, options = {}) {
    const units = classicUnits();
    const atom = (cell, digit) => cell * 10 + digit;
    const literal = (id, on) => id * 2 + Number(on);
    const decode = id => ({ cell: Math.floor(id / 20), digit: Math.floor(id / 2) % 10, on: !!(id & 1) });
    const graph = Array.from({ length: 1620 }, () => new Set());
    const atoms = candidates.flatMap((digits, cell) => digits.length > 1 ? digits.map(digit => atom(cell, digit)) : []);
    const weak = (a, b) => {
      graph[literal(a, true)].add(literal(b, false));
      graph[literal(b, true)].add(literal(a, false));
    };
    const strong = (a, b) => {
      graph[literal(a, false)].add(literal(b, true));
      graph[literal(b, false)].add(literal(a, true));
    };
    for (const [cell, values] of candidates.entries()) {
      for (const [index, digit] of values.entries()) {
        for (const other of values.slice(index + 1)) weak(atom(cell, digit), atom(cell, other));
        for (const peer of core.peersOf(cell)) {
          if (peer > cell && candidates[peer].includes(digit)) weak(atom(cell, digit), atom(peer, digit));
        }
      }
      if (values.length === 2) strong(...values.map(digit => atom(cell, digit)));
    }
    for (const unit of units) for (let digit = 1; digit <= 9; digit += 1) {
      const places = unit.filter(cell => candidates[cell].includes(digit));
      if (places.length === 2 && places.every(cell => candidates[cell].length > 1)) {
        strong(...places.map(cell => atom(cell, digit)));
      }
    }
    const depthLimit = Math.min(24, Math.max(3, Number(options.maxDepth) || 12));
    const reach = new Map();
    let walkGuardianLinks;
    const walkedGuardianProofs = new Map();
    function traceFrom(source) {
      if (reach.has(source)) return reach.get(source);
      const start = literal(source, true);
      const previous = new Int16Array(graph.length).fill(-1);
      const depth = new Uint8Array(graph.length);
      const queue = [start];
      previous[start] = start;
      for (let index = 0; index < queue.length; index += 1) {
        const node = queue[index];
        if (depth[node] >= depthLimit) continue;
        for (const next of graph[node]) {
          if (previous[next] !== -1) continue;
          previous[next] = node;
          depth[next] = depth[node] + 1;
          queue.push(next);
        }
      }
      const pathTo = end => {
        if (previous[end] === -1) return null;
        const path = [];
        for (let node = end; node !== start; node = previous[node]) path.push(decode(node));
        return [decode(start), ...path.reverse()];
      };
      const trace = { previous, depth, pathTo };
      reach.set(source, trace);
      return trace;
    }

    function analyze(cells, guardians, { allowInside = false } = {}) {
      if (guardians.length !== 2 || guardians.some(group => !group.cells.length)) return null;
      const groups = guardians.map(group => group.cells.map(cell => atom(cell, group.digit)));
      const traces = groups.map(group => group.map(traceFrom));
      if (groups.some((group, side) => group.some((id, index) =>
        traces[side][index].previous[literal(id, false)] !== -1))) return;
      const scope = new Set(allowInside ? guardians.flatMap(group => group.cells) : cells);
      const leavesScope = path => path.some(item => !scope.has(item.cell));
      // Separate Type 9's second open-chain form from the ordinary ring.
      // If X=true forces Y=true and then Y=false in the UR, X is impossible.
      // The reciprocal chain makes Y impossible as well.  This is a
      // two-way guardian contradiction, not a ring that forces both digits
      // true.
      const twoWayPaths = traces.map((entries, side) => entries.map(trace => {
        const opposite = groups[1 - side];
        for (const target of opposite) {
          const path = trace.pathTo(literal(target, false));
          if (!path || path.length <= 2 || !leavesScope(path.slice(0, -1))) continue;
          if (path.some(item => item.on && opposite.includes(atom(item.cell, item.digit)))) {
            return path;
          }
        }
        return null;
      }));
      const twoWay = twoWayPaths.every(paths => paths.every(Boolean));
      if (twoWay) {
        const eliminations = [];
        const witnesses = [];
        for (const [side, group] of groups.entries()) {
          for (const target of group) {
            const targetCell = Math.floor(target / 10);
            const targetDigit = target % 10;
            const paths = twoWayPaths[1 - side].filter(path => {
              const end = path[path.length - 1];
              return end.cell === targetCell && end.digit === targetDigit && !end.on;
            });
            if (!paths.length) continue;
            eliminations.push({ cell: targetCell, digit: targetDigit });
            witnesses.push({ cell: targetCell, digit: targetDigit, paths });
          }
        }
        if (eliminations.length) return {
          ring: false, twoWay: true, twoWayPaths, forcedGuardians: [], ringPaths: [],
          witnesses, eliminations,
        };
      }
      const basicRingPaths = traces.map((entries, side) => entries.map(trace =>
        groups[1 - side].map(target => trace.pathTo(literal(target, true)))
          .find(path => path && leavesScope(path))));
      const ringPathOptions = basicRingPaths.map(paths => paths.map(path => path ? [path] : []));
      if (options.enableFullGuardianLinks !== false) {
        const scopeKey = [...scope].sort((a, b) => a - b).join(',');
        const pathKey = path => path.map(item => [
          item.digit, item.cells || [item.cell], item.on, item.als?.cells,
        ].join(':')).join('|');
        for (const [side, guardian] of guardians.entries()) {
          const opposite = guardians[1 - side];
          for (const [index, cell] of guardian.cells.entries()) {
            walkGuardianLinks ??= core.createGuardianLinkWalker?.(candidates, options);
            const key = `on:${atom(cell, guardian.digit)}:${groups[1 - side].join(',')}:${scopeKey}`;
            if (!walkedGuardianProofs.has(key)) {
              walkedGuardianProofs.set(key, walkGuardianLinks?.(
                { cell, digit: guardian.digit }, [opposite], Math.floor(depthLimit / 2),
                { targetOn: true, scope },
              )?.[0] || []);
            }
            const paths = ringPathOptions[side][index];
            const seen = new Set(paths.map(pathKey));
            for (const path of walkedGuardianProofs.get(key)) {
              const signature = pathKey(path);
              if (seen.has(signature)) continue;
              seen.add(signature);
              paths.push(path);
            }
            if (!paths.length) break;
          }
          if (ringPathOptions[side].some(paths => !paths.length)) break;
        }
      }
      const ring = ringPathOptions.every(cases => cases.every(paths => paths.length));
      const ringPaths = ring ? ringPathOptions.map(cases => cases.map(paths => paths[0])) : [];
      // External Type 9 forcing starts from an arbitrary candidate outside
      // the UR, not necessarily from one of the two guardian cells.  If that
      // candidate is ON and the normal XOR walk ends with the opposite
      // guardian OFF, the external candidate is the invalid one.
      if (!ring && options.enableFullGuardianLinks !== false) {
        const eliminations = [];
        const witnesses = [];
        for (const [side, guardian] of guardians.entries()) {
          const opposite = guardians[1 - side];
          const targets = opposite.cells.map(cell => ({ cell, digit: opposite.digit }));
          for (const [cell, values] of candidates.entries()) {
            const digit = guardian.digit;
            if (cells.includes(cell) || values.length < 2 || !values.includes(digit)
              || !guardian.cells.every(other => core.peersOf(cell).includes(other))) continue;
            walkGuardianLinks ??= core.createGuardianLinkWalker?.(candidates, options);
            const key = atom(cell, digit) + ':' + groups[1 - side].join(',');
            if (!walkedGuardianProofs.has(key)) {
              walkedGuardianProofs.set(key,
                walkGuardianLinks?.({ cell, digit }, targets, Math.floor(depthLimit / 2)));
            }
            const pathsByGuardian = walkedGuardianProofs.get(key);
            if (!pathsByGuardian?.length || !pathsByGuardian.every(paths => paths.length)) continue;
            eliminations.push({ cell, digit });
            witnesses.push({ cell, digit, paths: pathsByGuardian.flat(), directGuardians: guardian.cells });
          }
        }
        if (eliminations.length) return {
          ring: false, twoWay: false, forcedGuardians: [], ringPaths: [],
          witnesses, eliminations, externalForcing: true,
        };
      }
      const eliminations = [];
      const witnesses = [];
      for (const target of atoms) {
        if (!ring && scope.has(Math.floor(target / 10))) continue;
        const end = literal(target, false);
        const off = traces.map(entries => entries.every(trace => trace.previous[end] !== -1));
        if (ring ? !off.some(Boolean) : !off.every(Boolean)) continue;
        const direct = traces.map(entries => entries.every(trace => trace.depth[end] === 1));
        if (!ring && (!direct.some(Boolean) || direct.every(Boolean))) continue;
        const paths = traces.flatMap((entries, side) => off[side] ? entries.map(trace => trace.pathTo(end)) : []);
        if (!ring && !paths.some(path => path.length > 2 && leavesScope(path.slice(0, -1)))) continue;
        const { cell, digit } = decode(end);
        eliminations.push({ cell, digit });
        witnesses.push({ cell, digit, paths });
      }
      if (ring) {
        // Once a guardian group is true, a candidate is off if every member
        // case and every selectable route from that group turns it off.
        const known = new Set(eliminations.map(item => atom(item.cell, item.digit)));
        for (const cases of ringPathOptions) {
          const branches = cases.flat();
          const offSets = branches.map(path => new Set(path.filter(item => !item.on)
            .flatMap(item => item.atoms ? item.atoms.map(a => atom(a.cell, a.digit))
              : (item.cells || [item.cell]).map(cell => atom(cell, item.digit)))));
          for (const target of offSets[0]) {
            if (known.has(target) || !offSets.every(off => off.has(target))) continue;
            const cell = Math.floor(target / 10);
            const digit = target % 10;
            if (candidates[cell].length < 2 || !candidates[cell].includes(digit)) continue;
            known.add(target);
            eliminations.push({ cell, digit });
            witnesses.push({ cell, digit, paths: branches });
          }
        }
        // A closed proof without a candidate removal is not an applicable move.
        if (!eliminations.length) return;
        return { ring, forcedGuardians: guardians, ringPaths, ringPathOptions, witnesses, eliminations };
      }
      // Reverse presentation is only allowed for candidates already proven
      // by the normal Type 9 elimination pass.  Intermediate AIC nodes are
      // not independent eliminations and must never become new starts.
      const reverseWitnesses = [];
      for (const target of atoms) {
        const targetCell = Math.floor(target / 10);
        const targetDigit = target % 10;
        if (scope.has(targetCell) || !eliminations.some(item =>
          item.cell === targetCell && item.digit === targetDigit)) continue;
        const trace = traceFrom(target);
        const paths = groups.flatMap(group => group.map(guardian =>
          trace.pathTo(literal(guardian, false))))
          .filter(path => path && path.length > 2 && leavesScope(path.slice(0, -1))
            // A same-digit start-to-same-guardian walk is not the Type 9
            // opposite-guardian premise; it is merely a normal implication.
            && path[path.length - 1].digit !== targetDigit);
        if (paths.length) reverseWitnesses.push({ cell: targetCell, digit: targetDigit, paths });
      }
      const reverseGroups = [];
      const reverseBySuffix = new Map();
      for (const witness of reverseWitnesses) {
        const path = witness.paths.slice().sort((a, b) => a.length - b.length)[0];
        if (!path) continue;
        const suffix = path.slice(1).map(item => `${item.cell}:${item.digit}:${item.on ? 1 : 0}`).join(',');
        const key = `${witness.digit}|${suffix}`;
        if (!reverseBySuffix.has(key)) reverseBySuffix.set(key, []);
        reverseBySuffix.get(key).push(witness);
      }
      for (const witnessesForSuffix of reverseBySuffix.values()) {
        const remaining = new Set(witnessesForSuffix.map(item => item.cell));
        while (remaining.size) {
          const cell = [...remaining][0];
          const best = units
            .map(unit => ({ cells: [...remaining].filter(other => unit.includes(other)) }))
            .sort((a, b) => b.cells.length - a.cells.length)[0];
          const cellsInGroup = (best.cells.length > 1 ? best.cells : [cell]).sort((a, b) => a - b);
          cellsInGroup.forEach(other => remaining.delete(other));
          const representative = witnessesForSuffix.find(item => item.cell === cellsInGroup[0]);
          reverseGroups.push({ digit: representative.digit, cells: cellsInGroup,
            path: representative.paths.slice().sort((a, b) => a.length - b.length)[0] });
        }
      }
      if (!eliminations.length) return;
      return {
        ring: false, forcedGuardians: [], ringPaths: [],
        witnesses, reverseWitnesses, reverseGroups, eliminations,
      };
    }
    return { analyze, depthLimit };
  }

  function findUniquenessType9(candidateGrid, options = {}) {
    const extended = options.extended === true;
    const tech = extended ? 'uniqueness-extended-type-9' : 'uniqueness-type-9';
    const unsupportedVariants = ['diagonal', 'antiDiagonal', 'windoku', 'antiKing', 'antiKnight', 'nonConsecutive']
      .filter(name => core.getVariantSettings?.()[name]);
    if (unsupportedVariants.length) return { results: [], unsupportedVariants };
    const candidates = Array.from({ length: 81 }, (_, cell) =>
      [...new Set(candidateGrid?.[cell] || [])].sort((a, b) => a - b));
    const units = classicUnits();
    const houses = candidates.map((_, cell) => units.flatMap((unit, index) => unit.includes(cell) ? [index] : []));
    const { analyze, depthLimit } = createGuardianAic(candidates, options);
    const results = [];
    const seen = new Set();
    let states = 0;
    function record(cells, digits, extras) {
      const key = digits.join('') + ':' + cells.join(',');
      if (seen.has(key)) return;
      seen.add(key);
      const guardians = extras.map(digit => ({
        digit, cells: cells.filter(cell => candidates[cell].includes(digit)),
      }));
      const proof = analyze(cells, guardians);
      if (!proof) return;
      results.push({
        tech, classification: (extended ? 'Extended Unique Rectangle' : 'Unique Rectangle') + ' Type 9'
          + (proof.ring ? ' Ring' : proof.twoWay ? ' Two-Way' : ''),
        type: 9, extended, size: cells.length, cells, digits, guardians, ...proof,
      });
    }

    if (extended) {
      for (const digits of extendedBaseDigitSets()) {
        if (states >= 30000) break;
        const eligible = new Set();
        const plusCellsForPair = new Set();
        for (const [cell, values] of candidates.entries()) {
          const extras = values.filter(digit => !digits.includes(digit));
          if (extras.length > 2 || values.length - extras.length < 2) continue;
          eligible.add(cell);
          if (extras.length) plusCellsForPair.add(cell);
        }
        if (eligible.size < 6 || !plusCellsForPair.size) continue;
        visitVerifiedExtendedTrades({
          candidates, pair: digits, eligible, plusCellsForPair, units, unitByCell: houses,
          onState() {
            if (states >= 30000) return false;
            states += 1;
            if ((states & 1023) === 0) options.onProgress?.({ stage: tech, states, results: results.length });
          },
          accept(cells) {
            if (!EXTENDED_TYPE1_TARGET_SIZES.has(cells.length)) return;
            const extras = [...new Set(cells.flatMap(cell => candidates[cell].filter(digit => !digits.includes(digit))))];
            if (extras.length === 2) record(cells, digits, extras.sort((a, b) => a - b));
          },
        });
      }
      return { results, stats: { states, depthLimit } };
    }

    for (let a = 1; a < 9; a += 1) for (let b = a + 1; b <= 9; b += 1) {
      const digits = [a, b];
      const extras = candidates.map(values => values.filter(digit => !digits.includes(digit)));
      const eligible = candidates.map((values, cell) =>
        values.includes(a) && values.includes(b) && extras[cell].length <= 2);
      for (let start = 0; start < 81 && states < 30000; start += 1) {
        if (!eligible[start] || !extras[start].length) continue;
        const selected = new Map();
        const signs = units.map(() => 0);
        const occupied = units.map(() => 0);
        const scanned = new Set();
        function walk(cell, sign, extraDigits) {
          if (states >= 30000) return;
          const nextExtras = [...new Set([...extraDigits, ...extras[cell]])];
          if (nextExtras.length > 2) return;
          selected.set(cell, sign);
          const signature = [...selected].sort((a, b) => a[0] - b[0]).map(item => item.join(':')).join(',');
          if (!scanned.has(signature)) {
            scanned.add(signature);
            states += 1;
            if ((states & 1023) === 0) options.onProgress?.({ stage: 'uniqueness-type-9', states, results: results.length });
            for (const house of houses[cell]) {
              signs[house] += sign;
              occupied[house] += 1;
            }
            let moves = null;
            for (const [house, balance] of signs.entries()) {
              if (!balance) continue;
              const peers = units[house].filter(other => eligible[other] && !selected.has(other)
                && (!extras[other].length || other >= start)
                && houses[other].every(h => occupied[h] < 2 && signs[h] !== -balance));
              if (!moves || peers.length < moves.cells.length) moves = { cells: peers, sign: -balance };
            }
            if (!moves && nextExtras.length === 2 && TARGET_SIZES.has(selected.size)) {
              record([...selected.keys()].sort((a, b) => a - b), digits, nextExtras.sort((a, b) => a - b));
            } else if (moves && selected.size < 18) {
              for (const other of moves.cells) walk(other, moves.sign, nextExtras);
            }
            for (const house of houses[cell]) {
              signs[house] -= sign;
              occupied[house] -= 1;
            }
          }
          selected.delete(cell);
        }
        walk(start, 1, []);
      }
    }
    return { results, stats: { states, depthLimit } };
  }
  core.createGuardianAic = createGuardianAic;
  core.findUniquenessType9 = findUniquenessType9;
  core.findUniquenessType1 = findUniquenessType1;
  core.findAvoidableUniquenessType1 = findAvoidableUniquenessType1;
  core.findAvoidableUniquenessType2And5 = findAvoidableUniquenessType2And5;
  core.findAvoidableUniquenessType3 = findAvoidableUniquenessType3;
  core.findAvoidableUniquenessType3Als = (candidateGrid, grid, givens, options = {}) =>
    findAvoidableUniquenessType3Als(candidateGrid, grid, givens, options);
  core.findAvoidableUniquenessType4 = findAvoidableUniquenessType4;
  core.findAvoidableUniquenessType6 = findAvoidableUniquenessType6;
  core.findAvoidableUniquenessType7 = findAvoidableUniquenessType7;
  core.findAvoidableUniquenessType8 = findAvoidableUniquenessType8;
  core.findAvoidableExtendedUniquenessType1 = findAvoidableExtendedUniquenessType1;
  core.findAvoidableUniquenessType9 = findAvoidableUniquenessType9;
  core.findAvoidableExtendedUniquenessType2And5 = findAvoidableExtendedUniquenessType2And5;
  core.findAvoidableExtendedUniquenessType3Als = (candidateGrid, grid, givens, options = {}) =>
    findAvoidableExtendedUniquenessType3Als(candidateGrid, grid, givens, options);
  core.findAvoidableExtendedUniquenessType4 = findAvoidableExtendedUniquenessType4;
  core.findAvoidableExtendedUniquenessType6 = findAvoidableExtendedUniquenessType6;
  core.findAvoidableExtendedUniquenessType7 = findAvoidableExtendedUniquenessType7;
  core.findAvoidableExtendedUniquenessType8 = findAvoidableExtendedUniquenessType8;
  core.findAvoidableExtendedUniquenessType9 = findAvoidableExtendedUniquenessType9;
  core.findExtendedUniquenessType1 = findExtendedUniquenessType1;
  core.findUniquenessType2 = findUniquenessType2;
  core.findUniquenessType2And5 = findUniquenessType2And5;
  core.findUniquenessType5 = findUniquenessType5;
  core.findExtendedUniquenessType2And5 = findExtendedUniquenessType2And5;
  core.findUniquenessType3 = findUniquenessType3;
  core.findExtendedUniquenessType3 = (candidateGrid, options = {}) =>
    findUniquenessType3(candidateGrid, { ...options, extended: true });
  core.findUniquenessType4 = findUniquenessType4;
  core.findExtendedUniquenessType4 = findExtendedUniquenessType4;
  core.restrictedFishCycles = restrictedFishCycles;
  core.findUniquenessType6 = findUniquenessType6;
  core.findExtendedUniquenessType6 = findExtendedUniquenessType6;
  core.findUniquenessType7 = findUniquenessType7;
  core.findExtendedUniquenessType7 = (candidateGrid, options = {}) =>
    findUniquenessType7(candidateGrid, { ...options, extended: true });
  core.assumeGuardianOn = assumeGuardianOn;
  core.guardianForcingRecord = guardianForcingRecord;
  core.groupGuardianAssumptions = groupGuardianAssumptions;
  core.createExternalGuardianSearch = createExternalGuardianSearch;
  core.findPairedExternalGuardians = findPairedExternalGuardians;
  core.findDoubleGuardianRectangles = findDoubleGuardianRectangles;
  core.findDoubleDoubleTrades = findDoubleDoubleTrades;
  core.findEntangledGuardians = findEntangledGuardians;
  core.findUniquenessType8 = findUniquenessType8;
  core.findHiddenRectangleType1 = (candidateGrid, options) => findHiddenRectangles(candidateGrid, options);
  core.findHiddenRectangleType2And5 = (candidateGrid, options) =>
    findHiddenRectangles(candidateGrid, { ...options, external: true });
  core.findHiddenRectangleType4 = (candidateGrid, options) =>
    findHiddenRectangles(candidateGrid, { ...options, type4: true });
  core.findHiddenRectangleType3 = findHiddenRectangleType3;
  core.findHiddenRectangleType6 = findHiddenRectangleType6;
  core.findAvoidableHiddenRectangleType1 = findAvoidableHiddenRectangleType1;
  core.findAvoidableHiddenRectangleType2And5 = findAvoidableHiddenRectangleType2And5;
  core.findAvoidableHiddenRectangleType3 = findAvoidableHiddenRectangleType3;
  core.findAvoidableHiddenRectangleType4 = findAvoidableHiddenRectangleType4;
  core.findAvoidableHiddenRectangleType6 = findAvoidableHiddenRectangleType6;
  core.findAvoidableHiddenRectangleType7 = findAvoidableHiddenRectangleType7;
  core.findAvoidableHiddenRectangleType8 = findAvoidableHiddenRectangleType8;
  core.findAvoidableHiddenRectangleType9 = findAvoidableHiddenRectangleType9;
  core.findHiddenRectangleType7 = (candidateGrid, options) =>
    findHiddenRectangles(candidateGrid, { ...options, type7: true });
  core.findHiddenRectangleType8 = (candidateGrid, options) => findHiddenRectangleGuardianTrade(candidateGrid, options);
  core.findHiddenRectangleType9 = findHiddenRectangleType9;
  core.findExtendedUniquenessType8 = (candidateGrid, options = {}) =>
    findUniquenessType8(candidateGrid, { ...options, extended: true });
  core.findUniquenessType3Xz = findUniquenessType3Xz;
  core.findExtendedUniquenessType3Xz = (candidateGrid, options = {}) =>
    findUniquenessType3AlsPath(candidateGrid, { ...options, extended: true }, 2);
  core.findExtendedUniquenessType3Xy = (candidateGrid, options = {}) =>
    findUniquenessType3AlsPath(candidateGrid, { ...options, extended: true }, 3);
  core.findUniquenessType3Xy = findUniquenessType3Xy;
  core.findUniquenessType3AlsChain = findUniquenessType3AlsChain;
  core.findExtendedUniquenessType3AlsChain = (candidateGrid, options = {}) =>
    findUniquenessType3AlsPath(candidateGrid, { ...options, extended: true }, 'chain');
})(globalThis);
