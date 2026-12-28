(function (global) {
  'use strict';

  const core = global.StormDoku;
  if (!core.setTools) throw new Error('set-tools-core.js must load before pom-core.js');
  const { combinations } = core.setTools;
  let catalog = null;

  function boundedCombinations(values, size, limit = 10000, onVisit = null) {
    const out = [];
    const current = [];
    const max = Math.max(1, Number(limit) || 10000);
    if (size < 0 || size > values.length) return out;

    function visit(start) {
      if (out.length >= max) return;
      if (current.length === size) {
        out.push([...current]);
        if (out.length % 512 === 0) onVisit?.(out.length);
        return;
      }
      for (let index = start; index < values.length && out.length < max; index += 1) {
        current.push(values[index]);
        visit(index + 1);
        current.pop();
      }
    }

    visit(0);
    return out;
  }

  function generateTemplates() {
    const templates = [];
    const columns = new Array(9).fill(-1);
    const usedColumns = new Set();
    const usedBoxes = new Set();
    const variantUnits = core.UNITS.slice(27);
    const usedVariantUnits = new Set();
    const selectedCells = new Set();

    function visit(row) {
      if (row === 9) {
        if (usedVariantUnits.size !== variantUnits.length) return;
        templates.push({
          id: templates.length,
          cells: columns.map((column, currentRow) => currentRow * 9 + column),
        });
        return;
      }

      const band = Math.floor(row / 3);
      for (let column = 0; column < 9; column++) {
        const box = band * 3 + Math.floor(column / 3);
        if (usedColumns.has(column) || usedBoxes.has(box)) continue;

        const cell = row * 9 + column;
        if (core.peersOf(cell).some(peer => selectedCells.has(peer))) continue;
        const matchingVariantUnits = [];
        let blocked = false;
        for (let index = 0; index < variantUnits.length; index += 1) {
          if (!variantUnits[index].includes(cell)) continue;
          if (usedVariantUnits.has(index)) {
            blocked = true;
            break;
          }
          matchingVariantUnits.push(index);
        }
        if (blocked) continue;

        columns[row] = column;
        usedColumns.add(column);
        usedBoxes.add(box);
        selectedCells.add(cell);
        for (const index of matchingVariantUnits) usedVariantUnits.add(index);
        visit(row + 1);
        for (const index of matchingVariantUnits) usedVariantUnits.delete(index);
        selectedCells.delete(cell);
        usedColumns.delete(column);
        usedBoxes.delete(box);
      }
    }

    visit(0);
    return templates;
  }

  let catalogKey = '';

  function currentCatalogKey() {
    const units = core.UNITS.map(unit => unit.slice().sort((a, b) => a - b).join(',')).join('|');
    const peers = Array.from({ length: 81 }, (_, cell) => core.peersOf(cell).slice().sort((a, b) => a - b).join(','));
    return `${units}::${peers.join('|')}`;
  }

  function allTemplates() {
    const nextKey = currentCatalogKey();
    if (!catalog || catalogKey !== nextKey) {
      catalog = generateTemplates();
      catalogKey = nextKey;
    }
    return catalog;
  }

  function candidateCells(cand, grid, digit) {
    const cells = new Set();

    for (let cell = 0; cell < 81; cell++) {
      if (grid[cell] === digit || (cand[cell] || []).includes(digit)) cells.add(cell);
    }

    return cells;
  }

  function candidateOnlyCells(cand, digit) {
    const cells = new Set();

    for (let cell = 0; cell < 81; cell++) {
      if ((cand[cell] || []).includes(digit)) cells.add(cell);
    }

    return cells;
  }

  function buildDigitIndex(templates) {
    const index = Array.from({ length: 81 }, () => []);

    for (const template of templates) {
      for (const cell of template.cells) index[cell].push(template.id);
    }

    return index;
  }

  function intersects(template, occupied) {
    return template.cells.some(cell => occupied.has(cell));
  }

  function hasCompatibleTemplates(lists, occupied) {
    const ordered = [...lists].sort((a, b) => a.length - b.length);

    function visit(index, used) {
      if (index === ordered.length) return true;

      for (const template of ordered[index]) {
        if (intersects(template, used)) continue;

        const next = new Set(used);
        for (const cell of template.cells) next.add(cell);
        if (visit(index + 1, next)) return true;
      }

      return false;
    }

    return visit(0, new Set(occupied));
  }

  function universallyExtendable(templatesByDigit, occupied, chosenDigits) {
    const remaining = [1, 2, 3, 4, 5, 6, 7, 8, 9]
      .filter(digit => !chosenDigits.has(digit));

    for (const size of [1, 2, 3, 4]) {
      for (const digits of combinations(remaining, size)) {
        const lists = digits.map(digit => templatesByDigit[digit - 1]);
        if (!lists.every(list => list.length) || !hasCompatibleTemplates(lists, occupied)) {
          return false;
        }
      }
    }

    return true;
  }

  function existsCompatibleSet(templatesByDigit, lists, occupied, chosenDigits) {
    const ordered = [...lists].sort((a, b) => a.length - b.length);

    function visit(index, used) {
      if (index === ordered.length) {
        return universallyExtendable(templatesByDigit, used, chosenDigits);
      }

      for (const template of ordered[index]) {
        if (intersects(template, used)) continue;

        const next = new Set(used);
        for (const cell of template.cells) next.add(cell);
        if (visit(index + 1, next)) return true;
      }

      return false;
    }

    return visit(0, new Set(occupied));
  }

  // The active unit list includes classic units plus enabled variant units.
  // Keep this dynamic because Windoku contributes nine additional non-net
  // sectors, while diagonal variants contribute one each.
  const allSectors = () => Array.from({ length: core.UNITS.length }, (_, index) => index);
  const POM_FISH_NAMES = {
    1: 'Cyclops',
    2: 'X-Wing',
    3: 'SwordFish',
    4: 'JellyFish',
    5: 'StarFish {Squirmbag}',
    6: 'Whale',
    7: 'Leviathan',
    // Larger names are kept as labels only. The bounded UI/search path does
    // not expose these orders yet, so naming them must not widen enumeration.
    8: 'Octupus',
    9: 'Enniafish',
    10: 'WhaleShark',
    11: 'Colossal Squid',
    12: 'Megalodon',
    13: 'Loch Ness Monster',
  };

  function uniqueSorted(values) {
    return [...new Set(values)].sort((a, b) => a - b);
  }

  function setFrom(values) {
    return new Set(values);
  }

  function setUnion(...sets) {
    const out = new Set();
    for (const set of sets) {
      for (const value of set) out.add(value);
    }
    return out;
  }

  function setIntersection(a, b) {
    const out = new Set();
    for (const value of a) if (b.has(value)) out.add(value);
    return out;
  }

  function setDifference(a, b) {
    const out = new Set();
    for (const value of a) if (!b.has(value)) out.add(value);
    return out;
  }

  function setEquals(a, b) {
    if (a.size !== b.size) return false;
    for (const value of a) if (!b.has(value)) return false;
    return true;
  }

  function isSetSubset(subset, set) {
    for (const value of subset) if (!set.has(value)) return false;
    return true;
  }

  function normaliseOmissionFishOptions(options = {}) {
    const minSize = options.minSize || 2;
    const maxSize = options.maxSize || 4;
    const minK = options.minK ?? 0;
    const maxK = options.maxK ?? 0;
    const cleanDigits = (options.digits || [1, 2, 3, 4, 5, 6, 7, 8, 9])
      .filter(digit => Number.isInteger(digit) && digit >= 1 && digit <= 9);
    const cleanBaseSectors = (options.baseSectors || allSectors())
      .filter(sector => Number.isInteger(sector) && sector >= 0 && sector < core.UNITS.length);
    const cleanCoverSectors = (options.coverSectors || allSectors())
      .filter(sector => Number.isInteger(sector) && sector >= 0 && sector < core.UNITS.length);

    return {
      minSize: Math.min(minSize, maxSize),
      maxSize: Math.max(minSize, maxSize),
      minK: Math.min(minK, maxK),
      maxK: Math.max(minK, maxK),
      maxUncoveredCells: Math.max(1, Number(options.maxUncoveredCells ?? 3)),
      digits: new Set(cleanDigits),
      baseSectors: new Set(cleanBaseSectors),
      coverSectors: new Set(cleanCoverSectors),
      basicsEnabled: options.basicsEnabled ?? true,
      frankenEnabled: options.frankenEnabled ?? false,
      mutantEnabled: options.mutantEnabled ?? false,
      earlyTermination: options.earlyTermination ?? true,
      priorityMode: options.priorityMode ?? false,
      enabledTechniques: options.enabledTechniques
        ? new Set(options.enabledTechniques)
        : null,
      maxSearchCombinations: Math.max(1000, Math.min(
        50000,
        Number(options.maxSearchCombinations) || 10000,
      )),
      onProgress: typeof options.onProgress === 'function' ? options.onProgress : null,
    };
  }

  function buildDigitSectorState(cand) {
    const cellsByDigit = Array.from({ length: 9 }, () =>
      Array.from({ length: core.UNITS.length }, () => new Set())
    );
    const activeSectorsByDigit = Array.from({ length: 9 }, () => new Set());

    for (let digit = 1; digit <= 9; digit++) {
      for (let sector = 0; sector < core.UNITS.length; sector++) {
        for (const cell of core.UNITS[sector]) {
          if (!(cand[cell] || []).includes(digit)) continue;
          cellsByDigit[digit - 1][sector].add(cell);
          activeSectorsByDigit[digit - 1].add(sector);
        }
      }
    }

    return { cellsByDigit, activeSectorsByDigit };
  }

  function isBasicRow(sectors) {
    return sectors.every(sector => sector < 9);
  }

  function isBasicCol(sectors) {
    return sectors.every(sector => sector >= 9 && sector < 18);
  }

  function isBasicBox(sectors) {
    // Variant sectors are appended after the 27 classic units.  They are
    // box-like for coverage, but they are not ordinary boxes and must not be
    // classified as a basic box fish.
    return sectors.length > 0 && sectors.every(sector => sector >= 18 && sector < 27);
  }

  function isImpossibleBoxFish(baseSectors, coverSectors) {
    return isBasicBox(baseSectors) && isBasicBox(coverSectors);
  }

  function isFrankenRow(sectors) {
    return sectors.some(sector => sector >= 18) && sectors.every(sector => sector < 9 || sector >= 18);
  }

  function isFrankenCol(sectors) {
    return sectors.some(sector => sector >= 18) && sectors.every(sector => sector >= 9);
  }

  function fishType(baseSectors, coverSectors) {
    const baseBasicRow = isBasicRow(baseSectors);
    const baseBasicCol = isBasicCol(baseSectors);
    const baseBasicBox = isBasicBox(baseSectors);
    const coverBasicRow = isBasicRow(coverSectors);
    const coverBasicCol = isBasicCol(coverSectors);
    const coverBasicBox = isBasicBox(coverSectors);
    const baseFrankenRow = isFrankenRow(baseSectors);
    const baseFrankenCol = isFrankenCol(baseSectors);
    const coverFrankenRow = isFrankenRow(coverSectors);
    const coverFrankenCol = isFrankenCol(coverSectors);

    if (
      (baseBasicRow && coverBasicCol)
      || (baseBasicCol && coverBasicRow)
      || (baseBasicBox && coverBasicRow)
      || (baseBasicBox && coverBasicCol)
      || (baseBasicRow && coverBasicBox)
      || (baseBasicCol && coverBasicBox)
    ) return 0;

    if (
      (baseFrankenRow && coverFrankenCol)
      || (baseFrankenCol && coverFrankenRow)
      || (baseBasicRow && coverFrankenCol)
      || (baseBasicCol && coverFrankenRow)
      || (coverBasicRow && baseFrankenCol)
      || (coverBasicCol && baseFrankenRow)
    ) {
      return 1;
    }

    return 2;
  }

  function baseCombinationAllowed(sectors, options) {
    if (options.mutantEnabled) return true;
    if (options.frankenEnabled) {
      return isBasicRow(sectors)
        || isBasicCol(sectors)
        || isBasicBox(sectors)
        || isFrankenRow(sectors)
        || isFrankenCol(sectors);
    }
    return options.basicsEnabled
      && (isBasicRow(sectors) || isBasicCol(sectors) || isBasicBox(sectors));
  }

  function baseSearchSectors(usableSectors, options) {
    if (options.basicsEnabled && !options.frankenEnabled && !options.mutantEnabled) {
      return [...usableSectors];
    }

    return [...usableSectors];
  }

  function coverSearchSectors(usableSectors, baseSectors, options) {
    if (options.basicsEnabled && !options.frankenEnabled && !options.mutantEnabled) {
      if (isBasicRow(baseSectors)) return usableSectors.filter(sector => sector >= 9);
      if (isBasicCol(baseSectors)) return usableSectors.filter(sector => sector < 9 || sector >= 18);
      if (isBasicBox(baseSectors)) return usableSectors.filter(sector => sector < 18);
    }

    return [...usableSectors];
  }

  function fishTypeAllowed(type, options) {
    if (type === 0) return options.basicsEnabled;
    if (type === 1) return options.frankenEnabled;
    return options.mutantEnabled;
  }

  function fishName(size, k, type) {
    const typeName = type === 1 ? 'Franken ' : type === 2 ? 'Mutant ' : '';
    const finned = k > 0 && size > 1 ? 'Finned ' : '';
    return `${finned}${typeName}${POM_FISH_NAMES[size] || `Fish ${size}`}`;
  }

  function fishMoveTypeForReport(fish) {
    const size = Number(fish?.size);
    const k = Number(fish?.k || 0);
    if (k > 0) return `${size}x${size}+k-fish`;
    return ({ 2: 'x-wing', 3: 'swordfish', 4: 'jellyfish' })[size] || `${size}x${size}-fish`;
  }

  function fishReportEnabled(fish, options) {
    const enabled = options.enabledTechniques;
    return !enabled || enabled.has(fishMoveTypeForReport(fish));
  }

  function saveSectorCells(state, digit, sectors) {
    const rowCells = new Set();
    const colCells = new Set();
    const boxCells = new Set();
    const allUsedCells = new Set();

    for (const sector of sectors) {
      const activeCells = state.cellsByDigit[digit - 1][sector];
      for (const cell of activeCells) {
        allUsedCells.add(cell);
        if (sector < 9) rowCells.add(cell);
        else if (sector < 18) colCells.add(cell);
        else boxCells.add(cell);
      }
    }

    const rowColOverlap = setIntersection(rowCells, colCells);
    const colBoxOverlap = setIntersection(colCells, boxCells);
    const rowBoxOverlap = setIntersection(rowCells, boxCells);
    const rcbOverlap = setIntersection(rowColOverlap, boxCells);
    const sectorOverlaps = new Set();
    for (let i = 0; i < sectors.length; i += 1) {
      const cellsA = state.cellsByDigit[digit - 1][sectors[i]];
      for (let j = i + 1; j < sectors.length; j += 1) {
        for (const cell of setIntersection(cellsA, state.cellsByDigit[digit - 1][sectors[j]])) {
          sectorOverlaps.add(cell);
        }
      }
    }

    return {
      allUsedCells,
      rcbOverlap,
      // Keep the classic R/C/B fields for existing fin logic, while exposing
      // intersections between any active sectors (including diagonal and
      // Windoku units) as endo-fish intersections.
      baseIntersections: setUnion(
        rcbOverlap,
        rowBoxOverlap,
        rowColOverlap,
        colBoxOverlap,
        sectorOverlaps,
      ),
      twoCoverIntersections: setUnion(rowBoxOverlap, rowColOverlap, colBoxOverlap, sectorOverlaps),
    };
  }

  function sectorCellCountsInRange(state, digit, sectors, size) {
    return sectors.every(sector => state.cellsByDigit[digit - 1][sector].size <= size + 4);
  }

  function noDuplicateCellSectors(state, digit, sectors) {
    for (let i = 0; i < sectors.length; i++) {
      const cellsA = state.cellsByDigit[digit - 1][sectors[i]];
      for (let j = i + 1; j < sectors.length; j++) {
        const cellsB = state.cellsByDigit[digit - 1][sectors[j]];
        if (setEquals(cellsA, cellsB)) return false;
      }
    }

    return true;
  }

  function noCellsForCover(state, digit, allBaseCells, sectors) {
    return sectors.every(sector =>
      setIntersection(state.cellsByDigit[digit - 1][sector], allBaseCells).size > 0
    );
  }

  function noDuplicateCellCovers(state, digit, allBaseCells, sectors) {
    for (let i = 0; i < sectors.length; i++) {
      const cellsA = state.cellsByDigit[digit - 1][sectors[i]];
      const checkA = setIntersection(cellsA, allBaseCells);

      for (let j = i + 1; j < sectors.length; j++) {
        const cellsB = state.cellsByDigit[digit - 1][sectors[j]];
        const checkB = setIntersection(cellsB, allBaseCells);
        if (isSetSubset(checkB, checkA) || isSetSubset(checkA, checkB) || setEquals(cellsA, cellsB)) {
          return false;
        }
      }
    }

    return true;
  }

  function peerCandidateCellsForAll(cand, digit, sourceCells) {
    const sources = [...sourceCells];
    const out = new Set();
    if (!sources.length) return out;

    for (let cell = 0; cell < 81; cell++) {
      if (!(cand[cell] || []).includes(digit)) continue;
      if (sources.every(source => core.peersOf(source).includes(cell))) out.add(cell);
    }

    return out;
  }

  function activeCandidateEliminations(cand, digit, cells) {
    return uniqueSorted([...cells].filter(cell => (cand[cell] || []).includes(digit)));
  }

  // An endo-fin restriction is a sector relation, not merely a generic peer
  // relation.  Keep the containing sectors alongside each affected cell so
  // the proof can name the actual row/column/box (or enabled variant unit).
  function endoFinPeerSectors(endoFins, cells) {
    const fins = uniqueSorted([...endoFins]);
    if (!fins.length) return [];
    return uniqueSorted(cells).map(cell => ({
      cell,
      sectors: core.UNITS
        .map((unit, sector) => ({ unit, sector }))
        .filter(({ unit }) => fins.every(fin => unit.includes(fin)) && unit.includes(cell))
        .map(({ sector }) => sector),
    })).filter(item => item.sectors.length);
  }

  function omissionFishEliminations(cand, digit, size, coverSize, baseSaved, coverSaved) {
    const extraCoverCount = coverSize - size;
    const coverMinusBase = setDifference(coverSaved.allUsedCells, baseSaved.allUsedCells);
    const twoCovers = coverSaved.twoCoverIntersections;
    const threeCovers = coverSaved.rcbOverlap;
    const parts = [];
    let endoFins = new Set();
    let overcovered = twoCovers;

    if (baseSaved.baseIntersections.size) {
      const coverBaseOverlap = setIntersection(twoCovers, baseSaved.baseIntersections);
      const baseOverlapFullyCovered = setEquals(coverBaseOverlap, baseSaved.baseIntersections);
      const baseOverlapNotCovered = setDifference(baseSaved.baseIntersections, coverBaseOverlap);
      const endoFinPeers = peerCandidateCellsForAll(cand, digit, baseOverlapNotCovered);
      const twoCoversOutsideBaseIntersections = setDifference(twoCovers, baseSaved.baseIntersections);

      endoFins = baseOverlapNotCovered;
      overcovered = twoCoversOutsideBaseIntersections;

      const restricted = cells =>
        baseOverlapFullyCovered ? cells : setIntersection(endoFinPeers, cells);

      if (size === coverSize) {
        parts.push(restricted(coverMinusBase));
        parts.push(restricted(setDifference(twoCoversOutsideBaseIntersections, coverMinusBase)));
        parts.push(restricted(setDifference(threeCovers, coverMinusBase)));
      }

      if (extraCoverCount === 1) {
        parts.push(restricted(setDifference(twoCoversOutsideBaseIntersections, baseSaved.allUsedCells)));
        parts.push(restricted(setDifference(threeCovers, coverMinusBase)));
      }

      if (extraCoverCount === 2) {
        parts.push(restricted(setDifference(threeCovers, baseSaved.allUsedCells)));
      }
    } else {
      const twoCoverElims = setDifference(twoCovers, coverMinusBase);
      const triCoverElims = setDifference(threeCovers, coverMinusBase);

      if (size === coverSize) {
        parts.push(coverMinusBase);
        parts.push(twoCoverElims);
        parts.push(triCoverElims);
      }

      if (extraCoverCount === 1) {
        parts.push(setDifference(twoCovers, baseSaved.allUsedCells));
        parts.push(triCoverElims);
      }

      if (extraCoverCount === 2) {
        parts.push(setDifference(threeCovers, baseSaved.allUsedCells));
      }
    }

    const cells = activeCandidateEliminations(cand, digit, setUnion(...parts));
    const endoFinPeerSectorDetails = endoFinPeerSectors(endoFins, cells);

    return {
      cells,
      baseIntersections: uniqueSorted([...baseSaved.baseIntersections]),
      peersOfBaseIntersection: uniqueSorted([
        ...peerCandidateCellsForAll(cand, digit, baseSaved.baseIntersections),
      ]),
      overcovered: uniqueSorted(overcovered),
      triCovered: uniqueSorted(threeCovers),
      endoFins: uniqueSorted(endoFins),
      endoFinPeerSectors: endoFinPeerSectorDetails,
    };
  }

  // Replace a disjoint group of bases with a second partition of exactly
  // the same live seats. Both sets of house equations remain in the proof.
  function alternateFishPartitions(digitSectors, bases, options) {
    const partitions = [];
    const enabled = new Set([...options.baseSectors, ...options.coverSectors]);
    for (const [start, end] of [[0, 9], [9, 18], [18, 27]]) {
      const source = bases.filter(sector => sector >= start && sector < end);
      if (source.length < 2) continue;
      const footprint = setUnion(...source.map(sector => digitSectors[sector]));
      for (const [lo, hi] of [[0, 9], [9, 18], [18, 27]]) {
        if (lo === start) continue;
        const eligible = [...enabled].filter(sector => sector >= lo && sector < hi
          && !bases.includes(sector) && digitSectors[sector].size
          && isSetSubset(digitSectors[sector], footprint));
        const allowed = setUnion(...eligible.map(sector => digitSectors[sector]));
        const primary = source.filter(sector => isSetSubset(digitSectors[sector], allowed));
        if (primary.length < 2 || new Set(primary).size !== primary.length) continue;
        const primarySeats = setUnion(...primary.map(sector => digitSectors[sector]));
        const alternate = eligible.filter(sector => isSetSubset(digitSectors[sector], primarySeats));
        if (alternate.length === primary.length
          && setEquals(primarySeats, setUnion(...alternate.map(sector => digitSectors[sector])))) {
          partitions.push({ primary, alternate });
        }
      }
    }
    return partitions;
  }

  function jointFishCoverProof(digit, target, state, bases, covers, partition) {
    const digitSectors = state.cellsByDigit[digit - 1];
    const sectors = uniqueSorted([...bases, ...covers, ...partition.alternate]);
    // t is the target's binary indicator. Track seats bounded by 1−t
    // and seats bounded below by t. The candidate grid stays intact.
    const blocked = new Set();
    const reserved = new Set();
    const steps = [];
    const reserve = cell => {
      reserved.add(cell);
      for (const peer of core.peersOf(cell)) blocked.add(peer);
    };
    reserve(target);
    let changed = true;
    while (changed) {
      changed = false;
      for (const sector of sectors) {
        const present = [...digitSectors[sector]].filter(cell => !blocked.has(cell));
        if (!present.length) return { target, partition, steps, emptySector: sector };
        if (present.length === 1 && !reserved.has(present[0])) {
          steps.push({ sector, cell: present[0] });
          reserve(present[0]);
          changed = true;
        }
        // Subtract equal house demands when one live footprint is contained
        // in the other. Every remaining term in the larger house is zero.
        for (const cover of sectors) {
          if (sector === cover || !present.every(cell => digitSectors[cover].has(cell))) continue;
          const removed = [...digitSectors[cover]].filter(cell => !blocked.has(cell) && !present.includes(cell));
          if (!removed.length) continue;
          steps.push({ sector, cover, seats: present, removed });
          for (const cell of removed) blocked.add(cell);
          changed = true;
        }
      }
    }
    const seats = digitSectors.map(house => [...house].filter(cell => !blocked.has(cell)));
    const unresolved = sectors.filter(sector => !seats[sector].some(cell => reserved.has(cell)));
    // Row reduction over GF(2) proves inconsistency of the exact-one
    // equations without enumerating candidate placements.
    const basis = new Map();
    const equations = unresolved.map(sector => ({ sector, cells: seats[sector] }));
    for (const [index, equation] of equations.entries()) {
      let mask = equation.cells.reduce((bits, cell) => bits | (1n << BigInt(cell)), 0n);
      let rhs = 1;
      let used = 1n << BigInt(index);
      while (mask) {
        const pivot = mask & -mask;
        const existing = basis.get(pivot);
        if (!existing) {
          basis.set(pivot, { mask, rhs, used });
          break;
        }
        mask ^= existing.mask;
        rhs ^= existing.rhs;
        used ^= existing.used;
      }
      if (!mask && rhs) return { target, partition, steps,
        parity: equations.filter((_, i) => used & (1n << BigInt(i))) };
    }
    return null;
  }

  function processOmissionFishCover(cand, state, digit, size, baseSectors, baseSaved, coverSectors, triggerCells, options, partitions) {
    if (isImpossibleBoxFish(baseSectors, coverSectors)) return null;

    const coverSaved = saveSectorCells(state, digit, coverSectors);
    const uncoveredBase = setDifference(baseSaved.allUsedCells, coverSaved.allUsedCells);
    // A complete fish requires every base candidate to be covered, except
    // for a verified base-sector intersection.  That uncovered intersection
    // is precisely the endo-fin; rejecting it here suppresses valid mixed
    //  n x n  endo-fish reports before their peer restriction is checked.
    if (uncoveredBase.size && !isSetSubset(uncoveredBase, baseSaved.baseIntersections)) return null;

    const coverSize = coverSectors.length;
    const type = fishType(baseSectors, coverSectors);
    if (!fishTypeAllowed(type, options)) return null;
    const details = omissionFishEliminations(cand, digit, size, coverSize, baseSaved, coverSaved);
    const jointCoverProofs = partitions.length ? [...triggerCells]
      .filter(cell => !details.cells.includes(cell) && (cand[cell] || []).includes(digit))
      .flatMap(cell => partitions.map(partition =>
        jointFishCoverProof(digit, cell, state, baseSectors, coverSectors, partition)))
      .filter(Boolean) : [];
    const cells = uniqueSorted([...details.cells, ...jointCoverProofs.map(proof => proof.target)]);
    if (!cells.length) return null;

    const baseCells = setUnion(...baseSectors.map(sector => setFrom(core.UNITS[sector])));
    const coverCells = setUnion(...coverSectors.map(sector => setFrom(core.UNITS[sector])));

    return {
      name: fishName(size, coverSize - size, type),
      category: type === 0 ? 'Basic' : type === 1 ? 'Franken' : 'Mutant',
      digit,
      size,
      coverSize,
      k: coverSize - size,
      baseSectors: uniqueSorted(baseSectors),
      coverSectors: uniqueSorted(coverSectors),
      baseSectorMultiset: baseSectors.slice().sort((a, b) => a - b),
      coverSectorMultiset: coverSectors.slice().sort((a, b) => a - b),
      cells, ...(jointCoverProofs.length ? { jointCoverProofs } : {}),
      fishCells: uniqueSorted([
        ...setIntersection(baseSaved.allUsedCells, coverSaved.allUsedCells),
      ]),
      baseIntersections: details.baseIntersections,
      peersOfBaseIntersection: details.peersOfBaseIntersection,
      triggerCells: uniqueSorted(setIntersection(triggerCells, coverSaved.allUsedCells)),
      overcovered: details.overcovered,
      triCovered: details.triCovered,
      endoFins: details.endoFins,
      endoFinPeerSectors: details.endoFinPeerSectors,
      vertices: uniqueSorted([...setIntersection(baseCells, coverCells)]),
    };
  }

  function filterOmissionFishBaseCombinations(state, digit, usableSectors, size, triggerCells, options) {
    const out = [];

    for (const sectors of boundedCombinations(
      usableSectors,
      size,
      options.maxSearchCombinations,
      count => options.onProgress?.({ stage: 'fish', digit, size, baseCombinations: count }),
    )) {
      if (!baseCombinationAllowed(sectors, options)) continue;

      const baseSaved = saveSectorCells(state, digit, sectors);
      const baseTrigger = setIntersection(triggerCells, baseSaved.baseIntersections);
      if (isSetSubset(triggerCells, baseSaved.allUsedCells) && !baseTrigger.size) continue;
      if (!sectorCellCountsInRange(state, digit, sectors, size)) continue;
      if (options.earlyTermination && !noDuplicateCellSectors(state, digit, sectors)) continue;

      out.push(sectors);
    }

    return out;
  }

  function visitOmissionFishCoverCombinations(state, digit, usableSectors, baseSectors, baseSaved, coverSize, triggerCells, options, onCover, partition = null) {
    const baseSet = setFrom(baseSectors);
    const k = coverSize - baseSectors.length;
    const digitSectors = state.cellsByDigit[digit - 1];
    const candidates = usableSectors.filter(sector => {
      if (baseSet.has(sector)) return false;
      const cells = digitSectors[sector];
      return setIntersection(cells, baseSaved.allUsedCells).size > 0
        || ((!options.earlyTermination || partition) && setIntersection(cells, triggerCells).size > 0);
    });
    const suffixCoverage = Array.from({ length: candidates.length + 1 }, () => new Uint8Array(81));
    for (let i = candidates.length - 1; i >= 0; i--) {
      suffixCoverage[i].set(suffixCoverage[i + 1]);
      for (const cell of digitSectors[candidates[i]]) suffixCoverage[i][cell]++;
    }
    const triggerCount = new Uint8Array(81);
    const triggers = [...triggerCells];
    const requiredCells = [...baseSaved.allUsedCells].filter(cell => !baseSaved.baseIntersections.has(cell));
    let visited = 0;
    let stop = false;

    // Build covers around the still-uncovered base cells instead of testing every
    // sector combination. This is the omission index's main performance path.
    const canCoverRemaining = (start, covered) => {
      for (const cell of requiredCells) {
        if (covered.has(cell)) continue;
        // An uncovered base intersection is the allowed endo-fin; it is
        // intentionally not required to be covered by a cover sector.
        if (!suffixCoverage[start][cell]) return false;
      }
      return true;
    };

    const duplicateWithChosen = (sector, chosen) => {
      const cells = state.cellsByDigit[digit - 1][sector];
      const check = setIntersection(cells, baseSaved.allUsedCells);
      for (const chosenSector of chosen) {
        const chosenCells = state.cellsByDigit[digit - 1][chosenSector];
        const chosenCheck = setIntersection(chosenCells, baseSaved.allUsedCells);
        if (
          isSetSubset(check, chosenCheck)
          || isSetSubset(chosenCheck, check)
          || setEquals(cells, chosenCells)
        ) return true;
      }
      return false;
    };

    const visit = (start, chosen, covered, hasTrigger) => {
      if (stop) return;
      visited += 1;
      if (visited % 2048 === 0) {
        options.onProgress?.({ stage: 'fish', digit, coverSearchNodes: visited });
      }
      const remaining = coverSize - chosen.length;
      if (!partition && !triggers.some(cell =>
        triggerCount[cell] + Math.min(remaining, suffixCoverage[start][cell]) >= k + 1)) return;
      if (remaining === 0) {
        const uncoveredBase = setDifference(baseSaved.allUsedCells, covered);
        if ((uncoveredBase.size && !isSetSubset(uncoveredBase, baseSaved.baseIntersections)) || !hasTrigger) return;
        if (!fishTypeAllowed(fishType(baseSectors, chosen), options)) return;
        stop = onCover([...chosen]) === true;
        return;
      }

      if (candidates.length - start < remaining
        || !canCoverRemaining(start, covered)) return;

      const lastStart = candidates.length - remaining;
      for (let index = start; index <= lastStart; index++) {
        if (stop) return;
        const sector = candidates[index];
        if (!partition && options.earlyTermination
          && duplicateWithChosen(sector, chosen)) continue;

        const cells = state.cellsByDigit[digit - 1][sector];
        const nextCovered = setUnion(covered, cells);
        chosen.push(sector);
        for (const cell of cells) triggerCount[cell]++;
        visit(
          index + 1,
          chosen,
          nextCovered,
          hasTrigger || setIntersection(cells, triggerCells).size > 0,
        );
        for (const cell of cells) triggerCount[cell]--;
        chosen.pop();
      }
    };

    visit(0, [], new Set(), false);
    return stop;
  }

  // Almost Fish uses the same sector geometry as a fish, but deliberately
  // leaves one base candidate outside the selected cover. That one candidate
  // is the cell side of the AF XOR; requiring full coverage here would reduce
  // the search to ordinary fish only.
  function filterAlmostFishCoverCombinations(state, digit, usableSectors, baseSectors, baseSaved, coverSize, options) {
    const maxUncovered = Math.max(1, Number(options.maxUncoveredCells ?? 3));
    const baseSet = setFrom(baseSectors);
    const candidates = usableSectors.filter(sector => {
      if (baseSet.has(sector)) return false;
      return setIntersection(state.cellsByDigit[digit - 1][sector], baseSaved.allUsedCells).size > 0;
    });
    const out = [];

    // AF cover selection is deliberately evaluated from the candidate
    // geometry itself. The ordinary omission search's recursive trigger
    // pruning can discard the uncovered cell that AF is supposed to expose.
    for (const chosen of boundedCombinations(
      candidates,
      coverSize,
      options.maxSearchCombinations,
    )) {
      if (!fishTypeAllowed(fishType(baseSectors, chosen), options)) continue;
      const covered = setUnion(...chosen.map(sector => state.cellsByDigit[digit - 1][sector]));
      const missing = setDifference(baseSaved.allUsedCells, covered);
      if (!missing.size || missing.size > maxUncovered) continue;
      if (chosen.some((sector, index) => {
        const cells = state.cellsByDigit[digit - 1][sector];
        const check = setIntersection(cells, baseSaved.allUsedCells);
        return chosen.slice(0, index).some(previous => {
          const previousCells = state.cellsByDigit[digit - 1][previous];
          const previousCheck = setIntersection(previousCells, baseSaved.allUsedCells);
          return isSetSubset(check, previousCheck)
            || isSetSubset(previousCheck, check)
            || setEquals(cells, previousCells);
        });
      })) continue;
      out.push([...chosen]);
    }
    return out;
  }

  function overConfinedOuterFish(cand, grid, digit, target, rows, cols, supports = []) {
    for (const [demand, lines] of [[rows, cols], [cols, rows]]) {
      const footprint = sector => core.UNITS[sector]
        .filter(cell => grid[cell] === digit || (!grid[cell] && cand[cell]?.includes(digit)));
      const lineType = cell => lines[0] < 9 ? core.Rx[cell] : 9 + core.Cy[cell];
      const demandType = cell => demand[0] < 9 ? core.Rx[cell] : 9 + core.Cy[cell];
      const occupiedLines = uniqueSorted(supports.filter(s => s.sector < 18).map(s => lineType(s.cell)));
      const fullLines = uniqueSorted([...lines, ...occupiedLines]);
      const addedBases = uniqueSorted(supports.filter(s => s.sector >= 18).map(s => s.sector));
      const lineSeats = new Set(fullLines.flatMap(footprint));
      let boxes = allSectors().slice(18, 27).filter(sector => {
        const cells = footprint(sector);
        return cells.length && cells.every(cell => lineSeats.has(cell));
      });
      // Keep complete lines and complete boxes in the common footprint.
      let alternateLines = [];
      while (boxes.length) {
        const boxSeats = new Set(boxes.flatMap(footprint));
        alternateLines = fullLines.filter(line => footprint(line).every(cell => boxSeats.has(cell)));
        const alternateSeats = new Set(alternateLines.flatMap(footprint));
        const remaining = boxes.filter(box => footprint(box).every(cell => alternateSeats.has(cell)));
        if (remaining.length === boxes.length) break;
        boxes = remaining;
      }
      if (!boxes.length || boxes.length !== alternateLines.length) continue;
      const targetLine = demand[0] < 9 ? core.Rx[target] : 9 + core.Cy[target];
      const supportLines = uniqueSorted(supports.map(s => demandType(s.cell)));
      const covers = uniqueSorted([...demand, targetLine, ...supportLines]);
      const coverCells = new Set(covers.flatMap(sector => core.UNITS[sector]));
      if (![...lineSeats].every(cell => coverCells.has(cell))) continue;
      if (!addedBases.every(sector => footprint(sector).every(cell => coverCells.has(cell)))) continue;
      return { commonLines: fullLines.filter(line => !alternateLines.includes(line)), alternateLines, boxes,
        covers, addedBases, supportLines, baseCount: fullLines.length + addedBases.length };
    }
    return null;
  }

  // At full capacity every row and column in the footprint sums to one.
  // A second partition of the same seats gives additional box equations.
  // Find a short sum with an even left side and an odd right side.
  function overConfinedParity(seats, sectors, cells) {
    const equations = sectors.map(sector => ({
      sector, cells: cells.filter(cell => seats[sector].includes(cell)),
    }));
    const counts = new Int8Array(81);
    const terms = [];
    function combine(start, left) {
      if (!left) return cells.every(cell => counts[cell] % 2 === 0);
      for (let i = start; i <= equations.length - left; i++) {
        const equation = equations[i];
        terms.push(equation);
        for (const cell of equation.cells) counts[cell]++;
        if (combine(i + 1, left - 1)) return true;
        for (const cell of equation.cells) counts[cell]--;
        terms.pop();
      }
      return false;
    }
    for (const count of [3, 5]) {
      if (combine(0, count)) return terms;
    }
    return null;
  }

  function findOverConfinedPartition(digit, target, opts, liveSeats, supports, seats) {
    if (supports.length !== 1 || supports[0].sector < 18 || opts.minK > 0 || opts.maxK < 0) return null;
    const { cell: support, sector: supportBox } = supports[0];
    const visited = new Set();
    for (let start = 0; start < 9; start++) {
      if (visited.has(start) || !seats[start].length) continue;
      const component = [start];
      visited.add(start);
      for (const sector of component) {
        for (const cell of seats[sector]) {
          const other = sector < 9 ? 9 + core.Cy[cell] : core.Rx[cell];
          if (!visited.has(other)) {
            visited.add(other);
            component.push(other);
          }
        }
      }
      const rows = component.filter(sector => sector < 9).sort((a, b) => a - b);
      const cols = component.filter(sector => sector >= 9).sort((a, b) => a - b);
      if (rows.length !== cols.length || rows.length < 3 || rows.length > 6) continue;
      const cells = rows.flatMap(sector => seats[sector]);
      const cellSet = new Set(cells);
      if (cols.some(sector => !seats[sector].length
        || seats[sector].some(cell => !cellSet.has(cell)))) continue;
      for (const [bases, covers] of [[rows, cols], [cols, rows]]) {
        const boxSectors = uniqueSorted(cells.map(cell => 18 + core.Bxy[cell]));
        if (boxSectors.length !== bases.length) continue;
        const baseSeats = new Set(bases.flatMap(sector => liveSeats[sector]));
        const boxSeats = setUnion(...boxSectors.map(sector => new Set(liveSeats[sector])));
        if (!setEquals(baseSeats, boxSeats)) continue;
        const lineOf = cell => bases[0] < 9 ? core.Rx[cell] : 9 + core.Cy[cell];
        const coverOf = cell => bases[0] < 9 ? 9 + core.Cy[cell] : core.Rx[cell];
        const supportLine = lineOf(support);
        const fullCovers = uniqueSorted([...covers, coverOf(support), coverOf(target)]);
        const extraBases = [supportBox, supportLine];
        const size = bases.length + extraBases.length;
        if (fullCovers.length !== size || size < opts.minSize || size > opts.maxSize) continue;
        if (extraBases.some(sector => bases.includes(sector) || boxSectors.includes(sector))) continue;
        if (![...bases, ...boxSectors, ...extraBases].every(sector => opts.baseSectors.has(sector))
          || !fullCovers.every(sector => opts.coverSectors.has(sector))) continue;
        if (![...baseSeats, ...extraBases.flatMap(sector => liveSeats[sector])]
          .every(cell => fullCovers.includes(coverOf(cell)))) continue;
        const type = fishType([...bases, ...extraBases], fullCovers);
        if (!fishTypeAllowed(type, opts)) continue;
        const equations = seats.slice();
        for (const sector of boxSectors) equations[sector] = cells.filter(cell => core.UNITS[sector].includes(cell));
        const parity = overConfinedParity(equations, [...bases, ...covers, ...boxSectors], cells);
        if (!parity) continue;
        return {
          name: 'Over-confined Fish', category: type === 1 ? 'Franken' : 'Mutant',
          digit, size, coverSize: size, k: 0, baseSectors: [...bases, ...extraBases],
          coverSectors: fullCovers, fishCells: cells, vertices: cells,
          outerFish: { commonLines: [], alternateLines: bases, boxes: boxSectors,
            addedBases: extraBases, covers: fullCovers },
          capacityProof: { bases, covers, supportBox, supportLine, parity },
          supports, cells: [target], proofTarget: target, reason: 'over-confined-fish',
        };
      }
    }
    return null;
  }

  // A closed degree-two row/column component has exactly two matchings:
  // alternating edges around the cycle. Keep the box constraints on those
  // very same edges and look for a box conflict in each matching.
  function findOverConfinedFish(cand, grid, digit, triggerCells, opts) {
    const reports = [];
    const seen = new Set();
    const boxOf = cell => 18 + core.Bxy[cell];
    const liveSeats = core.UNITS.map(house => house.some(cell => grid[cell] === digit) ? []
      : house.filter(cell => !grid[cell] && cand[cell]?.includes(digit)));
    const kEnabled = k => k >= opts.minK && k <= opts.maxK;
    for (const target of triggerCells) {
      const excluded = new Set([target, ...core.peersOf(target)]);
      // A house with one seat outside the target's peers gives seat ≥ t.
      // One bounded layer is enough to remove that seat's peers from the
      // internal footprint, with the source house recorded in the proof.
      const supportByCell = new Map();
      for (const sector of [...opts.baseSectors].sort((a, b) => Number(b >= 18) - Number(a >= 18))) {
        const original = liveSeats[sector];
        if (original.length < 2 || original.includes(target)) continue;
        const outside = original.filter(cell => !excluded.has(cell));
        if (outside.length === 1 && !supportByCell.has(outside[0])) {
          supportByCell.set(outside[0], { sector, cell: outside[0] });
        }
      }
      const firstReport = reports.length;
      for (const supports of [[], [...supportByCell.values()]]) {
        if (supports.length && ((opts.earlyTermination && reports.length > firstReport)
          || supports.some(({ cell }) => supports.some(other => core.peersOf(cell).includes(other.cell))))) break;
        const masked = new Set([...excluded, ...supports.flatMap(({ cell }) => [cell, ...core.peersOf(cell)])]);
        const seats = core.UNITS.slice(0, 18).map((house, sector) =>
          house.includes(target) || supports.some(({ cell }) => house.includes(cell)) ? []
            : liveSeats[sector].filter(cell => !masked.has(cell)));
        const visited = new Set();
        for (let start = 0; start < 9; start++) {
          if (visited.has(start) || seats[start].length !== 2) continue;
          const cycle = [];
          let unit = start;
          let previous = -1;
          while (!visited.has(unit) && seats[unit].length === 2) {
            visited.add(unit);
            const next = seats[unit].find(cell => cell !== previous);
            cycle.push(next);
            unit = unit < 9 ? 9 + core.Cy[next] : core.Rx[next];
            previous = next;
          }
          if (unit !== start) continue;
          const size = cycle.length / 2;
          if (size < opts.minSize || size > opts.maxSize) continue;
          const rows = uniqueSorted(cycle.map(cell => core.Rx[cell]));
          const cols = uniqueSorted(cycle.map(cell => 9 + core.Cy[cell]));
          const boxConflicts = [0, 1].map(parity => {
            const firstByBox = new Map();
            const conflicts = [];
            for (let index = parity; index < cycle.length; index += 2) {
              const cell = cycle[index];
              const box = boxOf(cell);
              if (!opts.coverSectors.has(box)) continue;
              if (firstByBox.has(box)) conflicts.push({ box, cells: [firstByBox.get(box), cell] });
              else firstByBox.set(box, cell);
            }
            return conflicts;
          });
          if (boxConflicts.some(conflicts => !conflicts.length)) continue;
          const boxes = uniqueSorted(boxConflicts.flat().map(conflict => conflict.box));
          const orientation = [[rows, cols], [cols, rows]].find(([base, cover]) =>
            base.every(sector => opts.baseSectors.has(sector))
            && cover.every(sector => opts.coverSectors.has(sector)));
          if (!orientation) continue;
          const [baseSectors, coverSectors] = orientation;
          const type = fishType(baseSectors, [...coverSectors, ...boxes]);
          if (!fishTypeAllowed(type, opts)) continue;
          const outer = overConfinedOuterFish(cand, grid, digit, target, rows, cols, supports);
          if (supports.length && !outer) continue;
          const outerK = outer ? outer.covers.length - outer.baseCount : 0;
          if (!kEnabled(outerK) && !kEnabled(0)) continue;
          const outerFish = outer && kEnabled(outerK) ? outer : null;
          const links = [];
          if (outerFish) {
            // Prefer a box base when the equivalent row/box subtraction
            // gives the same target on the opposite side of the intersection.
            const orderedBases = [...opts.baseSectors].sort((a, b) => Number(b >= 18) - Number(a >= 18));
            for (const base of orderedBases) {
              const baseSeats = liveSeats[base];
              if (!baseSeats.includes(target)) continue;
              for (const cover of opts.coverSectors) {
                if (outerFish.covers.includes(cover)
                  || [...outerFish.commonLines, ...outerFish.alternateLines, ...outerFish.boxes].includes(base)) continue;
                const coverSeats = liveSeats[cover];
                if (baseSeats.length !== coverSeats.length || coverSeats.includes(target)) continue;
                const shared = baseSeats.filter(cell => coverSeats.includes(cell));
                if (!shared.length || shared.length !== baseSeats.length - 1) continue;
                const other = coverSeats.find(cell => !shared.includes(cell));
                if (!triggerCells.has(other) || (opts.earlyTermination && links.some(link => link.other === other))) continue;
                links.push({ base, cover, shared, other });
              }
            }
          }
          const outerBase = outer ? [...outer.commonLines, ...outer.alternateLines, ...(outer.addedBases || [])] : [];
          const key = JSON.stringify([target, baseSectors, coverSectors, uniqueSorted(cycle),
            outerBase, outer?.boxes, outer?.covers, supports, links]);
          if (seen.has(key)) continue;
          seen.add(key);
          reports.push({
            name: 'Over-confined Fish',
            category: type === 1 ? 'Franken' : 'Mutant',
            digit, size, coverSize: outerFish ? outerFish.covers.length : size,
            k: outerFish ? outerK : 0, baseSectors, coverSectors,
            boxConflicts, cycle, fishCells: cycle, vertices: cycle,
            outerFish: outer, supports,
            linkedTargets: links,
            cells: uniqueSorted([target, ...links.map(link => link.other)]),
            proofTarget: target, reason: 'over-confined-fish',
          });
          if (opts.earlyTermination) break;
        }
        if (supports.length && (!opts.earlyTermination || reports.length === firstReport)) {
          const partition = findOverConfinedPartition(digit, target, opts, liveSeats, supports, seats);
          if (partition) reports.push(partition);
        }
        if (!supportByCell.size) break;
      }
    }
    return reports;
  }

  function findOmissionFishPass(cand, templatesByDigit, digitTemplates, omissionsByDigit, reports, options = {}) {
    const mode = options.searchMode === 'confined' ? 'confined' : null;
    const modeOptions = mode ? {
      ...options,
      includeOverConfined: true,
      maxK: Math.min(options.maxK ?? 0, 2),
    } : options;
    if (modeOptions.minK > modeOptions.maxK) return false;
    const opts = normaliseOmissionFishOptions(modeOptions);
    if (!(opts.basicsEnabled || opts.frankenEnabled || opts.mutantEnabled)) return false;

    const state = buildDigitSectorState(cand);
    const extendedReports = [];
    const seenReports = new Set(reports.map(report =>
      `${report.digit}:${report.baseSectors.join(',')}/${report.coverSectors.join(',')}:${report.cells.join(',')}`
    ));

    for (let digit = 1; digit <= 9; digit++) {
      if (!opts.digits.has(digit)) continue;

      // The Fish engine is omission-driven. Template omissions are the
      // markers that constrain the base and cover sectors; without them no
      // Fish search is entered.
      const triggerCells = omissionsByDigit[digit - 1];
      if (!triggerCells || !triggerCells.size) continue;
      const includeOverConfined = modeOptions.includeOverConfined === true && templatesByDigit[digit - 1]?.length;

      const activeSectors = state.activeSectorsByDigit[digit - 1];
      const available = sector => activeSectors.has(sector)
        && !core.UNITS[sector].some(cell => options.grid?.[cell] === digit);
      const usableBaseSectors = baseSearchSectors(
        allSectors().filter(sector => available(sector) && opts.baseSectors.has(sector)),
        opts,
      );
      const usableCoverSectors = allSectors().filter(sector =>
        available(sector) && opts.coverSectors.has(sector)
      );

      const maxBaseSize = Math.min(opts.maxSize, 13);
      for (let size = opts.minSize; size <= maxBaseSize; size++) {
        const requestedCoverSize = Math.min(size + opts.maxK, 14);
        if (size + opts.minK > requestedCoverSize) continue;
        opts.onProgress?.({ stage: 'fish', digit, size });
        const baseCombinations = filterOmissionFishBaseCombinations(
          state,
          digit,
          usableBaseSectors,
          size,
          triggerCells,
          opts,
        );

        for (const baseSectors of baseCombinations) {
          const baseSaved = saveSectorCells(state, digit, baseSectors);
          const partitions = includeOverConfined
            ? alternateFishPartitions(state.cellsByDigit[digit - 1], baseSectors, opts) : [];
          // A base intersection is a valid endo-fin location.  Do not reject
          // the fish before omissionFishEliminations can verify that the
          // intersection is the actual fin and restrict its peers.
          const coverSectorsForBase = coverSearchSectors(usableCoverSectors, baseSectors, opts);
          const maxCoverSize = Math.min(requestedCoverSize,
            coverSectorsForBase.filter(sector => !baseSectors.includes(sector)).length);

          let stopCoverExpansion = false;
          for (
            let coverSize = size + opts.minK;
            coverSize <= maxCoverSize && !stopCoverExpansion;
            coverSize++
          ) {
            visitOmissionFishCoverCombinations(
              state,
              digit,
              coverSectorsForBase,
              baseSectors,
              baseSaved,
              coverSize,
              triggerCells,
              opts,
              coverSectors => {
              const match = processOmissionFishCover(
                cand,
                state,
                digit,
                size,
                baseSectors,
                baseSaved,
                coverSectors,
                triggerCells,
                opts,
                partitions,
              );
              if (!match) return false;
              if (mode === 'confined' && !match.jointCoverProofs?.length) return false;

              const cells = match.cells.filter(cell => (cand[cell] || []).includes(digit)
                && triggerCells.has(cell));
              if (!cells.length) return false;

              const key = `${digit}:${match.baseSectorMultiset.join(',')}/${match.coverSectorMultiset.join(',')}:${cells.join(',')}`;
              if (seenReports.has(key)) return false;
              seenReports.add(key);

              const extended = match.jointCoverProofs || [];
              const jointTargets = new Set(extended.map(proof => proof.target));
              const ordinaryCells = cells.filter(cell => !jointTargets.has(cell));
              const result = {
                ...match,
                name: mode === 'confined' ? `Over-confined ${match.name}` : match.name,
                cells: uniqueSorted(cells),
                reason: 'template-omission-fish',
              };
              if (extended.length) extendedReports.push(mode === 'confined'
                ? { ...result, cells: result.cells.filter(cell => jointTargets.has(cell)) }
                : result);
              if (ordinaryCells.length && mode !== 'confined') {
                const { jointCoverProofs, ...ordinary } = result;
                reports.push({ ...ordinary, cells: uniqueSorted(ordinaryCells) });
              }

              if ((mode === 'confined' ? extended.length : ordinaryCells.length)
                && opts.earlyTermination && fishReportEnabled(match, opts)) {
                stopCoverExpansion = true;
                return true;
              }
              return false;
              }, partitions.length > 0,
            );
          }
        }
      }
      if (includeOverConfined && (opts.frankenEnabled || opts.mutantEnabled)) {
        extendedReports.push(...findOverConfinedFish(cand, options.grid, digit, triggerCells, opts));
      }
    }

    reports.push(...extendedReports);
    void templatesByDigit;
    void digitTemplates;
    return false;
  }

  function applyTemplateDeletes(templatesByDigit, digitTemplates, deletions) {
    let changed = false;

    for (const [digit, ids] of deletions) {
      const before = templatesByDigit[digit];
      const after = before.filter(template => !ids.has(template.id));
      if (after.length === before.length) continue;

      templatesByDigit[digit] = after;
      digitTemplates[digit] = buildDigitIndex(after);
      changed = true;
    }

    return changed;
  }

  function sectorLabel(index) {
    if (index < 9) return `r${index + 1}`;
    if (index < 18) return `c${index - 8}`;
    return `b${index - 17}`;
  }

  function unionTemplateIds(index, digit, cells) {
    const ids = new Set();
    for (const cell of cells) {
      for (const id of index[digit - 1][cell]) ids.add(id);
    }
    return ids;
  }

  function findHiddenSubsetPass(size, templatesByDigit, digitTemplates, reports) {
    const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const pending = new Map();

    for (const digitCombo of combinations(digits, size)) {
      if (digitCombo.some(digit => !templatesByDigit[digit - 1].length)) continue;

      for (let sector = 0; sector < core.UNITS.length; sector++) {
        for (const cells of combinations(core.UNITS[sector], size)) {
          const coversAll = digitCombo.every(digit =>
            unionTemplateIds(digitTemplates, digit, cells).size === templatesByDigit[digit - 1].length
          );
          if (!coversAll) continue;

          const eliminations = new Map();
          for (const digit of digits) {
            if (digitCombo.includes(digit)) continue;
            const ids = unionTemplateIds(digitTemplates, digit, cells);
            if (ids.size) eliminations.set(digit, ids);
          }

          if (!eliminations.size) continue;

          for (const [digit, ids] of eliminations) {
            if (!pending.has(digit - 1)) pending.set(digit - 1, new Set());
            ids.forEach(id => pending.get(digit - 1).add(id));
            reports.push({
              digit,
              templateIds: [...ids].sort((a, b) => a - b),
              reason: 'hidden-subset',
              size,
              digits: digitCombo,
              cells,
              sector: sectorLabel(sector),
            });
          }
        }
      }
    }

    return applyTemplateDeletes(templatesByDigit, digitTemplates, pending);
  }

  function findNakedSubsetPass(size, templatesByDigit, digitTemplates, reports) {
    const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const pending = new Map();

    for (const digitCombo of combinations(digits, size)) {
      const selectedDigits = new Set(digitCombo);

      for (let sector = 0; sector < core.UNITS.length; sector++) {
        for (const cells of combinations(core.UNITS[sector], size)) {
          const validCells = cells.every(cell => {
            const activeDigits = digits.filter(digit => digitTemplates[digit - 1][cell].length);
            return activeDigits.length > 0 && activeDigits.every(digit => selectedDigits.has(digit));
          });
          if (!validCells) continue;

          const eliminations = new Map();
          for (const digit of digitCombo) {
            const used = unionTemplateIds(digitTemplates, digit, cells);
            const outside = new Set(templatesByDigit[digit - 1].map(template => template.id));
            for (const id of used) outside.delete(id);
            if (outside.size) eliminations.set(digit, outside);
          }

          if (!eliminations.size) continue;

          for (const [digit, ids] of eliminations) {
            if (!pending.has(digit - 1)) pending.set(digit - 1, new Set());
            ids.forEach(id => pending.get(digit - 1).add(id));
            reports.push({
              digit,
              templateIds: [...ids].sort((a, b) => a - b),
              reason: 'naked-subset',
              size,
              digits: digitCombo,
              cells,
              sector: sectorLabel(sector),
            });
          }
        }
      }
    }

    return applyTemplateDeletes(templatesByDigit, digitTemplates, pending);
  }

  function findTkDeletes(size, templatesByDigit, digitTemplates, reports) {
    const pending = new Map();

    for (let baseDigit = 1; baseDigit <= 9; baseDigit++) {
      for (const baseTemplate of templatesByDigit[baseDigit - 1]) {
        for (const companionDigits of combinations(
          [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(digit => digit !== baseDigit),
          size - 1,
        )) {
          const lists = companionDigits.map(digit => templatesByDigit[digit - 1]);
          if (!lists.every(list => list.length)) continue;

          const occupied = new Set(baseTemplate.cells);
          const chosenDigits = new Set([baseDigit, ...companionDigits]);
          const extendable = existsCompatibleSet(
            templatesByDigit,
            lists,
            occupied,
            chosenDigits,
          );
          if (extendable) continue;

          if (!pending.has(baseDigit - 1)) pending.set(baseDigit - 1, new Set());
          pending.get(baseDigit - 1).add(baseTemplate.id);
          reports.push({
            digit: baseDigit,
            templateIds: [baseTemplate.id],
            reason: `T${size + 1}-delete`,
            size,
            companionDigits,
          });
          break;
        }
      }
    }

    return applyTemplateDeletes(templatesByDigit, digitTemplates, pending);
  }

  function collectOmissions(templatesByDigit, candidateCellsByDigit, omissions, seen) {
    const omissionsByDigit = Array.from({ length: 9 }, () => new Set());

    for (let digit = 1; digit <= 9; digit++) {
      const active = templatesByDigit[digit - 1];
      const usedCells = new Set();
      for (const template of active) {
        for (const cell of template.cells) usedCells.add(cell);
      }

      const omittedCells = [...candidateCellsByDigit[digit - 1]]
        .filter(cell => !usedCells.has(cell))
        .sort((a, b) => a - b);
      if (!omittedCells.length) continue;

      omissionsByDigit[digit - 1] = new Set(omittedCells);

      const key = `${digit}:${omittedCells.join(',')}`;
      if (!seen.has(key)) {
        seen.add(key);
        omissions.push({ digit, cells: omittedCells });
      }
    }

    return omissionsByDigit;
  }

  function templateTotal(templatesByDigit) {
    return templatesByDigit.reduce((total, templates) => total + templates.length, 0);
  }

  function templatesResolved(templatesByDigit) {
    return templatesByDigit.every(templates => templates.length === 1);
  }

  function passSummary(phase, pass, size, before, after, reports) {
    const digitCounts = new Array(9).fill(0);
    for (const report of reports) digitCounts[report.digit - 1] += 1;

    return {
      phase,
      pass,
      ...(size === undefined ? {} : { size }),
      reports: reports.length,
      templateDeletes: Math.max(0, before - after),
      templatesBefore: before,
      templatesAfter: after,
      digitCounts,
    };
  }

  function recordPassSummary(passSummaries, phase, pass, size, before, after, reports) {
    const summary = passSummary(phase, pass, size, before, after, reports);
    if (summary.reports > 0) passSummaries.push(summary);
  }

  function formatPomOmission(omission) {
    const eliminations = omission.cells.map(cell => ({ cell, digit: omission.digit }));
    return `Omission: (${omission.digit}) ${core.formatRemovals(eliminations)}`;
  }

  function formatPomOmissionFish(fish) {
    const eliminations = fish.cells.map(cell => ({ cell, digit: fish.digit }));
    if (fish.jointCoverProofs?.length) {
      const label = sectors => core.sectorGroupName(sectors);
      const lines = fish.jointCoverProofs.flatMap(proof => {
        const counts = new Map();
        for (const { cells } of proof.parity || []) {
          for (const cell of cells) counts.set(cell, (counts.get(cell) || 0) + 1);
        }
        const target = core.cellName(proof.target);
        return [
          `{${label(proof.partition.primary)} & ${label(proof.partition.alternate)}} share the same seats.`,
          `t = indicator for (${fish.digit})${target}.`,
          ...(proof.steps || proof.bindings || []).map(({ sector, cell, cover, seats, removed }) =>
            cover === undefined ? `${label([sector])} ⇒ ${core.cellName(cell)} ≥ t`
              : `${label([cover])} − ${label([sector])}: cancel ${seats.map(seat => core.cellName(seat)).join(',')} ⇒ ${removed.map(seat => core.cellName(seat)).join(' + ')} ≤ 1−t`),
          ...(proof.parity ? [
            'Each listed house requires one occurrence. Its excluded seats together contribute at most 1−t, so the remaining sum is between t and 1.',
            ...proof.parity.map(({ sector, cells }) =>
              `${label([sector])}  t ≤ ${cells.map(cell => core.cellName(cell)).join(' + ')} ≤ 1`),
            `${proof.parity.length}t ≤ ${[...counts].map(([cell, count]) => `${count}·${core.cellName(cell)}`).join(' + ')} ≤ ${proof.parity.length - 1} (even sum) ⇒ t = 0`,
          ] : [`${label([proof.emptySector])} requires one seat, with capacity ≤ 1−t ⇒ t = 0`]),
        ];
      });
      const proved = new Set(fish.jointCoverProofs.map(proof => proof.target));
      const ordinary = eliminations.filter(({ cell }) => !proved.has(cell));
      return [
        `${fish.name} (${fish.digit}) ${label(fish.baseSectorMultiset || fish.baseSectors)} / ${label(fish.coverSectorMultiset || fish.coverSectors)}`,
        ...lines,
        ...(ordinary.length ? [`Standard fish count ⇒ ${core.formatRemovals(ordinary)}`] : []),
        `⇒ ${core.formatRemovals(eliminations)}`,
      ].join('\n');
    }
    if (fish.capacityProof) {
      const { bases, covers, supportBox, supportLine, parity } = fish.capacityProof;
      const { cell } = fish.supports[0];
      const label = sectors => core.sectorGroupName(sectors);
      const counts = new Map();
      for (const term of parity) {
        for (const seat of term.cells) counts.set(seat, (counts.get(seat) || 0) + 1);
      }
      const sum = [...counts].map(([seat, count]) => `${count}·${core.cellName(seat)}`).join(' + ');
      const houses = parity.map(({ sector }) => label([sector])).join(' + ');
      const size = bases.length;
      return [
        `${fish.name} (${fish.digit}) ${label([supportBox])} {${label(bases)} & ${label(fish.outerFish.boxes)}} & ${label([supportLine])} / ${label(fish.coverSectors)}`,
        `t = indicator for (${fish.digit})${core.cellName(fish.proofTarget)}. S = sum of the internal seat indicators.`,
        `${label([supportBox])} exact-one and target peers ⇒ (${fish.digit})${core.cellName(cell)} ≥ t.`,
        'Every excluded base seat sees the target or the shared seat, so each internal base contributes at least t.',
        `Internal ${label(bases)} / ${label(covers)} gives ${size}t ≤ S ≤ ${size}. At S = ${size}, every row, column and box in the two partitions sums to 1.`,
        ...parity.map(({ sector, cells }) => `${label([sector])}  ${cells.map(seat => core.cellName(seat)).join(' + ')} = 1`),
        `${houses} ⇒ ${sum} = ${parity.length} (even = odd).`,
        `${size}t ≤ S ≤ ${size - 1} ⇒ ${core.formatRemovals(eliminations)}`,
      ].join('\n');
    }
    if (fish.boxConflicts) {
      const names = cells => cells.map(cell => core.cellName(cell)).join(',');
      const boxes = uniqueSorted(fish.boxConflicts.flat().map(conflict => conflict.box));
      const [evenBoxes, oddBoxes] = fish.boxConflicts.map(group => group
        .map(({ box, cells }) => `${core.sectorGroupName([box])} (${names(cells)})`).join(', '));
      const label = sectors => core.sectorGroupName(sectors);
      const outer = fish.outerFish;
      const linkedBases = uniqueSorted((fish.linkedTargets || []).map(link => link.base));
      const linkedCovers = uniqueSorted((fish.linkedTargets || []).map(link => link.cover));
      const common = outer ? label(outer.commonLines).trim() : '';
      const prefix = common ? `${common} ` : '';
      const supports = fish.supports || [];
      const addedBases = outer?.addedBases || [];
      const supportingLines = uniqueSorted(supports.filter(s => s.sector < 18).map(s => s.sector));
      const heading = outer
        ? `${prefix}{${label(outer.alternateLines)} & ${label(outer.boxes)}}`
          + (addedBases.length ? ` + ${label(addedBases)}` : '')
          + (supportingLines.length ? ` · ${label(uniqueSorted(outer.supportLines))}` : '')
          + (linkedBases.length ? ` + ${label(linkedBases)}` : '')
          + ` / ${label(uniqueSorted([...outer.covers, ...linkedCovers]))}`
        : `${label(fish.baseSectors)} / [${label(fish.coverSectors)} & ${label(boxes)}]`;
      return [
        `${fish.name} (${fish.digit}) ${heading}`,
        ...(outer ? [
          'The brace groups cover the same digit seats and both constrain their selection.',
          `Internal capacity uses ${label(fish.baseSectors)} / ${label(fish.coverSectors)} with box bounds from ${label(boxes)}.`,
        ] : []),
        `S = sum of the internal 0–1 seat indicators, t = indicator for (${fish.digit})${core.cellName(fish.proofTarget ?? fish.cells[0])}.`,
        ...supports.map(({ sector, cell }) =>
          `${label([sector])} exact-one and target peers ⇒ (${fish.digit})${core.cellName(cell)} ≥ t.`),
        supports.length
          ? `Base demand: each excluded seat sees the target or a seat bounded below by t. Each internal pair therefore sums to ≥ t ⇒ S ≥ ${fish.size}t.`
          : `Base demand: each internal base pair sums to ≥ t (all other seats in its house see the target) ⇒ S ≥ ${fish.size}t.`,
        `Line capacity: each internal base and cover pair sums to ≤ 1 ⇒ S ≤ ${fish.size}.`,
        `Equality S = ${fish.size} requires every pair sum to equal 1. Solving those house equations gives the two groups:`,
        `x: ${names(fish.cycle.filter((_, index) => index % 2 === 0))}`,
        `1−x: ${names(fish.cycle.filter((_, index) => index % 2 === 1))}`,
        `Box cover on the same seats: ${evenBoxes} give 2x ≤ 1.`,
        `Box cover on the same seats: ${oddBoxes} give 2(1−x) ≤ 1.`,
        `2x ≤ 1 and 2(1−x) ≤ 1 ⇒ x = ½ ∉ {0,1} ⇒ S ≤ ${fish.size - 1}.`,
        `Fish inequality: ${fish.size}t ≤ S ≤ ${fish.size - 1} ⇒ t = 0`,
        ...(fish.linkedTargets || []).map(({ base, cover, shared, other }) =>
          `${label([base])} − ${label([cover])}: cancel ${names(shared)} ⇒ t = (${fish.digit})${core.cellName(other)} = 0`),
        `⇒ ${core.formatRemovals(eliminations)}`,
      ].join('\n');
    }
    const endo = (fish.endoFinPeerSectors || []).map(item => {
      const fins = (fish.endoFins || []).map(cell => `r${Math.floor(cell / 9) + 1}c${cell % 9 + 1}`).join(',');
      const target = `r${Math.floor(item.cell / 9) + 1}c${item.cell % 9 + 1}`;
      return `Endo-fin sector ${core.sectorGroupName(item.sectors)}: (${fish.digit})${fins} -> ${target}<>${fish.digit}`;
    }).join('; ');
    return `${fish.name}: (${fish.digit}) ${core.sectorGroupName(fish.baseSectors)} / ${core.sectorGroupName(fish.coverSectors)}`
      + (endo ? `; ${endo}` : '') + ` => ${core.formatRemovals(eliminations)}`;
  }

  function findOmissionFishReports(cand, options = {}) {
    const grid = options.grid;
    if (!Array.isArray(grid) || grid.length !== 81) return [];

    options.onProgress?.({ stage: 'fish-catalog' });
    const templates = allTemplates();
    const templatesByDigit = [];
    const digitTemplates = [];
    const candidateCellsByDigit = [];

    for (let digit = 1; digit <= 9; digit++) {
      const allowed = candidateCells(cand, grid, digit);
      const active = templates.filter(template => template.cells.every(cell => allowed.has(cell)));
      templatesByDigit.push(active);
      digitTemplates.push(buildDigitIndex(active));
      candidateCellsByDigit.push(candidateOnlyCells(cand, digit));
    }

    const omissionsByDigit = collectOmissions(
      templatesByDigit, candidateCellsByDigit, [], new Set(),
    );
    const reports = [];
    findOmissionFishPass(
      cand,
      templatesByDigit,
      digitTemplates,
      omissionsByDigit,
      reports,
      options,
    );
    return reports;
  }

  // AF needs the fish proposition before any omission/elimination pass has
  // run. Enumerate the template coverage directly and retain the candidates
  // in the cover outside the covered base cells as the fish's own exclusions.
  // Structural Almost-Fish/XOR reports.  This is intentionally independent
  // of the template-omission pass: it starts from candidate sector geometry,
  // splits the selected cover into N core sectors and k extra sectors, then
  // removes any apparent skip rescued by the extra cover.
  function findAlmostFishXorReports(cand, options = {}) {
    const opts = normaliseOmissionFishOptions(options);
    const state = buildDigitSectorState(cand);
    const reports = [];
    const maxReports = Number.isInteger(options.maxReports) ? options.maxReports : 1500;
    const maxReportsPerDigit = Number.isInteger(options.maxReportsPerDigit)
      ? options.maxReportsPerDigit
      : Math.max(20, Math.ceil(maxReports / 75));

    for (let digit = 1; digit <= 9; digit++) {
      if (!opts.digits.has(digit)) continue;
      let digitReports = 0;
      const active = [...state.activeSectorsByDigit[digit - 1]];
      const triggerCells = new Set(
        [...Array(81).keys()].filter(cell => (cand[cell] || []).includes(digit)),
      );
      for (let size = opts.minSize; size <= opts.maxSize && digitReports < maxReportsPerDigit; size++) {
        const baseCombinations = boundedCombinations(
          active
            .filter(sector => opts.baseSectors.has(sector))
            // Permit the bounded uncovered side to exist in the source
            // sector; the actual fish-core limit is checked after covers are
            // selected below.
            .filter(sector => state.cellsByDigit[digit - 1][sector].size <= size + 4),
          size,
          opts.maxSearchCombinations,
        ).filter(sectors => {
          if (!baseCombinationAllowed(sectors, opts)) return false;
          return true;
        });
        for (const baseSectors of baseCombinations) {
          const baseSaved = saveSectorCells(state, digit, baseSectors);
          // Mixed base sectors may intersect at an endo-fin.  The fin/peer
          // validation below handles that intersection; rejecting it here
          // hides legitimate  n x n  endo-fish structures.
          if (!noDuplicateCellSectors(state, digit, baseSectors)) continue;
          const coverCandidates = coverSearchSectors(
            active.filter(sector => !baseSectors.includes(sector)),
            baseSectors,
            opts,
          );
          // AF is progressive: a complete fish is ordinary fish and is
          // discarded; an incomplete fish advances through k until its
          // uncovered side is small enough to act as the cell-set XOR.
          // A complete N×N fish belongs to the ordinary Fish search.  An
          // Almost Fish requires at least one extra cover sector: N×(N+k)
          // with k > 0.  Allowing k = 0 here manufactures FISH_XOR nodes
          // from ordinary fish templates and gives AIC false continuations.
          // Scan the small two-base patterns across all houses before the
          // report budget curtails larger sizes. Earlier houses can produce
          // many structural links with no fish-side eliminations.
          for (let k = Math.max(1, opts.minK);
            k <= opts.maxK && digitReports < maxReportsPerDigit && reports.length < maxReports; k++) {
            const coverSize = size + k;
            // The current generic search is bounded to the nine classic
            // sectors. Larger mixed-sector fish require the indexed search
            // path before they are exposed to the UI.
            if (coverSize > 9) continue;
            const coverCombinations = filterAlmostFishCoverCombinations(
              state,
              digit,
              coverCandidates,
              baseSectors,
              baseSaved,
              coverSize,
              opts,
            );
            for (const coverSectors of coverCombinations) {
              if (digitReports >= maxReportsPerDigit || reports.length >= maxReports) break;
              if (isImpossibleBoxFish(baseSectors, coverSectors)) continue;
              const type = fishType(baseSectors, coverSectors);
              if (!fishTypeAllowed(type, opts)) continue;

              // Treat an N×(N+k) cover as an N×N core plus k extra cover
              // sectors.  A candidate missed by the core is not an Almost
              // Fish cell when one of those extra sectors covers it: the
              // +k part has rescued it and the apparent XOR side must be
              // discarded.
              const coreCoverChoices = boundedCombinations(
                coverSectors,
                size,
                opts.maxSearchCombinations,
              );
              for (const coreCoverSectors of coreCoverChoices) {
                if (digitReports >= maxReportsPerDigit || reports.length >= maxReports) break;
                const extraCoverSectors = coverSectors.filter(sector =>
                  !coreCoverSectors.includes(sector));
                const coreCoverSaved = saveSectorCells(state, digit, coreCoverSectors);
                const extraCoverSaved = saveSectorCells(state, digit, extraCoverSectors);
                const apparentSkip = setDifference(
                  baseSaved.allUsedCells,
                  coreCoverSaved.allUsedCells,
                );
                const rescuedByExtraCover = setIntersection(
                  apparentSkip,
                  extraCoverSaved.allUsedCells,
                );
                const skipCells = setDifference(apparentSkip, rescuedByExtraCover);
                if (!skipCells.size || skipCells.size > opts.maxUncoveredCells) continue;

                const basicFormation = isBasicRow(baseSectors)
                  || isBasicCol(baseSectors)
                  || isBasicBox(baseSectors);
                const fishCoreLimit = basicFormation ? coverSize : coverSize + 4;
                const coverSaved = saveSectorCells(state, digit, coverSectors);
                if (baseSectors.some(sector => {
                  const coreCells = setIntersection(
                    state.cellsByDigit[digit - 1][sector],
                    coverSaved.allUsedCells,
                  );
                  return coreCells.size > fishCoreLimit;
                })) continue;

                // Reuse the normal fin calculation, but retain its endo-fin
                // cells in the report and in the XOR construction.  They
                // are part of the structural proof, not ordinary uncovered
                // trigger cells.
                const finDetails = omissionFishEliminations(
                  cand, digit, size, coverSize, baseSaved, coverSaved,
                );
                // A cover-only candidate can use the spare cover capacity.
                // Use the same multiplicity and endo-fin rules as the fish
                // engine even when the uncovered branch is false.
                const cells = finDetails.cells;
                // AF is a report-producing search, not a formation counter.
                // Never surface a structure that has no live elimination.
                if (!cells.length) continue;
                const baseCells = setIntersection(baseSaved.allUsedCells, coverSaved.allUsedCells);
                reports.push({
                  name: fishName(size, k, type),
                  category: type === 0 ? 'Basic' : type === 1 ? 'Franken' : 'Mutant',
                  digit,
                  size,
                  coverSize,
                  k,
                  baseSectors: uniqueSorted(baseSectors),
                  coreCoverSectors: uniqueSorted(coreCoverSectors),
                  extraCoverSectors: uniqueSorted(extraCoverSectors),
                  coverSectors: uniqueSorted(coverSectors),
                  baseSectorMultiset: baseSectors.slice().sort((a, b) => a - b),
                  coverSectorMultiset: coverSectors.slice().sort((a, b) => a - b),
                  cells,
                  fishCells: uniqueSorted([...baseCells]),
                  uncoveredCells: uniqueSorted([...skipCells]),
                  triggerCells: uniqueSorted([...skipCells]),
                  apparentUncoveredCells: uniqueSorted([...apparentSkip]),
                  rescuedByExtraCover: uniqueSorted([...rescuedByExtraCover]),
                  overcovered: finDetails.overcovered,
                  triCovered: finDetails.triCovered,
                  endoFins: finDetails.endoFins,
                  vertices: uniqueSorted([...baseCells].filter(cell =>
                    (cand[cell] || []).includes(digit))),
                  reason: 'structural-fish-xor',
                });
                digitReports += 1;
                // Every core/extra split gives the same residual trigger
                // and elimination set for this full cover.
                break;
              }
                if (digitReports >= maxReportsPerDigit || reports.length >= maxReports) break;
            }
          }
        }
      }
    }
    return reports;
  }

  function omissionFishStep(cand, sizes, options = {}) {
    const enabledTypes = options.enabledTechniques;
    const fishTypeForReport = report => {
      const size = Number(report?.size);
      const k = Number(report?.k || 0);
      if (k > 0) return `${size}x${size}+k-fish`;
      return ({ 2: 'x-wing', 3: 'swordfish', 4: 'jellyfish' })[size] || `${size}x${size}-fish`;
    };
    const isEnabled = type => !enabledTypes
      || (typeof enabledTypes.has === 'function' ? enabledTypes.has(type) : enabledTypes.includes(type));
    const categories = [
      ['basicsEnabled', options.basicsEnabled ?? true],
      ['frankenEnabled', options.frankenEnabled ?? false],
      ['mutantEnabled', options.mutantEnabled ?? false],
    ];
    const priority = { Basic: 0, Franken: 1, Mutant: 2 };

    for (const [categoryFlag, enabled] of categories) {
      if (!enabled) continue;

      // Keep each hierarchy pass isolated so a broader category cannot
      // consume a Basic or Franken candidate during the same search.
      const reports = findOmissionFishReports(cand, {
        ...options,
        minSize: sizes[0],
        maxSize: sizes[sizes.length - 1],
        basicsEnabled: false,
        frankenEnabled: false,
        mutantEnabled: false,
        [categoryFlag]: true,
      });
      const orderedReports = options.priorityMode
        ? [...reports].sort((a, b) => {
            const categoryDelta = (priority[a.category] ?? 99) - (priority[b.category] ?? 99);
            if (categoryDelta) return categoryDelta;
            return Number(a.k || 0) - Number(b.k || 0);
          })
        : reports;
      const report = orderedReports.find(item => isEnabled(fishTypeForReport(item)));
      if (!report) continue;

      const items = report.cells.map(cell => ({ cell, digit: report.digit }));
      return {
        tech: 'fish',
        name: report.name,
        category: report.category,
        size: report.size,
        k: report.k,
        desc: formatPomOmissionFish(report),
        elim: { items },
        digits: [report.digit],
        baseSectors: report.baseSectors,
        coverSectors: report.coverSectors,
        fishCells: report.fishCells || [],
        vertices: report.vertices || [],
        baseIntersections: report.baseIntersections || [],
        peersOfBaseIntersection: report.peersOfBaseIntersection || [],
        fins: report.triggerCells || [],
        endofins: report.endoFins || [],
        endoFinPeerSectors: report.endoFinPeerSectors || [],
        overcovered: report.overcovered || [],
        triCovered: report.triCovered || [],
      };
    }

    return null;
  }

  function pomCheck(cand, grid) {
    const templatesByDigit = [];
    const digitTemplates = [];
    const omissions = [];
    const templateEliminations = [];
    const hiddenSubsets = [];
    const nakedSubsets = [];
    const tkDeletes = [];
    const passSummaries = [];
    const templates = allTemplates();
    const allowedByDigit = [];
    const candidateCellsByDigit = [];
    const seenOmissions = new Set();

    for (let digit = 1; digit <= 9; digit++) {
      const allowed = candidateCells(cand, grid, digit);
      allowedByDigit.push(allowed);
      candidateCellsByDigit.push(candidateOnlyCells(cand, digit));
      const active = templates.filter(template => template.cells.every(cell => allowed.has(cell)));
      const index = buildDigitIndex(active);

      templatesByDigit.push(active);
      digitTemplates.push(index);
    }

    const initialTemplateCounts = templatesByDigit.map(list => list.length);

    for (let pass = 1; ; pass++) {
      if (templatesResolved(templatesByDigit)) break;

      collectOmissions(
        templatesByDigit,
        candidateCellsByDigit,
        omissions,
        seenOmissions,
      );

      let hiddenChanged = false;
      for (const size of [1, 2, 3, 4]) {
        const before = templateTotal(templatesByDigit);
        const reportStart = hiddenSubsets.length;
        const changed = findHiddenSubsetPass(size, templatesByDigit, digitTemplates, hiddenSubsets);
        const after = templateTotal(templatesByDigit);
        recordPassSummary(
          passSummaries,
          'hidden-subset',
          pass,
          size,
          before,
          after,
          hiddenSubsets.slice(reportStart),
        );
        if (changed) {
          hiddenChanged = true;
          break;
        }
      }
      if (hiddenChanged) continue;

      let nakedChanged = false;
      for (const size of [1, 2, 3, 4]) {
        const before = templateTotal(templatesByDigit);
        const reportStart = nakedSubsets.length;
        const changed = findNakedSubsetPass(size, templatesByDigit, digitTemplates, nakedSubsets);
        const after = templateTotal(templatesByDigit);
        recordPassSummary(
          passSummaries,
          'naked-subset',
          pass,
          size,
          before,
          after,
          nakedSubsets.slice(reportStart),
        );
        if (changed) {
          nakedChanged = true;
          break;
        }
      }
      if (nakedChanged) continue;

      let tkChanged = false;
      for (const size of [1, 2, 3, 4]) {
        const before = templateTotal(templatesByDigit);
        const reportStart = tkDeletes.length;
        const changed = findTkDeletes(size, templatesByDigit, digitTemplates, tkDeletes);
        const after = templateTotal(templatesByDigit);
        recordPassSummary(
          passSummaries,
          'tk-delete',
          pass,
          size + 1,
          before,
          after,
          tkDeletes.slice(reportStart),
        );
        if (changed) {
          tkChanged = true;
          break;
        }
      }
      if (!tkChanged) break;
    }

    return {
      initialTemplateCounts,
      templateCounts: templatesByDigit.map(list => list.length),
      omissions,
      templateEliminations,
      hiddenSubsets,
      nakedSubsets,
      tkDeletes,
      passSummaries,
      templatesByDigit,
      digitTemplates,
    };
  }

  // Shared, variant-aware catalogue. Treat its entries as read-only.
  core.pomTemplates = allTemplates;
  core.pomCheck = pomCheck;
  core.omissionFishStep = omissionFishStep;
  core.findOmissionFishReports = findOmissionFishReports;
  core.findAlmostFishXorReports = findAlmostFishXorReports;
  // Compatibility for the report view and older callers.  The implementation
  // above is now structural rather than driven by an omission/template list.
  core.findTemplateFishReports = findAlmostFishXorReports;
  core.formatPomOmission = formatPomOmission;
  core.formatPomOmissionFish = formatPomOmissionFish;
})(globalThis);
