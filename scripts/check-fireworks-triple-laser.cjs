const assert=require('node:assert/strict');
for(const f of ['browser-core','set-tools-core','ahs-core','parity-link-core','fireworks-core','fireworks-tuples-core'])require('../src/'+f);
// Triple Laser, candidate state published in forum post 312079.
const rows=[
'123679 4 5 67 6789 89 268 189 12389',
'2369 2369 269 1 45689 4589 2568 7 2389',
'8 169 1679 567 2 3 456 1459 149',
'23456 2356 246 9 358 7 1 4568 48',
'145679 1569 14679 25 158 1258 3 45689 4789',
'13579 8 179 4 135 6 57 2 79',
'12469 1269 3 267 14679 1249 2478 148 5',
'12459 7 1249 8 1459 12459 24 3 6',
'12456 1256 8 3 14567 1245 9 14 1247'
];
const grid=rows.flatMap(r=>r.split(' ').map(s=>[...s].map(Number)));
const record=StormDoku.findFireworkTuples(grid,3).find(r=>r.intersection===8&&r.digits.join('')==='123');
assert(record);
for(const [cell,digit] of [[0,6],[0,7],[0,9],[8,8],[8,9],[80,4],[80,7]])
 assert(record.eliminations.some(e=>e.cell===cell&&e.digit===digit),cell+':'+digit);
console.log('Published Triple Laser pencilmarks passed.');


