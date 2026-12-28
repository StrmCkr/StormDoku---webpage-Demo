/* StormDoku board overlay presentation. */
(function installBoardOverlayView(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function create({ renderSectorFrames, renderChainOverlay, renderHydraAlsDofOverlay,
    renderAlsDofOverlay, renderFireworksOverlay, renderStrongLinkOverlay, renderUniquenessRccLinks, renderForcingOverlay }) {
    function render({ highlights, activeStep }) {
      if (activeStep?.forcingRecord) renderForcingOverlay(activeStep.forcingRecord, activeStep.forcingBranchIndex, activeStep.forcingSelectedAtom);
      if (activeStep?.memoryRecord) renderForcingOverlay(activeStep.memoryRecord, null, null);
      if (highlights.isSubset) renderSectorFrames(activeStep?.base);
      if (activeStep?.fireworksRecord) renderFireworksOverlay?.(activeStep.fireworksRecord);
      if (activeStep?.fireworksRecord?.sources?.sectors) {
        for (const sector of activeStep.fireworksRecord.sources.sectors) {
          renderSectorFrames({ type: sector < 9 ? 'row' : sector < 18 ? 'col' : 'box', indices: [sector % 9] }, 'fish-primary-frame');
        }
      }
      if (activeStep?.fireworksRecord?.ahsRecords) {
        for (const sector of new Set(activeStep.fireworksRecord.ahsRecords.map(s => s.ahsSector))) {
          if (Number.isInteger(sector) && sector >= 0 && sector < 27)
            renderSectorFrames({type:sector < 9 ? 'row' : sector < 18 ? 'col' : 'box',
              indices:[sector % 9]}, 'fish-primary-frame');
        }
      }
      if (activeStep?.multiFishBases) {
        for (const [sectors, role] of [[activeStep.multiFishBases, 'fish-primary-frame'],
          [activeStep.multiFishCovers, 'fish-cover-frame']]) for (const sector of new Set(sectors)) {
          renderSectorFrames({ type: sector < 9 ? 'row' : sector < 18 ? 'col' : 'box', indices: [sector % 9] }, role);
        }
      }
      if (highlights.isFish && activeStep?.fishAlternateSectors?.length) {
        const draw = (sectors, role) => {
          for (const sector of new Set(sectors)) {
            const type = sector < 9 ? 'row' : sector < 18 ? 'col' : sector < 27 ? 'box' : 'variant-sector';
            renderSectorFrames({ type, indices: [sector < 27 ? sector % 9 : sector] }, role);
          }
        };
        draw(activeStep.baseSectors, 'fish-primary-frame');
        draw(activeStep.coverSectors, 'fish-cover-frame');
        draw(activeStep.fishAlternateSectors, 'fish-alternate-frame');
      }
      if (highlights.isChain) renderChainOverlay(highlights.chain);
      for (const chain of highlights.symmetryPreview?.chains || []) renderChainOverlay(chain);
      for (const hydraChain of highlights.hydraChains || []) {
        if (hydraChain !== highlights.chain) renderChainOverlay(hydraChain);
      }
      if (highlights.isAlsDof) {
        if (highlights.alsDofRecord?.mode === 'hydra') renderHydraAlsDofOverlay(highlights.alsDofRecord);
        else renderAlsDofOverlay(highlights.alsDofRecord);
      }
      const uniquenessStrongLinks = activeStep?.uniquenessStrongLinks || [];
      const uniquenessRings = activeStep?.uniquenessRings || [];
      if (uniquenessRings.length) {
        for (const ring of uniquenessRings) renderChainOverlay(ring);
      } else {
        if (highlights.isStrongLink && !uniquenessStrongLinks.length) {
          renderStrongLinkOverlay(highlights.strongLink);
        }
        for (const link of uniquenessStrongLinks) renderStrongLinkOverlay(link);
      }
      if (activeStep?.uniquenessRccLinks?.length) {
        renderUniquenessRccLinks(activeStep.uniquenessRccLinks);
      }
    }

    return { render };
  }

  app.boardOverlayView = { create };
})(window);
