/* StormDoku fish report selection and highlighted-step conversion. */
(function installFishReportController(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function create({ core, fishView, container, state, actions }) {
    function endoText(fish) {
      return (fish.endoFinPeerSectors || []).map(item => {
        const fins = (fish.endoFins || []).map(cell => `r${Math.floor(cell / 9) + 1}c${cell % 9 + 1}`).join(',');
        const target = `r${Math.floor(item.cell / 9) + 1}c${item.cell % 9 + 1}`;
        return `Endo-fin sector ${core.sectorGroupName(item.sectors)}: (${fish.digit})${fins} -> ${target}<>${fish.digit}`;
      }).join('; ');
    }

    function fishStepFromReport(fish) {
      const removals = fish.cells.map(cell => ({ cell, digit: fish.digit }));
      const endo = endoText(fish);
      const alternateBases = fish.outerFish?.boxes
        || fish.jointCoverProofs?.flatMap(proof => proof.partition.alternate) || [];
      return {
        tech: 'fish',
        name: fish.name,
        category: fish.category,
        size: fish.size,
        k: fish.k,
        desc: fish.boxConflicts || fish.capacityProof || fish.jointCoverProofs?.length ? core.formatPomOmissionFish(fish)
          : `${fish.name}: (${fish.digit}) ${core.sectorGroupName(fish.baseSectorMultiset || fish.baseSectors)} / `
          + `${core.sectorGroupName(fish.coverSectorMultiset || fish.coverSectors)}`
          + (endo ? `; ${endo}` : '') + ` => ${core.formatRemovals(removals)}`,
        elim: { items: removals },
        digits: [fish.digit],
        baseSectors: fish.outerFish
          ? [...new Set([...fish.outerFish.commonLines, ...fish.outerFish.alternateLines,
            ...(fish.outerFish.addedBases || []),
            ...(fish.linkedTargets || []).map(link => link.base)])]
          : fish.baseSectorMultiset || fish.baseSectors,
        fishAlternateSectors: [...new Set(alternateBases)],
        coverSectors: fish.outerFish
          ? [...new Set([...fish.outerFish.covers, ...(fish.linkedTargets || []).map(link => link.cover)])]
          : fish.boxConflicts
          ? [...new Set([...fish.coverSectors, ...fish.boxConflicts.flat().map(conflict => conflict.box)])]
          : fish.coverSectorMultiset || fish.coverSectors,
        fishCells: fish.fishCells || [],
        baseIntersections: fish.baseIntersections || [],
        peersOfBaseIntersection: fish.peersOfBaseIntersection || [],
        vertices: fish.vertices || [],
        fins: fish.triggerCells || [],
        endofins: fish.endoFins || [],
        endoFinPeerSectors: fish.endoFinPeerSectors || [],
        overcovered: fish.overcovered || [],
        triCovered: fish.triCovered || [],
      };
    }

    function renderFishReport() {
      fishView.render(state.report, container);
    }

    function selectFishReport(category, index) {
      const selected = state.report?.filter(fish => fish.category === category) || [];
      const fish = selected[index];
      if (!fish) return;
      state.selectedCategory = category;
      state.selectedSize = fish.size;
      state.selectedKey = `${category}:${index}`;
      state.selectedAlsId = null;
      state.selectedAhsId = null;
      state.selectedChainIndex = null;
      state.selectedStrongLinkType = null;
      state.selectedStrongLinkIndex = null;
      state.selectedBoxLineIndex = null;
      const step = fishStepFromReport(fish);
      state.activeStep = step;
      state.lastRemoved = step.elim.items;
      actions.renderBoard();
      renderFishReport();
      actions.setStatus(`Fish ${index + 1} selected.`, 'ok');
      actions.focusMap();
    }

    return { fishStepFromReport, renderFishReport, selectFishReport };
  }

  app.fishReportController = { create };
})(window);
