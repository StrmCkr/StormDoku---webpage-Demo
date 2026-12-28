(function (global) {
  'use strict';

  const core = global.StormDoku;
  if (!core) throw new Error('StormDoku core must load before chain-core.js');
  if (!core.setTools) throw new Error('set-tools-core.js must load before chain-core.js');
  if (!core.buildStrongLinks) throw new Error('strong-link-core.js must load before chain-core.js');

  const { intersection, sortedUnique, union } = core.setTools;
  const LOCAL_WEAK = 0;
  const SECTOR_WEAK = 1;
  const WEAK_TYPE_NAMES = ['LOCAL', 'SECTOR'];
  const implicationBuildCache = new WeakMap();

  function asNumbers(values) {
    if (!values) return [];
    const source = Array.isArray(values)
      ? values
      : values instanceof Set
        ? [...values]
        : typeof values[Symbol.iterator] === 'function'
          ? [...values]
          : [];
    return sortedUnique(source.map(Number).filter(Number.isFinite));
  }

  function digitMap(record) {
    const out = {};
    if (!record) return out;

    const entries = record instanceof Map
      ? [...record.entries()]
      : Object.entries(record);

    for (const [key, values] of entries) {
      const digit = Number(key);
      if (!Number.isInteger(digit) || digit < 1 || digit > 9) continue;
      out[digit] = asNumbers(values);
    }

    return out;
  }

  function mapDigits(map) {
    return Object.keys(map).map(Number).sort((a, b) => a - b);
  }

  function cellsKey(cells) {
    return asNumbers(cells).join(',');
  }

  function mapKey(map) {
    return mapDigits(map)
      .map(digit => `${digit}:${asNumbers(map[digit]).join(',')}`)
      .join('/');
  }

  function sideKey(side) {
    return [
      side.conveyance,
      side.digits.join(''),
      side.cells.join(','),
      side.rccCells.join(','),
      mapKey(side.sectorsByDigit),
      mapKey(side.potentialElimByDigit),
      side.swapDigits.join(','),
    ].join('|');
  }

  function sideAtoms(side) {
    if (side.conveyance === 'CELLS') return side.cells.map(cell => `cell:${cell}`);
    const atoms = [];
    for (const cell of side.cells) {
      for (const digit of side.digits) atoms.push(`${cell}:${digit}`);
    }
    return atoms;
  }

  function sidesShareAtom(left, right) {
    return hasIntersection(sideAtoms(left), sideAtoms(right));
  }

  function viewAtoms(view) {
    const atoms = new Set();
    for (const atom of sideAtoms(view.entry)) atoms.add(atom);
    for (const atom of sideAtoms(view.exit)) atoms.add(atom);
    return [...atoms];
  }

  function alsPrimaryIds(view) {
    if (view?.node?.family !== 'ALS') return [];
    const raw = view.node.raw || {};
    return [
      raw.LS_L?.uniqueID,
      raw.LS_R?.uniqueID,
      raw.standaloneEntrySubset?.uniqueID,
      raw.standaloneExitSubset?.uniqueID,
    ].filter(id => id != null).map(String);
  }

  function alsPrimarySideAtoms(view, ids) {
    if (!ids.length) return [];
    const wanted = new Set(ids);
    const raw = view.node.raw || {};
    const sides = [raw.LS_L, raw.LS_R, raw.standaloneEntrySubset, raw.standaloneExitSubset]
      .filter(subset => subset?.uniqueID != null && wanted.has(String(subset.uniqueID)));
    return sides.flatMap(subset => {
      const cells = asNumbers(subset.cells);
      const digits = asNumbers(subset.digits);
      return cells.flatMap(cell => digits.map(digit => `${cell}:${digit}`));
    });
  }

  function viewUsesKnownAtom(usedAtoms, view) {
    return viewAtoms(view).some(atom => usedAtoms.has(atom));
  }

  function withViewAtoms(usedAtoms, view) {
    const next = new Set(usedAtoms);
    for (const atom of viewAtoms(view)) next.add(atom);
    return next;
  }

  // Adjacent link views may share a junction cell. A ring may also share the
  // first and last cell at its explicit closure. A cell must not re-enter as
  // a non-adjacent internal node, or the walk is not a simple cycle.
  function viewCells(view) {
    return sortedUnique([
      ...(view?.entry?.cells || []),
      ...(view?.exit?.cells || []),
    ]);
  }

  function hasIllegalCellReuse(steps, allowRingClosure = false) {
    const positions = new Map();
    for (let index = 0; index < steps.length; index += 1) {
      for (const cell of viewCells(steps[index].view)) {
        if (!positions.has(cell)) positions.set(cell, []);
        const indexes = positions.get(cell);
        if (indexes[indexes.length - 1] !== index) indexes.push(index);
      }
    }

    for (const indexes of positions.values()) {
      if (indexes.length < 2) continue;
      for (let index = 1; index < indexes.length; index += 1) {
        const adjacent = indexes[index] === indexes[index - 1] + 1;
        const explicitClosure = allowRingClosure
          && indexes.length === 2
          && indexes[0] === 0
          && indexes[1] === steps.length - 1;
        if (!adjacent && !explicitClosure) return true;
      }
    }
    return false;
  }

  function hasIntersection(left, right) {
    const rightSet = new Set(right);
    return left.some(value => rightSet.has(value));
  }

  function isSubsetOf(left, right) {
    const rightSet = new Set(right);
    return left.every(value => rightSet.has(value));
  }

  function symmetricDifference(left, right) {
    const leftSet = new Set(left);
    const rightSet = new Set(right);
    return sortedUnique([
      ...left.filter(value => !rightSet.has(value)),
      ...right.filter(value => !leftSet.has(value)),
    ]);
  }

  function sideFromLink(link, name) {
    const isLeft = name === 'left';
    const sectorsByDigit = digitMap(isLeft ? link.startCellsSector : link.linkCellsSector);
    const cells = asNumbers(isLeft ? link.activeCells : link.linkedCells);
    const digits = asNumbers(isLeft ? link.startingDigits : link.linkDigits);

    return {
      name,
      conveyance: link.conveyance === 'CELLS' ? 'CELLS' : 'DIGITS',
      cells,
      digits,
      cellKey: cellsKey(cells),
      rccCells: asNumbers(isLeft ? link.rccStartCells : link.rccLinkedCells),
      sectorsByDigit,
      potentialElimByDigit: digitMap(isLeft ? link.potentialElimStart : link.potentialElimEnd),
      swapDigits: asNumbers(isLeft ? link.startDigitSwapAvailable : link.endDigitSwapAvailable),
    };
  }

  function subsetNodeLabel(prefix, node) {
    if (!node) return '';

    const id = node.uniqueID ?? '?';
    const digits = asNumbers(node.digits).join('');
    const cells = asNumbers(node.cells);
    const cellText = cells.length ? core.cellGroupName(cells) : 'none';
    const sector = Number.isInteger(node.sector)
      ? ` in ${core.sectorGroupName([node.sector])}`
      : '';

    return `${prefix}#${id} (${digits || '?'}) ${cellText}${sector}`;
  }

  function bridgeLabel(bridge) {
    if (!bridge) return '';

    const digits = asNumbers(bridge.digits || (bridge.digit == null ? [] : [bridge.digit])).join('');
    const cells = union(asNumbers(bridge.leftCells), asNumbers(bridge.rightCells));
    const sectors = asNumbers(bridge.sectors);
    const location = sectors.length
      ? core.sectorGroupName(sectors)
      : cells.length
        ? core.cellGroupName(cells)
        : 'none';
    if (bridge.conveyance === 'CELLS' || (!digits && cells.length)) {
      return `C(${core.cellGroupName(cells)}) ${location}`;
    }
    return `C(${digits || '?'}) ${location}`;
  }

  function publicSubsetNode(prefix, node) {
    if (!node) return null;
    return {
      id: node.uniqueID ?? null,
      sector: Number.isInteger(node.sector) ? node.sector : null,
      cells: asNumbers(node.cells),
      digits: asNumbers(node.digits),
      label: subsetNodeLabel(prefix, node),
    };
  }

  function publicBridge(bridge) {
    if (!bridge) return null;
    const digits = asNumbers(bridge.digits || (bridge.digit == null ? [] : [bridge.digit]));
    const cells = union(asNumbers(bridge.leftCells), asNumbers(bridge.rightCells));
    return {
      conveyance: bridge.conveyance === 'CELLS' ? 'CELLS' : 'DIGITS',
      digit: bridge.digit ?? digits[0] ?? null,
      digits,
      restrictedDigits: asNumbers(bridge.restrictedDigits || (bridge.digit == null ? [] : [bridge.digit])),
      leftCells: asNumbers(bridge.leftCells),
      rightCells: asNumbers(bridge.rightCells),
      cells,
      sectors: asNumbers(bridge.sectors),
      label: bridgeLabel(bridge),
    };
  }

  function orientedModule(view) {
    const link = view.node.raw;
    const isAls = view.node.family === 'ALS' && view.node.linkTypeName === 'ALS_RCC' && link.LS_L && link.LS_R;
    const isAhs = view.node.family === 'AHS' && view.node.linkTypeName === 'AHS_RCC' && link.HS_L && link.HS_R;
    if (!isAls && !isAhs) return null;

    const subsetKind = isAhs ? 'HS' : 'LS';
    const leftSubset = isAhs ? link.HS_L : link.LS_L;
    const rightSubset = isAhs ? link.HS_R : link.LS_R;
    const entrySubset = view.forward ? rightSubset : leftSubset;
    const exitSubset = view.forward ? leftSubset : rightSubset;
    const entrySideSubset = view.forward ? leftSubset : rightSubset;
    const exitSideSubset = view.forward ? rightSubset : leftSubset;
    const entrySideRccDigitsByCell = view.forward
      ? (link.rccStartDigitsByCell || {})
      : (link.rccLinkedDigitsByCell || {});
    const exitSideRccDigitsByCell = view.forward
      ? (link.rccLinkedDigitsByCell || {})
      : (link.rccStartDigitsByCell || {});
    const common = publicBridge(link.C);
    if (common) {
      common.entrySideRccDigitsByCell = entrySideRccDigitsByCell;
      common.exitSideRccDigitsByCell = exitSideRccDigitsByCell;
    }
    const module = {
      family: isAhs ? 'AHS' : 'ALS',
      subsetKind,
      entryRcc: view.forward ? 'RCC_L' : 'RCC_R',
      entrySubset: publicSubsetNode(subsetKind, entrySubset),
      common,
      exitSubset: publicSubsetNode(subsetKind, exitSubset),
      exitRcc: view.forward ? 'RCC_R' : 'RCC_L',
      entrySideSubset: publicSubsetNode(subsetKind, entrySideSubset),
      exitSideSubset: publicSubsetNode(subsetKind, exitSideSubset),
      entryLs: publicSubsetNode('LS', entrySubset),
      exitLs: publicSubsetNode('LS', exitSubset),
      entrySideLs: publicSubsetNode('LS', entrySideSubset),
      exitSideLs: publicSubsetNode('LS', exitSideSubset),
      entryHs: isAhs ? publicSubsetNode('HS', entrySubset) : null,
      exitHs: isAhs ? publicSubsetNode('HS', exitSubset) : null,
      entrySideHs: isAhs ? publicSubsetNode('HS', entrySideSubset) : null,
      exitSideHs: isAhs ? publicSubsetNode('HS', exitSideSubset) : null,
      moduleKind: link.moduleKind,
      fireworkProof: link.fireworkProof || null,
      pairedAhsProof: link.pairedAhsProof || null,
      displayLeftRcc: link.displayLeftRcc ?? null,
      displayRightRcc: link.displayRightRcc ?? null,
      rccBridgeCells: asNumbers(
        link.C?.leftCells?.length
          ? link.C.leftCells
          : link.xzBridgeCell != null
          ? [link.xzBridgeCell]
          : (link.ringRccCells || intersection(
            link.rccStartCells || [],
            link.rccLinkedCells || [],
          )),
      ),
      entrySideRccDigitsByCell,
      exitSideRccDigitsByCell,
      overlapBranches: Array.isArray(link.overlapBranches)
        ? link.overlapBranches.map(branch => ({
          value: branch.value,
          left: {
            cells: asNumbers(branch.left?.cells),
            digits: asNumbers(branch.left?.digits),
            forced: Array.isArray(branch.left?.forced)
              ? branch.left.forced.map(item => ({ cell: Number(item.cell), digit: Number(item.digit) }))
              : [],
          },
          right: {
            cells: asNumbers(branch.right?.cells),
            digits: asNumbers(branch.right?.digits),
            forced: Array.isArray(branch.right?.forced)
              ? branch.right.forced.map(item => ({ cell: Number(item.cell), digit: Number(item.digit) }))
              : [],
          },
          eliminations: Array.isArray(branch.eliminations)
            ? branch.eliminations.map(item => ({ cell: Number(item.cell), digit: Number(item.digit) }))
            : [],
        }))
        : [],
    };

    module.label = [module.entrySubset?.label, module.common?.label, module.exitSubset?.label]
      .filter(Boolean)
      .join(' / ');
    return module;
  }

  function moduleLabelForView(view, module = orientedModule(view)) {
    return module?.label || view.node.moduleLabel;
  }

  function isExpandedRcc(view) {
    const module = orientedModule(view);
    return !!module?.common && !!module.entrySideSubset && !!module.exitSideSubset;
  }

  function modularRingBridgeDigits(raw) {
    return raw.C?.restrictedDigits?.length
      ? asNumbers(raw.C.restrictedDigits)
      : asNumbers(raw.C?.digits || (raw.C?.digit == null ? [] : [raw.C.digit]));
  }

  function isModularRingClosure(raw) {
    if (raw.moduleKind !== 'ALS_XZ' || !raw.C || !raw.RCC_Left || !raw.RCC_Right) return false;
    if (raw.RCC_Left.digit !== raw.RCC_Right.digit) return false;

    const bridgeDigits = modularRingBridgeDigits(raw);
    const endpointDigit = raw.RCC_Left.digit;
    if (!bridgeDigits.some(digit => digit !== endpointDigit)) return false;

    // The return RCC must actually expose the shared endpoint elimination.
    return (raw.intrinsicEliminations || []).some(item => item.digit === endpointDigit);
  }

  function isLockedDigit(cand, subset, digit) {
    const cells = subset?.cells || [];
    const positions = cells.filter(cell => (cand[cell] || []).includes(digit));
    return positions.length >= 2 && core.UNITS.some(unit => positions.every(cell => unit.includes(cell)));
  }

  function isRestrictedCommonDigit(cand, left, right, digit) {
    const leftCells = (left?.cells || []).filter(cell => (cand[cell] || []).includes(digit));
    const rightCells = (right?.cells || []).filter(cell => (cand[cell] || []).includes(digit));
    return leftCells.length > 0
      && rightCells.length > 0
      && leftCells.every(leftCell => rightCells.every(rightCell => core.peersOf(leftCell).includes(rightCell)));
  }

  function hasDistinctReciprocalAlsXz(raw, linkNodes) {
    if (!raw.LS_L || !raw.LS_R) return false;
    const bridgeDigits = modularRingBridgeDigits(raw);
    if (bridgeDigits.length !== 1) return false;

    const bridgeDigit = bridgeDigits[0];
    const endpointDigit = raw.RCC_Left?.digit;
    if (endpointDigit == null) return false;

    return linkNodes.some(node => {
      const candidate = node.raw;
      return node.family === 'ALS'
        && candidate !== raw
        && candidate.moduleKind === 'ALS_XZ'
        && candidate.id !== raw.id
        && candidate.LS_L?.uniqueID === raw.LS_L?.uniqueID
        && candidate.LS_R?.uniqueID === raw.LS_R?.uniqueID
        && candidate.displayLeftRcc === bridgeDigit
        && candidate.displayRightRcc === endpointDigit
        && modularRingBridgeDigits(candidate).includes(endpointDigit)
        && (candidate.intrinsicEliminations || []).some(item => item.digit === bridgeDigit);
    });
  }

  function modularRingClosureDigit(cand, view, linkNodes) {
    const raw = view.node.raw;
    if (!isModularRingClosure(raw) || !raw.LS_L || !raw.LS_R) return null;

    const bridgeDigits = modularRingBridgeDigits(raw);
    const endpointDigit = raw.RCC_Left.digit;
    const excluded = new Set([endpointDigit, ...bridgeDigits]);
    const candidates = intersection(raw.LS_L.digits || [], raw.LS_R.digits || [])
      .filter(digit => !excluded.has(digit));
    const locked = candidates.filter(digit =>
      isLockedDigit(cand, raw.LS_L, digit) && isLockedDigit(cand, raw.LS_R, digit));

    if (isRestrictedCommonDigit(cand, raw.LS_L, raw.LS_R, endpointDigit)) return endpointDigit;
    if (!hasDistinctReciprocalAlsXz(raw, linkNodes)) return null;
    return locked.length === 1 ? locked[0] : endpointDigit;
  }

  function logicalDepth(steps) {
    return steps.reduce((depth, step, index) => {
      if (!isExpandedRcc(step.view)) {
        const raw = step.view.node.raw;
        if (step.view.node.family === 'ALS'
          && raw.standaloneAls
          && raw.standaloneEntrySubset
          && raw.standaloneExitSubset) {
          const alsId = raw.standaloneEntrySubset.uniqueID;
          const hasPriorAlsNode = alsId != null && steps.slice(0, index).some(previous => {
            const previousRaw = previous.view.node.raw;
            return previousRaw.LS_L?.uniqueID === alsId
              || previousRaw.LS_R?.uniqueID === alsId
              || previousRaw.standaloneEntrySubset?.uniqueID === alsId;
          });
          // The standalone ALS edge exposes both the ALS node and its RCC
          // cell/group handoff. Count the handoff independently even when
          // its cells overlap the ALS; only an already-seen ALS ID is shared.
          return depth + (hasPriorAlsNode ? 1 : 2);
        }
        return depth + 1;
      }
      // A shared middle ALS belongs to both adjacent modules but counts once.
      if (index > 0 && alsModuleConnection(steps[index - 1].view, step.view)) {
        return depth + 1;
      }
      return depth + 2;
    }, 0);
  }

  function modularRingWeak(view) {
    if (!isModularRingClosure(view.node.raw)) return null;
    const module = orientedModule(view);
    if (!module?.common) return null;
    const digit = module.common.restrictedDigits[0] ?? module.common.digits[0];
    if (digit == null) return null;
    return {
      weakType: SECTOR_WEAK,
      weakTypeName: WEAK_TYPE_NAMES[SECTOR_WEAK],
      digit,
      cells: union(module.common.leftCells, module.common.rightCells),
      sectors: [...module.common.sectors],
    };
  }

  function modularRingClosureWeak(view, digit) {
    const bridgeWeak = modularRingWeak(view);
    if (!bridgeWeak) return null;
    const raw = view.node.raw;
    return {
      ...bridgeWeak,
      digit,
      cells: union(raw.RCC_Left?.cells || [], raw.RCC_Right?.cells || []),
      sectors: union(raw.RCC_Left?.sectors || [], raw.RCC_Right?.sectors || []),
    };
  }

  function computeModularRingEliminations(cand, view, out) {
    const raw = view.node.raw;
    if (!isModularRingClosure(raw)) return;
    const bridgeDigits = modularRingBridgeDigits(raw);

    const excludedDigits = new Set([
      raw.RCC_Left.digit,
      raw.RCC_Right.digit,
      ...bridgeDigits,
    ]);
    const cCells = union(raw.C?.leftCells || [], raw.C?.rightCells || []);
    const cCommonDigits = cCells.length
      ? cCells.slice(1).reduce(
          (digits, cell) => intersection(digits, cand[cell] || []),
          [...(cand[cCells[0]] || [])],
        )
      : [];
    const pairedCells = union(raw.LS_L?.cells || [], raw.LS_R?.cells || []);
    for (const subset of [raw.LS_L, raw.LS_R]) {
      if (!subset?.cells?.length || !subset.digits?.length) continue;
      for (const digit of subset.digits) {
        if (excludedDigits.has(digit)) continue;
        const positions = subset.cells.filter(cell => (cand[cell] || []).includes(digit));
        if (positions.length < 2) continue;
        for (const unit of core.UNITS) {
          if (!positions.every(cell => unit.includes(cell))) continue;
          for (const cell of unit) {
            if (!pairedCells.includes(cell)) addElimination(out, cand, digit, [cell], 'ring-modular-locked');
          }

          // A modular ring can cannibalise the C-side cells of the repeated ALS.
          // Valid digits are the C-cell common candidates after both RCCs and
          // the module bridge have been removed.
          if (subset === raw.LS_L && cCommonDigits.includes(digit)) {
            for (const cell of raw.C?.leftCells || []) {
              if (unit.includes(cell) && subset.cells.includes(cell)) {
                addElimination(out, cand, digit, [cell], 'ring-modular-cannibalistic');
              }
            }
          }
        }
      }
    }

    const cells = intersection(raw.RCC_Left.potentialElim, raw.RCC_Right.potentialElim);
    for (const cell of cells) {
      addElimination(out, cand, raw.RCC_Left.digit, [cell], 'ring-modular-weak');
    }

    const bridges = raw.C.bridges?.length
      ? raw.C.bridges
      : bridgeDigits.map(digit => ({
          digit,
          leftCells: raw.C.leftCells || [],
          rightCells: raw.C.rightCells || [],
        }));
    for (const bridge of bridges) {
      if (bridge.digit == null) continue;
      const bridgeCells = union(bridge.leftCells || [], bridge.rightCells || []);
      if (!bridgeCells.length) continue;
      let commonPeers = new Set(core.peersOf(bridgeCells[0]));
      for (const cell of bridgeCells.slice(1)) {
        const cellPeers = new Set(core.peersOf(cell));
        commonPeers = new Set([...commonPeers].filter(peer => cellPeers.has(peer)));
      }
      for (const peer of commonPeers) {
        if (bridgeCells.includes(peer)) continue;
        addElimination(out, cand, bridge.digit, [peer], 'ring-modular-c');
      }
    }
  }

  function moduleLabel(link, family) {
    if (family === 'ALS' && link.LS_L && link.LS_R) {
      if (link.linkTypeName === 'ALS_RCC') {
        return `${subsetNodeLabel('LS', link.LS_R)} / ${bridgeLabel(link.C)} / ${subsetNodeLabel('LS', link.LS_L)}`;
      }
      return `${subsetNodeLabel('LS', link.LS_L)} / ${bridgeLabel(link.C)} / ${subsetNodeLabel('LS', link.LS_R)}`;
    }

    if (family === 'AHS' && link.HS_L && link.HS_R) {
      return `${subsetNodeLabel('HS', link.HS_L)} / ${bridgeLabel(link.C)} / ${subsetNodeLabel('HS', link.HS_R)}`;
    }

    return '';
  }

  function normaliseLink(link, family, index) {
    const id = link.id ?? index;
    // The primary name belongs to the gate in this inventory. Public steps
    // carry secondary annotations separately.
    const linkTypeNames = [link.linkTypeName || family];
    const node = {
      raw: link,
      family,
      graphId: `${family}:${id}`,
      id,
      linkType: Number.isInteger(link.linkType) ? link.linkType : -1,
      linkTypeName: link.linkTypeName || family,
      linkTypeNames,
      moduleLabel: moduleLabel(link, family),
      originSector: asNumbers(link.originSector),
      left: null,
      right: null,
      allCells: [],
    };

    node.left = sideFromLink(link, 'left');
    node.right = sideFromLink(link, 'right');
    node.allCells = union(node.left.cells, node.right.cells);
    return node;
  }

  function linkSourceIds(node) {
    const raw = node?.raw || {};
    return [
      raw.LS_L?.uniqueID, raw.LS_R?.uniqueID,
      raw.HS_L?.uniqueID, raw.HS_R?.uniqueID,
      raw.left?.uniqueID, raw.right?.uniqueID,
      raw.left?.id, raw.right?.id,
    ].filter(value => value != null).map(String);
  }

  function startMatchesNode(node, startNodeIds) {
    if (!startNodeIds?.ids?.size && !startNodeIds?.cells?.size) return true;
    return linkSourceIds(node).some(id => startNodeIds.ids.has(id))
      || [...(startNodeIds.cells || [])].some(cell => node.allCells.includes(cell));
  }

  function directedView(node, forward) {
    const entry = forward ? node.left : node.right;
    const exit = forward ? node.right : node.left;
    return {
      key: `${node.graphId}:${forward ? 'F' : 'R'}`,
      node,
      forward,
      direction: forward ? 'F' : 'R',
      entry,
      exit,
    };
  }

  function weakKey(weakType, digit) {
    return `${weakType}:${digit ?? ''}`;
  }

  function stepWeakKey(step) {
    return weakKey(step.weakIn, step.weakDigit);
  }

  function connectionWeakKey(weak) {
    return weakKey(weak?.weakType ?? '', weak?.digit ?? null);
  }

  function viewSemanticKey(view, reverse = false) {
    const entry = reverse ? view.exit : view.entry;
    const exit = reverse ? view.entry : view.exit;
    const direction = reverse
      ? (view.forward ? 'R' : 'F')
      : view.direction;
    return [
      view.node.family,
      view.node.linkType,
      view.node.linkTypeName,
      direction,
      sideKey(entry),
      sideKey(exit),
    ].join('>');
  }

  function flattenLinkSet(linkset, flattener) {
    if (!linkset) return [];
    if (!Array.isArray(linkset)) return [];
    if (!linkset.length) return [];
    if (linkset[0] && !Array.isArray(linkset[0])) return linkset;
    return flattener ? flattener(linkset) : linkset.flat();
  }

  function buildLinkInventory(cand, options) {
    const includeStrong = options.includeStrong !== false;
    const includeAls = options.includeAls === true;
    const includeAhs = options.includeAhs === true;
    const includeChromatic = options.includeChromatic === true;
    const includeHydra = options.includeHydra === true;
    const strongSet = includeStrong
      ? (options.strongLinkSet || core.buildStrongLinks(cand, {
        includeAlmostFish: (options.strongLinkTypes ?? [0, 1, 2, 3, 4]).includes(7),
        includeAlmostMultiFish: options.includeAlmostMultiFish === true,
        includeAlmostMsls: options.includeAlmostMsls === true,
      includeParity: options.includeParity === true,
      includeFirework: options.includeFirework === true,
      ahsList: options.ahsList,
      includeAlmostMultiFish: options.includeAlmostMultiFish === true,
      includeLargeParity: options.includeLargeParity === true,
        strongLinkTypes: options.strongLinkTypes,
        almostFish: options.almostFish,
      }))
      : [];
    const selectedStrongTypes = new Set(options.strongLinkTypes ?? [0, 1, 2, 3, 4]);
    if (options.includeAlmostMultiFish === true) selectedStrongTypes.add(12);
    if (options.includeAlmostMsls === true) selectedStrongTypes.add(9);
    if (options.includeParity === true) selectedStrongTypes.add(10);
    if (options.includeFirework === true) selectedStrongTypes.add(13);
    if (options.includeLargeParity === true) selectedStrongTypes.add(11);
    // A prebuilt strong set may have been supplied by the UI without AMSL.
    let strongLinks = flattenLinkSet(strongSet, core.flattenStrongLinks)
      .filter(link => selectedStrongTypes.has(Number(link.linkType)));
    if (includeStrong && options.includeAlmostMsls === true && options.strongLinkSet
      && !strongSet[9]) {
      const nextId=Math.max(-1,...strongLinks.map(link=>Number(link.id)||0))+1;
      strongLinks.push(...core.buildStrongLinks(cand,{strongLinkTypes:[],includeAlmostMsls:true})[9]
        .map((link,i)=>({...link,id:nextId+i})));
    }

    if (includeStrong && options.includeFirework === true && options.strongLinkSet && !strongSet[13]) {
      const nextId = Math.max(-1, ...strongLinks.map(link => Number(link.id) || 0)) + 1;
      strongLinks.push(...core.buildStrongLinks(cand, { strongLinkTypes: [], includeFirework: true })[13]
        .map((link, i) => ({ ...link, id: nextId + i })));
    }
    if (includeStrong && options.includeParity === true && options.strongLinkSet && !strongSet[10]) {
      const nextId=Math.max(-1,...strongLinks.map(link=>Number(link.id)||0))+1;
      strongLinks.push(...core.buildStrongLinks(cand,{strongLinkTypes:[],includeParity:true})[10]
        .map((link,i)=>({...link,id:nextId+i})));
    }

    if(includeStrong && options.includeLargeParity === true && options.strongLinkSet && !strongSet[11]) {
      const nextId=Math.max(-1,...strongLinks.map(link=>Number(link.id)||0))+1;
      strongLinks.push(...core.buildStrongLinks(cand,{strongLinkTypes:[],includeLargeParity:true})[11]
        .map((link,i)=>({...link,id:nextId+i})));
    }
    if (includeStrong && options.includeAlmostMultiFish === true && options.strongLinkSet && !strongSet[12]) {
      const nextId=Math.max(-1,...strongLinks.map(link=>Number(link.id)||0))+1;
      strongLinks.push(...core.buildStrongLinks(cand,{strongLinkTypes:[],includeAlmostMultiFish:true,almostFish:options.almostFish})[12].map((link,i)=>({...link,id:nextId+i})));
    }
    let alsSet = [];
    let alsList = options.alsList || [];
    if (includeAls) {
      alsList = alsList.length
        ? alsList
        : core.alsConstructor?.(cand, {
          ...(Number.isInteger(options.alsMaxSizeDOF)
            ? { maxSizeDOF: options.alsMaxSizeDOF } : {}),
          ...(Number.isInteger(options.alsMaxSizeFox)
            ? { maxSizeFox: options.alsMaxSizeFox } : {}),
        }) || [];
      if (Number.isInteger(options.alsMaxCells)) {
        alsList = alsList.filter(als => (als.alsAllCells || []).length <= options.alsMaxCells);
      }
      alsSet = options.alsLinkSet || core.buildAlsLinks(cand, {
        alsList,
        strictSingleCommon: options.strictAlsSingleCommon ?? true,
        maxLinks: options.maxAlsLinks ?? options.maxAlsDofLinks,
      });
    }
    const alsLinks = flattenLinkSet(alsSet, core.flattenAlsLinks);

    // A standalone ALS boundary is a valid AIC node.  It is the form used by
    // ALS-backed M/W/H constructions: the ALS exposes one RCC digit to an
    // ordinary strong link, rather than first pairing with another ALS.  The
    // ALS constructor already computed the per-digit RCC cells and potential
    // eliminations, so keep that record as the source of truth.
    if (includeAls) {
      const standalone = [];
      const seen = new Set();
      const sourceAls = alsList.filter(als =>
        Number(als.alsDOF) === 1
        && (als.alsAllCells || []).length > 1,
      );
      let nextId = 1000000;
      for (const als of sourceAls) {
        const entrySubset = {
          uniqueID: als.uniqueID,
          cells: [...(als.alsAllCells || [])],
          digits: [...(als.alsDigits || [])],
          rccList: [...(als.rccList || [])],
          sector: als.alsSector,
        };
        for (const rcc of als.rccList || []) {
          const digit = Number(rcc.rccDigit);
          const rccCells = [...(rcc.rccCells || [])];
          if (!Number.isInteger(digit) || !rccCells.length) continue;
          const rccSectors = [...(rcc.rccSectors || [])];
          const rccElims = [...(rcc.rccPotentialElim || [])];
          const hasStrongContinuation = strongLinks.some(link => {
            const sides = [
              {
                cells: link.activeCells || [],
                digits: link.startingDigits || [],
                sectors: (link.startCellsSector || {})[digit] || [],
                elims: (link.potentialElimStart || {})[digit] || [],
              },
              {
                cells: link.linkedCells || [],
                digits: link.linkDigits || [],
                sectors: (link.linkCellsSector || {})[digit] || [],
                elims: (link.potentialElimEnd || {})[digit] || [],
              },
            ];
            return sides.some(side => side.digits.includes(digit)
              && intersection(rccSectors, side.sectors).length
              && isSubsetOf(rccCells, side.elims)
              && isSubsetOf(side.cells, rccElims));
          });
          if (!hasStrongContinuation) continue;
          const exposedDigits = (als.alsDigits || []).filter(value => value !== digit);
          if (!exposedDigits.length) continue;
          const key = `${als.uniqueID}|${digit}|${rccCells.join(',')}`;
          if (seen.has(key)) continue;
          seen.add(key);

          const cellsByDigit = {};
          for (const value of exposedDigits) {
            cellsByDigit[value] = (als.alsAllCells || [])
              .filter(cell => (cand[cell] || []).includes(value));
          }
          const sectorMap = {};
          for (const value of exposedDigits) {
            const positions = cellsByDigit[value];
            sectorMap[value] = core.UNITS
              .map((unit, sector) => positions.length && positions.every(cell => unit.includes(cell)) ? sector : -1)
              .filter(sector => sector >= 0);
          }

          standalone.push({
            id: nextId++,
            linkType: core.ALS_RCC ?? 5,
            linkTypeName: 'ALS_RCC',
            standaloneAls: true,
            standaloneEntrySubset: entrySubset,
            standaloneExitSubset: {
              uniqueID: `${als.uniqueID}:rcc:${digit}`,
              cells: [...rccCells],
              digits: [digit],
              rccList: [{
                rccDigit: digit,
                rccCells: [...rccCells],
                rccSectors,
                rccPotentialElim: rccElims,
              }],
              sector: als.alsSector,
            },
            activeCells: [...(als.alsAllCells || [])],
            linkedCells: [...rccCells],
            startingDigits: [...exposedDigits],
            linkDigits: [digit],
            startCellsSector: sectorMap,
            linkCellsSector: { [digit]: rccSectors },
            potentialElimStart: Object.fromEntries(
              (als.rccList || []).map(record => [
                Number(record.rccDigit), [...(record.rccPotentialElim || [])],
              ]),
            ),
            potentialElimEnd: { [digit]: rccElims },
            startDigitSwapAvailable: [],
            endDigitSwapAvailable: [],
            C: {
              digit,
              digits: [digit],
              restrictedDigits: [digit],
              leftCells: [],
              rightCells: [...rccCells],
              sectors: rccSectors,
            },
          });
        }
      }
      alsLinks.push(...standalone);
    }
    let ahsSet = [];
    let ahsList = options.ahsList || [];
    if (includeAhs && typeof core.buildAhsLinks === 'function') {
      ahsList = ahsList.length
        ? ahsList
        : core.ahsConstructor?.(cand, { maxSize: 8, maxSizeFox: 7 }) || [];
      ahsSet = options.ahsLinkSet || core.buildAhsLinks(cand, {
        ahsList,
        strongLinkSet: includeStrong ? strongSet : undefined,
        minDof: options.minAhsDof ?? 1,
        maxDof: options.maxAhsDof ?? 3,
        strictSingleCommon: options.strictAhsSingleCommon ?? false,
        maxLinks: options.maxAhsLinks,
      });
    }
    const ahsLinks = flattenLinkSet(ahsSet, core.flattenAhsLinks);
    const chromaticLinks = includeChromatic
      ? flattenLinkSet(options.chromaticLinkSet, links => links)
      : [];
    const hydraLinks = includeHydra
      ? flattenLinkSet(options.hydraLinkSet, links => links)
      : [];

    return {
      links: [
        ...strongLinks.map((link, index) => normaliseLink(link, 'SL', index)),
        ...alsLinks.map((link, index) => normaliseLink(link, 'ALS', index)),
        ...ahsLinks.map((link, index) => normaliseLink(link, 'AHS', index)),
        ...chromaticLinks.map((link, index) => normaliseLink(link, 'CHROMATIC', index)),
        ...hydraLinks.map((link, index) => normaliseLink(link, 'HYDRA', index)),
      ],
      counts: {
        strong: strongLinks.length,
        als: alsLinks.length,
        ahs: ahsLinks.length,
        chromatic: chromaticLinks.length,
        hydra: hydraLinks.length,
      },
      source: { strongSet, alsSet, ahsSet, alsStandalone: alsLinks.filter(link => link.standaloneAls),
        alsList, ahsList, chromaticSet: chromaticLinks, hydraSet: hydraLinks },
    };
  }

  function buildChainGraph(linkNodes, onProgress = null) {
    const views = [];
    const viewsByKey = new Map();
    const entryByCells = new Map();
    const entryByDigitSector = new Map();
    const entryByAlsCell = new Map();
    const alcAlsViews = [];
    const alcAhsViews = [];
    const alcStrongViews = [];
    const chromaticViews = [];
    const chromaticByEntryDigit = new Map();

    for (const node of linkNodes) {
      if (onProgress && views.length % 256 === 0) {
        onProgress({ stage: 'graph', directedViews: views.length });
      }
      for (const view of [directedView(node, true), directedView(node, false)]) {
        views.push(view);
        viewsByKey.set(view.key, view);

        if (node.linkTypeName === 'ALS_RCC'
          || (node.family === 'SL' && node.linkType === 4)) alcAlsViews.push(view);
        if (node.linkTypeName === 'AHS_RCC') alcAhsViews.push(view);
        if (node.family === 'SL' && [0, 1].includes(node.linkType)) alcStrongViews.push(view);
        if (node.family === 'CHROMATIC') {
          chromaticViews.push(view);
          for (const digit of view.entry.digits) {
            const bucket = chromaticByEntryDigit.get(digit) || [];
            bucket.push(view);
            chromaticByEntryDigit.set(digit, bucket);
          }
        }

        const localBucket = entryByCells.get(view.entry.cellKey) || [];
        localBucket.push(view);
        entryByCells.set(view.entry.cellKey, localBucket);

        const entrySubset = alsSubsetForSide(view, 'entry');
        if (entrySubset) {
          for (const cell of asNumbers(entrySubset.cells)) {
            const moduleBucket = entryByAlsCell.get(cell) || [];
            moduleBucket.push(view);
            entryByAlsCell.set(cell, moduleBucket);
          }
        }

        if (view.entry.conveyance !== 'CELLS') {
          for (const digit of mapDigits(view.entry.sectorsByDigit)) {
            for (const sector of view.entry.sectorsByDigit[digit]) {
              const key = `${digit}|${sector}`;
              const sectorBucket = entryByDigitSector.get(key) || [];
              sectorBucket.push(view);
              entryByDigitSector.set(key, sectorBucket);
            }
          }
        }
      }
    }

    return {
      nodes: linkNodes,
      views,
      viewsByKey,
      entryByCells,
      entryByDigitSector,
      entryByAlsCell,
      alcAlsViews,
      alcAhsViews,
      alcStrongViews,
      chromaticViews,
      chromaticByEntryDigit,
    };
  }

  function localConnection(fromView, toView, cand = null) {
    if (invalidSharedAlsConnection(fromView, toView)) return null;
    const exit = fromView.exit;
    const entry = toView.entry;
    const overlap = intersection(exit.cells, entry.cells);

    // A grouped-to-cell NAND is only valid at a real shared cell.  Do not
    // infer it from the group's sector metadata: both displayed digits must
    // still be live candidates in that overlap cell.
    if (exit.cellKey !== entry.cellKey) {
      if (!overlap.length || exit.digits.length !== 1 || entry.digits.length !== 1) return null;
      const fromDigit = exit.digits[0];
      const toDigit = entry.digits[0];
      if (fromDigit === toDigit || !cand
        || !overlap.some(cell => (cand[cell] || []).includes(fromDigit)
          && (cand[cell] || []).includes(toDigit))) return null;
      // A grouped side cannot use a partial overlap as a local NAND. If its
      // digit can also live in a non-overlapping member, the group may be
      // true without the overlapping cell taking that digit, so the apparent
      // cell-to-group handoff is not a proved weak link.
      const fromCells = exit.cells.filter(cell => (cand[cell] || []).includes(fromDigit));
      const toCells = entry.cells.filter(cell => (cand[cell] || []).includes(toDigit));
      if (!fromCells.every(cell => overlap.includes(cell))
        || !toCells.every(cell => overlap.includes(cell))) return null;
      return {
        weakType: LOCAL_WEAK,
        weakTypeName: WEAK_TYPE_NAMES[LOCAL_WEAK],
        digit: toDigit,
        fromDigit,
        toDigit,
        cells: overlap,
        sectors: [],
      };
    }
    // AHS_RCC endpoints convey a hidden-single cell set. Their local weak
    // connection is cellular: the same reduced HS side may be entered from
    // either direction without requiring a digit swap on a single cell.
    if (exit.conveyance === 'CELLS' || entry.conveyance === 'CELLS') {
      return {
        weakType: LOCAL_WEAK,
        weakTypeName: WEAK_TYPE_NAMES[LOCAL_WEAK],
        digit: null,
        cells: [...exit.cells],
        sectors: [],
      };
    }
    if (exit.cells.length !== 1 || entry.cells.length !== 1) return null;
    if (!hasIntersection(exit.digits, entry.swapDigits)) return null;
    if (!hasIntersection(entry.digits, exit.swapDigits)) return null;

    // A local weak link may change digits in the same cell. Keep both sides
    // so the renderer can mark the complete (a-b) inference.
    const fromDigit = exit.digits.find(value => entry.swapDigits.includes(value)) ?? null;
    const toDigit = entry.digits.find(value => exit.swapDigits.includes(value)) ?? null;

    // A local weak inference must switch the candidate state. Reusing the
    // same digit on the same cell is a self-edge, not a NAND connection;
    // accepting it creates bogus output such as `(5-5)r1c6`.
    if (fromDigit == null || toDigit == null || fromDigit === toDigit) return null;
    if (cand && !exit.cells.some(cell => (cand[cell] || []).includes(fromDigit)
      && (cand[cell] || []).includes(toDigit))) return null;

    return {
      weakType: LOCAL_WEAK,
      weakTypeName: WEAK_TYPE_NAMES[LOCAL_WEAK],
      digit: toDigit,
      fromDigit,
      toDigit,
      cells: [...exit.cells],
      sectors: [],
    };
  }

  function sectorConnection(fromView, toView, forcedDigit = null) {
    if (invalidSharedAlsConnection(fromView, toView)) return null;
    const aNode = fromView.node;
    const bNode = toView.node;
    const aSide = fromView.exit;
    const bSide = toView.entry;

    // AHS links use cell conveyance; they cannot be matched as ordinary
    // digit-in-sector links.
    if (aSide.conveyance === 'CELLS' || bSide.conveyance === 'CELLS') return null;
    if (alsModulesOverlap(fromView, toView)) return null;
    if (hasIntersection(aNode.allCells, bNode.allCells)) return null;
    if (hasIntersection(aSide.cells, bSide.cells)) return null;

    const digits = forcedDigit == null
      ? intersection(mapDigits(aSide.sectorsByDigit), mapDigits(bSide.sectorsByDigit))
      : [forcedDigit];

    for (const digit of digits) {
      const aSectors = aSide.sectorsByDigit[digit] || [];
      const bSectors = bSide.sectorsByDigit[digit] || [];
      const aElims = aSide.potentialElimByDigit[digit] || [];
      const bElims = bSide.potentialElimByDigit[digit] || [];
      const sharedSectors = intersection(aSectors, bSectors);

      if (!sharedSectors.length || !aElims.length || !bElims.length) continue;
      if (!isSubsetOf(aSide.cells, bElims)) continue;
      if (!isSubsetOf(bSide.cells, aElims)) continue;

      return {
        weakType: SECTOR_WEAK,
        weakTypeName: WEAK_TYPE_NAMES[SECTOR_WEAK],
        digit,
        fromDigit: digit,
        toDigit: digit,
        cells: union(aSide.cells, bSide.cells),
        sectors: sharedSectors,
      };
    }

    // Anti-King and Anti-Knight are pairwise peer constraints, not sectors.
    // A grouped weak handoff can therefore be valid even when the two sides
    // have no common row/column/box/variation unit.  The side elimination
    // envelopes already contain the complete active peer graph; use their
    // reciprocal containment as the proof for this variation-only edge.
    const variants = core.getVariantSettings?.() || {};
    if (variants.antiKing || variants.antiKnight) {
      for (const digit of digits) {
        const aCells = aSide.cells.filter(cell => (aSide.digits || []).includes(digit));
        const bCells = bSide.cells.filter(cell => (bSide.digits || []).includes(digit));
        const aElims = aSide.potentialElimByDigit[digit] || [];
        const bElims = bSide.potentialElimByDigit[digit] || [];
        if (!aCells.length || !bCells.length
          || !aCells.every(cell => bElims.includes(cell))
          || !bCells.every(cell => aElims.includes(cell))) continue;

        return {
          weakType: SECTOR_WEAK,
          weakTypeName: WEAK_TYPE_NAMES[SECTOR_WEAK],
          digit,
          fromDigit: digit,
          toDigit: digit,
          cells: union(aSide.cells, bSide.cells),
          sectors: [],
          variationPeer: true,
        };
      }
    }

    return null;
  }

  function directConnection(fromView, toView, cand = null) {
    if (invalidSharedAlsConnection(fromView, toView)) return null;
    const hydra = hydraLinkConnection(fromView, toView);
    if (hydra) return hydra;
    const modular = alsModuleConnection(fromView, toView);
    if (modular) return modular;
    const chromatic = chromaticLinkConnection(fromView, toView);
    if (chromatic) return chromatic;
    if (alsModulesOverlap(fromView, toView)) return null;
    return localConnection(fromView, toView, cand)
      || sectorConnection(fromView, toView);
  }

  // A Type 3 chromatic node is a set-to-set XOR boundary.  Its sides expose
  // the cells that can see every cell on that side, so the handoff is proved
  // by reciprocal peer containment rather than by requiring both sets to
  // occupy one common Sudoku sector.
  function chromaticLinkConnection(fromView, toView) {
    if (fromView.node.family !== 'CHROMATIC' && toView.node.family !== 'CHROMATIC') return null;
    if (hasIntersection(fromView.node.allCells, toView.node.allCells)) return null;

    const left = fromView.exit;
    const right = toView.entry;
    const sharedDigits = intersection(left.digits, right.digits);
    for (const digit of sharedDigits) {
      const leftPeers = left.potentialElimByDigit[digit] || [];
      const rightPeers = right.potentialElimByDigit[digit] || [];
      if (!leftPeers.length || !rightPeers.length) continue;
      if (!isSubsetOf(left.cells, rightPeers)) continue;
      if (!isSubsetOf(right.cells, leftPeers)) continue;
      return {
        weakType: SECTOR_WEAK,
        weakTypeName: WEAK_TYPE_NAMES[SECTOR_WEAK],
        digit,
        fromDigit: digit,
        toDigit: digit,
        cells: union(left.cells, right.cells),
        sectors: [],
        chromatic: true,
      };
    }
    return null;
  }

  // Hydra modules are opt-in AIC links. Their boundary interfaces are
  // already reduced by the Hydra proof, so the graph only needs to validate
  // the ordinary sector handoff between the exit and entry interfaces.
  function hydraLinkConnection(fromView, toView) {
    if (fromView.node.family !== 'HYDRA' && toView.node.family !== 'HYDRA') return null;
    if (hasIntersection(fromView.node.allCells, toView.node.allCells)) return null;

    const sharedDigits = intersection(fromView.exit.digits, toView.entry.digits);
    for (const digit of sharedDigits) {
      const leftSectors = fromView.exit.sectorsByDigit[digit] || [];
      const rightSectors = toView.entry.sectorsByDigit[digit] || [];
      const sharedSectors = intersection(leftSectors, rightSectors);
      const leftElims = fromView.exit.potentialElimByDigit[digit] || [];
      const rightElims = toView.entry.potentialElimByDigit[digit] || [];
      if (!sharedSectors.length || !leftElims.length || !rightElims.length) continue;
      if (!isSubsetOf(fromView.exit.cells, rightElims)
        || !isSubsetOf(toView.entry.cells, leftElims)) continue;
      return {
        weakType: SECTOR_WEAK,
        weakTypeName: WEAK_TYPE_NAMES[SECTOR_WEAK],
        digit,
        fromDigit: digit,
        toDigit: digit,
        cells: union(fromView.exit.cells, toView.entry.cells),
        sectors: sharedSectors,
        hydra: true,
      };
    }
    return null;
  }

  // ALC is the mixed ALS/AHS bridge.  It is intentionally opt-in: ordinary
  // AIC walks must continue to reject a digit-conveyance to cell-conveyance
  // handoff.  In an ALC-XZ walk the shared RCC is a digit on the ALS edge and
  // the reduced-cell side of the AHS edge.
  function alcMixedConnection(cand, fromView, toView) {
    const fromIsAls = ((fromView.node.family === 'ALS'
      && fromView.node.linkTypeName === 'ALS_RCC')
      || (fromView.node.family === 'SL' && fromView.node.linkType === 4))
      && fromView.exit.conveyance !== 'CELLS';
    const toIsAhs = toView.node.family === 'AHS'
      && toView.node.linkTypeName === 'AHS_RCC'
      && toView.entry.conveyance === 'CELLS';
    const fromIsAhs = fromView.node.family === 'AHS'
      && fromView.node.linkTypeName === 'AHS_RCC'
      && fromView.exit.conveyance === 'CELLS';
    const toIsAls = ((toView.node.family === 'ALS'
      && toView.node.linkTypeName === 'ALS_RCC')
      || (toView.node.family === 'SL' && toView.node.linkType === 4))
      && toView.entry.conveyance !== 'CELLS';
    const fromIsStrong = fromView.node.family === 'SL'
      && [0, 1].includes(fromView.node.linkType);
    const toIsStrong = toView.node.family === 'SL'
      && [0, 1].includes(toView.node.linkType);

    if ((fromIsStrong && toIsAhs) || (fromIsAhs && toIsStrong)) {
      const ahsView = fromIsStrong ? toView : fromView;
      const strongSide = fromIsStrong ? fromView.exit : toView.entry;
      const ahsRaw = ahsView.node.raw;
      const ahsRcc = ahsView.forward ? ahsRaw.RCC_Left : ahsRaw.RCC_Right;
      const rccDigits = ahsRcc?.digits || ahsRcc?.rccDigits || [];
      const sharedDigits = intersection(strongSide.digits, rccDigits);
      const rccCells = ahsRcc?.cells || (ahsRcc?.hiddenCell == null ? [] : [ahsRcc.hiddenCell]);
      if (!sharedDigits.length || !rccCells.length || !strongSide.cells.length) return null;
      if (hasIntersection(strongSide.cells, rccCells)) return null;
      if (!strongSide.cells.every(cell => rccCells.every(other => core.peersOf(cell).includes(other)))) return null;
      return {
        weakType: SECTOR_WEAK,
        weakTypeName: WEAK_TYPE_NAMES[SECTOR_WEAK],
        digit: sharedDigits[0],
        fromDigit: sharedDigits[0],
        toDigit: sharedDigits[0],
        cells: union(strongSide.cells, rccCells),
        sectors: [],
        modular: true,
        modularFamily: 'ALC',
        alc: true,
        alcDigits: sharedDigits,
        alcAlsCells: strongSide.cells,
        alcAhsCells: rccCells,
      };
    }

    if ((!fromIsAls || !toIsAhs) && (!fromIsAhs || !toIsAls)) return null;

    const alsView = fromIsAls ? fromView : toView;
    const ahsView = fromIsAls ? toView : fromView;
    const alsSide = fromIsAls ? fromView.exit : toView.entry;
    const ahsSide = fromIsAls ? toView.entry : fromView.exit;
    const ahsRaw = ahsView.node.raw;
    const ahsRcc = ahsView.forward ? ahsRaw.RCC_Left : ahsRaw.RCC_Right;
    const alsCells = [...alsSide.cells];
    // The AHS link builder has already selected the valid RCC digits for this
    // endpoint. In an AHS-XZ module those digits are the actual restricted
    // common bridge used by the mixed ALS/AHS walk.
    const ahsRccDigits = [...(ahsRcc?.digits || ahsRcc?.rccDigits || [])];
    // AHS RCC endpoints are represented as `cells` by the current link
    // builder.  Keep the legacy single `hiddenCell` form as a fallback so the
    // mixed ALS/AHS bridge accepts both link representations.
    const ahsCells = ahsRcc?.cells?.length
      ? [...ahsRcc.cells]
      : (ahsRcc?.hiddenCell == null ? [] : [ahsRcc.hiddenCell]);
    const sharedDigits = intersection(
      alsSide.digits,
      ahsRccDigits,
    );
    if (!sharedDigits.length) return null;
    if (!alsCells.length || !ahsCells.length) return null;
    if (hasIntersection(alsCells, ahsCells)) return null;
    if (!alsCells.every(cell => ahsCells.every(other => core.peersOf(cell).includes(other)))) return null;

    return {
      weakType: SECTOR_WEAK,
      weakTypeName: WEAK_TYPE_NAMES[SECTOR_WEAK],
      digit: sharedDigits[0],
      fromDigit: sharedDigits[0],
      toDigit: sharedDigits[0],
      cells: union(alsCells, ahsCells),
      sectors: [],
      modular: true,
      modularFamily: 'ALC',
      alc: true,
      alcDigits: sharedDigits,
      alcAlsCells: alsCells,
      alcAhsCells: ahsCells,
    };
  }

  function alsSubsetForSide(view, side) {
    const raw = view.node.raw;
    if (raw.standaloneAls) {
      const isEntry = side === 'entry' ? view.forward : !view.forward;
      return isEntry ? raw.standaloneEntrySubset : raw.standaloneExitSubset;
    }
    const isLeft = side === 'entry' ? view.forward : !view.forward;
    if (view.node.family === 'AHS') return isLeft ? raw.HS_L : raw.HS_R;
    return isLeft ? raw.LS_L : raw.LS_R;
  }

  function ahsRccForSide(view, side) {
    const raw = view.node.raw;
    if (view.node.family !== 'AHS') return null;
    const isLeft = side === 'entry' ? view.forward : !view.forward;
    return isLeft ? raw.RCC_Left : raw.RCC_Right;
  }

  function alsSubsetKey(subset) {
    if (!subset) return null;
    if (subset.uniqueID != null) return `id:${subset.uniqueID}`;
    return `cells:${cellsKey(subset.cells || [])}|digits:${asNumbers(subset.digits).join(',')}`;
  }

  function alsModuleCompatible(left, right) {
    if (!left || !right) return false;
    // A modular handoff is through the same ALS module, not through a
    // coordinate- or digit-contained subset that merely resembles it.
    return alsSubsetKey(left) === alsSubsetKey(right);
  }

  function alsModulesOverlap(fromView, toView) {
    if (fromView.node.family !== 'ALS' || toView.node.family !== 'ALS') return false;
    if (fromView.node.linkTypeName !== 'ALS_RCC' || toView.node.linkTypeName !== 'ALS_RCC') return false;

    const fromRaw = fromView.node.raw;
    const toRaw = toView.node.raw;
    const fromCells = union(fromRaw.LS_L?.cells || [], fromRaw.LS_R?.cells || []);
    const toCells = union(toRaw.LS_L?.cells || [], toRaw.LS_R?.cells || []);
    return hasIntersection(fromCells, toCells);
  }

  function invalidSharedAlsConnection(fromView, toView) {
    return fromView.node.family === 'ALS' && toView.node.family === 'ALS'
      && alsModuleCompatible(alsSubsetForSide(fromView, 'exit'), alsSubsetForSide(toView, 'entry'))
      && !alsModuleConnection(fromView, toView);
  }

  function alsModuleConnection(fromView, toView) {
    if (fromView.node.family !== toView.node.family) return null;
    if (!['ALS', 'AHS'].includes(fromView.node.family)) return null;
    const expectedType = fromView.node.family === 'AHS' ? 'AHS_RCC' : 'ALS_RCC';
    if (fromView.node.linkTypeName !== expectedType || toView.node.linkTypeName !== expectedType) return null;

    if (fromView.node.family === 'AHS') {
      const fromSubset = alsSubsetForSide(fromView, 'exit');
      const toSubset = alsSubsetForSide(toView, 'entry');
      if (!alsModuleCompatible(fromSubset, toSubset)) return null;

      const fromRcc = ahsRccForSide(fromView, 'exit');
      const toRcc = ahsRccForSide(toView, 'entry');
      const fromDigit = fromRcc?.hiddenDigits?.length === 1 ? fromRcc.hiddenDigits[0] : null;
      const toDigit = toRcc?.hiddenDigits?.length === 1 ? toRcc.hiddenDigits[0] : null;
      const fromCell = fromRcc?.hiddenCell;
      const toCell = toRcc?.hiddenCell;
      if (fromDigit == null || toDigit == null || fromDigit === toDigit) return null;
      if (fromCell == null || toCell == null || fromCell === toCell) return null;
      if (!core.peersOf(fromCell).includes(toCell)) return null;

      return {
        weakType: LOCAL_WEAK,
        weakTypeName: WEAK_TYPE_NAMES[LOCAL_WEAK],
        digit: null,
        fromDigit,
        toDigit,
        cells: [fromCell, toCell],
        sectors: [],
        modular: true,
        modularFamily: 'AHS',
      };
    }

    const fromSubset = alsSubsetForSide(fromView, 'exit');
    const toSubset = alsSubsetForSide(toView, 'entry');
    if (!alsModuleCompatible(fromSubset, toSubset)) return null;

    // The paired traversals carry their connecting RCC in C.  Comparing
    // only the exposed endpoint digits below misses a reversed reuse of
    // B's module: A -(9)- B -(9)- C can have different outer endpoints.
    // B must enter and leave through distinct RCCs, regardless of link ID
    // or F/R orientation.
    const incomingRcc = asNumbers(fromView.node.raw.C?.restrictedDigits?.length
      ? fromView.node.raw.C.restrictedDigits : alsBridgeDigits(fromView.node.raw));
    const outgoingRcc = asNumbers(toView.node.raw.C?.restrictedDigits?.length
      ? toView.node.raw.C.restrictedDigits : alsBridgeDigits(toView.node.raw));
    if (incomingRcc.length && outgoingRcc.length
      && !incomingRcc.some(left => outgoingRcc.some(right => left !== right))) return null;

    const fromDigit = fromView.exit.digits.length === 1 ? fromView.exit.digits[0] : null;
    const toDigit = toView.entry.digits.length === 1 ? toView.entry.digits[0] : null;
    if (fromDigit == null || toDigit == null || fromDigit === toDigit) return null;

    // A modular handoff is still a NAND weak inference. The shared ALS module
    // may contain either edge, but the two edge cell sets may not use the same
    // physical cell for their respective RCC digits.
    const fromEdgeCells = fromView.exit.cells.filter(cell => fromView.exit.digits.includes(fromDigit));
    const toEdgeCells = toView.entry.cells.filter(cell => toView.entry.digits.includes(toDigit));
    const sharedEdgeCells = intersection(fromEdgeCells, toEdgeCells);
    // The interface cells are expected to belong to the shared ALS.  They
    // are not a reuse error: this is precisely how an ALS module hands its
    // outgoing LS/RCC side to the next node.  Only reject the illegal case
    // where both modular directions use the same physical RCC cell.
    if (sharedEdgeCells.length) return null;

    return {
      // A modular handoff is a weak inference through the shared ALS. It
      // uses the existing sector weak channel but has no single weak digit.
      weakType: SECTOR_WEAK,
      weakTypeName: WEAK_TYPE_NAMES[SECTOR_WEAK],
      digit: null,
      cells: union(fromView.exit.cells, toView.entry.cells),
      sectors: [],
      modular: true,
    };
  }

  function alsBoundaryDigits(view, side) {
    const subset = alsSubsetForSide(view, side);
    const bridgeDigits = alsBridgeDigits(view.node.raw);
    return sortedUnique((subset?.digits || []).filter(digit => !bridgeDigits.includes(digit)));
  }

  function alsBoundaryCells(view, side, digit) {
    if (!alsBoundaryDigits(view, side).includes(digit)) return [];
    const subset = alsSubsetForSide(view, side);
    return subsetRccCells(subset, digit);
  }

  function subsetPotentialEliminations(subset, digit) {
    const record = subset?.rccList?.find(rcc => Number(rcc.rccDigit ?? rcc.digit) === digit);
    return record
      ? [...(record.rccPotentialElim ?? record.potentialElim ?? [])]
      : [];
  }

  function subsetRccCells(subset, digit) {
    const record = subset?.rccList?.find(rcc => Number(rcc.rccDigit ?? rcc.digit) === digit);
    return record
      ? [...(record.rccCells ?? record.cells ?? [])]
      : [];
  }

  function subsetRccSectors(subset, digit) {
    const record = subset?.rccList?.find(rcc => Number(rcc.rccDigit ?? rcc.digit) === digit);
    return record
      ? [...(record.rccSectors ?? record.sectors ?? [])]
      : [];
  }

  function alsTargetCells(leftSubset, rightSubset, digit) {
    const leftTargets = subsetPotentialEliminations(leftSubset, digit);
    const rightTargets = subsetPotentialEliminations(rightSubset, digit);
    return leftTargets.length && rightTargets.length
      ? intersection(leftTargets, rightTargets)
      : [];
  }

  function alsModuleExposedDigits(view, side) {
    const subset = alsSubsetForSide(view, side);
    const restricted = alsBridgeDigits(view.node.raw);
    return sortedUnique((subset?.digits || []).filter(digit => !restricted.includes(digit)));
  }

  function alsModuleBoundaryCells(view, side, digit) {
    const subset = alsSubsetForSide(view, side);
    return subsetRccCells(subset, digit);
  }

  function computeAlsModuleTriggers(cand, steps, out) {
    for (const step of steps) {
      const view = step.view;
      if (view.node.family !== 'ALS' || view.node.linkTypeName !== 'ALS_RCC' || !view.node.raw.C) continue;
      if (view.node.raw.moduleKind === 'ALS_TRAVERSAL') continue;

      const leftSubset = alsSubsetForSide(view, 'entry');
      const rightSubset = alsSubsetForSide(view, 'exit');
      const leftDigits = alsModuleExposedDigits(view, 'entry');
      const rightDigits = alsModuleExposedDigits(view, 'exit');

      for (const digit of intersection(leftDigits, rightDigits)) {
        const leftCells = alsModuleBoundaryCells(view, 'entry', digit);
        const rightCells = alsModuleBoundaryCells(view, 'exit', digit);
        if (!leftCells.length || !rightCells.length) continue;

        addElimination(
          out,
          cand,
          digit,
          alsTargetCells(leftSubset, rightSubset, digit),
          'type1',
        );
      }
    }
  }

  function alsRccTargets(subset, digit) {
    return subsetPotentialEliminations(subset, digit);
  }

  function alsRestrictedCommons(left, right) {
    return intersection(left.digits || [], right.digits || []).filter(digit => {
      return intersection(
        subsetRccSectors(left, digit),
        subsetRccSectors(right, digit),
      ).length > 0;
    });
  }

  function orderedAlsModules(steps) {
    const modules = [];

    for (const step of steps) {
      if (step.view.node.family !== 'ALS' || step.view.node.linkTypeName !== 'ALS_RCC') {
        return [];
      }

      for (const subset of [
        alsSubsetForSide(step.view, 'entry'),
        alsSubsetForSide(step.view, 'exit'),
      ]) {
        if (!subset || subset.dof !== 1) return [];

        const previous = modules[modules.length - 1];
        if (previous && alsModuleCompatible(previous, subset)) {
          modules[modules.length - 1] = compatibleAlsSuperset(previous, subset) || previous;
        } else {
          modules.push(subset);
        }
      }
    }

    return modules;
  }

  function computeAlsXyWingTriggers(cand, steps, out) {
    const modules = orderedAlsModules(steps);
    if (modules.length < 3) return;

    for (let start = 0; start + 2 < modules.length; start++) {
      const a = modules[start];
      const b = modules[start + 1];
      const c = modules[start + 2];
      if (hasIntersection(asNumbers(a.cells), asNumbers(b.cells))
        || alsModuleCompatible(a, c)
        || hasIntersection(asNumbers(b.cells), asNumbers(c.cells))) continue;

      // The middle module carries the two RCC/NAND links. The first and
      // last modules are the endpoints; their common non-RCC digit is the
      // ALS-XY eliminand. For A-B-C, the links are A-B and B-C, while the
      // eliminand is the shared endpoint digit A-C.
      const endpointDigits = intersection(asNumbers(a.digits), asNumbers(c.digits));
      if (!endpointDigits.length) continue;

      const leftBridgeDigits = alsRestrictedCommons(a, b);
      const rightBridgeDigits = alsRestrictedCommons(b, c);
      if (!leftBridgeDigits.length || !rightBridgeDigits.length) continue;

      for (const z of endpointDigits) {
        const aTargets = alsRccTargets(a, z);
        const bTargets = alsRccTargets(c, z);
        const targetCells = aTargets.length && bTargets.length
          ? intersection(aTargets, bTargets)
          : [];
        if (!targetCells.length) continue;

        const aBridge = leftBridgeDigits.find(digit => digit !== z);
        const bBridge = rightBridgeDigits.find(digit => digit !== z && digit !== aBridge);
        if (aBridge == null || bBridge == null) continue;
        if (!alsRccTargets(a, aBridge).length || !alsRccTargets(b, aBridge).length) continue;
        if (!alsRccTargets(b, bBridge).length || !alsRccTargets(c, bBridge).length) continue;

        addElimination(out, cand, z, targetCells, 'type1');
      }
    }
  }

  function computeAlsBoundary(cand, leftView, rightView, out) {
    const leftDigits = endpointBoundaryDigits(leftView, 'entry');
    const rightDigits = endpointBoundaryDigits(rightView, 'exit');

    // An open ALS chain terminates on the exposed LS_L / LS_R remainders. The
    // endpoint RCC and bridge C belong to the link gates, not this boundary.
    for (const digit of intersection(leftDigits, rightDigits)) {
      const leftCells = endpointBoundaryCells(leftView, 'entry', digit);
      const rightCells = endpointBoundaryCells(rightView, 'exit', digit);
      if (!leftCells.length || !rightCells.length) continue;

      addElimination(
        out,
        cand,
        digit,
        intersection(
          endpointBoundaryPotential(leftView, 'entry', digit),
          endpointBoundaryPotential(rightView, 'exit', digit),
        ),
        'type1',
      );
    }

    // Preserve the single-cell boundary trigger for unequal edge digits, but
    // never reduce a multi-cell ALS edge to one RCC cell.
    for (const digit of symmetricDifference(leftDigits, rightDigits)) {
      const leftCells = endpointBoundaryCells(leftView, 'entry', digit);
      const rightCells = endpointBoundaryCells(rightView, 'exit', digit);
      if (leftCells.length === 1
        && rightCells.length > 0
        && rightCells.every(rightCell => core.peersOf(leftCells[0]).includes(rightCell))) {
        addElimination(out, cand, digit, leftCells, 'type2');
      }
      if (rightCells.length === 1
        && leftCells.length > 0
        && leftCells.every(leftCell => core.peersOf(rightCells[0]).includes(leftCell))) {
        addElimination(out, cand, digit, rightCells, 'type2');
      }
    }
  }

  function endpointBoundaryDigits(view, side) {
    return view.node.family === 'ALS' && view.node.linkTypeName === 'ALS_RCC'
      ? alsBoundaryDigits(view, side)
      : [...(side === 'entry' ? view.entry : view.exit).digits];
  }

  function endpointBoundaryPotential(view, side, digit) {
    if (view.node.family === 'ALS' && view.node.linkTypeName === 'ALS_RCC') {
      if (!alsBoundaryDigits(view, side).includes(digit)) return [];
      return subsetPotentialEliminations(alsSubsetForSide(view, side), digit);
    }
    const source = side === 'entry' ? view.entry : view.exit;
    return source.potentialElimByDigit[digit] || [];
  }

  function endpointBoundaryCells(view, side, digit) {
    if (view.node.family === 'ALS' && view.node.linkTypeName === 'ALS_RCC') {
      return alsBoundaryCells(view, side, digit);
    }
    const source = side === 'entry' ? view.entry : view.exit;
    return source.digits.includes(digit) ? [...source.cells] : [];
  }

  function computeChainBoundary(cand, leftView, rightView, out) {
    const leftIsAls = leftView.node.family === 'ALS' && leftView.node.linkTypeName === 'ALS_RCC';
    const rightIsAls = rightView.node.family === 'ALS' && rightView.node.linkTypeName === 'ALS_RCC';
    const leftIsAhs = leftView.node.family === 'AHS' && leftView.node.linkTypeName === 'AHS_RCC';
    const rightIsAhs = rightView.node.family === 'AHS' && rightView.node.linkTypeName === 'AHS_RCC';

    // ALC keeps the ordinary AIC rule at the two non-connected ends. Do not
    // route an ALS/AHS path through the ALS-only boundary reducer: the AHS
    // endpoint is a cell-side XOR edge and must participate in the same OR.
    if ((leftIsAls && rightIsAhs) || (leftIsAhs && rightIsAls)) {
      computeNonConnectedEdge(cand, leftView, rightView, out);
      return;
    }

    if (leftIsAls || rightIsAls) {
      computeAlsBoundary(cand, leftView, rightView, out);
      return;
    }

    computeType1(cand, leftView, rightView, out);
    computeType2(cand, leftView, rightView, out);
  }

  function compatibleAlsSuperset(left, right) {
    if (!left || !right || !alsModuleCompatible(left, right)) return undefined;
    if (alsSubsetKey(left) === alsSubsetKey(right)) return left;

    const leftCells = asNumbers(left.cells);
    const rightCells = asNumbers(right.cells);
    const leftDigits = asNumbers(left.digits);
    const rightDigits = asNumbers(right.digits);
    const rightCellSet = new Set(rightCells);
    const rightDigitSet = new Set(rightDigits);

    return leftCells.every(cell => rightCellSet.has(cell))
      && leftDigits.every(digit => rightDigitSet.has(digit))
      ? right
      : left;
  }

  function alsBridgeDigits(raw) {
    const bridge = raw.C;
    if (!bridge) return [];
    return sortedUnique(bridge.digits?.length
      ? bridge.digits
      : bridge.digit == null ? [] : [bridge.digit]);
  }

  function computeAlsModularTriggers(cand, leftView, rightView, out, includeC = false) {
    const modular = alsModuleConnection(leftView, rightView);
    if (!modular) return;

    const first = alsSubsetForSide(leftView, 'entry');
    const middleLeft = alsSubsetForSide(leftView, 'exit');
    const middleRight = alsSubsetForSide(rightView, 'entry');
    const last = alsSubsetForSide(rightView, 'exit');
    const middle = compatibleAlsSuperset(middleLeft, middleRight);
    if (!first || !middle || !last) return;

    // The modular handoff is a phantom middle module. Its outer LS edges remain
    // available during an open walk; its C-side OR cases are ring-only below.
    const firstDigits = alsBoundaryDigits(leftView, 'entry');
    const lastDigits = alsBoundaryDigits(rightView, 'exit');
    for (const digit of intersection(firstDigits, lastDigits)) {
      addElimination(out, cand, digit, alsTargetCells(first, last, digit), 'type1');
    }

    if (includeC) {
      const rccDigits = new Set([
        ...(leftView.node.raw.RCC_Left ? [leftView.node.raw.RCC_Left.digit] : []),
        ...(leftView.node.raw.RCC_Right ? [leftView.node.raw.RCC_Right.digit] : []),
        ...(rightView.node.raw.RCC_Left ? [rightView.node.raw.RCC_Left.digit] : []),
        ...(rightView.node.raw.RCC_Right ? [rightView.node.raw.RCC_Right.digit] : []),
      ]);
      const leftC = alsBridgeDigits(leftView.node.raw).filter(digit => !rccDigits.has(digit));
      const rightC = alsBridgeDigits(rightView.node.raw).filter(digit => !rccDigits.has(digit));

      for (const digit of intersection(intersection(first.digits || [], middle.digits || []), leftC)) {
        addElimination(out, cand, digit, alsTargetCells(first, middle, digit), 'type1');
      }
      for (const digit of intersection(intersection(middle.digits || [], last.digits || []), rightC)) {
        addElimination(out, cand, digit, alsTargetCells(middle, last, digit), 'type1');
      }
    }
  }

  // Two required digits in each of two houses form a joint Firework
  // constraint. Test the endpoint handoff with the actual house placements;
  // the individual AHS links need not be valid independent XOR edges.
  function findGroupedFireworkWings(cand, limit) {
    const peers = Array.from({length:81}, (_,c) => new Set(core.peersOf(c)));
    const units = Array.from({length:18}, (_,h) => Array.from({length:9}, (_,i) =>
      h < 9 ? h*9+i : i*9+h-9));
    const sees = (a,b) => a === b || peers[a].has(b);
    const biv = Array.from({length:81}, (_,c) => c).filter(c => cand[c]?.length === 2);
    const results = [];
    for (let i=0;i<biv.length;i++) for (let j=i+1;j<biv.length;j++) {
      const a=biv[i], b=biv[j];
      if (sees(a,b) || cand[a].join('') !== cand[b].join('')) continue;
      for (const z of cand[a]) {
        const x=cand[a].find(d=>d!==z);
        const targets=Array.from({length:81},(_,c)=>c).filter(c=>
          c!==a && c!==b && cand[c]?.includes(z) && sees(c,a) && sees(c,b));
        if (!targets.length) continue;
        for (let h=0;h<18;h++) for (let k=h+1;k<18;k++) {
          // Restrict to intersecting row/column houses and require a shared
          // candidate for both digits, as in the Firework construction.
          if (h>=9 || k<9) continue;
          const common=units[h].filter(c=>units[k].includes(c) && cand[c]?.includes(x) && cand[c]?.includes(z));
          if (!common.length) continue;
          const vars=[h,k].flatMap(u=>[x,z].map(d=>({d,cells:units[u].filter(c=>cand[c]?.includes(d))})));
          if (vars.some(v=>!v.cells.length)) continue;
          function possible(fixed) {
            const placed=[...fixed];
            function walk(n) {
              if(n===vars.length)return true;
              const {d,cells}=vars[n];
              for(const c of cells) {
                if(placed.some(p=>p.c===c ? p.d!==d : p.d===d && sees(p.c,c)))continue;
                placed.push({c,d});
                if(walk(n+1))return true;
                placed.pop();
              }
              return false;
            }
            return walk(0);
          }
          if (!possible([{c:a,d:x},{c:b,d:x}])) continue;
          const eliminations=targets.filter(c=>!possible([{c:a,d:x},{c:b,d:x},{c,d:z}]))
            .map(c=>({cell:c,digit:z}));
          if (!eliminations.length) continue;
          const group=units[h].concat(units[k]).filter(c=>cand[c]?.some(d=>d===x||d===z));
          // For each digit, the shared seat is XOR with the remaining
          // candidates in each house separately. The two outside groups
          // can both be true when the shared seat is false.
          const gates = [x,z].map(d => {
            const pivot = units[h].find(c => units[k].includes(c));
            const row = units[h].filter(c => c !== pivot && cand[c]?.includes(d));
            const col = units[k].filter(c => c !== pivot && cand[c]?.includes(d));
            return {digit:d, pivot, pivotAvailable:!!cand[pivot]?.includes(d),
              houses:[{sector:h, outside:row}, {sector:k, outside:col}]};
          });
          if (gates.some(g => !g.pivotAvailable)) continue;
          const side=(cell,digits)=>({cells:[cell],digits});
          results.push({length:3,structureName:'Fireworks - A.I.C',isRing:false,eliminations,
            steps:[{entry:side(a,[z]),exit:side(a,[x]),family:'SL',linkType:4},
              {entry:{cells:common,digits:[x]},exit:{cells:[...new Set(group)],digits:[z]},
               family:'FIREWORK',groupedFirework:{digits:[x,z],sectors:[h,k],intersection:common,proofKind:'joint-house-placement',gates,
                 sets:[h,k].map(sector=>({sector,cells:units[sector].filter(c=>cand[c]?.length>1 && cand[c].some(d=>d===x||d===z)),digits:[x,z],atoms:units[sector].flatMap(c=>(cand[c]?.length>1 ? cand[c].filter(d=>d===x||d===z) : []).map(d=>({cell:c,digit:d})))}))},xorConstruction:{kind:'firework',digits:[x,z],sectors:[h,k],
                 intersectionCells:common,left:{digit:x,cells:common},right:{digit:z,cells:[...new Set(group)]}}},
              {entry:side(b,[x]),exit:side(b,[z]),family:'SL',linkType:4}]});
          if(results.length>=limit)return results;
        }
      }
    }
    return results;
  }

  function expandFrom(view, graph, stats, options) {
    // A paired AHS proof is a joint constraint, not a single XOR gate.
    // It may report its own eliminations but cannot be walked as an RCC.
    if (view.node.raw?.pairedAhsProof) return [];
    const out = [];
    const seen = new Set();
    const add = (target, weak) => {
      if (!weak || target.key === view.key || target.node.raw?.pairedAhsProof) return;
      // All transition routes must respect the shared ALS module guard.
      // A rejected modular handoff must not re-enter through a local edge.
      if (view.node.family === 'ALS' && target.node.family === 'ALS'
        && alsModuleCompatible(alsSubsetForSide(view, 'exit'), alsSubsetForSide(target, 'entry'))
        && !alsModuleConnection(view, target)) return;
      if (weak.weakType === LOCAL_WEAK
        && !weak.modular
        && (weak.fromDigit == null
          || weak.toDigit == null
          || weak.fromDigit === weak.toDigit)) return;
      if (view.exit.conveyance !== 'CELLS'
        && target.exit.conveyance !== 'CELLS'
        && sidesShareAtom(view.exit, target.exit)) return;
      const key = `${target.key}|${weak.weakType}|${weak.fromDigit ?? weak.digit ?? ''}|${weak.toDigit ?? weak.digit ?? ''}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ target, ...weak });
    };

    if (options.includeAlc) {
      const targets = (view.node.family === 'ALS'
        || (view.node.family === 'SL' && view.node.linkType === 4))
        ? graph.alcAhsViews
        : [...graph.alcAlsViews, ...graph.alcStrongViews];
      for (const target of targets) {
        if (target.node.graphId === view.node.graphId) continue;
        stats.transitionsChecked += 1;
        add(target, alcMixedConnection(options.candidateGrid, view, target));
        if (out.length >= options.maxBranching) return out;
      }
      // ALC-XZ/ALC-XY phases are dedicated module walks. Once their mixed
      // ALS/AHS handoffs have been offered, do not spend the same breadth
      // budget on unrelated ordinary-link continuations.
      if (options.alcOnly) return out;
    }

    // Chromatic Type 3 nodes can span several sectors, so their sides are
    // intentionally not indexed by one sector.  Probe the XOR peer-envelope
    // relation directly whenever a chromatic node is involved.
    if (view.node.family === 'CHROMATIC' || graph.chromaticViews.length) {
      const targets = view.node.family === 'CHROMATIC'
        ? graph.views.filter(target => intersection(view.exit.digits, target.entry.digits).length)
        : [...new Set(view.exit.digits.flatMap(digit =>
          graph.chromaticByEntryDigit.get(digit) || []))];
      for (const target of targets) {
        if (target.node.graphId === view.node.graphId) continue;
        stats.transitionsChecked += 1;
        add(target, directConnection(view, target, options.candidateGrid));
        if (out.length >= options.maxBranching) return out;
      }
    }

    for (const target of graph.entryByCells.get(view.exit.cellKey) || []) {
      if (target.node.graphId === view.node.graphId) continue;
      stats.transitionsChecked += 1;
      add(target, localConnection(view, target, options.candidateGrid));
      if (out.length >= options.maxBranching) return out;
    }

    // AHS edges convey cells, but may still continue through their shared
    // parent AHS module. Ordinary cellular links stop here.
    if (view.exit.conveyance === 'CELLS' && view.node.family !== 'AHS') return out;

    const exitSubset = alsSubsetForSide(view, 'exit');
    if (exitSubset) {
      const moduleTargets = new Set();
      for (const cell of asNumbers(exitSubset.cells)) {
        for (const target of graph.entryByAlsCell.get(cell) || []) moduleTargets.add(target);
      }
      for (const target of moduleTargets) {
        if (target.node.graphId === view.node.graphId) continue;
        if (!alsModuleCompatible(exitSubset, alsSubsetForSide(target, 'entry'))) continue;
        stats.transitionsChecked += 1;
        add(target, alsModuleConnection(view, target));
        if (out.length >= options.maxBranching) return out;
      }
    }

    for (const digit of mapDigits(view.exit.sectorsByDigit)) {
      for (const sector of view.exit.sectorsByDigit[digit]) {
        const candidates = graph.entryByDigitSector.get(`${digit}|${sector}`) || [];
        for (const target of candidates) {
          if (target.node.graphId === view.node.graphId) continue;
          if (alsModuleConnection(view, target)) continue;
          stats.transitionsChecked += 1;
          add(target, sectorConnection(view, target, digit));
          if (out.length >= options.maxBranching) return out;
        }
      }
    }

    return out;
  }

  function addElimination(out, cand, digit, cells, reason) {
    for (const cell of cells) {
      if (!(cand[cell] || []).includes(digit)) continue;
      const key = `${cell}:${digit}`;
      const existing = out.get(key);
      if (existing) {
        if (!existing.reasons.includes(reason)) existing.reasons.push(reason);
      } else {
        out.set(key, { cell, digit, reasons: [reason] });
      }
    }
  }

  function computeType1(cand, leftView, rightView, out) {
    const left = leftView.entry;
    const right = rightView.exit;
    const commonDigits = intersection(left.digits, right.digits);

    for (const digit of commonDigits) {
      const cells = intersection(
        left.potentialElimByDigit[digit] || [],
        right.potentialElimByDigit[digit] || [],
      );
      addElimination(out, cand, digit, cells, 'type1');
    }
  }

  function computeType2(cand, leftView, rightView, out) {
    const left = leftView.entry;
    const right = rightView.exit;

    computeType2Sides(cand, left, right, out);
  }

  function boundarySide(view, side) {
    const digits = endpointBoundaryDigits(view, side);
    const cellsByDigit = Object.fromEntries(digits.map(digit => [
      digit,
      endpointBoundaryCells(view, side, digit),
    ]));
    const potentialElimByDigit = Object.fromEntries(digits.map(digit => [
      digit,
      endpointBoundaryPotential(view, side, digit),
    ]));
    const cells = sortedUnique(digits.flatMap(digit => cellsByDigit[digit]));

    return { digits, cells, cellsByDigit, potentialElimByDigit };
  }

  function computeType1Sides(cand, left, right, out) {
    for (const digit of intersection(left.digits, right.digits)) {
      const cells = intersection(
        left.potentialElimByDigit[digit] || [],
        right.potentialElimByDigit[digit] || [],
      );
      addElimination(out, cand, digit, cells, 'type1');
    }
  }

  function computeType2Sides(cand, left, right, out) {
    for (const digit of symmetricDifference(left.digits, right.digits)) {
      const leftCells = left.cellsByDigit?.[digit] || left.cells;
      const rightCells = right.cellsByDigit?.[digit] || right.cells;
      const leftSeenByRight = intersection(leftCells, right.potentialElimByDigit[digit] || []);
      const rightSeenByLeft = intersection(rightCells, left.potentialElimByDigit[digit] || []);

      if (leftCells.length === 1 && leftSeenByRight.length === leftCells.length) {
        addElimination(out, cand, digit, leftCells, 'type2');
      }
      if (rightCells.length === 1 && rightSeenByLeft.length === rightCells.length) {
        addElimination(out, cand, digit, rightCells, 'type2');
      }
    }
  }

  function computeNonConnectedEdge(cand, leftView, rightView, out) {
    const left = boundarySide(leftView, 'entry');
    const right = boundarySide(rightView, 'exit');
    computeType1Sides(cand, left, right, out);
    computeType2Sides(cand, left, right, out);
  }

  function computeWeakLinkEliminations(cand, leftView, rightView, weak, out) {
    if (!weak || weak.modular || weak.digit == null || weak.weakType === LOCAL_WEAK) return;
    const left = leftView.exit;
    const right = rightView.entry;
    const excludesCell = (view, side, cell) =>
      ['almost-fish', 'almost-multi-fish'].includes(view.node.raw?.xorConstruction?.kind)
        ? (side.potentialElimByDigit[weak.digit] || []).includes(cell)
        : side.cells.every(endpoint => endpoint !== cell && core.peersOf(endpoint).includes(cell));
    const cells = cand
      .map((values, cell) => ({ values, cell }))
      .filter(({ values, cell }) => values.includes(weak.digit)
        && excludesCell(leftView, left, cell) && excludesCell(rightView, right, cell))
      .map(({ cell }) => cell);
    addElimination(out, cand, weak.digit, cells, 'weak-link');
  }

  function computeAlcBridgeEliminations(cand, weak, out) {
    if (!weak?.alc) return;
    const bridgeCells = sortedUnique([
      ...(weak.alcAlsCells || []),
      ...(weak.alcAhsCells || []),
    ]);
    if (!bridgeCells.length) return;

    // The mixed RCC is a combined digit/cell bridge.  A candidate is removed
    // only when its cell sees every physical bridge cell, for every shared
    // RCC digit.  This is the common ALC-XZ consequence and deliberately does
    // not apply the ordinary ALS/AHS endpoint rules to the wrong conveyance.
    const commonPeers = new Set(core.peersOf(bridgeCells[0]));
    for (const cell of bridgeCells.slice(1)) {
      const peers = new Set(core.peersOf(cell));
      for (const candidate of [...commonPeers]) {
        if (!peers.has(candidate)) commonPeers.delete(candidate);
      }
    }
    for (const digit of weak.alcDigits || []) {
      for (const cell of commonPeers) {
        if (!bridgeCells.includes(cell)) addElimination(out, cand, digit, [cell], 'alc-xz');
      }
    }
  }

  function computeJunctionEliminations(cand, steps, isRing, ringWeak, out) {
    const junctionCount = isRing ? steps.length : steps.length - 1;
    for (let index = 0; index < junctionCount; index++) {
      const left = steps[index].view;
      const right = steps[(index + 1) % steps.length].view;
      const weak = index + 1 < steps.length
        ? steps[index + 1].weakConnection
        : ringWeak;
      if (weak?.alc) {
        // The mixed edge is only the NAND connector between two XOR nodes.
        // It must not eliminate its bridge digit directly.
        continue;
      }
      if (weak?.modular) continue;
      computeWeakLinkEliminations(cand, left, right, weak, out);
      computeNonConnectedEdge(cand, left, right, out);
      if (isRing) computeNonConnectedEdge(cand, right, left, out);
    }

  }

  function computeSameCellRing(cand, leftSide, rightSide, out) {
    // This is the cellular closure rule only. A multi-cell ALS endpoint that
    // happens to have the same cell set is not a same-cell XOR closure.
    if (leftSide.cells.length !== 1 || rightSide.cells.length !== 1) return;
    if (leftSide.cellKey !== rightSide.cellKey) return;
    const keepDigits = new Set(intersection(leftSide.digits, rightSide.digits));
    if (keepDigits.size !== leftSide.cells.length) return;
    if (![...keepDigits].every(digit => leftSide.cells.some(cell => (cand[cell] || []).includes(digit)))) return;

    for (const cell of leftSide.cells) {
      for (const digit of cand[cell] || []) {
        if (!keepDigits.has(digit)) addElimination(out, cand, digit, [cell], 'ring-cell');
      }
    }
  }

  function computeRingEriTransversals(cand, steps, out) {
    const sides = [];
    for (const step of steps) {
      const node = step.view.node;
      if (node.family !== 'SL' || node.linkType !== core.ERI) continue;
      const construction = node.raw?.xorConstruction;
      if (construction?.intersectionCell == null) continue;
      // A secondary ERI annotation can describe different sides from the
      // actual Cell↔Group link. Only use the construction the ring walked.
      for (const cells of [construction.activeCells, construction.linkedCells]) {
        sides.push({
          cells: [...(cells || [])].sort((a, b) => a - b),
          digits: [...(step.view.entry.digits || [])],
          intersectionCell: construction.intersectionCell,
        });
      }
    }

    for (let leftIndex = 0; leftIndex < sides.length; leftIndex++) {
      for (let rightIndex = leftIndex + 1; rightIndex < sides.length; rightIndex++) {
        const left = sides[leftIndex];
        const right = sides[rightIndex];
        if (left.intersectionCell !== right.intersectionCell) continue;
        if (!left.cells.length || left.cells.join(',') !== right.cells.join(',')) continue;
        if (left.digits.length !== 1 || right.digits.length !== 1
          || left.digits[0] === right.digits[0]) continue;

        const keepDigits = new Set([...left.digits, ...right.digits]);
        for (const cell of left.cells) {
          for (const digit of cand[cell] || []) {
            const eliminates = cell === left.intersectionCell
              ? keepDigits.has(digit)
              : !keepDigits.has(digit);
            if (eliminates) {
              addElimination(out, cand, digit, [cell], 'ring-eri-transversal');
            }
          }
        }
      }
    }
  }

  // A pure ERI ring also excludes the shared intersection cell of every ERI.
  // This is distinct from the different-digit transversal rule above.
  function computeEriRingIntersectionEliminations(cand, steps, out) {
    if (steps.length < 3) return;
    const isEriStep = step => step.view.node.family === 'SL'
      && (step.view.node.linkType === core.ERI
        || (step.view.node.linkTypeNames || []).some(name => String(name || '').toUpperCase() === 'ERI'));
    if (steps.some(step => !isEriStep(step))) return;

    const intersections = [];
    for (const step of steps) {
      const cells = intersection(step.view.entry.cells, step.view.exit.cells);
      const digits = intersection(step.view.entry.digits, step.view.exit.digits);
      if (cells.length !== 1 || digits.length !== 1) return;
      intersections.push({ cell: cells[0], digit: digits[0] });
    }

    const digit = intersections[0].digit;
    if (!intersections.every(item => item.digit === digit)) return;
    for (const item of intersections) {
      addElimination(out, cand, digit, [item.cell], 'ring-eri-intersection');
    }
  }

  function computeAhsRingLockedCells(cand, steps, out) {
    for (const step of steps) {
      const view = step.view;
      if (view.node.family !== 'AHS' || view.node.linkTypeName !== 'AHS_RCC') continue;
      const raw = view.node.raw;
      const bridgeCells = raw.ringRccCells?.length
        ? raw.ringRccCells
        : raw.C?.leftCells?.length
          ? raw.C.leftCells
          : intersection(raw.rccStartCells || [], raw.rccLinkedCells || []);
      for (const cell of sortedUnique(bridgeCells || [])) {
        const keepDigits = sortedUnique([
          ...(raw.rccStartDigitsByCell?.[cell] || []),
          ...(raw.rccLinkedDigitsByCell?.[cell] || []),
        ]);
        if (keepDigits.length < 2) continue;
        for (const digit of cand[cell] || []) {
          if (!keepDigits.includes(digit)) {
            addElimination(out, cand, digit, [cell], 'ahs-ring-locked-cell');
          }
        }
      }
    }
  }

  function computeLockedWeak(cand, fromView, toView, weak, out) {
    if (!weak || weak.weakType !== SECTOR_WEAK || weak.digit == null) return;
    const leftElims = fromView.exit.potentialElimByDigit[weak.digit] || [];
    const rightElims = toView.entry.potentialElimByDigit[weak.digit] || [];
    addElimination(
      out,
      cand,
      weak.digit,
      intersection(leftElims, rightElims),
      'ring-weak-lock',
    );
  }

  function computeEvenRingCellularWeak(cand, fromView, toView, weak, out) {
    if (!weak || weak.weakType !== LOCAL_WEAK || weak.digit == null) return;
    if (fromView.exit.cells.length !== 1 || toView.entry.cells.length !== 1) return;
    if (fromView.exit.digits.length !== 1 || toView.entry.digits.length !== 1) return;
    if (fromView.exit.cellKey !== toView.entry.cellKey) return;

    const cell = fromView.exit.cells[0];
    const keepDigits = union(fromView.exit.digits, toView.entry.digits);
    if (!keepDigits.includes(weak.digit)) return;
    if (!keepDigits.every(digit => (cand[cell] || []).includes(digit))) return;

    for (const digit of cand[cell] || []) {
      if (!keepDigits.includes(digit)) addElimination(out, cand, digit, [cell], 'ring-local-cell');
    }
  }

  function computeOverlapRingEliminations(cand, fromView, toView) {
    if (fromView.exit.conveyance === 'CELLS' || toView.entry.conveyance === 'CELLS') return null;
    const cells = intersection(fromView.exit.cells, toView.entry.cells);
    const digits = intersection(fromView.exit.digits, toView.entry.digits);
    if (fromView.exit.cells.length !== 1 || toView.entry.cells.length !== 1) return null;
    if (fromView.exit.digits.length !== 1 || toView.entry.digits.length !== 1) return null;
    if (cells.length !== 1 || digits.length !== 1) return null;

    const out = new Map();
    const keepDigits = new Set(digits);
    if (!digits.every(digit => cells.some(cell => (cand[cell] || []).includes(digit)))) return null;

    for (const cell of cells) {
      for (const digit of cand[cell] || []) {
        if (!keepDigits.has(digit)) addElimination(out, cand, digit, [cell], 'ring-overlap');
      }
    }

    let commonPeers = new Set(core.peersOf(cells[0]));
    for (const cell of cells.slice(1)) {
      const cellPeers = new Set(core.peersOf(cell));
      commonPeers = new Set([...commonPeers].filter(peer => cellPeers.has(peer)));
    }

    for (const peer of commonPeers) {
      if (cells.includes(peer)) continue;
      for (const digit of digits) addElimination(out, cand, digit, [peer], 'ring-overlap');
    }

    return [...out.values()]
      .sort((a, b) => a.cell - b.cell || a.digit - b.digit);
  }

  function evaluateOpenExtension(cand, steps, weak) {
    const out = new Map();
    const boundary = new Map();
    const first = steps[0].view;
    const previous = steps[steps.length - 2].view;
    const terminal = steps[steps.length - 1].view;
    const allAls = steps.length > 1 && steps.every(step =>
      step.view.node.family === 'ALS' && step.view.node.linkTypeName === 'ALS_RCC');

    // The new edge is evaluated once. A modular ALS handoff is only a path
    // placeholder, so it must not contribute ordinary Type 1/2 eliminations.
    if (!weak.modular) {
      computeNonConnectedEdge(cand, previous, terminal, out);
    }
    // ALC bridge edges are NAND connectors only. The outer XOR edges below
    // provide the eliminations.

    if (allAls) {
      // Module and XY triggers belong to the newly reached ALS node, while the
      // XY test receives the path because it needs all three ALS modules.
      computeAlsModularTriggers(cand, previous, terminal, out);
      computeAlsModuleTriggers(cand, [steps[steps.length - 1]], out);
      computeAlsXyWingTriggers(cand, steps, out);
      computeAlsBoundary(cand, first, terminal, boundary);
    } else {
      computeChainBoundary(cand, first, terminal, boundary);
    }

    for (const item of boundary.values()) {
      for (const reason of item.reasons) {
        addElimination(out, cand, item.digit, [item.cell], reason);
      }
    }

    return {
      eliminations: [...out.values()],
      boundaryEliminations: [...boundary.values()],
    };
  }

  function evaluateChain(cand, steps, isRing, ringWeak = null) {
    const out = new Map();
    const boundary = new Map();
    const first = steps[0].view;
    const terminal = steps[steps.length - 1].view;
    const allAls = steps.length > 1 && steps.every(step =>
      step.view.node.family === 'ALS' && step.view.node.linkTypeName === 'ALS_RCC');

    if (steps.length === 1) {
      if (isRing && steps[0].view.node.raw.moduleKind === 'ALS_XZ') {
        computeModularRingEliminations(cand, steps[0].view, out);
      } else {
        for (const item of steps[0].view.node.raw.intrinsicEliminations || []) {
          addElimination(out, cand, item.digit, [item.cell], 'als-xz');
        }
      }
    }

    if (allAls && !isRing) {
      computeAlsModuleTriggers(cand, steps, out);
      for (let index = 0; index + 1 < steps.length; index++) {
        computeAlsModularTriggers(cand, steps[index].view, steps[index + 1].view, out);
      }
      computeAlsXyWingTriggers(cand, steps, out);
      computeAlsBoundary(cand, first, terminal, boundary);
      computeJunctionEliminations(cand, steps, false, null, out);
    } else if (allAls && isRing) {
      for (const step of steps) computeAlsModuleTriggers(cand, [step], out);
      for (let index = 0; index < steps.length; index++) {
        computeAlsModularTriggers(
          cand,
          steps[index].view,
          steps[(index + 1) % steps.length].view,
          out,
          true,
        );
      }
      computeAlsXyWingTriggers(cand, steps, out);
      computeJunctionEliminations(cand, steps, true, ringWeak, out);
    } else {
      // Every weak junction exposes a smaller chain between the two
      // non-connected edges. Keep those eliminations as the path grows instead
      // of waiting until only the outermost pair is evaluated.
      computeJunctionEliminations(cand, steps, isRing, ringWeak, out);
    }

    if (!isRing && !allAls) {
      computeChainBoundary(cand, first, terminal, boundary);
    }

    if (!isRing) {
      for (const item of boundary.values()) {
        for (const reason of item.reasons) {
          addElimination(out, cand, item.digit, [item.cell], reason);
        }
      }
    }

    if (isRing && !(steps.length === 1 && steps[0].view.node.raw.moduleKind === 'ALS_XZ')) {
      computeAhsRingLockedCells(cand, steps, out);
      computeEriRingIntersectionEliminations(cand, steps, out);
      const evenRing = ringWeak !== null && steps.length % 2 === 0;
      for (let index = 0; index < steps.length; index++) {
        const left = steps[index].view;
        const nextIndex = (index + 1) % steps.length;
        const right = steps[nextIndex].view;
        const weak = index + 1 < steps.length
          ? steps[index + 1].weakConnection
          : ringWeak;
        computeLockedWeak(cand, left, right, weak, out);
        if (evenRing) computeEvenRingCellularWeak(cand, left, right, weak, out);
      }

      for (let leftIndex = 0; leftIndex < steps.length; leftIndex++) {
        const left = steps[leftIndex].view;
        for (let rightIndex = leftIndex + 1; rightIndex < steps.length; rightIndex++) {
          const right = steps[rightIndex].view;
          computeSameCellRing(cand, left.entry, right.entry, out);
          computeSameCellRing(cand, left.exit, right.exit, out);
          computeSameCellRing(cand, left.entry, right.exit, out);
          computeSameCellRing(cand, left.exit, right.entry, out);
        }
      }
      computeRingEriTransversals(cand, steps, out);
    }

    return {
      eliminations: [...out.values()]
        .sort((a, b) => a.cell - b.cell || a.digit - b.digit),
      boundaryEliminations: [...boundary.values()]
        .sort((a, b) => a.cell - b.cell || a.digit - b.digit),
    };
  }

  function mergeEliminations(previous, additions) {
    const merged = new Map();
    for (const item of [...previous, ...additions]) {
      const key = `${item.cell}:${item.digit}`;
      const existing = merged.get(key);
      if (existing) {
        existing.reasons = [...new Set([...existing.reasons, ...(item.reasons || [])])];
      } else {
        merged.set(key, { ...item, reasons: [...(item.reasons || [])] });
      }
    }
    return [...merged.values()]
      .sort((a, b) => a.cell - b.cell || a.digit - b.digit);
  }

  function hasOpenTriggerEliminations(evaluation) {
    return evaluation.eliminations.some(item =>
      item.reasons.some(reason => reason === 'type1' || reason === 'type2' || reason === 'or-edge'));
  }

  function publicSide(side) {
    return {
      side: side.name,
      conveyance: side.conveyance,
      cells: [...side.cells],
      digits: [...side.digits],
      rccCells: [...side.rccCells],
      sectorsByDigit: Object.fromEntries(
        Object.entries(side.sectorsByDigit).map(([digit, sectors]) => [digit, [...sectors]]),
      ),
      potentialElimByDigit: Object.fromEntries(
        Object.entries(side.potentialElimByDigit).map(([digit, cells]) => [digit, [...cells]]),
      ),
      swapDigits: [...side.swapDigits],
    };
  }

  function publicStep(step) {
    const module = orientedModule(step.view);
    const raw = step.view.node.raw;
    const entry = publicSide(step.view.entry);
    const exit = publicSide(step.view.exit);
    const secondaryTypes = [
      ...(Array.isArray(raw.secondaryTypes) ? raw.secondaryTypes : []),
      ...(isGroupedAhsNodeStep({
        family: step.view.node.family,
        linkType: step.view.node.linkType,
        entry,
        exit,
      }) ? ['AHS_NODE'] : []),
    ];
    return {
      family: step.view.node.family,
      linkId: step.view.node.id,
      graphId: step.view.node.graphId,
      linkType: step.view.node.linkType,
      linkTypeName: step.view.node.linkTypeName,
      linkTypeNames: [...step.view.node.linkTypeNames],
      secondaryTypes: [...new Set(secondaryTypes)],
      originSectors: [...step.view.node.originSector],
      moduleLabel: moduleLabelForView(step.view, module),
      module,
      ...(['almost-fish', 'almost-multi-fish', 'almost-msls', 'chromatic-type-3', 'permutation-parity', 'large-permutation-parity', 'firework'].includes(raw.xorConstruction?.kind) ? {
        xorConstruction: raw.xorConstruction,
      } : {}),
      ...(step.view.node.family === 'ALS' ? {
        alsNodeIds: [raw.LS_L?.uniqueID, raw.LS_R?.uniqueID, raw.standaloneEntrySubset?.uniqueID]
          .filter(id => id != null),
      } : {}),
      ...(step.view.node.family === 'AHS' ? {
        ahsNodeIds: [raw.left?.uniqueID, raw.right?.uniqueID, raw.AHS_L?.uniqueID,
          raw.AHS_R?.uniqueID, raw.HS_L?.uniqueID, raw.HS_R?.uniqueID]
          .filter(id => id != null),
      } : {}),
      direction: step.view.direction,
      walked: true,
      entrySide: step.view.entry.name,
      exitSide: step.view.exit.name,
      entry,
      exit,
      weakIn: step.weakIn,
      weakInName: step.weakIn == null ? null : WEAK_TYPE_NAMES[step.weakIn],
      weakDigit: step.weakDigit,
      weakFromDigit: step.weakFromDigit ?? step.weakDigit,
      weakToDigit: step.weakToDigit ?? step.weakDigit,
      weakSectors: [...(step.weakSectors || [])],
    };
  }

  function chainValueToken(step) {
    return step.family !== 'SL'
      || (step.linkType === 4 && isBivalveStep(step))
      || step.linkTypeName === 'ALS'
      ? 'V'
      : 'L';
  }

  function chainValuePattern(steps) {
    return steps.map(chainValueToken).join('');
  }

  function isExpandedPublicRccStep(step) {
    return !!step.module?.common
      && !!step.module.entrySideSubset
      && !!step.module.exitSideSubset;
  }

  function publicRccNodeIds(step) {
    return [step.module?.entrySideSubset?.id, step.module?.exitSideSubset?.id]
      .filter(id => id != null)
      .map(String);
  }

  // One RCC traversal is stored as one graph step but displays two LS
  // equalities. Adjacent traversals share their middle LS, so count it once.
  function semanticValuePattern(steps) {
    const tokens = [];
    for (let index = 0; index < steps.length; index++) {
      const step = steps[index];
      if (!isExpandedPublicRccStep(step)) {
        tokens.push(chainValueToken(step));
        continue;
      }

      const previous = steps[index - 1];
      const sharesPrevious = previous && isExpandedPublicRccStep(previous)
        && publicRccNodeIds(step).some(id => publicRccNodeIds(previous).includes(id));
      tokens.push('V');
      if (!sharesPrevious) tokens.push('V');
    }
    return tokens.join('');
  }

  function normalisedSemanticOpenPattern(steps) {
    const pattern = semanticValuePattern(steps);
    if (!pattern || pattern[0] === 'V' || pattern[pattern.length - 1] !== 'V') return pattern;
    return [...pattern].reverse().join('');
  }

  function chainDigits(steps) {
    const digits = [];
    for (const step of steps) {
      // Classifiers are called with both public steps and the walker's
      // internal steps.  Internal steps keep their sides under `view`; do
      // not let that representation abort the whole hierarchy search.
      const entry = step.entry || step.view?.entry;
      const exit = step.exit || step.view?.exit;
      if (!entry || !exit) return [];
      digits.push(...(entry.digits || []), ...(exit.digits || []));
      if (step.weakDigit != null) digits.push(step.weakDigit);
    }
    return sortedUnique(digits);
  }

  function orientedOpenSteps(steps) {
    const pattern = chainValuePattern(steps);
    if (!pattern || pattern[0] === 'V' || pattern[pattern.length - 1] !== 'V') return [...steps];

    return [...steps].reverse().map(step => ({
      ...step,
      entrySide: step.exitSide,
      exitSide: step.entrySide,
      entry: { ...step.exit, side: 'left' },
      exit: { ...step.entry, side: 'right' },
    }));
  }

  function normalisedOpenPattern(steps) {
    return chainValuePattern(orientedOpenSteps(steps));
  }

  function originKinds(step) {
    const kinds = new Set();
    for (const sector of step.originSectors || []) {
      kinds.add(sector < 9 ? 'R' : sector < 18 ? 'C' : 'B');
    }
    return kinds;
  }

  function sharedOriginKind(steps) {
    const kinds = steps.map(originKinds);
    if (kinds.length !== 2) return null;
    if (kinds.every((value) => value.has('R'))) return 'R';
    if (kinds.every((value) => value.has('C'))) return 'C';
    if (kinds.every((value) => value.has('B'))) return 'B';
    return null;
  }

  function isXWingRing(steps) {
    if (steps.length !== 2 || steps.some((step) => step.family !== 'SL')) return false;
    if (steps.some((step) => step.linkType < 0 || step.linkType > 3)) return false;
    if (chainDigits(steps).length !== 1) return false;
    return sharedOriginKind(steps) !== null;
  }

  function linePosition(cell, kind) {
    return kind === 'R' ? cell % 9 : Math.floor(cell / 9);
  }

  function classifyFinnedXWing(steps) {
    if (steps.length !== 2 || steps.some((step) => step.family !== 'SL')) return null;
    if (chainDigits(steps).length !== 1) return null;
    if (!steps.some((step) => step.linkType === 0) || !steps.some((step) => step.linkType === 1)) return null;

    const kind = sharedOriginKind(steps);
    if (kind === null || kind === 'B') return null;

    const bilocal = steps.find((step) => step.linkType === 0);
    const grouped = steps.find((step) => step.linkType === 1);
    const basePositions = sortedUnique([
      ...bilocal.entry.cells.map((cell) => linePosition(cell, kind)),
      ...bilocal.exit.cells.map((cell) => linePosition(cell, kind)),
    ]);
    const groupedPositions = sortedUnique([
      ...grouped.entry.cells.map((cell) => linePosition(cell, kind)),
      ...grouped.exit.cells.map((cell) => linePosition(cell, kind)),
    ]);
    if (basePositions.length !== 2) return null;

    const aligned = intersection(basePositions, groupedPositions);
    if (aligned.length === 1) return 'Sashimi X-Wing';
    if (aligned.length === 2 && groupedPositions.length > 2) return 'Finned X-Wing';
    return null;
  }

  function classifyTwoLinkXChain(steps) {
    if (steps.length !== 2 || steps.some(step => chainValueToken(step) !== 'L')) return null;
    if (chainDigits(steps).length !== 1) return null;

    const kinds = steps.map(originKinds);
    const lineKinds = kinds.map(value => value.has('R') ? 'R' : value.has('C') ? 'C' : 'B');
    const hasRow = lineKinds.includes('R');
    const hasCol = lineKinds.includes('C');
    // An open pair of type-0 links on the same Row or Column is a Skyscraper.
    // X-Wing is reserved for the closed form and is classified in classifyChain.
    if (steps.every((step) => step.linkType === 0)
      && sharedOriginKind(steps) !== null
      && sharedOriginKind(steps) !== 'B') {
      return 'Skyscraper';
    }
    const hasEri = steps.some(step => strongLinkTypeNumber(step) === core.ERI
      || step.secondaryTypes?.includes('ERI'));
    if (hasEri) return 'Empty Rectangle';
    if (steps.every((step) => step.linkType === 0 || step.linkType === 1)
      && hasRow && hasCol) return '2-String Kite';
    return 'X-Chain';
  }

  function classifyThreeLinkEri(steps, isRing) {
    if (steps.length !== 3 || steps.some((step) => step.family !== 'SL')) return null;
    // ERI structures are single-digit links. A mixed-digit chain may share
    // the same 0/3/0 shape, but it is not a Dual Empty Rectangle.
    if (chainDigits(steps).length !== 1) return null;
    const types = steps.map(strongLinkTypeNumber);
    if (types.some(type => type < 0 || type > 3)) return null;

    const pattern = types.join('');
    const variants = isRing ? [pattern] : [pattern, [...pattern].reverse().join('')];
    const matches = (target) => variants.some((value) =>
      isRing ? ringPatternMatches(value, target) : value === target,
    );

    if (matches('333')) return '3x ERI';
    if (matches('303')) return 'Bridged Empty Rectangle';
    if (matches('030')) return 'Dual Empty Rectangle';
    if (['030', '130', '031', '131'].some(matches)) return "Rec'T Kite";
    return null;
  }

  function strongLinkTypeNumber(step) {
    if (Number.isInteger(step.linkType)) return step.linkType;
    return ['BILOCAL', 'CELL_TO_GROUP', 'GROUP_TO_GROUP', 'ERI']
      .indexOf(String(step.linkTypeName || '').toUpperCase());
  }

  function classifyAllEriChain(steps) {
    if (steps.length < 3 || steps.some(step => step.family !== 'SL')) return null;
    if (chainDigits(steps).length !== 1) return null;
    const types = steps.map(strongLinkTypeNumber);
    if (types.every(type => type === core.ERI)) return `${steps.length}x ERI`;
    return null;
  }

  function classifyEriWingSubclass(steps) {
    if (steps.length !== 3 || steps.some(step => step.family !== 'SL')) return null;
    if (chainDigits(steps).length !== 1) return null;
    const pattern = steps.map(strongLinkTypeNumber).join('');
    if (['130', '031', '131'].includes(pattern)) return "Rec'T Kite";
    if (pattern === '030') return 'Dual Empty Rectangle';
    if (pattern === '303') return 'Bridged Empty Rectangle';
    return null;
  }

  function ringPatternMatches(pattern, target) {
    if (pattern.length !== target.length) return false;
    const variants = [pattern, [...pattern].reverse().join('')];
    return variants.some(variant => [...variant].some((_, index) =>
      `${variant.slice(index)}${variant.slice(0, index)}` === target,
    ));
  }

  function isBivalveStep(step) {
    return step.family === 'SL'
      && step.linkType === 4
      && step.entry.cellKey === step.exit.cellKey
      && step.entry.cells.length === 1
      && step.exit.cells.length === 1;
  }

  // A grouped type-0..3 edge can represent an AHS node when its union has
  // the complementary N-digit / N+1-cell shape.
  function isGroupedAhsNodeStep(step) {
    if (step.family !== 'SL' || ![0, 1, 2, 3].includes(step.linkType)) return false;
    const cells = sortedUnique([
      ...(step.entry?.cells || []),
      ...(step.exit?.cells || []),
    ]);
    const digits = sortedUnique([
      ...(step.entry?.digits || []),
      ...(step.exit?.digits || []),
    ]);
    return digits.length > 0 && cells.length === digits.length + 1;
  }

  function isPureRemotePairChain(steps) {
    if (steps.length < 2 || steps.some(step => !isBivalveStep(step))) return false;
    const digits = chainDigits(steps);
    if (digits.length !== 2) return false;
    const pair = digits.join(',');
    return steps.every(step => sortedUnique([
      ...step.entry.digits,
      ...step.exit.digits,
    ]).join(',') === pair);
  }

  function isAlsRccStep(step) {
    return step.family === 'ALS' && step.linkTypeName === 'ALS_RCC';
  }

  function isAhsRccStep(step) {
    return step.family === 'AHS' && step.linkTypeName === 'AHS_RCC';
  }

  function isAhsNodeStep(step) {
    return isGroupedAhsNodeStep(step) || isAhsRccStep(step);
  }

  function isAlsNodeStep(step) {
    return isBivalveStep(step) || isAlsRccStep(step);
  }

  function isTransportAlsNodeStep(step) {
    // Transport counts actual ALS nodes only. A type-4 bivalve is a value
    // node for W-Wing/XY structures, not an ALS transport node.
    return step.family === 'ALS'
      || step.linkTypeName === 'ALS_RCC'
      || /^ALS(?:_|$)/i.test(String(step.module?.moduleKind || ''));
  }

  function isOrdinaryStrongLinkStep(step) {
    return step.family === 'SL'
      && step.linkType >= 0
      && step.linkType <= 3
      && !isBivalveStep(step);
  }

  function transportAlsNodeCount(steps) {
    const nodes = new Set();
    // A transport node is the logical ALS link/module itself.  Its entry and
    // exit subsets are the two sides of that one node, not two nodes.  Counting
    // those subsets separately misclassifies
    //   ALS - ALS - ordinary strong link
    // as a larger transport and prevents the ALS-XZ transport classifier from
    // recognizing the two ALS nodes in the chain.
    for (const step of steps) {
      if (!isTransportAlsNodeStep(step)) continue;
      const identity = step.graphId ?? step.linkId
        ?? step.module?.id
        ?? step.module?.uniqueID;
      if (identity != null) nodes.add(`${step.family || 'ALS'}:${identity}`);
      else nodes.add(JSON.stringify({
        family: step.family || 'ALS',
        cells: sortedUnique([...(step.entry?.cells || []), ...(step.exit?.cells || [])]),
        digits: sortedUnique([...(step.entry?.digits || []), ...(step.exit?.digits || [])]),
      }));
    }
    return nodes.size;
  }

  // A transported ALS-XY has three ALS nodes plus one ordinary strong link.
  // The ordinary strong link may occur anywhere in the walk.
  function isTransportAlsXy(steps) {
    return transportAlsNodeCount(steps) === 3
      && steps.filter(isOrdinaryStrongLinkStep).length === 1;
  }

  // A closed transported ALS-XY has four stored nodes: three ALS nodes and
  // one ordinary strong link. The final weak inference returns to the start
  // and closes the ring; it is not an additional node. The strong link may
  // occur anywhere.
  function isTransportAlsXyRing(steps, isRing) {
    if (!isRing) return false;
    const alsCount = transportAlsNodeCount(steps);
    const strongCount = steps.filter(isOrdinaryStrongLinkStep).length;
    return alsCount === 3 && strongCount === 1;
  }

  // Transport ALS-XZ has two ALS nodes plus one ordinary strong-link bridge.
  function isTransportAlsXz(steps) {
    if (steps.length !== 3) return false;
    return transportAlsNodeCount(steps) === 2
      && steps.filter(isOrdinaryStrongLinkStep).length === 1;
  }

  function hasWRingValueNodes(steps) {
    const valueNodes = steps.filter(step => chainValueToken(step) === 'V');
    if (valueNodes.length !== 2) return false;
    if (!valueNodes.every(step => isBivalveStep(step)
      || isAlsRccStep(step) || isAhsRccStep(step))) return false;
    if (valueNodes.some(step => isAlsRccStep(step) || isAhsRccStep(step))) return true;

    const digits = step => sortedUnique([...step.entry.digits, ...step.exit.digits]);
    const left = digits(valueNodes[0]);
    const right = digits(valueNodes[1]);
    return left.length === 2
      && right.length === 2
      && left.every((digit, index) => digit === right[index]);
  }

  function isTransportWWing(steps) {
    if (steps.length !== 4 || !hasWRingValueNodes(steps)) return false;
    const pattern = normalisedOpenPattern(steps);
    return (pattern === 'VLVL' || pattern === 'LVLV')
      && steps.filter(isOrdinaryStrongLinkStep).length === 2;
  }

  function locationLinkDigits(steps) {
    const digits = [];
    for (const step of steps) {
      const shared = intersection(step.entry.digits, step.exit.digits);
      if (shared.length !== 1) return null;
      digits.push(shared[0]);
    }
    return digits;
  }

  function digitShape(digits) {
    const labels = new Map();
    let nextLabel = 0;
    return digits.map(digit => {
      if (!labels.has(digit)) labels.set(digit, String.fromCharCode(65 + nextLabel++));
      return labels.get(digit);
    }).join('');
  }

  function weakLocationPattern(steps) {
    return steps.slice(1).map(step =>
      step.weakIn === LOCAL_WEAK ? 'C' : step.weakIn === SECTOR_WEAK ? 'S' : '?'
    ).join('');
  }

  function invertedWingName(steps) {
    if (![4, 5].includes(steps.length)) return null;
    if (chainValuePattern(steps) !== 'L'.repeat(steps.length)) return null;

    const digits = locationLinkDigits(steps);
    if (!digits) return null;
    const weak = weakLocationPattern(steps);
    const variants = [
      { shape: digitShape(digits), weak },
      { shape: digitShape([...digits].reverse()), weak: [...weak].reverse().join('') },
    ];
    const patterns = [
      ['ABBA', 'CSC', 'iW-Wing'],
      ['AABB', 'SCS', 'iS-Wing'],
      ['ABBC', 'CCC', 'iM3-Wing'],
      ['ABBB', 'CSS', 'iH2-Wing'],
      ['ABBCC', 'CSSC', 'iH3-Wing'],
    ];

    for (const variant of variants) {
      for (const [shape, weakPattern, name] of patterns) {
        if (variant.shape === shape && variant.weak === weakPattern) return name;
      }
    }
    return null;
  }

  function invertedRingName(steps, ringWeakDigit) {
    if (![4, 5].includes(steps.length)) return null;
    if (chainValuePattern(steps) !== 'L'.repeat(steps.length)) return null;

    const digits = locationLinkDigits(steps);
    if (!digits || new Set(digits).size !== 2 || ringWeakDigit == null) return null;
    if (ringWeakDigit !== digits[0] && ringWeakDigit !== digits[digits.length - 1]) return null;

    const weak = weakLocationPattern(steps);
    const allowedWeak = steps.length === 4
      ? new Set(['CSC', 'SCS'])
      : new Set(['SSCS', 'CSCS']);
    if (!allowedWeak.has(weak)) return null;

    const shape = digitShape(digits);
    const reverseShape = digitShape([...digits].reverse());
    const allowedShapes = steps.length === 4
      ? new Set(['ABBA', 'AABB'])
      : new Set(['AAABB', 'AABBB', 'ABBAA', 'AABBA']);
    return allowedShapes.has(shape) || allowedShapes.has(reverseShape) ? 'iW-Ring' : null;
  }

  function structurePrefix(steps) {
    const hasAls = steps.some(step => isAlsRccStep(step));
    // ALS_NODE/AHS_NODE are semantic markers for grouped links. They must
    // not turn an ordinary grouped strong-link chain into an ALS/AHS
    // structure; the search phase still owns that classification.
    const hasAhs = steps.some(step => isAhsRccStep(step));
    // Mixed ALS/AHS structures use the named ALC prefix. This preserves
    // their classification without restoring the removed standalone ALC search.
    if (hasAls && hasAhs) return 'ALC';
    if (hasAls) {
      // Traversal links are still ALS modules even when their public link
      // name is carried by the module payload rather than ALS_RCC.  Keep a
      // pure ALS walk in the ALS namespace; only an actual non-ALS edge gets
      // the AIC + ALS prefix.
      const hasNonAls = steps.some(step => !(
        isAlsNodeStep(step)
        || (step.family === 'ALS'
          && step.module?.entrySubset
          && step.module?.exitSubset)
      ));
      return hasNonAls ? 'AIC + ALS' : 'ALS';
    }
    if (hasAhs) {
      const hasNonAhs = steps.some(step => !isAhsRccStep(step));
      return hasNonAhs ? 'AIC + AHS' : 'AHS';
    }
    return '';
  }

  function alsOnlyStructureName(steps) {
    const isGroupedAlsStep = step => {
      // A grouped ALS_RCC traversal is still an ALS module, not one grouped
      // strong-link node.  Only ordinary strong-link records use this
      // fallback shape for ALS-style node classification.
      if (step.family !== 'SL') return false;
      if (step.family === 'SL' && Number(step.linkType) !== 4) return false;
      const cells = sortedUnique([
        ...(step.entry?.cells || []),
        ...(step.exit?.cells || []),
      ]);
      const digits = sortedUnique([
        ...(step.entry?.digits || []),
        ...(step.exit?.digits || []),
      ]);
      return cells.length > 1 && digits.length === cells.length + 1;
    };
    const isLogicalAlsStep = step => isAlsNodeStep(step)
      || isGroupedAlsStep(step)
      || (step.family === 'ALS'
        && step.module?.entrySubset
        && step.module?.exitSubset);
    if (!steps.length
      || !steps.some(step => isAlsRccStep(step) || isGroupedAlsStep(step))
      || !steps.every(isLogicalAlsStep)) return null;

    const seen = new Set();
    let nodeCount = 0;
    for (const step of steps) {
      if (isBivalveStep(step) || isGroupedAlsStep(step)) {
        const cells = sortedUnique([...step.entry.cells, ...step.exit.cells]);
        const digits = sortedUnique([...step.entry.digits, ...step.exit.digits]);
        const key = `${isBivalveStep(step) ? 'BIVALVE' : 'ALS_NODE'}|${cells.join(',')}|${digits.join('')}`;
        if (!seen.has(key)) {
          seen.add(key);
          nodeCount += 1;
        }
        continue;
      }

      // An ALS_RCC traversal can expose a type-4 cell/group handoff without
      // carrying a module payload.  The ALS in the group and the type-4 cell
      // are separate logical nodes.  Count both; otherwise a four-node ALS
      // chain can be mislabelled as ALS-XY merely because it has three ALS
      // primary IDs.
      if (step.family === 'ALS' && isAlsRccStep(step)
        && !step.module
        && (step.alsNodeIds || []).length === 1) {
        const sides = [step.entry, step.exit];
        const groupSide = sides.find(side => (side?.cells || []).length > 1);
        const cellSide = sides.find(side => (side?.cells || []).length === 1);
        for (const side of [groupSide, cellSide]) {
          if (!side?.cells?.length || !side?.digits?.length) continue;
          const key = `${groupSide === side ? 'ALS_NODE' : 'TYPE4_NODE'}|${side.cells.join(',')}|${side.digits.join('')}`;
          if (!seen.has(key)) {
            seen.add(key);
            nodeCount += 1;
          }
        }
        continue;
      }

      for (const subset of [step.module?.entrySubset, step.module?.exitSubset]) {
        if (!subset) return null;
        const key = [
          // Classify by the logical ALS, not by the transient link-side ID.
          // The same ALS can be reached through multiple oriented links and
          // those IDs are allowed to differ without creating another node.
          subset.id != null
            ? `ALS|${subset.id}`
            : `${subset.cells.join(',')}|${subset.digits.join('')}`,
        ].join('|');
        if (!seen.has(key)) {
          seen.add(key);
          nodeCount += 1;
        }
      }
    }

    if (nodeCount === 2) return 'ALS - XZ';
    if (nodeCount === 3) return 'ALS - XY';
    return nodeCount > 3 ? 'ALS - Chain' : null;
  }

  // AHS modules use the same three-node progression as ALS-XY, but their
  // conveyance is cellular hidden-set reduction rather than ALS digit
  // conveyance. Keep the classifier separate so an AHS chain can never be
  // mislabeled as an ALS result.
  function ahsOnlyStructureName(steps, isRing = false) {
    if (!steps.length || !steps.every(step => isAhsRccStep(step))) return null;

    const seen = new Set();
    let nodeCount = 0;
    for (const step of steps) {
      const module = step.module;
      if (!module?.entrySubset || !module?.exitSubset) return null;
      for (const subset of [module.entrySubset, module.exitSubset]) {
        const key = [
          subset.id ?? '',
          (subset.cells || []).join(','),
          (subset.digits || []).join(''),
        ].join('|');
        if (!seen.has(key)) {
          seen.add(key);
          nodeCount += 1;
        }
      }
    }

    if (nodeCount === 2) return isRing ? 'AHS - XZ Ring' : 'AHS - XZ';
    if (nodeCount === 3) return isRing ? 'AHS - XY Ring' : 'AHS - XY';
    return nodeCount > 3 ? (isRing ? 'AHS - Chain Ring' : 'AHS - Chain') : null;
  }

  function prefixedStructureName(name, steps) {
    const prefix = structurePrefix(steps);
    return prefix ? `${prefix} - ${name}` : name;
  }

  function prefixedNamedWingName(name, steps) {
    // ALS_RCC already identifies the module count; ALS named forms do not
    // need the numeric L(n)/M(n)/H(n) suffix used by ordinary AIC wings.
    const hasAlsRcc = steps.some(isAlsRccStep);
    const normalised = hasAlsRcc
      ? name.replace(/^([LMH])\(\d+\)(-Wing|-Ring)$/, '$1$2')
      : name;
    // A named ALS wing remains in the ALS class when its chain includes
    // ordinary links. The AIC + ALS prefix is for unclassified mixed chains.
    if (hasAlsRcc) return `ALS - ${normalised}`;
    return prefixedStructureName(normalised, steps);
  }

  function isAlsSplitWing(steps) {
    if (steps.length !== 3) return false;
    const isStrong = step => step.family === 'SL'
      && step.linkType !== 4
      && step.linkTypeName !== 'ALS';
    return isStrong(steps[0])
      && steps[1].family === 'ALS'
      && steps[1].linkTypeName === 'ALS_RCC'
      && isStrong(steps[2]);
  }

  function isBivalveSplitWing(steps) {
    if (steps.length !== 3) return false;
    const isStrong = step => step.family === 'SL'
      && step.linkType !== 4
      && step.linkTypeName !== 'ALS';
    return isStrong(steps[0])
      && isBivalveStep(steps[1])
      && isStrong(steps[2]);
  }

  function isAhsSplitWing(steps) {
    if (steps.length !== 3) return false;
    const isStrong = step => step.family === 'SL'
      && step.linkType !== 4
      && step.linkTypeName !== 'ALS';
    return isStrong(steps[0])
      && isAhsRccStep(steps[1])
      && isStrong(steps[2]);
  }

  function isSplitWingRing(steps) {
    if (steps.length !== 3 || !ringPatternMatches(chainValuePattern(steps), 'LVL')) {
      return false;
    }
    const valueSteps = steps.filter(step => chainValueToken(step) === 'V');
    return valueSteps.length === 1
      && (isBivalveStep(valueSteps[0])
        || isAlsRccStep(valueSteps[0])
        || isAhsRccStep(valueSteps[0]));
  }

  function classifyStrongWing(steps) {
    if (steps.length !== 4 || steps.some(step => chainValueToken(step) !== 'L')) return null;
    if (chainDigits(steps).length < 2) return null;
    return 'Strong-Wing';
  }

  // The walker stores the closing traversal as a repeated copy of the
  // starting node so that the closing weak inference can be evaluated.  It is
  // not a third logical node, and must not affect naming, node counts, or the
  // public proof.  The formatter has always hidden this same repeated step;
  // keep the structural classifier consistent with the displayed Eureka.
  function publicRingSteps(steps, isRing) {
    if (!isRing || steps.length < 2) return steps;
    const side = (step, name) => step?.[name] || step?.view?.[name];
    const firstEntry = side(steps[0], 'entry');
    const lastExit = side(steps[steps.length - 1], 'exit');
    if (!firstEntry?.cells?.length || !lastExit?.cells?.length) return steps;
    const first = steps[0].view;
    const last = steps[steps.length - 1].view;
    if (first?.node.graphId !== last?.node.graphId || sideKey(firstEntry) !== sideKey(lastExit)) return steps;
    return steps.slice(0, -1);
  }

  function classifyChain(steps, isRing, ringWeakDigit = null, semanticDepth = steps.length) {
    if (steps.length === 1 && steps[0].module?.moduleKind) {
      const moduleKind = steps[0].module.moduleKind;
      if (moduleKind === 'AHS_XZ_RING') return 'AHS - XZ Ring';
      if (moduleKind === 'AHS_XZ') return 'AHS - XZ';
    }
    const ahsStructureName = ahsOnlyStructureName(steps, isRing);
    if (ahsStructureName) return ahsStructureName;
    const alsStructureName = alsOnlyStructureName(steps);
    if (alsStructureName) return alsStructureName;
    // Some modular ALS traversals expose the shared middle subset through
    // different oriented payloads, so their transient subset count can miss
    // the logical three-node shape. The folder already treats this as a
    // pure ALS-XY walk; keep the visible name consistent with that shape.
    if (!isRing
      && steps.length === 3
      && steps.every(step => step.family === 'ALS' && isAlsRccStep(step))
      && !steps.some(step => step.family === 'ALS'
        && !step.module
        && (step.alsNodeIds || []).length === 1
        && [step.entry, step.exit].some(side => (side?.cells || []).length === 1))) {
      return 'ALS - XY';
    }

    if (isTransportAlsXyRing(steps, isRing)) return 'T-ALS-XY Ring';

    const digits = chainDigits(steps);
    const semanticPattern = isRing
      ? semanticValuePattern(steps)
      : normalisedSemanticOpenPattern(steps);
    const groupedPrefix = structurePrefix(steps);
    if (isRing) {
      const pattern = chainValuePattern(steps);
      const finnedXWing = classifyFinnedXWing(steps);
      if (finnedXWing) return prefixedStructureName(finnedXWing, steps);
      if (isXWingRing(steps)) return prefixedStructureName('X-Wing', steps);
      const threeLinkEri = classifyThreeLinkEri(steps, true);
      const eriWingSubclass = classifyEriWingSubclass(steps);
      if (eriWingSubclass) {
        return prefixedNamedWingName('L(1)-Ring', steps);
      }
      if (threeLinkEri) return prefixedStructureName(threeLinkEri, steps);
      const allEri = classifyAllEriChain(steps);
      if (allEri) return prefixedStructureName(allEri, steps);
      const invertedRing = invertedRingName(steps, ringWeakDigit);
      if (invertedRing) return prefixedStructureName(invertedRing, steps);
      if (semanticDepth === 3
        && ringPatternMatches(semanticPattern, 'LVL') && isSplitWingRing(steps)) {
        return prefixedNamedWingName('M(2)-Ring', steps);
      }
      if (ringPatternMatches(pattern, 'VVVVL')) return prefixedStructureName('Y-Ring', steps);
      if (semanticDepth === 3 && ringPatternMatches(semanticPattern, 'VLVLL')) {
        return prefixedStructureName('W-Ring', steps);
      }
      // H-Rings are closed H-Wings and therefore retain the three-node wing
      // shape. VVLL has four equality nodes, so it must never be classified
      // as an H-Ring; let it fall through to the generic ring classifier.
      if (semanticDepth === 3 && ringPatternMatches(semanticPattern, 'VLL')) {
        return prefixedNamedWingName('M(2)-Ring', steps);
      }
      if (ringPatternMatches(semanticPattern, 'LVLV') && hasWRingValueNodes(steps)) {
        return prefixedStructureName('W-Ring', steps);
      }
      if (semanticDepth === 3
        && semanticPattern === 'LVV'
        && hasWRingValueNodes(steps)
        && !steps.some(isTransportAlsNodeStep)) {
        return prefixedNamedWingName('H(2)-Ring', steps);
      }
      if (semanticDepth === 3 && semanticPattern === 'VLV' && hasWRingValueNodes(steps)) {
        return prefixedStructureName('W-Ring', steps);
      }
      // Four all-strong-link nodes are the ring counterpart of Strong-Wing.
      // Do not name this by distinct digit count: a four-node ring can use
      // only three digits when its closing digit repeats at the start.
      if (pattern === 'LLLL' && steps.length === 4) {
        return prefixedStructureName('Strong-Ring', steps);
      }
      if (ringPatternMatches(pattern, 'LLLLV')) return prefixedStructureName('Strong-Ring', steps);
      if (pattern && pattern.split('').every(token => token === 'L')) {
        return prefixedNamedWingName(`L(${Math.max(1, digits.length)})-Ring`, steps);
      }
      if (isPureRemotePairChain(steps)) {
        return prefixedStructureName('YZ Ring', steps);
      }
      if (steps.length === 2 && steps.every(isBivalveStep)) {
        return prefixedStructureName('YZ Ring', steps);
      }
      // A pure bivalve cycle is still an XY structure.  The ring state is
      // carried separately, so keep the XY-Chain name and let the formatter
      // append the ring marker and the folder classifier place it in Ring.
      if (pattern
        && pattern.split('').every(token => token === 'V')
        && steps.length >= 3
        && steps.every(isBivalveStep)) {
        return prefixedStructureName(steps.length === 3 ? 'XY-Wing' : 'XY-Chain', steps);
      }
      return groupedPrefix ? `${groupedPrefix} - Ring` : 'AIC Ring';
    }

    const pattern = normalisedOpenPattern(steps);
    if (isTransportWWing(steps)) return prefixedNamedWingName('W-Wing - Transport', steps);
    // A V-L-V chain with two equal bivalve endpoints is a W-Wing even when
    // the middle strong link is an ERI. Classify this before the broader
    // transport-ALS fallback, which also counts bivalves as size-1 ALS nodes.
    if (steps.length === 3
      && pattern === 'VLV'
      && hasWRingValueNodes(steps)) {
      return prefixedNamedWingName('W-Wing', steps);
    }
    if (isTransportAlsXz(steps)) return 'T-ALS-XZ';
    if (isTransportAlsXy(steps)) return 'T-ALS-XY';
    const simpleName = classifyTwoLinkXChain(steps);
    if (simpleName) return prefixedStructureName(simpleName, steps);
    const threeLinkEri = classifyThreeLinkEri(steps, false);
    const eriWingSubclass = classifyEriWingSubclass(steps);
    if (eriWingSubclass) {
      return prefixedNamedWingName('L(1)-Wing', steps);
    }
    if (threeLinkEri) return prefixedStructureName(threeLinkEri, steps);
    const allEri = classifyAllEriChain(steps);
    if (allEri) return prefixedStructureName(allEri, steps);
    const invertedWing = invertedWingName(steps);
    if (invertedWing) return prefixedStructureName(invertedWing, steps);
    const strongWing = classifyStrongWing(steps);
    if (strongWing) return prefixedStructureName(strongWing, steps);
    if (pattern === 'VVV' && digits.length === 3) return prefixedStructureName('XY-Wing', steps);
    if (semanticDepth === 3 && semanticPattern === 'LVL' && (isBivalveSplitWing(steps)
      || isAlsSplitWing(steps) || isAhsSplitWing(steps))) {
      return prefixedNamedWingName('S-Wing', steps);
    }
    if (semanticDepth === 3 && semanticPattern === 'VVL' && digits.length >= 2) {
      return prefixedNamedWingName(`H(${Math.min(3, digits.length)})-Wing`, steps);
    }
    if (semanticDepth === 3 && semanticPattern === 'VLL') {
      const oriented = orientedOpenSteps(steps);
      const shared = intersection(oriented[0].exit.digits, oriented[1].entry.digits)[0];
      const last = oriented[oriented.length - 1];
      const lastDigits = intersection(last.entry.digits, last.exit.digits);
      if (digits.length <= 2 && shared != null && lastDigits.includes(shared)) {
        return prefixedNamedWingName('H(1)-Wing', steps);
      }
      return prefixedNamedWingName(`M(${Math.min(3, Math.max(2, digits.length))})-Wing`, steps);
    }
    if (semanticDepth === 3 && semanticPattern === 'LLL') {
      return prefixedNamedWingName(`L(${Math.min(3, Math.max(1, digits.length))})-Wing`, steps);
    }
    if (isPureRemotePairChain(steps)) {
      return prefixedStructureName('Remote Pair', steps);
    }
    if (pattern.split('').every(token => token === 'V')
      && steps.length >= 3
      && steps.every(isBivalveStep)) {
      return prefixedStructureName('XY-Chain', steps);
    }
    return groupedPrefix || 'AIC';
  }

  function openPathKey(steps, reverse) {
    const parts = [];
    const undirectedViewKey = view => {
      const forward = viewSemanticKey(view, false);
      const backward = viewSemanticKey(view, true);
      return forward <= backward ? forward : backward;
    };
    if (!reverse) {
      parts.push(undirectedViewKey(steps[0].view));
      for (let index = 1; index < steps.length; index++) {
        parts.push(stepWeakKey(steps[index]));
        parts.push(undirectedViewKey(steps[index].view));
      }
    } else {
      parts.push(undirectedViewKey(steps[steps.length - 1].view));
      for (let index = steps.length - 1; index > 0; index--) {
        parts.push(stepWeakKey(steps[index]));
        parts.push(undirectedViewKey(steps[index - 1].view));
      }
    }

    return parts.join('-');
  }

  function openEndpointKey(steps) {
    const first = sideKey(steps[0].view.entry);
    const last = sideKey(steps[steps.length - 1].view.exit);
    const forward = `${first}>${last}`;
    const reversed = `${last}>${first}`;
    return forward <= reversed ? forward : reversed;
  }

  function ringEdgeKeys(steps, ringWeak) {
    const edges = [];
    for (let index = 1; index < steps.length; index++) {
      edges[index - 1] = stepWeakKey(steps[index]);
    }
    edges[steps.length - 1] = connectionWeakKey(ringWeak);
    return edges;
  }

  function ringRotationKey(steps, edgeKeys, startIndex, reverse) {
    const parts = [];
    const count = steps.length;
    let index = startIndex;

    for (let offset = 0; offset < count; offset++) {
      parts.push(viewSemanticKey(steps[index].view, reverse));

      if (reverse) {
        const previous = (index - 1 + count) % count;
        parts.push(edgeKeys[previous]);
        index = previous;
      } else {
        parts.push(edgeKeys[index]);
        index = (index + 1) % count;
      }
    }

    return parts.join('-');
  }

  function ringPathKey(steps, ringWeak) {
    const edgeKeys = ringEdgeKeys(steps, ringWeak);
    let best = null;

    for (let index = 0; index < steps.length; index++) {
      const forward = ringRotationKey(steps, edgeKeys, index, false);
      const reversed = ringRotationKey(steps, edgeKeys, index, true);

      if (best === null || forward < best) best = forward;
      if (reversed < best) best = reversed;
    }

    return best || '';
  }

  function canonicalPathKey(steps, isRing, ringWeak = null) {
    if (isRing) return `ring:${ringPathKey(steps, ringWeak)}`;

    const open = openPathKey(steps, false);
    const reversed = openPathKey(steps, true);
    const base = open <= reversed ? open : reversed;
    return `open:${base}`;
  }

  function canonicalReportKey(steps, isRing, ringWeak = null) {
    return canonicalPathKey(steps, isRing, ringWeak);
  }

  function eliminationsKey(eliminations) {
    return eliminations
      .map(item => `${item.digit}:${item.cell}`)
      .join(';');
  }

  function isDominatedPath(shorter, longer) {
    const shortIds = shorter.steps.map(step => String(step.graphId ?? step.linkId));
    const longIds = longer.steps.map(step => String(step.graphId ?? step.linkId));
    if (shortIds.length >= longIds.length) return false;

    const matches = (needle, offset) => needle.every((id, index) => id === longIds[offset + index]);
    const isEndpointSubsequence = (needle) => {
      if (needle[0] !== longIds[0] || needle[needle.length - 1] !== longIds[longIds.length - 1]) {
        return false;
      }
      let index = 0;
      for (const id of longIds) {
        if (id === needle[index]) index += 1;
        if (index === needle.length) return true;
      }
      return false;
    };
    for (const needle of [shortIds, [...shortIds].reverse()]) {
      if (matches(needle, 0)
        || matches(needle, longIds.length - needle.length)
        || isEndpointSubsequence(needle)) return true;
    }
    return false;
  }

  function suppressRedundantOpenExtensions(chains) {
    const groups = new Map();
    for (const chain of chains) {
      if (chain.isRing || chain.isTerminal) continue;
      if (!chain.steps.some(step => step.family === 'ALS')
        || chain.steps.some(step => step.family === 'AHS')) continue;
      const key = eliminationsKey(chain.eliminations);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(chain);
    }

    const suppressed = new Set();
    for (const group of groups.values()) {
      group.sort((left, right) => left.steps.length - right.steps.length);
      for (let index = 0; index < group.length; index++) {
        const shorter = group[index];
        for (let next = index + 1; next < group.length; next++) {
          const longer = group[next];
          if (isDominatedPath(shorter, longer)) suppressed.add(longer);
        }
      }
    }
    return chains.filter(chain => !suppressed.has(chain));
  }

  function preferNamedAlsClassifications(chains) {
    const namedProofs = new Set();
    const proofKey = chain => {
      const text = formatChainEureka({ ...chain, structureName: '' });
      return text.slice(text.indexOf(':') + 1).trim();
    };
    for (const chain of chains) {
      if (/^AIC\s*\+\s*ALS\s*-\s*.+(?:Wing|Ring)$/i.test(chain.structureName || '')) {
        namedProofs.add(proofKey(chain));
      }
    }
    return chains.filter(chain => !/^AIC\s*\+\s*ALS$/i.test(chain.structureName || '')
      || !namedProofs.has(proofKey(chain)));
  }

  function terminalEriStructureName(steps, ringWeak, ringOverlapElims) {
    if ((ringWeak === null && ringOverlapElims === null) || steps.length !== 3) return null;
    const nodes = steps.map(step => step.view?.node || step);
    if (!nodes.every(node => node.family === 'SL')) return null;
    if (chainDigits(steps).length !== 1) return null;

    const isEriStep = node => strongLinkTypeNumber(node) === core.ERI;
    const eriCount = nodes.filter(isEriStep).length;
    if (eriCount !== 1) return null;

    const outside = nodes.filter(node => !isEriStep(node));
    if (outside.length !== 2) return null;
    const bilocalCount = outside.filter(step => step.linkType === core.BILOCAL).length;
    const cellToGroupCount = outside.filter(step => step.linkType === core.CELL_TO_GROUP).length;

    // Type 0 is a bilocal: type 0 - ERI - type 0 is the Dual Empty
    // Rectangle. A type 1 link on either outside edge makes the ERI
    // subclass a Rec'T Kite instead.
    if (bilocalCount === 2) return 'Dual Empty Rectangle';
    if (cellToGroupCount > 0 && bilocalCount + cellToGroupCount === 2) {
      return "Rec'T Kite";
    }
    return null;
  }

  function addChainResult(
    chainsByKey,
    steps,
    eliminations,
    isRing,
    ringWeak,
    ringClosureName = null,
    ringClosureDigit = null,
    isTerminal = false,
    terminalStructureName = null,
  ) {
    if (!eliminations.length) return 'empty';
    const rankKey = `${String(logicalDepth(steps)).padStart(3, '0')}|${canonicalPathKey(steps, isRing, ringWeak)}`;
    const publicIsRing = isRing && !isTerminal;
    // Keep the internal walker representation for structural calculations.
    // `publicStep()` intentionally removes `.view`; passing the public copy
    // to `logicalDepth()` makes every search dereference `view.node` on an
    // undefined value.
    const logicalSteps = publicRingSteps(steps, publicIsRing);
    const publicSteps = logicalSteps.map(publicStep);
    const publicDepth = logicalDepth(logicalSteps);
    const eriSubclass = terminalStructureName
      || classifyEriWingSubclass(publicSteps);
    const hasAlmostFish = publicSteps.some(step => step.xorConstruction?.kind === 'almost-fish');
    const hasFirework = publicSteps.some(step => step.xorConstruction?.kind === 'firework');
    const hasParity = publicSteps.some(step => ['permutation-parity','large-permutation-parity'].includes(step.xorConstruction?.kind));
    const hasLargeParity = publicSteps.some(step => step.xorConstruction?.kind === 'large-permutation-parity');
    const multiFish = publicSteps.find(step => step.xorConstruction?.kind === 'almost-multi-fish')?.xorConstruction;
    const structureName = multiFish ? `AIC + ${multiFish.name}${publicIsRing ? ' Ring' : ''}` : hasFirework ? 'Fireworks - A.I.C' + (publicIsRing ? ' Ring' : '') : hasParity ? (hasLargeParity ? 'AIC + >3 Parity' : 'AIC + Size 3 Parity') + (publicIsRing ? ' Ring' : '') : hasAlmostFish
      ? `AIC + AF${publicIsRing ? ' Ring' : ''}`
      : terminalStructureName
        || classifyChain(publicSteps, publicIsRing, ringWeak?.digit ?? null, publicDepth);
    const terminalFamily = eriSubclass ? 'Local - Wing | Ring' : null;
    const terminalWing = eriSubclass ? (isRing ? 'Ring' : 'Wing') : null;
    const terminalRank = eriSubclass ? 'L(1)' : null;
    const publicClosureName = isTerminal
      ? null
      : ringClosureName || (ringWeak ? WEAK_TYPE_NAMES[ringWeak.weakType] : null);
    // The graph key also carries weak inference identities and handles ring
    // rotations; use it for structural identity rather than printed text.
    const rendered = formatChainEureka({
      structureName, isRing: publicIsRing, ringClosureDigit,
      steps: publicSteps, eliminations,
    });
    const renderedProof = rendered.split(' => ')[0].replace(/^[^:]+:\s*/, '');
    // Eureka compresses a same-cell NAND to (a-b). Reversing the walk
    // prints (b-a), so normalize its digit order for AF proof identity.
    const proof = hasAlmostFish
      ? renderedProof.replace(/\((\d+)-(\d+)\)/g, (_, left, right) =>
        `(${[left, right].sort().join('-')})`)
      : renderedProof;
    const units = proof.split(' - ').map(unit => unit
      .replace(/\((\d+)=(\d+)\)/g, (_, left, right) =>
        `(${[left, right].sort().join('=')})`)
      .split(/=(?!\d+\))/).sort().join('='));
    const forwardProof = units.join(' - ');
    const reverseProof = [...units].reverse().join(' - ');
    const proofKey = forwardProof < reverseProof ? forwardProof : reverseProof;
    const alsProofNodes = [];
    const alsProofBridges = [];
    if (steps.every(step => step.view.node.family === 'ALS')) {
      for (const step of steps) {
        const raw = step.view.node.raw;
        const subsets = raw.standaloneAls
          ? [raw.standaloneEntrySubset]
          : [alsSubsetForSide(step.view, 'entry'), alsSubsetForSide(step.view, 'exit')];
        for (const subset of subsets.filter(Boolean)) {
          const identity = `${cellsKey(subset.cells)}:${asNumbers(subset.digits).join(',')}`;
          if (alsProofNodes[alsProofNodes.length - 1] !== identity) alsProofNodes.push(identity);
        }
        if (!raw.standaloneAls) alsProofBridges.push(asNumbers(raw.C?.restrictedDigits || raw.C?.digits).join(','));
      }
    }
    const alsForward = `${alsProofNodes.join('>')}|${alsProofBridges.join('>')}`;
    const alsReverse = `${[...alsProofNodes].reverse().join('>')}|${[...alsProofBridges].reverse().join('>')}`;
    const logicalAlsKey = alsProofNodes.length ? [alsForward, alsReverse].sort()[0] : null;
    const key = logicalAlsKey && !publicIsRing
      ? `${structureName}|${logicalAlsKey}|${eliminationsKey(eliminations)}`
      : publicIsRing
      ? `${canonicalReportKey(steps, true, ringWeak)}|${eliminationsKey(eliminations)}`
      : `${structureName}|${proofKey}|${eliminationsKey(eliminations)}`;
    const existing = chainsByKey.get(key);

    if (existing) {
      if (rankKey < existing.rankKey) {
        chainsByKey.set(key, {
          rankKey,
          chain: {
            length: publicDepth,
            structureName,
            structureFamily: terminalFamily,
            structureWing: terminalWing,
            structureRank: terminalRank,
            structureSubclass: eriSubclass,
            isRing: publicIsRing,
            isTerminal,
            ringWeakType: ringWeak?.weakType ?? null,
            ringWeakTypeName: ringWeak ? WEAK_TYPE_NAMES[ringWeak.weakType] : null,
            ringWeakDigit: ringWeak?.digit ?? null,
            ringWeakFromDigit: ringWeak?.fromDigit ?? ringWeak?.digit ?? null,
            ringWeakToDigit: ringWeak?.toDigit ?? ringWeak?.digit ?? null,
            ringClosureName: publicClosureName,
            ringClosureDigit,
            eliminations,
            steps: publicSteps,
          },
        });
        return 'replaced';
      }

      return 'duplicate';
    }

    chainsByKey.set(key, {
      rankKey,
      chain: {
        length: publicDepth,
        structureName,
        structureFamily: terminalFamily,
        structureWing: terminalWing,
        structureRank: terminalRank,
        structureSubclass: eriSubclass,
        isRing: publicIsRing,
        isTerminal,
        ringWeakType: ringWeak?.weakType ?? null,
        ringWeakTypeName: ringWeak ? WEAK_TYPE_NAMES[ringWeak.weakType] : null,
        ringWeakDigit: ringWeak?.digit ?? null,
        ringWeakFromDigit: ringWeak?.fromDigit ?? ringWeak?.digit ?? null,
        ringWeakToDigit: ringWeak?.toDigit ?? ringWeak?.digit ?? null,
        ringClosureName: publicClosureName,
        ringClosureDigit,
        eliminations,
        steps: publicSteps,
      },
    });
    return 'added';
  }

  function normaliseOptions(options) {
    return {
      includeStrong: options.includeStrong ?? true,
      includeAls: options.includeAls ?? true,
      includeAhs: options.includeAhs ?? false,
      includeAlc: options.includeAlc === true,
      candidateGrid: options.candidateGrid,
      strictAlsSingleCommon: options.strictAlsSingleCommon ?? true,
      strongLinkTypes: [...new Set(
        (options.strongLinkTypes ?? [0, 1, 2, 3, 4])
          .filter(type => Number.isInteger(type) && type >= 0 && type <= 7),
      )].sort((a, b) => a - b),
      maxAlsLinks: Number.isInteger(options.maxAlsLinks)
        ? Math.max(1, options.maxAlsLinks)
        : Number.isInteger(options.maxAlsDofLinks)
          ? Math.max(1, options.maxAlsDofLinks)
          : 5000,
      maxAlsDofLinks: Number.isInteger(options.maxAlsDofLinks)
        ? Math.max(1, options.maxAlsDofLinks) : null,
      maxAhsLinks: Number.isInteger(options.maxAhsLinks) ? options.maxAhsLinks : 5000,
      minAhsDof: Number.isInteger(options.minAhsDof) ? Math.max(1, options.minAhsDof) : 1,
      maxAhsDof: Number.isInteger(options.maxAhsDof) ? Math.max(1, Math.min(3, options.maxAhsDof)) : 3,
      strictAhsSingleCommon: options.strictAhsSingleCommon ?? false,
      maxDepth: Number.isInteger(options.maxDepth) ? Math.max(1, options.maxDepth) : 6,
      minDepth: Number.isInteger(options.minDepth) ? Math.max(1, options.minDepth) : 1,
      alsMaxSizeDOF: Number.isInteger(options.alsMaxSizeDOF)
        ? Math.max(0, options.alsMaxSizeDOF) : null,
      alsMaxSizeFox: Number.isInteger(options.alsMaxSizeFox)
        ? Math.max(0, options.alsMaxSizeFox) : null,
      alsMaxCells: Number.isInteger(options.alsMaxCells)
        ? Math.max(1, options.alsMaxCells) : null,
      maxChains: Number.isInteger(options.maxChains) ? Math.max(1, options.maxChains) : 200,
      maxResultAttempts: Number.isInteger(options.maxResultAttempts)
        ? Math.max(1, options.maxResultAttempts)
        : Math.max(1000, (Number.isInteger(options.maxChains) ? Math.max(1, options.maxChains) : 200) * 50),
      maxResultAttemptsPerStart: Number.isInteger(options.maxResultAttemptsPerStart)
        ? Math.max(1, options.maxResultAttemptsPerStart)
        : Math.max(100, Math.floor((Number.isInteger(options.maxResultAttempts)
          ? Math.max(1, options.maxResultAttempts)
          : Math.max(1000, (Number.isInteger(options.maxChains) ? Math.max(1, options.maxChains) : 200) * 50)) / 20)),
      maxStates: Number.isInteger(options.maxStates) ? Math.max(100, options.maxStates) : 30000,
      maxQueue: Number.isInteger(options.maxQueue) ? Math.max(100, options.maxQueue) : 30000,
      maxBranching: Number.isInteger(options.maxBranching) ? Math.max(1, options.maxBranching) : 200,
      maxStartViews: Number.isInteger(options.maxStartViews) ? Math.max(1, options.maxStartViews) : Infinity,
      strongLinkSet: options.strongLinkSet,
      alsLinkSet: options.alsLinkSet,
      alsList: options.alsList,
      ahsLinkSet: options.ahsLinkSet,
      ahsList: options.ahsList,
      includeHydra: options.includeHydra === true,
      hydraLinkSet: options.hydraLinkSet,
      includeChromatic: options.includeChromatic === true,
      includeAlmostMsls: options.includeAlmostMsls === true,
      includeParity: options.includeParity === true,
      includeFirework: options.includeFirework === true,
      includeAlmostMultiFish: options.includeAlmostMultiFish === true,
      includeLargeParity: options.includeLargeParity === true,
      chromaticLinkSet: options.chromaticLinkSet,
      startNodeIds: {
        ids: new Set((options.startNodeIds || []).map(String)),
        cells: new Set((options.startNodeCells || []).map(Number)),
      },
      startFamilies: new Set((options.startFamilies || [])
        .map(family => String(family).toUpperCase())),
      alcOnly: options.alcOnly === true,
      skipAhsPlacementVerification: options.skipAhsPlacementVerification === true,
      collectAlsBranches: options.collectAlsBranches === true,
      excludePureAhs: options.excludePureAhs === true,
      maxAlsBranches: Number.isInteger(options.maxAlsBranches) ? Math.max(1, options.maxAlsBranches) : 2000,
      resultFilter: options.fireworksChainOnly === true
        ? steps => steps.some(step => step.view?.node?.raw?.xorConstruction?.kind === 'firework')
        : typeof options.resultFilter === 'function' ? options.resultFilter : null,
      fireworksChainOnly: options.fireworksChainOnly === true,
      onProgress: typeof options.onProgress === 'function' ? options.onProgress : null,
    };
  }

  function findAicChains(cand, options = {}) {
    const opts = normaliseOptions({ ...options, candidateGrid: cand });
    opts.onProgress?.({ stage: 'inventory' });
    const cacheKey = JSON.stringify({
      includeAls: opts.includeAls,
      includeAhs: opts.includeAhs,
      includeChromatic: opts.includeChromatic,
      includeAlmostMsls: opts.includeAlmostMsls,
      includeParity: opts.includeParity,
      includeFirework: opts.includeFirework,
      includeAlmostMultiFish: opts.includeAlmostMultiFish,
      includeLargeParity: opts.includeLargeParity,
      chromaticLinks: (opts.chromaticLinkSet || []).map(link => link?.id || link?.linkId || '').join(','),
      strongLinkTypes: opts.strongLinkTypes,
      maxAlsLinks: opts.maxAlsLinks,
      maxAhsLinks: opts.maxAhsLinks,
    });
    let cached = implicationBuildCache.get(cand);
    if (!cached) {
      cached = new Map();
      implicationBuildCache.set(cand, cached);
    }
    let built = cached.get(cacheKey);
    if (!built) {
      const inventory = buildLinkInventory(cand, opts);
      built = { inventory, graph: buildChainGraph(inventory.links, opts.onProgress) };
      cached.set(cacheKey, built);
    }
    const { inventory, graph } = built;
    const chainsByKey = new Map();
    const alsBranches = new Map();
    const stats = {
      strongLinks: inventory.counts.strong,
      alsLinks: inventory.counts.als,
      ahsLinks: inventory.counts.ahs,
      chromaticLinks: inventory.counts.chromatic,
      hydraLinks: inventory.counts.hydra,
      graphLinks: inventory.links.length,
      directedViews: graph.views.length,
      startViews: 0,
      statesVisited: 0,
      transitionsChecked: 0,
      transitionsAccepted: 0,
      resultAttempts: 0,
      duplicatesSuppressed: 0,
      startCapsHit: 0,
      chainsFound: 0,
      truncated: false,
      stopReason: null,
    };

    let stop = false;
    const resultAllowed = steps => logicalDepth(steps) >= opts.minDepth
      && (!opts.excludePureAhs || steps.some(step => step.view.node.family !== 'AHS'))
      && (!opts.resultFilter || opts.resultFilter(steps));
    const noteResult = outcome => {
      if (outcome === 'duplicate') stats.duplicatesSuppressed += 1;
      stats.chainsFound = chainsByKey.size;

      if (chainsByKey.size >= opts.maxChains) {
        stats.truncated = true;
        stats.stopReason = 'maxChains';
        stop = true;
        return true;
      }

      if (stats.resultAttempts >= opts.maxResultAttempts) {
        stats.truncated = true;
        stats.stopReason = 'maxResultAttempts';
        stop = true;
        return true;
      }

      return false;
    };

    // A Firework-only search can start at its required link. Walking both
    // directed views preserves either orientation without spending the budget
    // on unrelated roots before reaching the Firework.
    const isFireworkView = view => view.node.raw?.xorConstruction?.kind === 'firework';
    const starts = opts.fireworksChainOnly
      ? [...graph.views.filter(isFireworkView), ...graph.views.filter(view => !isFireworkView(view))] : graph.views;
    for (const start of starts) {
      if (stop) break;
      if (!startMatchesNode(start.node, opts.startNodeIds)) continue;
      if (opts.startFamilies.size
        && !opts.startFamilies.has(String(start.node.family || '').toUpperCase())) continue;
      // Generic AIC may enter AHS_RCC after an ordinary link, but pure AHS
      // walks belong to the dedicated AHS phases. Skip those starts so they
      // cannot consume the generic pass state budget before being rejected.
      if (opts.excludePureAhs && start.node.family === 'AHS') continue;
      if (stats.startViews >= opts.maxStartViews) {
        stats.truncated = true;
        stats.stopReason = 'maxStartViews';
        break;
      }
      stats.startViews += 1;

      let startResultAttempts = 0;
      let skipStart = false;
      const noteStartResult = outcome => {
        if (noteResult(outcome)) return true;

        if (startResultAttempts >= opts.maxResultAttemptsPerStart) {
          stats.startCapsHit += 1;
          skipStart = true;
          return true;
        }

        return false;
      };

      const root = {
        view: start,
        steps: [{ view: start, weakIn: null, weakDigit: null }],
        visited: new Set([start.node.graphId]),
        usedAtoms: withViewAtoms(new Set(), start),
        eliminations: [],
      };
      const startAtoms = new Set(viewAtoms(start));

      const queue = [root];

      const rootBridgeWeak = modularRingWeak(root.view);
      const rootClosureDigit = rootBridgeWeak ? modularRingClosureDigit(cand, root.view, inventory.links) : null;
      const rootRingWeak = rootClosureDigit == null
        ? rootBridgeWeak
        : modularRingClosureWeak(root.view, rootClosureDigit);
      // maxDepth is inclusive: keep a valid root result when a deeper search
      // is requested, including the logical-depth-2 ALS-XZ root.
      if (logicalDepth(root.steps) <= opts.maxDepth
        && root.view.node.raw.intrinsicEliminations?.length) {
        const rootIsAhsRing = root.view.node.raw.moduleKind === 'AHS_XZ_RING';
        const rootIsRing = rootIsAhsRing
          || (rootBridgeWeak !== null && rootClosureDigit !== null);
        const rootEvaluation = evaluateChain(cand, root.steps, rootIsRing, rootRingWeak);
        root.eliminations = mergeEliminations(root.eliminations, rootEvaluation.eliminations);
        if (rootEvaluation.eliminations.length && resultAllowed(root.steps)) {
          stats.resultAttempts += 1;
          startResultAttempts += 1;
          if (noteStartResult(addChainResult(
            chainsByKey,
            root.steps,
            rootEvaluation.eliminations,
            rootIsRing,
            rootRingWeak,
            null,
            rootIsRing ? rootClosureDigit : null,
          ))) break;
        }
      }

      while (queue.length && !stop && !skipStart) {
        if (stats.statesVisited >= opts.maxStates) {
          stats.truncated = true;
          stats.stopReason = 'maxStates';
          stop = true;
          break;
        }

        const current = queue.shift();
        stats.statesVisited += 1;
        if (opts.onProgress && (stats.statesVisited === 1 || stats.statesVisited % 64 === 0)) {
          opts.onProgress({ stage: 'walk', statesVisited: stats.statesVisited,
            transitionsAccepted: stats.transitionsAccepted });
        }
        const currentDepth = logicalDepth(current.steps);
        if (currentDepth >= opts.maxDepth) continue;

        for (const edge of expandFrom(current.view, graph, stats, opts)) {
          const ringWeak = directConnection(edge.target, start, cand);
          const ringOverlapElims = !ringWeak && current.steps.length + 1 > 2
            ? computeOverlapRingEliminations(cand, edge.target, start)
            : null;
          const sameCellClosure = ringWeak?.weakType === LOCAL_WEAK
            && edge.target.exit.cells.length === 1
            && start.entry.cells.length === 1
            && edge.target.exit.cellKey === start.entry.cellKey;
          const sharedKnownAtoms = viewAtoms(edge.target)
            .filter(atom => current.usedAtoms.has(atom));
          // A modular ALS/AHS handoff deliberately exposes the current
          // node's exit interface again as the next node's entry interface:
          //     A --(LS=RCC)--> B --(RCC=LS)--> C
          // The shared boundary is not a repeated node or a repeated RCC;
          // it is the NAND handoff that lets B be the middle node.  The old
          // atom guard treated that boundary like an illegal reuse and
          // discarded valid depth-3 ALS-XY walks.  Allow only the exact
          // current-exit/target-entry interface for a modular edge.  Any
          // other reused atom remains invalid, including reuse of a modular
          // interface from an earlier node.
          const modularHandoffAtoms = edge.modular
            ? [
              ...intersection(
                sideAtoms(current.view.exit),
                sideAtoms(edge.target.entry),
              ),
              ...alsPrimarySideAtoms(
                current.view,
                intersection(alsPrimaryIds(current.view), alsPrimaryIds(edge.target)),
              ),
            ]
            : [];
          const unexpectedSharedAtoms = sharedKnownAtoms
            .filter(atom => !modularHandoffAtoms.includes(atom));
          const reusesNonStartAtom = unexpectedSharedAtoms.some(atom => !startAtoms.has(atom));
          const overlappingAlsEndpoints = edge.modular
            && current.steps.length === 1
            && current.view.node.family === 'ALS'
            && edge.target.node.family === 'ALS'
            && !alsModuleCompatible(
              alsSubsetForSide(start, 'entry'),
              alsSubsetForSide(edge.target, 'exit'),
            );
          const closesToStart = ringWeak || ringOverlapElims !== null;
          // The start node is intentionally revisited only when this edge
          // proves a real ring closure. Other repeated nodes remain invalid.
          if (current.visited.has(edge.target.node.graphId)
            && edge.target.node.graphId !== start.node.graphId) continue;
          if (reusesNonStartAtom
            || (sharedKnownAtoms.length && !closesToStart && !overlappingAlsEndpoints)) continue;

          stats.transitionsAccepted += 1;
          if (opts.onProgress && stats.transitionsAccepted % 64 === 0) {
            opts.onProgress({ stage: 'walk', statesVisited: stats.statesVisited,
              transitionsAccepted: stats.transitionsAccepted });
          }
          const nextSteps = [
            ...current.steps,
            {
              view: edge.target,
              weakConnection: edge,
              weakIn: edge.weakType,
              weakDigit: edge.digit,
              weakFromDigit: edge.fromDigit ?? edge.digit,
              weakToDigit: edge.toDigit ?? edge.digit,
              weakSectors: [...(edge.sectors || [])],
            },
          ];
          if (hasIllegalCellReuse(nextSteps, closesToStart)) continue;
          const nextDepth = logicalDepth(nextSteps);
          if (nextDepth > opts.maxDepth) continue;
          const openEvaluation = evaluateOpenExtension(cand, nextSteps, edge);
          const openElims = mergeEliminations(current.eliminations, openEvaluation.eliminations);

          if (opts.collectAlsBranches && alsBranches.size < opts.maxAlsBranches) {
            const key = canonicalPathKey(nextSteps, false);
            if (!alsBranches.has(key)) {
              // Keep structural calculations on the internal walker steps.
              // `publicStep()` deliberately removes `.view`, so passing the
              // public copy to `logicalDepth()` makes ALS-Hydra fail with
              // "view is undefined" while collecting continuations.
              const steps = nextSteps.map(publicStep);
              alsBranches.set(key, {
                length: nextDepth,
                structureName: classifyChain(steps, false, null, nextDepth),
                isRing: false,
                steps,
                eliminations: openElims,
              });
            }
          }
          const terminalClosure = sameCellClosure || ringOverlapElims !== null;
          const terminalStructureName = ringWeak || terminalClosure
            ? terminalEriStructureName(nextSteps, ringWeak, ringOverlapElims)
            : null;
          // A recognized terminal ERI path owns the report. Do not also emit
          // its open-chain prefix under the generic L1-Wing name.
          const preferTerminal = terminalStructureName !== null;
          const trueRingClosure = ringWeak !== null && !sameCellClosure;

          // A closed ring owns the result.  Its open endpoint proof is the
          // same cycle viewed before the final weak inference and should not
          // compete with the ring or appear once for every rotation.
          // An explicit same-cell terminal closure remains open/terminal and
          // is intentionally excluded from this rule.
          // An open chain is reportable when this evaluation produced a real
          // T1/T2 trigger anywhere along the path. The trigger may be internal
          // and may already be present in the cumulative elimination set.
          if (!preferTerminal && !trueRingClosure && hasOpenTriggerEliminations(openEvaluation)
            && resultAllowed(nextSteps)) {
            stats.resultAttempts += 1;
            startResultAttempts += 1;
            if (noteStartResult(addChainResult(chainsByKey, nextSteps, openElims, false, null))) break;
          }

          // Two link modules are enough for a closed ring: the final module
          // connects back to the starting module's entry side.
          if (ringWeak || ringOverlapElims !== null) {
            // A same-cell terminal closure is not a full ring. Preserve the
            // open chain's cumulative triggers and add only the closure-cell
            // overlap effects; full ring propagation belongs to true rings.
            const ringElims = terminalClosure
              ? mergeEliminations(openElims, ringOverlapElims || [])
              : mergeEliminations(
                evaluateChain(cand, nextSteps, true, ringWeak).eliminations,
                ringOverlapElims || [],
              );
            // Ring reporting is structural: a ring must have eliminations, but
            // they do not all need to be new relative to the open accumulator.
            if (ringElims.length && resultAllowed(nextSteps)) {
              stats.resultAttempts += 1;
              startResultAttempts += 1;
              const closureName = ringWeak ? null : 'OVERLAP';
              if (noteStartResult(addChainResult(
                chainsByKey,
                nextSteps,
                ringElims,
                true,
                ringWeak,
                closureName,
                null,
                terminalClosure,
                terminalStructureName,
              ))) break;
            }
          }

          // A same-cell closure is terminal. Do not continue walking after
          // reusing an atom from the starting link.
          if (sharedKnownAtoms.length && closesToStart) continue;

          if (nextDepth < opts.maxDepth) {
            if (queue.length >= opts.maxQueue) {
              stats.truncated = true;
              stats.stopReason = 'maxQueue';
              stop = true;
              break;
            }

            const visited = new Set(current.visited);
            visited.add(edge.target.node.graphId);
            queue.push({
              view: edge.target,
              steps: nextSteps,
              visited,
              usedAtoms: withViewAtoms(current.usedAtoms, edge.target),
              eliminations: openElims,
            });
          }
        }
      }
    }

    let chains = [...chainsByKey.values()]
      .sort((a, b) =>
        a.chain.length - b.chain.length
        || a.chain.eliminations.length - b.chain.eliminations.length
        || a.rankKey.localeCompare(b.rankKey)
      )
      .map(entry => entry.chain);
    chains = preferNamedAlsClassifications(suppressRedundantOpenExtensions(chains));
    const cellularAhsChains = chains.filter(chain => chain.steps.some(step => step.family === 'AHS'));
    let rejectedChains = [];
    if (cellularAhsChains.length && !opts.skipAhsPlacementVerification) {
      opts.onProgress?.({ stage: 'ahs-placements' });
      const verified = verifyMixedChainByPlacement(cand, {
        chains: cellularAhsChains,
        linkSets: inventory.source,
      }, {
        requireAhsCellOccupancy: true,
        maxStates: 20000,
        maxTotalStates: Math.max(2000, Math.min(100000, opts.maxStates)),
        onProgress: opts.onProgress,
      });
      const accepted = new Map(verified.chains.map(chain => [chain.steps, chain]));
      const checked = new Set(cellularAhsChains);
      chains = chains.flatMap(chain => checked.has(chain)
        ? (accepted.has(chain.steps) ? [accepted.get(chain.steps)] : []) : [chain]);
      rejectedChains = verified.rejectedChains;
      stats.ahsPlacementChecks = cellularAhsChains.length;
      stats.ahsPlacementRejected = rejectedChains.length;
      stats.ahsPlacementStates = verified.placementStats.states;
      if (verified.placementStats.truncated) stats.truncated = true;
    }
    if (opts.includeFirework && opts.maxDepth >= 3 && chains.length < opts.maxChains) {
      const grouped = findGroupedFireworkWings(cand, opts.maxChains - chains.length);
      const existing = new Set(chains.flatMap(ch => (ch.eliminations || []).map(e => e.cell + ':' + e.digit)));
      for (const ch of grouped) {
        if (ch.eliminations.every(e => existing.has(e.cell + ':' + e.digit))) continue;
        chains.push(ch);
        for (const e of ch.eliminations) existing.add(e.cell + ':' + e.digit);
      }
    }
    stats.chainsFound = chains.length;
    opts.onProgress?.({ stage: 'complete', statesVisited: stats.statesVisited });

    return {
      chains,
      ...(rejectedChains.length ? { rejectedChains } : {}),
      ...(opts.collectAlsBranches ? { alsBranches: [...alsBranches.values()] } : {}),
      stats,
      linkSets: inventory.source,
    };
  }

  // Targeted implication walks used by uniqueness arguments.  The ordinary
  // AIC search only keeps paths that already produce a normal AIC elimination.
  // A guardian walk is different: its first node is an assumed ON candidate,
  // and the useful result is often the later XOR contradiction at the other
  // guardian.  Keep the same link inventory and connection rules, but allow
  // the walk to terminate at a requested guardian without requiring a generic
  // AIC result in the middle.
  function findImplicationPaths(cand, options = {}) {
    const opts = normaliseOptions({
      ...options,
      candidateGrid: cand,
      includeStrong: true,
      includeAls: options.includeAls ?? true,
    });
    const inventory = buildLinkInventory(cand, opts);
    const graph = buildChainGraph(inventory.links, opts.onProgress);
    const atomKey = item => `${Number(item.cell)}:${Number(item.digit)}`;
    const decodeAtom = key => {
      const [cell, digit] = String(key).split(':').map(Number);
      return { cell, digit };
    };
    const starts = (options.startAtoms || [])
      .map(item => ({ cell: Number(item.cell), digit: Number(item.digit) }))
      .filter(item => Number.isInteger(item.cell) && Number.isInteger(item.digit));
    const targets = (options.targetAtoms || [])
      .map(item => ({ cell: Number(item.cell), digit: Number(item.digit) }))
      .filter(item => Number.isInteger(item.cell) && Number.isInteger(item.digit));
    const targetKeys = new Set(targets.map(atomKey));
    const maxStates = Number.isInteger(options.maxStates) ? Math.max(100, options.maxStates) : 6000;
    const maxDepth = Number.isInteger(options.maxDepth) ? Math.max(1, options.maxDepth) : 10;
    const paths = [];
    const stats = { statesVisited: 0, transitionsChecked: 0, transitionsAccepted: 0 };

    const sideContains = (side, item) => {
      if (!side || !side.digits.includes(item.digit)) return false;
      if (side.conveyance === 'CELLS') return side.cells.includes(item.cell);
      return (side.potentialElimByDigit[item.digit] || []).includes(item.cell);
    };
    const initialWeak = (item, side) => {
      if (sideContains(side, item)) return true;
      // Same-cell digit conflicts are the other ordinary weak-link form.
      return side.cells.includes(item.cell)
        && side.digits.some(digit => digit !== item.digit && (cand[item.cell] || []).includes(digit));
    };
    const terminalWeak = (side, item) => sideContains(side, item);

    const pushPath = (source, state, terminal) => {
      const atoms = [{ ...source, on: true }];
      const representative = side => {
        const digit = side.digits[0];
        const cell = side.cells.find(value => (cand[value] || []).includes(digit));
        return Number.isInteger(cell) && Number.isInteger(digit)
          ? { cell, digit }
          : null;
      };
      for (const step of state.steps) {
        const entry = representative(step.view.entry);
        const exit = representative(step.view.exit);
        if (entry) atoms.push({ ...entry, on: false });
        if (exit) atoms.push({ ...exit, on: true });
      }
      atoms.push({ ...terminal, on: false });
      const compact = [];
      for (const item of atoms) {
        const previous = compact[compact.length - 1];
        if (previous && previous.cell === item.cell && previous.digit === item.digit
          && previous.on === item.on) continue;
        compact.push(item);
      }
      paths.push({ source, target: terminal, steps: state.steps.map(publicStep), atoms: compact });
    };

    for (const source of starts) {
      if (paths.length >= (options.maxPaths || 20)) break;
      const queue = [];
      for (const view of graph.views) {
        if (!initialWeak(source, view.entry)) continue;
        queue.push({ view, steps: [{ view, weakIn: null, weakDigit: null }], visited: new Set([view.node.graphId]) });
      }
      while (queue.length && stats.statesVisited < maxStates && paths.length < (options.maxPaths || 20)) {
        const state = queue.shift();
        stats.statesVisited += 1;
        if (state.steps.length > maxDepth) continue;
        for (const target of targets) {
          if (terminalWeak(state.view.exit, target)) {
            pushPath(source, state, target);
            break;
          }
        }
        if (paths.length && options.firstPathOnly) break;
        if (state.steps.length >= maxDepth) continue;
        for (const edge of expandFrom(state.view, graph, stats, opts)) {
          if (state.visited.has(edge.target.node.graphId)) continue;
          stats.transitionsAccepted += 1;
          const nextSteps = [...state.steps, {
            view: edge.target,
            weakIn: edge.weakType,
            weakDigit: edge.digit,
            weakFromDigit: edge.fromDigit ?? edge.digit,
            weakToDigit: edge.toDigit ?? edge.digit,
            weakSectors: [...(edge.sectors || [])],
          }];
          const visited = new Set(state.visited);
          visited.add(edge.target.node.graphId);
          queue.push({ view: edge.target, steps: nextSteps, visited });
        }
      }
    }
    return { paths, stats, linkSets: inventory.source };
  }

  // An ON group means at least one of its positions is true. A weak
  // inference can switch off another group only if every pair conflicts.
  function createGuardianLinkWalker(cand, options = {}) {
    const gates = new Map();
    const groups = new Map();
    const side = (cells, digitValues) => {
      const digits = asNumbers(Array.isArray(digitValues) ? digitValues : [digitValues]);
      const atoms = asNumbers(cells).flatMap(cell => digits.filter(digit => cand[cell]?.includes(digit))
        .map(digit => ({ cell, digit })));
      if (!atoms.length) return null;
      const positions = asNumbers(atoms.map(a => a.cell));
      const key = atoms.map(a => a.cell + ':' + a.digit).join(',');
      if (!groups.has(key)) groups.set(key, { key, cell: positions[0], cells: positions,
        digit: atoms[0].digit, digits: asNumbers(atoms.map(a => a.digit)), atoms });
      return groups.get(key);
    };
    const addGate = (off, on, linkType, als, construction = null) => {
      if (!off || !on || off === on) return;
      const moduleKey = als ? als.cells.join(',') + ':' + als.digits.join(',') : '';
      for (const atom of off.atoms) {
        const key = atom.cell * 10 + atom.digit;
        if (!gates.has(key)) gates.set(key, new Map());
        gates.get(key).set(off.key + '>' + on.key + '|' + moduleKey + '|' + linkType,
          { off, on, linkType, als, construction });
      }
    };
    const strongLinkTypes = options.strongLinkTypes ?? [0, 1, 2, 3, 4];
    const links = core.buildStrongLinks(cand, { strongLinkTypes,
      includeAlmostMsls: options.includeAlmostMsls === true,
      includeParity: options.includeParity === true,
      includeFirework: options.includeFirework === true,
      includeAlmostMultiFish: options.includeAlmostMultiFish === true,
      includeLargeParity: options.includeLargeParity === true,
      includeAlmostFish: strongLinkTypes.includes(7) && options.includeAlmostFish !== false,
      almostFish: options.almostFish || {} });
    for (const link of flattenLinkSet(links, core.flattenStrongLinks)) {
      if (!(strongLinkTypes.includes(link.linkType) || (link.linkType === 9 && options.includeAlmostMsls === true) || (link.linkType === 10 && options.includeParity === true) || (link.linkType === 11 && options.includeLargeParity === true) || (link.linkType === 12 && options.includeAlmostMultiFish === true) || (link.linkType === 13 && options.includeFirework === true))
        || link.startingDigits?.length !== 1 || link.linkDigits?.length !== 1) continue;
      const left = side(link.activeCells, link.startingDigits[0]);
      const right = side(link.linkedCells, link.linkDigits[0]);
      addGate(left, right, link.linkType, null, link.xorConstruction);
      addGate(right, left, link.linkType, null, link.xorConstruction);
    }
    if (options.includeChromatic === true) {
      for (const link of options.chromaticLinkSet || []) {
        const left = side(link.activeCells, link.startingDigits);
        const right = side(link.linkedCells, link.linkDigits);
        addGate(left, right, 8, null, link.xorConstruction);
        addGate(right, left, 8, null, link.xorConstruction);
      }
    }
    if (options.includeAls !== false && core.alsConstructor) {
      for (const als of core.alsConstructor(cand, { maxSizeDOF: 8, maxSizeFox: 8 })) {
        if (als.alsDOF !== 1 || als.alsAllCells.length < 2
          || als.alsDigits.length !== als.alsAllCells.length + 1
          || als.alsAllCells.some(cell => cand[cell].length < 2)) continue;
        const endpoints = als.alsDigits.map(digit => side(als.alsAllCells, digit));
        for (const off of endpoints) for (const on of endpoints) {
          // With one digit absent, the other digits all occupy the ALS.
          addGate(off, on, core.ALS_RCC ?? 5, { cells: als.alsAllCells, digits: als.alsDigits });
        }
      }
    }
    const peers = cand.map((_, cell) => new Set(core.peersOf(cell)));
    const conflicts = (left, right) => left.atoms.every(a => right.atoms.every(b =>
      a.cell === b.cell ? a.digit !== b.digit : a.digit === b.digit && peers[a.cell].has(b.cell)));
    const continuation = new Map();
    const nextGates = on => {
      if (continuation.has(on.key)) return continuation.get(on.key);
      const next = [];
      const possible = new Set(on.atoms.flatMap(({ cell, digit }) => [
        ...[...peers[cell]].map(peer => peer * 10 + digit),
        ...cand[cell].filter(other => other !== digit).map(other => cell * 10 + other),
      ]));
      for (const key of possible) for (const gate of gates.get(key)?.values() || []) {
        if (conflicts(on, gate.off)) next.push(gate);
      }
      next.sort((a, b) => a.off.cells.length - b.off.cells.length);
      continuation.set(on.key, next);
      return next;
    };
    return (source, targets, maxDepth, { targetOn = false, scope = null } = {}) => {
      const root = side([source.cell], source.digit);
      if (!root) return [];
      const endpoints = targets.map(({ cell, cells, digit }) => ({
        target: side(cells || [cell], digit), endings: [],
      }));
      const outside = cells => scope && cells.some(cell => !scope.has(cell));
      const start = { on: root, depth: 0, leftScope: !!outside(root.cells), incoming: [] };
      const visitKey = (on, leftScope) => on.key + (leftScope ? '|outside' : '');
      const visited = new Map([[visitKey(root, start.leftScope), start]]);
      let layer = [start];
      for (let depth = 1; depth <= maxDepth && layer.length; depth += 1) {
        const next = [];
        for (const from of layer) for (const gate of nextGates(from.on)) {
          // A ring implication must keep its own assumption alive.
          if (targetOn && (gate.on === root || conflicts(gate.on, root)
            || gate.off.atoms.some(a => a.cell === root.cell && a.digit === root.digit))) continue;
          const leftScope = from.leftScope || !!outside(gate.off.cells)
            || !!outside(gate.on.cells) || !!outside(gate.als?.cells || []);
          const key = visitKey(gate.on, leftScope);
          let state = visited.get(key);
          if (!state) {
            state = { on: gate.on, depth, leftScope, incoming: [] };
            visited.set(key, state);
            next.push(state);
          }
          if (state.depth === depth) state.incoming.push({ from, gate });
        }
        for (const endpoint of endpoints) {
          if (endpoint.target && !endpoint.endings.length) {
            endpoint.endings = next.filter(({ on, leftScope }) => (!scope || leftScope)
              && (targetOn
                ? on.atoms.every(a => endpoint.target.atoms.some(b => a.cell === b.cell && a.digit === b.digit))
                : conflicts(on, endpoint.target)));
          }
        }
        if (endpoints.every(endpoint => endpoint.endings.length)) break;
        layer = next;
      }
      function* pathsTo(state) {
        if (state === start) {
          yield [{ ...root, on: true }];
          return;
        }
        for (const { from, gate } of state.incoming) {
          for (const prefix of pathsTo(from)) yield [
            ...prefix, { ...gate.off, on: false },
            { ...gate.on, on: true, linkType: gate.linkType, als: gate.als,
              ...(gate.construction ? { xorConstruction: gate.construction } : {}) },
          ];
        }
      }
      const maxPathsPerGuardian = 8;
      return endpoints.map(({ target, endings }) => {
        const paths = [];
        const routes = endings.map(pathsTo);
        // Take one route from each ending before taking further routes
        // through the same ending.
        while (routes.length && paths.length < maxPathsPerGuardian) {
          for (let index = 0; index < routes.length && paths.length < maxPathsPerGuardian;) {
            const route = routes[index].next();
            if (route.done) routes.splice(index, 1);
            else {
              paths.push(targetOn ? route.value : [...route.value, { ...target, on: false }]);
              index += 1;
            }
          }
        }
        return paths;
      });
    };
  }

  function sideLabel(side) {
    const digits = side.digits.length ? side.digits.join('') : '?';
    const cells = side.cells.length ? core.cellGroupName(side.cells) : 'none';
    return `(${digits}) ${cells}`;
  }

  function endpointSideName(step, side) {
    if (step.family === 'ALS' && step.linkTypeName.endsWith('_RCC')) {
      return side.side === 'left' ? 'RCC_L' : 'RCC_R';
    }
    return side.side;
  }

  function endpointLabel(step, side) {
    return `${endpointSideName(step, side)} ${sideLabel(side)}`;
  }

  function stepLabel(step) {
    const module = step.moduleLabel ? ` [${step.moduleLabel}]` : '';
    return `${step.family}#${step.linkId} ${step.direction} ${step.linkTypeName}${module} `
      + `${endpointLabel(step, step.entry)} -> ${endpointLabel(step, step.exit)}`;
  }

  function formatChainVerbose(chain) {
    const parts = [];
    for (let index = 0; index < chain.steps.length; index++) {
      const step = chain.steps[index];
      if (index > 0) {
        const weak = step.weakDigit
          ? `${step.weakInName} d${step.weakDigit}`
          : step.weakInName;
        parts.push(`--${weak}--`);
      }
      parts.push(stepLabel(step));
    }

    if (chain.isRing) {
      const weak = chain.ringWeakDigit
        ? `${chain.ringWeakTypeName} d${chain.ringWeakDigit}`
        : chain.ringClosureName;
      if (weak) parts.push(`--${weak} ring--`);
    }

    return `${chain.structureName} ${chain.length}: `
      + `${parts.join(' ')} => ${core.formatRemovals(chain.eliminations)}`;
  }

  function eurekaSideText(side) {
    const digits = eurekaDigitsText(side.digits);
    const cells = side.cells.length ? core.cellGroupName(side.cells) : 'none';
    return `(${digits})${cells}`;
  }

  function eurekaDigitsText(digits) {
    return digits && digits.length ? digits.join('') : '?';
  }

  function eurekaUnitText(unit) {
    if (unit.ahsSubset) return ahsEurekaNodeText(unit.ahsSubset, [unit]);
    return unit.text || eurekaSideText(unit.side);
  }

  function ahsEurekaNodeText(subset, faces) {
    const cells = asNumbers(subset.cells);
    const digits = asNumbers(subset.digits);
    const sector = Number.isInteger(subset.sector) ? `@${core.sectorGroupName([subset.sector])}` : '';
    const dof = Number.isInteger(subset.dof) ? subset.dof : cells.length - digits.length;
    const body = faces.map(face => {
      const rccGroups = new Map();
      for (const cell of face.side.rccCells || []) {
        const rccDigits = asNumbers(face.ahsRccDigitsByCell?.[cell]);
        if (!rccDigits.length) continue;
        const key = rccDigits.join('');
        if (!rccGroups.has(key)) rccGroups.set(key, []);
        rccGroups.get(key).push(cell);
      }
      const rcc = [...rccGroups].map(([values, positions]) =>
        `(${values})${core.cellGroupName(positions)}`).join(', ');
      return `${eurekaSideText(face.side)}${rcc ? ` {RCC ${rcc}}` : ''}`;
    }).join(' - ');
    return `AHS {${digits.join('')}}${core.cellGroupName(cells)}${sector} DOF:${dof} [${body}]`;
  }

  function sameAhsEurekaSubset(left, right) {
    return left?.ahsSubset && right?.ahsSubset
      && left.ahsSubset.sector === right.ahsSubset.sector
      && cellsKey(left.ahsSubset.cells) === cellsKey(right.ahsSubset.cells)
      && asNumbers(left.ahsSubset.digits).join(',') === asNumbers(right.ahsSubset.digits).join(',');
  }

  function sameEurekaLocation(left, right) {
    return left?.cells?.length > 0
      && left.cells.length === right?.cells?.length
      && cellsKey(left.cells) === cellsKey(right.cells);
  }

  function orientedDisplaySteps(steps) {
    const display = [...(steps || [])].map(step => ({ ...step }));
    const reverse = step => ({
      ...step,
      entrySide: step.exitSide,
      exitSide: step.entrySide,
      entry: { ...step.exit, side: 'left' },
      exit: { ...step.entry, side: 'right' },
    });
    const sideSees = (left, right) => {
      const leftCells = left?.cells || [];
      const rightCells = right?.cells || [];
      return leftCells.length > 0 && rightCells.length > 0
        && leftCells.every(leftCell => rightCells.every(rightCell =>
          leftCell !== rightCell && core.peersOf(leftCell).includes(rightCell)));
    };
    for (let index = 0; index < display.length - 1; index++) {
      const current = display[index];
      const next = display[index + 1];
      // A strong link is undirected, but its displayed direction must follow
      // the chain walk. If the current entry is the handoff to the next
      // entry, reverse only this link so the notation reads, for example,
      // (4)r9c5=(4)r7c4 - (3)r7c4 ... rather than backwards.
      // An exact shared endpoint is stronger than a peer relationship.  In
      // grouped links both ends can see the next entry through a box/sector;
      // using peer visibility first can therefore leave the first strong link
      // backwards even though its exit is the actual handoff cell.
      const entryExact = sameEurekaLocation(current.entry, next.entry);
      const exitExact = sameEurekaLocation(current.exit, next.entry);
      const entryAligned = entryExact
        || (!exitExact && sideSees(current.entry, next.entry));
      const exitAligned = exitExact
        || (!entryExact && sideSees(current.exit, next.entry));
      if (!current.walked && entryAligned && !exitAligned) {
        display[index] = reverse(current);
        continue;
      }

      // Orient the next undirected strong link from the endpoint that forms
      // the weak handoff, so Eureka text and the overlay follow the same walk.
      const nextEntryExact = sameEurekaLocation(current.exit, next.entry);
      const nextExitExact = sameEurekaLocation(current.exit, next.exit);
      const nextEntryAligned = nextEntryExact
        || (!nextExitExact && sideSees(current.exit, next.entry));
      const nextExitAligned = nextExitExact
        || (!nextEntryExact && sideSees(current.exit, next.exit));
      if (!next.walked && !entryAligned && !exitAligned && nextExitAligned && !nextEntryAligned) {
        display[index + 1] = reverse(next);
      }
    }
    return display;
  }

  function sameEurekaUnitLocation(left, right) {
    return left.side && right.side && sameEurekaLocation(left.side, right.side);
  }

  function eurekaAlsNodeKey(subset) {
    if (!subset) return null;
    const cells = sortedUnique(asNumbers(subset.cells));
    const digits = sortedUnique(asNumbers(subset.digits));
    return cells.length && digits.length
      ? `ALS|${cells.join(',')}|${digits.join('')}`
      : null;
  }

  function rccSubsetEurekaUnits(step) {
    const module = step.module;
    if (step.family !== 'ALS'
      || !step.linkTypeName.endsWith('_RCC')
      || !module?.common) return null;

    const entrySubset = module.entrySideSubset
      || module.entrySideLs
      || module.entrySubset
      || module.entryLs;
    const exitSubset = module.exitSideSubset
      || module.exitSideLs
      || module.exitSubset
      || module.exitLs;
    if (!entrySubset || !exitSubset) return null;

    if (module.moduleKind === 'ALS_XZ') {
      const bridgeRcc = module.displayRightRcc;
      if (bridgeRcc == null) return null;
      return [
        {
          text: `(${eurekaDigitsText(entrySubset.digits.filter(digit => digit !== bridgeRcc))}=${eurekaDigitsText([bridgeRcc])})${core.cellGroupName(entrySubset.cells)}`,
        },
        {
          text: `(${eurekaDigitsText([bridgeRcc])}=${eurekaDigitsText(exitSubset.digits.filter(digit => digit !== bridgeRcc))})${core.cellGroupName(exitSubset.cells)}`,
        },
      ];
    }

    const restrictedDigits = module.common.restrictedDigits?.length
      ? asNumbers(module.common.restrictedDigits)
      : asNumbers(module.common.digits);
    const restrictedSet = new Set(restrictedDigits);
    const entryDigits = asNumbers(entrySubset.digits);
    const entryRemainder = sortedUnique(entryDigits.filter(digit => !restrictedSet.has(digit)));

    return [
      {
        text: `(${eurekaDigitsText(entryRemainder)}=${eurekaDigitsText(restrictedDigits)})${core.cellGroupName(entrySubset.cells)}`,
        eurekaNodeKey: eurekaAlsNodeKey(entrySubset),
        eurekaContinuationText: `(${eurekaDigitsText(entryRemainder)}=${eurekaDigitsText(restrictedDigits)})`,
      },
      {
        text: `(${eurekaDigitsText(restrictedDigits)}=${eurekaDigitsText(exitSubset.digits.filter(digit => !restrictedSet.has(digit)))})${core.cellGroupName(exitSubset.cells)}`,
        eurekaNodeKey: eurekaAlsNodeKey(exitSubset),
        eurekaContinuationText: `(${eurekaDigitsText(restrictedDigits)}=${eurekaDigitsText(exitSubset.digits.filter(digit => !restrictedSet.has(digit)))})`,
      },
    ];
  }

  function ahsXzEurekaUnits(step) {
    const module = step.module;
    if (step.family !== 'AHS'
      || !module?.common) return null;

    let entrySubset = module.entrySideSubset || module.entrySubset;
    let exitSubset = module.exitSideSubset || module.exitSubset;
    let leftRcc = module.displayLeftRcc;
    let rightRcc = module.displayRightRcc;
    const bridgeCells = module.rccBridgeCells || [];
    let leftRccByCell = module.entrySideRccDigitsByCell || {};
    let rightRccByCell = module.exitSideRccDigitsByCell || {};
    if (entrySubset?.sector > exitSubset?.sector) {
      [entrySubset, exitSubset] = [exitSubset, entrySubset];
      [leftRcc, rightRcc] = [rightRcc, leftRcc];
      [leftRccByCell, rightRccByCell] = [rightRccByCell, leftRccByCell];
    }
    const mappedRccDigits = map => sortedUnique(bridgeCells.flatMap(cell =>
      asNumbers(map?.[cell] ?? map?.[String(cell)])));
    if (leftRcc == null) leftRcc = mappedRccDigits(leftRccByCell);
    if (rightRcc == null) rightRcc = mappedRccDigits(rightRccByCell);
    if (!entrySubset || !exitSubset || !bridgeCells.length
      || leftRcc == null || rightRcc == null) return null;

    const rccDigits = value => Array.isArray(value)
      ? value.flatMap(item => String(item).match(/[1-9]/g) || []).map(Number)
      : String(value).match(/[1-9]/g)?.map(Number) || [];
    const leftRccDigits = rccDigits(leftRcc);
    const rightRccDigits = rccDigits(rightRcc);
    if (!leftRccDigits.length || !rightRccDigits.length) return null;
    const bridgeLabel = core.cellGroupName(bridgeCells);

    if (module.moduleKind === 'AHS_XZ_RING' && bridgeCells.length >= 2) {
      const firstBridge = core.cellName(bridgeCells[0]);
      const bridgeDigits = (map, cell, fallback) => {
        const values = map?.[String(cell)] || map?.[cell];
        return values?.length ? values : fallback;
      };
      const leftFirst = bridgeDigits(leftRccByCell, bridgeCells[0], leftRccDigits);
      const rightFirst = bridgeDigits(rightRccByCell, bridgeCells[0], rightRccDigits);
      return [
        { text: `(${eurekaDigitsText(entrySubset.digits)})${core.cellGroupName(entrySubset.cells)}` },
        { text: `(${eurekaDigitsText(leftFirst)})${firstBridge}` },
        { text: `(${eurekaDigitsText(rightFirst)})${firstBridge}` },
        { text: `(${eurekaDigitsText(exitSubset.digits)})${core.cellGroupName(exitSubset.cells)}` },
      ];
    }

    return [
      { text: `(${eurekaDigitsText(entrySubset.digits)})${core.cellGroupName(entrySubset.cells)}` },
      { text: `(${eurekaDigitsText(leftRccDigits)})${bridgeLabel}` },
      { text: `(${eurekaDigitsText(rightRccDigits)})${bridgeLabel}` },
      { text: `(${eurekaDigitsText(exitSubset.digits)})${core.cellGroupName(exitSubset.cells)}` },
    ];
  }

  function ahsCellularEurekaUnits(step) {
    const module = step.module;
    if (step.family !== 'AHS' || step.linkTypeName !== 'AHS_RCC'
      || !module?.common || ['AHS_XZ', 'AHS_XZ_RING'].includes(module.moduleKind)) return null;
    const entrySubset = module.entrySideSubset || module.entrySideHs;
    const exitSubset = module.exitSideSubset || module.exitSideHs;
    if (!entrySubset || !exitSubset) return null;
    return [
      { side: step.entry, ahsSubset: entrySubset, ahsRccDigitsByCell: module.entrySideRccDigitsByCell },
      { side: step.exit, ahsSubset: exitSubset, ahsRccDigitsByCell: module.exitSideRccDigitsByCell },
    ];
  }

  function compactEurekaUnits(nodes, connectors) {
    const units = [];

    for (let index = 0; index < nodes.length; index++) {
      const unit = nodes[index];
      const next = nodes[index + 1];

      // A middle ALS in an XY chain is exposed by two adjacent modular
      // handoffs.  Keep both expressions, but print the shared ALS location
      // only once: (4=1678)r3478c3(1467=8).
      if (next
        && unit.eurekaNodeKey != null
        && unit.eurekaNodeKey === next.eurekaNodeKey
        && next.eurekaContinuationText) {
        units.push({
          text: unit.text + next.eurekaContinuationText,
          endIndex: index + 1,
        });
        index += 1;
        continue;
      }

      // Adjacent AHS modules share one parent set. Show its two reduced
      // endpoints inside that set rather than hiding the cellular handoff.
      if (connectors[index] === '-' && sameAhsEurekaSubset(unit, next)) {
        units.push({ text: ahsEurekaNodeText(unit.ahsSubset, [unit, next]), endIndex: index + 1 });
        index += 1;
        continue;
      }

      if (next && unit.side && next.side && !unit.ahsSubset && !next.ahsSubset && sameEurekaUnitLocation(unit, next)) {
        const side = unit.side;
        const leftDigits = eurekaDigitsText(side.digits);
        const rightDigits = eurekaDigitsText(next.side.digits);
        units.push({
          text: `(${leftDigits}${connectors[index]}${rightDigits})${core.cellGroupName(side.cells)}`,
          endIndex: index + 1,
        });
        index += 1;
      } else {
        units.push({ text: eurekaUnitText(unit), endIndex: index });
      }
    }

    return units;
  }

  function pushEurekaUnit(nodes, connectors, unit, connectorBefore = null) {
    if (nodes.length && connectorBefore) connectors.push(connectorBefore);
    nodes.push(unit);
  }

  function appendStepEureka(nodes, connectors, step, index) {
    const almostFish = step.xorConstruction || step.view?.node?.raw?.xorConstruction;
    if (almostFish?.kind === 'firework') {
      const unit = side => ({ text: '(' + side.digit + ')' + core.cellGroupName(side.cells) });
      const entryIsLeft = step.entry.cells.join(',') === almostFish.left.cells.join(',');
      pushEurekaUnit(nodes, connectors, unit(entryIsLeft ? almostFish.left : almostFish.right), index === 0 ? null : '-');
      pushEurekaUnit(nodes, connectors, unit(entryIsLeft ? almostFish.right : almostFish.left), '=');
      return;
    }
    if (['permutation-parity','large-permutation-parity'].includes(almostFish?.kind)) {
      const unit = side => ({text:'('+side.digit+')'+core.cellGroupName(side.cells)});
      const entryIsLeft=step.entry.digits[0]===almostFish.left.digit
        && step.entry.cells.join(',')===almostFish.left.cells.join(',');
      pushEurekaUnit(nodes,connectors,unit(entryIsLeft?almostFish.left:almostFish.right),index===0?null:'-');
      pushEurekaUnit(nodes,connectors,unit(entryIsLeft?almostFish.right:almostFish.left),'=');
      return;
    }
    if (almostFish?.kind === 'almost-msls') {
      const overlap=almostFish.overlap, escape=almostFish.escape;
      const structural={text:`AMSL [${core.cellGroupName(almostFish.baseCells)} / ${almostFish.covers.map(c=>`(${c.digit})${core.sectorGroupName([c.house])}`).join(',')}]`};
      const extra={text:`(${escape[0].digit})${core.cellGroupName(escape.map(a=>a.cell))}`};
      const entryIsEscape=step.entry.digits[0]===escape[0].digit
        && step.entry.cells.join(',')===escape.map(a=>a.cell).join(',');
      pushEurekaUnit(nodes,connectors,entryIsEscape?extra:structural,index===0?null:'-');
      pushEurekaUnit(nodes,connectors,entryIsEscape?structural:extra,'=');
      return;
    }
    if (almostFish?.kind === 'almost-fish') {
      const digit = Number(almostFish.digit);
      const extraCells = almostFish.extraCells || [];
      const fish = almostFish.fish || {};
      // The fish side is a structural node, not the elimination list.  Keep
      // its base/cover sectors attached to that node in both orientations of
      // the XOR link.  Previously the label was only added when the extra
      // cell was the entry side, which made the same link look like an
      // unexplained cell-to-cell strong link when entered from the fish side.
      const fishUnit = {
        text: `(${digit})[${core.sectorGroupName(fish.baseSectors || [])}/${core.sectorGroupName(fish.coverSectors || [])}]`,
      };
      const extraUnit = {
        text: `(${eurekaDigitsText([digit])})${core.cellGroupName(extraCells)}`,
      };
      const entryIsExtra = (step.entry?.cells || []).some(cell => extraCells.includes(cell));
      pushEurekaUnit(nodes, connectors, entryIsExtra ? extraUnit : fishUnit,
        index === 0 ? null : '-');
      pushEurekaUnit(nodes, connectors, entryIsExtra ? fishUnit : extraUnit, '=');
      return;
    }
    // A standalone ALS/RCC edge is displayed as one ALS node with its
    // exposed RCC digit. The RCC cell is the handoff to the next link, not
    // a second visible node in the Eureka notation.
    if (step.view?.node?.raw?.standaloneAls) {
      const entryIsAls = step.entry.cells.length > step.exit.cells.length;
      const alsSide = entryIsAls ? step.entry : step.exit;
      const rccSide = entryIsAls ? step.exit : step.entry;
      pushEurekaUnit(nodes, connectors, {
        text: `(${eurekaDigitsText(alsSide.digits)}=${eurekaDigitsText(rccSide.digits)})${core.cellGroupName(alsSide.cells)}`,
      }, index === 0 ? null : '-');
      return;
    }
    if (step.module?.pairedAhsProof) {
      const sets = step.module.pairedAhsProof.sets;
      const ordered = step.view?.forward === false ? [...sets].reverse() : sets;
      ordered.forEach((set, i) => pushEurekaUnit(nodes, connectors, {
        text: `AHS {${eurekaDigitsText(set.ahsDigits)}}${core.cellGroupName(set.ahsAllCells)}`,
      }, i ? '=' : index === 0 ? null : '-'));
      return;
    }
    if (step.module?.fireworkProof) {
      const p = step.module.fireworkProof;
      const sides = step.view?.forward === false ? [p.right,p.left] : [p.left,p.right];
      pushEurekaUnit(nodes, connectors, {text: `(${p.digit})${core.cellGroupName(sides[0].cells)}`}, index === 0 ? null : '-');
      pushEurekaUnit(nodes, connectors, {text: `(${p.digit})${core.cellGroupName(sides[1].cells)}`}, '=');
      return;
    }
    const ahsXz = ahsXzEurekaUnits(step);
    const ahsCellular = ahsCellularEurekaUnits(step);
    const expandedSubset = rccSubsetEurekaUnits(step);
    const weakConnector = index === 0 ? null : '-';

    if (ahsXz) {
      pushEurekaUnit(nodes, connectors, ahsXz[0], weakConnector);
      pushEurekaUnit(nodes, connectors, ahsXz[1], '=');
      pushEurekaUnit(nodes, connectors, ahsXz[2], '-');
      pushEurekaUnit(nodes, connectors, ahsXz[3], '=');
      return;
    }

    if (ahsCellular) {
      pushEurekaUnit(nodes, connectors, ahsCellular[0], weakConnector);
      pushEurekaUnit(nodes, connectors, ahsCellular[1], '=');
      return;
    }

    if (expandedSubset) {
      pushEurekaUnit(nodes, connectors, expandedSubset[0], weakConnector);
      if (expandedSubset[1]) {
        pushEurekaUnit(nodes, connectors, expandedSubset[1], '-');
      }
      return;
    }

    pushEurekaUnit(nodes, connectors, { side: step.entry }, weakConnector);
    pushEurekaUnit(nodes, connectors, { side: step.exit }, '=');
  }

  function modularRingEurekaUnits(step, closureDigit) {
    const module = step.module;
    if (step.family !== 'ALS' || !module || module.moduleKind !== 'ALS_XZ') return null;

    const entrySubset = module.entrySideSubset;
    const exitSubset = module.exitSideSubset;
    const endpointRcc = module.displayLeftRcc;
    const bridgeDigit = module.displayRightRcc;
    if (!entrySubset || !exitSubset || endpointRcc == null || bridgeDigit == null) return null;

    const closureDigits = intersection(entrySubset.digits, exitSubset.digits)
      .filter(digit => digit !== endpointRcc && digit !== bridgeDigit);
    if (closureDigit === endpointRcc) {
      return [
        {
          text: `(${eurekaDigitsText(entrySubset.digits.filter(digit => digit !== bridgeDigit))}=${eurekaDigitsText([bridgeDigit])})${core.cellGroupName(entrySubset.cells)}`,
        },
        {
          text: `(${eurekaDigitsText([bridgeDigit])}=${eurekaDigitsText(exitSubset.digits.filter(digit => digit !== bridgeDigit))})${core.cellGroupName(exitSubset.cells)}`,
        },
        {
          text: `(${eurekaDigitsText([closureDigit])}=${eurekaDigitsText(entrySubset.digits.filter(digit => digit !== closureDigit))})${core.cellGroupName(entrySubset.cells)}`,
        },
      ];
    }
    if (closureDigit == null || closureDigits.length !== 1 || closureDigits[0] !== closureDigit) return null;

    return [
      {
        text: `(${eurekaDigitsText(entrySubset.digits.filter(digit => digit !== endpointRcc))}=${eurekaDigitsText([endpointRcc])})${core.cellGroupName(entrySubset.cells)}`,
      },
      {
        text: `(${eurekaDigitsText([endpointRcc])})(${eurekaDigitsText(exitSubset.digits.filter(digit => digit !== endpointRcc))})${core.cellGroupName(exitSubset.cells)}`,
      },
      {
        text: `(${eurekaDigitsText([closureDigit])}=${eurekaDigitsText(entrySubset.digits.filter(digit => digit !== closureDigit))})${core.cellGroupName(entrySubset.cells)}`,
      },
    ];
  }

  function eurekaConnectorText(connector) {
    return connector === '-' ? ' - ' : connector;
  }

  function formatChainEureka(chain) {
    if (chain.steps?.some(s => s.groupedFirework)) {
      const [first, middle, last] = chain.steps;
      const a = first.entry.cells[0], b = last.exit.cells[0];
      const z = first.entry.digits[0], x = first.exit.digits[0];
      const group = middle.groupedFirework;
      return 'Fireworks - A.I.C: (' + z + '=' + x + ')' + core.cellGroupName([a])
        + ' - (' + x + ',' + z + ')[' + core.sectorGroupName(group.sectors) + ']'
        + ' - (' + x + '=' + z + ')' + core.cellGroupName([b])
        + ' => ' + core.formatRemovals(chain.eliminations);
    }

    const nodes = [];
    const connectors = [];
    const ringMarker = chain.steps.length > 0 && (
      chain.isRing
      || chain.steps.some(step => step.module?.moduleKind === 'AHS_XZ_RING')
    );
    const modularRing = chain.isRing && chain.steps.length === 1
      ? modularRingEurekaUnits(chain.steps[0], chain.ringClosureDigit)
      : null;

    if (modularRing) {
      pushEurekaUnit(nodes, connectors, modularRing[0]);
      pushEurekaUnit(nodes, connectors, modularRing[1], '-');
      pushEurekaUnit(nodes, connectors, modularRing[2], '-');
    } else {
      // Omit only a stored step whose exit actually returns to the starting
      // node. Some ring records store the closing relation separately, so
      // blindly dropping the final step can hide a real terminal node.
      const firstEntry = chain.steps[0]?.entry;
      const lastStep = chain.steps[chain.steps.length - 1];
      const hasExplicitClosure = chain.isRing
        && !lastStep?.walked
        && firstEntry
        && lastStep?.exit
        && sameEurekaLocation(firstEntry, lastStep.exit);
      const visibleSteps = orientedDisplaySteps(hasExplicitClosure
        ? chain.steps.slice(0, -1)
        : chain.steps);
      for (let index = 0; index < visibleSteps.length; index++) {
        appendStepEureka(nodes, connectors, visibleSteps[index], index);
      }
    }

    const units = compactEurekaUnits(nodes, connectors);
    const body = units.map((unit, index) => {
      const connector = index < units.length - 1 ? connectors[unit.endIndex] : '';
      return unit.text + eurekaConnectorText(connector);
    }).join('');

    const closureMarker = ringMarker ? ' - ring' : '';
    const summary = `${chain.structureName}: ${body}${closureMarker} => ${core.formatRemovals(chain.eliminations)}`;
    const proofs = [...new Map((chain.steps || []).map(step => step.xorConstruction)
      .filter(p => ['permutation-parity','large-permutation-parity'].includes(p?.kind))
      .map(p => [JSON.stringify([p.digits,p.groups,p.left,p.right]),p])).values()];
    return summary + proofs.map(p => '\nParity (' + p.digits.join('') + '): '
      + p.groups.map(g => core.cellGroupName(g.cells)).join(' / ')
      + '. Each locked set uses each digit once; peer cells cannot repeat a digit. '
      + 'Exactly one endpoint is true in all ' + p.tupleCount + ' compatible tuples.'
    ).join('');
  }

  core.LOCAL_WEAK = LOCAL_WEAK;
  core.SECTOR_WEAK = SECTOR_WEAK;
  core.WEAK_TYPE_NAMES = WEAK_TYPE_NAMES;
  core.buildLinkInventory = buildLinkInventory;
  core.buildChainGraph = buildChainGraph;
  function verifyMixedChainByPlacement(cand, report, options = {}) {
    const sources = report.linkSets || {};
    const links = new Map();
    for (const [family, set] of [
      ['SL', sources.strongSet], ['ALS', sources.alsSet], ['AHS', sources.ahsSet],
    ]) {
      for (const link of flattenLinkSet(set, family === 'SL'
        ? core.flattenStrongLinks : family === 'ALS'
          ? core.flattenAlsLinks : core.flattenAhsLinks)) {
        links.set(`${family}:${link.id}`, link);
      }
    }
    const peerSets = Array.from({ length: 81 }, (_, cell) => new Set(core.peersOf(cell)));
    const compatible = (left, right) => left.cell === right.cell
      ? left.digit === right.digit
      : left.digit !== right.digit || !peerSets[left.cell].has(right.cell);
    const result = [];
    const rejectedChains = [];
    let totalStates = 0;
    let truncated = false;
    const maxTotalStates = Number.isInteger(options.maxTotalStates) ? Math.max(1, options.maxTotalStates) : Infinity;
    for (const chain of report.chains || []) {
      if (totalStates >= maxTotalStates) {
        truncated = true;
        rejectedChains.push({ ...chain, verification: { ok: false, errors: ['Placement search budget reached; removals are unproved'] } });
        continue;
      }
      const variables = new Map();
      const add = (key, choices) => {
        if (!variables.has(key)) variables.set(key, choices);
      };
      for (const step of chain.steps || []) {
        const link = links.get(`${step.family}:${step.linkId}`);
        if (!link) continue;
        if (step.family === 'SL') {
          const cells = union(link.activeCells || [], link.linkedCells || []);
          if (step.linkType === 4) {
            for (const cell of cells) add(`cell:${cell}`, (cand[cell] || [])
              .map(digit => ({ cell, digit })));
          } else if ([0, 1].includes(step.linkType)
            || (options.requireAhsCellOccupancy && [2, 3, 7].includes(step.linkType))) {
            const digit = link.startingDigits?.[0];
            add(`strong:${link.id}`, cells.filter(cell => (cand[cell] || []).includes(digit))
              .map(cell => ({ cell, digit })));
          }
        }
        if (step.family === 'ALS') {
          for (const subset of [link.LS_L, link.LS_R]) {
            for (const cell of subset?.cells || []) {
              add(`cell:${cell}`, (cand[cell] || []).map(digit => ({ cell, digit })));
            }
          }
        }
        if (step.family === 'AHS') {
          for (const subset of [link.HS_L, link.HS_R]) {
            if (options.requireAhsCellOccupancy) {
              for (const cell of subset?.cells || []) {
                add(`cell:${cell}`, (cand[cell] || []).map(digit => ({ cell, digit })));
              }
            }
            for (const digit of subset?.digits || []) {
              const key = `hidden:${subset.sector}:${digit}`;
              add(key, (subset.cells || []).filter(cell => (cand[cell] || []).includes(digit))
                .map(cell => ({ cell, digit })));
            }
          }
        }
      }
      const ordered = [...variables.values()].sort((left, right) => left.length - right.length);
      let states = 0;
      const maxStates = Number.isInteger(options.maxStates) ? Math.max(1, options.maxStates) : Infinity;
      const withinBudget = () => {
        states += 1;
        totalStates += 1;
        if (states > maxStates || totalStates > maxTotalStates) {
          truncated = true;
          return false;
        }
        return true;
      };
      const hasPlacement = forced => {
        if (ordered.some(choices => !choices.length)) return false;
        const assigned = forced ? [forced] : [];
        if (options.requireAhsCellOccupancy) {
          const values = new Uint8Array(81);
          const used = new Uint16Array(core.UNITS.length);
          const houses = cell => core.UNITS
            .map((unit, index) => unit.includes(cell) ? index : -1)
            .filter(index => index >= 0);
          const clauses = ordered.map(choices => choices.map(choice => ({
            ...choice, bit: 1 << choice.digit, houses: houses(choice.cell),
          })));
          const assign = (choice, entering) => {
            values[choice.cell] = entering ? choice.digit : 0;
            for (const house of choice.houses) used[house] ^= choice.bit;
          };
          if (forced) assign({ ...forced, bit: 1 << forced.digit, houses: houses(forced.cell) }, true);
          const walkCells = () => {
            if (!withinBudget()) return null;
            let smallest = null;
            for (const choices of clauses) {
              let satisfied = false;
              const possible = [];
              for (const choice of choices) {
                if (values[choice.cell] === choice.digit) {
                  satisfied = true;
                  break;
                }
                if (!values[choice.cell] && !choice.houses.some(house => used[house] & choice.bit)) {
                  possible.push(choice);
                }
              }
              if (satisfied) continue;
              if (!possible.length) return false;
              if (!smallest || possible.length < smallest.length) smallest = possible;
            }
            if (!smallest) return true;
            for (const choice of smallest) {
              assign(choice, true);
              const possible = walkCells();
              assign(choice, false);
              if (possible !== false) return possible;
            }
            return false;
          };
          return walkCells();
        }
        const walk = index => {
          if (!withinBudget()) return null;
          if (index === ordered.length) return true;
          for (const choice of ordered[index]) {
            if (!assigned.every(previous => compatible(choice, previous))) continue;
            assigned.push(choice);
            const possible = walk(index + 1);
            assigned.pop();
            if (possible !== false) return possible;
          }
          return false;
        };
        return walk(0);
      };
      if (hasPlacement(null) !== true) {
        rejectedChains.push({ ...chain, verification: { ok: false, errors: ['AHS placement proof is inconsistent or incomplete'] } });
        options.onProgress?.({ stage: 'ahs-placements', checked: result.length + rejectedChains.length });
        continue;
      }
      const eliminations = (chain.eliminations || []).filter(item =>
        (cand[item.cell] || []).includes(item.digit) && hasPlacement(item) === false);
      if (eliminations.length) result.push({ ...chain, eliminations });
      else rejectedChains.push({ ...chain, verification: { ok: false, errors: ['AHS candidate removals have no complete placement proof'] } });
      options.onProgress?.({ stage: 'ahs-placements', checked: result.length + rejectedChains.length });
    }
    return { ...report, chains: result, rejectedChains, placementStats: { states: totalStates, truncated } };
  }

  core.verifyMixedChainByPlacement = verifyMixedChainByPlacement;
  core.findGroupedFireworkWings = findGroupedFireworkWings;
  core.findAicChains = findAicChains;
  core.findChains = findAicChains;
  core.findImplicationPaths = findImplicationPaths;
  core.createGuardianLinkWalker = createGuardianLinkWalker;
  core.formatChainVerbose = formatChainVerbose;
  core.formatChainEureka = formatChainEureka;
  core.formatChain = formatChainEureka;
})(globalThis);
