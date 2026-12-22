/* StormDoku fish build orchestration. */
(function installFishBuild(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function create(context) {
    const { elements, state, actions } = context;
    return function runFishBuild(searchMode = 'standard') {
      const name = { standard: 'n × (n+k)', confined: 'Confined n × (n+k)' }[searchMode];
      const searchToken = actions.setBusy(true);
      actions.setStatus(`Searching ${name}...`);

      actions.scheduleSearch(async () => {
        try {
          state.fishReport = await actions.runSearchWorker('fish', {
            candidateGrid: state.cand,
            fixedGrid: state.puzzle,
            options: { ...actions.currentPomFishOptions(), searchMode },
          });
          state.selectedFishCategory = null;
          state.selectedFishSize = null;
          state.selectedFishKey = null;
          actions.renderFishReport();
          actions.openReportPanel(elements.results);
          actions.setStatus(
            `${name} search complete. ` + state.fishReport.length
              + ' reports. Grid and solving history unchanged.',
            state.fishReport.length ? 'ok' : 'warn',
          );
        } catch (error) {
          if (actions.isSearchCancelled(error)) return;
          state.fishReport = null;
          state.selectedFishCategory = null;
          actions.renderFishReport();
          actions.setStatus(`Could not search ${name}.`, 'warn');
        } finally {
          actions.setBusy(false, searchToken);
        }
      }, 20);
    };
  }

  app.fishBuild = { create };
})(window);
