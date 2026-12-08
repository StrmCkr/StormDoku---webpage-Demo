'use strict';

// Bounded research generator for multi-trade Layered Guardian fixtures.
// It generates alternate completions around one solved grid, combines only
// disjoint certified trade domains, and lets the actual Guardian worker
// certify the resulting layered collection.
const fs = require('node:fs');
const vm = require('node:vm');

require('../src/search-worker-source');
const context = vm.createContext({
  self: { postMessage(message) { if (message.result || message.error) context.last = message; } },
});
vm.runInContext(globalThis.StormDokuSearchWorkerSource, context);

const cells = Array.from({ length: 81 }, (_, i) => i);
const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const bit = digit => 1 << digit;
const full = digits.reduce((mask, digit) => mask | bit(digit), 0);
const row = cell => Math.floor(cell / 9);
const col = cell => cell % 9;
const box = cell => Math.floor(row(cell) / 3) * 3 + Math.floor(col(cell) / 3);
const units = [
  ...Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, c) => r * 9 + c)),
  ...Array.from({ length: 9 }, (_, c) => Array.from({ length: 9 }, (_, r) => r * 9 + c)),
  ...Array.from({ length: 9 }, (_, b) => {
    const br = Math.floor(b / 3) * 3, bc = (b % 3) * 3;
    return Array.from({ length: 9 }, (_, p) => (br + Math.floor(p / 3)) * 9 + bc + p % 3);
  }),
];
const unitOf = cell => [row(cell), 9 + col(cell), 18 + box(cell)];
const peers = cells.map(cell => [...new Set(units.flatMap(unit => unit.includes(cell) ? unit : []))]
  .filter(peer => peer !== cell));
let seed = 0x6d9f31a7;
function randomInt(limit) {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) % limit;
}
function solve(domains, limit = 2, nodeLimit = 2500) {
  const grid = Array(81).fill(0), used = Array(27).fill(0), solutions = [];
  let nodes = 0;
  function visit() {
    if (++nodes > nodeLimit || solutions.length >= limit) return;
    let best = -1, bestMask = 0, bestCount = 10;
    for (const cell of cells) if (!grid[cell]) {
      const available = domains[cell] & ~unitOf(cell).reduce((m, u) => m | used[u], 0);
      const count = digits.filter(digit => available & bit(digit)).length;
      if (!count) return;
      if (count < bestCount) { best = cell; bestMask = available; bestCount = count; }
    }
    if (best < 0) { solutions.push(grid.slice()); return; }
    const choices = digits.filter(digit => bestMask & bit(digit));
    while (choices.length && solutions.length < limit && nodes <= nodeLimit) {
      const digit = choices.splice(randomInt(choices.length), 1)[0], value = bit(digit);
      grid[best] = digit;
      for (const unit of unitOf(best)) used[unit] |= value;
      visit();
      for (const unit of unitOf(best)) used[unit] &= ~value;
      grid[best] = 0;
    }
  }
  visit();
  return { solutions, capped: nodes > nodeLimit };
}
function swapComponent(original, alternate, escape) {
  return cells.filter(cell => original[cell] !== alternate[cell] || cell === escape);
}
function alternate(original, escape, extra) {
  const domains = cells.map(cell => cell === escape
    ? full & ~bit(original[escape])
    : full);
  const component = new Set([escape]);
  for (const cell of component) {
    for (const unit of unitOf(cell)) for (const peer of units[unit]) {
      if (original[peer] === (original[cell] === original[escape] ? extra : original[escape])) component.add(peer);
    }
  }
  for (const cell of cells) if (!component.has(cell)) domains[cell] = bit(original[cell]);
  const result = solve(domains, 1);
  return result.solutions[0] || null;
}
function disjoint(left, right) {
  const seen = new Set(left);
  return right.every(cell => !seen.has(cell));
}
function overlapCompatible(left, right, solved) {
  const shared = left.cells.filter(cell => right.cells.includes(cell));
  return shared.every(cell => new Set([
    solved[cell],
    left.alternate[cell],
    right.alternate[cell],
  ]).size <= 3);
}
function searchLayered(candidateGrid) {
  context.last = null;
  context.self.onmessage({ data: {
    id: 1,
    type: 'uniqueness-layered-entangled-guardians',
    payload: { grid: Array(81).fill(0), candidateGrid },
  } });
  return context.last?.result?.results || [];
}

const report = { trials: 0, solved: 0, alternatePairs: 0, pools: 0, hits: [] };
report.guardianRecords = 0;
report.maxGuardianCollection = 0;
report.poolsWithGuardians = 0;
for (let trial = 0; trial < 180 && !report.hits.length; trial += 1) {
  report.trials += 1;
  const solved = solve(Array(81).fill(full), 1).solutions[0];
  if (!solved) continue;
  report.solved += 1;
  const trades = [];
  for (let attempt = 0; attempt < 80 && trades.length < 8; attempt += 1) {
    const escape = 0 + randomInt(81);
    const extra = digits.filter(digit => digit !== solved[escape])[randomInt(8)];
    const alternateGrid = alternate(solved, escape, extra);
    if (!alternateGrid) continue;
    const component = swapComponent(solved, alternateGrid, escape);
    if (component.length < 4 || component.length > 25) continue;
    const escapeDigit = digits.find(digit => digit !== solved[escape]
      && digit !== alternateGrid[escape]
      && !component.some(cell => cell !== escape && solved[cell] === digit));
    if (!escapeDigit) continue;
    const candidateTrade = { cells: component, alternate: alternateGrid, escape, escapeDigit };
    if (trades.some(trade => !overlapCompatible(trade, candidateTrade, solved))) continue;
    trades.push(candidateTrade);
    report.alternatePairs += 1;
  }
  if (trades.length < 6) continue;
  report.pools += 1;
  const candidateGrid = Array.from({ length: 81 }, (_, cell) => {
    const values = new Set();
    for (const trade of trades) if (trade.cells.includes(cell)) {
      values.add(solved[cell]);
      values.add(trade.alternate[cell]);
      if (cell === trade.escape) values.add(trade.escapeDigit);
    }
    return values.size ? [...values].sort((a, b) => a - b) : digits.slice();
  });
  const results = searchLayered(candidateGrid);
  context.last = null;
  context.self.onmessage({ data: {
    id: 2,
    type: 'uniqueness-entangled-guardians',
    payload: { grid: Array(81).fill(0), candidateGrid },
  } });
  const guardianResults = context.last?.result?.results || [];
  report.guardianRecords += guardianResults.length;
  const collectionSize = guardianResults.reduce((best, record) => Math.max(
    best,
    record.entangledGuardians?.trade?.length || record.layered?.trade?.length || 0,
  ), 0);
  report.maxGuardianCollection = Math.max(report.maxGuardianCollection, collectionSize);
  if (guardianResults.length) report.poolsWithGuardians += 1;
  const generic = results.filter(record => record.layered?.proof?.generic);
  if (generic.length) {
    report.hits.push({
      trial,
      tradeCount: generic[0].layered.trade.length,
      eliminations: generic[0].eliminations,
      proof: generic[0].layered.proof.generic,
      candidateGrid: candidateGrid.map(mark => mark.join('')),
    });
  }
}
process.stdout.write(JSON.stringify(report, null, 2));
