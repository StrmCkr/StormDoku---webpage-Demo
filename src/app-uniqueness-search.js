/* Standalone Unique Rectangle searches and result selection. */
(function installUniquenessSearch(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function routeChoices(routes) {
    const first = routes.map(paths => paths[0]);
    return [first, ...routes.flatMap((paths, index) => paths.slice(1).map(path =>
      first.map((initial, slot) => slot === index ? path : initial)))];
  }

  function type9Proofs(record) {
    if (record.ring && record.ringPathOptions?.length) {
      const firstSideCount = record.ringPathOptions[0].length;
      return routeChoices(record.ringPathOptions.flat()).map(paths => ({
        ringPaths: [paths.slice(0, firstSideCount), paths.slice(firstSideCount)],
      }));
    }
    if (!record.externalForcing) return [];
    return record.witnesses.flatMap(witness => {
      const byGuardian = new Map();
      for (const path of witness.paths) {
        const { cell, digit } = path[path.length - 1];
        const key = cell + ':' + digit;
        if (!byGuardian.has(key)) byGuardian.set(key, []);
        byGuardian.get(key).push(path);
      }
      const routes = [...byGuardian.values()];
      if (!routes.length) return [];
      return routeChoices(routes).map(paths => ({
        ...witness, paths,
      }));
    });
  }

  function appendType9ProofOptions(container, record, candidates, core, selectedIndex, onSelect) {
    const proofs = type9Proofs(record);
    if (proofs.length < 2) return;
    const choices = document.createElement('ul');
    choices.className = 'chain-list';
    for (const [proofIndex] of proofs.entries()) {
      const choice = document.createElement('li');
      const route = document.createElement('button');
      route.type = 'button';
      route.className = 'chain-result';
      const selected = selectedIndex === proofIndex;
      route.classList.toggle('selected', selected);
      route.setAttribute('aria-pressed', String(selected));
      route.textContent = type9Step(record, candidates, core, proofIndex).desc;
      route.addEventListener('click', () => onSelect(proofIndex));
      choice.appendChild(route);
      choices.appendChild(choice);
    }
    container.appendChild(choices);
  }

  function type9Step(record, candidates, core, proofIndex = 0) {
    const originalRecord = record;
    const proof = type9Proofs(record)[proofIndex];
    if (proof?.ringPaths) record = { ...record, ringPaths: proof.ringPaths };
    else if (proof) record = {
      ...record,
      witnesses: [proof],
      eliminations: record.eliminations.filter(item => item.cell === proof.cell && item.digit === proof.digit),
    };
    const guardians = record.guardianGroups || record.guardians;
    const groups = guardians.map(group => '(' + group.digit + ')' + core.cellGroupName(group.cells));
    const reverseGroups = record.reverseGroups || [];
    const paths = record.ring ? record.ringPaths.flat()
      : record.twoWay ? record.twoWayPaths.flat().filter(Boolean)
        : reverseGroups.length ? reverseGroups.map(group => group.path)
          : record.witnesses.flatMap(item => item.paths || []);
    const strong = new Map();
    const weak = new Map();
    const alsByKey = new Map();
    for (const [pathIndex, path] of paths.entries()) for (let index = 1; index < path.length; index += 1) {
      const left = path[index - 1];
      const right = path[index];
      const startGroup = !record.ring && !record.twoWay ? reverseGroups[pathIndex] : null;
      const startCells = startGroup && index === 1 ? startGroup.cells : left.cells || [left.cell];
      const endGroup = startGroup && index === path.length - 1
        ? guardians.find(group => group.digit === right.digit && group.cells.includes(right.cell))
        : null;
      const endCells = endGroup ? endGroup.cells : right.cells || [right.cell];
      const key = [startCells.join(',') + ':' + left.digit, endCells.join(',') + ':' + right.digit].sort().join('|');
      if (right.als) {
        const { cells, digits } = right.als;
        const uniqueID = 'uniqueness-type-9:' + cells.join(',') + ':' + digits.join(',');
        alsByKey.set(uniqueID, { uniqueID, alsAllCells: cells, alsDigits: digits });
      } else if (right.on) strong.set(key, {
        activeCells: startCells, linkedCells: endCells,
        startingDigits: [left.digit], linkDigits: [right.digit],
        linkType: right.linkType ?? (left.cell === right.cell ? 4 : 0),
      });
      else weak.set(key, {
        leftCells: startCells, rightCells: endCells, digit: left.digit, toDigit: right.digit,
      });
    }
    for (const witness of record.externalForcing ? record.witnesses : []) {
      if (!witness.directGuardians?.length) continue;
      weak.set('guardian:' + witness.cell + ':' + witness.digit, {
        leftCells: [witness.cell], rightCells: witness.directGuardians, digit: witness.digit,
      });
    }
    const label = item => '(' + item.digit + ')' + core.cellGroupName(item.cells || [item.cell]);
    const formatPath = ([first, ...rest]) => {
      let chain = label(first);
      for (let index = 0; index < rest.length; index += 1) {
        const item = rest[index];
        const als = rest[index + 1]?.als;
        if (als) {
          const locked = als.digits.filter(digit => digit !== item.digit);
          chain += ' - (' + item.digit + '=' + locked.join('') + ')' + core.cellGroupName(als.cells);
          index += 1;
        } else {
          chain += (item.on ? ' = ' : ' - ') + label(item);
        }
      }
      return chain;
    };
    const trace = record.ring
      ? record.ringPaths.map(direction => '[' + direction.map(formatPath).join(' and ') + ']').join(' and ')
      : record.externalForcing
      ? record.witnesses.map(witness => {
        if (!witness.directGuardians?.length) return witness.paths.map(formatPath).join(' / ');
        const start = label(witness);
        const direct = label({ digit: witness.digit, cells: witness.directGuardians });
        const routesByGuardian = new Map();
        for (const path of witness.paths) {
          const guardian = label(path[path.length - 1]);
          if (!routesByGuardian.has(guardian)) routesByGuardian.set(guardian, new Set());
          routesByGuardian.get(guardian).add(formatPath(path));
        }
        const chains = [...routesByGuardian.values()].map(routes =>
          routes.size === 1 ? [...routes][0] : '(' + [...routes].join(' or ') + ')');
        return 'assume ' + start + ' gives [' + [
          start + ' - ' + direct,
          ...chains,
        ].join(' and ') + '], turning both guardians off';
      }).join('; ')
      : reverseGroups.length
      ? [...reverseGroups.reduce((map, group) => {
        const suffix = group.path.slice(1)
          .map(item => `${item.cell}:${item.digit}:${item.on ? 1 : 0}`).join(',');
        const key = `${group.digit}|${suffix}`;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(group);
        return map;
      }, new Map()).values()].map(groupsForSuffix => {
        const [{ path, digit }] = groupsForSuffix;
        const [, ...rest] = path;
        const starts = groupsForSuffix.map(group => core.cellGroupName(group.cells));
        const startGroup = starts.length > 1 ? '(' + starts.join(' or ') + ')' : starts[0];
        return '(' + digit + ')' + startGroup
          + rest.map((item, index) => {
            const endGroup = index === rest.length - 1
              ? guardians.find(group => group.digit === item.digit && group.cells.includes(item.cell))
              : null;
            return (item.on ? ' = ' : ' - ') + '(' + item.digit + ')'
              + (endGroup ? core.cellGroupName(endGroup.cells) : core.cellName(item.cell));
          }).join('');
      }).join(' / ')
      : paths.map(formatPath).join(' / ');
    const removals = core.formatRemovals(record.eliminations);
    const alsRecords = [...alsByKey.values()];
    return {
      tech: record.tech, name: record.classification, structureName: record.classification,
      desc: record.classification + ': (' + record.digits.join('') + ') ' + (record.guardianGroups ? '' : record.extended ? 'eUR ' : 'UR ')
        + core.cellGroupName(record.cells)
          + (record.givenCells?.length ? '; original givens ' + core.cellGroupName(record.givenCells) : '')
        + '; ' + groups.join(' or ') + (trace ? '; ' + trace : '')
        + (record.ring ? ' => ' + groups.join(' and ') + ' true' + (removals ? '; ' + removals : '')
          : record.twoWay ? ' => both guardian starts false' + (removals ? '; ' + removals : '')
          : ' => ' + removals),
      elim: { items: core.eliminationItems({ items: record.eliminations }, candidates) },
      at: [...new Set([
        ...record.cells,
        ...reverseGroups.flatMap(group => group.cells),
        ...paths.flatMap(path => path.flatMap(item => item.cells || [item.cell])),
        ...alsRecords.flatMap(als => als.alsAllCells),
      ])],
      vertices: record.cells, digits: record.digits,
      alsRecord: alsRecords[0] || null,
      alsRecords,
      externalGuardAtoms: guardians.flatMap(group => group.cells.map(cell => cell + ':' + group.digit)),
      uniquenessStrongLinks: [...strong.values()],
      uniquenessRccLinks: [...weak.values()],
      uniquenessRecord: originalRecord,
      type9ProofIndex: proof ? proofIndex : null,
    };
  }

  function type8ForcingProof(record, core) {
    if (!record.forcingPlacements || record.guardianPair) return null;
    const { externalCell: root, externalDigit: digit } = record;
    const roots = record.externalCells || [root];
    const atom = cell => '(' + digit + ')' + (cell === root && roots.length > 1
      ? core.cellGroupName(roots) : core.cellName(cell));
    const paths = new Map([[root, atom(root)]]);
    const extended = new Set();
    const branches = [];
    const strong = [];
    const weak = [];
    const off = new Set(record.breakerCells || []);
    if (!record.forcingPlacements.length && off.size) {
      const remaining = new Set([...off].filter(cell => roots.every(source => core.peersOf(source).includes(cell))));
      while (remaining.size) {
        const [cell] = remaining;
        const box = core.BOXES.find(unit => unit.includes(cell));
        const lines = [core.ROWS[Math.floor(cell / 9)], core.COLS[cell % 9]];
        const [group] = lines.map(line => line.filter(other => remaining.has(other) && box.includes(other)))
          .sort((a, b) => b.length - a.length);
        for (const other of group) remaining.delete(other);
        weak.push({ leftCells: roots, rightCells: group, digit, forcing: true });
        branches.push(atom(root) + ' - (' + digit + ')' + core.cellGroupName(group));
        extended.add(root);
      }
    }
    for (const placement of record.forcingPlacements) {
      const blockers = placement.blockers.map(item => item.cell);
      strong.push({
        activeCells: blockers, linkedCells: [placement.cell],
        startingDigits: [digit], linkDigits: [digit], forcing: true,
      });
      for (const { cell, source } of placement.blockers) {
        off.add(cell);
        extended.add(source);
        weak.push({ leftCells: source === root ? roots : [source], rightCells: [cell], digit, forcing: true });
      }
      if (blockers.length === 1) {
        const [{ source, cell }] = placement.blockers;
        paths.set(placement.cell, (paths.get(source) || atom(source))
          + ' - ' + atom(cell) + '=' + core.cellName(placement.cell));
      } else {
        for (const { source, cell } of placement.blockers) {
          branches.push((paths.get(source) || atom(source)) + ' - ' + atom(cell));
        }
        paths.set(placement.cell, '(' + digit + ')' + core.cellGroupName(blockers) + '=' + core.cellName(placement.cell));
      }
    }
    const chains = [...branches, ...[...paths].filter(([cell]) => !extended.has(cell)).map(([, text]) => text)];
    return {
      text: chains.join(', '), strong, weak,
      onAtoms: [...new Set([...roots, ...paths.keys()])].map(cell => cell + ':' + digit),
      offAtoms: [...new Set([...off].map(cell => cell + ':' + digit)
        .concat((record.guardianAtoms || []).map(item => item.cell + ':' + item.digit)))],
      cells: [...new Set([...roots, ...paths.keys(), ...off, ...(record.guardianAtoms || []).map(item => item.cell)])],
    };
  }

  function doubleGuardianStep(record, candidates, core) {
    const { orangeHouses, orangeCells, orangeCount, crossHouses, branches, escape } = record.doubleGuardian;
    const trade = record.size >= 17 ? `${record.size}-cell trade`
      : { 4: 'UR', 6: 'six-cell trade', 8: 'eight-cell trade', 10: 'ten-cell trade', 12: 'twelve-cell trade', 14: 'fourteen-cell trade' }[record.size];
    const fullCounts = record.digits.map(digit => '2×' + digit).join(' and ');
    const proof = branches.map(({ digit, lineSeats, secondSeats, orangeCells: digitOrange, orangeDigit }) =>
      escape
        ? `omit ${digit} → ${orangeCount}×${orangeDigit} and 0×${digit} in orange ${core.cellGroupName(digitOrange)} & (${digit})${core.cellGroupName(lineSeats)} & (${digit})${core.cellGroupName(secondSeats)}`
        : `${crossHouses ? `omit ${digit} → ` : ''}${orangeCount}×${digit} in orange${digitOrange ? ` ${core.cellGroupName(digitOrange)}` : ''} ${crossHouses ? '&' : '→'} (${digit})${core.cellGroupName(lineSeats)} & (${digit})${core.cellGroupName(secondSeats)}`).join(' or ');
    const guardianAtoms = branches.flatMap(({ digit, lineSeats, secondSeats }) =>
      [...lineSeats, ...secondSeats].map(cell => `${cell}:${digit}`));
    const guardianCells = [...new Set(branches.flatMap(branch => [...branch.lineSeats, ...branch.secondSeats]))];
    const countProof = escape
      ? `${core.cellName(escape.cell)} must take ${escape.digit} to break the swap; orange takes one copy of the retained digit in each affected house`
      : crossHouses
      ? `each digit needs ${crossHouses.length} copies in ${crossHouses.join(',')}; an omitted digit needs ${orangeCount} in orange and both red seats`
      : `cannot hold ${fullCounts} together`;
    return {
      tech: record.tech,
      name: record.classification,
      structureName: record.classification,
      desc: `${record.classification}: (${record.digits.join('')}) ${trade} ${core.cellGroupName(record.cells)}; `
        + (orangeHouses ? `orange ${core.cellGroupName(orangeCells)} (${orangeHouses.join('+')}) ` : '')
        + `${countProof}; ${proof} => `
        + (escape ? `${core.cellName(escape.cell)}=${escape.digit}, ` : '')
        + core.formatRemovals(record.eliminations.filter(item => item.cell !== escape?.cell)),
      elim: { items: core.eliminationItems({ items: record.eliminations }, candidates) },
      at: [...record.cells, ...guardianCells],
      vertices: record.cells,
      digits: record.digits,
      externalGuardAtoms: guardianAtoms,
      doubleGuardianPreview: {
        orangeCells, guardianCells,
        orangeAtoms: branches.flatMap(branch => branch.orangeAtoms || []),
        orangeCount, countLabel: branches.map(branch => orangeCount + '×' + (branch.orangeDigit ?? branch.digit)).join(' or '),
        escapeAtom: escape ? `${escape.cell}:${escape.digit}` : null,
      },
      uniquenessRecord: record,
    };
  }

  function create({ elements, state, actions, core }) {
    const avoidableHost = document.getElementById('avoidableUniquenessFamily');
    if (avoidableHost?.parentElement) {
      const parent = avoidableHost.parentElement;
      const targets = {
        ur: 'Unique Rectangle',
        eur: 'Extended Unique Rectangle',
        bug: 'Bivalve Universal Grave',
      };
      for (const panel of [...avoidableHost.querySelectorAll(':scope > details[data-avoidable-family]')]) {
        const name = targets[panel.dataset.avoidableFamily];
        const target = [...parent.children].find(child =>
          child !== avoidableHost && child.matches('details.uniqueness-family')
          && child.querySelector(':scope > summary span')?.textContent.trim() === name);
        if (target) target.after(panel);
      }
      avoidableHost.remove();
    }
    const bugSearch = app.bugSearch.create({
      elements: {
        button: document.getElementById('bugBuild'), results: document.getElementById('bugResults'),
      },
      state: {
        get candidates() { return state.candidates; },
        get reports() { return state.bugReports; },
        set reports(value) { state.bugReports = value; },
        get activeStep() { return state.activeStep; },
        set activeStep(value) { state.activeStep = value; },
      },
      actions, core,
    });
    const reverseBugSearch = app.bugSearch.create({
      reverse: true,
      elements: {
        button: document.getElementById('reverseBugBuild'), results: document.getElementById('reverseBugResults'),
      },
      state: {
        get candidates() { return state.candidates; },
        get originalGivens() { return state.originalGivens; },
        get fixedGrid() { return state.fixedGrid; },
        get reports() { return state.reverseBugReports; },
        set reports(value) { state.reverseBugReports = value; },
        get activeStep() { return state.activeStep; },
        set activeStep(value) { state.activeStep = value; },
      },
      actions, core,
    });
    const qiuSearch = app.bugSearch.create({
      qiu: true,
      elements: {
        button: document.getElementById('qiuBuild'), results: document.getElementById('qiuResults'),
      },
      state: {
        get candidates() { return state.candidates; },
        get grid() { return state.grid; },
        get reports() { return state.qiuReports; },
        set reports(value) { state.qiuReports = value; },
        get activeStep() { return state.activeStep; },
        set activeStep(value) { state.activeStep = value; },
      },
      actions, core,
    });
    const mugSearch = app.bugSearch.create({
      mug: true,
      elements: {
        button: document.getElementById('mugBuild'), results: document.getElementById('mugResults'),
      },
      state: {
        get candidates() { return state.candidates; },
        get reports() { return state.mugReports; },
        set reports(value) { state.mugReports = value; },
        get activeStep() { return state.activeStep; },
        set activeStep(value) { state.activeStep = value; },
      },
      actions, core,
    });
    const pugSearch = app.bugSearch.create({
      pug: true,
      elements: {
        button: document.getElementById('pugBuild'), results: document.getElementById('pugResults'),
      },
      state: {
        get candidates() { return state.candidates; },
        get reports() { return state.pugReports; },
        set reports(value) { state.pugReports = value; },
        get activeStep() { return state.activeStep; },
        set activeStep(value) { state.activeStep = value; },
      },
      actions, core,
    });
    const avoidableBugSearch = app.bugSearch.create({
      avoidable: true,
      elements: {
        button: document.getElementById('avoidableBugBuild'), results: document.getElementById('avoidableBugResults'),
      },
      state: {
        get candidates() { return state.candidates; },
        get grid() { return state.grid; },
        get originalGivens() { return state.originalGivens; },
        get reports() { return state.avoidableBugReports; },
        set reports(value) { state.avoidableBugReports = value; },
        get activeStep() { return state.activeStep; },
        set activeStep(value) { state.activeStep = value; },
      },
      actions, core,
    });
    function candidateGridKey(grid = state.candidates) {
      return JSON.stringify((grid || []).map(values =>
        [...new Set(values || [])].sort((left, right) => left - right)));
    }

    function avoidableDescription(record) {
      const floor = core.cellGroupName(record.floor || []);
      const cells = core.cellGroupName(record.cells || []);
      const solved = record.proof?.solvedCell === undefined ? ''
        : `; solved (${record.proof.solvedDigit})${core.cellName(record.proof.solvedCell)}`;
      if (record.type === 'avoidable-2' || record.type === 'avoidable-5') {
        return `Avoidable Unique Rectangle Type ${record.type.slice(-1)}.1: (${record.digits.join('')}) ${cells}; shared escape (${record.extraDigit}) in ${core.cellGroupName(record.zCells || [])}; partial construct with solved non-given floor ${floor} => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (String(record.type || '').startsWith('avoidable-3')) {
        const variant = record.type === 'avoidable-3-als' ? 'ALS' : record.type === 'avoidable-3-xz' ? 'ALS-XZ'
          : record.type === 'avoidable-3-xy' ? 'ALS-XY' : record.type === 'avoidable-3-chain' ? 'ALS-Chain' : 'pseudo-cell';
        return `Avoidable Unique Rectangle Type 3.1 ${variant}: (${record.digits.join('')}) ${cells}; partial construct with solved non-given floor ${floor}; ${variant} proof${record.alsCells?.length ? ' {' + core.cellGroupName(record.alsCells) + '}' : ''} => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-4') {
        return `Avoidable Unique Rectangle Type 4.1: (${record.digits.join('')}) ${cells}; partial construct with solved non-given floor ${floor}; ${record.lockedDigit} sector lock => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-6') {
        return `Avoidable Unique Rectangle Type 6.1: (${record.digits.join('')}) ${cells}; partial construct with solved non-given floor ${floor}; ${record.lockedDigit} restricted fish => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-7') {
        return `Avoidable Unique Rectangle Type 7.1: (${record.digits.join('')}) ${cells}; partial construct with solved non-given floor ${floor}; internal strong-link proof => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-8') {
        return `Avoidable Unique Rectangle Type 8.1: (${record.digits.join('')}) ${cells}; partial construct with solved non-given floor ${floor}; external guardians ${core.cellGroupName(record.guardianCells || [])} => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-9') {
        return `Avoidable Unique Rectangle Type 9.1: (${record.digits.join('')}) ${cells}; partial construct with solved non-given floor ${floor}; open-chain or guardian-ring proof => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-extended-1') {
        return `Avoidable Extended Unique Rectangle Type 1.1: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; exception ${core.cellName(record.exception)} => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-extended-2' || record.type === 'avoidable-extended-5') {
        return `Avoidable Extended Unique Rectangle Type ${record.type.slice(-1)}.1: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; shared escape (${record.extraDigit}) in ${core.cellGroupName(record.zCells || [])} => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (String(record.type || '').startsWith('avoidable-extended-3-')) {
        const variant = record.type.endsWith('-als') ? 'ALS' : record.type.endsWith('-xz') ? 'ALS-XZ'
          : record.type.endsWith('-xy') ? 'ALS-XY' : 'ALS-Chain';
        return `Avoidable Extended Unique Rectangle Type 3.1 - ${variant}: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; ALS proof => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-extended-4') {
        return `Avoidable Extended Unique Rectangle Type 4.1: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; ${record.lockedDigit} sector lock => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-extended-6') {
        return `Avoidable Extended Unique Rectangle Type 6.1: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; ${record.lockedDigit} restricted fish => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-extended-7') {
        return `Avoidable Extended Unique Rectangle Type 7.1: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; internal strong-link proof => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-extended-8') {
        return `Avoidable Extended Unique Rectangle Type 8.1: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; external guardian proof => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-extended-9') {
        return `Avoidable Extended Unique Rectangle Type 9.1: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; open-chain or guardian-ring proof => ${core.formatRemovals(record.eliminations || [])}`;
      }
      return `Avoidable Unique Rectangle Type 1.1: (${record.digits.join('')}) ${cells}; partial construct with solved non-given floor ${floor}${solved}; alternate (${record.proof?.alternate})${core.cellName(record.exception)} would complete the deadly trade => ${core.formatRemovals(record.eliminations || [])}`;
    }

    function renderAvoidable(kind = 'ur') {
      const extended = kind === 'eur';
      const element = extended ? elements.avoidableEurResults : elements.avoidableUrResults;
      if (!element) return;
      element.textContent = '';
      const report = extended ? state.avoidableExtendedReport : state.avoidableUrReport;
      if (!report) {
        element.textContent = extended ? 'No Avoidable Extended Unique Rectangle search has been run.' : 'No Avoidable Unique Rectangle search has been run.';
        return;
      }
      if (!report.results?.length) {
        element.textContent = extended ? 'No Avoidable Extended Unique Rectangle Type 1.1 results were found.' : 'No Avoidable Unique Rectangle results were found.';
        return;
      }
      const list = document.createElement('ul');
      list.className = 'chain-list';
      report.results.forEach((record, index) => {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'chain-result';
        button.textContent = avoidableDescription(record);
        const selectedIndex = extended ? state.avoidableExtendedSelectedIndex : state.avoidableUrSelectedIndex;
        button.classList.toggle('selected', selectedIndex === index);
        button.setAttribute('aria-pressed', String(selectedIndex === index));
        button.addEventListener('click', () => {
          if (extended) state.avoidableExtendedSelectedIndex = index;
          else state.avoidableUrSelectedIndex = index;
          const items = core.eliminationItems({ items: record.eliminations || [] }, state.candidates);
          state.activeStep = { tech: record.tech, name: record.classification, desc: button.textContent,
            at: record.cells, digits: record.digits, elim: { items }, avoidableRecord: record };
          actions.renderBoard(); renderAvoidable(kind); actions.focusMap();
          actions.setStatus((extended ? 'Avoidable Extended Unique Rectangle Type 1.1' : 'Avoidable Unique Rectangle') + ' result ' + (index + 1) + ' selected.', 'ok');
        });
        item.appendChild(button); list.appendChild(item);
      });
      element.appendChild(list);
    }

    function type3PlusDigits(record) {
      if (Array.isArray(record.plusDigits)) return record.plusDigits;
      return [...new Set((record.plusCells || []).flatMap(cell =>
        (state.candidates[cell] || []).filter(digit => !(record.digits || []).includes(digit))))]
        .sort((left, right) => left - right);
    }

    function type3Label(family) {
      return family === 'extended-3' ? 'Extended Unique Rectangle Type 3 - ALS'
        : family === 'extended-3-xz' ? 'Extended Unique Rectangle Type 3 - ALS-XZ'
        : family === 'extended-3-xy' ? 'Extended Unique Rectangle Type 3 - ALS-XY'
        : family === 'extended-3-chain' ? 'Extended Unique Rectangle Type 3 - ALS-Chain'
        : family === '3b' ? 'Unique Rectangle Type 3 - ALS-XZ'
        : family === '3c' ? 'Unique Rectangle Type 3 - ALS-XY'
        : family === '3d' ? 'Unique Rectangle Type 3 - ALS-Chain'
        : 'Unique Rectangle Type 3 - ALS';
    }

    function type3AlsRecord(record) {
      if (record.alsRecord) return record.alsRecord;
      const records = record.alsRecords || [];
      return records[0] || {
        uniqueID: `uniqueness-type-3:${(record.alsCells || []).join(',')}:${(record.alsDigits || []).join(',')}`,
        alsAllCells: [...(record.alsCells || [])],
        alsDigits: [...(record.alsDigits || [])],
      };
    }

    function type3UrAlsLinks(record) {
      if (Array.isArray(record.urAlsLinks)) return record.urAlsLinks;
      const alsRecords = record.alsRecords?.length ? record.alsRecords : [type3AlsRecord(record)];
      const pair = new Set(record.digits || []);
      const links = [];
      for (const cell of record.plusCells || []) {
        for (const digit of state.candidates[cell] || []) {
          if (pair.has(digit)) continue;
          for (const [alsIndex, als] of alsRecords.entries()) {
            const locations = (als.alsAllCells || []).filter(alsCell =>
              (state.candidates[alsCell] || []).includes(digit));
            if (!locations.length) continue;
            const peers = new Set(core.peersOf(cell));
            if (locations.every(alsCell => peers.has(alsCell))) {
              links.push({ cell, digit, alsIndex });
            }
          }
        }
      }
      return links;
    }

    function type7StrongLinkText(record) {
      const links = record.internalLinks || [];
      const gateText = links.map(link => {
        const digit = Number(link.startingDigits?.[0] ?? link.linkDigits?.[0]);
        return `(${digit})${core.cellGroupName(link.activeCells || [])}=`
          + `(${digit})${core.cellGroupName(link.linkedCells || [])}`;
      });
      const parts = [];
      const bivalves = (record.bivalueCells || []).map(cell =>
        `(${(state.candidates[cell] || []).join('')})${core.cellName(cell)}`);
      if (bivalves.length) parts.push(`Bivalve ${bivalves.join(', ')}`);
      if (gateText.length) {
        parts.push(gateText.join(', '));
      }
      for (const ring of record.internalRings || []) {
        const proof = core.formatChainEureka(ring).split(' => ')[0];
        parts.push(proof);
      }
      return parts.join('; ') || 'internal strong links';
    }

    function type8GuardLinkText(record) {
      return (record.guardLinks || []).map(link =>
        `(${link.digit})${core.cellName(link.cells?.[0])}=${core.cellGroupName((link.cells || []).slice(1))}`)
        .join('; ');
    }

    function type8ForcingText(record) {
      const proof = type8ForcingProof(record, core);
      return proof ? '; ' + proof.text : '';
    }

    function stepFromResult(record, type, family = '3a') {
      if (type === 'double-guardian') return doubleGuardianStep(record, state.candidates, core);
      if (type === 9 || type === 'extended-9') return type9Step(record, state.candidates, core);
      const isExternalRectangle = type === 8 || type === 'extended-8';
      const forcingProof = isExternalRectangle ? type8ForcingProof(record, core) : null;
      const isHiddenRectangle = type === 7 || type === 'extended-7';
      const isAlsXz = family === '3b' || family === 'extended-3-xz';
      const isAlsXy = family === '3c' || family === 'extended-3-xy';
      const showAlsPath = isAlsXz || isAlsXy || family === '3d' || family === 'extended-3-chain';
      const items = core.eliminationItems({ items: record.eliminations || [] }, state.candidates);
      const cells = [...(record.cells || [])];
      const plusDigits = type === 3 ? type3PlusDigits(record) : [];
      const alsDigits = record.alsDigits || [];
      const digits = type === 2 || type === 5 || type === 'extended-2-5'
        ? [record.extraDigit]
        : type === 3
          ? plusDigits
        : isExternalRectangle && record.guardDigits?.length
          ? [...new Set([...(record.digits || []), ...record.guardDigits])]
        : record.digits || [];
      const label = type === 3 ? type3Label(family)
        : type === 'extended-1' ? 'Extended Unique Rectangle Type 1'
        : type === 'extended-2-5' ? record.classification
        : type === 'extended-4' ? 'Extended Unique Rectangle Type 4'
        : type === 'extended-6' ? 'Extended Unique Rectangle Type 6'
        : type === 'extended-7' ? 'Hidden Extended Unique Rectangle (Type 7)'
        : type === 'extended-8' ? 'External Extended Unique Rectangle (Type 8)'
        : type === 5 ? 'Unique Rectangle Type 5'
        : type === 2 ? 'Unique Rectangle Type 2 | 5'
        : type === 7 ? 'Hidden Unique Rectangle (Type 7)'
        : isExternalRectangle ? 'External Unique Rectangle (Type 8)'
        : `Unique Rectangle Type ${type}`;
      const highlightedCells = type === 'extended-1'
        ? [...new Set([...cells, record.exception].filter(cell => Number.isInteger(cell)))]
        : type === 3
        ? [...new Set([...cells, ...(record.alsCells || []),
          ...(record.alsRecords || []).flatMap(als => als.alsAllCells || [])])]
        : isExternalRectangle
          ? [...new Set([...cells, ...(record.breakerCells || []), ...(record.zCells || []),
            ...(record.guardianCells || []),
            record.externalCell, record.guardianCell,
            ...(forcingProof?.cells || []),
            ...(record.forcingChain?.steps || []).flatMap(step => [
              ...(step.entry?.cells || []), ...(step.exit?.cells || []),
            ])]
            .filter(cell => Number.isInteger(cell)))]
          : cells;
      const description = type === 'extended-1'
        ? `${label}: (${record.digits.join('')}) ${core.cellGroupName(cells)}; `
          + `extra ${core.cellName(record.exception)} => `
          + core.formatRemovals(record.eliminations || [])
        : type === 'extended-2-5'
        ? `${label}: (${record.digits.join('')}) eUR ${core.cellGroupName(cells)}; `
          + `extra ${record.extraDigit} in ${core.cellGroupName(record.zCells)} => `
          + core.formatRemovals(record.eliminations || [])
        : type === 3
        ? `${label}: (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(cells)}; `
          + `${(record.alsRecords || []).length > 1 ? 'ALS sets' : 'ALS'} `
          + `{${(record.alsRecords || []).length > 1
            ? record.alsRecords.map(als => core.cellGroupName(als.alsAllCells || [])).join(' + ')
            : core.cellGroupName(record.alsCells || [])}} `
          + `Digits {${alsDigits.join('')}}${record.rccDigits?.length
            ? `; RCC {${record.rccDigits.join('')}}` : ''} => `
          + core.formatRemovals(record.eliminations || [])
        : type === 5
          ? `${label}: (${record.digits.join('')}) UR ${core.cellGroupName(cells)}; `
            + `pincered ${record.extraDigit} in ${core.cellGroupName(record.zCells)} => `
            + core.formatRemovals(record.eliminations || [])
        : type === 4 || type === 'extended-4'
          ? `${label}: (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(cells)}; `
            + `${record.lockedDigit} bound in ${core.cellGroupName(record.targetCells)} => `
            + core.formatRemovals(record.eliminations || [])
          : type === 6 || type === 'extended-6'
            ? `${label}: (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(cells)}; `
              + `${record.lockedDigit} restricted fish => ${core.formatRemovals(record.eliminations || [])}`
          : isHiddenRectangle
            ? `${label}: (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(cells)}; `
              + `${type7StrongLinkText(record)} => `
              + core.formatRemovals(record.eliminations || [])
          : isExternalRectangle
            ? `${label}: (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(cells)}; `
              + (record.guardianPair
                ? `guardians (${record.breakerDigit}) `
                  + record.guardianCells.map(cell => core.cellName(cell)).join(' or ')
                : `guardian (${record.breakerDigit ?? record.externalDigit}) `)
              + (record.guardianPair ? ''
                : `${record.breakerCells?.length ? core.cellGroupName(record.breakerCells) : core.cellName(record.externalCell)}`)
              + (record.forcingSectors?.length ? ` in sectors ${record.forcingSectors.join(',')}` : '')
              + type8ForcingText(record) + ' => '
              + core.formatRemovals(record.eliminations || [])
          : `${label}: (${digits.join('')}) ${core.cellGroupName(cells)} => `
            + core.formatRemovals(record.eliminations || []);
      return {
        tech: type === 'extended-1' ? 'uniqueness-extended-type-1'
          : type === 'extended-4' ? 'uniqueness-extended-type-4'
          : type === 'extended-6' ? 'uniqueness-extended-type-6'
          : type === 'extended-7' ? 'uniqueness-extended-type-7'
          : type === 'extended-8' ? 'uniqueness-extended-type-8'
          : type === 3 && record.extended ? record.tech
          : type === 'extended-2-5' ? 'uniqueness-extended-type-2-5' : `uniqueness-type-${type}`,
        name: label,
        structureName: label,
        desc: description,
        elim: { items },
        at: highlightedCells,
        vertices: type === 3 || isExternalRectangle || type === 'extended-1' || type === 'extended-2-5'
          ? cells : highlightedCells,
        digits,
        alsRecord: type === 3 ? type3AlsRecord(record) : null,
        alsRecords: type === 3 ? (record.alsRecords || [type3AlsRecord(record)]) : null,
        alsExclusionDigits: type === 3 && !isAlsXz && !isAlsXy
          ? (record.alsExclusionDigits || []) : [],
        uniquenessUrAlsLinks: type === 3 ? type3UrAlsLinks(record) : [],
        uniquenessAlsLockedCandidates: type === 3 ? (record.alsLockedCandidates || []) : [],
        uniquenessRccLinks: forcingProof ? forcingProof.weak : showAlsPath
          ? (record.rccConnections || []) : [],
        uniquenessStrongLinks: forcingProof ? forcingProof.strong : isHiddenRectangle ? (record.internalLinks || [])
          : isExternalRectangle
            ? record.externalMode === 'forcing-chain'
              ? (record.forcingChain?.steps || []).map(step => ({
                activeCells: [...(step.entry?.cells || [])],
                linkedCells: [...(step.exit?.cells || [])],
                startingDigits: [...(step.entry?.digits || [])],
                linkDigits: [...(step.exit?.digits || step.entry?.digits || [])],
                linkType: step.linkType,
              }))
              : (record.guardLinks || []).map(link => ({
                activeCells: [record.externalCell],
                linkedCells: (link.cells || []).filter(cell => cell !== record.externalCell),
                startingDigits: [link.digit],
                linkDigits: [link.digit],
                linkType: 0,
              }))
            : [],
        ahsRecord: isExternalRectangle ? (record.ahsRecord || null) : null,
        ahsRecords: isExternalRectangle ? (record.ahsRecords || []) : null,
        uniquenessForcingOnAtoms: forcingProof?.onAtoms || [],
        uniquenessForcingOffAtoms: forcingProof?.offAtoms || [],
        externalGuardAtoms: isExternalRectangle && !forcingProof
          ? record.breakerCells?.length
            ? record.breakerCells.map(cell => `${cell}:${record.breakerDigit}`)
            : (record.guardDigits || []).map(digit => `${record.externalCell}:${digit}`)
          : [],
        uniquenessRings: isHiddenRectangle
          ? (record.internalRings || [])
          : [],
        uniquenessEliminationsByAls: showAlsPath
          ? (record.eliminationsByAls || []) : [],
        uniquenessRecord: record,
      };
    }

    function appendResultList(container, records, type, family = null) {
      const list = document.createElement('ul');
      list.className = 'chain-list';
      records.forEach(({ record, index }) => {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'chain-result';
        const selectedIndex = type === 'double-guardian' ? state.selectedDoubleGuardianIndex
            : type === 'extended-1' ? state.selectedExtendedType1Index
            : type === 'extended-2-5' ? state.selectedExtendedType2Index
            : type === 1 ? state.selectedIndex
            : type === 2 ? state.selectedType2Index
              : type === 5 ? state.selectedType5Index
            : type === 4 ? state.selectedType4Index
              : type === 'extended-4' ? state.selectedExtendedType4Index
              : type === 'extended-6' ? state.selectedExtendedType6Index
              : type === 'extended-7' ? state.selectedExtendedType7Index
              : type === 'extended-8' ? state.selectedExtendedType8Index
              : type === 'extended-9' ? state.selectedExtendedType9Index
              : type === 6 ? state.selectedType6Index
                : type === 7 ? state.selectedType7Index
                  : type === 8 ? state.selectedType8Index
                  : type === 9 ? state.selectedType9Index
                    : state.selectedType3Index;
        if (selectedIndex === index && (type !== 3 || state.selectedType3Family === family)) {
          button.classList.add('selected');
        }
        const eliminations = core.formatRemovals(record.eliminations || []);
        const isType9 = type === 9 || type === 'extended-9';
        const proofs = isType9 ? type9Proofs(record) : [];
        button.textContent = record.doubleGuardian
          ? `${index + 1}. ${doubleGuardianStep(record, state.candidates, core).desc}`
          : isType9 ? (index + 1) + '. ' + (proofs.length > 1
          ? record.classification + ' · ' + core.cellGroupName(record.cells) + ' => ' + eliminations
          : type9Step(record, state.candidates, core).desc)
          : type === 'extended-1'
                ? `${index + 1}. (${record.digits.join('')}) Extended UR ${core.cellGroupName(record.cells)}; `
            + `${core.cellName(record.exception)} => ${eliminations}`
          : type === 'extended-2-5'
            ? `${index + 1}. Type ${record.type}: (${record.digits.join('')}) eUR ${core.cellGroupName(record.cells)}; `
              + `extra ${record.extraDigit} in ${core.cellGroupName(record.zCells)} => ${eliminations}`
          : type === 1
                ? `${index + 1}. (${record.digits.join('')}) UR ${core.cellGroupName(record.cells)}; `
            + `${core.cellName(record.exception)} => ${eliminations}`
          : type === 2
            ? `${index + 1}. (${record.digits.join('')}) ${core.cellGroupName(record.cells)}; `
              + `+2 cells ${core.cellGroupName(record.zCells)} use ${record.extraDigit} => ${eliminations}`
            : type === 5
              ? `${index + 1}. (${record.digits.join('')}) UR ${core.cellGroupName(record.cells)}; `
                + `pincered ${record.extraDigit} in ${core.cellGroupName(record.zCells)} => ${eliminations}`
            : type === 4 || type === 'extended-4'
              ? `${index + 1}. (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(record.cells)}; `
                + `${record.lockedDigit} bound in ${core.cellGroupName(record.targetCells)} => ${eliminations}`
              : type === 6 || type === 'extended-6'
                ? `${index + 1}. (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(record.cells)}; `
                  + `${record.lockedDigit} restricted fish in ${core.cellGroupName(record.targetCells)} => ${eliminations}`
                : type === 7 || type === 'extended-7'
                  ? `${index + 1}. (${record.digits.join('')}) ${core.cellGroupName(record.cells)}; `
                    + `${type7StrongLinkText(record)} => ${eliminations}`
                  : type === 8 || type === 'extended-8'
                    ? `${index + 1}. (${record.digits.join('')}) UR ${core.cellGroupName(record.cells)}; `
                      + `guardian (${record.breakerDigit ?? record.externalDigit}) `
                      + `${record.breakerCells?.length ? core.cellGroupName(record.breakerCells) : core.cellName(record.externalCell)}`
                      + type8ForcingText(record)
                      + ` => ${eliminations}`
            : `${index + 1}. (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(record.cells)}; `
              + `${(record.alsRecords || []).length > 1 ? 'ALS sets' : 'ALS'} {${(record.alsRecords || []).length > 1
                ? record.alsRecords.map(als => core.cellGroupName(als.alsAllCells || [])).join(' + ')
                : core.cellGroupName(record.alsCells || [])}} Digits {${(record.alsDigits || []).join('')}} `
              + `${record.rccDigits?.length ? `RCC {${record.rccDigits.join('')}} ` : ''}`
              + `=> ${eliminations}`;
        button.title = record.doubleGuardian ? 'Highlight Double Guardian proof'
          : type === 'extended-8' ? 'Highlight External Extended Unique Rectangle'
          : type === 'extended-7' ? 'Highlight Hidden Extended Unique Rectangle'
          : type === 'extended-6' ? 'Highlight Extended Unique Rectangle Type 6'
          : type === 'extended-4' ? 'Highlight Extended Unique Rectangle Type 4' : type === 'extended-1'
          ? 'Highlight Extended Unique Rectangle Type 1'
          : type === 'extended-2-5'
            ? 'Highlight Extended Unique Rectangle Type 2 | 5'
          : type === 3
          ? `Highlight ${type3Label(family)}` : `Highlight Unique Rectangle Type ${type}`;
        button.addEventListener('click', () => select(record, index, type, family));
        item.appendChild(button);
        if (proofs.length > 1 && selectedIndex === index && state.activeType === type) {
          const proofIndex = state.activeStep?.uniquenessRecord === record
            ? state.activeStep.type9ProofIndex : null;
          appendType9ProofOptions(item, record, state.candidates, core, proofIndex,
            selected => select(record, index, type, family, selected));
        }
        list.appendChild(item);
      });
      container.appendChild(list);
    }

    function appendType1Folder(parent, report) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === 1;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = 'Type 1';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);

      appendResultList(folder, records.map((record, index) => ({ record, index })), 1);
      parent.appendChild(folder);
    }

    function appendExtendedType1Folder(parent, report) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === 'extended-1';
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = 'Extended Type 1';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), 'extended-1');
      parent.appendChild(folder);
    }

    function appendExtendedType2Folder(parent, report) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === 'extended-2-5';
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = 'Extended Type 2 | 5';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), 'extended-2-5');
      parent.appendChild(folder);
    }

    function appendType2Folder(parent, report) {
      const records = (report?.results || []).filter(record => (record.type || 2) === 2);
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === 2;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = 'Type 2 | 5';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), 2);
      parent.appendChild(folder);
    }

    function appendType5Folder(parent, report) {
      const records = (report?.results || []).filter(record => record.type === 5);
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === 5;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = 'Type 5';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), 5);
      parent.appendChild(folder);
    }

    function appendType4Folder(parent, report, type = 4) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === type;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = type === 'extended-4' ? 'Extended Type 4' : 'Type 4';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), type);
      parent.appendChild(folder);
    }

    function appendType6Folder(parent, report, type = 6) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === type;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = type === 'extended-6' ? 'Extended Type 6' : 'Type 6';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), type);
      parent.appendChild(folder);
    }

    function appendType7Folder(parent, report, type = 7) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === type;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = type === 'extended-7' ? 'Hidden Extended Unique Rectangle (Type 7)' : 'Hidden Unique Rectangle (Type 7)';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), type);
      parent.appendChild(folder);
    }

    function appendExternalFolder(parent, report, type = 8) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === type;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = type === 9 || type === 'extended-9' ? 'Type 9'
        : type === 'extended-8' ? 'External Extended Unique Rectangle (Type 8)' : 'External Unique Rectangle (Type 8)';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = records.length + ' results';
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), type);
      parent.appendChild(folder);
    }

    function appendType3TechniqueFolder(parent, report, family, title) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === 3 && state.selectedType3Family === family;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = title;
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), 3, family);
      parent.appendChild(folder);
    }

    function appendType3Folder(parent, techniques) {
      const count = techniques.reduce((sum, [report]) => sum + (report?.results?.length || 0), 0);
      if (!count) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = true;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = 'Type 3';
      const countLabel = document.createElement('span');
      countLabel.className = 'chain-category-count';
      countLabel.textContent = `${count} results`;
      summary.append(name, countLabel);
      const children = document.createElement('div');
      children.className = 'chain-subcategories';
      for (const [report, family, title] of techniques) {
        appendType3TechniqueFolder(children, report, family, title);
      }
      folder.append(summary, children);
      parent.appendChild(folder);
    }

    function renderFamily(element, label, reports, appendFolders) {
      element.textContent = '';
      if (!reports.some(Boolean)) {
        element.textContent = `No ${label} search has been run.`;
        return;
      }

      const unsupportedVariants = [...new Set(reports.flatMap(report => report?.unsupportedVariants || []))];
      if (unsupportedVariants.length) {
        const names = {
          diagonal: 'Diagonal', antiDiagonal: 'Anti-Diagonal', windoku: 'Windoku',
          antiKing: 'Anti-King', antiKnight: 'Anti-Knight', nonConsecutive: 'Non-Consecutive',
        };
        const note = document.createElement('p');
        note.textContent = `${label} searches are unavailable with ${unsupportedVariants
          .map(name => names[name] || name).join(', ')} active.`;
        element.appendChild(note);
      }

      if (reports.some(report => report?.results?.length)) {
        const folders = document.createElement('div');
        folders.className = 'chain-subcategories';
        appendFolders(folders);
        element.appendChild(folders);
      } else if (!unsupportedVariants.length) {
        element.textContent = `No ${label} results were found.`;
      }
    }

    function render() {
      bugSearch.render();
      avoidableBugSearch.render();
      reverseBugSearch.render();
      qiuSearch.render();
      mugSearch.render();
      pugSearch.render();
      const currentKey = candidateGridKey();
      const currentReport = key => {
        const report = state[key];
        if (report?.candidateGridKey !== currentKey) return null;
        if (key === 'doubleGuardianReport' && report.fixedGridKey !== JSON.stringify(state.grid || [])) return null;
        return report;
      };
      const ordinary = [
        'report', 'type2Report', 'type3Report', 'type3XzReport', 'type3XyReport',
        'type3ChainReport', 'type4Report', 'type6Report', 'type7Report', 'type8Report', 'type9Report',
      ].map(currentReport);
      const extended = [
        'extendedType1Report', 'extendedType2Report', 'extendedType3Report', 'extendedType3XzReport',
        'extendedType3XyReport', 'extendedType3ChainReport', 'extendedType4Report', 'extendedType6Report', 'extendedType7Report', 'extendedType8Report', 'extendedType9Report',
      ].map(currentReport);

      renderFamily(elements.results, 'Unique Rectangle', ordinary, children => {
        const [type1, type2, type3, xz, xy, chain, type4, type6, type7, type8, type9] = ordinary;
        appendType1Folder(children, type1);
        appendType2Folder(children, type2);
        appendType3Folder(children, [
          [type3, '3a', 'ALS'], [xz, '3b', 'ALS-XZ'], [xy, '3c', 'ALS-XY'], [chain, '3d', 'ALS-Chain'],
        ]);
        appendType4Folder(children, type4);
        appendType5Folder(children, type2);
        appendType6Folder(children, type6);
        appendType7Folder(children, type7);
        appendExternalFolder(children, type8);
        appendExternalFolder(children, type9, 9);
      });

      renderFamily(elements.extendedResults, 'Extended Unique Rectangle', extended, children => {
        const [type1, type2, type3, xz, xy, chain, type4, type6, type7, type8, type9] = extended;
        appendExtendedType1Folder(children, type1);
        appendExtendedType2Folder(children, type2);
        appendType3Folder(children, [
          [type3, 'extended-3', 'ALS'], [xz, 'extended-3-xz', 'ALS-XZ'],
          [xy, 'extended-3-xy', 'ALS-XY'], [chain, 'extended-3-chain', 'ALS-Chain'],
        ]);
        appendType4Folder(children, type4, 'extended-4');
        appendType6Folder(children, type6, 'extended-6');
        appendType7Folder(children, type7, 'extended-7');
        appendExternalFolder(children, type8, 'extended-8');
        appendExternalFolder(children, type9, 'extended-9');
      });
      if (elements.doubleGuardianResults) {
        const report = currentReport('doubleGuardianReport');
        renderFamily(elements.doubleGuardianResults, "Strmckr's Double Guardian's", [report], children =>
          appendResultList(children, report.results.map((record, index) => ({ record, index })), 'double-guardian'));
      }
      renderAvoidable();
    }

    function resultElement(type, family) {
      if (type === 'double-guardian') return elements.doubleGuardianResults;
      return String(type).startsWith('extended-') || family?.startsWith('extended-')
        ? elements.extendedResults : elements.results;
    }

    function select(record, index, type, family = null, proofIndex = 0) {
      state.activeType = type;
      if (type === 'extended-1') state.selectedExtendedType1Index = index;
      else if (type === 'extended-2-5') state.selectedExtendedType2Index = index;
      else if (type === 1) state.selectedIndex = index;
      else if (type === 2) state.selectedType2Index = index;
      else if (type === 5) state.selectedType5Index = index;
      else if (type === 4) state.selectedType4Index = index;
      else if (type === 'extended-4') state.selectedExtendedType4Index = index;
      else if (type === 'extended-6') state.selectedExtendedType6Index = index;
      else if (type === 'extended-7') state.selectedExtendedType7Index = index;
      else if (type === 'extended-8') state.selectedExtendedType8Index = index;
      else if (type === 'extended-9') state.selectedExtendedType9Index = index;
      else if (type === 6) state.selectedType6Index = index;
      else if (type === 7) state.selectedType7Index = index;
      else if (type === 'double-guardian') state.selectedDoubleGuardianIndex = index;
      else if (type === 8) state.selectedType8Index = index;
      else if (type === 9) state.selectedType9Index = index;
      else state.selectedType3Index = index;
      if (type === 3) state.selectedType3Family = family;
      state.activeStep = type === 9 || type === 'extended-9'
        ? type9Step(record, state.candidates, core, proofIndex)
        : stepFromResult(record, type, family);
      actions.renderBoard();
      render();
      actions.openReportPanel(resultElement(type, family));
      actions.focusMap();
      actions.setStatus(type === 3
        ? `${type3Label(family)} result ${index + 1} selected.`
        : type === 'extended-4' ? `Extended Unique Rectangle Type 4 result ${index + 1} selected.`
        : type === 'extended-6' ? `Extended Unique Rectangle Type 6 result ${index + 1} selected.`
        : type === 'extended-7' ? `Hidden Extended Unique Rectangle (Type 7) result ${index + 1} selected.`
        : type === 'extended-8' ? `External Extended Unique Rectangle (Type 8) result ${index + 1} selected.`
        : type === 'extended-9' || type === 'double-guardian' ? `${record.classification} result ${index + 1} selected.`
        : `${type === 'extended-1' ? 'Extended Unique Rectangle Type 1' : type === 'extended-2-5' ? 'Extended Unique Rectangle Type 2 | 5' : type === 8 ? 'External Unique Rectangle (Type 8)' : type === 7 ? 'Hidden Unique Rectangle (Type 7)' : type === 2
          ? 'Unique Rectangle Type 2' : type === 5 ? 'Unique Rectangle Type 5'
            : `Unique Rectangle Type ${type}`} result ${index + 1} selected.`, 'ok');
    }

    function run(type, event, family = null) {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      state.activeType = type;
      if (type === 3) state.selectedType3Family = family;
      if (type === 'extended-1') state.selectedExtendedType1Index = null;
      else if (type === 'extended-2-5') state.selectedExtendedType2Index = null;
      else if (type === 1) state.selectedIndex = null;
      else if (type === 2) {
        state.selectedType2Index = null;
        state.selectedType5Index = null;
      }
      else if (type === 5) state.selectedType5Index = null;
      else if (type === 4) state.selectedType4Index = null;
      else if (type === 'extended-4') state.selectedExtendedType4Index = null;
      else if (type === 'extended-6') state.selectedExtendedType6Index = null;
      else if (type === 'extended-7') state.selectedExtendedType7Index = null;
      else if (type === 'extended-8') state.selectedExtendedType8Index = null;
      else if (type === 'extended-9') state.selectedExtendedType9Index = null;
      else if (type === 6) state.selectedType6Index = null;
      else if (type === 7) state.selectedType7Index = null;
      else if (type === 'double-guardian') state.selectedDoubleGuardianIndex = null;
      else if (type === 8) state.selectedType8Index = null;
      else if (type === 9) state.selectedType9Index = null;
      else state.selectedType3Index = null;
      state.activeStep = null;
      actions.renderBoard();
      const searchToken = actions.setBusy(true);
      const label = type === 'double-guardian' ? "Strmckr's Double Guardian's"
        : type === 3 ? type3Label(family)
        : type === 'extended-1' ? 'Extended Unique Rectangle Type 1'
        : type === 'extended-2-5' ? 'Extended Unique Rectangle Type 2 | 5'
        : type === 'extended-4' ? 'Extended Unique Rectangle Type 4'
        : type === 'extended-6' ? 'Extended Unique Rectangle Type 6'
        : type === 'extended-7' ? 'Hidden Extended Unique Rectangle (Type 7)'
        : type === 'extended-8' ? 'External Extended Unique Rectangle (Type 8)'
        : type === 2 ? 'Unique Rectangle Type 2 | 5'
        : type === 'extended-9' ? 'Extended Unique Rectangle Type 9'
        : type === 8 ? 'External Unique Rectangle (Type 8)'
        : type === 7 ? 'Hidden Unique Rectangle (Type 7)'
        : `Unique Rectangle Type ${type}`;
      const candidateGrid = state.candidates.map(values => [...(values || [])]);
      const searchedGridKey = candidateGridKey(candidateGrid);
      const fixedGrid = type === 'double-guardian' ? [...(state.grid || [])] : null;
      const fixedGridKey = fixedGrid ? JSON.stringify(fixedGrid) : null;
      actions.setStatus(`Searching ${label}...`);
      actions.scheduleSearch(async () => {
        try {
          const operation = type === 'double-guardian' ? 'uniqueness-double-guardian'
            : type === 'extended-1' ? 'uniqueness-extended-type-1'
            : type === 'extended-2-5' ? 'uniqueness-extended-type-2-5'
            : type === 1 ? 'uniqueness'
            : type === 2 ? 'uniqueness-type-2-5'
              : type === 4 ? 'uniqueness-type-4'
                : type === 'extended-4' ? 'uniqueness-extended-type-4'
                : type === 'extended-6' ? 'uniqueness-extended-type-6'
                : type === 'extended-7' ? 'uniqueness-extended-type-7'
                : type === 'extended-8' ? 'uniqueness-extended-type-8'
                : type === 'extended-9' ? 'uniqueness-extended-type-9'
                : type === 6 ? 'uniqueness-type-6'
                : type === 7 ? 'uniqueness-type-7'
                : type === 8 ? 'uniqueness-type-8'
                : type === 9 ? 'uniqueness-type-9'
              : family === 'extended-3' ? 'uniqueness-extended-type-3'
              : family === 'extended-3-xz' ? 'uniqueness-extended-type-3-xz'
              : family === 'extended-3-xy' ? 'uniqueness-extended-type-3-xy'
              : family === 'extended-3-chain' ? 'uniqueness-extended-type-3-chain'
              : family === '3b' ? 'uniqueness-type-3-xz'
                : family === '3c' ? 'uniqueness-type-3-xy'
                  : family === '3d' ? 'uniqueness-type-3-chain' : 'uniqueness-type-3';
          const report = await actions.runSearchWorker(operation, {
            candidateGrid, ...(fixedGrid ? { grid: fixedGrid } : {}),
          });
          if (candidateGridKey() !== searchedGridKey
            || (fixedGrid && JSON.stringify(state.grid || []) !== fixedGridKey)) {
            actions.setStatus(`${label} finished after the candidate grid changed; its result was not displayed.`, 'warn');
            return;
          }
          const gridReport = { ...report, candidateGridKey: searchedGridKey, fixedGridKey };
          if (type === 'extended-1') state.extendedType1Report = gridReport;
          else if (type === 'extended-2-5') state.extendedType2Report = gridReport;
          else if (type === 1) state.report = gridReport;
          else if (type === 2) state.type2Report = gridReport;
          else if (type === 4) state.type4Report = gridReport;
          else if (type === 'extended-4') state.extendedType4Report = gridReport;
          else if (type === 'extended-6') state.extendedType6Report = gridReport;
          else if (type === 'extended-7') state.extendedType7Report = gridReport;
          else if (type === 'extended-8') state.extendedType8Report = gridReport;
          else if (type === 'extended-9') state.extendedType9Report = gridReport;
          else if (type === 6) state.type6Report = gridReport;
          else if (type === 7) state.type7Report = gridReport;
          else if (type === 'double-guardian') state.doubleGuardianReport = gridReport;
          else if (type === 8) state.type8Report = gridReport;
          else if (type === 9) state.type9Report = gridReport;
          else if (family === 'extended-3') state.extendedType3Report = gridReport;
          else if (family === 'extended-3-xz') state.extendedType3XzReport = gridReport;
          else if (family === 'extended-3-xy') state.extendedType3XyReport = gridReport;
          else if (family === 'extended-3-chain') state.extendedType3ChainReport = gridReport;
          else if (family === '3b') state.type3XzReport = gridReport;
          else if (family === '3c') state.type3XyReport = gridReport;
          else if (family === '3d') state.type3ChainReport = gridReport;
          else state.type3Report = gridReport;
          const records = report.results || [];
          if (records.length) {
            const firstType = String(type).startsWith('extended-') ? type : records[0].type || type;
            state.activeType = firstType;
            if (type === 'extended-1') state.selectedExtendedType1Index = 0;
            else if (type === 'extended-2-5') state.selectedExtendedType2Index = 0;
            else if (firstType === 1) state.selectedIndex = 0;
            else if (firstType === 2) state.selectedType2Index = 0;
            else if (firstType === 5) state.selectedType5Index = 0;
            else if (type === 4) state.selectedType4Index = 0;
            else if (type === 'extended-4') state.selectedExtendedType4Index = 0;
            else if (type === 'extended-6') state.selectedExtendedType6Index = 0;
            else if (type === 'extended-7') state.selectedExtendedType7Index = 0;
            else if (type === 'extended-8') state.selectedExtendedType8Index = 0;
            else if (type === 'extended-9') state.selectedExtendedType9Index = 0;
            else if (type === 6) state.selectedType6Index = 0;
            else if (type === 7) state.selectedType7Index = 0;
            else if (firstType === 'double-guardian') state.selectedDoubleGuardianIndex = 0;
            else if (firstType === 8) state.selectedType8Index = 0;
            else if (firstType === 9) state.selectedType9Index = 0;
            else state.selectedType3Index = 0;
            state.activeStep = stepFromResult(records[0], firstType, family);
            actions.renderBoard();
          }
          render();
          actions.openReportPanel(resultElement(type, family));
          actions.setStatus(
            report.unsupportedVariants?.length
              ? `${label} is unavailable for the selected variants.`
              : records.length
                ? `${label} found ${records.length} result${records.length === 1 ? '' : 's'}.`
                : `${label} found no results.`,
            records.length ? 'ok' : 'warn',
          );
        } catch (error) {
          if (actions.isSearchCancelled(error)) return;
          if (type === 'extended-1') state.extendedType1Report = null;
          else if (type === 'extended-2-5') state.extendedType2Report = null;
          else if (type === 1) state.report = null;
          else if (type === 2) state.type2Report = null;
          else if (type === 4) state.type4Report = null;
          else if (type === 'extended-4') state.extendedType4Report = null;
          else if (type === 'extended-6') state.extendedType6Report = null;
          else if (type === 'extended-7') state.extendedType7Report = null;
          else if (type === 'extended-8') state.extendedType8Report = null;
          else if (type === 'extended-9') state.extendedType9Report = null;
          else if (type === 6) state.type6Report = null;
          else if (type === 7) state.type7Report = null;
          else if (type === 'double-guardian') state.doubleGuardianReport = null;
          else if (type === 8) state.type8Report = null;
          else if (type === 9) state.type9Report = null;
          else if (family === 'extended-3') state.extendedType3Report = null;
          else if (family === 'extended-3-xz') state.extendedType3XzReport = null;
          else if (family === 'extended-3-xy') state.extendedType3XyReport = null;
          else if (family === 'extended-3-chain') state.extendedType3ChainReport = null;
          else if (family === '3b') state.type3XzReport = null;
          else if (family === '3c') state.type3XyReport = null;
          else if (family === '3d') state.type3ChainReport = null;
          else state.type3Report = null;
          render();
          actions.setStatus(`Could not search ${label}: ${error.message || error}`, 'warn');
        } finally {
          actions.setBusy(false, searchToken);
        }
      }, 0);
    }

    function runAvoidable(type, event) {
      event?.preventDefault?.(); event?.stopPropagation?.();
      const candidateGrid = state.candidates.map(values => [...(values || [])]);
      const searchedGridKey = candidateGridKey(candidateGrid);
      const searchToken = actions.setBusy(true);
      const extendedAvoidable = type.startsWith('avoidable-extended-');
      const label = type === 'avoidable-extended-1' ? 'Avoidable Extended Unique Rectangle Type 1.1'
        : type === 'avoidable-extended-2-5' ? 'Avoidable Extended Unique Rectangle Type 2.1 | 5.1'
        : type === 'avoidable-extended-3-als' ? 'Avoidable Extended Unique Rectangle Type 3.1 - ALS'
          : type === 'avoidable-extended-3-xz' ? 'Avoidable Extended Unique Rectangle Type 3.1 - ALS-XZ'
            : type === 'avoidable-extended-3-xy' ? 'Avoidable Extended Unique Rectangle Type 3.1 - ALS-XY'
              : type === 'avoidable-extended-3-chain' ? 'Avoidable Extended Unique Rectangle Type 3.1 - ALS-Chain'
                : type === 'avoidable-extended-4' ? 'Avoidable Extended Unique Rectangle Type 4.1'
                  : type === 'avoidable-extended-6' ? 'Avoidable Extended Unique Rectangle Type 6.1'
                    : type === 'avoidable-extended-7' ? 'Avoidable Extended Unique Rectangle Type 7.1'
                      : type === 'avoidable-extended-8' ? 'Avoidable Extended Unique Rectangle Type 8.1'
                        : type === 'avoidable-extended-9' ? 'Avoidable Extended Unique Rectangle Type 9.1'
        : type === 'avoidable-1' ? 'Avoidable Unique Rectangle Type 1.1'
        : type === 'avoidable-2' ? 'Avoidable Unique Rectangle Type 2.1 | 5.1'
          : type === 'avoidable-4' ? 'Avoidable Unique Rectangle Type 4.1'
            : type === 'avoidable-6' ? 'Avoidable Unique Rectangle Type 6.1'
              : type === 'avoidable-7' ? 'Avoidable Unique Rectangle Type 7.1'
                : type === 'avoidable-8' ? 'Avoidable Unique Rectangle Type 8.1'
                : type === 'avoidable-9' ? 'Avoidable Unique Rectangle Type 9.1'
            : 'Avoidable Unique Rectangle Type 3.1 ' + ({'avoidable-3-als':'ALS','avoidable-3-xz':'ALS-XZ','avoidable-3-xy':'ALS-XY','avoidable-3-chain':'ALS-Chain','avoidable-3':'pseudo-cell'}[type] || 'ALS');
      actions.setStatus('Searching ' + label + '...');
      actions.scheduleSearch(async () => {
        try {
          const operation = type === 'avoidable-extended-1' ? 'avoidable-extended-uniqueness-type-1'
            : type === 'avoidable-extended-2-5' ? 'avoidable-extended-uniqueness-type-2-5'
            : type.startsWith('avoidable-extended-3-') ? 'avoidable-extended-uniqueness-type-3-' + type.slice('avoidable-extended-3-'.length)
            : type === 'avoidable-extended-4' ? 'avoidable-extended-uniqueness-type-4'
            : type === 'avoidable-extended-6' ? 'avoidable-extended-uniqueness-type-6'
            : type === 'avoidable-extended-7' ? 'avoidable-extended-uniqueness-type-7'
            : type === 'avoidable-extended-8' ? 'avoidable-extended-uniqueness-type-8'
            : type === 'avoidable-extended-9' ? 'avoidable-extended-uniqueness-type-9'
            : type === 'avoidable-1' ? 'avoidable-uniqueness-type-1'
            : type === 'avoidable-2' ? 'avoidable-uniqueness-type-2-5'
              : type === 'avoidable-3' ? 'avoidable-uniqueness-type-3'
                : type === 'avoidable-4' ? 'avoidable-uniqueness-type-4'
                : type === 'avoidable-6' ? 'avoidable-uniqueness-type-6'
                : type === 'avoidable-7' ? 'avoidable-uniqueness-type-7'
                : type === 'avoidable-8' ? 'avoidable-uniqueness-type-8'
                : type === 'avoidable-9' ? 'avoidable-uniqueness-type-9'
                : 'avoidable-uniqueness-type-3-' + type.slice('avoidable-3-'.length);
          const report = await actions.runSearchWorker(operation, {
            candidateGrid, grid: [...(state.grid || [])], givens: [...(state.originalGivens || [])],
          });
          if (candidateGridKey() !== searchedGridKey) return;
          if (extendedAvoidable) {
            state.avoidableExtendedReport = { ...report, candidateGridKey: searchedGridKey };
            state.avoidableExtendedSelectedIndex = report.results?.length ? 0 : null;
          } else {
            state.avoidableUrReport = { ...report, candidateGridKey: searchedGridKey };
            state.avoidableUrSelectedIndex = report.results?.length ? 0 : null;
          }
          if (report.results?.length) {
            const record = report.results[0];
            state.activeStep = { tech: record.tech, name: record.classification, desc: avoidableDescription(record),
              at: record.cells, digits: record.digits,
              elim: { items: core.eliminationItems({ items: record.eliminations || [] }, state.candidates) },
              avoidableRecord: record };
            actions.renderBoard();
          }
          renderAvoidable(extendedAvoidable ? 'eur' : 'ur');
          actions.openReportPanel(extendedAvoidable ? elements.avoidableEurResults : elements.avoidableUrResults);
          actions.setStatus(label + ' found ' + (report.results?.length || 0) + ' result' + (report.results?.length === 1 ? '' : 's') + '.', report.results?.length ? 'ok' : 'warn');
        } catch (error) {
          if (!actions.isSearchCancelled(error)) actions.setStatus('Could not search ' + label + ': ' + (error.message || error), 'warn');
        } finally { actions.setBusy(false, searchToken); }
      }, 0);
    }

    elements.button.addEventListener('click', event => run(1, event));
    elements.extendedType1Button?.addEventListener('click', event => run('extended-1', event));
    elements.extendedType2Button?.addEventListener('click', event => run('extended-2-5', event));
    elements.extendedType3Button?.addEventListener('click', event => run(3, event, 'extended-3'));
    elements.extendedType3XzButton?.addEventListener('click', event => run(3, event, 'extended-3-xz'));
    elements.extendedType3XyButton?.addEventListener('click', event => run(3, event, 'extended-3-xy'));
    elements.extendedType3ChainButton?.addEventListener('click', event => run(3, event, 'extended-3-chain'));
    elements.type2Button.addEventListener('click', event => run(2, event));
    elements.type4Button?.addEventListener('click', event => run(4, event));
    elements.extendedType4Button?.addEventListener('click', event => run('extended-4', event));
    elements.extendedType6Button?.addEventListener('click', event => run('extended-6', event));
    elements.extendedType7Button?.addEventListener('click', event => run('extended-7', event));
    elements.extendedType8Button?.addEventListener('click', event => run('extended-8', event));
    elements.extendedType9Button?.addEventListener('click', event => run('extended-9', event));
    elements.type6Button?.addEventListener('click', event => run(6, event));
    elements.type7Button?.addEventListener('click', event => run(7, event));
    elements.type8Button?.addEventListener('click', event => run(8, event));
    elements.doubleGuardianButton?.addEventListener('click', event => run('double-guardian', event));
    elements.type9Button?.addEventListener('click', event => run(9, event));
    elements.type3Button.addEventListener('click', event => run(3, event, '3a'));
    elements.type3XzButton.addEventListener('click', event => run(3, event, '3b'));
    elements.type3XyButton?.addEventListener('click', event => run(3, event, '3c'));
    elements.type3ChainButton?.addEventListener('click', event => run(3, event, '3d'));
    elements.avoidableUrType1Button?.addEventListener('click', event => runAvoidable('avoidable-1', event));
    elements.avoidableUrType2Button?.addEventListener('click', event => runAvoidable('avoidable-2', event));
    elements.avoidableUrType3AlsButton?.addEventListener('click', event => runAvoidable('avoidable-3-als', event));
    elements.avoidableUrType3XzButton?.addEventListener('click', event => runAvoidable('avoidable-3-xz', event));
    elements.avoidableUrType3XyButton?.addEventListener('click', event => runAvoidable('avoidable-3-xy', event));
    elements.avoidableUrType3ChainButton?.addEventListener('click', event => runAvoidable('avoidable-3-chain', event));
    elements.avoidableUrType4Button?.addEventListener('click', event => runAvoidable('avoidable-4', event));
    elements.avoidableUrType6Button?.addEventListener('click', event => runAvoidable('avoidable-6', event));
    elements.avoidableUrType7Button?.addEventListener('click', event => runAvoidable('avoidable-7', event));
    elements.avoidableUrType8Button?.addEventListener('click', event => runAvoidable('avoidable-8', event));
    elements.avoidableUrType9Button?.addEventListener('click', event => runAvoidable('avoidable-9', event));
    elements.avoidableEurType1Button?.addEventListener('click', event => runAvoidable('avoidable-extended-1', event));
    elements.avoidableEurType2Button?.addEventListener('click', event => runAvoidable('avoidable-extended-2-5', event));
    elements.avoidableEurType3AlsButton?.addEventListener('click', event => runAvoidable('avoidable-extended-3-als', event));
    elements.avoidableEurType3XzButton?.addEventListener('click', event => runAvoidable('avoidable-extended-3-xz', event));
    elements.avoidableEurType3XyButton?.addEventListener('click', event => runAvoidable('avoidable-extended-3-xy', event));
    elements.avoidableEurType3ChainButton?.addEventListener('click', event => runAvoidable('avoidable-extended-3-chain', event));
    elements.avoidableEurType4Button?.addEventListener('click', event => runAvoidable('avoidable-extended-4', event));
    elements.avoidableEurType6Button?.addEventListener('click', event => runAvoidable('avoidable-extended-6', event));
    elements.avoidableEurType7Button?.addEventListener('click', event => runAvoidable('avoidable-extended-7', event));
    elements.avoidableEurType8Button?.addEventListener('click', event => runAvoidable('avoidable-extended-8', event));
    elements.avoidableEurType9Button?.addEventListener('click', event => runAvoidable('avoidable-extended-9', event));
    function bindType3Menu(toggle, menu) {
      if (!toggle || !menu) return;
      toggle.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        menu.hidden = !menu.hidden;
        toggle.setAttribute('aria-expanded', String(!menu.hidden));
      });
      menu.addEventListener('click', event => event.stopPropagation());
    }
    bindType3Menu(elements.type3MenuToggle, elements.type3Menu);
    bindType3Menu(elements.avoidableEurType3MenuToggle, elements.avoidableEurType3Menu);
    bindType3Menu(elements.extendedType3MenuToggle, elements.extendedType3Menu);
    bindType3Menu(elements.avoidableUrType3MenuToggle, elements.avoidableUrType3Menu);
    return { run, render };
  }

  app.uniquenessSearch = { create, doubleGuardianStep, type9Step, type9Proofs, appendType9ProofOptions, type8ForcingProof };
})(window);
