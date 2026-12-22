/* Independent completion check for proposed candidate eliminations. */
(function installEliminationVerifier(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function create({ core, state }) {
    function verify(items) {
      const proposed = (items || []).filter(item =>
        Number.isInteger(item?.cell) && Number.isInteger(item?.digit));
      if (!proposed.length) return { ok: true, checked: 0 };
      const sourceCandidates = state.originalCandidates;
      if (!state.solution || (!sourceCandidates && !state.puzzle?.some(Boolean))) {
        return { ok: true, checked: 0, skipped: true };
      }

      const seen = new Set();
      for (const item of proposed) {
        const key = `${item.cell}:${item.digit}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (!(state.cand[item.cell] || []).includes(item.digit)) {
          return { ok: false, errors: [`${core.cellName(item.cell)}<>${item.digit} is no longer a candidate.`] };
        }

        const forced = [...state.puzzle];
        if (forced[item.cell] && forced[item.cell] !== item.digit) {
          return { ok: false, errors: [`${core.cellName(item.cell)} is already fixed.`] };
        }
        forced[item.cell] = item.digit;
        // Pencilmark puzzles have constraints beyond the fixed values. Check
        // against the imported/generated marks, independently of later edits.
        const restricted = sourceCandidates?.map((values, cell) =>
          cell === item.cell ? values.filter(digit => digit === item.digit) : [...values]);
        const result = restricted
          ? core.solveSukaku(restricted, state.puzzle, 1, { timeoutMs: 30000 })
          : null;
        if (result?.timedOut) {
          return { ok: false, errors: ['Pencilmark verification timed out.'] };
        }
        const completions = result ? result.count : typeof core.countSolutionsDlx === 'function'
          ? core.countSolutionsDlx(forced, 1)
          : core.solveDlx(forced, 1).count;
        if (completions > 0) {
          return {
            ok: false,
            errors: [`${core.cellName(item.cell)}=${item.digit} still permits a completion.`],
            rejected: item,
          };
        }
      }
      return { ok: true, checked: seen.size };
    }

    return { verify };
  }

  app.eliminationVerifier = { create };
})(window);
