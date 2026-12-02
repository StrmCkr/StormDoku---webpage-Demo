/* Qiu/Shufen Deadly Pattern support. */
(function installQiuDeadlyPattern(global) {
  'use strict';
  const core = global.StormDoku;
  const units = [...core.ROWS, ...core.COLS, ...core.BOXES];
  const houses = Array.from({ length: 81 }, (_, cell) =>
    units.flatMap((unit, index) => unit.includes(cell) ? [index] : []));

  // These are the source-backed Qiu forms.  “Dual” is not a generic
  // double-pattern label: it replaces the two ordinary cells with two rows
  // and two columns, creating four interacting regions.
  const QIU_FORMS = Object.freeze({
    'type-1-3-digit': { label: 'Type 1 · 3-digit', morphology: 'three-digit Qiu Type 1' },
    'type-1-4-digit': { label: 'Type 1 · 4-digit', morphology: 'four-digit Qiu Type 1' },
    'type-2-4-digit': { label: 'Type 2 · 4-digit', morphology: 'four-digit Qiu Type 2' },
    'type-3-4-digit': { label: 'Type 3 · 4-digit', morphology: 'four-digit Qiu Type 3' },
    'type-4-4-digit': { label: 'Type 4 · 4-digit', morphology: 'four-digit Qiu Type 4' },
    'type-4-variant': { label: 'Type 4 variant', morphology: 'four-digit Qiu Type 4 variant' },
    dual: { label: 'Dual Qiu', morphology: 'two rows and two columns' },
  });

  // State-transition kernel: every legal filling must have a distinct partner
  // with the same exterior house footprint.  This is intentionally separate
  // from BUG/MUG verification; those results must never be relabelled as QDP.
  function verifyQiuStateTransition(basePairs, budget = { remaining: 100000 }, swapCell = null, requiredHouse = null, canComplete = null) {
    const pairs = (basePairs || []).map(item => ({
      cell: Number(item.cell),
      digits: [...new Set(item.digits || [])].sort((a, b) => a - b),
    }));
    if (pairs.length < 4 || pairs.some(item => item.cell < 0 || item.cell >= 81 || !item.digits.length)) {
      return { verified: false, complete: true, fillings: 0, footprints: 0 };
    }
    const masks = new Uint16Array(units.length);
    const swapIndex = pairs.findIndex(pair => pair.cell === swapCell);
    let orientation = 0;
    const footprints = new Map();
    let fillings = 0;
    let complete = true;
    function fill(index) {
      if (budget.remaining-- <= 0) { complete = false; return; }
      if (index === pairs.length) {
        if (requiredHouse && (masks[requiredHouse.index] & requiredHouse.mask) !== requiredHouse.mask) return;
        if (canComplete && !canComplete(masks)) return;
        const key = masks.join(',');
        const previous = footprints.get(key) || 0;
        footprints.set(key, swapIndex < 0 ? Math.min(2, previous + 1) : previous | orientation);
        fillings += 1;
        return;
      }
      const { cell, digits } = pairs[index];
      for (const digit of digits) {
        const bit = 1 << digit;
        if (houses[cell].some(house => masks[house] & bit)) continue;
        for (const house of houses[cell]) masks[house] |= bit;
        if (index === swapIndex) orientation = digit === digits[0] ? 1 : 2;
        fill(index + 1);
        for (const house of houses[cell]) masks[house] ^= bit;
        if (!complete) return;
      }
    }
    fill(0);
    return {
      verified: complete && fillings > 0 && [...footprints.values()].every(count => count === (swapIndex < 0 ? 2 : 3)),
      complete, fillings, footprints: footprints.size,
    };
  }

  function sortedCandidates(candidateGrid, cell) {
    return [...new Set(candidateGrid?.[cell] || [])].filter(d => d >= 1 && d <= 9).sort((a, b) => a - b);
  }

  function cellName(cell) {
    return `r${Math.floor(cell / 9) + 1}c${cell % 9 + 1}`;
  }

  function findQiuPairDeductions(candidateGrid, options = {}) {
    // The footprint below preserves the classic row/column/box constraints.
    if (Object.values(core.getVariantSettings()).some(Boolean)) return [];
    const mode = options.mode || 'type-1-4-digit';
    const threeDigit = mode === 'type-1-3-digit';
    const type2 = mode === 'type-2-4-digit';
    const type3 = mode === 'type-3-4-digit';
    const type4 = mode === 'type-4-4-digit';
    const variant = mode === 'type-4-variant';
    if (!threeDigit && !type2 && !type3 && !type4 && !variant && mode !== 'type-1-4-digit') return [];

    const fixed = Array.from({ length: 81 }, (_, cell) => Number(options.grid?.[cell] || 0));
    const candidates = fixed.map((digit, cell) => digit ? [] :
      sortedCandidates(candidateGrid, cell).filter(value => core.canPlace(fixed, cell, value)));
    const results = [];
    const budget = { remaining: options.maxStates ?? 250000 };
    for (const lines of [core.ROWS, core.COLS]) {
      const lineLabel = lines === core.ROWS ? 'r' : 'c';
      for (let first = 0; first < 9; first += 1) for (let second = first + 1; second < 9; second += 1) {
        if (Math.floor(first / 3) !== Math.floor(second / 3)) continue;
        const L1 = lines[first], L2 = lines[second];
        const lineCells = [...L1, ...L2].filter(cell => !fixed[cell]);
        if (lineCells.some(cell => !candidates[cell].length)) continue;
        for (let x = 0; x < 9; x += 1) for (let y = x + 1; y < 9; y += 1) {
          if (Math.floor(x / 3) !== Math.floor(y / 3)) continue;
          const P = [L1[x], L1[y], L2[x], L2[y]];
          const support = P.filter(cell => !fixed[cell]);
          if (support.length !== 4 && !(threeDigit && support.length === 3)) continue;
          let unmatched = 0;
          const fixedPairs = [[], []];
          for (let i = 0; i < 9; i += 1) {
            const left = fixed[L1[i]], right = fixed[L2[i]];
            if (Boolean(left) !== Boolean(right)) unmatched += 1;
            if (left) fixedPairs[0].push(left);
            if (right) fixedPairs[1].push(right);
          }
          const difference = fixedPairs.flatMap((digits, index) => digits.filter(digit => !fixedPairs[1 - index].includes(digit)));
          if (unmatched !== 1 || difference.length !== 1) continue;

          const boxIndex = houses[P[0]][2] - 18;
          const B = core.BOXES[boxIndex];
          const confined = [...new Set(support.flatMap(cell => candidates[cell]))].filter(digit =>
            !B.some(cell => fixed[cell] === digit)
            && B.every(cell => support.includes(cell) || !candidates[cell].includes(digit)));

          for (let extra = 0; extra < 9; extra += 1) {
            if (Math.floor(extra / 3) === Math.floor(first / 3)) continue;
            const pairCells = [lines[extra][x], lines[extra][y]];
            if (threeDigit && support.length === 4) {
              results.push(...findFourCellQiu({
                candidates, fixed, budget, pairCells, lineCells, confined, boxIndex,
                structure: { L1, L2, C1: pairCells[0], C2: pairCells[1], P, B },
                lineName: lineLabel + (first + 1) + (second + 1),
              }));
              if (budget.remaining <= 0) return results;
              continue;
            }
            if (type4 || variant) {
              results.push(...findQiuType4({
                mode, variant, candidates, fixed, budget, pairCells, lineCells,
                confined, boxIndex, structure: { L1, L2, C1: pairCells[0], C2: pairCells[1], P, B },
                lineName: lineLabel + (first + 1) + (second + 1),
              }));
              if (budget.remaining <= 0) return results;
              continue;
            }
            const shared = confined.filter(digit => pairCells.every(cell => candidates[cell].includes(digit)));
            for (let a = 0; a < shared.length; a += 1) for (let b = a + 1; b < shared.length; b += 1) {
              const digits = [shared[a], shared[b]];
              const order = pairCells.slice().sort((left, right) => candidates[left].length - candidates[right].length);
              const [anchor, target] = order;
              const escapes = [...new Set(pairCells.flatMap(cell => candidates[cell]))]
                .filter(digit => !digits.includes(digit)).sort((left, right) => left - right);
              let triples = [];
              let sharedEscapeEliminations = [];
              if (type2) {
                if (escapes.length !== 1 || pairCells.some(cell => candidates[cell].length !== 3)) continue;
                const [digit] = escapes;
                const targetPeers = new Set(core.peersOf(target));
                sharedEscapeEliminations = core.peersOf(anchor)
                  .filter(cell => targetPeers.has(cell) && candidates[cell].includes(digit)
                    && candidates[cell].length > 1)
                  .map(cell => ({ cell, digit }));
                if (!sharedEscapeEliminations.length) continue;
              } else if (type3) {
                if (candidates[anchor].length <= 2 || !escapes.length || escapes.length > 3) continue;
                triples = findQiuEscapeTriples(candidates, pairCells, escapes);
                if (!triples.length) continue;
              } else if (candidates[anchor].length !== 2 || candidates[target].length <= 2) continue;
              if (budget.remaining <= 0) return results;

              // Test the branch in which the two extra cells use the pair.
              // Both orders must realize the same house footprints.
              const cells = [anchor, target, ...lineCells];
              const basePairs = cells.map((cell, index) => ({
                // In the three-digit form a trade may restore a mark in
                // a moved line cell. The fixed support cell stays outside
                // the trade, and the extra pair is still limited by the marks.
                cell, digits: index < 2 ? digits : threeDigit ? core.candidatesFor(fixed, cell) : candidates[cell],
              })).sort((a, b) => a.digits.length - b.digits.length);
              const transition = verifyQiuStateTransition(basePairs, budget, type3 ? null : anchor, {
                index: 18 + boxIndex, mask: (1 << digits[0]) | (1 << digits[1]),
              });
              if (!transition.verified) continue;
              const record = {
                tech: 'qiu-deadly-pattern-' + mode,
                name: "Qiu's Deadly Pattern · " + QIU_FORMS[mode].label,
                cells, basePairs, digits, stateTransition: transition,
                proof: `${lineLabel}${first + 1}${second + 1} with ${cellName(anchor)}, ${cellName(target)}. `
                  + `{${digits.join('')}} confined to ${support.map(cellName).join(', ')} in b${boxIndex + 1}. `
                  + (type3 ? 'Every filling with this pair has a distinct filling with the same house footprint.'
                    : 'Both orders of the pair give the same possible house footprints.'),
                structure: { L1, L2, C1: anchor, C2: target, P, B },
                threeDigit,
              };
              if (type2) {
                const [escapeDigit] = escapes;
                results.push({
                  ...record, escapeDigit, eliminations: sharedEscapeEliminations,
                  proof: record.proof + ` Exactly one of ${pairCells.map(cellName).join(', ')} must use ${escapeDigit} `
                    + 'to avoid the trade. Remove it from cells that see both.',
                  highlights: { base: pairCells, support, eliminations: sharedEscapeEliminations },
                });
              } else if (type3) {
                for (const triple of triples) {
                  results.push({
                    ...record, cells: [...cells, ...triple.companions],
                    eliminations: triple.eliminations, escapeTriple: triple,
                    proof: record.proof + ` To avoid the trade, at least one of ${pairCells.map(cellName).join(', ')} `
                      + `uses {${escapes.join('')}}. With ${triple.companions.map(cellName).join(', ')}, `
                      + `this reserves {${triple.digits.join('')}} in b${triple.box + 1}.`,
                    highlights: { base: pairCells, support, companions: triple.companions, eliminations: triple.eliminations },
                  });
                }
              } else {
                const eliminations = digits.map(digit => ({ cell: target, digit }));
                results.push({ ...record, eliminations, highlights: { base: pairCells, support, eliminations } });
              }
            }
          }
        }
      }
    }
    return results;
  }

  function findFourCellQiu({ candidates, fixed, budget, pairCells, lineCells, confined, boxIndex, structure, lineName }) {
    const { P } = structure;
    if (confined.length < 2 || pairCells.some(cell => candidates[cell].length < 2)) return [];
    const tradeCells = [...pairCells, ...lineCells];
    const extraDigits = [...new Set(pairCells.flatMap(cell => candidates[cell]))];
    if (extraDigits.length !== 4) return [];
    const sees = (left, right) => houses[left].some(house => houses[right].includes(house));
    const results = [];
    const seen = new Set();

    function lockedWitness(target, digit, domains) {
      const peers = [...new Set(houses[target].flatMap(house => units[house]))]
        .filter(cell => cell !== target && domains[cell].length > 0);
      const single = peers.find(cell => domains[cell].length === 1 && domains[cell][0] === digit);
      if (single !== undefined) return { cells: [single], digits: [digit] };
      for (const first of peers) {
        const digits = domains[first];
        if (digits.length !== 2 || !digits.includes(digit)) continue;
        const second = peers.find(cell => cell !== first && sees(first, cell)
          && domains[cell].length === 2 && domains[cell].every(value => digits.includes(value)));
        if (second !== undefined) return { cells: [first, second], digits };
      }
      return null;
    }

    for (const forkDigit of extraDigits.filter(digit => !confined.includes(digit))) {
      for (let house = 0; house < units.length; house += 1) {
        if (units[house].some(cell => fixed[cell] === forkDigit)) continue;
        const seats = units[house].filter(cell => candidates[cell].includes(forkDigit));
        if (seats.length < 2 || seats.length > 3 || seats.some(cell => tradeCells.includes(cell))) continue;
        if (!seats.some(seat => pairCells.every(cell => sees(seat, cell)))) continue;
        const seatKey = forkDigit + ':' + seats.join(',');
        if (seen.has(seatKey)) continue;
        seen.add(seatKey);

        const cases = seats.map(seat => {
          const domains = candidates.map((digits, cell) => cell === seat ? [forkDigit]
            : sees(seat, cell) ? digits.filter(digit => digit !== forkDigit) : digits);
          return { seat, domains };
        });
        for (const tradeCase of cases) {
          if (budget.remaining <= 0) return results;
          const tradeDigits = [...new Set(pairCells.flatMap(cell => tradeCase.domains[cell]))].sort((a, b) => a - b);
          if (tradeDigits.length !== 3 || tradeDigits.includes(forkDigit)
            || pairCells.some(cell => tradeCase.domains[cell].length < 2)) continue;
          const unconfined = tradeDigits.filter(digit => !confined.includes(digit));
          if (unconfined.length !== 1) continue;
          const [digit] = unconfined;
          const otherCases = cases.filter(item => item !== tradeCase);
          const deductions = P.filter(cell => tradeCase.domains[cell].includes(digit)
            && candidates[cell].length > 1).map(cell => ({
            cell, digit, witnesses: otherCases.map(item => lockedWitness(cell, digit, item.domains)),
          })).filter(item => item.witnesses.every(Boolean));
          if (!deductions.length) continue;

          // In this case, placing the last digit in the support joins the
          // other two confined digits there. Keep the branch seat fixed
          // and require a distinct filling for every resulting footprint.
          const basePairs = tradeCells.map(cell => ({ cell, digits: tradeCase.domains[cell] }))
            .sort((left, right) => left.digits.length - right.digits.length);
          const transition = verifyQiuStateTransition(basePairs, budget, null, {
            index: 18 + boxIndex,
            mask: tradeDigits.reduce((mask, value) => mask | (1 << value), 0),
          });
          if (!transition.verified) continue;
          const eliminations = deductions.map(({ cell, digit }) => ({ cell, digit }));
          const branches = otherCases.map(({ seat }, index) => ({
            seat, witnesses: deductions.map(item => ({ target: item.cell, ...item.witnesses[index] })),
          }));
          branches.push({ seat: tradeCase.seat, stateTransition: transition });
          const proofParts = branches.map(branch => {
            const start = `${cellName(branch.seat)}=${forkDigit}`;
            if (branch.stateTransition) return start + ` forces a deadly {${tradeDigits.join('')}} trade if ${digit} enters b${boxIndex + 1} support`;
            const locks = branch.witnesses.map(witness =>
              `{${witness.digits.join('')}} at ${witness.cells.map(cellName).join(', ')}`);
            return start + ' locks ' + [...new Set(locks)].join(' and ');
          });
          const companions = [...new Set([...seats, ...branches.flatMap(branch =>
            (branch.witnesses || []).flatMap(witness => witness.cells))])];
          results.push({
            tech: 'qiu-deadly-pattern-type-1-3-digit',
            name: "Qiu's Deadly Pattern · Three digits in four cells",
            cells: [...new Set([...tradeCells, ...companions])], basePairs, eliminations, structure,
            digits: tradeDigits, threeDigit: true, fourCellQiu: true, branches,
            stateTransition: transition, forkDigit, forkHouse: house,
            proof: `${lineName} with ${pairCells.map(cellName).join(', ')}. ${proofParts.join('. ')}.`,
            highlights: { base: pairCells, support: P, companions, eliminations },
          });
        }
      }
    }
    return results;
  }

  function findQiuType4({ mode, variant, candidates, fixed, budget, pairCells, lineCells,
    confined, boxIndex, structure, lineName }) {
    const { P, B } = structure;
    const union = [...new Set(pairCells.flatMap(cell => candidates[cell]))].sort((a, b) => a - b);
    if (union.length < 2 || pairCells.some(cell => candidates[cell].length < 2)) return [];
    const cells = [...pairCells, ...lineCells];
    const results = [];

    function prove(digits, assumption = null) {
      const [a, b] = digits;
      const basePairs = cells.map((cell, index) => {
        // A trade can restore a pencilmark in a moved cell. Its replacement
        // value must still respect all fixed values and the house footprint.
        const values = index < 2 ? candidates[cell] : core.candidatesFor(fixed, cell);
        const domain = assumption && houses[assumption.cell].some(house => houses[cell].includes(house))
          ? values.filter(digit => digit !== assumption.digit) : values;
        return { cell, digits: index < 2 ? domain.filter(digit => digits.includes(digit)) : domain };
      }).sort((left, right) => left.digits.length - right.digits.length);
      const stateTransition = verifyQiuStateTransition(basePairs, budget, null, {
        index: 18 + boxIndex, mask: (1 << a) | (1 << b),
      }, qiuHouseCompletion(cells, candidates, fixed, assumption));
      return { digits, basePairs, stateTransition };
    }

    function add(branches, eliminations, reason, lockHouse, assumption) {
      if (!eliminations.length || eliminations.some(({ cell }) =>
        candidates[cell].every(digit => eliminations.some(item => item.cell === cell && item.digit === digit)))) return;
      results.push({
        tech: 'qiu-deadly-pattern-' + mode,
        name: "Qiu's Deadly Pattern · " + QIU_FORMS[mode].label,
        cells: assumption ? [...cells, assumption.cell] : cells,
        digits: [...new Set(branches.flatMap(branch => branch.digits))].sort((a, b) => a - b),
        basePairs: branches[0].basePairs, stateTransition: branches[0].stateTransition,
        branches, structure, eliminations, lockHouse, assumption,
        proof: `${lineName} with ${pairCells.map(cellName).join(', ')} and support ${P.map(cellName).join(', ')}. `
          + reason + ' Each legal filling of the resulting construct has a distinct filling with the same house footprint.',
        highlights: { base: pairCells, support: P, eliminations },
      });
    }

    if (!variant) {
      for (const locked of confined) {
        const lockHouse = houses[pairCells[0]].find(index => houses[pairCells[1]].includes(index)
          && units[index].every(cell => fixed[cell] !== locked
            && (pairCells.includes(cell) || !candidates[cell].includes(locked))));
        if (lockHouse === undefined || !pairCells.every(cell => candidates[cell].includes(locked))) continue;
        for (const digit of confined) {
          if (digit === locked || budget.remaining <= 0 || !pairCells.every(cell => candidates[cell].includes(digit))) continue;
          const branch = prove([locked, digit].sort((a, b) => a - b));
          if (!branch.stateTransition.verified) continue;
          const houseName = ['r', 'c', 'b'][Math.floor(lockHouse / 9)] + (lockHouse % 9 + 1);
          add([branch], pairCells.map(cell => ({ cell, digit })),
            `${locked} is conjugate in ${houseName}. Placing ${digit} in either extra cell forces the pair {${branch.digits.join('')}}.`, lockHouse);
        }
      }
      return results;
    }

    if (union.length === 2 && pairCells.every(cell => candidates[cell].length === 2)) {
      for (const digit of union) {
        const other = union.find(value => value !== digit);
        const eliminations = P.filter(cell => candidates[cell].includes(digit)).map(cell => ({ cell, digit }));
        if (budget.remaining <= 0 || confined.includes(digit) || !confined.includes(other) || !eliminations.length
          || B.some(cell => fixed[cell] === digit)) continue;
        const branch = prove(union);
        if (branch.stateTransition.verified) {
          add([branch], eliminations, `The extra cells use {${union.join('')}}. ${other} is confined to the support in b${boxIndex + 1}. `
            + `Placing ${digit} in that support completes the deadly construct.`);
        }
      }
    }

    if (union.length < 3 || union.length > 4) return results;
    // Fixing the outside seat can close the support for all extra-cell
    // digits. Check each possible pair while keeping that seat fixed.
    for (const cell of B.filter(cell => !P.includes(cell) && !cells.includes(cell))) {
      if (B.some(other => other !== cell && !P.includes(other)
        && (union.includes(fixed[other]) || candidates[other].some(digit => union.includes(digit))))) continue;
      for (const digit of candidates[cell]) {
        if (budget.remaining <= 0 || union.includes(digit) || candidates[cell].length < 2
          || !P.some(support => candidates[support].includes(digit))) continue;
        const assumption = { cell, digit };
        const branches = [];
        for (let a = 0; a < union.length; a += 1) for (let b = a + 1; b < union.length; b += 1) {
          const digits = [union[a], union[b]];
          if (!digits.every(value => pairCells.some(extra => candidates[extra].includes(value)))) continue;
          branches.push(prove(digits, assumption));
        }
        if (branches.some(branch => !branch.stateTransition.complete
          || branch.stateTransition.fillings > 0 && !branch.stateTransition.verified)) continue;
        const verified = branches.filter(branch => branch.stateTransition.verified);
        if (verified.length) {
          add(verified, [assumption], `With ${cellName(cell)}=${digit}, every feasible extra-cell pair from {${union.join('')}} is deadly.`,
            undefined, assumption);
        }
      }
    }
    return results;
  }

  function qiuHouseCompletion(cells, candidates, fixed, assumption) {
    const changed = new Set(cells);
    const touched = [...new Set(cells.flatMap(cell => houses[cell]))];
    const boundaries = touched.map(index => {
      const domains = units[index].filter(cell => !changed.has(cell)).map(cell => {
        const digits = cell === assumption?.cell ? [assumption.digit] : fixed[cell] ? [fixed[cell]] : candidates[cell];
        return digits;
      }).sort((a, b) => a.length - b.length)
        .map(digits => digits.reduce((mask, digit) => mask | (1 << digit), 0));
      return { index, domains, cache: new Map() };
    });
    function match(domains, position, used) {
      if (position === domains.length) return true;
      for (let choices = domains[position] & ~used; choices; choices &= choices - 1) {
        if (match(domains, position + 1, used | (choices & -choices))) return true;
      }
      return false;
    }
    return masks => boundaries.every(({ index, domains, cache }) => {
      const mask = masks[index];
      if (!cache.has(mask)) cache.set(mask, match(domains, 0, mask));
      return cache.get(mask);
    });
  }

  function findQiuEscapeTriples(candidates, pairCells, escapes) {
    const box = houses[pairCells[0]][2] - 18;
    const boxCells = core.BOXES[box];
    const available = boxCells.filter(cell => !pairCells.includes(cell) && candidates[cell].length > 0
      && candidates[cell].length <= 3);
    const triples = [];
    for (let i = 0; i < available.length; i += 1) for (let j = i + 1; j < available.length; j += 1) {
      const companions = [available[i], available[j]];
      const digits = [...new Set([...escapes, ...companions.flatMap(cell => candidates[cell])])].sort((a, b) => a - b);
      if (digits.length !== 3) continue;
      const eliminations = boxCells.filter(cell => !pairCells.includes(cell) && !companions.includes(cell))
        .flatMap(cell => candidates[cell].filter(digit => digits.includes(digit)).map(digit => ({ cell, digit })));
      if (!eliminations.length || eliminations.some(({ cell }) => candidates[cell].every(digit => digits.includes(digit)))) continue;
      triples.push({ box, companions, digits, eliminations });
    }
    return triples;
  }

  function verifyDualQiuStructure(pattern = {}) {
    const rows = [...new Set((pattern.rows || []).map(Number))];
    const cols = [...new Set((pattern.cols || []).map(Number))];
    const validRows = rows.length === 2 && rows.every(row => row >= 0 && row < 9);
    const validCols = cols.length === 2 && cols.every(col => col >= 0 && col < 9);
    if (!validRows || !validCols) return { verified: false, reason: 'Dual Qiu requires exactly two rows and two columns.' };
    if (Math.floor(rows[0] / 3) !== Math.floor(rows[1] / 3)) {
      return { verified: false, reason: 'The two Dual Qiu rows must share a band.' };
    }
    if (Math.floor(cols[0] / 3) !== Math.floor(cols[1] / 3)) {
      return { verified: false, reason: 'The two Dual Qiu columns must share a stack.' };
    }
    return {
      verified: true,
      rows,
      cols,
      regions: [
        rows.flatMap(row => core.ROWS[row]),
        cols.flatMap(col => core.COLS[col]),
        rows.flatMap(row => cols.map(col => row * 9 + col)),
      ],
    };
  }

  function findDualQiu(candidateGrid, options) {
    if (Object.values(core.getVariantSettings()).some(Boolean)) return [];
    const fixed = Array.from({ length: 81 }, (_, cell) => Number(options.grid?.[cell] || 0));
    const domains = core.allCandidates(fixed);
    const candidates = domains.map((domain, cell) =>
      sortedCandidates(candidateGrid, cell).filter(digit => domain.includes(digit)));
    const budget = { remaining: options.maxStates ?? 250000 };
    const results = [];
    const pairs = [[0, 1], [0, 2], [1, 2]].flatMap(pair =>
      [0, 3, 6].map(offset => pair.map(index => index + offset)));

    function fixedSeats(lines, pair, cross) {
      const seats = [];
      for (let index = 0; index < 9; index += 1) {
        if (cross.includes(index)) continue;
        const cells = pair.map(line => lines[line][index]);
        if (Boolean(fixed[cells[0]]) !== Boolean(fixed[cells[1]])) {
          const cell = cells.find(value => !fixed[value]);
          const opposite = lines[pair[cell === cells[0] ? 1 : 0]];
          seats.push({ index, cell, opposite });
        }
      }
      return seats;
    }

    for (const rows of pairs) for (const cols of pairs) {
      const intersection = rows.flatMap(row => cols.map(col => core.ROWS[row][col]));
      if (intersection.some(cell => fixed[cell])) continue;
      const rowSeats = fixedSeats(core.ROWS, rows, cols);
      const colSeats = fixedSeats(core.COLS, cols, rows);
      const cells = [...new Set([...rows.flatMap(row => core.ROWS[row]), ...cols.flatMap(col => core.COLS[col])])]
        .filter(cell => !fixed[cell]);
      for (const [primary, transverse] of [[rowSeats, colSeats], [colSeats, rowSeats]]) {
        if (primary.length !== 1 || transverse.length !== 2
          || Math.floor(transverse[0].index / 3) !== Math.floor(transverse[1].index / 3)) continue;
        const { cell, opposite } = primary[0];
        if (candidates[cell].length < 2) continue;
        for (const digit of candidates[cell].filter(value => opposite.some(seat => fixed[seat] === value))) {
          if (budget.remaining <= 0) return results;

          // Preserve the assumption and fixed entries in both fillings.
          // Testing all legal values also covers incomplete pencilmarks.
          const basePairs = cells.map(index => ({ cell: index, digits: index === cell ? [digit] : domains[index] }))
            .sort((left, right) => left.digits.length - right.digits.length);
          const transition = verifyQiuStateTransition(basePairs, budget);
          if (!transition.verified) continue;
          const eliminations = [{ cell, digit }];
          results.push({
            tech: 'qiu-deadly-pattern-dual',
            name: "Dual Qiu's Deadly Pattern",
            cells, digits: [digit], basePairs, eliminations, stateTransition: transition,
            dualStructure: { ...verifyDualQiuStructure({ rows, cols }), intersection },
            proof: `r${rows.map(row => row + 1).join('')} × c${cols.map(col => col + 1).join('')}. `
              + `With ${cellName(cell)}=${digit}, every legal filling of the four lines has a distinct filling `
              + 'with the same row, column and box digit sets.',
            highlights: { base: [cell], support: intersection, eliminations },
          });
        }
      }
    }
    return results;
  }

  function findQiuDeadlyPattern(candidateGrid, options = {}) {
    // Template seeds will be added as the formal Qiu cases are ported.  Do
    // not use BUG/MUG as a fallback: a similar footprint is not the same proof.
    const results = [];
    if (options.mode === 'dual') results.push(...findDualQiu(candidateGrid, options));
    if (['type-1-4-digit', 'type-1-3-digit', 'type-2-4-digit', 'type-3-4-digit', 'type-4-4-digit',
      'type-4-variant'].includes(options.mode)) {
      results.push(...findQiuPairDeductions(candidateGrid, options));
    }
    for (const pattern of options.patterns || []) {
      const dualStructure = options.mode === 'dual' ? verifyDualQiuStructure(pattern) : { verified: true };
      if (!dualStructure.verified) continue;
      const proof = verifyQiuStateTransition(pattern.basePairs || pattern.cells, {
        remaining: options.maxStates || 100000,
      });
      if (pattern.mode && options.mode && pattern.mode !== options.mode) continue;
      if (!proof.verified || !pattern.eliminations?.length) continue;
      results.push({
        tech: 'qiu-deadly-pattern-' + (options.mode || pattern.mode || '3-digit'),
        name: "Qiu's Deadly Pattern · " + (QIU_FORMS[options.mode || pattern.mode]?.label || options.mode || pattern.mode || '3-digit'),
        cells: (pattern.basePairs || pattern.cells).map(item => item.cell),
        digits: pattern.digits || [], basePairs: pattern.basePairs || pattern.cells,
        eliminations: pattern.eliminations, stateTransition: proof,
        dualStructure: options.mode === 'dual' ? dualStructure : undefined,
        proof: pattern.proof || 'paired state-transition footprints',
      });
    }
    return { results, stats: { states: 0, verifiedPatterns: results.length } };
  }

  core.verifyQiuStateTransition = verifyQiuStateTransition;
  core.findQiuDeadlyPattern = findQiuDeadlyPattern;
  core.qiuDeadlyPatternForms = QIU_FORMS;
  core.findQiuType1 = findQiuPairDeductions;
  core.verifyDualQiuStructure = verifyDualQiuStructure;
})(globalThis);
