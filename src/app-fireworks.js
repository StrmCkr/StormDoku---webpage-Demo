(function (global) {
  const app=global.StormDokuApp=global.StormDokuApp||{};
  let reset=()=>{};
  app.fireworksUi={reset(){reset();},install({core,state,actions}){
    const panel=document.getElementById('fireworksPanel');
    const buttons=[...panel.querySelectorAll('[data-fireworks]')];
    const output=document.getElementById('fireworksResults'), initial=document.getElementById('fireworksInitial');
    let epoch=0;
    reset=()=>{epoch++;output.hidden=true;output.replaceChildren();initial.hidden=false;
      buttons.forEach(b=>{b.classList.remove('current');b.setAttribute('aria-pressed','false');});};
    buttons.forEach(button=>button.addEventListener('click',event=>{
      event.preventDefault();event.stopPropagation();panel.open=true;
      if(state.busy?.()) return;
      const current=++epoch, mode=button.dataset.fireworks;
      buttons.forEach(b=>{b.classList.toggle('current',b===button);b.setAttribute('aria-pressed',String(b===button));});
      initial.hidden=true;output.hidden=false;output.textContent='Searching Fireworks…';
      const grid=[...state.grid()], candidates=core.cloneCandidates(state.candidates());
      const token=actions.setBusy(true);
      actions.scheduleSearch(async()=>{
        try {
          const report=await actions.runSearchWorker('fireworks',{mode,candidateGrid:candidates,grid,
            ...(mode==='chain' ? actions.getChainOptions() : {})});
          if(current!==epoch)return;
          if(grid.some((v,i)=>v!==state.grid()[i])||candidates.some((v,i)=>v.join('')!==state.candidates()[i].join(''))){
            output.textContent='Grid changed. Search again.';return;
          }
          output.replaceChildren();
          const records=report.records||[];
          if(!records.length) output.textContent='No Fireworks eliminations found.';
          for(const record of records){
            const b=document.createElement('button');b.type='button';b.className='chain-result';
            const items=record.eliminations;
            b.textContent=record.kind==='fireworks'?core.describeFireworks(record):core.formatChainEureka(record);
            b.addEventListener('click',()=>{
              if(grid.some((v,i)=>v!==state.grid()[i])||candidates.some((v,i)=>v.join('')!==state.candidates()[i].join(''))){
                actions.setStatus('Grid changed. Search again.','warn');return;
              }
              output.querySelectorAll('.selected').forEach(el=>el.classList.remove('selected'));b.classList.add('selected');
              state.select(record.kind==='fireworks'?{tech:'fireworks',name:record.name||'Fireworks',desc:b.textContent,fireworksRecord:record,
                at:record.cells,vertices:[],ahsRecords:record.ahsRecords,fireworksMarks:core.fireworkMarks(record,candidates),
                fireworkIntersectionAtoms:record.mode==='single' || record.mode==='locked'
                  ? (record.relation==='placement' ? [record.intersection] : record.links?.[0]?.left.cells || [])
                    .map(cell=>cell+':'+record.digit) : [],
                digits:record.digits||[record.digit ?? record.left?.digit].filter(Number.isInteger),elim:{items}}:
                {tech:'chain',name:record.structureName||'Fireworks Chain',structureName:record.structureName||'Fireworks Chain',desc:b.textContent,at:record.cells||[],
                  vertices:record.cells||[],chain:record,elim:{items}});
              actions.renderBoard();actions.focusMap();
            });output.append(b);
          }
          if(report.incomplete){const p=document.createElement('p');p.textContent='Search limit reached.';output.append(p);}
        }catch(error){if(current===epoch)output.textContent='Fireworks search failed: '+error.message;}
        finally{actions.setBusy(false,token);}
      },20);
    }));
  }};
})(globalThis);


