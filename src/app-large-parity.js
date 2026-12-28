(function(global){
 const app=global.StormDokuApp=global.StormDokuApp||{};
 let reset=()=>{};
 app.largeParityUi={reset(){reset();},install({core,state,actions}){
  const results=document.getElementById('largeParityResults');
  let epoch=0;
  reset=()=>{epoch++;results.textContent='No >3 Parity search has been run.';
   if(state.activeStep?.tech==='large-parity')state.activeStep=null;};
  document.getElementById('largeParityBuild').addEventListener('click',()=>{
   const current=++epoch, grid=[...state.grid], candidates=core.cloneCandidates(state.candidates);
   const token=actions.setBusy(true);actions.openReportPanel(results);
   results.textContent='Checking size 4–9 linked permutations…';
   actions.scheduleSearch(async()=>{
    try {
     const report=await actions.runSearchWorker('large-parity',{candidateGrid:candidates,grid});
     if(current!==epoch)return;
     results.textContent=report.records.length?'':'No >3 Parity eliminations found.';
     for(const record of report.records){
      const label='Size '+record.digits.length+' Parity';
      const describe=items=>label+': ('+record.digits.join('')+') '+
       record.groups.map(g=>core.cellGroupName(g.cells)).join(' / ')+
       ' · '+record.tupleCount+' compatible tuples · signs '+record.signCounts.map(s=>s.signs+' × '+s.count).join('; ')+
       ' => '+core.formatRemovals(items);
      const button=document.createElement('button');button.type='button';button.className='chain-result';
      button.textContent=describe(record.eliminations);
      button.addEventListener('click',()=>{
       if(grid.some((v,i)=>v!==state.grid[i])||candidates.some((v,i)=>v.join('')!==state.candidates[i].join(''))){
        actions.setStatus('Pencilmarks changed. Run >3 Parity again.','warn');return;
       }
       const items=record.eliminations.filter(({cell,digit})=>!state.grid[cell]&&state.candidates[cell].includes(digit));
       if(!items.length)return;
       results.querySelectorAll('.selected').forEach(b=>b.classList.remove('selected'));button.classList.add('selected');
       state.activeStep={tech:'large-parity',name:label,desc:describe(items),at:record.cells,
        vertices:record.cells,digits:record.digits,elim:{items}};
       actions.renderBoard();actions.focusMap();actions.setStatus(label+' selected.','ok');
      });
      results.appendChild(button);
     }
     if(report.incomplete){const note=document.createElement('p');
      note.textContent='Search limit reached. Some sizes or structures may remain unchecked.';results.appendChild(note);}
    }catch(error){if(current===epoch&&!actions.isSearchCancelled(error)){
      results.textContent='Could not complete >3 Parity search.';console.error(error);}}
    finally{actions.setBusy(false,token);}
   },20);
  });
 }};
})(globalThis);
