const {fixtures}=require('./parity-example-fixtures.cjs');
function solve(g,cell,d){
 const a=g.map(v=>v.reduce((m,x)=>m|1<<x,0));a[cell]=1<<d;
 const units=Array.from({length:27},(_,u)=>Array.from({length:9},(_,i)=>u<9?u*9+i:u<18?i*9+u-9:(Math.floor((u-18)/3)*3+Math.floor(i/3))*9+(u-18)%3*3+i%3));
 function rec(){
  let change=true;
  while(change){change=false;
   for(const u of units){
    let used=0;for(const c of u){let m=a[c];if(!m)return false;if(!(m&(m-1))){if(used&m)return false;used|=m}}
    for(const c of u)if(a[c]&(a[c]-1)){let n=a[c]&~used;if(!n)return false;if(n!==a[c]){a[c]=n;change=true}}
    for(let d=1;d<=9;d++){let bit=1<<d,cs=u.filter(c=>a[c]&bit);if(!cs.length)return false;if(cs.length===1&&a[cs[0]]!==bit){a[cs[0]]=bit;change=true}}
   }
  }
  let c=-1,n=10;for(let i=0;i<81;i++){let m=a[i],k=0;while(m){m&=m-1;k++}if(k>1&&k<n){c=i;n=k}}
  if(c<0)return true;
  let saved=[...a],m=a[c];for(let d=1;d<=9;d++)if(m&1<<d){a[c]=1<<d;if(rec())return true;for(let i=0;i<81;i++)a[i]=saved[i]}return false;
 }return rec();
}
for(let [z,c,d] of [[0,2,9],[0,13,9],[0,24,9],[1,72,5]]) { const possible=solve(fixtures[z],c,d); if(possible)throw Error("Unexpected completion "+c+":"+d); }

console.log('Independent completion checks passed.');
