/* Apply the currently highlighted move when it remains applicable. */
(function installHighlightedMoveActions(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function create({
    getHighlightedMoveStep,
    getBoardComplete,
    getPromotionQueue,
    getCandidates,
    getVariantSettings,
    setStatus,
    snapshotState,
    applyCycleChoice,
    clearSearchResultsAfterApply,
    render,
    getHighlightedEurekaText,
    getLogEntries,
    renderActionButtons,
  }) {
    function applyDisabledReason(step) {
      if (!step) return 'Select a proof result to apply it.';
      if (step.rectangleApplicable === false) return 'This rectangle proof no longer matches the current pencilmarks. Run its search again.';
      if (step.proofCandidateGrid && JSON.stringify(step.proofCandidateGrid) !== JSON.stringify(getCandidates())) {
        return 'This chain proof belongs to earlier pencilmarks. Run its search again.';
      }
      if (step.proofVariantSettings && JSON.stringify(step.proofVariantSettings) !== JSON.stringify(getVariantSettings?.())) {
        return 'The puzzle variants changed. Run this chain search again.';
      }
      if (getBoardComplete()) return 'The grid is already complete.';
      if (step.tech === 'last-man-standing') return getPromotionQueue().length
        ? 'Resolve the pending promotion before applying another move.' : '';
      const candidates = getCandidates();
      if ((step.symmetryApplicable || step.exocetApplicable) && step.placements?.some(item => candidates[item.cell]?.length === 1
        && candidates[item.cell][0] === item.digit
        && !getPromotionQueue().some(queued => queued.cell === item.cell && queued.digit === item.digit))) return '';
      if ((step.elim?.items || []).some(item =>
        (candidates[item.cell] || []).includes(item.digit))) return '';
      return 'No listed elimination remains on the live candidate grid.';
    }

    function canApply(step) {
      return !applyDisabledReason(step);
    }

    function applyHighlightedMove() {
      const step = getHighlightedMoveStep();
      if (!canApply(step)) {
        setStatus('No applicable highlighted move.', 'warn');
        return false;
      }

      const before = snapshotState();
      if (!applyCycleChoice(before, [], { step })) {
        renderSolutionActions();
        return false;
      }
      clearSearchResultsAfterApply(step?.tech === 'colouring' ? step.colouringMethod : null);
      render();
      return true;
    }

    function renderSolutionActions() {
      renderActionButtons({
        hasHighlightedMove: !!getHighlightedEurekaText(),
        hasLogEntries: getLogEntries().length > 0,
        canApply: canApply(getHighlightedMoveStep()),
        applyDisabledReason: applyDisabledReason(getHighlightedMoveStep()),
      });
    }

    return { canApply, applyDisabledReason, applyHighlightedMove, renderSolutionActions };
  }

  app.highlightedMoveActions = { create };
})(window);
