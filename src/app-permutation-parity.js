(function(global) {
  const app=global.StormDokuApp=global.StormDokuApp||{};
  let resetReport=()=>{};
  app.permutationParityUi={
    reset(){resetReport()},
    install({core,state,actions}) {
      const panel=document.getElementById('permutationParityPanel');
      const buttons=[...panel.querySelectorAll('[data-parity-search]')];
      const outputs={size2:document.getElementById('size2ParityResults'),
        size3:document.getElementById('parityResults'),large:document.getElementById('largeParityResults')};
      const initial=document.getElementById('parityInitialNote');
      function showSearch(button) {
        for(const [key,out] of Object.entries(outputs))out.hidden=key!==button.dataset.paritySearch;
        for(const b of buttons){b.classList.toggle('current',b===button);b.setAttribute('aria-pressed',String(b===button))}
        initial.hidden=true;
      }
      for(const button of buttons) {
        button.setAttribute('aria-pressed','false');
        button.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();panel.open=true;showSearch(button)});
      }
      const results=outputs.size3;
      let epoch=0;
      resetReport=()=>{
        epoch++;
        for(const out of Object.values(outputs))out.hidden=true;
        for(const b of buttons){b.classList.remove('current');b.setAttribute('aria-pressed','false')}
        initial.hidden=false;results.textContent='No Size 3 Parity search has been run.';
        if(state.activeStep?.tech==='permutation-parity')state.activeStep=null;
      };
      const houseName=h=>h<9?'r'+(h+1):h<18?'c'+(h-8):'b'+(h-17);
      document.getElementById('parityBuild').addEventListener('click',()=>{
        const current=++epoch, grid=[...state.grid], candidates=core.cloneCandidates(state.candidates);
        const token=actions.setBusy(true);
        actions.openReportPanel(results);results.textContent='Checking size 3 permutations...';
        actions.scheduleSearch(async()=>{
          try {
            const report=await actions.runSearchWorker('permutation-parity',{candidateGrid:candidates,grid});
            if(current!==epoch)return;
            results.textContent=report.records.length?'':'No Size 3 Parity eliminations found.';
            function renderProof(record,container,label='') {
              let cells=record.cells||[], proof='';
              if(record.kind==='polarity') {
                proof=record.groups.map(g=>houseName(g.house)+' '+core.cellGroupName(g.cells)+' '+
                  g.signs.map(s=>s>0?'even':'odd').join('/')).join(' / ')+
                  ' | auxiliary '+record.auxiliaryHouses.map(houseName).join(', ')+
                  ' | '+record.rows.map(r=>r.permutations.join('/')+' ('+
                    r.signs.map(s=>s>0?'+':'-').join('')+')').join(' or ')+
                  ' | relative sign '+(record.relativeSign===1?'+1':'unfixed')+' | sign = (-1)^inversions';
                const pairProof=record.pairProofs?.[0];
                if(pairProof) {
                  proof+=' | '+core.cellName(pairProof.anchorCell)+' = A; '+
                    core.cellGroupName(pairProof.pair)+' = BC in '+houseName(pairProof.house)+
                    '; '+core.cellName(pairProof.target)+' sees A and BC';
                }
              } else if(record.kind==='orientations') {
                const axis=record.axis==='row'?'r':'c';
                proof=core.cellName(record.anchor)+' | '+axis+(record.external+1)+' filters orientations | '+
                  axis+(record.remote+1)+' | '+record.branches.map(b=>'('+b.digit+') '+
                    b.orientations.map(o=>(o.sign>0?'+':'-')+' '+o.seats.map(s=>
                      core.cellName(s.l)+'/'+core.cellName(s.r)+'; '+core.cellGroupName(s.witnesses)).join(' or ')).join(' or ')).join(' | ');
              } else if(record.kind==='cross') {
                cells=[...new Set([...record.arms.flatMap(arm=>arm.flatMap(a=>a.seats)),
                  ...Array.from({length:81},(_,i)=>i).filter(i=>Math.floor(i/27)*3+Math.floor(i%9/3)===record.center)])];
                proof='('+record.digit+')'+core.cellName(record.cell)+' | five-box cross | b'+(record.center+1);
              } else {
                proof=record.groups.map(g=>core.cellGroupName(g.cells)+' '+
                  g.signs.map(s=>s>0?'+':'-').join('/')).join(' / ')+' | equal permutation signs';
              }
              const describe=items=>label+'Size 3 Parity: ('+record.digits.join('')+') '+proof+' => '+core.formatRemovals(items);
              const button=document.createElement('button');button.type='button';button.className='chain-result';
              button.textContent=describe(record.eliminations);
              button.addEventListener('click',()=>{
                if(grid.some((v,i)=>v!==state.grid[i])||candidates.some((v,i)=>v.join('')!==state.candidates[i].join(''))) {
                  actions.setStatus('Pencilmarks changed. Run Parity again.','warn');return;
                }
                const items=record.eliminations.filter(({cell,digit})=>!state.grid[cell]&&state.candidates[cell].includes(digit));
                if(!items.length)return;
                results.querySelectorAll('.selected').forEach(b=>b.classList.remove('selected'));
                button.classList.add('selected');
                state.activeStep={tech:'permutation-parity',name:'Parity',desc:describe(items),
                  at:cells,vertices:cells,digits:record.digits,elim:{items}};
                actions.renderBoard();actions.focusMap();actions.setStatus('Parity selected.','ok');
              });
              container.appendChild(button);
            }
            for(const record of report.records) {
              if(record.kind!=='combined'){renderProof(record,results);continue;}
              const folder=document.createElement('details');
              const summary=document.createElement('summary');
              summary.textContent='Size 3 Parity ('+record.digits.join('')+') · '+record.proofs.length+
                ' related proofs => '+core.formatRemovals(record.eliminations);
              folder.appendChild(summary);
              // Select the combined deductions or inspect each independent proof.
              const combined=document.createElement('button');
              combined.type='button';combined.className='chain-result';
              combined.textContent='Combined: '+core.formatRemovals(record.eliminations);
              combined.addEventListener('click',()=>{
                if(grid.some((v,i)=>v!==state.grid[i])||candidates.some((v,i)=>v.join('')!==state.candidates[i].join(''))){
                  actions.setStatus('Pencilmarks changed. Run Parity again.','warn');return;
                }
                const items=record.eliminations.filter(({cell,digit})=>!state.grid[cell]&&state.candidates[cell].includes(digit));
                if(!items.length)return;
                results.querySelectorAll('.selected').forEach(b=>b.classList.remove('selected'));combined.classList.add('selected');
                state.activeStep={tech:'permutation-parity',name:'Parity',
                  desc:summary.textContent,at:record.cells,vertices:record.cells,digits:record.digits,elim:{items}};
                actions.renderBoard();actions.focusMap();actions.setStatus('Combined parity proofs selected.','ok');
              });
              folder.appendChild(combined);
              record.proofs.forEach((p,i)=>renderProof(p,folder,'Proof '+(i+1)+' · '));
              results.appendChild(folder);
            }
            if(report.incomplete) {
              const note=document.createElement('p');note.textContent='Search limit reached; additional linked triples may exist.';
              results.appendChild(note);
            }
          } catch(error) {
            if(current===epoch&&!actions.isSearchCancelled(error)){
              results.textContent='Could not complete the Parity search.';console.error(error);
            }
          } finally {actions.setBusy(false,token)}
        },20);
      });
    }
  };
})(globalThis);
