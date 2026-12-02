/* Automorphic identity search UI workflow. */
(function installToyAutomorphController(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function create({
    isBusy,
    getSelectedFamilies,
    familyLabels,
    getSource,
    usesSolution,
    hasGridInformation,
    searchInBackground,
    renderMiniLex,
    setBusy,
    isEpochActive,
    renderSearch,
    resultsEl,
    setStatus,
  }) {
    async function run() {
      if (isBusy()) return;
      const familyNames = getSelectedFamilies();
      if (!familyNames.length) {
        resultsEl.textContent = 'Select at least one symmetry family.';
        return;
      }
      const comparison = getSource();
      if (usesSolution() && !comparison.hasSolution) {
        resultsEl.textContent = 'No complete solution is available for this grid. Use the grid string or solve the puzzle first.';
        setStatus('Automorphic search needs a complete solution.', 'warn');
        return;
      }
      if (!hasGridInformation(comparison.source)) {
        resultsEl.textContent = 'There is no given, solved, or candidate information to compare.';
        setStatus('Automorphic search needs grid information.', 'warn');
        return;
      }
      const fullFamilySearch = familyNames.length === Object.keys(familyLabels).length;
      const epoch = setBusy(true);
      setStatus('Searching automorphisms in the background…');
      try {
        const { search, miniLex } = await searchInBackground({ comparison, familyNames, fullFamilySearch });
        if (!isEpochActive(epoch)) return;
        const current = getSource();
        if (current.mode !== comparison.mode || JSON.stringify(current.source) !== JSON.stringify(comparison.source)
          || JSON.stringify(getSelectedFamilies()) !== JSON.stringify(familyNames)) {
          setStatus('Automorphic search input changed. Run Search again.', 'warn');
          return;
        }
        if (!miniLex) throw new Error('Mini-lex canonicalization could not be built.');
        renderMiniLex(miniLex);
        const { matches, completeMatches, tested, total, namedTotal, classTotal, matchedFamilyCount, unclassifiedTotal } = search;
        renderSearch({
          mode: comparison.mode,
          tested,
          total,
          namedTotal,
          classTotal,
          matchedFamilyCount,
          unclassifiedTotal,
          fullFamilySearch,
          matches,
          completeMatches,
          familyNames,
          labels: familyLabels,
        });
        setStatus(
          total
            ? `Automorphic search found ${total} digit-renamed ${total === 1 ? 'identity' : 'identities'}.`
            : 'Automorphic search found no identities.',
          total ? 'ok' : 'warn',
        );
      } catch (error) {
        if (isEpochActive(epoch) && error?.name !== 'AbortError') {
          setStatus('Automorphic search failed: ' + error.message, 'warn');
        }
      } finally {
        setBusy(false, epoch);
      }
    }

    return { run };
  }

  app.toyAutomorphController = { create };
})(window);
