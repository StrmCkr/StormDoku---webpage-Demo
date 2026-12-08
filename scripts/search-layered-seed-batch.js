'use strict';

// Research pass: combine transformed copies of the verified Double Guardian
// pencilmark object, preserving every overlapping candidate intersection.
const fs = require('node:fs');
const vm = require('node:vm');
require('../src/search-worker-source');
const context = vm.createContext({ self: { postMessage(message) { context.last = message; } } });
vm.runInContext(globalThis.StormDokuSearchWorkerSource, context);
const html = fs.readFileSync('index.html', 'utf8');
const q = String.fromCharCode(34), id = 'id=' + q + 'doubleGuardianExample' + q;
const mark = 'data-example-puzzle=' + q, start = html.indexOf(id), pos = html.indexOf(mark, start);
const fixture = context.StormDoku.parse729Data(html.slice(pos + mark.length).split(q)[0]);
context.last = null;
context.self.onmessage({ data: { id: 0, type: 'uniqueness-double-guardian',
  payload: { grid: fixture.grid, candidateGrid: fixture.candidates } } });
const baseRecords = context.last?.result?.results || [];
const supportCells = [...new Set(baseRecords.flatMap(record => [
  ...record.cells,
  ...(record.doubleGuardian?.orangeCells || []),
  ...(record.doubleGuardian?.guardianCells || []),
  ...(record.doubleGuardian?.escape ? [record.doubleGuardian.escape.cell] : []),
]))];
const full = [1,2,3,4,5,6,7,8,9];
const transpose = cell => (cell % 9) * 9 + Math.floor(cell / 9);
const rowSwap = (a, b) => cell => (Math.floor(cell / 9) === a ? b : Math.floor(cell / 9) === b ? a : Math.floor(cell / 9)) * 9 + cell % 9;
const colSwap = (a, b) => cell => Math.floor(cell / 9) * 9 + (cell % 9 === a ? b : cell % 9 === b ? a : cell % 9);
const transforms = [
  { name: 'identity', cell: cell => cell },
  { name: 'transpose', cell: transpose },
  { name: 'r1-r2', cell: rowSwap(0, 1) },
  { name: 'r2-r3', cell: rowSwap(1, 2) },
  { name: 'r4-r5', cell: rowSwap(3, 4) },
  { name: 'r5-r6', cell: rowSwap(4, 5) },
  { name: 'r7-r8', cell: rowSwap(6, 7) },
  { name: 'r8-r9', cell: rowSwap(7, 8) },
  { name: 'c1-c2', cell: colSwap(0, 1) },
  { name: 'c2-c3', cell: colSwap(1, 2) },
  { name: 'c4-c5', cell: colSwap(3, 4) },
  { name: 'c5-c6', cell: colSwap(4, 5) },
  { name: 'c7-c8', cell: colSwap(6, 7) },
  { name: 'c8-c9', cell: colSwap(7, 8) },
];
function intersect(left, right) {
  return left.filter(digit => right.includes(digit));
}
function combine(selection) {
  const candidateGrid = Array.from({ length: 81 }, () => full.slice());
  for (const transform of selection) for (const source of supportCells) {
    const marks = fixture.candidates[source];
    if (!marks.length || marks.length === 9) continue;
    const target = transform.cell(source);
    candidateGrid[target] = intersect(candidateGrid[target], marks);
    if (!candidateGrid[target].length) return null;
  }
  return candidateGrid;
}
function evaluate(candidateGrid) {
  context.last = null;
  context.self.onmessage({ data: { id: 1, type: 'uniqueness-layered-entangled-guardians',
    payload: { grid: Array(81).fill(0), candidateGrid } } });
  return context.last?.result?.results || [];
}
let seed = 0x91e7b3d1;
function randomInt(n) { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) % n; }
const report = { baseRecords: baseRecords.length, supportCells: supportCells.length, attempts: 0, viable: 0, bestSize: 0, bestRecords: 0, best: null };
for (let attempt = 0; attempt < 300; attempt += 1) {
  report.attempts += 1;
  const count = 2 + randomInt(5), chosen = [];
  while (chosen.length < count) {
    const transform = transforms[randomInt(transforms.length)];
    if (!chosen.some(item => item.name === transform.name)) chosen.push(transform);
  }
  const candidateGrid = combine(chosen);
  if (!candidateGrid) continue;
  report.viable += 1;
  const results = evaluate(candidateGrid);
  const generic = results.filter(record => record.layered?.proof?.generic);
  const size = generic.reduce((best, record) => Math.max(best, record.layered.trade.length), 0);
  if (size > report.bestSize || generic.length > report.bestRecords) {
    report.bestSize = size;
    report.bestRecords = generic.length;
    report.best = { transforms: chosen.map(item => item.name), generic: generic.slice(0, 2).map(record => ({
      tradeCount: record.layered.trade.length,
      eliminations: record.eliminations,
      proof: record.layered.proof.generic,
    })), candidateGrid: candidateGrid.map(marks => marks.join('')) };
  }
}
process.stdout.write(JSON.stringify(report, null, 2));
