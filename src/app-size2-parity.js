(function(global){
 const app=global.StormDokuApp=global.StormDokuApp||{};
 let reset=()=>{};
 app.size2ParityUi={reset(){reset();},install({core,state,actions}){
  const results=document.getElementById('size2ParityResults');let epoch=0;
  reset=()=>{epoch++;results.textContent='No Size 2 Parity search has been run.';
   if(state.activeStep?.tech==='size2-parity')state.activeStep=null;};
  document.getElementById('size2ParityBuild').addEventListener('click',()=>{
   const current=++epoch,grid=[...state.grid],candidates=core.cloneCandidates(state.candidates);
   const token=actions.setBusy(true);actions.openReportPanel(results);
   results.textContent='Checking size 2 orientations…';
   actions.scheduleSearch(async()=>{
    try{
     const report=await actions.runSearchWorker('size-2-parity',{candidateGrid:candidates,grid});
     if(current!==epoch)return;
     results.textContent=report.records.length?'':'No Size 2 Parity eliminations found.';
     for(const record of report.records){
      const atoms=record.sides.flat(),cells=[...new Set(atoms.map(a=>a.cell))];
      const fmt=a=>'('+a.digit+')'+core.cellName(a.cell);
      const describe=items=>'Size 2 Parity: '+record.sides.map(side=>side.map(fmt).join(' = ')).join(' XOR ')+
       ' · '+(record.clashes.some(s=>s.length)?'same-orientation conflict':'target conflicts with both orientations')+
       ' => '+core.formatRemovals(items);
      const button=document.createElement('button');button.type='button';button.className='chain-result';
      button.textContent=describe(record.eliminations);
      button.addEventListener('click',()=>{
       if(grid.some((v,i)=>v!==state.grid[i])||candidates.some((v,i)=>v.join('')!==state.candidates[i].join(''))){
        actions.setStatus('Pencilmarks changed. Run Size 2 Parity again.','warn');return;}
       const items=record.eliminations.filter(({cell,digit})=>!state.grid[cell]&&state.candidates[cell].includes(digit));
       if(!items.length)return;
       results.querySelectorAll('.selected').forEach(b=>b.classList.remove('selected'));button.classList.add('selected');
       state.activeStep={tech:'size2-parity',name:'Size 2 Parity',desc:describe(items),at:cells,vertices:cells,
        digits:[...new Set(atoms.map(a=>a.digit))],elim:{items},paritySides:record.sides};
       actions.renderBoard();actions.focusMap();actions.setStatus('Size 2 Parity selected.','ok');
      });results.appendChild(button);
     }
     if(report.conflicts.length){const p=document.createElement('p');
      p.textContent=report.conflicts.length+' inconsistent orientation component(s); check the pencilmarks.';results.appendChild(p);}
    }catch(error){if(current===epoch&&!actions.isSearchCancelled(error)){
     results.textContent='Could not complete Size 2 Parity.';console.error(error);}}
    finally{actions.setBusy(false,token);}
   },20);
  });
 }};
})(globalThis);
