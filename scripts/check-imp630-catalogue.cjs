const assert = require('node:assert/strict');
const { patterns } = require('../data/imp630-patterns.json');
const ids = new Set(), shapes = new Set(), counts = new Map();
for (const { id, cells } of patterns) {
  const match = /^EL(\d+)c(\d+)$/.exec(id);
  assert.ok(match, id);
  assert.equal(cells.length, Number(match[1]), id);
  assert.ok(cells.every(c => Number.isInteger(c) && c >= 0 && c < 81), id);
  assert.equal(new Set(cells).size, cells.length, id);
  assert.equal(new Set(cells.map(c => Math.floor(c / 27))).size, 2, id);
  assert.ok(!ids.has(id), id);
  assert.ok(!shapes.has(cells.join(',')), id);
  ids.add(id); shapes.add(cells.join(','));
  counts.set(cells.length, (counts.get(cells.length) || 0) + 1);
}
assert.equal(patterns.length, 592);
console.log('Published Imp630 rule diagrams verified:', Object.fromEntries(counts));
