/* Clear stale search results after applying a move. */
(function installSearchResultReset(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function create({ state, elements }) {
    function clearAfterApply(preserveColouringMethod = null) {
      for (const key of [
        'pomReport', 'alsReport', 'alsLinkReport', 'alsDofReport', 'alsDofChainReport',
        'alsHydraReport', 'ahsHydraReport', 'alcHydraReport', 'selectedAlsHydraIndex',
        'selectedHydraFamily', 'ahsReport', 'ahsLinkReport', 'ahsDofReport', 'ahsDofChainReport',
        'alcXzReport', 'alcXyReport', 'alcChainReport', 'alcDofReport', 'mslsReport',
        'strongLinkReport', 'fishReport', 'boxLineReport', 'nakedSubsetReport',
        'hiddenSubsetReport', 'chainReport', 'alsSearchFamily', 'ahsSearchFamily',
        'selectedAlsId', 'selectedAhsId', 'selectedAlsDof', 'selectedAlsDofIndex',
        'selectedAhsDof', 'selectedAhsDofNetIndex', 'selectedAhsDofChainIndex',
        'selectedStrongLinkType', 'selectedStrongLinkIndex', 'selectedFishKey',
        'selectedNakedSubsetKey', 'selectedHiddenSubsetKey', 'selectedChainIndex',
        'selectedMslsIndex', 'selectedUniquenessIndex',
        'selectedUniquenessExtendedType1Index',
        'selectedUniquenessExtendedType2Index',
        'bugReports',
        'bugLiteReports',
        'reverseBugReports',
        'mugReports',
        'pugReports',
        'selectedUniquenessType2Index', 'selectedUniquenessType5Index', 'selectedUniquenessType',
        'selectedUniquenessType3Index', 'selectedUniquenessType4Index',
        'selectedUniquenessExtendedType4Index', 'selectedUniquenessExtendedType6Index',
        'selectedUniquenessExtendedType7Index', 'selectedUniquenessExtendedType8Index',
        'selectedUniquenessExtendedType9Index', 'selectedUniquenessType6Index',
        'selectedUniquenessType7Index', 'selectedUniquenessType8Index',
        'uniquenessDoubleGuardianReport', 'selectedUniquenessDoubleGuardianIndex',
        'selectedUniquenessType9Index',
        'selectedUniquenessType3Family',
      ]) state[key] = null;

      if (preserveColouringMethod !== 'simple') state.simpleColoringReport = null;
      if (preserveColouringMethod !== 'medusa') state.threeDMedusaReport = null;
      if (preserveColouringMethod !== 'medusaMulti') state.threeDMedusaMultiReport = null;
      if (preserveColouringMethod !== 'multi') state.multiColoringReport = null;
      if (preserveColouringMethod !== 'simple') state.selectedSimpleColoringIndex = null;
      if (preserveColouringMethod !== 'medusa') state.selectedThreeDMedusaIndex = null;
      if (preserveColouringMethod !== 'medusaMulti') state.selectedThreeDMedusaMultiIndex = null;
      if (preserveColouringMethod !== 'multi') state.selectedMultiColoringIndex = null;

      // Dedicated auxiliary result panes are reset with the same apply action.
      for (const [element, message] of [
        [elements.als, 'No dedicated ALS search has been run.'],
        [elements.ahs, 'No AHS search has been run.'],
        [elements.alc, 'No ALC search has been run.'],
        [elements.doubleGuardian, 'No Double Guardian search has been run.'],
        [elements.bug, 'No Bivalve Universal Grave search has been run.'],
        [elements.reverseBug, 'No Reverse-BUG search has been run.'],
        [elements.mug, 'No Multivalve Universal Grave search has been run.'],
        [elements.pug, 'No Permeable Universal Grave search has been run.'],
      ]) {
        if (!element) continue;
        element.textContent = message;
      }
    }

    return { clearAfterApply };
  }

  app.searchResultReset = { create };
})(window);
