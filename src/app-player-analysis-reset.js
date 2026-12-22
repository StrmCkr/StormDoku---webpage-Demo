/* Clear solver reports and selections after a manual player edit. */
(function installPlayerAnalysisReset(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function create({ state, resetSelections, closeSolutionPanel, clearResultPanes }) {
    function reset() {
      state.cycle = 0;
      state.activeStep = null;
      state.lastRemoved = [];
      state.promotionQueue = [];
      state.logEntries = [];
      state.ratingReport = null;
      for (const key of [
        'pomReport', 'alsReport', 'alsLinkReport', 'alsDofReport', 'alsDofChainReport',
        'ahsReport', 'alcXzReport', 'alcXyReport', 'alcChainReport', 'alcDofReport',
        'ahsDofReport', 'ahsDofChainReport', 'ahsLinkReport', 'mslsReport',
        'strongLinkReport', 'simpleColoringReport', 'threeDMedusaReport',
        'threeDMedusaMultiReport', 'multiColoringReport', 'chromaticGraphReport',
        'chromaticAlsGraphReport', 'fishReport', 'boxLineReport', 'nakedSubsetReport',
        'hiddenSubsetReport', 'chainReport', 'alsSearchFamily', 'ahsSearchFamily',
        'alsHydraReport', 'ahsHydraReport', 'alcHydraReport', 'selectedAlsHydraIndex',
        'selectedHydraFamily',
        'selectedUniquenessExtendedType1Index',
        'selectedUniquenessExtendedType2Index',
        'bugReports',
        'bugLiteReports',
        'reverseBugReports',
        'mugReports',
        'pugReports',
        'selectedUniquenessExtendedType4Index', 'selectedUniquenessExtendedType6Index',
        'selectedUniquenessExtendedType7Index', 'selectedUniquenessExtendedType8Index',
        'selectedUniquenessExtendedType9Index',
      ]) state[key] = null;
      resetSelections();
      clearResultPanes?.();
      closeSolutionPanel();
    }

    return { reset };
  }

  app.playerAnalysisReset = { create };
})(window);
