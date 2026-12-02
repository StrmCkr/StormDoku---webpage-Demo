/* StormDoku Box–Line Reduction report selection and grid highlighting. */
(function installBoxLineReportController(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  const folderTitles = {
    pointing: 'Pointing',
    claiming: 'Claiming',
    'variant-peer-envelope': 'Variant House Confinement',
    'variant-windoku-xor': 'Two-Window XOR',
    'variant-window-xor': 'Window Complement XOR',
    'non-consecutive-line': 'Non-Consecutive Line',
    'non-consecutive-eri': 'Non-Consecutive Empty Rectangle',
    'non-consecutive-als': 'Non-Consecutive ALS',
    'non-consecutive-als-dof': 'Non-Consecutive ALS-DOF',
    'non-consecutive-als-dof-peer': 'Non-Consecutive ALS-DOF N-Peer',
  };

  function folderTitle(step) {
    if (step.tech === 'box-line-fish') return step.k === 2 ? 'Three Covers' : 'Two Covers';
    if (step.antiChess) return step.cover?.name || 'Anti-King / Anti-Knight';
    if (step.gapPeer) return 'Non-Consecutive ALS-DOF Gap';
    if (step.tech === 'non-consecutive-line') {
      if (step.base?.type === 'variant-sector') return 'Non-Consecutive Diagonal';
      if (step.cover?.cells?.length === 2) return 'Non-Consecutive Adjacent Pair';
      if (step.cover?.cells?.length === 3) return 'Non-Consecutive Three-Cell Line';
    }
    if (step.tech === 'non-consecutive-eri' && step.dualLinkQuality) {
      return 'Non-Consecutive Dual Link';
    }
    if (step.variant && (step.tech === 'pointing' || step.tech === 'claiming')) {
      return step.tech === 'pointing' ? 'Variant House Pointing' : 'Variant House Claiming';
    }
    return folderTitles[step.tech] || 'Other Box - Line Reductions';
  }

  function create({ container, state, actions }) {
    let renderedReport = null;

    function renderBoxLineReport() {
      const report = state.report;
      const previousFolders = report === renderedReport
        ? new Map(Array.from(container.querySelectorAll('[data-blr-folder]'),
          folder => [folder.dataset.blrFolder, folder.open]))
        : new Map();
      renderedReport = report;
      container.textContent = '';
      if (!report) {
        container.textContent = 'No Box - Line Reduction search has been run.';
        return;
      }

      const summary = document.createElement('p');
      summary.textContent = `${report.length} Box - Line Reduction reports.`;
      container.appendChild(summary);
      if (!report.length) return;

      const groups = new Map();
      report.forEach((step, index) => {
        const title = folderTitle(step);
        if (!groups.has(title)) groups.set(title, []);
        groups.get(title).push({ step, index });
      });

      const folders = document.createElement('div');
      folders.className = 'chain-categories';
      for (const [title, entries] of groups) {
        const folder = document.createElement('details');
        folder.className = 'chain-category';
        folder.dataset.blrFolder = title;
        folder.open = previousFolders.get(title) ?? false;
        const heading = document.createElement('summary');
        const name = document.createElement('strong');
        name.className = 'chain-category-name';
        name.textContent = title;
        const count = document.createElement('span');
        count.className = 'chain-category-count';
        count.textContent = `${entries.length} ${entries.length === 1 ? 'result' : 'results'}`;
        heading.append(name, count);
        folder.appendChild(heading);

        const list = document.createElement('ul');
        list.className = 'chain-list box-line-result-list';
        for (const { step, index } of entries) list.appendChild(resultRow(step, index));
        folder.appendChild(list);
        folders.appendChild(folder);
      }
      container.appendChild(folders);
    }

    function resultRow(step, index) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      const selected = state.selectedIndex === index;
      const description = step.displayDesc || step.desc || 'Box - Line Reduction result';
      button.type = 'button';
      button.className = 'chain-result box-line-result';
      button.dataset.resultIndex = String(index);
      button.dataset.technique = step.tech || 'box-line-reduction';
      button.setAttribute('aria-pressed', String(selected));
      button.title = description;
      button.textContent = `${index + 1}. ${description}`;
      if (selected) button.classList.add('selected');
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        selectBoxLineReport(index);
      });
      item.appendChild(button);
      return item;
    }

    function selectBoxLineReport(index) {
      const report = state.report;
      if (!report?.[index]) return;
      state.selectedIndex = index;
      // BLR must become the active result channel. Clear older selections so
      // highlightedMoveStep() and the board cannot resolve another search first.
      state.selectedMslsIndex = null;
      state.selectedSimpleColoringIndex = null;
      state.selectedThreeDMedusaIndex = null;
      state.selectedThreeDMedusaMultiIndex = null;
      state.selectedMultiColoringIndex = null;
      state.selectedChromaticGraphIndex = null;
      state.selectedChromaticAlsGraphIndex = null;
      state.selectedAlsId = null;
      state.selectedAhsId = null;
      state.selectedAlsDof = null;
      state.selectedAlsDofIndex = null;
      state.selectedAlsDofSource = 'net';
      state.selectedAlsHydraIndex = null;
      state.selectedHydraFamily = null;
      state.selectedAhsDof = null;
      state.selectedAhsDofNetIndex = null;
      state.selectedAhsDofChainIndex = null;
      state.selectedStrongLinkType = null;
      state.selectedStrongLinkIndex = null;
      state.selectedFishCategory = null;
      state.selectedFishSize = null;
      state.selectedChainIndex = null;
      state.selectedFishKey = null;
      state.selectedNakedSubsetSize = null;
      state.selectedNakedSubsetKey = null;
      state.selectedHiddenSubsetSize = null;
      state.selectedHiddenSubsetKey = null;
      const step = report[index];
      state.activeStep = step;
      state.lastRemoved = step.elim?.items || [];
      actions.renderBoard();
      renderBoxLineReport();
      actions.setStatus(`Box - Line Reduction ${index + 1} selected.`, 'ok');
      actions.focusMap();
    }

    return { renderBoxLineReport, selectBoxLineReport };
  }

  app.boxLineReportController = { create };
})(window);
