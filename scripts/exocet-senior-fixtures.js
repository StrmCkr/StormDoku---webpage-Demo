const user = require('./exocet-template-fixture');
const published = require('./exocet-fixtures')[1];
const seed = Array.from({length:81}, (_,cell) => (Math.floor(cell/9)*3 + Math.floor(cell/27) + cell%9)%9+1);
const marks = seed.map(digit => [1,2,3,4,5,6,7,8,9].filter(value => ![1,2,5,6].includes(value) || value === digit));
for (const cell of [0,1,25,26]) marks[cell] = [1,2,5,6];
module.exports = [
  {...user, mode:'SR', label:'in-band', transferred:0},
  {...published, label:'one transferred target', transferred:1},
  {mode:'SR', label:'two transferred targets', base:[0,1], targets:[67,42], transferred:2, seed,
    rows:Array.from({length:9}, (_,row) => marks.slice(row*9,row*9+9).map(values => values.join('')).join(' ')),
    expected:[67,42,47,74].flatMap(cell => [3,4].map(digit => ({cell,digit}))),
    // A second legal Senior target choice uses the base cross-line itself.
    baseCrossTargets:[47,74]},
  require('./exocet-senior-missing-fixture'),
];
