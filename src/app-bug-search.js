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
    const atomText = item => '(' + item.digit + ')' + core.cellName(item.cell);
    function singleProof(record) {
      if (!record.resolvedSingles?.length) return '';
      const lines = ['Singles from the eliminations'];
      for (const single of record.resolvedSingles) {
        const peers = single.removed || [];
        lines.push(core.cellName(single.cell) + '=' + single.digit + (peers.length
          ? ' → ' + core.formatRemovals(peers) : ''));
      }
      return lines.join('\n');
    }
    function bugStructureProof(record) {
      const pairs = record.basePairs || [];
      const selected = new Map(pairs.map(item => [item.cell, item.digits]));
      const units = [...core.ROWS, ...core.COLS, ...core.BOXES];
      const lines = [record.name + ' proof', 'Uniqueness is required.',
        'Bivalve pairs ' + pairs.map(item => core.cellName(item.cell) + ' {' + item.digits.join('') + '}').join(', ') + '.'];
      for (const [index, unit] of units.entries()) {
        const entries = unit.filter(cell => selected.has(cell));
        if (!entries.length) continue;
        const counts = new Map();
        for (const cell of entries) for (const digit of selected.get(cell)) {
          if (!counts.has(digit)) counts.set(digit, []);
          counts.get(digit).push(cell);
        }
        const label = (index < 9 ? 'r' : index < 18 ? 'c' : 'b') + (index % 9 + 1);
        lines.push(label + ' ' + [...counts].sort((a, b) => a[0] - b[0])
          .map(([digit, cells]) => '(' + digit + ') ' + core.cellGroupName(cells)).join(' · '));
      }
      lines.push('Each listed digit occurs twice in each touched house.',
        'At least one non-BUG candidate must be true to avoid the interchangeable trade.',
        'Non-BUG candidates ' + (record.guardians || []).map(atomText).join(', ') + '.');
      for (const item of record.primaryEliminations || record.eliminations || []) {
        const target = { cell: item.cell, digit: item.digit };
        const conflicts = (record.guardians || []).filter(guardian => guardian.cell === target.cell
          ? guardian.digit !== target.digit : guardian.digit === target.digit
            && core.peersOf(target.cell).includes(guardian.cell));
        if (conflicts.length === record.guardians.length && conflicts.length) {
          lines.push(atomText(target) + ' conflicts with every non-BUG candidate.');
        }
      }
      lines.push('Result ' + core.formatRemovals(record.primaryEliminations || record.eliminations));
      return lines.join('\n');
    }
    function reverseProof(record) {
      const lines = [record.name + ' proof', 'Uniqueness is required.'];
      if (record.givenCells?.length) lines.push('Original givens ' + core.cellGroupName(record.givenCells) + '.');
      const primary = record.primaryEliminations || record.eliminations || [];
      if (primary.length) lines.push('Candidate tested ' + primary.map(atomText).join(', ') + '.');
      if (record.forcingAssignments?.length) {
        lines.push('Recorded propagation ' + record.forcingAssignments.map(atomText).join(' → ') + '.');
      }
      for (const link of [...(record.forcingLinks || []), ...(record.internalLinks || [])]) {
        lines.push('(' + link.digit + ') ' + core.cellGroupName(link.cells)
          + ' leaves ' + core.cellName(link.forcedCell) + '.');
      }
      if (record.lockedDigit && record.targetCells?.length) {
        lines.push('(' + record.lockedDigit + ') is restricted to ' + core.cellGroupName(record.targetCells) + '.');
      }
      if (record.fishCells?.length) lines.push('Restricted fish (' + record.fishDigit + ') '
        + core.cellGroupName(record.fishCells) + '.');
      if (record.guardCells?.length) lines.push('Guardians (' + record.guardDigit + ') '
        + core.cellGroupName(record.guardCells) + '.');
      if (record.forcingSectors?.length) lines.push('Restricted houses '
        + record.forcingSectors.map(index => (index < 9 ? 'r' : index < 18 ? 'c' : 'b')
          + (index % 9 + 1)).join(', ') + '.');
      if (record.fishAssignments?.length) lines.push('Fish values ' + record.fishAssignments.map(atomText).join(', ') + '.');
      if (record.alsRecords?.length) lines.push('ALS ' + record.alsRecords.map(als =>
        core.cellGroupName(als.alsAllCells) + ' {' + als.alsDigits.join('') + '}').join(' + ') + '.');
      if (record.rccDigits?.length) lines.push('RCC {' + record.rccDigits.join('') + '}.');
      const assignments = record.assignments || [];
      if (assignments.length) {
        lines.push('Selected values ' + assignments.map(atomText).join(', ') + '.');
        const selected = new Map(assignments.map(item => [item.cell, item.digit]));
        const units = [...core.ROWS, ...core.COLS, ...core.BOXES];
        const balance = units.flatMap((unit, index) => {
          const entries = unit.filter(cell => selected.has(cell));
          if (!entries.length) return [];
          const label = (index < 9 ? 'r' : index < 18 ? 'c' : 'b') + (index % 9 + 1);
          return [label + ' ' + entries.map(cell => core.cellName(cell) + '=' + selected.get(cell)).join(',')];
        });
        lines.push('Selected values by house', ...balance);
        if (record.digits?.length === 2) lines.push(
          'The selected digits occur equally in each touched house.',
          'The reverse construction is anchored by the original givens.');
      }
      lines.push('Result ' + core.formatRemovals(primary));
      return lines.join('\n');
    }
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
        // The selected route may prove only one of the report's eliminations.
        const proofRecord = { ...record, eliminations: record.primaryEliminations || record.eliminations };
        const result = app.uniquenessSearch.type9Step(proofRecord, state.candidates, core, proofIndex);
        const primaryEliminations = result.elim.items;
        const consequences = core.bugSingleConsequences(state.candidates, primaryEliminations);
        const selectedRecord = { ...proofRecord, primaryEliminations,
          eliminations: consequences.eliminations, resolvedSingles: consequences.singles };
        result.elim = { items: core.eliminationItems({ items: consequences.eliminations }, state.candidates) };
        if (record.tech === 'reverse-bug-type-9') result.desc += '\n' + reverseProof(selectedRecord);
        if (singleProof(selectedRecord)) result.desc += '\n' + singleProof(selectedRecord);
        return result;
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
            + ' => ' + core.formatRemovals(record.primaryEliminations || record.eliminations)
            + (singleProof(record) ? '\n' + singleProof(record) : ''),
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
        desc: reverseProof(record) + (singleProof(record) ? '\n' + singleProof(record) : ''),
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
      const bugBranchProof = record.forcingBranches?.length ? (() => {
        const formatAtom = item => '(' + item.digit + ')' + core.cellName(item.cell);
        const pairs = (record.basePairs || []).map(item =>
          core.cellName(item.cell) + ' {' + item.digits.join('') + '}').join(', ');
        const branchLines = record.forcingBranches.map(branch => {
          const forced = (branch.assignments || []).filter(item =>
            item.cell !== branch.guardian.cell || item.digit !== branch.guardian.digit);
          const tail = forced.slice(-4).map(formatAtom).join(' -> ');
          const trail = forced.length
            ? '; singles (' + forced.length + '): ' + (forced.length > 4 ? '… -> ' : '') + tail
            : '';
          if (!branch.contradiction) {
            return '- Assume ' + formatAtom(branch.guardian) + ' true: no contradiction under singles propagation'
              + trail + '.';
          }
          const failure = branch.failure || {};
          let reason = 'the assumption becomes inconsistent';
          if (failure.type === 'empty-cell') reason = core.cellName(failure.cell) + ' has no candidates';
          else if (failure.type === 'no-place') {
            const house = failure.unit < 9 ? 'r' + (failure.unit + 1)
              : failure.unit < 18 ? 'c' + (failure.unit - 8) : 'b' + (failure.unit - 17);
            reason = '(' + failure.digit + ') has no remaining position in ' + house;
          } else if (failure.type === 'assignment-conflict') {
            reason = core.cellName(failure.cell) + ' is forced to both '
              + failure.existing + ' and ' + failure.requested;
          } else if (failure.type === 'candidate-removed') {
            reason = formatAtom({ cell: failure.cell, digit: failure.digit }) + ' was already excluded';
          }
          return '- Assume ' + formatAtom(branch.guardian) + ' true: ' + reason + trail + '.';
        });
        const contradicted = new Map();
        for (const branch of record.forcingBranches.filter(item => item.contradiction)) {
          const key = branch.guardian.cell + ':' + branch.guardian.digit;
          const sources = contradicted.get(key) || [];
          sources.push(branch.guardian);
          contradicted.set(key, sources);
        }
        const commonBranchElims = new Set((record.forcingEliminations || []).map(item =>
          item.cell + ':' + item.digit));
        const eliminationLinks = (record.primaryEliminations || record.eliminations || []).map(item => {
          const key = item.cell + ':' + item.digit;
          const sources = contradicted.get(key) || [];
          const target = core.cellName(item.cell) + '<>' + item.digit;
          return sources.length
            ? '- Contradiction under ' + sources.map(formatAtom).join(' / ')
              + ' removes ' + target + '.'
            : commonBranchElims.has(key)
              ? '- Every viable guardian branch removes ' + target + '.'
            : '- The structural guardian check removes ' + target + '.';
        });
        return [
          displayName + ' uniqueness proof',
          'Assumption: the puzzle has a unique solution.',
          'Selected Bivalve pairs: ' + pairs + '.',
          'Pattern check: in every row, column, and box, each digit occurs either 0 or 2 times among these pairs.',
          'Guardians (candidates outside those pairs): ' + guardians + '.',
          'If every guardian were false, the selected pairs would form a BUG trade and allow an alternate solution. Therefore at least one guardian must be true.',
          'Check each guardian as true; propagate peer exclusions and resulting naked/hidden singles:',
          ...branchLines,
          'Contradictory guardian assumptions are eliminated; surviving assumptions are not eliminated by this check.',
          'How the failed branches produce the reported eliminations:',
          ...eliminationLinks,
          'Result: ' + core.formatRemovals(record.primaryEliminations || record.eliminations),
        ].join('\n');
      })() : null;
      return {
        tech: record.tech, name: displayName, structureName: displayName,
        desc: (bugBranchProof || (record.tech === 'bug-lite' && record.basePairs?.length ? bugStructureProof(record)
          : (displayName + ': ' + (grave ? '(' + record.digits.join('') + ') ' : 'Bivalve construct ')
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
          + ' => ' + core.formatRemovals(record.eliminations))))
          + (singleProof(record) ? '\n' + singleProof(record) : ''),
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
          const eliminations = new Map([...(existing.primaryEliminations || existing.eliminations),
            ...(record.primaryEliminations || record.eliminations)]
            .map(item => [item.cell + ':' + item.digit, item]));
          const primaryEliminations = [...eliminations.values()];
          if (existing.primaryEliminations || record.primaryEliminations) {
            const consequences = core.bugSingleConsequences(state.candidates, primaryEliminations);
            group.set(signature, { ...existing, primaryEliminations,
              eliminations: consequences.eliminations, resolvedSingles: consequences.singles });
          } else group.set(signature, { ...existing, eliminations: primaryEliminations });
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
          const recordStep = step(record, qiu ? -1 : 0);
          button.textContent = record.resolvedSingles?.length || record.tech === 'reverse-bug' || record.tech === 'reverse-bug-lite'
            || record.tech?.startsWith('reverse-bug-type-')
            ? name + ' · ' + core.cellGroupName(record.cells) + ' => '
              + core.formatRemovals(record.primaryEliminations || record.eliminations)
            : record.forcingBranches?.length
            ? name + ': ' + core.cellGroupName(record.cells) + '; '
              + record.forcingBranches.filter(branch => branch.contradiction).length + ' guardian contradictions, '
              + record.forcingBranches.filter(branch => !branch.contradiction).length + ' surviving branches => '
              + core.formatRemovals(record.eliminations)
            : proofs.length > 1
            ? name + ' · ' + core.cellGroupName(record.cells) + ' => ' + core.formatRemovals(record.eliminations)
            : recordStep.desc;
          button.title = recordStep.desc;
          if (qiu) button.setAttribute('aria-pressed', String(overviewSelected));
          button.addEventListener('click', () => select(record));
          folder.appendChild(button);
          if (record.resolvedSingles?.length || record.forcingBranches?.length || record.tech === 'bug-lite' || record.tech === 'reverse-bug'
            || record.tech === 'reverse-bug-lite' || record.tech?.startsWith('reverse-bug-type-')) {
            const proofDetails = document.createElement('details');
            proofDetails.className = 'bug-proof-details';
            const proofSummary = document.createElement('summary');
            proofSummary.textContent = record.forcingBranches?.length
              ? 'Guardian proof (' + record.forcingBranches.length + ' assumptions)'
              : record.tech === 'bug-lite' ? 'B.U.G.-Lite proof'
                : record.tech?.startsWith('reverse-bug') ? 'Reverse B.U.G. proof' : 'B.U.G. proof';
            const proofText = document.createElement('pre');
            proofText.textContent = recordStep.desc;
            proofDetails.append(proofSummary, proofText);
            folder.appendChild(proofDetails);
          }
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
