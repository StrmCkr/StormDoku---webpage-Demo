function make(family) {
  const marks = Array.from({ length: 81 }, () => [1,2,3,4,5,6,7,8,9]);
  marks[0] = [1,2,3]; marks[1] = [1,2,3];
  for (let row = 3; row < 9; row++) for (const col of [2,3,6]) {
    if (![3,6].includes(row)) marks[row * 9 + col] = [4,5,6,7,8,9];
  }
  marks[12] = [1,2,3,4]; marks[24] = [1,2,3,4]; marks[15] = [4,5]; marks[21] = [4,5];
  if (family === 'eUR') for (const row of [1,2]) for (const [col,pair] of [[0,[5,6]],[4,[6,7]],[7,[5,7]]]) marks[row * 9 + col] = [...pair];
  else for (const row of [1,2]) for (const col of [0,4]) marks[row * 9 + col] = [5,6];
  marks[9].push(3);
  // Keep this artificial test inside the normal template budget without
  // constraining any of the Exocet base digits or the unavoidable cells.
  for (let col = 0; col < 8; col++) marks[72 + col] = marks[72 + col].filter(digit => digit !== 8);
  return { mode: 'JR', includePom: false, givens: '.'.repeat(81), family, base: [0,1], targets: [12,24],
    rows: Array.from({ length: 9 }, (_, row) => marks.slice(row * 9, row * 9 + 9).map(values => values.join('')).join(' ')),
    expected: [{ cell: 0, digit: 3 }, { cell: 1, digit: 3 }] };
}
module.exports = [make('eUR'), make('B.U.G -Lite')];
