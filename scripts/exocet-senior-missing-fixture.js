// User's Senior Exocet regression, before any deductions.
module.exports = {
  mode:'SR', label:'mixed cross-houses', base:[4,5], targets:[11,66], transferred:1,
  crossLines:[11,12,16,1],
  sCells:[...Array.from({length:7},(_,i)=>i+2).flatMap(row=>[row*9+2,row*9+7]),9,10,15,16,17,30,39,48,57,75],
  expected:[{cell:66,digit:6},{cell:4,digit:3},{cell:11,digit:3},{cell:66,digit:3},{cell:13,digit:3}],
  rows:[
    '9 8 1234 7 134 124 6 12345 1345',
    '7 5 1234 12346 13469 12469 239 8 1349',
    '124 123 6 12348 5 12489 2379 12349 13479',
    '5 12367 1237 1268 16789 126789 4 1239 13789',
    '1268 4 127 1268 16789 3 25789 1259 15789',
    '128 1237 9 5 1478 12478 2378 6 1378',
    '3 679 47 468 2 45678 1 459 45689',
    '146 1679 8 1346 13467 14567 359 3459 2',
    '1246 126 5 9 13468 1468 38 7 3468',
  ],
};
