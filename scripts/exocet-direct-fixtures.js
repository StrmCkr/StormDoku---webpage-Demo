const mirror = {
  mode: 'JR', base: [25,26], targets: [11,3],
  rows: [
    '238 2348 1 23458 3457 23457 23478 9 6',
    '23689 234689 23489 1 3479 23479 23478 24578 234578',
    '5 7 23489 2348 3469 234569 1 248 2348',
    '123 1235 7 9 8 2345 6 124 124',
    '12389 12389 6 7 134 234 5 1248 12489',
    '4 12589 289 25 156 256 278 3 12789',
    '1237 1234 5 6 347 8 9 1247 12347',
    '136789 134689 3489 345 2 34579 3478 145678 134578',
    '236789 234689 23489 345 34579 1 23478 245678 234578',
  ],
  rule: 8, digit: 5, expected: [{ cell: 23, digit: 5 }],
};
// Mirror fixture: Compendium document 08, example 2, with an extra candidate
// (5)r3c6 to expose the common-peer removal rather than only target cleanup.
const escape = { ...require('./exocet-template-fixture'), rule: 11, digit: 5, expected: [{ cell: 32, digit: 5 }] };
const sCells = { ...require('./exocet-double-fixtures')[1], base: [0,1], targets: [13,15],
  rule: 12, digit: 2, expected: [{ cell: 53, digit: 2 }] };
const relaxedRows = [...escape.rows];
relaxedRows[1] = '6 7 349 129 239 2359 8 24 139';
relaxedRows[2] = '13589 1389 349 56 7 239 359 24 139';
const relaxed = { ...escape, rows: relaxedRows, relaxedCell: 21, relaxedDigit: 5, rule: null };
module.exports = { mirror, escape, sCells, relaxed };
