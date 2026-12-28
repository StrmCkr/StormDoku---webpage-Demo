/* StormDoku shared difficulty information rendering. */
(function installDifficultyInfo(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  // The popup describes the actual ordered solver plan. Ratings are a
  // separate table and must not be used to infer execution order.
  function flowEntries(phases) {
    const title = value => String(value).replace(/(^|[- ])([a-z])/g,
      (_, separator, letter) => (separator ? ' ' : '') + letter.toUpperCase());
    function describe(phase) {
      if(phase.kind==='fireworks')return global.StormDokuApp.solverHierarchy.fireworksModes.find(e=>e.mode===phase.mode).label;
      if(phase.kind==='multi-fish')return 'Multi-Fish';
      if(phase.kind==='msls')return 'MSLS';
      if(phase.kind==='chromatic')return 'Non-Colourable Chromatic Graphs'+(phase.alsBacked?' · ALS':'');
      if(phase.kind==='als-hydra')return phase.family+'-Hydra';
      if(phase.kind==='als-dof')return 'ALS-DOF / DDS / ADDS';
      if(phase.kind==='ahs-dof')return 'AHS-DOF';
      if(phase.kind==='als-dof-chain')return 'ALS-DOF Chain';
      if(phase.kind==='ahs-dof-chain')return 'AHS-DOF Chain';
      if(phase.kind === 'direct') return phase.methods.map(m=>m.kind==='fish'
        ? m.categories.join('/')+' '+m.size+'×('+m.size+'+'+m.k.join('/')+') fish'
        : title(m.type)).join(' → ');
      if(phase.kind === 'chain' || phase.kind === 'als-xz' || phase.kind === 'alc') {
        const c=phase.chainPhase || {};
        return title(phase.name)+' · depth '+(c.minDepth===c.maxDepth?c.maxDepth:
          c.minDepth+'–'+c.maxDepth)+' · link types '+(c.strongLinkTypes||[]).join(', ');
      }
      if(phase.kind==='parity')return ({size2:'Size 2 Parity',size3:'Size 3 Parity',large:'Size >3 Parity'})[phase.mode];
      if(phase.kind==='exocet')return 'Exocet · '+phase.mode;
      if(phase.kind==='uniqueness')return 'Uniqueness · '+phase.mode;
      if(phase.kind==='memory' || phase.kind==='forcing') {
        const modes=phase.kind==='memory'?global.StormDokuMemory.modes:global.StormDokuForcing.modes;
        return (modes.find(([mode])=>mode===phase.mode)||[])[1] || title(phase.mode);
      }
      return title(phase.name);
    }
    return phases.map(phase=>({name:phase.name,description:describe(phase)}));
  }
  function renderFlow(groups, list) {
    if (!list) return;
    list.textContent = '';
    const phases=app.solverHierarchy.build();
    const entries=flowEntries(phases);
    for(let i=0;i<entries.length;i++) {
      const item=document.createElement('li');
      if(phases[i].kind==='uniqueness') {
        const details=document.createElement('details');
        const summary=document.createElement('summary');
        let end=i+1;
        while(end<entries.length && phases[end].kind==='uniqueness')end++;
        summary.textContent='Uniqueness · '+(end-i)+' searches';
        details.appendChild(summary);
        const sub=document.createElement('ol');
        for(let j=i;j<end;j++){
          const li=document.createElement('li');li.textContent=entries[j].description;sub.appendChild(li);
        }
        details.appendChild(sub);item.appendChild(details);i=end-1;
      } else {
        const heading=document.createElement('strong');
        heading.textContent=entries[i].description;item.appendChild(heading);
      }
      list.appendChild(item);
    }
  }

  function create(context) {
    const { elements } = context;
    return {
      renderFlow(groups) {
        renderFlow(groups, elements.flow);
      },
      renderTable(groups) {
        const table = elements.table;
        if (!table) return;
        table.textContent = '';
        const header = document.createElement('div');
        header.className = 'difficulty-table-header';
        header.setAttribute('role', 'row');
        for (const label of ['Difficulty', 'Score', 'Move']) {
          const cell = document.createElement('span');
          cell.textContent = label;
          cell.setAttribute('role', 'columnheader');
          header.appendChild(cell);
        }
        table.appendChild(header);
        for (const group of groups) {
          const details = document.createElement('details');
          details.className = 'difficulty-category';
          const summary = document.createElement('summary');
          summary.setAttribute('role', 'row');
          for (const value of [group.category, group.score,
            `${group.items.length} ${group.items.length === 1 ? 'item' : 'items'}`]) {
            const cell = document.createElement('span');
            cell.textContent = value;
            summary.appendChild(cell);
          }
          details.appendChild(summary);
          const items = document.createElement('div');
          items.className = 'difficulty-items';
          items.setAttribute('role', 'rowgroup');
          group.items.forEach(([name, itemScore, note, tooltip], index) => {
            const item = document.createElement('div');
            item.className = 'difficulty-item';
            item.setAttribute('role', 'row');
            if (tooltip) item.title = tooltip;
            const itemIndex = document.createElement('span');
            itemIndex.className = 'difficulty-item-index';
            itemIndex.textContent = `${index + 1}.`;
            const itemName = document.createElement('span');
            itemName.textContent = name;
            const itemScoreEl = document.createElement('span');
            itemScoreEl.className = 'difficulty-item-score';
            itemScoreEl.textContent = note ? `${itemScore} ${note}` : itemScore;
            item.append(itemIndex, itemName, itemScoreEl);
            items.appendChild(item);
          });
          details.appendChild(items);
          table.appendChild(details);
        }
      },
    };
  }

  app.difficultyInfo = { create, flowEntries };
})(window);
