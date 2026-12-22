/* Uniqueness Clue Cover for bounded Sudoku areas. */
(function installUcc(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};
  const allDigits = 0x1ff;

  function uccArea(name, cells, kind, index = null) {
    return { name, kind, index, cells: [...new Set(cells)].sort((a, b) => a - b) };
  }

  function transposeCell(cell) {
    return (cell % 9) * 9 + Math.floor(cell / 9);
  }

  // Runtime searches the established bands/stacks plus bounded larger areas.
  function areaFamilies() {
    const areas = [];
    const groupChoices = [
      [0], [1], [2],
      [0, 1], [0, 2], [1, 2],
      [0, 1, 2],
    ];
    for (const bandGroups of groupChoices) for (const stackGroups of groupChoices) {
      const cells = [];
      for (const band of bandGroups) for (const stack of stackGroups) {
        for (let row = band * 3; row < band * 3 + 3; row++) {
          for (let column = stack * 3; column < stack * 3 + 3; column++) cells.push(row * 9 + column);
        }
      }
      if (bandGroups.length === 1 && stackGroups.length === 3) {
        areas.push(uccArea(`Band ${bandGroups[0] + 1}`, cells, 'band', bandGroups[0] + 1));
      } else if (bandGroups.length === 3 && stackGroups.length === 1) {
        areas.push(uccArea(`Stack ${stackGroups[0] + 1}`, cells, 'stack', stackGroups[0] + 1));
      } else if (bandGroups.length === 2 && stackGroups.length === 3) {
        const label = bandGroups.map(group => group + 1).join(',');
        areas.push(uccArea(`Bands ${label}`, cells, 'band-pair', bandGroups.map(group => group + 1)));
      } else if (bandGroups.length === 3 && stackGroups.length === 2) {
        const label = stackGroups.map(group => group + 1).join(',');
        areas.push(uccArea(`Stacks ${label}`, cells, 'stack-pair', stackGroups.map(group => group + 1)));
      } else {
        const boxNames = bandGroups.flatMap(band => stackGroups.map(stack =>
          `B${band * 3 + stack + 1}`)).join(',');
        areas.push(uccArea(`Boxes ${boxNames}`, cells, 'box-rectangle', { bandGroups, stackGroups }));
      }
    }
    for (let first = 0; first < 9; first++) for (let second = first + 1; second < 9; second++) {
      areas.push(uccArea(`Rows ${first + 1},${second + 1}`,
        [...Array.from({ length: 9 }, (_, c) => first * 9 + c), ...Array.from({ length: 9 }, (_, c) => second * 9 + c)], 'row-pair', [first + 1, second + 1]));
      areas.push(uccArea(`Columns ${first + 1},${second + 1}`,
        [...Array.from({ length: 9 }, (_, r) => r * 9 + first), ...Array.from({ length: 9 }, (_, r) => r * 9 + second)], 'column-pair', [first + 1, second + 1]));
    }
    return areas;
  }

  function permutations(values) {
    if (values.length < 2) return [values];
    const output = [];
    for (let index = 0; index < values.length; index++) {
      const head = values[index];
      const tail = values.filter((_, item) => item !== index);
      for (const rest of permutations(tail)) output.push([head, ...rest]);
    }
    return output;
  }

  let bandAutomorphismsCache = null;
  function bandAutomorphisms() {
    if (bandAutomorphismsCache) return bandAutomorphismsCache;
    const three = permutations([0, 1, 2]);
    const columnMaps = [];
    for (const stackOrder of three) {
      for (const first of three) for (const second of three) for (const third of three) {
        const within = [first, second, third];
        const map = Array(9);
        for (let stack = 0; stack < 3; stack++) for (let offset = 0; offset < 3; offset++) {
          map[stack * 3 + offset] = stackOrder[stack] * 3 + within[stack][offset];
        }
        columnMaps.push(map);
      }
    }
    const transforms = new Map();
    for (const rowMap of three) for (const columnMap of columnMaps) {
      const map = Array.from({ length: 27 }, (_, cell) => rowMap[Math.floor(cell / 9)] * 9 + columnMap[cell % 9]);
      transforms.set(map.join(','), map);
    }
    bandAutomorphismsCache = [...transforms.values()];
    return bandAutomorphismsCache;
  }

  function canonicalizePattern(clues) {
    let best = null;
    for (const cellMap of bandAutomorphisms()) {
      const transformed = clues.map(({ cell, digit }) => ({ cell: cellMap[cell], digit }))
        .sort((left, right) => left.cell - right.cell);
      const digitMap = new Map();
      let nextDigit = 1;
      for (const item of transformed) {
        if (!digitMap.has(item.digit)) digitMap.set(item.digit, nextDigit++);
      }
      const key = transformed.map(item => `${item.cell}:${digitMap.get(item.digit)}`).join(';');
      if (!best || key < best.key) best = { key, cellMap, digitMap };
    }
    return best || { key: '', cellMap: Array.from({ length: 27 }, (_, cell) => cell), digitMap: new Map() };
  }

  function areaLocalClues(area, clues, cells) {
    const output = [];
    for (let local = 0; local < cells.length; local++) {
      const digit = clues[local];
      if (!digit) continue;
      const cell = cells[local];
      if (area.kind === 'band') {
        output.push({ cell: (Math.floor(cell / 9) - (area.index - 1) * 3) * 9 + cell % 9, digit });
      } else if (area.kind === 'stack') {
        output.push({ cell: (cell % 9 - (area.index - 1) * 3) * 9 + Math.floor(cell / 9), digit });
      }
    }
    return output;
  }

  function areaGlobalCell(area, localCell) {
    if (area.kind === 'band') return (area.index - 1) * 27 + localCell;
    const row = localCell % 9;
    const column = (area.index - 1) * 3 + Math.floor(localCell / 9);
    return row * 9 + column;
  }

  function catalogueEliminations(area, clues, cells, assetOptions = {}) {
    if (!['band', 'stack'].includes(area.kind)) return null;
    const pattern = canonicalizePattern(areaLocalClues(area, clues, cells));
    global.StormDokuEnsureUccCatalogueLevel?.(
      clues.reduce((count, digit) => count + Boolean(digit), 0), pattern.key,
      assetOptions.assetBase, assetOptions.assetVersion,
    );
    const catalogue = global.StormDokuUccCatalogue;
    if (!catalogue?.records?.length) return null;
    if (!catalogue.recordIndex || catalogue.recordIndex.size !== catalogue.records.length) {
      catalogue.recordIndex = new Map(catalogue.records.map(item => [item.pattern, item]));
    }
    const record = catalogue.recordIndex.get(pattern.key);
    if (!record) return null;
    const inverseCells = new Map(pattern.cellMap.map((canonical, original) => [canonical, original]));
    const inverseDigits = new Map([...pattern.digitMap].map(([original, canonical]) => [canonical, original]));
    const clueDigits = new Set(clues.filter(Boolean));
    const found = new Map();
    for (const item of record.eliminations) {
      const localCell = inverseCells.get(item.cell);
      if (localCell == null) continue;
      const digitList = item.digit === 'other'
        ? Array.from({ length: 9 }, (_, digit) => digit + 1).filter(digit => !clueDigits.has(digit))
        : [inverseDigits.get(item.digit)];
      for (const digit of digitList) {
        if (!digit) continue;
        const key = `${areaGlobalCell(area, localCell)}:${digit}`;
        found.set(key, { cell: areaGlobalCell(area, localCell), digit });
      }
    }
    return [...found.values()];
  }

  function analyzeArea(clues, cells, nodeLimit = 30_000) {
    if (clues.length !== cells.length) return { covered: false, incomplete: false, eliminations: [] };
    if (cells.length === 27 && cells.every((cell, index) => cell === cells[0] + index)
      && cells[0] % 27 === 0) {
      return analyzeBandPermutations(clues, cells, nodeLimit);
    }
    const houseCells = Array.from({ length: 27 }, () => []);
    const cellHouses = cells.map((cell, local) => {
      const row = Math.floor(cell / 9);
      const column = cell % 9;
      const box = Math.floor(row / 3) * 3 + Math.floor(column / 3);
      const houses = [row, 9 + column, 18 + box];
      for (const house of houses) houseCells[house].push(local);
      return houses;
    });
    const values = new Uint16Array(cells.length);
    const blanks = [];
    let named = 0;
    const used = new Uint16Array(27);
    for (const [local, digit] of clues.entries()) {
      if (!digit) {
        blanks.push(local);
        continue;
      }
      if (digit < 1 || digit > 9) return { covered: false, incomplete: false, eliminations: [] };
      const bit = 1 << (digit - 1);
      if (cellHouses[local].some(house => used[house] & bit)) {
        return { covered: false, incomplete: false, eliminations: [] };
      }
      values[local] = bit;
      for (const house of cellHouses[local]) used[house] |= bit;
      named |= bit;
    }

    const unnamed = allDigits ^ named;
    const possible = new Uint16Array(cells.length);
    const supported = new Uint16Array(cells.length);
    const footprints = new Map();
    let nodes = 0;
    let incomplete = false;

    function collect() {
      const namedFootprint = [];
      const unnamedFootprint = [];
      for (let bit = 1; bit <= allDigits; bit <<= 1) {
        let signature = 0;
        for (let house = 0; house < used.length; house++) {
          if (used[house] & bit) signature |= 1 << house;
        }
        (named & bit ? namedFootprint : unnamedFootprint).push(signature);
      }
      unnamedFootprint.sort((a, b) => a - b);
      const key = namedFootprint.concat(unnamedFootprint).join(',');
      // Unnamed digits are symmetric in an isolated pattern. One abstract
      // completion with an unnamed value at a cell represents every concrete
      // relabeling of the unnamed digits at that cell.
      for (const local of blanks) possible[local] |= values[local] & named ? values[local] : unnamed;
      const swappable = unnamedFootprint.some((signature, index) => signature === unnamedFootprint[index - 1]);
      if (!swappable) footprints.set(key, footprints.has(key) ? null : values.slice());
    }

    function available(local, introduced) {
      const fresh = unnamed & ~introduced;
      const options = named | introduced | (fresh & -fresh);
      const forbidden = cellHouses[local].reduce((mask, house) => mask | used[house], 0);
      return options & ~forbidden;
    }

    function bitCount(mask) {
      let count = 0;
      while (mask) {
        mask &= mask - 1;
        count++;
      }
      return count;
    }

    function visit(introduced, remaining) {
      if (++nodes > nodeLimit) {
        incomplete = true;
        return;
      }
      if (!remaining.length) {
        collect();
        return;
      }
      let selected = -1;
      let options = 0;
      let fewest = 10;
      for (const local of remaining) {
        const availableDigits = available(local, introduced);
        const count = bitCount(availableDigits);
        if (!count) return;
        if (count < fewest) {
          selected = local;
          options = availableDigits;
          fewest = count;
          if (count === 1) break;
        }
      }
      const nextRemaining = remaining.filter(local => local !== selected);
      while (options && !incomplete) {
        const bit = options & -options;
        options ^= bit;
        values[selected] = bit;
        for (const house of cellHouses[selected]) used[house] |= bit;
        visit(introduced | (bit & unnamed), nextRemaining);
        for (const house of cellHouses[selected]) used[house] ^= bit;
      }
    }

    visit(0, blanks);
    if (incomplete) return { covered: false, incomplete: true, eliminations: [] };
    let covered = false;
    for (const completion of footprints.values()) {
      if (!completion) continue;
      covered = true;
      for (const local of blanks) supported[local] |= completion[local] & named ? completion[local] : unnamed;
    }
    const eliminations = [];
    if (covered) {
      for (const local of blanks) {
        const removed = possible[local] & ~supported[local];
        for (let digit = 1; digit <= 9; digit++) {
          if (removed & (1 << (digit - 1))) eliminations.push({ cell: cells[local], digit });
        }
      }
    }
    return {
      covered,
      incomplete,
      eliminations,
      // Candidate support over every local completion. Unnamed digits are
      // represented by their full interchangeable orbit under digit relabeling.
      possibleCandidates: Array.from(possible),
    };
  }

  // A band is three complete rows. Generate each row as a permutation while
  // enforcing its columns and boxes incrementally. This exploits the actual
  // band bounds instead of branching independently over all 27 cells.
  function analyzeBandPermutations(clues, cells, nodeLimit) {
    const houseCells = Array.from({ length: 27 }, () => []);
    const cellHouses = cells.map((cell, local) => {
      const row = Math.floor(cell / 9);
      const column = cell % 9;
      const box = Math.floor(row / 3) * 3 + Math.floor(column / 3);
      const houses = [row, 9 + column, 18 + box];
      for (const house of houses) houseCells[house].push(local);
      return houses;
    });
    const rowLocals = Array.from({ length: 3 }, (_, row) =>
      Array.from({ length: 9 }, (_, column) => row * 9 + column));
    const values = new Uint16Array(27);
    const used = new Uint16Array(27);
    const digitColumns = new Uint16Array(9);
    const blanks = [];
    let named = 0;
    for (let local = 0; local < 27; local++) {
      const digit = clues[local];
      if (!digit) {
        blanks.push(local);
        continue;
      }
      if (digit < 1 || digit > 9) return { covered: false, incomplete: false, eliminations: [] };
      const bit = 1 << (digit - 1);
      if (cellHouses[local].some(house => used[house] & bit)) {
        return { covered: false, incomplete: false, eliminations: [] };
      }
      values[local] = bit;
      for (const house of cellHouses[local]) used[house] |= bit;
      digitColumns[digit - 1] |= 1 << (local % 9);
      named |= bit;
    }

    const unnamed = allDigits ^ named;
    const possible = new Uint16Array(27);
    const supported = new Uint16Array(27);
    const footprints = new Map();
    let nodes = 0;
    let incomplete = false;

    function collect() {
      // In a complete band every digit occupies all three rows and all three
      // boxes. Its only varying footprint component is its three columns.
      // Keeping that exact invariant avoids rebuilding 27-house signatures
      // for every complete band assignment.
      const namedFootprint = [];
      const unnamedFootprint = [];
      for (let digit = 0; digit < 9; digit++) {
        (named & (1 << digit) ? namedFootprint : unnamedFootprint).push(digitColumns[digit]);
      }
      unnamedFootprint.sort((a, b) => a - b);
      const key = namedFootprint.concat(unnamedFootprint).join(',');
      for (const local of blanks) possible[local] |= values[local] & named ? values[local] : unnamed;
      const swappable = unnamedFootprint.some((signature, index) => signature === unnamedFootprint[index - 1]);
      if (!swappable) footprints.set(key, footprints.has(key) ? null : values.slice());
    }

    function bitCount(mask) {
      let count = 0;
      while (mask) {
        mask &= mask - 1;
        count++;
      }
      return count;
    }

    function visitRow(row, column, introduced) {
      if (++nodes > nodeLimit) {
        incomplete = true;
        return;
      }
      if (column === 9) {
        if (used[row] !== allDigits) return;
        if (row === 2) {
          collect();
          return;
        }
        visitRow(row + 1, 0, introduced);
        return;
      }

      const local = rowLocals[row][column];
      if (clues[local]) {
        visitRow(row, column + 1, introduced);
        return;
      }
      const fresh = unnamed & ~introduced;
      let options = (named | introduced | (fresh & -fresh)) & ~used[row];
      options &= ~used[9 + column];
      options &= ~used[18 + Math.floor(row / 3) * 3 + Math.floor(column / 3)];
      while (options && !incomplete) {
        const bit = options & -options;
        options ^= bit;
        values[local] = bit;
        const digitIndex = 31 - Math.clz32(bit);
        digitColumns[digitIndex] |= 1 << column;
        for (const house of cellHouses[local]) used[house] |= bit;
        visitRow(row, column + 1, introduced | (bit & unnamed));
        for (const house of cellHouses[local]) used[house] ^= bit;
        digitColumns[digitIndex] ^= 1 << column;
      }
    }

    visitRow(0, 0, 0);
    if (incomplete) return { covered: false, incomplete: true, eliminations: [] };
    let covered = false;
    for (const completion of footprints.values()) {
      if (!completion) continue;
      covered = true;
      for (const local of blanks) {
        supported[local] |= completion[local] & named ? completion[local] : unnamed;
      }
    }
    const eliminations = [];
    if (covered) for (const local of blanks) {
      const removed = possible[local] & ~supported[local];
      for (let digit = 1; digit <= 9; digit++) {
        if (removed & (1 << (digit - 1))) eliminations.push({ cell: cells[local], digit });
      }
    }
    return {
      covered,
      incomplete,
      eliminations,
      possibleCandidates: Array.from(possible),
    };
  }

  function analyzeBand(clues, nodeLimit = 10_000_000) {
    const cells = Array.from({ length: 27 }, (_, cell) => cell);
    const cluedRows = new Set(clues.flatMap((digit, local) => digit ? [Math.floor(cells[local] / 9)] : []));
    if (cluedRows.size < 2) return { covered: false, incomplete: false, eliminations: [] };
    return analyzeArea(clues, cells, nodeLimit);
  }

  function find(givens, grid, candidates, onProgress, assetOptions = {}) {
    const records = [];
    const analyzed = new Map();
    let incomplete = false;
    const areas = areaFamilies();
    for (const [areaIndex, area] of areas.entries()) {
      onProgress?.({ stage: 'Uniqueness Clue Cover', completed: areaIndex, total: areas.length });
      const cells = area.cells;
      const original = cells.map(cell => givens[cell]);
      const placed = cells.map(cell => givens[cell] || grid[cell]);
      for (const clues of [original, placed]) {
        if (clues === placed && placed.every((digit, local) => digit === original[local])) continue;
        const key = `${cells.join(',')}:${clues.join('')}`;
        if (!analyzed.has(key)) {
          const catalogue = catalogueEliminations(area, clues, cells, assetOptions);
          if (catalogue) analyzed.set(key, { covered: true, incomplete: false, eliminations: catalogue, catalogued: true });
          else {
            const nodeLimit = cells.length === 27 ? 10_000_000
              : cells.length === 54 ? 100 : 500;
            analyzed.set(key, analyzeArea(clues, cells, nodeLimit));
          }
        }
        const result = analyzed.get(key);
        incomplete ||= result.incomplete;
        const eliminations = result.eliminations.filter(({ cell, digit }) =>
          !grid[cell] && candidates[cell]?.includes(digit));
        if (!eliminations.length) continue;
        records.push({
          area: area.name,
          proofSource: result.catalogued ? 'catalogue' : 'exact bounded completion search',
          clues: cells.flatMap((cell, local) => clues[local] ? [{ cell, digit: clues[local] }] : []),
          eliminations,
        });
      }
    }
    return { records, incomplete };
  }

  app.uccCore = { analyzeArea, analyzeBand, find, areaFamilies, canonicalizePattern, bandAutomorphisms, catalogueEliminations };
})(typeof window !== 'undefined' ? window : globalThis);
