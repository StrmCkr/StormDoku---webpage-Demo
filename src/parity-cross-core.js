(function(global){
 const app=global.StormDokuApp=global.StormDokuApp||{};
 const boxes=Array.from({length:9},(_,b)=>Array.from({length:9},(_,i)=>(Math.floor(b/3)*3+Math.floor(i/3))*9+b%3*3+i%3));
 const sets=[];
 for(let a=1;a<=7;a++)for(let b=a+1;b<=8;b++)for(let c=b+1;c<=9;c++){
  const ds=[a,b,c], perms=ds.flatMap(x=>ds.filter(y=>y!==x).map(y=>[x,y,ds.find(z=>z!==x&&z!==y)]));
  sets.push({ds,perms});
 }
 function locks(grid,box,axis,ds,perms){
  const cells=boxes[box], baseR=Math.floor(box/3)*3,baseC=box%3*3;
  const support=ds.map(d=>cells.filter(c=>grid[c].includes(d)));
  if(support.some(s=>!s.length))return [];
  const out=[];
  for(let line=0;line<3;line++){
   const seats=Array.from({length:3},(_,i)=>axis==='col'?(baseR+i)*9+baseC+line:(baseR+line)*9+baseC+i);
   const naked=seats.every(c=>grid[c].length && grid[c].every(d=>ds.includes(d)));
   const hidden=support.every(s=>s.every(c=>seats.includes(c)));
   if(!naked&&!hidden)continue;
   const ps=perms.filter(p=>p.every((d,i)=>grid[seats[i]].includes(d)));
   if(ps.length)out.push({box,axis,line,seats,ps});
  }
  return out;
 }
 function cross(grid,mid,ds,perms){
  const br=Math.floor(mid/3),bc=mid%3;
  const arms=[...Array.from({length:3},(_,i)=>br*3+i).filter(b=>b!==mid).map(b=>locks(grid,b,'col',ds,perms)),
    ...Array.from({length:3},(_,i)=>i*3+bc).filter(b=>b!==mid).map(b=>locks(grid,b,'row',ds,perms))];
  if(arms.some(a=>!a.length))return null;
  const missing=(a,b)=>a.map((d,i)=>ds.find(x=>x!==d&&x!==b[i]));
  let checked=0;
  for(const l of arms[0])for(const r of arms[1])for(const t of arms[2])for(const b of arms[3]){
   const rp=[],cp=[];
   for(const x of l.ps)for(const y of r.ps)if(x.every((d,i)=>d!==y[i]) && app.permutationSign.compose(app.permutationSign.sign(x),app.permutationSign.sign(y))===1)rp.push(missing(x,y));
   for(const x of t.ps)for(const y of b.ps)if(x.every((d,i)=>d!==y[i]) && app.permutationSign.compose(app.permutationSign.sign(x),app.permutationSign.sign(y))===1)cp.push(missing(x,y));
   if(!rp.length||!cp.length)continue;
   checked++;
   let possible=false;
   for(const row of rp)for(const col of cp){
    const seats=row.map((d,i)=>(br*3+i)*9+bc*3+col.indexOf(d));
    if(seats.every((c,i)=>grid[c].includes(row[i])))possible=true;
   }
   if(possible)return {possible:true};
  }
  if(!checked)return null;
  return {possible:false,arms:arms.map(a=>a.map(x=>({box:x.box,axis:x.axis,line:x.line,seats:x.seats,perms:x.ps}))),checked};
 }
 function find(grid,core,opts={}){
  const records=[], max=opts.maxResults||100;
  const peers=Array.from({length:81},(_,i)=>new Set(core.peersOf(i)));
  for(let cell=0;cell<81;cell++){
   if(grid[cell].length<2)continue;
   for(const digit of grid[cell]){
    const test=grid.map((ds,i)=>i===cell?[digit]:peers[cell].has(i)?ds.filter(d=>d!==digit):ds);
    if(test.some(ds=>!ds.length))continue;
    let found=null;
    outer:for(const {ds,perms} of sets)for(let mid=0;mid<9;mid++){
     const proof=cross(test,mid,ds,perms);
     if(proof&&!proof.possible){found={cell,digit,digits:ds,center:mid,eliminations:[{cell,digit}],...proof};break outer}
    }
    if(found){records.push(found);if(records.length>=max)return {records,incomplete:true}}
   }
  }
  return {records,incomplete:false};
 }
 app.parityCross={find,cross};
})(globalThis);
