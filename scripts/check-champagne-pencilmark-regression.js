const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'msls-core', 'exocet-core']) require('../src/' + file);
const core = global.StormDoku;
const rows = [
  '123456789 123456789 3457 12345789 123456789 289 289 123456789 123456789',
  '17 47 123456789 12345789 123456789 3457 123456789 123456789 123456789',
  '3457 123456789 123456789 123456789 34589 123456789 26 123456789 123456789',
  '179 3457 123456789 123456789 26 345 123456789 123456789 123456789',
  '123456789 79 3457 123456789 47 12 123456789 123456789 123456789',
  '1579 123456789 123456789 15 289 123456789 289 123456789 123456789',
  ...Array(3).fill('123456789 123456789 123456789 13456789 123456789 123456789 123456789 123456789 123456789'),
];
const marks = rows.flatMap(row => row.split(' ').map(s => [...s].map(Number)));
const grid = Array(81).fill(0);
const ctx = core.exocet.createContext(marks, grid);
// Independent candidate-only Sudoku search. Used only by this regression.
function solveWith(cell, digit) {
  const values = Array(81).fill(0), rows = Array(9).fill(0);
  const cols = Array(9).fill(0), boxes = Array(9).fill(0);
  const masks = marks.map(ds => ds.reduce((m,d) => m | 1 << d, 0));
  if (cell !== undefined) {
    if (!(masks[cell] & 1 << digit)) return null;
    masks[cell] = 1 << digit;
  }
  function visit() {
    let best = -1, choices = 0, size = 10;
    for (let i = 0; i < 81; i++) {
      if (values[i]) continue;
      const r = Math.floor(i/9), c = i%9, b = Math.floor(r/3)*3+Math.floor(c/3);
      const mask = masks[i] & ~(rows[r] | cols[c] | boxes[b]);
      let n=0; for(let m=mask;m;m &= m-1) n++;
      if (!n) return false;
      if (n<size) { best=i; choices=mask; size=n; if(n===1) break; }
    }
    if (best<0) return true;
    const r=Math.floor(best/9), c=best%9, b=Math.floor(r/3)*3+Math.floor(c/3);
    while(choices) {
      const bit=choices & -choices; choices ^= bit;
      values[best]=31-Math.clz32(bit); rows[r]|=bit; cols[c]|=bit; boxes[b]|=bit;
      if(visit()) return true;
      values[best]=0; rows[r]^=bit; cols[c]^=bit; boxes[b]^=bit;
    }
    return false;
  }
  return visit() ? values : null;
}
const completion = solveWith();
console.log('Pencilmark grid has a completion:', Boolean(completion));
if (completion) {
  assert.ok(solveWith(5, 8), 'The grid has multiple completions');
  assert.ok(solveWith(5, 9), 'The grid has multiple completions');
  assert.ok(solveWith(11, 1), 'The claimed b1p689<>1 removal is false');
  assert.ok(solveWith(5, 2), 'The claimed r1c6<>2 removal is false');
  assert.ok(solveWith(6, 8), 'The claimed r1c7<>8 removal is false');
  assert.ok(solveWith(7, 2), 'The claimed r1c8<>2 removal is false');
  assert.ok(solveWith(25, 8), 'The claimed b3p5689<>8 removal is false');
}
// The reported one-cell bases and target sets must not be accepted merely
// because templates conditional on a base occurrence reach the targets.
const cases = [
  { base: [5], targets: [11, 19, 20] },
  { base: [6], targets: [11, 19, 20] },
  { base: [6], targets: [11, 12, 13] },
];
for (const { base, targets } of cases) {
  const escapes = [2, 8, 9].filter(digit => {
    const templates = core.exocet.digitTemplates(ctx, digit);
    assert.ok(templates);
    return templates.some(template => !template.some(cell => base.includes(cell) || targets.includes(cell)));
  });
  assert.ok(escapes.length, 'Fixture must contain a template escaping the claimed base/targets');
  // Escaping templates show why the entire alphabet cannot be assumed
  // present. The conditional base-to-target implication can still hold.
  for (const digit of escapes) {
    const templates=core.exocet.digitTemplates(ctx, digit);
    assert.ok(templates.some(template => !template.some(cell => base.includes(cell) || targets.includes(cell))));
  }
}
assert.equal(core.exocet.baseTargetTemplatesCover([[0], [1]], [0], [2]), false);
assert.equal(core.exocet.baseTargetTemplatesCover([[0], [1]], [0], [1]), false);
assert.equal(core.exocet.baseTargetTemplatesCover([[0, 1], [1]], [0], [1]), true);
console.log('Champagne pencilmark escape cases checked.');
module.exports = { marks, grid, solveWith };
