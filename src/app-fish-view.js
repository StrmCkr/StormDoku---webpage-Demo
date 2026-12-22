/* StormDoku fish report rendering. */
(function installFishView(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function create({ documentRef = global.document, core, getSelectedCategory, getSelectedSize, getSelectedKey, onSelect }) {
    function render(report, container) {
      container.textContent = '';
      if (!report) {
        container.textContent = 'No Fish search has been run.';
        return;
      }

      const categories = ['Basic', 'Franken', 'Mutant'];
      const groups = categories.map(category => report.filter(fish => fish.category === category));
      const summary = documentRef.createElement('p');
      const fishCount = groups.reduce((total, group) => total + group.length, 0);
      summary.textContent = `${fishCount} n × (n+k) fish reports.`;
      container.appendChild(summary);
      const categoriesEl = documentRef.createElement('div');
      categoriesEl.className = 'chain-categories';
      categories.forEach((category, categoryIndex) => {
        const records = groups[categoryIndex];
        const categoryPanel = documentRef.createElement('details');
        categoryPanel.className = 'chain-category';
        categoryPanel.open = getSelectedCategory() === category;

        const categorySummary = documentRef.createElement('summary');
        const categoryName = documentRef.createElement('strong');
        categoryName.className = 'chain-category-name';
        categoryName.textContent = category;
        const categoryCount = documentRef.createElement('span');
        categoryCount.className = 'chain-category-count';
        categoryCount.textContent = `${records.length} fish`;
        categorySummary.appendChild(categoryName);
        categorySummary.appendChild(categoryCount);
        categoryPanel.appendChild(categorySummary);
        if (!records.length) {
          categoriesEl.appendChild(categoryPanel);
          return;
        }

        const sizes = [...new Set(records.map(fish => fish.size))].sort((a, b) => a - b);
        const sizePanels = documentRef.createElement('div');
        sizePanels.className = 'chain-subcategories';
        for (const size of sizes) {
          const sizeRecords = records.filter(fish => fish.size === size);
          const sizePanel = documentRef.createElement('details');
          sizePanel.className = 'chain-subcategory';
          sizePanel.open = getSelectedCategory() === category && getSelectedSize() === size;
          const sizeSummary = documentRef.createElement('summary');
          const sizeName = documentRef.createElement('strong');
          sizeName.textContent = `Size ${size}`;
          const sizeCount = documentRef.createElement('span');
          sizeCount.className = 'chain-category-count';
          sizeCount.textContent = `${sizeRecords.length} fish`;
          sizeSummary.appendChild(sizeName);
          sizeSummary.appendChild(sizeCount);
          sizePanel.appendChild(sizeSummary);

          const list = documentRef.createElement('ul');
          list.className = 'chain-list';
          const visible = sizeRecords.slice(0, 200);
          for (const fish of visible) {
            const index = records.indexOf(fish);
            const item = documentRef.createElement('li');
            const button = documentRef.createElement('button');
            button.type = 'button';
            button.className = 'chain-result';
            const key = `${category}:${index}`;
            if (getSelectedKey() === key) button.classList.add('selected');
            const removals = fish.cells.map(cell => ({ cell, digit: fish.digit }));
            const endo = (fish.endoFinPeerSectors || []).map(item => {
              const fins = (fish.endoFins || []).map(cell => `r${Math.floor(cell / 9) + 1}c${cell % 9 + 1}`).join(',');
              const target = `r${Math.floor(item.cell / 9) + 1}c${item.cell % 9 + 1}`;
              return `Endo-fin sector ${core.sectorGroupName(item.sectors)}: (${fish.digit})${fins} -> ${target}<>${fish.digit}`;
            }).join('; ');
            const hasCapacityProof = fish.boxConflicts || fish.capacityProof || fish.jointCoverProofs?.length;
            const proof = hasCapacityProof ? core.formatPomOmissionFish(fish) : '';
            button.textContent = hasCapacityProof
              ? (getSelectedKey() === key ? proof : `${proof.split('\n')[0]} ⇒ ${core.formatRemovals(removals)}`)
              : `${fish.name}: (${fish.digit}) `
              + `${core.sectorGroupName(fish.baseSectorMultiset || fish.baseSectors)} / `
              + `${core.sectorGroupName(fish.coverSectorMultiset || fish.coverSectors)}`
              + (endo ? `; ${endo}` : '') + ` => ${core.formatRemovals(removals)}`;
            if (hasCapacityProof) button.style.whiteSpace = 'pre-wrap';
            if (getSelectedKey() === key && (fish.outerFish || fish.jointCoverProofs?.length)) {
              button.textContent += '\nGrid outlines — blue: bases · orange: covers · dashed purple: alternate partition';
            }
            button.addEventListener('click', () => onSelect(category, index));
            item.appendChild(button);
            list.appendChild(item);
          }
          if (sizeRecords.length > visible.length) {
            const more = documentRef.createElement('li');
            more.textContent = `Showing ${visible.length} of ${sizeRecords.length} ${category} records.`;
            list.appendChild(more);
          }
          sizePanel.appendChild(list);
          sizePanels.appendChild(sizePanel);
        }
        categoryPanel.appendChild(sizePanels);
        categoriesEl.appendChild(categoryPanel);
      });
      container.appendChild(categoriesEl);
    }

    return { render };
  }

  app.fishView = { create };
})(window);
