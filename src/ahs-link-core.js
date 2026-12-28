(function (global) {
  'use strict';

  const core = global.StormDoku;
  if (!core) throw new Error('StormDoku core must load before ahs-link-core.js');
  if (!core.setTools) throw new Error('set-tools-core.js must load before ahs-link-core.js');
  if (!core.ahsConstructor) throw new Error('ahs-core.js must load before ahs-link-core.js');

  const { combinations, intersection, sortedUnique } = core.setTools;
  const AHS_RCC = 6;
  const AHS_LINK_TYPE_NAMES = [
    'BILOCAL',
    'CELL_TO_GROUP',
    'GROUP_TO_GROUP',
    'ERI',
    'ALS',
    'ALS_RCC',
    'AHS_RCC',
  ];
  let nextAhsLinkId = 0;

  function commonSectors(cells) {
    if (!cells.length) return [];
    return core.UNITS
      .map((unit, sector) => cells.every(cell => unit.includes(cell)) ? sector : -1)
      .filter(sector => sector >= 0);
  }

  function endpointSectors(ahs, cells, triggerSectors = []) {
    return sortedUnique([ahs.ahsSector, ...triggerSectors, ...commonSectors(cells)]);
  }

  function cellsSeeEachOther(left, right) {
    return !!left.length
      && !!right.length
      && left.every(a => right.every(b => a === b || core.peersOf(a).includes(b)));
  }

  function disjoint(left, right) {
    const seen = new Set(left);
    return right.every(cell => !seen.has(cell));
  }

  function outsideDigitsByCell(ahs) {
    const out = new Map();
    for (const rcc of ahs.rccList) {
      const digits = sortedUnique(rcc.rccDigits).filter(digit => !ahs.ahsDigits.includes(digit));
      if (digits.length) out.set(rcc.rccCell, digits);
    }
    return out;
  }

  // RCC cells are the neutral bridge between the two AHS sides.  They may
  // participate in the bridge, but they cannot be used as a witness or be
  // reported as an elimination for the RCC digit itself.
  function isAhsRccCandidate(ahs, cell, digit) {
    return (ahs.rccList || []).some(rcc =>
      rcc.rccCell === cell && (rcc.rccDigits || []).includes(digit));
  }

  function hiddenCellsAfterRemoving(cand, ahs, removedCells) {
    const removed = new Set(removedCells);
    const remaining = ahs.ahsAllCells.filter(cell => !removed.has(cell));
    if (remaining.length !== ahs.ahsDigits.length) return null;

    for (const digit of ahs.ahsDigits) {
      if (!remaining.some(cell => (cand[cell] || []).includes(digit))) return null;
    }

    return remaining;
  }

  function buildEndpoint(
    cand,
    ahs,
    triggerCells,
    removedCells,
    digits,
    digitCells,
    triggerKind,
    triggerLinkId,
    triggerSectors,
    effectiveDof,
    hiddenDigit,
    hiddenCell,
  ) {
    const remaining = ahs.ahsAllCells.filter(cell => !removedCells.includes(cell));
    if (!hiddenDigit || hiddenCell == null || !remaining.includes(hiddenCell)) return null;
    const endpointDigits = sortedUnique(digits);
    if (!endpointDigits.length) return null;

    const hiddenDigitCells = {};
    const rccDigitsByCell = {};
    hiddenDigitCells[hiddenDigit] = [hiddenCell];
    for (const cell of triggerCells) {
      const outsideDigits = sortedUnique((cand[cell] || []).filter(digit => !ahs.ahsDigits.includes(digit)));
      if (outsideDigits.length) rccDigitsByCell[cell] = outsideDigits;
    }

    return {
      ahsId: ahs.uniqueID,
      sourceDof: ahs.ahsDOF,
      effectiveDof,
      dofKeys: sortedUnique([effectiveDof, ahs.ahsDOF]),
      triggerKind,
      triggerLinkId,
      triggerSectors: sortedUnique(triggerSectors),
      digits: endpointDigits,
      rccDigits: endpointDigits,
      // AHS conveyance is cellular: Cells XOR RCC_Cells. The outside
      // candidates on the RCC cells are metadata for eliminations only.
      rccCells: [...triggerCells].sort((a, b) => a - b),
      conveyanceCells: [hiddenCell],
      cells: [hiddenCell],
      sectors: endpointSectors(ahs, [hiddenCell], triggerSectors),
      potentialElim: [...triggerCells].sort((a, b) => a - b),
      hiddenDigits: [hiddenDigit],
      hiddenCell,
      sourceAhsDigits: [...ahs.ahsDigits],
      sourceAhsCells: [...ahs.ahsAllCells],
      hiddenCells: [hiddenCell],
      digitCells,
      hiddenDigitCells,
      rccDigitsByCell,
    };
  }

  function buildEndpoints(cand, ahs, strongLinks) {
    if (ahs.ahsDigits.length <= 1) return [];
    if (ahs.ahsDOF < 1) return [];

    const outsideByCell = outsideDigitsByCell(ahs);
    const eligibleCells = ahs.ahsAllCells.filter(cell => (outsideByCell.get(cell) || []).length > 0);
    const endpoints = [];

    if (eligibleCells.length >= ahs.ahsDOF) {
      for (const cells of combinations(eligibleCells, ahs.ahsDOF)) {
        const digitCells = {};
        for (const cell of cells) {
          for (const digit of outsideByCell.get(cell) || []) {
            if (!digitCells[digit]) digitCells[digit] = [];
            digitCells[digit].push(cell);
          }
        }

        const remaining = ahs.ahsAllCells.filter(cell => !cells.includes(cell));
        for (const hiddenDigit of ahs.ahsDigits) {
          const hiddenCells = remaining.filter(cell => (cand[cell] || []).includes(hiddenDigit));
          if (hiddenCells.length !== 1) continue;
          const endpoint = buildEndpoint(
            cand,
            ahs,
            cells,
            cells,
            Object.keys(digitCells).map(Number),
            digitCells,
            'CELL',
            null,
            [],
            ahs.ahsDOF,
            hiddenDigit,
            hiddenCells[0],
          );
          if (endpoint) endpoints.push(endpoint);
        }
      }
    }

    // A type 0/1 strong link can cover every surplus cell of a larger AHS.
    // That reduction is itself a one-digit AHS-DOF endpoint, not merely an
    // external bridge to an already-built DOF node.
    if (ahs.ahsDOF > 1) {
      for (const link of strongLinks || []) {
        if (![0, 1].includes(Number(link.linkType))) continue;
        const startDigit = Number(link.startingDigits?.[0]);
        const linkDigit = Number(link.linkDigits?.[0]);
        if (!startDigit || startDigit !== linkDigit) continue;

        for (const triggerCells of [link.activeCells || [], link.linkedCells || []]) {
          if (triggerCells.length <= 1 || triggerCells.length !== ahs.ahsDOF) continue;
          if (!triggerCells.every(cell => ahs.ahsAllCells.includes(cell))) continue;
          if (ahs.ahsDigits.includes(startDigit)) continue;

          const remaining = ahs.ahsAllCells.filter(cell => !triggerCells.includes(cell));
          for (const hiddenDigit of ahs.ahsDigits) {
            const hiddenCells = remaining.filter(cell => (cand[cell] || []).includes(hiddenDigit));
            if (hiddenCells.length !== 1) continue;
            const endpoint = buildEndpoint(
              cand,
              ahs,
              triggerCells,
              triggerCells,
              [startDigit],
              { [startDigit]: [...triggerCells] },
              'STRONG_LINK',
              link.id,
              link.originSector || [],
              1,
              hiddenDigit,
              hiddenCells[0],
            );
            if (endpoint) endpoints.push(endpoint);
          }
        }
      }
    }

    // A digit outside the AHS set can remove every AHS cell that carries
    // that digit. If that reduction leaves a genuine hidden-single endpoint,
    // it is the second legal AHS conveyance form: external digit -> HS cell.
    const outsideDigits = sortedUnique(
      ahs.rccList.flatMap(rcc => rcc.rccDigits || []),
    );
    for (const removedDigit of outsideDigits) {
      const removedCells = ahs.rccList
        .filter(rcc => (rcc.rccDigits || []).includes(removedDigit))
        .map(rcc => rcc.rccCell);
      if (!removedCells.length || removedCells.length > ahs.ahsDOF) continue;

      const remaining = ahs.ahsAllCells.filter(cell => !removedCells.includes(cell));
      for (const hiddenDigit of ahs.ahsDigits) {
        const hiddenCells = remaining.filter(cell => (cand[cell] || []).includes(hiddenDigit));
        if (hiddenCells.length !== 1) continue;
        const digitCells = { [removedDigit]: [...removedCells] };
        const endpoint = buildEndpoint(
          cand,
          ahs,
          removedCells,
          removedCells,
          [removedDigit],
          digitCells,
          'DIGIT',
          null,
          [],
          removedCells.length,
          hiddenDigit,
          hiddenCells[0],
        );
        if (endpoint) endpoints.push(endpoint);
      }
    }

    const seen = new Set();
    return endpoints.filter(endpoint => {
      const key = endpointKey(endpoint);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function hsNode(ahs, endpoint) {
    return {
      uniqueID: ahs.uniqueID,
      sector: ahs.ahsSector,
      cells: [...ahs.ahsAllCells],
      digits: [...ahs.ahsDigits],
      originalCells: [...ahs.ahsAllCells],
      size: ahs.ahsSize,
      fox: ahs.ahsFOX,
      dof: ahs.ahsDOF,
      effectiveDof: endpoint.effectiveDof,
      dofKeys: [...endpoint.dofKeys],
      triggerKind: endpoint.triggerKind,
      reducedHs: {
        digit: endpoint.hiddenDigits[0] ?? null,
        cell: endpoint.hiddenCell ?? null,
        removedCells: [...endpoint.rccCells],
        removedDigits: [...endpoint.digits],
      },
      rccList: (ahs.rccList || []).map(rcc => ({
        cells: [rcc.rccCell],
        digits: [...(rcc.rccDigits || [])],
        sectors: [...(rcc.rccSectors || [])],
        potentialElim: [...(rcc.rccPotentialElim || [])],
      })),
      powerSet: ahs.PowerSet,
    };
  }

  function hiddenEliminationMap(cand, endpoint) {
    const out = {};
    for (const digit of endpoint.hiddenDigits) {
      const cells = endpoint.hiddenCells || [];
      out[digit] = core.setTools.peerPotentialEliminations
        ? core.setTools.peerPotentialEliminations(cand, digit, cells)
        : [...(endpoint.hiddenDigitCells[digit] || [])];
    }
    return out;
  }

  function endpointKey(endpoint) {
    return [
      endpoint.ahsId,
      endpoint.rccCells.join(','),
      endpoint.cells.join(','),
      endpoint.digits.join(','),
      endpoint.triggerKind,
      endpoint.triggerLinkId ?? '',
    ].join('|');
  }

  function linkKey(link) {
    return [
      link.linkType,
      link.HS_L.uniqueID,
      link.HS_R.uniqueID,
      link.C.digit ?? '',
      link.C.leftCells.join(','),
      link.C.rightCells.join(','),
      link.activeCells.join(','),
      link.startingDigits.join(','),
      link.linkedCells.join(','),
      link.linkDigits.join(','),
      endpointKey(link.RCC_Left),
      endpointKey(link.RCC_Right),
    ].join('|');
  }

  function addUnique(bucket, seen, link, maxLinks) {
    if (maxLinks !== undefined && seen.size >= maxLinks) return false;
    const key = linkKey(link);
    if (seen.has(key)) return true;
    seen.add(key);
    bucket.push(link);
    return true;
  }

  function hiddenDigitSectorMap(endpoint) {
    const out = {};
    for (const digit of endpoint.hiddenDigits) out[digit] = [...endpoint.sectors];
    return out;
  }

  function buildLink(cand, left, right, leftNode, bridge, rightNode) {
    return {
      id: nextAhsLinkId++,
      linkType: AHS_RCC,
      linkTypeName: 'AHS_RCC',
      originSector: [...bridge.sectors],
      conveyance: 'CELLS',
      startingDigits: [...left.hiddenDigits],
      activeCells: [...left.conveyanceCells],
      linkedCells: [...right.conveyanceCells],
      linkDigits: [...right.hiddenDigits],
      startCellsSector: hiddenDigitSectorMap(left),
      linkCellsSector: hiddenDigitSectorMap(right),
      startDigitSwapAvailable: [],
      endDigitSwapAvailable: [],
      potentialElimStart: hiddenEliminationMap(cand, left),
      potentialElimEnd: hiddenEliminationMap(cand, right),
      rccStartCells: [...left.rccCells],
      rccLinkedCells: [...right.rccCells],
      rccStartDigitsByCell: { ...left.rccDigitsByCell },
      rccLinkedDigitsByCell: { ...right.rccDigitsByCell },
      rightWeakLinks: [],
      leftWeakLinks: [],
      RCC_Left: left,
      HS_L: leftNode,
      C: bridge,
      HS_R: rightNode,
      RCC_Right: right,
      AHS_L: leftNode,
      AHS_R: rightNode,
    };
  }

  function directAhsNode(ahs) {
    return {
      uniqueID: ahs.uniqueID,
      sector: ahs.ahsSector,
      cells: [...ahs.ahsAllCells].sort((a, b) => a - b),
      digits: [...ahs.ahsDigits],
      originalCells: [...ahs.ahsAllCells].sort((a, b) => a - b),
      size: ahs.ahsSize,
      fox: ahs.ahsFOX,
      dof: ahs.ahsDOF,
      effectiveDof: ahs.ahsDOF,
      dofKeys: [ahs.ahsDOF],
      triggerKind: 'AHS_XZ',
      rccList: (ahs.rccList || []).map(rcc => ({
        cells: [rcc.rccCell],
        digits: [...(rcc.rccDigits || [])],
        sectors: [...(rcc.rccSectors || [])],
        potentialElim: [...(rcc.rccPotentialElim || [])],
      })),
      powerSet: ahs.PowerSet,
    };
  }

  function directAhsEndpoint(ahs) {
    return {
      ahsId: ahs.uniqueID,
      sourceDof: ahs.ahsDOF,
      effectiveDof: ahs.ahsDOF,
      dofKeys: [ahs.ahsDOF],
      digits: [...ahs.ahsDigits],
      rccDigits: [...ahs.ahsDigits],
      rccCells: [...ahs.ahsAllCells].sort((a, b) => a - b),
      conveyanceCells: [...ahs.ahsAllCells].sort((a, b) => a - b),
      cells: [...ahs.ahsAllCells].sort((a, b) => a - b),
      sectors: [ahs.ahsSector],
      potentialElim: [],
      hiddenDigits: [...ahs.ahsDigits],
      hiddenCells: [...ahs.ahsAllCells].sort((a, b) => a - b),
      hiddenDigitCells: {},
      rccDigitsByCell: {},
    };
  }

  // Firework reductions use the same digit in two AHSs. Do not require
  // disjoint digit sets or DOF 1: the intersection/arms certificate is exact.
  function buildAhsFireworkLinks(cand, ahsList, bucket, seen, opts) {
    if (!core.ahsFireworkBetween || !core.ahsXyHasPlacement) return true;
    const inventory = ahsList.filter(h => h.ahsDOF >= opts.minDof && h.ahsDOF <= opts.maxDof);
    const byId = new Map(inventory.map(h => [String(h.uniqueID), h]));
    // Carry the complete paired-AHS restriction through the AHS module.
    // The single-digit Firework links below remain available independently.
    if (core.findPairedAhsFireworks) {
      const paired = core.findPairedAhsFireworks(cand, inventory);
      for (const proof of paired.records) {
        if (opts.maxLinks && seen.size >= opts.maxLinks) return false;
        const [left,right] = proof.ahsRecords.map(s => inventory.find(h =>
          h.ahsSector === s.ahsSector && h.ahsDigits.join('') === s.ahsDigits.join('')
          && h.ahsAllCells.join(',') === s.ahsAllCells.join(',')));
        if (!left || !right) continue;
        const common = left.ahsAllCells.filter(c => right.ahsAllCells.includes(c));
        const bridge = {conveyance:'CELLS',digit:null,digits:[...proof.digits],
          restrictedDigits:[...proof.digits],leftCells:common,rightCells:common,
          sectors:[left.ahsSector,right.ahsSector]};
        const link = buildLink(cand,directAhsEndpoint(left),directAhsEndpoint(right),
          directAhsNode(left),bridge,directAhsNode(right));
        link.moduleKind='AHS_XZ';
        link.pairedAhsProof={digits:proof.digits,assignments:proof.assignments,sets:proof.ahsRecords};
        link.displayLeftRcc=link.displayRightRcc=proof.digits.join('');
        link.intrinsicEliminations=proof.eliminations;
        if (!addUnique(bucket,seen,link,opts.maxLinks)) return false;
      }
    }
    const proofs = core.iterateAhsFireworkXors
      ? core.iterateAhsFireworkXors(cand, inventory)
      : core.findFireworkXors(cand, {ahsList: inventory, onlyAhs:true});
    for (const proof of proofs) {
      if (opts.maxLinks && seen.size >= opts.maxLinks) return false;
      const [left,right] = proof.sources.sets.map(s => byId.get(String(s.id)));
      if (!left || !right) continue;
      const targets = [];
      const seats = [...new Set([...proof.left.cells,...proof.right.cells])];
      // A candidate seeing both XOR sides is excluded by the certificate.
      for (let cell = 0; cell < 81; cell++) {
        if (seats.includes(cell) || !cand[cell]?.includes(proof.digit)
          || !seats.every(seat => core.peersOf(cell).includes(seat))) continue;
        const forced = {cell,digit:proof.digit};
        targets.push(forced);
      }
      // Other digits can be excluded by the two AHS restrictions together.
      // Require each parent to permit the candidate on its own.
      if (!core.ahsXyHasPlacement(cand,[left,right])) continue;
      for (const cell of new Set([...left.ahsAllCells,...right.ahsAllCells])) {
        for (const digit of cand[cell] || []) {
          const forced = {cell,digit};
          if (targets.some(t => t.cell === cell && t.digit === digit)) continue;
          if (core.ahsXyHasPlacement(cand,[left],forced)
            && core.ahsXyHasPlacement(cand,[right],forced)
            && !core.ahsXyHasPlacement(cand,[left,right],forced)) targets.push(forced);
        }
      }
      if (!targets.length) continue;
      const bridge = {conveyance:'CELLS',digit:proof.digit,digits:[proof.digit],
        restrictedDigits:[proof.digit],leftCells:proof.left.cells,
        rightCells:proof.left.cells,sectors:proof.sources.sectors};
      const link = buildLink(cand,directAhsEndpoint(left),directAhsEndpoint(right),
        directAhsNode(left),bridge,directAhsNode(right));
      link.moduleKind = 'AHS_XZ';
      link.fireworkProof = proof;
      link.displayLeftRcc = link.displayRightRcc = String(proof.digit);
      link.intrinsicEliminations = targets;
      if (!addUnique(bucket,seen,link,opts.maxLinks)) return false;
    }
    return true;
  }

  // Two hidden sets may overlap in a cell even when their digit sets are
  // disjoint. Test the sector requirements together, preserving the shared
  // cell's single value. Neither parent alone may prove the reported removal.
  function buildAhsSharedCellXzLinks(cand, ahsList, bucket, seen, maxLinks) {
    if (!core.ahsXyHasPlacement) return true;
    const byCell = new Map();
    for (const ahs of ahsList) {
      if (ahs.ahsDOF !== 1 || ahs.ahsDigits.length < 2) continue;
      for (const cell of ahs.ahsAllCells) {
        if (!byCell.has(cell)) byCell.set(cell, []);
        byCell.get(cell).push(ahs);
      }
    }
    for (const [bridgeCell, list] of byCell) {
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        if (maxLinks && seen.size >= maxLinks) return false;
        const left = list[i], right = list[j];
        if (left.ahsSector === right.ahsSector
          || intersection(left.ahsAllCells, right.ahsAllCells).length !== 1
          || intersection(left.ahsDigits, right.ahsDigits).length) continue;
        const ld = left.ahsDigits.filter(d => cand[bridgeCell].includes(d));
        const rd = right.ahsDigits.filter(d => cand[bridgeCell].includes(d));
        if (!ld.length || !rd.length) continue;
        const targets = [];
        for (const cell of new Set([...left.ahsAllCells, ...right.ahsAllCells])) {
          for (const digit of cand[cell] || []) {
            const forced = { cell, digit };
            if (left.ahsDigits.includes(digit) && left.ahsAllCells.includes(cell)) continue;
            if (right.ahsDigits.includes(digit) && right.ahsAllCells.includes(cell)) continue;
            if (core.ahsXyHasPlacement(cand, [left], forced)
              && core.ahsXyHasPlacement(cand, [right], forced)
              && !core.ahsXyHasPlacement(cand, [left, right], forced)) targets.push(forced);
          }
        }
        if (!targets.length || !core.ahsXyHasPlacement(cand, [left, right])) continue;
        const bridge = { conveyance: 'CELLS', digit: null, digits: [], restrictedDigits: [],
          leftCells: [bridgeCell], rightCells: [bridgeCell], sectors: commonSectors([bridgeCell]) };
        const link = buildLink(cand, directAhsEndpoint(left), directAhsEndpoint(right),
          directAhsNode(left), bridge, directAhsNode(right));
        link.moduleKind = 'AHS_XZ';
        link.xzBridgeCell = bridgeCell;
        link.displayLeftRcc = ld.join('');
        link.displayRightRcc = rd.join('');
        link.intrinsicEliminations = targets;
        if (!addUnique(bucket, seen, link, maxLinks)) return false;
      }
    }
    return true;
  }

  function buildAhsXzLinks(cand, ahsList, bucket, seen, maxLinks) {
    // Overlap AHS-XZ: two DOF-1 hidden sets share cells and one common
    // hidden digit. Candidates outside their digit union are intrinsic elims.
    const byCell = new Map();
    for (const ahs of ahsList) {
      if (ahs.ahsDOF !== 1 || ahs.ahsDigits.length < 2) continue;
      for (const cell of ahs.ahsAllCells) {
        const list = byCell.get(cell) || [];
        list.push(ahs);
        byCell.set(cell, list);
      }
    }

    const pairs = new Map();
    for (const list of byCell.values()) {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const left = list[i];
          const right = list[j];
          if (left.uniqueID === right.uniqueID) continue;
          // Two AHSs from the same source sector do not form an independent
          // cross-sector XZ bridge; they only restate that sector's own
          // hidden-set coverage and flood the bounded link catalogue.
          if (left.ahsSector === right.ahsSector) continue;
          const key = [left.uniqueID, right.uniqueID].sort().join('|');
          if (!pairs.has(key)) pairs.set(key, [left, right]);
        }
      }
    }

    const pairList = [...pairs.values()].map(([left, right]) => {
      const overlap = intersection(left.ahsAllCells, right.ahsAllCells);
      const commonDigits = intersection(left.ahsDigits, right.ahsDigits);
      const commonCells = overlap.filter(cell =>
        commonDigits.length === 1 && (cand[cell] || []).includes(commonDigits[0]));
      const unionDigits = new Set([...left.ahsDigits, ...right.ahsDigits]);
      let intrinsicCount = 0;
      for (const cell of overlap) {
        for (const digit of cand[cell] || []) {
          if (!unionDigits.has(digit)) intrinsicCount += 1;
        }
      }
      return { left, right, overlap, commonDigits, commonCells, intrinsicCount };
    }).filter(pair => pair.overlap.length >= 2
      && pair.commonDigits.length === 1
      // The common hidden digit must have one, and only one, shared cell.
      // That cell is the HS endpoint; if it is present in both shared cells,
      // the pair has no single-cell HS reduction and is not an AHS-XZ link.
      && pair.commonCells.length === 1
      && pair.intrinsicCount > 0)
      .sort((a, b) => b.overlap.length - a.overlap.length
        || a.intrinsicCount - b.intrinsicCount
        || a.left.uniqueID.localeCompare(b.left.uniqueID)
        || a.right.uniqueID.localeCompare(b.right.uniqueID));

    for (const pair of pairList) {
      const { left, right, overlap, commonDigits, commonCells } = pair;

      const unionDigits = new Set([...left.ahsDigits, ...right.ahsDigits]);
      const intrinsicEliminations = [];
      for (const cell of overlap) {
        if (commonCells.includes(cell)) continue;
        for (const digit of cand[cell] || []) {
          if (!unionDigits.has(digit)) {
            intrinsicEliminations.push({ cell, digit });
          }
        }
      }
      if (!intrinsicEliminations.length) continue;

      const leftEndpoint = directAhsEndpoint(left);
      const rightEndpoint = directAhsEndpoint(right);
      const commonDigit = commonDigits[0];
      const bridge = {
        conveyance: 'CELLS',
        digit: commonDigit,
        digits: [commonDigit],
        restrictedDigits: [commonDigit],
        leftCells: [...commonCells],
        rightCells: [...commonCells],
        sectors: commonSectors(commonCells),
      };
      const link = {
        id: nextAhsLinkId++,
        linkType: AHS_RCC,
        linkTypeName: 'AHS_RCC',
        moduleKind: 'AHS_XZ',
        originSector: [...bridge.sectors],
        conveyance: 'CELLS',
        startingDigits: [...left.ahsDigits],
        activeCells: [...left.ahsAllCells],
        linkedCells: [...right.ahsAllCells],
        linkDigits: [...right.ahsDigits],
        startCellsSector: hiddenDigitSectorMap(leftEndpoint),
        linkCellsSector: hiddenDigitSectorMap(rightEndpoint),
        startDigitSwapAvailable: [],
        endDigitSwapAvailable: [],
        potentialElimStart: hiddenEliminationMap(cand, leftEndpoint),
        potentialElimEnd: hiddenEliminationMap(cand, rightEndpoint),
        rccStartCells: [...overlap],
        rccLinkedCells: [...overlap],
        rccStartDigitsByCell: {},
        rccLinkedDigitsByCell: {},
        rightWeakLinks: [],
        leftWeakLinks: [],
        RCC_Left: leftEndpoint,
        HS_L: directAhsNode(left),
        C: bridge,
        HS_R: directAhsNode(right),
        RCC_Right: rightEndpoint,
        intrinsicEliminations,
        displayLeftRcc: commonDigit,
        displayRightRcc: intrinsicEliminations[0].digit,
      };
      if (!addUnique(bucket, seen, link, maxLinks)) return false;
    }

    return true;
  }

  function buildAhsSingleRccXzLinks(cand, ahsList, bucket, seen, maxLinks) {
    // AHS-XZ through one shared RCC cell: two DOF-1 hidden sets share one
    // cell, and the shared cell carries one digit from each set. A reported
    // elimination is legal only when the two selected digits are mutual
    // witnesses: one occurrence sees every occurrence of the other digit in
    // each parent. This prevents the weaker, invalid "set equality" shortcut.
    const byCell = new Map();
    for (const ahs of ahsList) {
      if (ahs.ahsDOF !== 1 || ahs.ahsDigits.length < 2 || ahs.ahsDigits.length > 3) continue;
      for (const cell of ahs.ahsAllCells) {
        const list = byCell.get(cell) || [];
        list.push(ahs);
        byCell.set(cell, list);
      }
    }

    for (const list of byCell.values()) {
      for (let leftIndex = 0; leftIndex < list.length; leftIndex++) {
        const left = list[leftIndex];
        for (let rightIndex = leftIndex + 1; rightIndex < list.length; rightIndex++) {
          const right = list[rightIndex];
          if (left.ahsSector === right.ahsSector) continue;

          const overlap = intersection(left.ahsAllCells, right.ahsAllCells);
          if (overlap.length !== 1) continue;
          const bridgeCell = overlap[0];
          const rccCells = new Set([bridgeCell]);
          const leftBridge = left.ahsDigits.filter(digit => (cand[bridgeCell] || []).includes(digit));
          const rightBridge = right.ahsDigits.filter(digit => (cand[bridgeCell] || []).includes(digit));

          // A shared-cell AHS pair is a valid XZ bridge even when the digit
          // sets overlap. The shared cell carries the common bridge digits;
          // digits present only on one side remain exclusive to that AHS.
          // This is the AHS form used by
          // (18)r1c459 / (138)r1235c4.
          const commonDigits = intersection(left.ahsDigits, right.ahsDigits);
          const sharedCellOverlap = commonDigits.length > 0
            && (left.ahsDigits.every(digit => right.ahsDigits.includes(digit))
              || right.ahsDigits.every(digit => left.ahsDigits.includes(digit)));
          if (sharedCellOverlap && leftBridge.length && rightBridge.length) {
            const bridge = {
              conveyance: 'CELLS',
              digit: null,
              digits: [...commonDigits],
              restrictedDigits: [...commonDigits],
              leftCells: [bridgeCell],
              rightCells: [bridgeCell],
              sectors: commonSectors([bridgeCell]),
            };
            const nestedLink = buildLink(
              cand,
              directAhsEndpoint(left),
              directAhsEndpoint(right),
              directAhsNode(left),
              bridge,
              directAhsNode(right),
            );
            nestedLink.moduleKind = 'AHS_XZ';
            nestedLink.xzBridgeCell = bridgeCell;
            nestedLink.rccStartDigitsByCell = { [bridgeCell]: [...leftBridge] };
            nestedLink.rccLinkedDigitsByCell = { [bridgeCell]: [...rightBridge] };
            nestedLink.displayLeftRcc = leftBridge.join('');
            nestedLink.displayRightRcc = rightBridge.join('');

            // A shared-cell AHS bridge is conditional.  The cell is not a
            // single RCC digit: each value in the cell creates a separate
            // reduced-AHS branch.  Preserve those branches so the chain
            // walker can continue with the correct reduced cell/digit sets.
            const completeSharedAhsBranch = (ahs, branchDigit) => {
              const remainingCells = ahs.ahsAllCells.filter(cell => cell !== bridgeCell);
              const remainingDigits = ahs.ahsDigits.includes(branchDigit)
                ? ahs.ahsDigits.filter(digit => digit !== branchDigit)
                : [...ahs.ahsDigits];
              if (remainingCells.length < remainingDigits.length) return null;

              const cells = new Set(remainingCells);
              const digits = new Set(remainingDigits);
              const forced = [];
              let changed = true;
              while (changed) {
                changed = false;
                for (const digit of [...digits]) {
                  const positions = [...cells].filter(cell =>
                    (cand[cell] || []).includes(digit));
                  if (!positions.length) return null;
                  if (positions.length !== 1) continue;
                  const cell = positions[0];
                  forced.push({ cell, digit });
                  cells.delete(cell);
                  digits.delete(digit);
                  changed = true;
                }
              }
              return {
                remainingCells: [...cells].sort((a, b) => a - b),
                remainingDigits: [...digits].sort((a, b) => a - b),
                forced,
                sourceDigits: [...ahs.ahsDigits],
              };
            };

            const branchValues = sortedUnique(cand[bridgeCell] || []);
            const overlapBranches = branchValues.map(value => ({
              value,
              left: completeSharedAhsBranch(left, value),
              right: completeSharedAhsBranch(right, value),
            })).filter(branch => branch.left && branch.right);

            const branchSectorRestrictions = branch => {
              const restrictions = [];
              const leftDigits = branch.left.remainingDigits;
              const rightDigits = branch.right.remainingDigits;
              const commonRemainingDigits = intersection(leftDigits, rightDigits);
              const leftIsHs = branch.left.remainingCells.length === leftDigits.length
                && leftDigits.length > 0;
              const rightIsHs = branch.right.remainingCells.length === rightDigits.length
                && rightDigits.length > 0;
              if (!commonRemainingDigits.length || leftIsHs === rightIsHs) return restrictions;

              const hs = leftIsHs ? branch.left : branch.right;
              const ahs = leftIsHs ? branch.right : branch.left;
              for (const unit of core.UNITS || []) {
                const hsCells = hs.remainingCells.filter(cell => unit.includes(cell));
                const ahsCells = ahs.remainingCells.filter(cell => unit.includes(cell));
                if (!hsCells.length || !ahsCells.length) continue;
                const lockedCells = new Set([...hsCells, ...ahsCells]);
                const ahsRows = new Set(ahsCells.map(cell => Math.floor(cell / 9)));
                const ahsCols = new Set(ahsCells.map(cell => cell % 9));
                const cells = unit.filter(cell => {
                  if (cell === bridgeCell || lockedCells.has(cell)) return false;
                  // Keep the restriction on the AHS side of the shared
                  // sector. For the b2 example this is exactly r2/r3c56;
                  // the unrelated r1c6 cell is not part of the reduction.
                  return ahsRows.has(Math.floor(cell / 9)) || ahsCols.has(cell % 9);
                });
                if (cells.length) restrictions.push({
                  cells,
                  digits: [...commonRemainingDigits],
                });
              }
              return restrictions;
            };

            const branchDofRestrictions = branch => {
              const restrictions = [];
              const leftIsHs = branch.left.remainingCells.length === branch.left.remainingDigits.length
                && branch.left.remainingDigits.length > 0;
              const rightIsHs = branch.right.remainingCells.length === branch.right.remainingDigits.length
                && branch.right.remainingDigits.length > 0;
              if (leftIsHs === rightIsHs) return restrictions;
              const hs = leftIsHs ? branch.left : branch.right;
              const ahs = leftIsHs ? branch.right : branch.left;
              const sharedAhsCells = new Set();
              for (const unit of core.UNITS || []) {
                const hsCells = hs.remainingCells.filter(cell => unit.includes(cell));
                const ahsCells = ahs.remainingCells.filter(cell => unit.includes(cell));
                if (!hsCells.length || !ahsCells.length) continue;
                for (const cell of ahsCells) sharedAhsCells.add(cell);
              }
              const digits = Array.from({ length: 9 }, (_, index) => index + 1)
                .filter(digit => !ahs.sourceDigits.includes(digit));
              const cells = ahs.remainingCells.filter(cell => !sharedAhsCells.has(cell));
              if (cells.length && digits.length) restrictions.push({ cells, digits });
              return restrictions;
            };

            const branchEliminations = branch => {
              const result = new Set();
              for (const side of [branch.left, branch.right]) {
                for (const assignment of side.forced) {
                  for (const digit of cand[assignment.cell] || []) {
                    if (digit !== assignment.digit && assignment.cell !== bridgeCell) {
                      result.add(`${assignment.cell}:${digit}`);
                    }
                  }
                  for (const cell of core.peersOf(assignment.cell)) {
                    if (cell !== bridgeCell && (cand[cell] || []).includes(assignment.digit)) {
                      result.add(`${cell}:${assignment.digit}`);
                    }
                  }
                }
              }

              // When one branch reduces one parent to an HS and the other
              // parent remains an AHS, their common digits are locked into
              // the cells of each set inside any shared sector. Candidates
              // of those digits in the rest of that sector are restricted.
              for (const restriction of branchSectorRestrictions(branch)) {
                for (const cell of restriction.cells) {
                  for (const digit of restriction.digits) {
                    if ((cand[cell] || []).includes(digit)) result.add(`${cell}:${digit}`);
                  }
                }
              }
              return result;
            };

            const branchSets = overlapBranches.map(branchEliminations);
            const commonKeys = branchSets.length
              ? [...branchSets[0]].filter(key => branchSets.every(set => set.has(key)))
              : [];
            nestedLink.overlapBranches = overlapBranches.map(branch => ({
              value: branch.value,
              left: {
                cells: [...branch.left.remainingCells],
                digits: [...branch.left.remainingDigits],
                forced: branch.left.forced.map(item => ({ ...item })),
              },
              right: {
                cells: [...branch.right.remainingCells],
                digits: [...branch.right.remainingDigits],
                forced: branch.right.forced.map(item => ({ ...item })),
              },
              dofRestrictions: branchDofRestrictions(branch),
              sectorRestrictions: branchSectorRestrictions(branch),
            }));
            nestedLink.intrinsicEliminations = commonKeys.map(key => {
              const [cell, digit] = key.split(':').map(Number);
              return { cell, digit };
            });
            // The shared-cell reduction is itself the AHS-XZ proof. Keep
            // the geometric sector restrictions and bridge exclusions on
            // the link so the root search can report it even when some
            // target cells are already solved. The chain evaluator still
            // filters these against live candidates before publishing.
            const proofEliminations = [];
            for (const branch of overlapBranches) {
              for (const restriction of branchSectorRestrictions(branch)) {
                for (const cell of restriction.cells) {
                  for (const digit of restriction.digits) {
                    proofEliminations.push({ cell, digit });
                  }
                }
              }
              for (const restriction of branchDofRestrictions(branch)) {
                for (const cell of restriction.cells) {
                  for (const digit of restriction.digits) {
                    proofEliminations.push({ cell, digit });
                  }
                }
              }
            }
            for (const digit of Array.from({ length: 9 }, (_, index) => index + 1)) {
              if (!branchValues.includes(digit)) proofEliminations.push({ cell: bridgeCell, digit });
            }
            const proofKeys = new Set(nestedLink.intrinsicEliminations.map(item => `${item.cell}:${item.digit}`));
            for (const item of proofEliminations) {
              const key = `${item.cell}:${item.digit}`;
              if (!proofKeys.has(key)) {
                proofKeys.add(key);
                nestedLink.intrinsicEliminations.push(item);
              }
            }
            nestedLink.branchEliminations = Object.fromEntries(
              overlapBranches.map(branch => [
                String(branch.value),
                [...branchEliminations(branch)].map(key => {
                  const [cell, digit] = key.split(':').map(Number);
                  return { cell, digit };
                }),
              ]),
            );
            nestedLink.branchDigits = branchValues;
            nestedLink.bridgeCellExclusions = Array.from({ length: 9 }, (_, index) => index + 1)
              .filter(digit => !branchValues.includes(digit));
            if (!addUnique(bucket, seen, nestedLink, maxLinks)) return false;
            continue;
          }

          if (leftBridge.length !== 1 || rightBridge.length !== 1) continue;

          // A one-cell RCC is a walkable AHS edge only when the shared cell
          // is a genuine bivalue.  A larger candidate set is not an RCC
          // bridge: allowing it here consumes the link budget with invalid
          // continuations and can hide the legal bivalue case.
          if ((cand[bridgeCell] || []).length === 2) {
            const bridge = {
              conveyance: 'CELLS',
              digit: null,
              digits: [],
              restrictedDigits: [],
              leftCells: [bridgeCell],
              rightCells: [bridgeCell],
              sectors: commonSectors([bridgeCell]),
            };
            const directLink = buildLink(
              cand,
              directAhsEndpoint(left),
              directAhsEndpoint(right),
              directAhsNode(left),
              bridge,
              directAhsNode(right),
            );
            directLink.moduleKind = 'AHS_XZ';
            directLink.xzBridgeCell = bridgeCell;
            directLink.rccStartDigitsByCell = { [bridgeCell]: [leftBridge[0]] };
            directLink.rccLinkedDigitsByCell = { [bridgeCell]: [rightBridge[0]] };
            directLink.displayLeftRcc = leftBridge[0];
            directLink.displayRightRcc = rightBridge[0];
            if (!addUnique(bucket, seen, directLink, maxLinks)) return false;
          }

          const emit = (source, target, sourceBridge, targetBridge) => {
            const forcedAssignments = (ahs, bridgeDigit) => {
            const remainingCells = ahs.ahsAllCells.filter(cell => cell !== bridgeCell);
            const remainingDigits = ahs.ahsDigits.filter(digit => digit !== bridgeDigit);
            const assignments = [];
            const cells = new Set(remainingCells);
            const digits = new Set(remainingDigits);

            // The RCC is neutral.  Once its value is selected, remove that
            // cell (and, when applicable, its AHS digit), then complete only
            // the hidden singles forced by the sector-digit side.
            let changed = true;
            while (changed) {
              changed = false;
              for (const digit of [...digits]) {
                const positions = [...cells].filter(cell =>
                  (cand[cell] || []).includes(digit));
                if (!positions.length) return null;
                if (positions.length !== 1) continue;
                const cell = positions[0];
                assignments.push({ cell, digit });
                cells.delete(cell);
                digits.delete(digit);
                changed = true;
              }
            }
            return assignments;
          };

          const branchEliminations = bridgeDigit => {
            const leftAssignments = forcedAssignments(left, bridgeDigit);
            const rightAssignments = forcedAssignments(right, bridgeDigit);
            // This RCC branch is impossible for at least one parent AHS. It
            // is not a worker error and must not be spread as an array.
            if (!leftAssignments || !rightAssignments) return null;
            const assignments = [
              ...leftAssignments,
              ...rightAssignments,
            ];
            if (!assignments.length) return new Set();
            const result = new Set();
            for (const assignment of assignments) {
              // A forced hidden single also excludes every other candidate
              // from its own cell.  Those cell-level eliminations are needed
              // when the opposite RCC branch forces the same target cell to
              // a different digit.
              for (const digit of cand[assignment.cell] || []) {
                if (digit !== assignment.digit && assignment.cell !== bridgeCell) {
                  result.add(`${assignment.cell}:${digit}`);
                }
              }
              const peers = core.peersOf(assignment.cell);
              for (const cell of [assignment.cell, ...peers]) {
                // Only the shared RCC cell is neutral.  Other AHS cells may
                // also carry outside candidates in their catalogue, but they
                // remain valid targets for the branch's peer eliminations.
                if (cell === bridgeCell) continue;
                if ((cand[cell] || []).includes(assignment.digit)) {
                  result.add(`${cell}:${assignment.digit}`);
                }
              }
            }
            return result;
          };

          const branchValues = sortedUnique([leftBridge[0], rightBridge[0]]);
          const branchSets = branchValues
            .map(branchEliminations)
            .filter(Boolean);
          if (!branchSets.length) return true;
          const commonKeys = branchSets.length
            ? [...branchSets[0]].filter(key => branchSets.every(set => set.has(key)))
            : [];
          const uniqueEliminations = commonKeys.map(key => {
            const [cell, digit] = key.split(':').map(Number);
            return { cell, digit };
          });
          if (!uniqueEliminations.length) return true;

                const leftEndpoint = directAhsEndpoint(source);
                const rightEndpoint = directAhsEndpoint(target);
                const bridge = {
                  conveyance: 'CELLS',
                  digit: null,
                  digits: [],
                  restrictedDigits: [],
                  leftCells: [bridgeCell],
                  rightCells: [bridgeCell],
                  sectors: commonSectors([bridgeCell]),
                };
                const link = {
              id: nextAhsLinkId++,
              linkType: AHS_RCC,
              linkTypeName: 'AHS_RCC',
              moduleKind: 'AHS_XZ',
              originSector: [...bridge.sectors],
              conveyance: 'CELLS',
              startingDigits: [...source.ahsDigits],
              activeCells: [...source.ahsAllCells],
              linkedCells: [...target.ahsAllCells],
              linkDigits: [...target.ahsDigits],
              startCellsSector: hiddenDigitSectorMap(leftEndpoint),
              linkCellsSector: hiddenDigitSectorMap(rightEndpoint),
              startDigitSwapAvailable: [],
              endDigitSwapAvailable: [],
              potentialElimStart: hiddenEliminationMap(cand, leftEndpoint),
              potentialElimEnd: hiddenEliminationMap(cand, rightEndpoint),
              rccStartCells: [bridgeCell],
              rccLinkedCells: [bridgeCell],
              rccStartDigitsByCell: { [bridgeCell]: [sourceBridge] },
              rccLinkedDigitsByCell: { [bridgeCell]: [targetBridge] },
              rightWeakLinks: [],
              leftWeakLinks: [],
              RCC_Left: leftEndpoint,
              HS_L: directAhsNode(source),
              C: bridge,
              HS_R: directAhsNode(target),
              RCC_Right: rightEndpoint,
              intrinsicEliminations: uniqueEliminations,
              displayLeftRcc: sourceBridge,
              displayRightRcc: targetBridge,
              xzBridgeCell: bridgeCell,
                };
                if (!addUnique(bucket, seen, link, maxLinks)) return false;
            return true;
          };

          if (!emit(left, right, leftBridge[0], rightBridge[0])) return false;
          if (!emit(right, left, rightBridge[0], leftBridge[0])) return false;
        }
      }
    }
    return true;
  }

  function buildAhsTwoRccXzLinks(cand, ahsList, bucket, seen, maxLinks) {
    // Two-cell RCC AHS-XZ ring. Both AHSs must expose the same two overlap
    // cells, and every reported target must see both RCC cells.
    for (let leftIndex = 0; leftIndex < ahsList.length; leftIndex++) {
      const left = ahsList[leftIndex];
      if (left.ahsDOF !== 1) continue;
      for (let rightIndex = leftIndex + 1; rightIndex < ahsList.length; rightIndex++) {
        const right = ahsList[rightIndex];
        if (right.ahsDOF !== 1) continue;
        if (left.ahsSector === right.ahsSector) continue;
        if (intersection(left.ahsDigits, right.ahsDigits).length) continue;
        const rccCells = intersection(left.ahsAllCells, right.ahsAllCells);
        if (rccCells.length !== 2) continue;
        if (!rccCells.every(cell => {
          const values = cand[cell] || [];
          return left.ahsDigits.some(digit => values.includes(digit))
            && right.ahsDigits.some(digit => values.includes(digit));
        })) continue;
        const seesBoth = cell => rccCells.every(rcc =>
          cell === rcc || core.peersOf(cell).includes(rcc));
        const eliminations = [];

        for (const cell of left.ahsAllCells.filter(value => !rccCells.includes(value))) {
          if (!seesBoth(cell)) continue;
          for (const digit of cand[cell] || []) {
            if (!left.ahsDigits.includes(digit)) {
              eliminations.push({ cell, digit });
            }
          }
        }
        for (const cell of right.ahsAllCells.filter(value => !rccCells.includes(value))) {
          if (!seesBoth(cell)) continue;
          for (const digit of cand[cell] || []) {
            if (left.ahsDigits.includes(digit)) {
              eliminations.push({ cell, digit });
            }
          }
        }

        const uniqueEliminations = eliminations.filter((item, index, all) =>
          all.findIndex(other => other.cell === item.cell && other.digit === item.digit) === index);
        if (!uniqueEliminations.length) continue;

        // An AHS-XZ elimination can reduce one of the participating cells to
        // a solved candidate.  That truth is part of the same deduction, so
        // propagate it to peers before publishing the result.
        const removedByCell = new Map();
        for (const item of uniqueEliminations) {
          const removed = removedByCell.get(item.cell) || new Set();
          removed.add(item.digit);
          removedByCell.set(item.cell, removed);
        }
        const propagated = [...uniqueEliminations];
        for (const [cell, removed] of removedByCell) {
          const remaining = (cand[cell] || []).filter(digit => !removed.has(digit));
          if (remaining.length !== 1) continue;
          const solvedDigit = remaining[0];
          for (const peer of core.peersOf(cell)) {
            if ((cand[peer] || []).includes(solvedDigit)
              && !rccCells.includes(peer)) {
              propagated.push({ cell: peer, digit: solvedDigit });
            }
          }
        }
        const allEliminations = propagated.filter((item, index, all) =>
          all.findIndex(other => other.cell === item.cell && other.digit === item.digit) === index);

        // A ring also closes the RCC cells themselves. Each shared cell is
        // restricted to the union of the digits the two AHS parents can
        // place there; every other candidate in that cell is disproved.
        for (const cell of rccCells) {
          const keepDigits = sortedUnique([
            ...left.ahsDigits.filter(digit => (cand[cell] || []).includes(digit)),
            ...right.ahsDigits.filter(digit => (cand[cell] || []).includes(digit)),
          ]);
          if (keepDigits.length < 2) continue;
          for (const digit of cand[cell] || []) {
            if (!keepDigits.includes(digit)) allEliminations.push({ cell, digit });
          }
        }

        const leftEndpoint = directAhsEndpoint(left);
        const rightEndpoint = directAhsEndpoint(right);
        const bridge = {
          conveyance: 'CELLS',
          digit: null,
          digits: [],
          restrictedDigits: [],
          leftCells: [...rccCells],
          rightCells: [...rccCells],
          sectors: commonSectors(rccCells),
        };
        const link = buildLink(
          cand,
          leftEndpoint,
          rightEndpoint,
          directAhsNode(left),
          bridge,
          directAhsNode(right),
        );
        link.moduleKind = 'AHS_XZ_RING';
        link.ringRccCells = [...rccCells];
        link.rccStartDigitsByCell = Object.fromEntries([...rccCells].map(cell => [
          cell,
          left.ahsDigits.filter(digit => (cand[cell] || []).includes(digit)),
        ]));
        link.rccLinkedDigitsByCell = Object.fromEntries([...rccCells].map(cell => [
          cell,
          right.ahsDigits.filter(digit => (cand[cell] || []).includes(digit)),
        ]));
        link.intrinsicEliminations = allEliminations;
        link.displayLeftRcc = left.ahsDigits.join('');
        link.displayRightRcc = right.ahsDigits.join('');
        if (!addUnique(bucket, seen, link, maxLinks)) return false;
      }
    }
    return true;
  }

  function buildAhsTwoRccBranchXzLinks(cand, ahsList, bucket, seen, maxLinks) {
    // When two AHS parents share two cells, the sector-digit connector is a
    // branch constraint: each RCC assignment must leave both parents with a
    // valid hidden-set completion.  A candidate which belongs to no valid
    // branch is the AHS-XZ elimination.  The RCC cells themselves remain
    // neutral witnesses; only candidates disproved by all valid branches
    // are reported.
    for (let leftIndex = 0; leftIndex < ahsList.length; leftIndex++) {
      const left = ahsList[leftIndex];
      if (left.ahsDOF !== 1) continue;
      for (let rightIndex = leftIndex + 1; rightIndex < ahsList.length; rightIndex++) {
        const right = ahsList[rightIndex];
        if (right.ahsDOF !== 1 || left.ahsSector === right.ahsSector) continue;
        if (intersection(left.ahsDigits, right.ahsDigits).length !== 1) continue;
        if (left.ahsDigits.length > 3 || right.ahsDigits.length > 3) continue;
        if (left.ahsAllCells.length > 4 || right.ahsAllCells.length > 4) continue;

        const rccCells = intersection(left.ahsAllCells, right.ahsAllCells);
        if (rccCells.length !== 2) continue;
        if (rccCells.some(cell => (cand[cell] || []).length !== 2)) continue;
        if (!rccCells.every(cell => {
          const values = cand[cell] || [];
          return left.ahsDigits.some(digit => values.includes(digit))
            && right.ahsDigits.some(digit => values.includes(digit));
        })) continue;
        // The RCC candidates are neutral.  Values outside either AHS digit
        // set still have to be tested: they can make one parent impossible,
        // which is precisely how a candidate such as r9c7<>4 is disproved.
        const values = rccCells.map(cell => [...(cand[cell] || [])]);
        if (values.some(list => !list.length)) continue;

        const validBranches = [];
        for (const first of values[0]) {
          for (const second of values[1]) {
            const assignment = [
              { cell: rccCells[0], digit: first },
              { cell: rccCells[1], digit: second },
            ];
            const completes = ahs => {
              const used = assignment
                .filter(item => ahs.ahsDigits.includes(item.digit))
                .map(item => item.digit);
              if (new Set(used).size !== used.length) return null;
              const remainingCells = ahs.ahsAllCells
                .filter(cell => !rccCells.includes(cell));
              const remainingDigits = ahs.ahsDigits
                .filter(digit => !used.includes(digit));
              // AHS completion may leave extra cells after all hidden digits
              // have been assigned.  It is invalid only when fewer cells
              // remain than required digits.
              if (remainingCells.length < remainingDigits.length) return null;

              const cells = new Set(remainingCells);
              const digits = new Set(remainingDigits);
              const forced = [];
              let changed = true;
              while (changed) {
                changed = false;
                for (const digit of [...digits]) {
                  const positions = [...cells].filter(cell =>
                    (cand[cell] || []).includes(digit));
                  if (!positions.length) return null;
                  if (positions.length !== 1) continue;
                  const cell = positions[0];
                  forced.push({ cell, digit });
                  cells.delete(cell);
                  digits.delete(digit);
                  changed = true;
                }
              }
              return { forced, cells, digits };
            };

            const leftCompletion = completes(left);
            const rightCompletion = completes(right);
            if (leftCompletion && rightCompletion) {
              validBranches.push({ assignment, forced: [
                ...leftCompletion.forced,
                ...rightCompletion.forced,
              ] });
            }
          }
        }
        if (!validBranches.length) continue;

        const usedByValidBranch = new Set(validBranches.flatMap(branch =>
          branch.assignment.map(item => `${item.cell}:${item.digit}`)));
        const eliminations = [];
        for (const cell of rccCells) {
          for (const digit of cand[cell] || []) {
            if (!usedByValidBranch.has(`${cell}:${digit}`)) {
              eliminations.push({ cell, digit });
            }
          }
        }

        // Forced sector-digit completions also produce ordinary peer
        // eliminations, but only when the same elimination survives every
        // valid RCC branch.
        const branchEliminations = validBranches.map(branch => {
          const result = new Set();
          for (const forced of branch.forced) {
            for (const digit of cand[forced.cell] || []) {
              if (digit !== forced.digit && !rccCells.includes(forced.cell)) {
                result.add(`${forced.cell}:${digit}`);
              }
            }
            for (const peer of core.peersOf(forced.cell)) {
              if (rccCells.includes(peer)) continue;
              if ((cand[peer] || []).includes(forced.digit)) {
                result.add(`${peer}:${forced.digit}`);
              }
            }
          }
          return result;
        });
        if (branchEliminations.length) {
          const common = [...branchEliminations[0]]
            .filter(key => branchEliminations.every(set => set.has(key)));
          for (const key of common) {
            const [cell, digit] = key.split(':').map(Number);
            eliminations.push({ cell, digit });
          }
        }

        const intrinsicEliminations = eliminations.filter((item, index, all) =>
          all.findIndex(other => other.cell === item.cell && other.digit === item.digit) === index);
        if (!intrinsicEliminations.length) continue;

        const bridge = {
          conveyance: 'CELLS',
          digit: null,
          digits: [],
          restrictedDigits: [],
          leftCells: [...rccCells],
          rightCells: [...rccCells],
          sectors: commonSectors(rccCells),
        };
        const link = buildLink(
          cand,
          directAhsEndpoint(left),
          directAhsEndpoint(right),
          directAhsNode(left),
          bridge,
          directAhsNode(right),
        );
        link.moduleKind = 'AHS_XZ_RING';
        link.ringRccCells = [...rccCells];
        link.rccStartDigitsByCell = Object.fromEntries([...rccCells].map(cell => [
          cell,
          left.ahsDigits.filter(digit => (cand[cell] || []).includes(digit)),
        ]));
        link.rccLinkedDigitsByCell = Object.fromEntries([...rccCells].map(cell => [
          cell,
          right.ahsDigits.filter(digit => (cand[cell] || []).includes(digit)),
        ]));
        link.intrinsicEliminations = intrinsicEliminations;
        link.displayLeftRcc = left.ahsDigits.join('');
        link.displayRightRcc = right.ahsDigits.join('');
        if (!addUnique(bucket, seen, link, maxLinks)) return false;
      }
    }
    return true;
  }

  function indexedBridgeRefs(entries, onProgress = null) {
    const refsByKey = new Map();

    for (let entryIndex = 0; entryIndex < entries.length; entryIndex += 1) {
      if (entryIndex % 16 === 0) {
        onProgress?.({ stage: 'ahs-links-refs', nodesChecked: entryIndex });
      }
      const entry = entries[entryIndex];
      for (const endpoint of entry.endpoints) {
        for (const sector of commonSectors(endpoint.rccCells)) {
          const key = `${sector}`;
          const refs = refsByKey.get(key) || [];
          refs.push({ entry, endpoint, cells: [...endpoint.rccCells], sector });
          refsByKey.set(key, refs);
        }
      }
    }

    return refsByKey;
  }

  function makeBridgePair(leftRef, rightRef) {
    if (leftRef.entry.index === rightRef.entry.index) return null;
    if (intersection(leftRef.entry.ahs.ahsAllCells, rightRef.entry.ahs.ahsAllCells).length > 1) return null;
    if (!cellsSeeEachOther(leftRef.cells, rightRef.cells)) return null;

    const [left, right] = leftRef.entry.index < rightRef.entry.index
      ? [leftRef, rightRef]
      : [rightRef, leftRef];

    return {
      leftEntry: left.entry,
      rightEntry: right.entry,
      left: left.endpoint,
      right: right.endpoint,
      bridge: {
        conveyance: 'CELLS',
        digit: null,
        digits: [],
        restrictedDigits: [],
        leftCells: [...left.cells],
        rightCells: [...right.cells],
        sectors: sortedUnique([
          left.sector,
          ...intersection(left.endpoint.sectors, right.endpoint.sectors),
          ...commonSectors([...left.cells, ...right.cells]),
        ]),
      },
    };
  }

  function addLinksForBridgePair(bucket, seen, bridgePair, maxLinks, cand) {
    const link = buildLink(
      cand,
      bridgePair.left,
      bridgePair.right,
      hsNode(bridgePair.leftEntry.ahs, bridgePair.left),
      bridgePair.bridge,
      hsNode(bridgePair.rightEntry.ahs, bridgePair.right),
    );
    link.moduleKind = 'AHS_XY';
    return addUnique(bucket, seen, link, maxLinks);
  }

  function indexedBridgePairs(entries, onProgress = null) {
    const refsByKey = indexedBridgeRefs(entries, onProgress);
    const pairs = new Map();
    let refsChecked = 0;

    for (const refs of refsByKey.values()) {
      for (let leftIndex = 0; leftIndex < refs.length; leftIndex++) {
        const leftRef = refs[leftIndex];
        for (let rightIndex = leftIndex + 1; rightIndex < refs.length; rightIndex++) {
          refsChecked += 1;
          if (refsChecked % 512 === 0) {
            onProgress?.({ stage: 'ahs-links-index', refsChecked });
          }
          const rightRef = refs[rightIndex];
          const bridgePair = makeBridgePair(leftRef, rightRef);
          if (!bridgePair) continue;

          const key = `${bridgePair.leftEntry.index}|${bridgePair.rightEntry.index}`;
          const list = pairs.get(key) || [];
          list.push(bridgePair);
          pairs.set(key, list);
        }
      }
    }

    onProgress?.({ stage: 'ahs-links-index', refsChecked, bridgePairGroups: pairs.size });
    return pairs;
  }

  // Distributed AHS-XZ: the two DOF-1 AHSs need not share a cell.  A
  // common X digit can be carried by mutually seeing candidate cells on the
  // two AHS sides, while a second common digit is eliminated wherever every
  // occurrence in either AHS sees the target.  This is the AHS counterpart
  // of the disjoint ALS-XZ pass; keeping it here makes the link available to
  // every consumer of the AHS link inventory.
  function buildAhsDistributedXzLinks(cand, ahsList, strongLinks, bucket, seen, maxLinks) {
    // A distributed RCC is a relation between the two hidden sets. It does
    // not require a separate ordinary strong link elsewhere on the board.
    if (core.ahsXyHasPlacement) {
      const byDigit = new Map();
      for (const ahs of ahsList) {
        if (ahs.ahsDOF !== 1 || ahs.ahsDigits.length < 2) continue;
        for (const digit of ahs.ahsDigits) {
          const previous = byDigit.get(digit) || [];
          previous.push(ahs);
          byDigit.set(digit, previous);
        }
      }
      function* distributedPairs() {
        for (const [digit, entries] of byDigit) {
          for (let i = 0; i < entries.length; i++) for (let j = i + 1; j < entries.length; j++) {
            const left = entries[i], right = entries[j];
            if (left.ahsSector === right.ahsSector) continue;
            const common = intersection(left.ahsDigits, right.ahsDigits);
            // Visit a pair once. Z may belong to only one parent.
            if (!common.length || common[0] !== digit
              || intersection(left.ahsAllCells, right.ahsAllCells).length) continue;
            yield [left, right, common];
          }
        }
      }
      for (const [left, right, common] of distributedPairs()) {
        if (maxLinks && seen.size >= maxLinks) return false;
        const bridgeWitnesses = [];
        for (const digit of common) {
          const a = left.ahsAllCells.filter(c => cand[c].includes(digit));
          const b = right.ahsAllCells.filter(c => cand[c].includes(digit));
          for (const x of a) for (const y of b) {
            if (core.peersOf(x).includes(y)) bridgeWitnesses.push({ digit, left: x, right: y });
          }
        }
        if (!bridgeWitnesses.length) continue;
        const leftCells = new Set(left.ahsAllCells), rightCells = new Set(right.ahsAllCells);
        const digits = sortedUnique([...left.ahsDigits, ...right.ahsDigits]);
        const candidates = new Set([...leftCells, ...rightCells]);
        for (const c of [...candidates]) for (const p of core.peersOf(c)) candidates.add(p);
        const eliminations = [];
        for (const cell of candidates) for (const digit of cand[cell] || []) {
          if (!digits.includes(digit)) continue;
          const forced = { cell, digit };
          if (core.ahsXyHasPlacement(cand, [left], forced)
            && core.ahsXyHasPlacement(cand, [right], forced)
            && !core.ahsXyHasPlacement(cand, [left, right], forced)) eliminations.push(forced);
        }
        if (!eliminations.length || !core.ahsXyHasPlacement(cand, [left, right])) continue;
        const witness = bridgeWitnesses[0];
        const bridge = { conveyance: 'CELLS', digit: witness.digit, digits: [witness.digit],
          restrictedDigits: [witness.digit], leftCells: [witness.left], rightCells: [witness.right],
          sectors: commonSectors([witness.left, witness.right]) };
        const link = buildLink(cand, directAhsEndpoint(left), directAhsEndpoint(right),
          directAhsNode(left), bridge, directAhsNode(right));
        link.moduleKind = 'AHS_XZ';
        link.distributed = true;
        link.bridgeWitnesses = bridgeWitnesses;
        link.displayLeftRcc = witness.digit;
        link.displayRightRcc = eliminations[0].digit;
        link.intrinsicEliminations = eliminations;
        if (!addUnique(bucket, seen, link, maxLinks)) return false;
      }
    }
    const pairable = ahsList.filter(ahs =>
      ahs.ahsDOF === 1
      && (ahs.ahsDigits || []).length >= 2
      && (ahs.ahsAllCells || []).length > 0,
    );

    const peerElims = (digit, cells) => {
      if (!cells.length || !core.setTools.peerPotentialEliminations) return [];
      return core.setTools.peerPotentialEliminations(cand, digit, cells)
        .filter(cell => !cells.includes(cell));
    };

    const bridgeSectors = (leftCells, rightCells) => sortedUnique(
      [...leftCells, ...rightCells].flatMap(left =>
        rightCells.flatMap(right => commonSectors([left, right]))),
    );

    for (let leftIndex = 0; leftIndex < pairable.length; leftIndex++) {
      if (maxLinks !== undefined && seen.size >= maxLinks) return false;
      const left = pairable[leftIndex];
      for (let rightIndex = leftIndex + 1; rightIndex < pairable.length; rightIndex++) {
        if (maxLinks !== undefined && seen.size >= maxLinks) return false;
        const right = pairable[rightIndex];
        if (left.ahsSector === right.ahsSector) continue;

        const overlap = intersection(left.ahsAllCells, right.ahsAllCells);
        if (overlap.length > 1) continue;
        const commonDigits = intersection(left.ahsDigits, right.ahsDigits);
        if (commonDigits.length < 2) continue;

        for (const x of commonDigits) {
          const leftXCells = left.ahsAllCells.filter(cell => (cand[cell] || []).includes(x));
          const rightXCells = right.ahsAllCells.filter(cell => (cand[cell] || []).includes(x));
          if (!leftXCells.length || !rightXCells.length) continue;

          // The X bridge is cellular, not a grouped all-occurrences bridge.
          // AHS-XZ may select one witness on each side even when another
          // occurrence of X exists elsewhere in either AHS.
          for (const leftXCell of leftXCells) {
            for (const rightXCell of rightXCells) {
              if (!cellsSeeEachOther([leftXCell], [rightXCell])) continue;

              for (const z of commonDigits) {
                if (z === x) continue;
                const leftZ = left.ahsAllCells.filter(cell => (cand[cell] || []).includes(z));
                const rightZ = right.ahsAllCells.filter(cell => (cand[cell] || []).includes(z));
                if (!leftZ.length || !rightZ.length) continue;

                // The Eureka link names selected Z witnesses. A target only
                // needs to see one witness on each side; requiring it to see
                // every Z occurrence rejects valid distributed AHS-XZs.
                const witnessPairs = [];
                for (const leftZCell of leftZ) {
                  for (const rightZCell of rightZ) {
                    const leftElims = peerElims(z, [leftZCell]);
                    const rightElims = peerElims(z, [rightZCell]);
                    const cells = intersection(leftElims, rightElims)
                      .filter(cell => !left.ahsAllCells.includes(cell)
                        && !right.ahsAllCells.includes(cell));
                    if (cells.length) witnessPairs.push({
                      leftZCell,
                      rightZCell,
                      cells,
                    });
                  }
                }
                if (!witnessPairs.length) continue;
                const intrinsicEliminations = sortedUnique(
                  witnessPairs.flatMap(pair => pair.cells),
                ).map(cell => ({ cell, digit: z }));

                // The distributed form carries one ordinary type-0/1
                // continuation from an AHS witness to the outside.  This is
                // the second parenthesised link in the Eureka notation; it
                // prevents a bare pair of peer cells from being promoted to
                // an AHS-XZ without the required strong-link support.
                const supportingStrongLink = (strongLinks || []).find(link => {
                  if (![0, 1].includes(Number(link.linkType))) return false;
                  const digit = Number(link.startingDigits?.[0]);
                  if (![x, z].includes(digit)
                    || link.linkDigits?.length !== 1
                    || Number(link.linkDigits[0]) !== digit) return false;
                  const sides = [link.activeCells || [], link.linkedCells || []];
                  return sides.some((inside, index) => {
                    const outside = sides[index ^ 1];
                    return inside.some(cell => left.ahsAllCells.includes(cell)
                      || right.ahsAllCells.includes(cell))
                      && outside.some(cell => !left.ahsAllCells.includes(cell)
                        && !right.ahsAllCells.includes(cell));
                  });
                });
                if (!supportingStrongLink) continue;

                const leftEndpoint = directAhsEndpoint(left);
                const rightEndpoint = directAhsEndpoint(right);
                const bridge = {
                  conveyance: 'CELLS',
                  digit: x,
                  digits: [x],
                  restrictedDigits: [x],
                  leftCells: [leftXCell],
                  rightCells: [rightXCell],
                  sectors: bridgeSectors([leftXCell], [rightXCell]),
                };
                const link = buildLink(
                  cand,
                  leftEndpoint,
                  rightEndpoint,
                  directAhsNode(left),
                  bridge,
                  directAhsNode(right),
                );
                link.moduleKind = 'AHS_XZ';
                link.entrySideSubset = directAhsNode(left);
                link.exitSideSubset = directAhsNode(right);
                link.rccBridgeCells = [leftXCell, rightXCell];
                link.rccStartCells = [leftXCell];
                link.rccLinkedCells = [rightXCell];
                link.rccStartDigitsByCell = { [leftXCell]: [x] };
                link.rccLinkedDigitsByCell = { [rightXCell]: [x] };
                link.zWitnessPairs = witnessPairs.map(pair => ({
                  leftCell: pair.leftZCell,
                  rightCell: pair.rightZCell,
                }));
                link.displayLeftRcc = x;
                link.displayRightRcc = z;
                link.intrinsicEliminations = intrinsicEliminations;
                link.distributed = true;
                link.supportingStrongLinkId = supportingStrongLink.id;
                if (!addUnique(bucket, seen, link, maxLinks)) return false;
              }
            }
          }
        }
      }
    }
    return true;
  }

  function buildAhsLinks(cand, options = {}) {
    nextAhsLinkId = 0;
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;
    const opts = {
      minDof: Number.isInteger(options.minDof) ? Math.max(1, options.minDof) : 1,
      maxDof: Number.isInteger(options.maxDof) ? Math.max(1, Math.min(3, options.maxDof)) : 3,
      strictSingleCommon: options.strictSingleCommon ?? false,
      mode: options.mode === 'xy' ? 'xy' : 'all',
      maxLinks: Number.isInteger(options.maxLinks) && options.maxLinks > 0 ? options.maxLinks : undefined,
    };
    const ahsList = options.ahsList || core.ahsConstructor(cand, {
      maxSize: 8, maxSizeFox: 7, includeComposite: true, onProgress,
    });
    const strongSet = options.strongLinkSet
      || (core.buildStrongLinks ? core.buildStrongLinks(cand) : []);
    const strongLinks = core.flattenStrongLinks
      ? core.flattenStrongLinks(strongSet)
      : (Array.isArray(strongSet) && strongSet.length && Array.isArray(strongSet[0])
        ? strongSet.flat()
        : strongSet);
    const buckets = Array.from({ length: AHS_RCC + 1 }, () => []);
    const endpointEntries = ahsList
      .map((ahs, index) => {
        if (index % 16 === 0) onProgress?.({ stage: 'ahs-links-endpoints', nodesChecked: index });
        return {
          index,
          ahs,
          endpoints: buildEndpoints(cand, ahs, strongLinks)
            .filter(endpoint => endpoint.dofKeys.some(dof => dof >= opts.minDof && dof <= opts.maxDof)),
        };
      })
      .filter(entry => entry.endpoints.length > 1);
    const seen = new Set();

    if (!buildAhsFireworkLinks(cand, ahsList, buckets[AHS_RCC], seen, opts)) return buckets;

    if (opts.mode !== 'xy') {
      if (!buildAhsSharedCellXzLinks(cand, ahsList, buckets[AHS_RCC], seen, opts.maxLinks)) return buckets;
      // Build the bounded, exact RCC/XZ forms first.  The distributed pass
      // is much broader and can otherwise consume the shared link budget
      // before these direct AHS-XZ objects are even considered.
      if (!buildAhsTwoRccBranchXzLinks(cand, ahsList, buckets[AHS_RCC], seen, opts.maxLinks)) return buckets;
      if (!buildAhsTwoRccXzLinks(cand, ahsList, buckets[AHS_RCC], seen, opts.maxLinks)) return buckets;
      if (!buildAhsXzLinks(cand, ahsList, buckets[AHS_RCC], seen, opts.maxLinks)) return buckets;
      if (!buildAhsSingleRccXzLinks(cand, ahsList, buckets[AHS_RCC], seen, opts.maxLinks)) return buckets;
      if (!buildAhsDistributedXzLinks(
        cand,
        ahsList,
        strongLinks,
        buckets[AHS_RCC],
        seen,
        opts.maxLinks,
      )) return buckets;
    }

    if (opts.mode === 'xy') {
      // AHS-XY uses the two modular endpoint bridges: a shared-cell bridge
      // and a locked-position/sector bridge. The indexed path constructs
      // those bridges first, then combines the remaining valid reductions
      // on each parent. Keep it isolated from the AHS-XZ catalogue.
      const bridgePairs = indexedBridgePairs(endpointEntries, onProgress);
      let bridgePairsChecked = 0;
      for (const pairs of bridgePairs.values()) {
        for (const bridgePair of pairs) {
          bridgePairsChecked += 1;
          if (bridgePairsChecked % 128 === 0) {
            onProgress?.({ stage: 'ahs-links-bridges', bridgePairsChecked });
          }
          if (!addLinksForBridgePair(
            buckets[AHS_RCC],
            seen,
            bridgePair,
            opts.maxLinks,
            cand,
          )) return buckets;
        }
      }
      onProgress?.({ stage: 'ahs-links-bridges', bridgePairsChecked });
      return buckets;
    }
    // The exact RCC passes above are the AHS-XZ catalogue.  The older broad
    // overlap generator is deliberately not mixed into this search: it can
    // exhaust the bounded link budget with non-RCC overlaps and mask the
    // sector-digit cases this engine is meant to report.

    // AHS modular links are built from the two reductions themselves:
    // {RCC_L, HS_L | C | HS_R, RCC_R}.  The old bridge-first code selected
    // one pair of reduction cells and then combined it with every other
    // endpoint on both parents.  That produced unrelated RCC/HS pairs and
    // an effectively unbounded Cartesian product.  Pair only the exact
    // left/right reductions being tested.
    for (let leftIndex = 0; leftIndex < endpointEntries.length; leftIndex++) {
      if (opts.maxLinks && seen.size >= opts.maxLinks) return buckets;
      const leftEntry = endpointEntries[leftIndex];
      for (let rightIndex = leftIndex + 1; rightIndex < endpointEntries.length; rightIndex++) {
        if (opts.maxLinks && seen.size >= opts.maxLinks) return buckets;
        const rightEntry = endpointEntries[rightIndex];
        const parentOverlap = intersection(leftEntry.ahs.ahsAllCells, rightEntry.ahs.ahsAllCells);
        if (parentOverlap.length !== 1) continue;

        const pairCandidates = opts.strictSingleCommon ? [] : null;
        let validPairCount = 0;
        for (const leftEndpoint of leftEntry.endpoints) {
          for (const rightEndpoint of rightEntry.endpoints) {
            if (opts.maxLinks && seen.size >= opts.maxLinks) return buckets;
            if (!leftEndpoint.rccCells.length || !rightEndpoint.rccCells.length) continue;
            const sharedRcc = intersection(leftEndpoint.rccCells, rightEndpoint.rccCells);
            if (sharedRcc.length !== 1 || sharedRcc[0] !== parentOverlap[0]) continue;
            // The modular AHS edge is carried by the two surviving hidden
            // singles.  Their cells are the AHS equivalent of ALS's
            // restricted common; removed trigger cells alone do not connect
            // two parent modules.
            if (leftEndpoint.hiddenCell == null || rightEndpoint.hiddenCell == null) continue;
            if (!cellsSeeEachOther([leftEndpoint.hiddenCell], [rightEndpoint.hiddenCell])) continue;
            if (!cellsSeeEachOther(leftEndpoint.rccCells, rightEndpoint.rccCells)) continue;

            const bridge = {
              conveyance: 'CELLS',
              digit: null,
              digits: [],
              restrictedDigits: [],
              leftCells: [leftEndpoint.hiddenCell],
              rightCells: [rightEndpoint.hiddenCell],
              sectors: sortedUnique([
                ...leftEndpoint.sectors,
                ...rightEndpoint.sectors,
                ...commonSectors([
                  leftEndpoint.hiddenCell,
                  rightEndpoint.hiddenCell,
                ]),
              ]),
            };
            validPairCount += 1;
            if (opts.strictSingleCommon) {
              pairCandidates.push({ leftEndpoint, rightEndpoint, bridge });
              continue;
            }

            // AHS-XY does not require a unique common bridge. Emit each
            // validated pair immediately so rejected/duplicate combinations
            // are never retained in a temporary Cartesian-product array.
            const link = buildLink(
              cand,
              leftEndpoint,
              rightEndpoint,
              hsNode(leftEntry.ahs, leftEndpoint),
              bridge,
              hsNode(rightEntry.ahs, rightEndpoint),
            );
            link.moduleKind = 'AHS_XY';
            if (!addUnique(buckets[AHS_RCC], seen, link, opts.maxLinks)) return buckets;
          }
        }

        if (!opts.strictSingleCommon || validPairCount !== 1) continue;

        for (const candidate of pairCandidates) {
          const link = buildLink(
            cand,
            candidate.leftEndpoint,
            candidate.rightEndpoint,
            hsNode(leftEntry.ahs, candidate.leftEndpoint),
            candidate.bridge,
            hsNode(rightEntry.ahs, candidate.rightEndpoint),
          );
          link.moduleKind = 'AHS_XZ';
          if (!addUnique(buckets[AHS_RCC], seen, link, opts.maxLinks)) return buckets;
        }
      }
    }

    return buckets;
  }

  function flattenAhsLinks(linkset) {
    return linkset.flat();
  }

  core.AHS_RCC = AHS_RCC;
  core.AHS_LINK_TYPE_NAMES = AHS_LINK_TYPE_NAMES;
  core.buildAhsLinks = buildAhsLinks;
  core.ahsLinkConstructor = buildAhsLinks;
  core.flattenAhsLinks = flattenAhsLinks;
})(globalThis);

