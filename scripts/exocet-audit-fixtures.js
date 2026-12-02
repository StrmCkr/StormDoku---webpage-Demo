const fixtures = [
  { ...require('./exocet-template-fixture'), audit: 'JR' },
  ...require('./exocet-plus-fixtures').map(fixture => ({ ...fixture, mode: 'JR', audit: 'JE+' })),
  { ...require('./exocet-fixtures')[1], audit: 'SR' },
  ...require('./exocet-double-fixtures').map(fixture => ({ ...fixture, audit: 'Double JR' })),
];
// Extend the published JE4 with a locked non-base (2) in r23c7.
// The original completion remains a witness; one fixed cell is relaxed.
const doubleMarks = require('./exocet-double-fixtures')[0].rows.join(' ').split(' ').map(value => [...value].map(Number));
doubleMarks[24] = [2,3,4,8,9]; doubleMarks[15].push(2);
const rowsOf = marks => Array.from({ length: 9 }, (_, row) => marks.slice(row * 9, row * 9 + 9).map(values => values.join('')).join(' '));
fixtures.push({ mode: 'JR', audit: 'Double JE+', rows: rowsOf(doubleMarks), witnessRows: require('./exocet-double-fixtures')[0].rows });
const seed = Array.from({ length: 81 }, (_, cell) => (Math.floor(cell / 9) * 3 + Math.floor(cell / 27) + cell % 9) % 9 + 1);
const senior = seed.map(digit => [1,2,3,4,5,6,7,8,9].filter(value => ![1,2,5,6].includes(value) || value === digit));
for (const cell of [0,1,25,26]) senior[cell] = [1,2,5,6];
fixtures.push({ mode: 'SR', audit: 'Double SR', rows: rowsOf(senior), seed });
module.exports = fixtures;
