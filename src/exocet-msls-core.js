/* Verified interlocking Junior Exocet / rank-zero MSLS deductions.
 * Geometry locates candidates; saturated covers and a complete ordinary JE
 * certificate prove them. No completion, uniqueness test or cascading. */
(function(global){
  'use strict';
  const core=global.StormDoku;
  const row=cell=>Math.floor(cell/9),col=cell=>cell%9;
  const box=cell=>Math.floor(row(cell)/3)*3+Math.floor(col(cell)/3);
  const sorted=values=>[...new Set(values)].sort((a,b)=>a-b);
  const mask=values=>values.reduce((out,digit)=>out|(1<<digit),0);
  const bits=value=>{let n=0;for(;value;value&=value-1)n++;return n;};
  const atoms=items=>[...new Map(items.map(item=>[item.cell+':'+item.digit,item])).values()]
    .sort((a,b)=>a.cell-b.cell||a.digit-b.digit);
  const choose=(values,n)=>{
    const out=[];function visit(at,selected){if(selected.length===n){out.push(selected);return;}
      for(let i=at;i<=values.length-n+selected.length;i++)visit(i+1,[...selected,values[i]]);}
    visit(0,[]);return out;
  };
  function loops(marks,grid){
    const out=[];
    if(!core.verifyMslsCovers)return out;
    const pairs=choose([0,1,2,3,4,5,6,7,8],2).filter(([a,b])=>Math.floor(a/3)!==Math.floor(b/3));
    for(const rows of pairs)for(const columns of pairs){
      const pivots=rows.flatMap(r=>columns.map(c=>r*9+c));
      if(pivots.some(cell=>!grid[cell]))continue;
      const boxes=pivots.map(box);
      const givens=boxes.flatMap(h=>core.UNITS[18+h].filter(cell=>grid[cell]));
      const repeated=[1,2,3,4,5,6,7,8,9].filter(digit=>givens.filter(cell=>grid[cell]===digit).length===2
        && !pivots.some(cell=>grid[cell]===digit));
      for(const digits of choose(repeated,4)){
        const boxPairs=boxes.map(h=>digits.filter(digit=>!core.UNITS[18+h].some(cell=>grid[cell]===digit)));
        if(boxPairs.some(values=>values.length!==2))continue;
        const nodes=pivots.flatMap((pivot,index)=>{
          const unit=core.UNITS[18+box(pivot)];
          return [unit.filter(cell=>row(cell)===row(pivot)&&cell!==pivot),
            unit.filter(cell=>col(cell)===col(pivot)&&cell!==pivot)]
            .map(cells=>({cells,box:box(pivot),digits:boxPairs[index]}));
        });
        const cells=sorted(nodes.flatMap(node=>node.cells));
        if(cells.length!==16||cells.some(cell=>grid[cell]||!marks[cell]?.length))continue;
        const sides=[...rows,...columns.map(c=>9+c)].map(house=>{
          const source=cells.filter(cell=>core.UNITS[house].includes(cell));
          return {house,cells:source,digits:sorted(source.flatMap(cell=>marks[cell]).filter(digit=>!digits.includes(digit)))};
        });
        if(sides.some(side=>side.digits.length!==2))continue;
        const covers=[...boxes.flatMap((h,i)=>boxPairs[i].map(digit=>({house:18+h,digit}))),
          ...sides.flatMap(side=>side.digits.map(digit=>({house:side.house,digit})))];
        if(covers.some(item=>core.UNITS[item.house].some(cell=>grid[cell]===item.digit)))continue;
        if(cells.some(cell=>marks[cell].some(digit=>covers.filter(item=>item.digit===digit&&core.UNITS[item.house].includes(cell)).length!==1)))continue;
        const certificate=core.verifyMslsCovers(marks,cells,covers);
        if(!certificate||certificate.dc!==certificate.ns)continue;
        out.push({rows,columns,pivots,boxes,digits,nodes,cells,sides,covers,certificate});
      }
    }
    return out;
  }
  function connectors(loop,ctx,grid){
    const result=[];
    for(const side of loop.sides){
      const remaining=core.UNITS[side.house].filter(cell=>!loop.cells.includes(cell)&&!loop.pivots.includes(cell));
      const cells=remaining.filter(cell=>!grid[cell]);
      if(cells.length!==2||remaining.filter(cell=>grid[cell]).length!==1
        ||remaining.some(cell=>grid[cell]&&loop.digits.includes(grid[cell]))
        ||cells.some(cell=>!ctx.domains[cell].length||ctx.domains[cell].some(digit=>!loop.digits.includes(digit))))return null;
      result.push({house:side.house,cells});
    }
    return result;
  }
  // Enumerate only the eight two-cell node digit masks, not Sudoku solutions.
  // The omitted orientation and off-loop constraints enlarge support, so a
  // retained state is not itself claimed to be a legal full-grid assignment.
  function nodeCounts(loop,bridges,quads,ctx,options){
    const choices=loop.nodes.map(node=>{
      const masks=sorted(ctx.domains[node.cells[0]].flatMap(a=>ctx.domains[node.cells[1]]
        .filter(b=>a!==b).map(b=>(1<<a)|(1<<b))));
      return masks.map(value=>{
        const selected=loop.covers.flatMap((cover,index)=>node.cells.some(cell=>core.UNITS[cover.house].includes(cell))
          &&(value&(1<<cover.digit))?[index]:[]);
        return {value,covers:selected.reduce((out,index)=>out|(1<<index),0)};
      }).filter(item=>bits(item.covers)===2);
    });
    const dMask=mask(loop.digits),states=[],selected=[];
    let complete=true,visited=0;
    function visit(index,used){
      if(++visited>(options.maxMslsNodeStates??100000)){complete=false;return;}
      if(index===8){
        const bridgeMasks=[];
        for(const bridge of bridges){
          const indexes=loop.nodes.flatMap((node,i)=>node.cells.every(cell=>core.UNITS[bridge.house].includes(cell))?[i]:[]);
          if(indexes.length!==2)return;
          const [a,b]=indexes.map(i=>selected[i]&dMask);
          if(a&b)return;
          const value=dMask&~(a|b);
          if(bits(value)!==2||!ctx.domains[bridge.cells[0]].some(x=>ctx.domains[bridge.cells[1]].some(y=>x!==y&&mask([x,y])===value)))return;
          bridgeMasks.push(value);
        }
        for(const quad of quads){
          // These two quads are unions of complete connector pairs.
          const indexes=bridges.flatMap((bridge,i)=>bridge.cells.every(cell=>quad.cells.includes(cell))?[i]:[]);
          if(indexes.length!==2||bridgeMasks[indexes[0]]&bridgeMasks[indexes[1]]
            ||(bridgeMasks[indexes[0]]|bridgeMasks[indexes[1]])!==dMask)return;
        }
        states.push([...selected]);return;
      }
      for(const item of choices[index]){
        if(used&item.covers)continue;
        selected.push(item.value);visit(index+1,used|item.covers);selected.pop();
        if(!complete)return;
      }
    }
    visit(0,0);
    if(!complete||!states.length)return {complete,visited,states:states.length,pairs:[]};
    const pairs=loop.nodes.flatMap((node,index)=>{
      const side=loop.sides.find(side=>node.cells.every(cell=>side.cells.includes(cell)));
      return [node.digits,side.digits].filter(digits=>states.every(state=>bits(state[index]&mask(digits))===1))
        .map(digits=>({cells:node.cells,digits,kind:'exactly-one',proof:'MSLS and Exocet connector counts'}));
    });
    return {complete,visited,states:states.length,pairs};
  }
  function makeFacts(loop,bridges,quads,ctx,options){
    const nodeProof=nodeCounts(loop,bridges,quads.slice(1),ctx,options),gates=[];
    for(const pair of nodeProof.pairs){
      const ends=pair.digits.map(digit=>({digit,cells:pair.cells.filter(cell=>ctx.domains[cell].includes(digit))}));
      if(ends.some(end=>!end.cells.length))continue;
      gates.push({kind:'STP',strong:true,weak:true,ends,proof:pair.proof});
    }
    // A shared companion creates a strong-only link between the other ends.
    // Both other ends may be true, so it is never registered as XOR/weak.
    for(const [a,b] of choose(nodeProof.pairs,2)){
      if(a.cells.some(cell=>b.cells.includes(cell))||!a.cells.every(cell=>b.cells.every(other=>ctx.peers[cell].has(other))))continue;
      const shared=a.digits.filter(digit=>b.digits.includes(digit));
      if(shared.length!==1)continue;
      const ends=[a,b].map(pair=>{const digit=pair.digits.find(digit=>digit!==shared[0]);
        return {digit,cells:pair.cells.filter(cell=>ctx.domains[cell].includes(digit))};});
      if(ends.every(end=>end.cells.length))gates.push({kind:'STP companion',strong:true,weak:false,ends,proof:'two exact-one pairs with mutually exclusive shared companion'});
    }
    const quadNodes=[];
    for(const quad of quads)for(const digit of loop.digits){
      const parts=choose(quad.cells,2).filter(part=>part.includes(quad.cells[0]));
      for(const part of parts){
        const ends=[part,quad.cells.filter(cell=>!part.includes(cell))].map(cells=>({digit,cells:cells.filter(cell=>ctx.domains[cell].includes(digit))}));
        if(ends.some(end=>!end.cells.length))continue;
        quadNodes.push({kind:'CQN',strong:true,weak:true,ends,proof:quad.proof,lockedCells:quad.cells});
      }
    }
    const outsideCounts=[];
    for(let digit=1;digit<=9;digit++)if(!loop.digits.includes(digit)){
      const loopCount=loop.covers.filter(cover=>cover.digit===digit).length;
      const givenCount=loop.boxes.reduce((n,h)=>n+core.UNITS[18+h].filter(cell=>ctx.grid[cell]===digit).length,0);
      const count=4-loopCount-givenCount;
      const cells=sorted(loop.boxes.flatMap(h=>core.UNITS[18+h]).filter(cell=>!loop.cells.includes(cell)
        &&!ctx.grid[cell]&&ctx.domains[cell].includes(digit)));
      if(count>0&&cells.length)outsideCounts.push({kind:count===1?'EWIS':'outside digit count',digit,count,cells,
        proof:'four boxes minus placed digits minus saturated MSLS covers',boxCount:4,loopCount,givenCount});
    }
    return {nodeProof:{complete:nodeProof.complete,visited:nodeProof.visited,states:nodeProof.states},
      singleTruthPairs:nodeProof.pairs,gates:[...gates,...quadNodes],outsideCounts};
  }
  function find(marks,grid,options={}){
    const results=[],seen=new Set();
    for(const loop of loops(marks,grid)){
      const removals=loop.certificate.eliminations.map(item=>({cell:item.r*9+item.c,digit:item.digit}));
      const removed=new Set(removals.map(item=>item.cell+':'+item.digit));
      // These restrictions are certificate conclusions, not a run of basics.
      const restricted=marks.map((values,cell)=>values.filter(digit=>!removed.has(cell+':'+digit)));
      const ctx=core.exocet.createContext(restricted,grid,{...options,includeDouble:true,includeUniqueness:false,includePom:false});
      ctx.grid=grid;
      const bridges=connectors(loop,ctx,grid);if(!bridges)continue;
      for(const transpose of [false,true]){
        const at=(r,c)=>transpose?c*9+r:r*9+c;
        const rows=transpose?loop.columns:loop.rows,columns=transpose?loop.rows:loop.columns;
        const band=[0,1,2].find(b=>!rows.some(r=>Math.floor(r/3)===b));
        const stack=[0,1,2].find(s=>!columns.some(c=>Math.floor(c/3)===s));
        const perpendicular=bridges.filter(bridge=>transpose?bridge.house<9:bridge.house>=9);
        const parallel=bridges.filter(bridge=>!perpendicular.includes(bridge));
        for(let r=band*3;r<band*3+3;r++)for(let omitted=0;omitted<3;omitted++){
          const base=[0,1,2].filter(offset=>offset!==omitted).map(offset=>at(r,stack*3+offset));
          if(base.some(cell=>grid[cell])||mask(base.flatMap(cell=>ctx.domains[cell]))!==mask(loop.digits))continue;
          const partners=columns.map(c=>at(r,c));
          if(partners.some(cell=>!perpendicular.some(bridge=>bridge.cells.includes(cell))))continue;
          const targets=perpendicular.flatMap(bridge=>bridge.cells.filter(cell=>!partners.includes(cell)));
          if(targets.length!==2)continue;
          const crossLines=[stack*3+omitted,...columns].map(c=>transpose?c:9+c);
          const expanded=sorted(crossLines.flatMap(h=>core.UNITS[h])).filter(cell=>!base.some(source=>ctx.peers[source].has(cell)));
          const canonicalRow=cell=>transpose?col(cell):row(cell);
          const companions=expanded.filter(cell=>!targets.includes(cell)&&targets.some(target=>canonicalRow(target)===canonicalRow(cell)));
          if(companions.some(cell=>loop.digits.some(digit=>ctx.domains[cell].includes(digit))))continue;
          const mirrorCells=targets.flatMap(target=>core.UNITS[18+box(target)]
            .filter(cell=>canonicalRow(cell)===canonicalRow(target)&&cell!==target));
          const record=core.exocet.analyze(ctx,{base,targets,digits:loop.digits,crossLines,sCells:expanded.filter(cell=>!targets.includes(cell)),
            companions,relaxedCompanions:[],mirrorCells,transpose,juniorGeometry:true},'JR',grid);
          if(!record?.models.length)continue;
          const quads=[{cells:sorted([...base,...partners]),proof:'four base digits in four cells of the base house'},
            {cells:sorted(perpendicular.flatMap(bridge=>bridge.cells)),proof:'JE targets use the base pair; their partners use its complement'},
            {cells:sorted(parallel.flatMap(bridge=>bridge.cells)),proof:'each base digit occurs twice in eight connectors; subtract the perpendicular locked quad'}];
          if(quads.some(quad=>quad.cells.length!==4))continue;
          const quadEliminations=[];
          for(const quad of quads)for(const digit of loop.digits){
            const sources=quad.cells.filter(cell=>ctx.domains[cell].includes(digit));
            if(!sources.length)continue;
            for(let cell=0;cell<81;cell++)if(!grid[cell]&&!quad.cells.includes(cell)&&ctx.domains[cell].includes(digit)
              &&sources.every(source=>ctx.peers[cell].has(source)))quadEliminations.push({cell,digit});
          }
          const facts=makeFacts(loop,bridges,quads,ctx,options);
          if(facts.nodeProof.complete&&!facts.nodeProof.states)continue;
          const countEliminations=[];
          const conflict=(candidate,source)=>candidate.cell===source.cell?candidate.digit!==source.digit
            :candidate.digit===source.digit&&ctx.peers[candidate.cell].has(source.cell);
          for(let cell=0;cell<81;cell++)if(!grid[cell])for(const digit of ctx.domains[cell]){
            const candidate={cell,digit};
            if(facts.gates.some(gate=>gate.strong&&gate.ends.every(end=>end.cells.every(source=>conflict(candidate,{cell:source,digit:end.digit}))))
              ||facts.outsideCounts.some(item=>item.count===1&&item.cells.every(source=>conflict(candidate,{cell:source,digit:item.digit})))) {
              countEliminations.push(candidate);
            }
          }
          const templateEliminations=[],templateSupport=[];let complete=true,inconsistent=false;
          if(options.includePom!==false)for(const digit of loop.digits){
            const templates=core.exocet.digitTemplates(ctx,digit);
            if(!templates){complete=false;break;}
            const retained=templates.filter(template=>loop.covers.filter(cover=>cover.digit===digit)
              .every(cover=>template.some(cell=>loop.cells.includes(cell)&&core.UNITS[cover.house].includes(cell)))
              &&quads.every(quad=>template.filter(cell=>quad.cells.includes(cell)).length===1));
            if(!retained.length){inconsistent=true;break;}
            const support=new Set(retained.flat());
            for(let cell=0;cell<81;cell++)if(!grid[cell]&&ctx.domains[cell].includes(digit)){
              if(support.has(cell))templateSupport.push({cell,digit});else templateEliminations.push({cell,digit});
            }
          }
          if(inconsistent)continue;
          // An incomplete template walk contributes nothing, including no
          // partial support or candidate rejections. Direct proofs remain valid.
          if(!complete){templateEliminations.length=0;templateSupport.length=0;}
          const eliminations=atoms([...removals,...record.eliminations,...quadEliminations,...countEliminations,...templateEliminations]);
          if(!eliminations.length)continue;
          const key=JSON.stringify([loop.cells,base,targets]);if(seen.has(key))continue;seen.add(key);
          const {models,uniquenessArgument,xRuleArgument,...ordinary}=record;
          results.push({...ordinary,proofSource:'David MSLS',name:'Junior Exocet · MSLS combination',proofKind:'msls-combination',requiresUnique:false,
            classification:core.exocet.classify('Junior Exocet','Exocet+',['MSLS']),
            eliminations,countEliminations:atoms(countEliminations),templateEliminations,templateSupport,templateCheck:options.includePom!==false&&complete,
            msls:{cells:loop.cells,digits:loop.digits,nodes:loop.nodes,covers:loop.covers,pivots:loop.pivots,boxes:loop.boxes,
              givens:sorted(loop.boxes.flatMap(h=>core.UNITS[18+h].filter(cell=>grid[cell]))).map(cell=>({cell,digit:grid[cell]})),
              connectors:bridges,quads,...facts},
            mslsSupport:atoms(loop.cells.flatMap(cell=>ctx.domains[cell].map(digit=>({cell,digit})))),
            quadSupport:atoms(quads.flatMap(quad=>quad.cells.flatMap(cell=>ctx.domains[cell].filter(digit=>loop.digits.includes(digit)).map(digit=>({cell,digit}))))),
          });
        }
      }
    }
    return results;
  }
  core.exocetMsls={find,loops};
})(globalThis);
