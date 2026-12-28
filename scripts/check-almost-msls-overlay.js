const assert=require('node:assert/strict');
global.window=global;
require('../src/app-almost-fish-overlay');
const make=tag=>({tag,attrs:{},setAttribute(k,v){this.attrs[k]=v;}});
const doc={createElementNS:(_,tag)=>make(tag)};
const svg={children:[],appendChild(el){this.children.push(el);}};
const calls=[];
const draw=global.StormDokuApp.almostFishOverlayDrawing.create({
  documentRef:doc,digitAnchor:(cell,digit)=>({x:cell%9*10+digit,y:Math.floor(cell/9)*10}),
  digitBoxBounds:a=>({left:a.x-1,right:a.x+1,top:a.y-1,bottom:a.y+1}),
  drawSideDigitBoxes:(_,side)=>calls.push(['boxes',side]),
  drawStrongConnection:(_,a,b)=>calls.push(['link',a,b]),
});
const construction={kind:'almost-msls',baseCells:[0,1],covers:[
  {house:0,digit:1,cells:[0,1,3]}, {house:0,digit:2,cells:[0,1]},
],overlap:[{cell:0,digit:1},{cell:1,digit:1}],escape:[{cell:3,digit:1}]};
draw(svg,{xorConstruction:construction});
assert.equal(svg.children.filter(e=>e.tag==='rect').length,4);
assert.equal(svg.children.filter(e=>e.tag==='line').length,6);
assert.deepEqual(calls[1],['link',{cells:[3],digits:[1]},{cells:[0,1],digits:[1]}]);
const count=svg.children.length;
draw(svg,{xorConstruction:{kind:'other'}});
assert.equal(svg.children.length,count);
console.log('Almost MSLS overlay boxes, covers and XOR connection passed.');
