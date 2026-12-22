/* Puzzle input parsing, uniqueness checks, and candidate-grid installation. */
(function installPuzzleLoader(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function create({ core, state, elements, actions }) {
    function confirmKeep(message) {
      const { warningDialog, warningText } = elements;
      warningText.textContent = `${message} Keep the grid for inspection or discard it to keep your current board.`;
      warningDialog.returnValue = 'discard';
      return new Promise(resolve => {
        warningDialog.showModal();
        warningDialog.addEventListener('close', () => resolve(warningDialog.returnValue === 'keep'), { once: true });
      });
    }

    function load({ fromLink = false, exampleCandidates } = {}) {
      if (elements.warningDialog.open) return;
      actions.syncVariantSettingsFromControls();
      core.configureVariants(actions.getVariantSettings());
      actions.cancelActiveSearches('Search cancelled by puzzle reload.');
      const input = elements.input.value;
      const grid = core.decode(input);
      const parsed729 = grid ? null : core.parse729Data(input);
      if (!grid && !parsed729) {
        actions.setStatus('Enter an 81-character puzzle string, 729 candidate bits, or candidate-grid text.', 'warn');
        return;
      }
      if (parsed729 && !parsed729.valid) {
        actions.setStatus('The 729 data contains conflicting space-proven givens.', 'warn');
        return;
      }

      const loadedGrid = parsed729 ? parsed729.grid : grid;
      const loadToken = ++state.generationToken;
      const searchToken = actions.setBusy(true);
      actions.setStatus('Checking puzzle uniqueness...');

      actions.scheduleSearch(async () => {
        try {
          // Use Sukaku solving only when the loaded input actually supplies
          // candidate restrictions. The persistent toggle must not turn a
          // later ordinary puzzle load into a pencilmark-restricted search.
          const isSukakuInput = parsed729 !== null
            && actions.getVariantSettings().sukaku === true;
          const sukakuMarks = isSukakuInput
            ? parsed729.candidates.map((values, cell) => loadedGrid[cell] ? [loadedGrid[cell]] : values)
            : null;
          const solutionCheck = isSukakuInput
            ? await actions.runCoreSearch('solveSukaku', sukakuMarks, loadedGrid, 2, { timeoutMs: 30000 })
            : await actions.runCoreSearch('solveDlx', loadedGrid, 2);
          if (loadToken !== state.generationToken) return;
          if (solutionCheck.timedOut) {
            actions.setStatus(isSukakuInput
              ? 'Sukaku uniqueness check timed out. The number of solutions is unknown.'
              : 'Puzzle uniqueness check timed out. The number of solutions is unknown.', 'warn');
            return;
          }
          if (solutionCheck.count !== 1) {
            const warning = solutionCheck.count === 0
              ? 'This grid contains errors and has no solution under the active rules.'
              : 'This grid has multiple solutions under the active rules.';
            if (!fromLink) {
              actions.setBusy(false, searchToken);
              const keep = await confirmKeep(warning);
              if (loadToken !== state.generationToken) return;
              if (!keep) {
                actions.setStatus('Grid discarded. Current board kept.', 'warn');
                return;
              }
            }
            installGrid(loadedGrid, null, parsed729?.candidates || null);
            actions.hideSolution();
            actions.resetCandidates('Loaded grid for inspection.', parsed729?.candidates || null);
            actions.setStatus(`Loaded grid for inspection. ${warning}`, 'warn');
            return;
          }

          let savedCandidates = null;
          if (grid && exampleCandidates) {
            const marks = exampleCandidates.trim().split(/\s+/);
            const legal = core.allCandidates(grid);
            if (marks.length !== 81 || !marks.every((text, cell) => grid[cell] ? text === '0'
              : /^[1-9]+$/.test(text) && [...text].every(digit => legal[cell].includes(Number(digit)))
                && text.includes(String(solutionCheck.solution[cell])))) {
              actions.setStatus('Saved example pencilmarks do not fit the givens.', 'warn');
              return;
            }
            savedCandidates = marks.map((text, cell) => grid[cell] ? [] : [...new Set([...text].map(Number))]);
          }
          installGrid(loadedGrid, solutionCheck.solution, parsed729?.candidates || savedCandidates);
          actions.hideSolution();
          actions.resetCandidates(
            parsed729
              ? `Loaded unique 729 candidate data and preserved ${parsed729.givenCells.length} space-proven givens.`
              : savedCandidates ? 'Loaded unique example with saved pencilmarks.'
                : 'Loaded unique puzzle and rebuilt candidates.',
            parsed729?.candidates || savedCandidates,
          );
        } catch (error) {
          if (actions.isSearchCancelled(error)) return;
          actions.setStatus('Could not check that puzzle.', 'warn');
        } finally {
          actions.setBusy(false, searchToken);
        }
      }, 20);
    }

    function installGrid(grid, solution, candidates = null) {
      state.puzzle = grid;
      state.originalPuzzle = [...grid];
      elements.input.value = core.encode(state.originalPuzzle);
      state.solution = solution;
      state.originalCandidates = candidates ? core.cloneCandidates(candidates) : null;
    }

    return { load };
  }

  app.puzzleLoader = { create };
})(window);
