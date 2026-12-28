(function (global) {
  'use strict';

  const core = global.StormDoku;
  if (!core || !core.alsConstructor || !core.ahsConstructor) {
    throw new Error('ALS and AHS builders must load before subset-report-core.js');
  }

  const ROW_COL_PAIRS = new Set([9, 10, 17, 30, 31, 35, 42, 43, 44]);
  const ROW_COL_TRIPS = new Set([45, 109, 128]);
  const BOX_PAIRS = new Set([9, 10, 11, 14, 17, 19, 22, 26, 29, 30, 31, 32, 35, 37, 41, 42, 43, 44]);
  const BOX_TRIPS = new Set([45, 60, 86, 105, 109, 128]);

  function addElimination(out, seen, cell, digit) {
    if (!Number.isInteger(cell) || !Number.isInteger(digit)) return;
    const key = `${cell}:${digit}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ cell, digit });
  }

  function peerEliminations(cand, cells, digits) {
    const sourceSet = new Set(cells);
    const out = [];
    const seen = new Set();
    const variantSettings = core.getVariantSettings?.() || {};
    const nonConsecutive = variantSettings.nonConsecutive === true;
    const peerSets = new Map(cells.map(cell => [cell, new Set(core.peersOf(cell))]));
    const orthogonalSets = nonConsecutive
      ? new Map(cells.map(cell => {
        const row = Math.floor(cell / 9);
        const col = cell % 9;
        const neighbors = [];
        if (row > 0) neighbors.push(cell - 9);
        if (row < 8) neighbors.push(cell + 9);
        if (col > 0) neighbors.push(cell - 1);
        if (col < 8) neighbors.push(cell + 1);
        return [cell, new Set(neighbors)];
      }))
      : null;

    for (const digit of digits) {
      const sourceCells = cells.filter(cell => (cand[cell] || []).includes(digit));
      if (!sourceCells.length) continue;

      for (let cell = 0; cell < 81; cell++) {
        if (sourceSet.has(cell) || !(cand[cell] || []).includes(digit)) continue;
        if (!sourceCells.every(source => peerSets.get(source)?.has(cell))) continue;
        addElimination(out, seen, cell, digit);
      }

      if (nonConsecutive) {
        const adjacentDigits = [digit - 1, digit + 1]
          .filter(value => value >= 1 && value <= 9);
        for (const adjacent of adjacentDigits) {
          for (let cell = 0; cell < 81; cell++) {
            if (sourceSet.has(cell) || !(cand[cell] || []).includes(adjacent)) continue;
            if (!sourceCells.every(source => orthogonalSets.get(source)?.has(cell))) continue;
            addElimination(out, seen, cell, adjacent);
          }
        }
      }
    }

    return out;
  }

  function appendRccEliminations(cand, record, out, seen, hidden) {
    for (const rcc of record.rccList || []) {
      if (hidden) {
        for (const digit of rcc.rccDigits || []) {
          for (const cell of rcc.rccPotentialElim || []) {
            if ((cand[cell] || []).includes(digit)) addElimination(out, seen, cell, digit);
          }
        }
        continue;
      }

      const digit = Number(rcc.rccDigit ?? rcc.digit);
      if (!Number.isInteger(digit)) continue;
      for (const cell of rcc.rccPotentialElim || []) {
        if ((cand[cell] || []).includes(digit)) addElimination(out, seen, cell, digit);
      }
    }
  }

  function isLocked(record, cells) {
    const sector = Number(record.alsSector ?? record.ahsSector);
    const size = cells.length;
    if (size !== 2 && size !== 3) return false;
    const unit = core.UNITS[sector];
    if (!unit) return false;
    const positions = cells.map(cell => unit.indexOf(cell)).sort((left, right) => left - right);
    if (positions[0] < 0) return false;
    if (sector >= 27) {
      // Variant houses may not have the same position layout as a box.
      return core.ROWS.some(row => cells.every(cell => row.includes(cell)))
        || core.COLS.some(col => cells.every(cell => col.includes(cell)))
        || core.BOXES.some(box => cells.every(cell => box.includes(cell)));
    }
    // AHS PowerSet describes digits. The lock tables describe positions
    // inside a house, so derive that key from the cells for either subset.
    const powerSet = core.setTools.powerSetIndexes.get(positions.join(','));
    if (size === 2) {
      return sector < 18 ? ROW_COL_PAIRS.has(powerSet) : BOX_PAIRS.has(powerSet);
    }
    return sector < 18 ? ROW_COL_TRIPS.has(powerSet) : BOX_TRIPS.has(powerSet);
  }

  function buildNakedReport(cand, als) {
    const cells = [...(als.alsAllCells || [])];
    const digits = [...(als.alsDigits || [])].sort((a, b) => a - b);
    const out = [];
    const seen = new Set();

    for (const item of peerEliminations(cand, cells, digits)) {
      addElimination(out, seen, item.cell, item.digit);
    }
    appendRccEliminations(cand, als, out, seen, false);

    return {
      kind: 'naked',
      size: cells.length,
      digits,
      cells,
      sector: als.alsSector,
      locked: isLocked(als, cells),
      removals: out,
      source: als,
    };
  }

  function buildHiddenReport(cand, ahs) {
    const cells = [...(ahs.ahsAllCells || [])];
    const digits = [...(ahs.ahsDigits || [])].sort((a, b) => a - b);
    const selected = new Set(digits);
    const out = [];
    const seen = new Set();

    for (const cell of cells) {
      for (const digit of cand[cell] || []) {
        if (!selected.has(digit)) addElimination(out, seen, cell, digit);
      }
    }
    for (const item of peerEliminations(cand, cells, digits)) {
      addElimination(out, seen, item.cell, item.digit);
    }
    appendRccEliminations(cand, ahs, out, seen, true);

    return {
      kind: 'hidden',
      size: digits.length,
      digits,
      cells,
      sector: ahs.ahsSector,
      locked: isLocked(ahs, cells),
      removals: out,
      source: ahs,
    };
  }

  function findGenericSubsetReports(cand, options = {}) {
    const kind = options.kind === 'hidden' ? 'hidden' : 'naked';
    const minSize = Number.isInteger(options.minSize) ? Math.max(1, options.minSize) : 1;
    const maxSize = Number.isInteger(options.maxSize) ? Math.min(9, options.maxSize) : 9;
    const maxSizeDOF = Number.isInteger(options.maxSizeDOF) ? Math.max(0, Math.min(8, options.maxSizeDOF)) : 8;
    // Fox size is zero-based: 8 represents a 9-digit set.
    const maxSizeFox = Number.isInteger(options.maxSizeFox) ? Math.max(0, Math.min(8, options.maxSizeFox)) : 8;
    const maxAhsSize = Number.isInteger(options.maxAhsSize) ? Math.max(0, Math.min(9, options.maxAhsSize)) : 9;
    const records = kind === 'naked'
      ? (options.alsList || core.alsConstructor(cand, { maxSizeDOF, maxSizeFox }))
      : (options.ahsList || core.ahsConstructor(cand, { maxSize: maxAhsSize, maxSizeFox }));

    return records
      .filter(record => Number(record[kind === 'naked' ? 'alsDOF' : 'ahsDOF']) === 0)
      .map(record => kind === 'naked'
        ? buildNakedReport(cand, record)
        : buildHiddenReport(cand, record))
      .filter(report => report.size >= minSize && report.size <= maxSize)
      .filter(report => report.removals.length > 0);
  }

  function subsetName(kind, size, locked) {
    const names = ['Single', 'Pair', 'Triple', 'Quad', 'Quintuple', 'Sextuple', 'Septuple', 'Octuple', 'Nontuple'];
    const label = names[size - 1] || `${size}-set`;
    return `${locked ? 'Locked ' : ''}${kind === 'hidden' ? 'Hidden' : 'Naked'} ${label}`;
  }

  function subsetStep(cand, options = {}) {
    const kind = options.kind === 'hidden' ? 'hidden' : 'naked';
    const reports = findGenericSubsetReports(cand, {
      ...options,
      kind,
      minSize: options.size || 1,
      maxSize: options.size || 9,
      maxSizeDOF: options.size ? options.size - 1 : options.maxSizeDOF,
      maxAhsSize: options.size ? options.size - 1 : options.maxAhsSize,
      maxSizeFox: options.size ? options.size - 1 : options.maxSizeFox,
    });
    const report = reports[0];
    if (!report) return null;

    const sectorType = report.sector < 9 ? 'row'
      : report.sector < 18 ? 'col'
        : 'box';
    const sectorIndex = report.sector < 9 ? report.sector
      : report.sector < 18 ? report.sector - 9
        : report.sector - 18;
    const title = subsetName(kind, report.size, report.locked);
    return {
      tech: `${kind}-${['single', 'pair', 'triple', 'quad', 'quintuple', 'sextuple', 'septuple', 'octuple', 'nontuple'][report.size - 1] || `${report.size}-set`}`,
      desc: `${title}: (${report.digits.join('')}) ${core.cellGroupName(report.cells)} `
        + `in ${core.sectorGroupName([report.sector])} => ${core.formatRemovals(report.removals)}`,
      elim: { items: report.removals },
      digits: report.digits,
      at: report.cells,
      base: { type: sectorType, indices: [sectorIndex] },
      vertices: report.cells,
      genericSubset: report,
    };
  }

  // Unified basic-step dispatcher.  The old browser-core subsetOrFishStep
  // mixed its legacy subset/fish implementations with the newer report
  // engines.  Keep the hierarchy ordering here, but route every subset
  // size through the generic subset reports and every fish through POM.
  function genericSubsetOrFishStep(cand, options = {}) {
    const enabled = options.enabledTechniques;
    const isEnabled = type => !enabled
      || (typeof enabled.has === 'function' ? enabled.has(type) : enabled.includes(type));
    const subsetKinds = [
      ['hidden', 'hidden-single', 1],
      ['naked', 'naked-single', 1],
      ['hidden', 'hidden-pair', 2],
      ['naked', 'naked-pair', 2],
      ['hidden', 'hidden-triple', 3],
      ['naked', 'naked-triple', 3],
      ['hidden', 'hidden-quad', 4],
      ['naked', 'naked-quad', 4],
      ['hidden', 'hidden-quintuple', 5],
      ['naked', 'naked-quintuple', 5],
      ['hidden', 'hidden-sextuple', 6],
      ['naked', 'naked-sextuple', 6],
      ['hidden', 'hidden-septuple', 7],
      ['naked', 'naked-septuple', 7],
      ['hidden', 'hidden-octuple', 8],
      ['naked', 'naked-octuple', 8],
      ['hidden', 'hidden-nontuple', 9],
      ['naked', 'naked-nontuple', 9],
    ];

    if (isEnabled('last-man-standing') && typeof core.lastManStandingStep === 'function') {
      const lastMan = core.lastManStandingStep(cand);
      if (lastMan) return lastMan;
    }

    // Singles outrank Box–Line Reduction in the solver hierarchy. A hidden
    // single can also be described as a one-cell locked subset, so running
    // BLR first mislabels (and consumes) that placement before it is seen as
    // a single.
    for (const [kind, type, size] of subsetKinds.filter(entry => entry[2] === 1)) {
      if (!isEnabled(type)) continue;
      const report = subsetStep(cand, { ...options, kind, size });
      if (report) return report;
    }

    if (isEnabled('box-line') || isEnabled('pointing') || isEnabled('claiming')) {
      const boxLine = typeof core.boxLineStep === 'function' ? core.boxLineStep(cand) : null;
      if (boxLine) return boxLine;
    }

    for (const [kind, type, size] of subsetKinds.filter(entry => entry[2] !== 1)) {
      if (!isEnabled(type)) continue;
      const report = subsetStep(cand, { ...options, kind, size });
      if (report) return report;
    }

    const fishEnabled = !enabled || [...enabled].some(type => /(?:fish|x-wing|swordfish|jellyfish)$/.test(type));
    if (fishEnabled && typeof core.omissionFishStep === 'function') {
      const fishSizes = options.fishSizes || [2, 3, 4];
      const fish = core.omissionFishStep(cand, fishSizes, options);
      if (fish) return fish;
    }
    return null;
  }

  core.findGenericSubsetReports = findGenericSubsetReports;
  core.genericSubsetStep = subsetStep;
  core.genericSubsetOrFishStep = genericSubsetOrFishStep;
})(globalThis);
