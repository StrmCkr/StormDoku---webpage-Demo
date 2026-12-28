/* Non-Colourable Chromatic Graphs.
 * Candidate cells are vertices; Sudoku visibility is an edge.
 * A selected digit set is the available colour set. A non-colourable graph
 * with one guardian forces that guardian outside the selected digit set.
 */
(function attachChromaticCore(global) {
  'use strict';
  const units = [];
  const unitNames = [];
  for (let row = 0; row < 9; row++) {
    units.push(Array.from({ length: 9 }, (_, col) => row * 9 + col));
    unitNames.push(`r${row + 1}`);
  }
  for (let col = 0; col < 9; col++) {
    units.push(Array.from({ length: 9 }, (_, row) => row * 9 + col));
    unitNames.push(`c${col + 1}`);
  }
  for (let boxRow = 0; boxRow < 3; boxRow++) {
    for (let boxCol = 0; boxCol < 3; boxCol++) {
      const cells = [];
      for (let row = boxRow * 3; row < boxRow * 3 + 3; row++) {
        for (let col = boxCol * 3; col < boxCol * 3 + 3; col++) cells.push(row * 9 + col);
      }
      units.push(cells);
      unitNames.push(`b${boxRow * 3 + boxCol + 1}`);
    }
  }
  const peers = Array.from({ length: 81 }, () => new Set());
  function syncVariantUnits() {
    const sudokuCore = global.StormDoku;
    if (!sudokuCore?.UNITS) return;

    units.splice(0, units.length, ...sudokuCore.UNITS.map(unit => [...unit]));
    unitNames.splice(0, unitNames.length,
      ...units.map((_, index) => {
        if (index < 9) return `r${index + 1}`;
        if (index < 18) return `c${index - 8}`;
        if (index < 27) return `b${index - 17}`;
        return sudokuCore.variantUnitName?.(index) || `s${index + 1}`;
      }),
    );
    for (const peerSet of peers) peerSet.clear();
    for (const unit of units) for (const cell of unit) for (const peer of unit) {
      if (peer !== cell) peers[cell].add(peer);
    }
    for (let cell = 0; cell < 81; cell += 1) {
      for (const peer of sudokuCore.peersOf?.(cell) || []) peers[cell].add(peer);
    }
  }

  function combinations(values, size, start = 0, prefix = [], output = []) {
    if (prefix.length === size) { output.push([...prefix]); return output; }
    for (let i = start; i <= values.length - (size - prefix.length); i++) {
      prefix.push(values[i]);
      combinations(values, size, i + 1, prefix, output);
      prefix.pop();
    }
    return output;
  }
  const intersects = (values, digits) => values.some(value => digits.includes(value));
  const subsetOf = (values, digits) => values.length > 0 && values.every(value => digits.includes(value));

  function graphIsKColorable(cells, digits, cand) {
    const domains = new Map(cells.map(cell => [cell, (cand[cell] || []).filter(d => digits.includes(d))]));
    if ([...domains.values()].some(domain => !domain.length)) return false;
    const assigned = new Map();
    function visit(remaining) {
      if (!remaining.length) return true;
      let selected = remaining[0];
      let values = domains.get(selected).filter(value =>
        ![...peers[selected]].some(peer => assigned.get(peer) === value));
      for (const cell of remaining.slice(1)) {
        const next = domains.get(cell).filter(value =>
          ![...peers[cell]].some(peer => assigned.get(peer) === value));
        if (next.length < values.length) { selected = cell; values = next; }
      }
      for (const value of values) {
        assigned.set(selected, value);
        if (visit(remaining.filter(cell => cell !== selected))) return true;
        assigned.delete(selected);
      }
      return false;
    }
    return visit([...cells]);
  }

  function graphEdges(cells) {
    const selected = new Set(cells);
    const edges = [];
    for (const left of cells) for (const right of peers[left]) {
      if (selected.has(right) && left < right) edges.push([left, right]);
    }
    return edges;
  }

  function commonSectors(cells) {
    if (!cells.length) return [];
    return units
      .map((unit, sector) => cells.every(cell => unit.includes(cell)) ? sector : -1)
      .filter(sector => sector >= 0);
  }

  function peerEnvelope(cand, cells, digits) {
    const source = new Set(cells);
    const output = {};
    for (const digit of digits) {
      output[digit] = [];
      for (let cell = 0; cell < 81; cell += 1) {
        if (source.has(cell) || !(cand[cell] || []).includes(digit)) continue;
        if (cells.every(sourceCell => peers[sourceCell].has(cell))) output[digit].push(cell);
      }
    }
    return output;
  }

  // A Type 3 chromatic node is the XOR boundary between the graph side and
  // its guardian side.  Each side carries its own digit group plus the cells
  // that are peers of that group; the chain walk uses those peer envelopes as
  // the two NAND gates.
  function chromaticType3Link(record, cand, index) {
    const sideACells = [...new Set(record.coreCells || [])];
    const sideBCells = [...new Set(record.guardians || [])];
    const sideADigits = [...new Set(record.digits || [])].sort((a, b) => a - b);
    // The opposite side is the guardian/extra-digit side.  Selected graph
    // digits belong only to A; only candidates outside A can carry B.
    const sideBDigits = [...new Set(sideBCells.flatMap(cell =>
      (cand[cell] || []).filter(digit => !sideADigits.includes(digit))))]
      .sort((a, b) => a - b);
    if (!sideACells.length || !sideBCells.length || !sideADigits.length || !sideBDigits.length) {
      return null;
    }
    const sideAPeers = peerEnvelope(cand, sideACells, sideADigits);
    const sideBPeers = peerEnvelope(cand, sideBCells, sideBDigits);
    return {
      id: `chromatic-type3:${index}`,
      linkType: 8,
      linkTypeName: 'CHROMATIC_TYPE_3',
      secondaryTypes: [],
      chromaticRecord: record,
      chromaticType: 3,
      originSector: commonSectors([...sideACells, ...sideBCells]),
      startingDigits: sideADigits,
      activeCells: sideACells,
      linkedCells: sideBCells,
      linkDigits: sideBDigits,
      startCellsSector: Object.fromEntries(sideADigits.map(digit => [digit, commonSectors(sideACells)])),
      linkCellsSector: Object.fromEntries(sideBDigits.map(digit => [digit, commonSectors(sideBCells)])),
      startDigitSwapAvailable: [],
      endDigitSwapAvailable: [],
      potentialElimStart: sideAPeers,
      potentialElimEnd: sideBPeers,
      rightWeakLinks: [],
      leftWeakLinks: [],
      xorConstruction: {
        kind: 'chromatic-type-3',
        sideA: { cells: sideACells, digits: sideADigits },
        sideB: { cells: sideBCells, digits: sideBDigits },
      },
    };
  }

  function buildChromaticType3Links(cand, records = []) {
    syncVariantUnits();
    return records
      .map((record, index) => chromaticType3Link(record, cand, index))
      .filter(Boolean);
  }

  function find(cand, options = {}) {
    syncVariantUnits();
    const minSectors = Math.max(2, Number(options.minSectors) || 4);
    const maxSectors = Math.min(9, Math.max(minSectors, Number(options.maxSectors) || 5));
    const minDigits = Math.max(2, Number(options.minDigits) || 2);
    const maxDigits = Math.min(9, Math.max(minDigits, Number(options.maxDigits) || 5));
    const maxCells = Math.max(12, Number(options.maxCells) || 32);
    const maxResults = Math.max(1, Number(options.maxResults) || 100);
    const maxTests = Math.max(1000, Number(options.maxTests) || 200000);
    const results = [];
    const seen = new Set();
    let tested = 0;
    let truncated = false;
    const unitType = options.unitType || 'box';
    // The selector's “All units” means all three classic Sudoku house
    // families, not variant units appended to StormDoku.UNITS.  Rows,
    // columns, and boxes already use this 0..26 namespace; keeping the same
    // scope here prevents a variant-only unit from changing the meaning of
    // the search or creating a graph that the other forms cannot reproduce.
    const classicSectorCount = 27;
    const sectorIndexes = unitType === 'row'
      ? Array.from({ length: 9 }, (_, index) => index)
      : unitType === 'column'
        ? Array.from({ length: 9 }, (_, index) => index + 9)
        : unitType === 'all'
          ? Array.from({ length: Math.min(27, units.length) }, (_, index) => index)
          : Array.from({ length: 9 }, (_, index) => index + 18);
    const digitValues = Array.from({ length: 9 }, (_, index) => index + 1);

    outer:
    for (let sectorCount = minSectors; sectorCount <= maxSectors; sectorCount++) {
      for (const sectorSet of combinations(sectorIndexes, sectorCount)) {
        const sectorCells = [...new Set(sectorSet.flatMap(index => units[index]))];
        for (let digitCount = minDigits; digitCount <= maxDigits; digitCount++) {
          for (const digits of combinations(digitValues, digitCount)) {
            const relevant = sectorCells.filter(cell => intersects(cand[cell] || [], digits));
            if (relevant.length < digits.length || relevant.length > maxCells) continue;
            const coreCells = relevant.filter(cell => subsetOf(cand[cell] || [], digits));
            const guardians = relevant.filter(cell => !subsetOf(cand[cell] || [], digits));
            if (!coreCells.length || !guardians.length) continue;

            for (const guardian of guardians) {
              const graphCells = [...coreCells, guardian];
              if (graphCells.length > maxCells) continue;
              tested++;
              if (tested >= maxTests) { truncated = true; break outer; }
              if (graphIsKColorable(graphCells, digits, cand)) continue;
              const guardianDigits = (cand[guardian] || []).filter(digit => digits.includes(digit));
              if (!guardianDigits.length) continue;
              const classification = 'Non-Colourable Chromatic Graph';
              results.push({
                tech: 'non-colourable-chromatic-graph',
                name: classification,
                classification,
                k: digits.length,
                digits,
                sectors: sectorSet,
                sectorNames: sectorSet.map(index => unitNames[index]),
                cells: graphCells,
                coreCells,
                guardians: [guardian],
                edges: graphEdges(graphCells),
                eliminations: guardianDigits.map(digit => ({ cell: guardian, digit })),
              });
              if (results.length >= maxResults) { truncated = true; break outer; }
            }

          }
        }
      }
    }
    return { tech: 'non-colourable-chromatic-graph', results, stats: { tested, truncated } };
  }
  // A certificate can be reused by ORk searches. Every live candidate outside
  // the selected colours is a guardian, including extras in core cells.
  function certifyOr(cand, cells, digits) {
    syncVariantUnits();
    cells = [...new Set(cells || [])];
    digits = [...new Set(digits || [])];
    if (!cells.length || digits.length < 2 || digits.some(d => d < 1 || d > 9)
      || cells.some(c => !Number.isInteger(c) || c < 0 || c >= 81
        || !(cand[c] || []).some(d => digits.includes(d)))) return null;
    if (graphIsKColorable(cells, digits, cand)) return null;
    const values = cells.flatMap(c => (cand[c] || []).filter(d => !digits.includes(d))
      .map(d => c * 10 + d)).sort((a,b) => a-b);
    return values.length ? { name: 'Chromatic graph ' + digits.join(''), kind: 'chromatic',
      cells, digits, values } : null;
  }
  global.StormChromaticCore = {
    find, units, unitNames, peers, buildChromaticType3Links, graphIsKColorable, certifyOr,
  };
}(typeof window !== 'undefined' ? window : globalThis));
