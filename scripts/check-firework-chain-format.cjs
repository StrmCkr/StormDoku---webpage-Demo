const assert=require('node:assert/strict');
for(const f of ['browser-core','set-tools-core','mini-sectors-core','strong-link-core','chain-core'])require('../src/'+f);
const c=globalThis.StormDoku;
const side=(digit,cells)=>({digit,digits:[digit],cells,conveyance:'DIGITS',rccCells:[],sectorsByDigit:{},potentialElimByDigit:{},swapDigits:[]});
const left=side(1,[0]),right=side(1,[4,36]);
const proof={kind:'firework',digit:1,left:{digit:1,cells:[0]},right:{digit:1,cells:[4,36]}};
for(const [entry,exit] of [[left,right],[right,left]]){
 const chain={structureName:'Fireworks Chain',steps:[{entry,exit,xorConstruction:proof}],eliminations:[{cell:40,digit:1}]};
 const text=c.formatChainEureka(chain);
 assert(text.includes('(1)')); assert(text.includes('r5c5<>1'));
}
console.log('Firework chain notation passed in both directions.');