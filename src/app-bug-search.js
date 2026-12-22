(function installBugSearch(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};
  function create({ elements, state, actions, core, reverse = false, mug = false, pug = false, avoidable = false, qiu = false, lite = false }) {
    const grave = mug || pug;
    const title = qiu ? "Qiu's Deadly Pattern" : avoidable ? 'Avoidable Bivalve Universal Grave' : pug ? 'Permeable Universal Grave' : mug ? 'Multivalve Universal Grave'
      : reverse ? 'Reverse-BUG' : lite ? 'BUG-Lite' : 'Bivalve Universal Grave';
    const gridKey = () => JSON.stringify(qiu ? [state.candidates, state.grid] : avoidable
      ? [state.candidates, state.grid, state.originalGivens]
      : reverse
        ? [state.candidates, state.originalGivens, state.fixedGrid] : state.candidates);
    let renderedReports;
    let renderedGridKey;
    let renderedProof;
    const isType9 = record => /^(?:bug|reverse-bug|mug|pug)-type-9$/.test(record.tech);
    const qiuBranches = record => record.fourCellQiu ? record.branches || [] : [];
    function qiuBranchText(record, branch) {
      const assumption = core.cellName(branch.seat) + '=' + record.forkDigit;
      if (branch.stateTransition) return assumption + ' · {' + record.digits.join('') + '} Qiu trade';
      const locks = branch.witnesses.map(witness =>
        '{' + witness.digits.join('') + '} at ' + core.cellGroupName(witness.cells));
      return assumption + ' · ' + [...new Set(locks)].join(' and ');
    }
    function qiuStep(record, proofIndex) {
      const branch = qiuBranches(record)[proofIndex];
      const highlights = record.highlights || {};
      const witnesses = branch?.witnesses || [];
      const vertices = [...new Set(branch
        ? [branch.seat, ...(branch.stateTransition
          ? [...(highlights.base || []), ...(highlights.support || [])]
          : witnesses.flatMap(witness => witness.cells))]
        : [...(highlights.base || []), ...(highlights.support || []), ...(highlights.companions || []),
          ...(record.assumption ? [record.assumption.cell] : [])])];
      const digits = branch && !branch.stateTransition
        ? [...new Set(witnesses.flatMap(witness => witness.digits))] : record.digits || [];
      const assumptionAtoms = branch ? [branch.seat + ':' + record.forkDigit] : [];
      const cells = vertices.length ? vertices : record.cells;
      return {
        tech: record.tech, name: record.name, structureName: record.name,
        desc: record.name + ': ' + (record.proof || core.cellGroupName(cells))
          + ' => ' + core.formatRemovals(record.eliminations),
        elim: { items: core.eliminationItems({ items: record.eliminations }, state.candidates) },
        at: cells, vertices: cells, digits,
        uniquenessForcingOnAtoms: assumptionAtoms,
        qiuRecord: record, qiuProofIndex: branch ? proofIndex : null,
      };
    }
    function step(record, proofIndex = 0) {
      // Older worker records used the rejected label "pattern". Keep the
      // visible report vocabulary stable even when one of those records is
      // returned from a cached worker/session.
      const displayName = qiu ? record.name : String(record.name || '').replace(/\bpattern\b/gi, 'construct');
      if (qiu) return qiuStep(record, proofIndex);
      if (isType9(record)) {
        return app.uniquenessSearch.type9Step(record, state.candidates, core, proofIndex);
      }
      if (record.forcingPlacements && !record.guardianPair) {
        const proof = app.uniquenessSearch.type8ForcingProof(record, core);
        const guardians = record.guardianAtoms.map(item => '(' + item.digit + ')' + core.cellName(item.cell));
        const givens = record.givenCells?.length ? '; original givens ' + core.cellGroupName(record.givenCells) : '';
        const trade = (record.forcingAssignments || []).filter(item => item.digit !== record.externalDigit);
        return {
          tech: record.tech, name: displayName, structureName: displayName,
          desc: displayName + ': (' + record.digits.join('') + ') ' + core.cellGroupName(record.cells)
            + givens + '; guardians ' + guardians.join(', ') + '; ' + proof.text
            + (trade.length ? '; trade ' + trade.map(item => '(' + item.digit + ')' + core.cellName(item.cell)).join(', ') : '')
            + ' => ' + core.formatRemovals(record.eliminations),
          elim: { items: core.eliminationItems({ items: record.eliminations }, state.candidates) },
          at: [...new Set([...record.cells, ...proof.cells])], vertices: record.cells, digits: record.digits,
          uniquenessStrongLinks: proof.strong, uniquenessRccLinks: proof.weak,
          uniquenessForcingOnAtoms: proof.onAtoms.concat(trade.map(item => item.cell + ':' + item.digit)),
          uniquenessForcingOffAtoms: proof.offAtoms,
        };
      }
      if (record.tech === 'reverse-bug' || record.tech === 'reverse-bug-lite'
        || record.tech?.startsWith('reverse-bug-type-')) return {
        tech: record.tech, name: displayName, structureName: displayName,
        desc: displayName + ': (' + record.digits.join('') + ') ' + core.cellGroupName(record.cells)
          + '; original givens ' + core.cellGroupName(record.givenCells)
          + (record.lockedDigit ? '; (' + record.lockedDigit + ') locked in '
            + (record.targetUnit < 9 ? 'r' : record.targetUnit < 18 ? 'c' : 'b')
            + (record.targetUnit % 9 + 1) + ' at ' + core.cellGroupName(record.targetCells) : '')
          + (record.fishCells?.length ? '; restricted fish (' + record.fishDigit + ') '
            + core.cellGroupName(record.fishCells) : '')
          + (record.internalLinks?.length ? '; internal links ' + record.internalLinks.map(link =>
            '(' + link.digit + ')' + core.cellGroupName(link.cells) + ' forces ' + core.cellName(link.forcedCell)).join(', ') : '')
          + (record.guardCells?.length ? '; guardians off (' + record.guardDigit + ') '
            + core.cellGroupName(record.guardCells) : '')
          + (record.alsRecords?.length ? '; ALS {' + record.alsRecords.map(als =>
            core.cellGroupName(als.alsAllCells) + ' {' + als.alsDigits.join('') + '}').join(' + ') + '}' : '')
          + (record.rccDigits?.length ? '; RCC {' + record.rccDigits.join('') + '}' : '')
          + (record.forcingAssignments?.length ? '; assuming ' + record.forcingAssignments
            .map(item => '(' + item.digit + ')' + core.cellName(item.cell)).join(' -> ') : '')
          + ' => ' + core.formatRemovals(record.eliminations),
        elim: { items: core.eliminationItems({ items: record.eliminations }, state.candidates) },
        at: [...new Set([...record.cells, ...(record.fishCells || []), ...(record.guardCells || []),
          ...(record.alsRecords || []).flatMap(als => als.alsAllCells)])],
        vertices: record.cells, digits: record.digits, alsRecords: record.alsRecords,
        externalGuardAtoms: (record.guardCells || []).map(cell => cell + ':' + record.guardDigit)
          .concat((record.forcingAssignments || []).map(item => item.cell + ':' + item.digit)),
      };
      const guardians = record.guardianPair
        ? record.guardianCells.map(cell => '(' + record.breakerDigit + ')' + core.cellName(cell)).join(' or ')
        : record.guardians.map(({ cell, digit }) => '(' + digit + ')' + core.cellName(cell)).join(', ');
      const alsRecords = record.alsRecords?.map(als => ({
        ...als, alsAllCells: [...als.alsAllCells], alsDigits: [...als.alsDigits],
      }));
      const avoidableFloor = record.avoidable
        ? (record.floor || record.proof?.floor || []) : [];
      const avoidablePairs = record.avoidable
        ? (record.restoredPairs || record.proof?.restoredPairs || []) : [];
      const avoidableProof = record.avoidable && avoidableFloor.length
        ? '; restored floor ' + core.cellGroupName(avoidableFloor)
          + (avoidablePairs.length ? '; restored Bivalves ' + avoidablePairs.map(item =>
            core.cellName(item.cell) + ' {' + item.pair.join('') + '}').join(', ') : '')
        : '';
      return {
        tech: record.tech, name: displayName, structureName: displayName,
        desc: displayName + ': ' + (grave ? '(' + record.digits.join('') + ') ' : 'Bivalve construct ')
          + core.cellGroupName(record.cells)
          + (grave || record.guardianPair ? '; guardians ' : '; non-BUG candidates ') + guardians
          + (record.sectorLocks?.length ? '; locked ' + record.sectorLocks.map(({ sector, digit }) =>
            '(' + digit + ')' + (sector < 9 ? 'r' : sector < 18 ? 'c' : 'b') + (sector % 9 + 1)).join(', ') : '')
          + (grave && record.fishCells?.length ? '; restricted fish (' + record.fishDigit + ') '
            + core.cellGroupName(record.fishCells) : '')
          + (grave && record.internalLinks?.length ? '; internal links ' + record.internalLinks.map(link =>
            '(' + link.digit + ')' + core.cellGroupName(link.cells) + ' forces ' + core.cellName(link.forcedCell)).join(', ') : '')
          + (alsRecords?.length ? '; ALS {' + alsRecords.map(als =>
            core.cellGroupName(als.alsAllCells) + ' {' + als.alsDigits.join('') + '}').join(' + ') + '}' : '')
          + (record.rccDigits?.length ? '; RCC {' + record.rccDigits.join('') + '}' : '')
          + avoidableProof
          + ' => ' + core.formatRemovals(record.eliminations),
        elim: { items: core.eliminationItems({ items: record.eliminations }, state.candidates) },
        at: [...new Set([...record.cells, ...avoidableFloor, ...(record.guardianCells || []), ...(alsRecords || []).flatMap(als => als.alsAllCells)])], vertices: record.cells,
        alsRecords,
        digits: [],
        externalGuardAtoms: record.guardianPair
          ? record.guardianCells.map(cell => cell + ':' + record.breakerDigit)
          : record.guardians.map(item => item.cell + ':' + item.digit),
      };
    }
    function select(record, proofIndex = qiu ? -1 : 0) {
      state.activeStep = step(record, proofIndex);
      actions.renderBoard();
      if (qiu || isType9(record)) render();
      actions.openReportPanel(elements.results);
      actions.focusMap();
      actions.setStatus(record.name + ' selected.', 'ok');
    }
    function render() {
      const key = gridKey();
      const active = state.activeStep;
      const selectedProof = qiu && active?.qiuRecord ? active
        : active?.type9ProofIndex != null && isType9(active) ? active : null;
      const sameReports = renderedReports === state.reports && renderedGridKey === key;
      if (sameReports && renderedProof === selectedProof) return;
      const expandedFolders = new Set(sameReports && !grave && !qiu
        ? Array.from(elements.results.children).filter(folder => folder.open)
          .map(folder => folder.firstElementChild?.textContent)
        : []);
      renderedReports = state.reports;
      renderedGridKey = key;
      renderedProof = selectedProof;
      elements.results.textContent = '';
      const reports = Object.values(state.reports || {}).filter(report => report.gridKey === key);
      if (!reports.length) {
        elements.results.textContent = 'No ' + title + ' search has been run.';
        return;
      }
      if (reports.some(report => report.unsupportedVariants?.length)) {
        elements.results.textContent = title + ' is unavailable with the selected variants.';
        return;
      }
      if (!reports.some(report => report.results.length)) {
        elements.results.textContent = 'No ' + title + ' eliminations found.';
        return;
      }
      const groups = new Map();
      for (const record of reports.flatMap(report => report.results)) {
        const displayName = qiu ? record.name : String(record.name || '').replace(/\bpattern\b/gi, 'construct');
        const group = groups.get(displayName) || new Map();
        const signature = JSON.stringify([
          (record.basePairs || record.assignments || []).map(item =>
            [item.cell, item.digits || item.digit]),
          record.cells,
          record.forcingPlacements ? [record.externalDigit, record.externalCells || [record.externalCell]] : null,
          grave ? [record.fishDigit, record.fishCells] : null,
          (record.alsRecords || []).map(als =>
            [als.alsAllCells, als.alsDigits]).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
          record.avoidable ? [record.floor, record.restoredPairs] : null,
          isType9(record) ? [record.guardianGroups, record.witnesses,
            record.ringPathOptions || record.ringPaths, record.eliminations] : null,
          qiu ? [record.proof, record.eliminations] : null,
        ]);
        const existing = group.get(signature);
        if (qiu || isType9(record)) {
          group.set(signature, existing || record);
        } else if (existing) {
          const eliminations = new Map([...existing.eliminations, ...record.eliminations]
            .map(item => [item.cell + ':' + item.digit, item]));
          group.set(signature, { ...existing, eliminations: [...eliminations.values()] });
        } else group.set(signature, { ...record, name: displayName });
        groups.set(displayName, group);
      }
      for (const [name, records] of groups) {
        const folder = document.createElement('details');
        folder.className = 'chain-subcategory';
        const summary = document.createElement('summary');
        summary.textContent = name + ' · ' + records.size + ' results';
        folder.open = expandedFolders.has(summary.textContent);
        folder.appendChild(summary);
        for (const record of records.values()) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'chain-result';
          const proofs = isType9(record) ? app.uniquenessSearch.type9Proofs(record) : [];
          const selected = qiu ? selectedProof?.qiuRecord === record : selectedProof?.uniquenessRecord === record;
          const overviewSelected = selected && (!qiu || selectedProof.qiuProofIndex === null);
          button.classList.toggle('selected', overviewSelected);
          button.textContent = proofs.length > 1
            ? name + ' · ' + core.cellGroupName(record.cells) + ' => ' + core.formatRemovals(record.eliminations)
            : step(record, qiu ? -1 : 0).desc;
          if (qiu) button.setAttribute('aria-pressed', String(overviewSelected));
          button.addEventListener('click', () => select(record));
          folder.appendChild(button);
          if (selected && qiu && qiuBranches(record).length) {
            const choices = document.createElement('ul');
            choices.className = 'chain-list';
            for (const [index, branch] of qiuBranches(record).entries()) {
              const choice = document.createElement('li');
              const route = document.createElement('button');
              route.type = 'button';
              route.className = 'chain-result';
              route.classList.toggle('selected', selectedProof.qiuProofIndex === index);
              route.setAttribute('aria-pressed', String(selectedProof.qiuProofIndex === index));
              route.textContent = qiuBranchText(record, branch);
              route.addEventListener('click', () => select(record, index));
              choice.appendChild(route);
              choices.appendChild(choice);
            }
            folder.appendChild(choices);
          } else if (selected && !qiu) app.uniquenessSearch.appendType9ProofOptions(folder, record, state.candidates,
            core, selectedProof.type9ProofIndex, index => select(record, index));
        }
        elements.results.appendChild(folder);
      }
    }
    function run(event, type = null) {
      event.preventDefault();
      event.stopPropagation();
      const avoidableType = type === '2,5' ? '2.1,5.1' : type?.startsWith('3') ? '3.1' : type ? type.split('-')[0] + '.1' : '';
      const label = type ? (avoidable ? 'Avoidable B.U.G Type ' : pug ? 'PUG Type ' : mug ? 'MUG Type ' : reverse ? 'Reverse-BUG Type ' : lite ? 'BUG-Lite Type ' : 'B.U.G Type ') + (avoidable ? avoidableType : type.split('-')[0])
        + (type === '3' ? ' - ALS' : type.startsWith('3-') ? ' - ALS-' + (type === '3-chain' ? 'Chain' : type.slice(2).toUpperCase()) : '') : null;
      const name = qiu ? title + (type ? ' · ' + (core.qiuDeadlyPatternForms?.[type]?.label || type) : '') : label || title;
      const key = gridKey();
      const candidateGrid = state.candidates.map(values => [...values]);
      const originalGivens = reverse ? [...state.originalGivens] : undefined;
      const fixedGrid = reverse ? [...state.fixedGrid] : undefined;
      state.activeStep = null;
      actions.renderBoard();
      const token = actions.setBusy(true);
      actions.setStatus('Searching ' + name + '...');
      actions.scheduleSearch(async () => {
        try {
          const reports = { ...state.reports };
          const searches = qiu ? [[type || '3-digit', name]] : avoidable ? [[type || null, name]] : grave ? [[(pug ? 'pug-type-' : 'mug-type-') + (type || '1'), name]] : reverse
            ? (type ? [['reverse-type-' + type, label]]
              : [['reverse', 'Reverse-BUG'], ['reverse-lite', 'Reverse-BUG-Lite']])
            : lite ? (type ? [['type-' + type, label]] : [['lite', 'B.U.G.-Lite']])
            : type ? [['type-' + type, label]]
            : [['1', 'B.U.G +1'], ['n', 'B.U.G +n']];
          for (const [mode, label] of searches) {
            const report = await actions.runSearchWorker(qiu ? 'qiu-deadly-pattern-' + mode : avoidable ? 'avoidable-bug' : grave ? mode : reverse
              ? mode.startsWith('reverse-type-') ? 'reverse-bug-type-' + type
                : mode === 'reverse-lite' ? 'reverse-bug-lite' : 'reverse-bug' : 'bug-' + mode, {
              candidateGrid, grid: state.grid, givens: state.originalGivens, originalGivens, fixedGrid,
              avoidableType: avoidable ? mode : undefined,
              bugScope: !qiu && !avoidable && !grave && !reverse ? (lite ? 'lite' : 'full') : undefined,
              maxN: Math.max(1, Math.min(100, Number(document.getElementById('bugMaxN')?.value) || 14)),
              maxStates: qiu ? 250000 : 16000,
            });
            if (gridKey() !== key) return;
            const scoped = !qiu && !avoidable && !grave && !reverse
              ? { ...report, results: (report.results || []).filter(record => lite
                ? record.tech === 'bug-lite' || record.isLite === true
                : record.tech !== 'bug-lite' && record.isLite !== true) }
              : report;
            reports[mode] = { ...scoped, name: label, gridKey: key };
          }
          state.reports = reports;
          render();
          const first = searches.flatMap(([mode]) => reports[mode].results)[0];
          if (first) select(first);
          else {
            actions.openReportPanel(elements.results);
            actions.setStatus(name + ' found no eliminations.', 'warn');
          }
        } catch (error) {
          if (!actions.isSearchCancelled(error)) actions.setStatus('Could not search ' + name + ': ' + error.message, 'warn');
        } finally {
          actions.setBusy(false, token);
        }
      }, 0);
    }
    if (!qiu) elements.button.addEventListener('click', run);
    if (qiu) {
      for (const button of document.querySelectorAll('[data-qiu-type]')) {
        button.addEventListener('click', event => run(event, button.dataset.qiuType));
      }
    } else if (avoidable) {
      for (const button of document.querySelectorAll('[data-avoidable-bug-type]')) {
        button.addEventListener('click', event => run(event, button.dataset.avoidableBugType));
      }
    } else if (grave) {
      const attribute = pug ? 'data-pug-type' : 'data-mug-type';
      for (const button of document.querySelectorAll('[' + attribute + ']')) {
        button.addEventListener('click', event => run(event, button.getAttribute(attribute)));
      }
    } else if (reverse) {
      for (const button of document.querySelectorAll('[data-reverse-bug-type]')) {
        button.addEventListener('click', event => run(event, button.dataset.reverseBugType));
      }
    } else if (lite) {
      for (const button of document.querySelectorAll('[data-bug-lite-type]')) {
        button.addEventListener('click', event => run(event, button.dataset.bugLiteType));
      }
    } else {
      for (const button of document.querySelectorAll('[data-bug-type]')) {
        button.addEventListener('click', event => run(event, button.dataset.bugType));
      }
    }
    const prefix = qiu ? 'qiu' : avoidable ? 'avoidableBug' : pug ? 'pug' : mug ? 'mug' : reverse ? 'reverseBug' : lite ? 'bugLite' : 'bug';
    const toggle = document.getElementById(prefix + 'Type3Toggle');
    const menu = document.getElementById(prefix + 'Type3Menu');
    toggle?.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      menu.hidden = !menu.hidden;
      toggle.setAttribute('aria-expanded', String(!menu.hidden));
    });
    return { render };
  }
  app.bugSearch = { create };
})(window);
