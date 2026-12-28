(function(global){
 const app=global.StormDokuApp=global.StormDokuApp||{};
 const bits=Array.from({length:81},(_,i)=>1n<<BigInt(i));
 function templates(grid,d,limit){
  const masks=[];let truncated=false;
  function visit(r,cols,boxes,mask){
   if(truncated)return;
   if(r===9){if(masks.length>=limit)truncated=true;else masks.push(mask);return}
   for(let c=0;c<9;c++){
    const cell=r*9+c,b=Math.floor(r/3)*3+Math.floor(c/3);
    if(grid[cell].includes(d)&&!(cols&1<<c)&&!(boxes&1<<b))
     visit(r+1,cols|1<<c,boxes|1<<b,mask|bits[cell]);
   }
  }
  visit(0,0,0,0n);
  return truncated?null:masks;
 }
 function find(grid,core,options={}){
  if(grid.length!==81||grid.some(v=>!v.length))return {records:[],incomplete:false};
  const records=[],seen=new Set(),limit=options.templateLimit||100;
  const ts=Array.from({length:10},(_,d)=>d?templates(grid,d,limit):null);
  if(ts.slice(1).some(v=>v&&v.length===0))return {records:[],incomplete:false,invalid:true};
  for(let a=1;a<=7;a++)for(let b=a+1;b<=8;b++)for(let c=b+1;c<=9;c++){
   if(!ts[a]||!ts[b]||!ts[c])continue;
   let sa=0n,sb=0n,sc=0n,count=0;
   for(const x of ts[a])for(const y of ts[b])if(!(x&y))for(const z of ts[c])if(!(z&(x|y))){
    sa|=x;sb|=y;sc|=z;count++;
   }
   if(!count)continue; // Inconsistent triple is not a move.
   const ds=[a,b,c],supported=[sa,sb,sc],items=[];
   for(let cell=0;cell<81;cell++)if(grid[cell].length>1)for(let i=0;i<3;i++)
    if(grid[cell].includes(ds[i])&&!(supported[i]&bits[cell])){
     // Ignore deductions already obtained from a single digit template.
     if(ts[ds[i]].some(m=>m&bits[cell]))items.push({cell,digit:ds[i]});
    }
   const key=items.map(x=>x.cell+':'+x.digit).join(',');
   if(!items.length||seen.has(key))continue;
   seen.add(key);
   const cells=Array.from({length:81},(_,i)=>i).filter(i=>ds.some(d=>grid[i].includes(d)));
   records.push({kind:'joint-templates',digits:ds,templateCounts:ds.map(d=>ts[d].length),
    tupleCount:count,eliminations:items,cells});
   if(records.length>=(options.maxResults||100))return {records,incomplete:true};
  }
  return {records,incomplete:false};
 }
 app.parityTemplates={find};
})(globalThis);
