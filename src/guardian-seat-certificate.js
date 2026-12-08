(function (root) {
'use strict';

// Classic Sudoku. Bit d represents digit d. All cells are zero-based.
const cells = Array.from({ length: 81 }, (_, i) => i);
const houseOf = cell => [
  Math.floor(cell / 9), 9 + cell % 9,
  18 + 3 * Math.floor(cell / 27) + Math.floor((cell % 9) / 3),
];
const houses = Array.from({ length: 27 }, (_, house) =>
  cells.filter(cell => houseOf(cell).includes(house)));
const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const bit = digit => 1 << digit;
const size = mask => digits.filter(digit => mask & bit(digit)).length;

function certifyTrade(masks, fixed, trade) {
  const { seats, a, b } = trade;
  if (!Array.isArray(seats) || !Array.isArray(a) || !Array.isArray(b)
    || !seats.length || seats.length !== a.length || a.length !== b.length
    || new Set(seats).size !== seats.length) return false;
  const footprint = new Set(seats);
  if (!seats.every((cell, i) => Number.isInteger(cell) && cell >= 0 && cell < 81
    && !fixed[cell] && digits.includes(a[i]) && digits.includes(b[i])
    && a[i] !== b[i] && (masks[cell] & bit(a[i])) && (masks[cell] & bit(b[i])))) return false;
  return houses.every(house => {
    const indices = seats.flatMap((cell, i) => house.includes(cell) ? [i] : []);
    const left = indices.map(i => a[i]);
    const right = indices.map(i => b[i]);
    return new Set(left).size === left.length && new Set(right).size === right.length
      && left.sort().join() === right.sort().join()
      && house.every(cell => footprint.has(cell) || !left.includes(fixed[cell]));
  });
}

function discoverRectangles(masks, fixed) {
  const trades = [];
  for (let r = 0; r < 9; r++) for (let s = r + 1; s < 9; s++) {
    for (let c = 0; c < 9; c++) for (let d = c + 1; d < 9; d++) {
      if ((Math.floor(r / 3) === Math.floor(s / 3))
        === (Math.floor(c / 3) === Math.floor(d / 3))) continue;
      const seats = [9 * r + c, 9 * r + d, 9 * s + c, 9 * s + d];
      const common = seats.reduce((mask, cell) => mask & masks[cell], 1022);
      for (const x of digits) for (const y of digits) {
        if (x >= y || !(common & bit(x)) || !(common & bit(y))) continue;
        const trade = { seats, a: [x, y, y, x], b: [y, x, x, y] };
        if (certifyTrade(masks, fixed, trade)) trades.push(trade);
      }
    }
  }
  return trades;
}

// Search a proposed footprint without solving the remaining board. A capped
// search may still return valid trades, but its misses are inconclusive.
function discoverTradesOnSeats(masks, fixed, seats, maxNodes = 5000, maxTrades = 64) {
  if (!Array.isArray(seats) || seats.length < 4 || new Set(seats).size !== seats.length
    || !seats.every(cell => Number.isInteger(cell) && cell >= 0 && cell < 81 && !fixed[cell])
    || !Number.isInteger(maxNodes) || maxNodes < 1
    || !Number.isInteger(maxTrades) || maxTrades < 1) {
    return { trades: [], complete: false, nodes: 0 };
  }
  const used = Array(27).fill(0);
  for (const cell of cells) if (fixed[cell]) {
    for (const house of houseOf(cell)) used[house] |= bit(fixed[cell]);
  }
  const byHouse = seats.map(houseOf);
  const values = Array(seats.length).fill(0);
  const fillings = new Map();
  const trades = [];
  let nodes = 0;
  function walk(depth) {
    if (nodes >= maxNodes || trades.length >= maxTrades) return false;
    nodes++;
    if (depth === seats.length) {
      const signature = used.join(',');
      const bucket = fillings.get(signature) || [];
      for (const other of bucket) {
        const changed = values.flatMap((d, i) => d === other[i] ? [] : [i]);
        if (changed.length < 4) continue;
        const trade = { seats: changed.map(i => seats[i]),
          a: changed.map(i => other[i]), b: changed.map(i => values[i]) };
        if (certifyTrade(masks, fixed, trade)) trades.push(trade);
        if (trades.length >= maxTrades) return false;
      }
      bucket.push(values.slice());
      fillings.set(signature, bucket);
      return true;
    }
    let best = -1;
    let options = 0;
    for (let i = 0; i < seats.length; i++) if (!values[i]) {
      const available = byHouse[i].reduce((mask, house) => mask & ~used[house], masks[seats[i]]);
      if (!available) return true;
      if (best < 0 || size(available) < size(options)) {
        best = i;
        options = available;
      }
    }
    for (const digit of digits) {
      const mask = bit(digit);
      if (!(options & mask)) continue;
      values[best] = digit;
      for (const house of byHouse[best]) used[house] |= mask;
      const complete = walk(depth + 1);
      for (const house of byHouse[best]) used[house] ^= mask;
      values[best] = 0;
      if (!complete) return false;
    }
    return true;
  }
  const complete = walk(0);
  return { trades, complete, nodes };
}

function houseSupport(masks, house) {
  const layers = [new Set([0])];
  for (const cell of house) {
    const next = new Set();
    for (const used of layers.at(-1)) {
      for (let choices = masks[cell] & ~used; choices; choices &= choices - 1) {
        next.add(used | (choices & -choices));
      }
    }
    if (!next.size) return null;
    layers.push(next);
  }
  let suffix = new Set([1022]);
  const support = [];
  for (let i = 8; i >= 0; i--) {
    const prior = new Set();
    let mask = 0;
    for (const used of layers[i]) {
      for (let choices = masks[house[i]] & ~used; choices; choices &= choices - 1) {
        const choice = choices & -choices;
        if (suffix.has(used | choice)) {
          prior.add(used);
          mask |= choice;
        }
      }
    }
    support[i] = mask;
    suffix = prior;
  }
  return support;
}

function proveGuardianSeat({ masks, fixed = Array(81).fill(0), trial, trades,
  intersection, twoOrange, houseSubset = houses.map((_, i) => i), maxNodes = 10000 }) {
  if (!Array.isArray(masks) || masks.length !== 81
    || !masks.every(mask => Number.isInteger(mask) && mask > 0 && !(mask & ~1022))
    || !Array.isArray(fixed) || fixed.length !== 81
    || !fixed.every((digit, cell) => digit === 0 || (digits.includes(digit)
      && (masks[cell] & bit(digit))))
    || !Number.isInteger(trial?.cell) || trial.cell < 0 || trial.cell >= 81
    || !digits.includes(trial.digit) || fixed[trial.cell]
    || size(masks[trial.cell]) < 2 || !(masks[trial.cell] & bit(trial.digit))
    || !Number.isInteger(maxNodes) || maxNodes < 1
    || !Array.isArray(houseSubset) || !houseSubset.length
    || new Set(houseSubset).size !== houseSubset.length
    || !houseSubset.every(i => Number.isInteger(i) && i >= 0 && i < houses.length)
    || !Array.isArray(trades) || !trades.length
    || !trades.every(trade => trade && certifyTrade(masks, fixed, trade))) {
    return { status: 'invalid' };
  }
  const conditional = intersection !== undefined || twoOrange !== undefined;
  if (conditional && (!Array.isArray(intersection) || !Array.isArray(twoOrange)
    || !houses.slice(0, 18).some(line => houses.slice(18).some(box => {
      const common = line.filter(cell => box.includes(cell));
      return common.length === 3 && intersection.length === 3
        && common.every(cell => intersection.includes(cell));
    })) || twoOrange.length !== 3 || new Set(twoOrange).size !== 3
    || !twoOrange.every(digit => digits.includes(digit)))) return { status: 'invalid' };

  const start = masks.map((mask, cell) => fixed[cell] ? bit(fixed[cell]) : mask);
  start[trial.cell] = bit(trial.digit);
  if (conditional) {
    const restriction = twoOrange.reduce((mask, digit) => mask | bit(digit), 0);
    for (const cell of intersection) start[cell] &= restriction;
  }
  const clauses = trades.flatMap(({ seats, a, b }, trade) =>
    [a, b].map((filling, side) => ({ trade, side, seats, filling })));
  let nodes = 0;
  let limit = false;

  function visit(domains) {
    if (nodes >= maxNodes) {
      limit = true;
      return null;
    }
    nodes++;
    const deductions = [];
    let changed;
    do {
      changed = false;
      const empty = domains.indexOf(0);
      if (empty !== -1) return { deductions, empty };
      // Using fewer house constraints gives a relaxation. A contradiction in
      // the relaxation is still a contradiction in classic Sudoku.
      for (const house of houseSubset) {
        const members = houses[house];
        const support = houseSupport(domains, members);
        if (!support) return { deductions, house };
        members.forEach((cell, i) => {
          if (domains[cell] === support[i]) return;
          deductions.push({ cell, removed: domains[cell] & ~support[i], house });
          domains[cell] = support[i];
          changed = true;
        });
      }
      for (const { trade, side, seats, filling } of clauses) {
        if (seats.some((cell, i) => !(domains[cell] & bit(filling[i])))) continue;
        const open = seats.flatMap((cell, i) => domains[cell] === bit(filling[i]) ? [] : [i]);
        if (!open.length) return { deductions, trade, side };
        if (open.length === 1) {
          const i = open[0];
          const cell = seats[i];
          const removed = bit(filling[i]);
          domains[cell] &= ~removed;
          deductions.push({ cell, removed, trade, side });
          changed = true;
        }
      }
    } while (changed);

    let cell = -1;
    for (const i of cells) {
      if (size(domains[i]) > 1 && (cell === -1 || size(domains[i]) < size(domains[cell]))) cell = i;
    }
    if (cell === -1) return null;
    const branches = [];
    for (const digit of digits) {
      if (!(domains[cell] & bit(digit))) continue;
      const next = domains.slice();
      next[cell] = bit(digit);
      const proof = visit(next);
      if (!proof) return null;
      branches.push({ digit, proof });
    }
    return { deductions, cell, branches };
  }

  const proof = visit(start);
  return proof
    ? { status: conditional ? 'count-class-closed' : 'elimination', trial, nodes, proof }
    : { status: limit ? 'limit' : 'unproved', nodes };
}

function searchGuardianSeats(candidateGrid, grid = []) {
  const fixed = cells.map(cell => grid[cell] || 0);
  const masks = cells.map(cell => fixed[cell] ? bit(fixed[cell])
    : (candidateGrid[cell] || []).reduce((mask, digit) => mask | bit(digit), 0));
  if (masks.some(mask => !mask)) return [];
  const rectangles = discoverRectangles(masks, fixed);
  if (!rectangles.length) return [];
  const found = new Map();
  function key(t) {
    const order = t.seats.map((_, i) => i).sort((i, j) => t.seats[i] - t.seats[j]);
    return order.map(i => t.seats[i]).join(',') + ':'
      + [t.a, t.b].map(values => order.map(i => values[i]).join('')).sort().join('/');
  }
  rectangles.forEach(t => found.set(key(t), t));
  const footprints = new Map();
  function offer(seats) {
    const ordered = [...new Set(seats)].sort((a, b) => a - b);
    if (ordered.length >= 6 && ordered.length <= 8 && ordered.every(i => !fixed[i])) {
      footprints.set(ordered.join(','), ordered);
    }
  }
  for (let i = 0; i < rectangles.length; i++) for (let j = i + 1; j < rectangles.length; j++) {
    const a = rectangles[i], b = rectangles[j];
    if (a.seats.some(cell => b.seats.includes(cell)) && a.a.some(d => b.a.includes(d))) {
      offer([...a.seats, ...b.seats]);
    }
  }
  for (const offset of [0, 9]) for (let a = 0; a < 8; a++) for (let b = a + 1; b < 9; b++) {
    const x = houses[offset + a], y = houses[offset + b];
    const shared = digits.map(d => d - 1).filter(i => !fixed[x[i]] && !fixed[y[i]]
      && size(masks[x[i]] & masks[y[i]]) >= 2);
    for (let i = 0; i < shared.length; i++) for (let j = i + 1; j < shared.length; j++) {
      for (let k = j + 1; k < shared.length; k++) {
        const group = [shared[i], shared[j], shared[k]];
        if (Math.floor(a / 3) === Math.floor(b / 3)
          || group.every(c => Math.floor(c / 3) === Math.floor(group[0] / 3))) {
          offer(group.flatMap(c => [x[c], y[c]]));
        }
      }
    }
  }
  const ordered = [...footprints.values()].sort((a, b) => {
    const weight = list => list.reduce((sum, cell) => sum + size(masks[cell]), 0) / list.length;
    return weight(a) - weight(b);
  });
  for (const seats of ordered.slice(0, 120)) {
    for (const t of discoverTradesOnSeats(masks, fixed, seats, 1800, 16).trades) {
      if (t.seats.length > 4) found.set(key(t), t);
    }
  }
  const trades = [...found.values()].sort((a, b) => b.seats.length - a.seats.length);
  if (!trades.some(t => t.seats.length > 4)) return [];
  const order = cells.filter(cell => !fixed[cell] && size(masks[cell]) > 1)
    .sort((a, b) => size(masks[a]) - size(masks[b]));
  let budget = 16000;
  for (const cell of order) for (const digit of digits) {
    if (budget <= 0) return [];
    if (!(masks[cell] & bit(digit))) continue;
    const trial = { cell, digit };
    const proof = proveGuardianSeat({ masks, fixed, trial, trades, maxNodes: Math.min(420, budget) });
    budget -= proof.nodes || 1;
    if (proof.status !== 'elimination') continue;
    const ids = new Set();
    const houseSeats = new Map();
    function collect(node) {
      if (node.trade !== undefined) ids.add(node.trade);
      for (const step of node.deductions) {
        if (step.trade !== undefined) ids.add(step.trade);
        if (step.house === undefined) continue;
        for (const digit of digits) if (step.removed & bit(digit)) {
          const key = step.cell + ':' + digit;
          if (!houseSeats.has(key)) houseSeats.set(key, new Set());
          houseSeats.get(key).add(step.house);
        }
      }
      for (const branch of node.branches || []) collect(branch.proof);
    }
    collect(proof.proof);
    const used = [...ids].map(i => trades[i]);
    const overlaps = (a, b) => a.a.some(d => b.a.includes(d))
      && a.seats.some(i => b.seats.some(j => houseOf(i).some(h => houseOf(j).includes(h))));
    if (!used.some(a => a.seats.length > 4 && used.some(b => b !== a && overlaps(a, b)))) continue;
    return [{ tech: 'uniqueness-exchange-matching', classification: 'Exchange + Matching',
      // This is deliberately not a Double Guardian proof.  It is a UR/trade
      // witness plus matching/forcing.  Keep the family explicit so renderers
      // and audits cannot mistake it for an orange/red count certificate.
      type: 'exchange-matching', proofFamily: 'ur-forcing-chain',
      requiresOrangeRedCounts: false, requiresUniqueness: true,
      cells: [...new Set(used.flatMap(t => t.seats))].sort((a, b) => a - b),
      digits: [...new Set(used.flatMap(t => t.a))].sort((a, b) => a - b),
      eliminations: [trial], guardianSeats: { swaps: used, nodes: proof.nodes,
        houseSeats: [...houseSeats].map(([atom, units]) => [atom, [...units]]) } }];
  }
  return [];
}

// Prove each orange/red class using local singles and one shared-seat split.
function searchGuardianCountClasses(candidateGrid, grid = []) {
  const fixed = cells.map(cell => grid[cell] || 0);
  const masks = cells.map(cell => fixed[cell] ? bit(fixed[cell])
    : (candidateGrid[cell] || []).reduce((mask, digit) => mask | bit(digit), 0));
  const scope = cells.filter(cell => masks[cell] !== 1022);
  if (masks.some(mask => !mask) || scope.length < 27 || scope.length > 54) return [];
  const local = houses.filter(house => house.every(cell => scope.includes(cell)));
  const peers = cells.map(cell => scope.filter(other => other !== cell
    && houseOf(cell).some(h => houseOf(other).includes(h))));
  const single = mask => mask && !(mask & (mask - 1));
  const value = mask => 31 - Math.clz32(mask);

  function reduce(domains) {
    let changed;
    do {
      changed = false;
      for (const cell of scope) {
        const mask = domains[cell];
        if (!mask) return false;
        if (!single(mask)) continue;
        for (const peer of peers[cell]) {
          if (!(domains[peer] & mask)) continue;
          if (domains[peer] === mask) return false;
          domains[peer] &= ~mask;
          changed = true;
        }
      }
      for (const house of local) for (const digit of digits) {
        const mask = bit(digit);
        const seats = house.filter(cell => domains[cell] & mask);
        if (!seats.length) return false;
        if (seats.length === 1 && domains[seats[0]] !== mask) {
          domains[seats[0]] = mask;
          changed = true;
        }
      }
    } while (changed);
    return true;
  }

  for (let h = 0; h < 18; h++) for (const box of houses.slice(18)) {
    const line = houses[h];
    const intersection = line.filter(cell => box.includes(cell));
    if (intersection.length !== 3 || intersection.reduce((n, cell) => n * size(masks[cell]), 1) > 24) continue;
    const rowArm = line.filter(cell => !intersection.includes(cell));
    const boxArm = box.filter(cell => !intersection.includes(cell));
    const orange = houses.slice(h < 9 ? 0 : 9, h < 9 ? 9 : 18)
      .filter(house => house !== line && house.some(cell => box.includes(cell)))
      .flatMap(house => house.filter(cell => !box.includes(cell)));
    const window = [...intersection, ...orange, ...rowArm, ...boxArm];
    if (!window.every(cell => scope.includes(cell))) continue;
    for (const cell of scope) for (const digit of digits) {
      if (fixed[cell] || single(masks[cell]) || !(masks[cell] & bit(digit)) || window.includes(cell)) continue;
      const initial = masks.slice();
      initial[cell] = bit(digit);
      // Keep the intersection seats open until the explicit count branches.
      const leaves = [];
      let complete = true;
      for (const a of digits) for (const b of digits) for (const c of digits) {
        const tuple = [a, b, c];
        if (new Set(tuple).size !== 3 || !intersection.every((seat, i) => initial[seat] & bit(tuple[i]))) continue;
        const domains = initial.slice();
        intersection.forEach((seat, i) => { domains[seat] = bit(tuple[i]); });
        if (!reduce(domains)) continue;
        const open = scope.filter(seat => !single(domains[seat]));
        if (!open.length) {
          leaves.push({ tuple, domains });
          continue;
        }
        const pivot = open.find(seat => size(domains[seat]) === 2);
        if (pivot === undefined) { complete = false; continue; }
        for (const d of digits.filter(d => domains[pivot] & bit(d))) {
          const branch = domains.slice();
          branch[pivot] = bit(d);
          if (!reduce(branch)) continue;
          if (scope.some(seat => !single(branch[seat]))) { complete = false; continue; }
          leaves.push({ tuple, domains: branch });
        }
      }
      if (!complete || leaves.length !== 4 || new Set(leaves.map(leaf => leaf.tuple.slice().sort().join(''))).size !== 3) continue;
      const swaps = [];
      const membership = leaves.map(() => []);
      for (let i = 0; i < leaves.length; i++) for (let j = i + 1; j < leaves.length; j++) {
        const a = leaves[i].domains;
        const b = leaves[j].domains;
        const seats = scope.filter(seat => a[seat] !== b[seat]);
        if (seats.length <= 4) continue;
        const trade = { seats, a: seats.map(seat => value(a[seat])), b: seats.map(seat => value(b[seat])) };
        if (!certifyTrade(masks, fixed, trade)) continue;
        membership[i].push(swaps.length);
        membership[j].push(swaps.length);
        swaps.push(trade);
      }
      if (swaps.length !== 2 || membership.some(ids => ids.length !== 1)
        || !swaps[0].seats.some(seat => swaps[1].seats.includes(seat))
        || !swaps[0].a.some(d => swaps[1].a.includes(d))) continue;
      const countClasses = {
        intersection, orange, rowArm, boxArm, swaps,
        branches: leaves.map(({ tuple, domains }, index) => ({
          tuple, swap: membership[index][0],
          orange: orange.map(seat => value(domains[seat])),
          red: [...rowArm, ...boxArm].map(seat => value(domains[seat])),
        })),
      };
      return [{ tech: 'uniqueness-entangled-guardians', classification: 'Entangled Guardians',
        type: 'double-guardian', cells: [...new Set(swaps.flatMap(trade => trade.seats))],
        digits: [...new Set(swaps.flatMap(trade => trade.a))].sort(),
        eliminations: [{ cell, digit }], countClasses }];
    }
  }
  return [];
}

function combineLayeredCountCertificates(certificates) {
  if (!Array.isArray(certificates) || certificates.length < 2) return [];
  const output = [];
  for (let i = 0; i < certificates.length; i += 1) {
    for (let j = i + 1; j < certificates.length; j += 1) {
      const left = certificates[i];
      const right = certificates[j];
      if (left.tech !== 'uniqueness-entangled-guardians'
        || right.tech !== left.tech
        || left.eliminations.length !== 1
        || right.eliminations.length !== 1) continue;
      const a = left.eliminations[0];
      const b = right.eliminations[0];
      if (a.cell !== b.cell || a.digit !== b.digit) continue;
      const lc = left.countClasses;
      const rc = right.countClasses;
      if (!lc || !rc) continue;
      const sharedOrange = lc.orange.filter(cell => rc.orange.includes(cell));
      const sharedRed = [...new Set([...lc.rowArm, ...lc.boxArm])]
        .filter(cell => [...rc.rowArm, ...rc.boxArm].includes(cell));
      const sharedTrade = lc.swaps.some(first =>
        rc.swaps.some(second =>
          first.seats.some(cell => second.seats.includes(cell))
          && first.a.some(digit => second.a.includes(digit))));
      if (!sharedOrange.length && !sharedRed.length || !sharedTrade) continue;
      output.push({
        tech: 'uniqueness-entangled-guardians',
        classification: 'Layered Entangled Guardians',
        type: 'layered-double-guardian',
        cells: [...new Set([
          ...left.cells, ...right.cells, ...lc.orange, ...rc.orange,
          ...lc.rowArm, ...lc.boxArm, ...rc.rowArm, ...rc.boxArm,
        ])].sort((x, y) => x - y),
        digits: [...new Set([...left.digits, ...right.digits])].sort((x, y) => x - y),
        eliminations: [{ cell: a.cell, digit: a.digit }],
        layered: {
          certificates: [left, right],
          sharedOrange,
          sharedRed,
          sharedTrade: true,
        },
      });
    }
  }
  return output;
}

const api = {
  searchGuardianCountClasses,
  combineLayeredCountCertificates,
  certifyTrade,
  discoverRectangles,
  discoverTradesOnSeats,
  proveGuardianSeat,
  searchGuardianSeats,
};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.StormDokuGuardianSeats = api;
})(globalThis);
