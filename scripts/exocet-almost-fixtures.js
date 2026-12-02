const original = require('./exocet-fixtures')[2];
// Candidate restorations preserve the published completion. Remove the old
// clue as well: the proof must not rely on a still-given companion value.
module.exports = [[21,3],[15,3],[15,1]].map(([cell,digit]) => {
  const marks = original.rows.join(' ').split(' ').map(value => [...value].map(Number));
  marks[cell].push(digit); marks[cell].sort((a,b) => a-b);
  const givens = [...original.givens]; givens[cell] = '.';
  return { ...original, givens: givens.join(''), companion: cell, restoredDigit: digit,
    rows: Array.from({length:9}, (_,row) => marks.slice(row*9,row*9+9).map(values => values.join('')).join(' ')) };
});
