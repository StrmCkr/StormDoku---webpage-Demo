// Published Region-X example, image 0789:
// https://github.com/kyoyama-kazusa/Sudoku/blob/main/docs/tutorial/exocet/05-potential-eliminations-of-exocet/06-region-x-theorem.md
const rows = [
  '25678 14568 124567 268 2467 4678 1247 3 9',
  '26789 4689 2467 23689 23467 1 247 2467 5',
  '2679 1469 3 269 5 4679 8 12467 1247',
  '235 345 8 135 9 357 123457 1247 6',
  '3569 7 456 13568 136 2 13459 1489 1348',
  '1 3569 256 4 367 35678 23579 2789 2378',
  '367 136 9 1236 8 346 12347 5 12347',
  '3578 2 157 1359 134 3459 6 14789 13478',
  '4 13568 156 7 1236 3569 1239 1289 1238',
];
module.exports = { mode: 'JR', rows,
  givens: rows.join(' ').split(' ').map(value => value.length === 1 ? value : '.').join(''),
  base: [6,15], targets: [34,62], pairs: [[2,7],[4,7]],
  region: [4,5,7,8].flatMap(row => [0,1,3,5].map(col => row * 9 + col)),
  xGivens: [37,75,41,64,48,72], expected: [{ cell: 6, digit: 7 }],
};
