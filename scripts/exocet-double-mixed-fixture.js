const source=require('./exocet-senior-fixtures')[2];
const marks=source.rows.join(' ').split(' ').map(value=>[...value].map(Number));
// Restore false base candidates in targets. Their residual house supports
// must remain part of the combined proof and its candidate highlights.
marks[15].push(5);marks[4].push(1);
module.exports={mode:'SR',label:'Double SR mixed',seed:source.seed,
  rows:Array.from({length:9},(_,row)=>marks.slice(row*9,row*9+9).map(values=>values.join('')).join(' ')),
  a:{base:[0,1],targets:[15,74],crossLines:[11,12,15,1]},
  b:{base:[25,26],targets:[4,78],crossLines:[15,9,13,0]},
  alternateB:{base:[25,26],targets:[4,78],crossLines:[15,10,13,0]},
  parallelB:{base:[25,26],targets:[51,78],crossLines:[15,9,13]},
  expected:[{cell:15,digit:5},{cell:4,digit:1}],
};
