// User's YZF comparison grid, before the quoted Exocet move.
module.exports = {
  mode: 'JR', base: [0, 1], targets: [12, 24],
  rows: [
    '1359 139 2 149 8 349 359 6 7',
    '6 7 349 1259 239 2359 8 24 139',
    '13589 1389 349 6 7 239 359 24 139',
    '139 1349 6 259 2349 2359 7 8 39',
    '78 2 39 78 1 6 39 5 4',
    '3789 3489 5 789 349 3789 6 1 2',
    '239 6 1 2789 29 2789 4 37 5',
    '239 39 8 2479 5 2479 1 37 6',
    '4 5 7 3 6 1 2 9 8',
  ],
  expected: [
    { cell: 12, digit: 2 }, { cell: 12, digit: 5 }, { cell: 26, digit: 3 },
    { cell: 23, digit: 3 }, { cell: 32, digit: 3 },
    { cell: 12, digit: 5 }, { cell: 32, digit: 5 },
    { cell: 12, digit: 9 }, { cell: 23, digit: 9 },
  ],
};
