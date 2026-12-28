const assert=require('node:assert/strict');
global.window=global;
require('../src/app-chain-overlay-renderer.js');
require('../src/app-strong-link-overlay-renderer.js');
const element=()=>({setAttribute(){},appendChild(){}});
const doc={createElementNS:element},board={appendChild(){}};
let arcs=0,boxes=0;
const side={cells:[0],digits:[1]}, other={cells:[1],digits:[1]};
const noop=()=>{};
const renderer=StormDokuApp.chainOverlayRenderer.create({
 boardEl:board,documentRef:doc,orientedDisplayChainSteps:s=>s,
 isModuleVisualStep:()=>false,isAlmostFishVisualStep:()=>false,
 drawAlmostFishOverlay:noop,drawSideDigitBoxes:()=>boxes++,drawGroupedEndpointBox:noop,
 visibleChainExitSide:s=>s.exit,visibleChainEntrySide:s=>s.entry,drawChainSectorFrames:noop,
 digitAnchor:()=>({}),drawArc:()=>arcs++,resolvedWeakDigits:()=>({fromDigit:1,toDigit:1}),
 moduleVisualSides:()=>({}),crossDigitAnchorPair:()=>null,groupedAnchorPair:()=>({from:{},to:{}}),
 drawStrongConnection:()=>arcs++
});
const fw={entry:side,exit:other,xorConstruction:{kind:'firework'}};
renderer.render({steps:[fw]});
assert.equal(arcs,0,'No internal Firework arc');
renderer.render({steps:[fw,{entry:side,exit:other,family:'SL'}]});
assert(arcs>=2,'Ordinary strong and inter-step weak links remain');
arcs=0;
const strong=StormDokuApp.strongLinkOverlayRenderer.create({boardEl:board,documentRef:doc,
 drawSideDigitBoxes:()=>boxes++,groupedAnchorPair:()=>({from:{},to:{}}),drawArc:()=>arcs++});
strong.render({activeCells:[0],linkedCells:[1],startingDigits:[1],linkDigits:[1],xorConstruction:{kind:'firework'}});
assert.equal(arcs,0,'No standalone Firework arc');
strong.render({activeCells:[0],linkedCells:[1],startingDigits:[1],linkDigits:[1]});
assert.equal(arcs,1,'Ordinary strong link still drawn');
console.log('Firework internal strokes suppressed; ordinary links retained.');
