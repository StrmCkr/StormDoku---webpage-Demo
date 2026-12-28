(function (global) {
  'use strict';

  const core = global.StormDoku;
  if (!core?.ahsConstructor) throw new Error('ahs-core.js must load before ahs-xy-core.js');

  const peers = Array.from({ length: 81 }, (_, cell) => new Set(core.peersOf(cell)));
  const sees = (a, b) => a !== b && peers[a].has(b);

  function bridgeBetween(cand, left, right) {
    if (left.ahsSector === right.ahsSector) return null;
    const commonDigits = left.ahsDigits.filter(d => right.ahsDigits.includes(d));
    const sharedCells = left.ahsAllCells.filter(c => right.ahsAllCells.includes(c));
    if (commonDigits.length > 1 && sharedCells.length) {
      // The XY walk verifies the complete sets together before reporting.
      return {kind:'Paired AHS',digits:commonDigits,cells:sharedCells};
    }
    const fireworks = core.ahsFireworkBetween?.(cand, left, right) || [];
    if (fireworks.length) return { kind: 'Firework', proofs: fireworks, cells: [...new Set(fireworks.flatMap(p => p.intersectionCells))] };
    const commonCells = left.ahsAllCells.filter(cell => right.ahsAllCells.includes(cell));
    if (commonCells.length) return { kind: 'Shared cell', cells: commonCells };

    for (const digit of left.ahsDigits) {
      if (!right.ahsDigits.includes(digit)) continue;
      const a = left.ahsAllCells.filter(cell => cand[cell].includes(digit));
      const b = right.ahsAllCells.filter(cell => cand[cell].includes(digit));
      const linked = a.flatMap(cell => b.filter(other => sees(cell, other))
        .map(other => [cell, other]));
      if (linked.length) {
        return { kind: 'Position', digit, pairs: linked };
      }
    }
    return null;
  }

  // Every real solution supplies a cell for each hidden digit in each AHS.
  // Search these necessary assignments, preserving cell uniqueness and Sudoku peers.
  function hasPlacement(cand, sets, forced = null) {
    const trials = Array.isArray(forced) ? forced : forced ? [forced] : [];
    const compatible = ({ cell, digit }, previous) => cell === previous.cell
      ? digit === previous.digit : digit !== previous.digit || !sees(cell, previous.cell);
    if (trials.some((trial, index) => !(cand[trial.cell] || []).includes(trial.digit)
      || trials.slice(0, index).some(previous => !compatible(trial, previous)))) return false;
    const variables = new Map();
    for (const ahs of sets) {
      for (const digit of ahs.ahsDigits) {
        const key = `${ahs.ahsSector}:${digit}`;
        if (variables.has(key)) continue;
        const cells = ahs.ahsAllCells.filter(cell => cand[cell].includes(digit)
          && trials.every(trial => compatible({ cell, digit }, trial)));
        if (!cells.length) return false;
        variables.set(key, { digit, cells });
      }
    }
    const ordered = [...variables.values()].sort((a, b) => a.cells.length - b.cells.length);
    const assigned = [];

    function walk(index) {
      if (index === ordered.length) return true;
      const { digit, cells } = ordered[index];
      for (const cell of cells) {
        if (assigned.some(previous => !compatible({ cell, digit }, previous))) continue;
        assigned.push({ cell, digit });
        if (walk(index + 1)) return true;
        assigned.pop();
      }
      return false;
    }
    return walk(0);
  }

  function findAhsXyChains(cand, options = {}) {
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;
    onProgress?.({ stage: 'ahs-xy-inventory' });
    const ahsList = (options.ahsList || core.ahsConstructor(cand, {
      maxSize: options.maxSize ?? 4,
      maxSizeFox: options.maxSizeFox ?? 4,
      searchLimit: true,
      includeComposite: true,
      maxResults: options.maxNodes ?? 800,
      onProgress,
    })).filter(ahs => ahs.ahsDOF === 1 && ahs.ahsDigits.length >= 2);
    const adjacency = ahsList.map(() => []);
    const bridges = new Map();
    // Index only AHS pairs that can bridge: they must share a cell or a
    // candidate digit. The previous all-pairs pass spent most of its time
    // testing impossible same-sector/disjoint pairs.
    const pairKeys = new Set();
    const addBucketPairs = bucket => {
      for (let left = 0; left < bucket.length; left += 1) {
        for (let right = left + 1; right < bucket.length; right += 1) {
          const a = Math.min(bucket[left], bucket[right]);
          const b = Math.max(bucket[left], bucket[right]);
          pairKeys.add(`${a}:${b}`);
        }
      }
    };
    const byCell = new Map();
    const byDigit = new Map();
    ahsList.forEach((ahs, index) => {
      for (const cell of ahs.ahsAllCells) {
        const bucket = byCell.get(cell) || [];
        bucket.push(index);
        byCell.set(cell, bucket);
      }
      for (const digit of ahs.ahsDigits) {
        const bucket = byDigit.get(digit) || [];
        bucket.push(index);
        byDigit.set(digit, bucket);
      }
    });
    for (const bucket of byCell.values()) addBucketPairs(bucket);
    for (const bucket of byDigit.values()) addBucketPairs(bucket);
    for (const key of pairKeys) {
      const [a, b] = key.split(':').map(Number);
      if (ahsList[a].ahsSector === ahsList[b].ahsSector) continue;
      const bridge = bridgeBetween(cand, ahsList[a], ahsList[b]);
      if (!bridge) continue;
      adjacency[a].push(b);
      adjacency[b].push(a);
      bridges.set(key, bridge);
    }
    onProgress?.({ stage: 'ahs-xy-bridges', ahsBridges: bridges.size });

    const maxTriples = options.maxTriples ?? 30000;
    const maxChains = options.maxChains ?? 500;
    const chains = [];
    const seen = new Set();
    const placementCache = new Map();
    const placementKey = (sets, forced = null) => `${sets.map(set => set.uniqueID).join(',')}|${forced ? `${forced.cell}:${forced.digit}` : ''}`;
    const cachedPlacement = (sets, forced = null) => {
      const key = placementKey(sets, forced);
      if (!placementCache.has(key)) placementCache.set(key, hasPlacement(cand, sets, forced));
      return placementCache.get(key);
    };
    let triples = 0;
    let truncated = false;
    const bridgeOf = (a, b) => bridges.get(`${Math.min(a, b)}:${Math.max(a, b)}`);

    outer: for (let middle = 0; middle < ahsList.length; middle++) {
      const neighbours = adjacency[middle];
      for (let i = 0; i < neighbours.length; i++) {
        for (let j = i + 1; j < neighbours.length; j++) {
          if (++triples > maxTriples || chains.length >= maxChains) {
            truncated = true;
            break outer;
          }
          if (triples % 128 === 0) {
            onProgress?.({ stage: 'ahs-xy-walk', triplesChecked: triples,
              ahsNodes: ahsList.length, ahsBridges: bridges.size });
          }
          const first = neighbours[i];
          const last = neighbours[j];
          const sets = [ahsList[first], ahsList[middle], ahsList[last]];
          // An AHS-XY walk must pass through three independent sectors.
          // bridgeBetween() rejects same-sector bridges, but an open chain
          // has no closing bridge to perform that check for its endpoints.
          if (new Set(sets.map(ahs => ahs.ahsSector)).size !== sets.length) continue;
          if (!cachedPlacement(sets)) continue;
          const closingBridge = bridgeOf(first, last);
          const isRing = Boolean(closingBridge);
          const eliminations = [];
          const targetSets = isRing ? sets : [sets[0], sets[2]];
          const targets = new Set(targetSets.flatMap(ahs => ahs.ahsAllCells));
          for (const cell of targets) {
            for (const digit of cand[cell]) {
              if (!sets.some(ahs => ahs.ahsAllCells.includes(cell)
                && !ahs.ahsDigits.includes(digit))) continue;
              const forced = { cell, digit };
              if (cachedPlacement(sets, forced)) continue;
              if (!cachedPlacement([sets[0], sets[1]], forced)
                || !cachedPlacement([sets[0], sets[2]], forced)
                || !cachedPlacement([sets[1], sets[2]], forced)) continue;
              eliminations.push({ cell, digit });
            }
          }
          if (!eliminations.length) continue;
          const key = eliminations.map(item => `${item.cell}:${item.digit}`).join(',');
          if (seen.has(key)) continue;
          seen.add(key);
          const steps = sets.map((ahs, index) => ({
            family: 'AHS',
            linkType: 6,
            linkId: ahs.uniqueID,
            direction: 'forward',
            module: { moduleKind: 'AHS_XY', ahs },
            entry: { cells: [...ahs.ahsAllCells], digits: [...ahs.ahsDigits], side: 'left' },
            exit: { cells: [...ahs.ahsAllCells], digits: [...ahs.ahsDigits], side: 'right' },
            originSectors: [ahs.ahsSector],
          }));
          chains.push({
            length: 3,
            structureName: isRing ? 'AHS - XY Ring' : 'AHS - XY',
            isRing,
            ahsXy: { sets: sets.map(ahs => ({
              sector: ahs.ahsSector,
              cells: [...ahs.ahsAllCells],
              digits: [...ahs.ahsDigits],
            })), bridges: [
              bridgeOf(first, middle),
              bridgeOf(middle, last),
              ...(isRing ? [closingBridge] : []),
            ] },
            eliminations,
            steps,
          });
        }
      }
    }
    onProgress?.({ stage: 'ahs-xy-complete', triplesChecked: Math.min(triples, maxTriples),
      chainsFound: chains.length });
    return { chains, stats: { ahsNodes: ahsList.length, ahsBridges: bridges.size,
      triplesChecked: Math.min(triples, maxTriples), truncated } };
  }

  function findAhsMixedChains(cand, options = {}) {
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;
    onProgress?.({ stage: 'ahs-xy-mixed-inventory' });
    const isChain = options.mode === 'chain';
    const strongLinkSet = options.strongLinkSet || core.buildStrongLinks(cand);
    const ahsList = options.ahsList || core.ahsConstructor(cand, {
      maxSize: isChain ? 8 : 4,
      maxSizeFox: isChain ? 7 : 4,
      searchLimit: !isChain,
      includeComposite: true,
      ...(isChain ? {} : { maxResults: 800 }),
      onProgress,
    });
    onProgress?.({ stage: 'ahs-xy-mixed-links', ahsNodes: ahsList.length });
    const ahsLinkSet = options.ahsLinkSet || core.buildAhsLinks(cand, {
      ahsList,
      strongLinkSet,
      minDof: 1,
      maxDof: 3,
      maxLinks: options.maxAhsLinks ?? (isChain ? 5000 : 1200),
      mode: 'xy',
      onProgress,
    });
    onProgress?.({ stage: 'ahs-xy-mixed-walk', ahsLinks: ahsLinkSet.reduce((count, bucket) => count + bucket.length, 0) });
    const resultFilter = steps => {
      const ahsCount = steps.filter(step => step.view.node.family === 'AHS').length;
      const strongCount = steps.filter(step => step.view.node.family === 'SL'
        && [0, 1].includes(step.view.node.linkType)).length;
      return ahsCount > 0 && strongCount > 0
        && (isChain ? steps.length > 3 : steps.length === 3);
    };
    const report = core.findAicChains(cand, {
      strongLinkSet,
      ahsList,
      ahsLinkSet,
      includeStrong: true,
      strongLinkTypes: [0, 1],
      includeAls: false,
      includeAhs: true,
      maxDepth: isChain ? 8 : 3,
      maxChains: options.maxChains ?? 500,
      maxResultAttempts: options.maxResultAttempts ?? 20000,
      maxResultAttemptsPerStart: options.maxResultAttemptsPerStart ?? 500,
      maxStates: options.maxStates ?? 100000,
      maxQueue: options.maxQueue ?? 100000,
      maxBranching: options.maxBranching ?? 200,
      maxAhsLinks: options.maxAhsLinks ?? (isChain ? 5000 : 1200),
      resultFilter,
      onProgress,
    });
    return {
      ...report,
      chains: report.chains.filter(chain => {
        const steps = chain.steps || [];
        return steps.some(step => step.family === 'AHS')
          && steps.some(step => step.family === 'SL' && [0, 1].includes(step.linkType))
          && (isChain ? steps.length > 3 : steps.length === 3);
      }),
    };
  }

  core.findAhsXyChains = findAhsXyChains;
  core.findAhsMixedChains = findAhsMixedChains;
  core.ahsXyHasPlacement = hasPlacement;
})(globalThis);
