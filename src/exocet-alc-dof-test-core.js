(function (global) {
  'use strict';

  const core = global.StormDoku;

  const sorted = values => [...new Set(values || [])].sort((a, b) => a - b);
  const key = values => sorted(values).join(',');
  const hasAll = (haystack, needles) => {
    const set = new Set(haystack || []);
    return (needles || []).every(value => set.has(value));
  };

  function nodeCells(node) {
    return sorted(node?.cells || node?.alsAllCells || node?.ahsAllCells || []);
  }

  function nodeDigits(node) {
    return sorted(node?.digits || node?.alsDigits || node?.ahsDigits || []);
  }

  function rootNodes(root, family) {
    return [root?.hub, root?.primaryA, ...(root?.auxiliary || [])]
      .filter(Boolean)
      .map(node => ({
        ...node,
        family: node.family || family,
        cells: nodeCells(node),
        digits: nodeDigits(node),
        sourceRoot: root,
      }));
  }

  function collectNodes(report, family) {
    return (report?.results || []).flatMap(root => rootNodes(root, family));
  }

  function lineCells(lines) {
    return sorted((lines || []).flatMap(line => core.UNITS?.[line] || []));
  }

  function eliminationKey(item) {
    return `${item.cell}:${item.digit}`;
  }

  function compareEliminations(expected, actual) {
    const expectedKeys = new Set((expected || []).map(eliminationKey));
    const actualKeys = new Set((actual || []).map(eliminationKey));
    return {
      matched: [...expectedKeys].filter(item => actualKeys.has(item)).sort(),
      missing: [...expectedKeys].filter(item => !actualKeys.has(item)).sort(),
      extra: [...actualKeys].filter(item => !expectedKeys.has(item)).sort(),
    };
  }

  function nodeSummary(node) {
    return {
      id: node.id,
      family: node.family,
      cells: node.cells,
      digits: node.digits,
      dof: node.alsDOF ?? node.ahsDOF ?? node.dof ?? null,
      sector: node.sector ?? node.ahsSector ?? node.alsSector ?? null,
      eliminations: (node.eliminations || []).map(item => ({ cell: item.cell, digit: item.digit })),
    };
  }

  function sameHouse(left, right) {
    return (core.UNITS || []).some(unit => unit.includes(left) && unit.includes(right));
  }

  function conflicts(left, right) {
    if (left.cell === right.cell) return left.digit !== right.digit;
    return left.digit === right.digit && sameHouse(left.cell, right.cell);
  }

  function enumerateOccupancies(candidateGrid, cells, limit = 20000) {
    const ordered = [...cells].sort((left, right) =>
      (candidateGrid[left] || []).length - (candidateGrid[right] || []).length);
    const assignments = [];
    const current = [];
    const used = new Set();
    let truncated = false;
    const visit = index => {
      if (assignments.length >= limit) {
        truncated = true;
        return;
      }
      if (index === ordered.length) {
        assignments.push(current.map(item => ({ ...item })));
        return;
      }
      const cell = ordered[index];
      for (const digit of candidateGrid[cell] || []) {
        if (used.has(digit)) continue;
        used.add(digit);
        current.push({ cell, digit });
        visit(index + 1);
        current.pop();
        used.delete(digit);
        if (truncated) return;
      }
    };
    visit(0);
    return { assignments, truncated };
  }

  function compatibleAssignments(left, right) {
    return left.every(a => right.every(b => !conflicts(a, b)));
  }

  function collectionCanPlace(candidateGrid, nodes, forced, options = {}) {
    const assignmentSets = nodes.map(node => enumerateOccupancies(
      candidateGrid,
      node.cells,
      options.assignmentLimit ?? 20000,
    ));
    if (assignmentSets.some(item => item.truncated || !item.assignments.length)) {
      return { possible: false, truncated: assignmentSets.some(item => item.truncated), assignments: 0 };
    }
    let completeAssignments = 0;
    const selected = [];
    const visit = index => {
      if (index === assignmentSets.length) {
        completeAssignments += 1;
        return true;
      }
      for (const assignment of assignmentSets[index].assignments) {
        if (forced && nodes[index].cells.includes(forced.cell)
          && !assignment.some(item => item.cell === forced.cell && item.digit === forced.digit)) continue;
        if (selected.some(previous => !compatibleAssignments(previous, assignment))) continue;
        selected.push(assignment);
        if (visit(index + 1)) {
          selected.pop();
          return true;
        }
        selected.pop();
      }
      return false;
    };
    const possible = visit(0);
    return { possible, truncated: false, assignments: completeAssignments };
  }

  function collectionEliminations(candidateGrid, nodes, options = {}) {
    const cells = sorted(nodes.flatMap(node => node.cells));
    const eliminations = [];
    for (const cell of cells) {
      for (const digit of candidateGrid[cell] || []) {
        const result = collectionCanPlace(candidateGrid, nodes, { cell, digit }, options);
        if (!result.possible && !result.truncated) eliminations.push({ cell, digit });
      }
    }
    return eliminations;
  }

  function choose(items, count, callback, start = 0, selected = []) {
    if (selected.length === count) {
      callback([...selected]);
      return;
    }
    for (let index = start; index <= items.length - (count - selected.length); index += 1) {
      selected.push(items[index]);
      choose(items, count, callback, index + 1, selected);
      selected.pop();
    }
  }

  // A collection match is structural, not merely a same-digit match. Keep
  // this cheap compatibility test ahead of the occupancy enumeration.
  function compatibleCover(als, ahs, targetSet, mixedDof) {
    if (key(als.digits) !== key(ahs.digits)) return false;
    if (als.sector === ahs.sector) return false;
    if (!mixedDof && als.dof !== ahs.dof) return false;
    if (targetSet?.size && ![...targetSet].some(cell => (ahs.cells || []).includes(cell))) return false;
    return true;
  }

  function findDofCollections(candidateGrid, options = {}) {
    const alsConstructs = (options.alsList || core.alsConstructor(candidateGrid, {
      maxSizeDOF: options.alsMaxCells ?? 6,
      maxSizeFox: options.alsMaxDigits ?? 6,
    })).map(node => ({ ...node, family: 'ALS', cells: nodeCells(node), digits: nodeDigits(node),
      sector: node.sector ?? node.alsSector, dof: node.dof ?? node.alsDOF }))
      .filter(node => node.dof ?? node.alsDOF ? (node.dof ?? node.alsDOF) > 0 : false);
    // Mixed AHS/LS expansion is deliberately guarded.  It is useful when a
    // verified Exocet already supplied its target cells, but it is too broad
    // to run as an ordinary unrestricted theory search.
    const hasVerifiedTargets = Array.isArray(options.targetCells) && options.targetCells.length > 0;
    const includeLockedSets = options.includeLockedSets === true && hasVerifiedTargets;
    const includeMixedDof = options.includeMixedDof === true && hasVerifiedTargets;
    const ahsConstructs = (options.ahsList || core.ahsConstructor(candidateGrid, {
      maxSize: options.ahsMaxCells ?? 8,
      maxSizeFox: options.ahsMaxDigits ?? 7,
    })).map(node => ({ ...node, family: includeLockedSets && (node.ahsDOF ?? node.dof) === 0 ? 'LS' : 'AHS', cells: nodeCells(node), digits: nodeDigits(node),
      sector: node.sector ?? node.ahsSector, dof: node.dof ?? node.ahsDOF }))
      .filter(node => Number.isFinite(node.dof) && (includeLockedSets || node.dof > 0));
    const ahsByShape = new Map();
    const ahsByShapeAndTarget = new Map();
    for (const node of ahsConstructs) {
      const shape = `${key(node.digits)}|${node.dof ?? node.ahsDOF}`;
      const bucket = ahsByShape.get(shape) || [];
      bucket.push(node);
      ahsByShape.set(shape, bucket);
      for (const target of options.targetCells || []) {
        if (!node.cells.includes(target)) continue;
        const targetKey = `${key(node.digits)}|${node.dof ?? node.ahsDOF}|${target}`;
        const targetBucket = ahsByShapeAndTarget.get(targetKey) || [];
        targetBucket.push(node);
        ahsByShapeAndTarget.set(targetKey, targetBucket);
      }
    }
    const minAhs = options.minAhs ?? 3;
    const maxAhs = options.maxAhs ?? minAhs;
    const requestedDigits = options.digitsFilter ? key(options.digitsFilter) : null;
    const records = [];
    const seen = new Set();
    for (const als of alsConstructs) {
      if (requestedDigits && key(als.digits) !== requestedDigits) continue;
      if (Number.isInteger(options.alsDof) && als.dof !== options.alsDof) continue;
      const shape = `${key(als.digits)}|${als.dof ?? als.alsDOF}`;
      const targetSet = new Set(options.targetCells || []);
      let pool;
      if (targetSet.size) {
        // Different AHS nodes may cover different targets. Union the indexed
        // buckets, then let the existing selection check require all targets.
        const targetBuckets = [...targetSet].flatMap(target => includeMixedDof
          ? ahsConstructs.filter(node => key(node.digits) === key(als.digits)
            && node.cells.includes(target))
          : ahsByShapeAndTarget.get(`${key(als.digits)}|${als.dof}|${target}`) || []);
        pool = [...new Map(targetBuckets.map(node => [node.id ?? node.uniqueID, node])).values()];
      } else {
        pool = includeMixedDof
          ? ahsConstructs.filter(node => key(node.digits) === key(als.digits))
          : (ahsByShape.get(shape) || []);
      }
      pool = pool.filter(node => compatibleCover(als, node, targetSet, includeMixedDof));
      for (let count = minAhs; count <= maxAhs; count += 1) {
        choose(pool, count, selected => {
          const sectors = selected.map(node => node.sector);
          if (new Set(sectors).size !== sectors.length) return;
          const nodes = [als, ...selected];
          if (options.targetCells && !options.targetCells.every(cell =>
            nodes.slice(1).some(node => node.cells.includes(cell)))) return;
          const nodeKey = nodes.map(node => `${node.family}:${node.id ?? node.uniqueID}`).sort().join('|');
          if (seen.has(nodeKey)) return;
          seen.add(nodeKey);
          const eliminations = collectionEliminations(candidateGrid, nodes, options);
          if (!eliminations.length) return;
          records.push({
            technique: 'ALC-DOF Exocet-equivalence collection',
            name: includeLockedSets ? 'ALS/AHS/LS DOF collection' : 'ALS/AHS DOF collection',
            nodes: nodes.map(nodeSummary),
            digits: key(als.digits),
            eliminations,
          });
        });
        if (records.length >= (options.maxResults ?? 100)) break;
      }
      if (records.length >= (options.maxResults ?? 100)) break;
    }
    return {
      results: records.slice(0, options.maxResults ?? 100),
      inventory: { alsConstructs: alsConstructs.length, ahsConstructs: ahsConstructs.length },
    };
  }

  function compareConstruct(candidateGrid, oracle, options = {}) {
    if (!oracle || !Array.isArray(oracle.base) || !Array.isArray(oracle.targets)) {
      return { ok: false, reason: 'An Exocet oracle record is required for comparison.' };
    }

    const limits = {
      alsMaxCells: options.alsMaxCells ?? 6,
      alsMaxDigits: options.alsMaxDigits ?? 6,
      alsMaxDof: options.alsMaxDof ?? 3,
      ahsMaxCells: options.ahsMaxCells ?? 6,
      ahsMaxDigits: options.ahsMaxDigits ?? 6,
      ahsMaxDof: options.ahsMaxDof ?? 3,
      maxDofRoots: options.maxDofRoots ?? 250,
    };
    const alsConstructs = core.alsConstructor(candidateGrid, {
      maxSizeDOF: Math.max(1, limits.alsMaxCells - 1),
      maxSizeFox: Math.max(1, limits.alsMaxDigits - 1),
      searchLimit: false,
    });
    const ahsConstructs = core.ahsConstructor(candidateGrid, {
      maxSize: limits.ahsMaxCells,
      maxSizeFox: Math.max(1, limits.ahsMaxDigits - 1),
    });
    const alsReport = core.findAlsDofNets(candidateGrid, {
      alsList: alsConstructs,
      maxCells: limits.alsMaxCells,
      maxDigits: limits.alsMaxDigits,
      maxDof: limits.alsMaxDof,
      maxResults: limits.maxDofRoots,
      searchLimit: true,
    });
    const ahsReport = core.findAhsDofNets(candidateGrid, {
      ahsList: ahsConstructs,
      maxCells: limits.ahsMaxCells,
      maxDigits: limits.ahsMaxDigits,
      maxDof: limits.ahsMaxDof,
      maxResults: limits.maxDofRoots,
      searchLimit: true,
    });
    const als = collectNodes(alsReport, 'ALS-DOF');
    const ahs = collectNodes(ahsReport, 'AHS-DOF');
    const rawAls = alsConstructs.map(node => ({ ...node, family: 'ALS', cells: nodeCells(node), digits: nodeDigits(node) }));
    const rawAhs = ahsConstructs.map(node => ({ ...node, family: 'AHS', cells: nodeCells(node), digits: nodeDigits(node) }));
    const all = [...rawAls, ...rawAhs, ...als, ...ahs];
    const base = oracle.base;
    const targets = oracle.targets;
    const crossCells = lineCells(oracle.crossLines || []);
    const baseDigits = sorted(oracle.digits || []);
    const targetNodes = all.filter(node => hasAll(node.cells, targets));
    const baseNodes = all.filter(node => hasAll(node.cells, base));
    const crossNodes = all.filter(node => node.cells.length && node.cells.every(cell => crossCells.includes(cell)));
    const crossByLine = (oracle.crossLines || []).map(line => ({
      line,
      nodes: all.filter(node => node.cells.some(cell => (core.UNITS?.[line] || []).includes(cell))
        && node.digits.some(digit => baseDigits.includes(digit))),
    }));
    const structural = {
      baseNodes: baseNodes.map(nodeSummary),
      targetNodes: targetNodes.map(nodeSummary),
      crossNodes: crossNodes.map(nodeSummary),
      crossByLine: crossByLine.map(item => ({ line: item.line, nodes: item.nodes.map(nodeSummary) })),
      hasBaseWitness: baseNodes.length > 0,
      hasTargetWitness: targetNodes.length > 0,
      hasCrossWitness: crossByLine.every(item => item.nodes.length > 0),
    };
    const nodeEliminations = all.flatMap(node => node.eliminations || []);
    const eliminationComparison = compareEliminations(oracle.eliminations || [], nodeEliminations);
    const reproduced = structural.hasBaseWitness && structural.hasTargetWitness
      && structural.hasCrossWitness && eliminationComparison.missing.length === 0;
    return {
      technique: 'Exocet via ALS/AHS DOF test',
      reproduced,
      oracle: {
        base: sorted(base),
        targets: sorted(targets),
        crossLines: [...(oracle.crossLines || [])],
        crossCells,
        digits: baseDigits,
        eliminations: oracle.eliminations || [],
      },
      limits,
      inventory: {
        alsConstructs: rawAls.length,
        ahsConstructs: rawAhs.length,
        alsResults: alsReport?.results?.length || 0,
        ahsResults: ahsReport?.results?.length || 0,
        alsStats: alsReport?.stats || {},
        ahsStats: ahsReport?.stats || {},
      },
      structural,
      eliminationComparison,
      note: reproduced
        ? 'The bounded ALS/AHS-DOF inventory reproduces the oracle Exocet structure and eliminations.'
        : 'No complete reproduction was found in the bounded ALS/AHS-DOF inventory; missing structure or eliminations are reported explicitly.',
    };
  }

  core.exocetAlcDofTest = {
    compareConstruct,
    nodeSummary,
    findDofCollections,
  };
})(globalThis);
