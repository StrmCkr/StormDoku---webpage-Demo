/* Shared ordered searches and provisional difficulty scores for advanced families. */
(function installAdvancedFamilies(global) {
  const core = global.StormDoku;
  const exocets = ['Plain', 'Plain-Almost', 'Inverse', 'Inverse-Almost', 'Complex',
    'JR', 'JE', 'SR', 'Weak', 'Complex-David', 'Almost'];
  const rectangles = ['1', '2-5', '3', '3-xz', '3-xy', '3-chain', '4', '6', '7', '8', '9'];
  const uniqueModes = [
    ...['UR', 'AUR', 'ExUR', 'AExUR', 'HUR', 'AHUR'].flatMap(family =>
      rectangles.map(type => `${family}:${type}`)),
    ...['BUG', 'BUG-Lite', 'Avoidable-BUG', 'Avoidable-BUG-Lite', 'MUG', 'PUG', 'Reverse-BUG', 'Reverse-BUG-Lite']
      .flatMap(family => (family === 'Reverse-BUG-Lite' ? ['lite']
        : family === 'BUG' ? ['1', 'n', '2,5', '3', '3-xz', '3-xy', '3-chain', '4', '6', '7', '8', '9']
        : family === 'BUG-Lite' ? ['2,5', '3', '3-xz', '3-xy', '3-chain', '4', '6', '7', '8', '9']
        : family.startsWith('Avoidable-BUG') ? ['1', '2,5', '3', '3-xz', '3-xy', '3-chain', '4', '6', '7', '8', '9']
        : family === 'MUG' || family === 'PUG' ? ['1', '2,5', '3', '3-xz', '3-xy', '3-chain', '4', '6', '7', '8', '9']
        : ['2,5', '3', '3-xz', '3-xy', '3-chain', '4', '6', '7', '8', '9'])
        .map(type => `${family}:${type}`)),
    ...['type-1-3-digit', 'type-1-4-digit', 'type-2-4-digit', 'type-3-4-digit',
      'type-4-4-digit', 'type-4-variant', 'dual'].map(type => `Qiu:${type}`),
    'S.D.G.', 'Double Double', 'Pincer–Tuple Guardians', 'Entangled Guardians', 'Layered Entangled Guardians',
    'Uniqueness Clue Cover', 'Symmetrical Placement', 'Anti Symmetrical Placement',
  ];
  // Provisional proof-complexity scores. Type 3 variants follow the subset
  // techniques they use. Avoidable forms add the solved-corner check.
  const rectangleScores = { '1': 3, '2-5': 3.25, '3': 5, '3-xz': 7,
    '3-xy': 8, '3-chain': 10, '4': 3.5, '6': 5.5, '7': 4.25, '8': 6.25, '9': 10.5 };
  const bugScores = { '1': 5, n: 7, '2,5': 6, '3': 7, '3-xz': 8,
    '3-xy': 9, '3-chain': 10, '4': 6.5, '6': 6.75, '7': 7.25, '8': 8.25, '9': 10.5 };
  const otherScores = { 'S.D.G.': 7.5, 'Double Double': 9, 'Pincer–Tuple Guardians': 9.5,
    'Entangled Guardians': 10.5, 'Layered Entangled Guardians': 11.5,
    'Uniqueness Clue Cover': 12.5, 'Symmetrical Placement': 12.75, 'Anti Symmetrical Placement': 12.875 };
  const qiuScores = { 'type-1-3-digit': 6.25, 'type-1-4-digit': 6.5,
    'type-2-4-digit': 6.75, 'type-3-4-digit': 7.5, 'type-4-4-digit': 8.5,
    'type-4-variant': 9, dual: 10 };
  function score(kind, mode, record = null) {
    if (kind === 'parity') return ({ size2: 17, size3: 17.125, large: 17.25 })[mode] ?? 17.25;
    if (kind === 'exocet') return 14.5 + Math.max(0, exocets.indexOf(mode)) * 0.0625;
    const [family, type] = mode.split(':');
    if (['UR', 'AUR', 'ExUR', 'AExUR', 'HUR', 'AHUR'].includes(family)) {
      const avoidable = ['AUR', 'AExUR', 'AHUR'].includes(family) ? 0.25 : 0;
      const hidden = ['HUR', 'AHUR'].includes(family) ? 0.75 : 0;
      const extended = ['ExUR', 'AExUR'].includes(family) ? 1 : 0;
      const size = Number(record?.cells?.length || record?.rectangleCells?.length || 0);
      return (rectangleScores[type] ?? 10.5) + avoidable + hidden + extended
        + (extended && size > 6 ? Math.floor((size - 6) / 2) * 0.25 : 0);
    }
    if (family === 'Qiu') return qiuScores[type] ?? 10;
    if (type && (family.includes('BUG') || family === 'MUG' || family === 'PUG')) {
      const modifier = ({ 'BUG-Lite': 0.5, 'Avoidable-BUG': 0.25,
        'Avoidable-BUG-Lite': 0.75, MUG: 1, PUG: 1.25,
        'Reverse-BUG': 1, 'Reverse-BUG-Lite': 1.5 })[family] || 0;
      return (bugScores[type] ?? (type === 'lite' ? 7 : 10.5)) + modifier;
    }
    return otherScores[mode] ?? 12.75;
  }
  function rankForScore(value) {
    if (value < 1) return 0;
    if (value < 2) return 10;
    if (value === 2) return 20;
    if (value < 3) return 30;
    if (value === 3) return 40;
    if (value < 4) return 50;
    if (value === 4) return 60;
    if (value < 5) return 70;
    if (value < 15) return Math.floor(value) * 10 + 30;
    return value < 17 ? 180 : value < 19 ? 190 : 200;
  }
  function modeForStep(step) {
    if (step?.advancedFamily) return step.advancedFamily;
    const record = step?.uniquenessRecord || step?.qiuRecord || step?.symmetryRecord || step?.exocetRecord || step;
    const tech = String(step?.tech || '');
    if (step?.exocetRecord) {
      const mode = record.mode || 'Plain';
      return { kind: 'exocet', mode: exocets.includes(mode) ? mode : 'Plain' };
    }
    if (tech === 'symmetrical-placement') return { kind: 'uniqueness', mode: 'Symmetrical Placement' };
    if (tech === 'anti-sym') return { kind: 'uniqueness', mode: 'Anti Symmetrical Placement' };
    if (['size2-parity', 'permutation-parity', 'large-parity'].includes(tech))
      return { kind: 'parity', mode: ({ 'size2-parity': 'size2', 'permutation-parity': 'size3', 'large-parity': 'large' })[tech] };
    if (tech.startsWith('qiu-deadly-pattern-'))
      return { kind: 'uniqueness', mode: 'Qiu:' + tech.slice('qiu-deadly-pattern-'.length) };
    if (tech.includes('uniqueness-clue-cover')) return { kind: 'uniqueness', mode: 'Uniqueness Clue Cover' };
    if (record?.doubleDouble) return { kind: 'uniqueness', mode: 'Double Double' };
    if (record?.tuplePincer) return { kind: 'uniqueness', mode: 'Pincer–Tuple Guardians' };
    if (record?.layered || record?.layeredEntangled) return { kind: 'uniqueness', mode: 'Layered Entangled Guardians' };
    if (record?.entangledGuardians) return { kind: 'uniqueness', mode: 'Entangled Guardians' };
    if (record?.doubleGuardian || record?.doubleGuardianProofs) return { kind: 'uniqueness', mode: 'S.D.G.' };
    const label = String(step?.name || record?.classification || record?.name || '');
    let family = /Avoidable Hidden/i.test(label) ? 'AHUR' : /Hidden (?:Unique )?Rectangle/i.test(label) ? 'HUR'
      : /Avoidable Extended/i.test(label) ? 'AExUR' : /Extended Unique Rectangle/i.test(label) ? 'ExUR'
      : /Avoidable (?:Unique )?Rectangle/i.test(label) ? 'AUR' : /Unique Rectangle|Uniqueness Type/i.test(label) ? 'UR'
      : /Reverse.?B\.U\.G.?-Lite/i.test(label) ? 'Reverse-BUG-Lite' : /Reverse.?B\.U\.G/i.test(label) ? 'Reverse-BUG'
      : /Avoidable.*B\.U\.G.?-Lite/i.test(label) ? 'Avoidable-BUG-Lite' : /Avoidable.*B\.U\.G/i.test(label) ? 'Avoidable-BUG'
      : /B\.U\.G.?-Lite/i.test(label) ? 'BUG-Lite' : /B\.U\.G/i.test(label) ? 'BUG'
      : /M\.U\.G/i.test(label) ? 'MUG' : /P\.U\.G/i.test(label) ? 'PUG' : null;
    if (!family) return null;
    const match = label.match(/Type\s*(\d+)/i) || tech.match(/type-(\d+)/);
    let type = match?.[1] || (tech === 'bug-1' ? '1' : tech === 'bug-n' ? 'n' : '1');
    if (type === '2' || type === '5') type = family.includes('BUG') || family === 'MUG' || family === 'PUG' ? '2,5' : '2-5';
    if (type === '3') {
      const variant = /(?:ALS|AHS)[- ]XZ/i.test(label + ' ' + tech) ? 'xz'
        : /(?:ALS|AHS)[- ]XY/i.test(label + ' ' + tech) ? 'xy'
        : /(?:ALS|AHS)[- ]Chain/i.test(label + ' ' + tech) ? 'chain' : '';
      if (variant) type += '-' + variant;
    }
    const mode = family + ':' + type;
    return { kind: 'uniqueness', mode };
  }
  uniqueModes.sort((a, b) => score('uniqueness', a) - score('uniqueness', b));
  function find(kind, mode, candidates, grid, givens, options = {}) {
    if (kind === 'parity') {
      const app = global.StormDokuApp;
      const g = candidates.map((ds, c) => grid?.[c] ? [grid[c]] : ds);
      if (mode === 'size2') return { results: app.size2Parity.find(g, core).records || [] };
      if (mode === 'large') return { results: app.largeParity.find(g, core).records || [] };
      const local = app.permutationParity.find(g, core);
      const cross = app.parityCross.find(g, core);
      const orientations = app.parityOrientations.find(g, core);
      return { results: [...orientations.records, ...cross.records.map(r => ({ ...r, kind: 'cross' })), ...local.records] };
    }
    if (kind === 'exocet') {
      const report = core.exocet.find(candidates, grid, {
      mode, includeUniqueness: options.includeUniqueness === true,
      variantSettings: options.variantSettings, givens, maxResults: 30,
      maxStates: 100000, onProgress: options.onProgress,
      });
      return { ...report, results: (report.results || []).filter(record =>
        !record.requiresUnique || options.includeUniqueness === true) };
    }
    const [family, type] = mode.split(':');
    const opts = { onProgress: options.onProgress };
    const extended = family === 'ExUR' || family === 'AExUR';
    const avoidable = family === 'AUR' || family === 'AExUR' || family === 'AHUR';
    const hidden = family === 'HUR' || family === 'AHUR';
    if (['UR','AUR','ExUR','AExUR','HUR','AHUR'].includes(family)) {
      const stem = hidden ? (avoidable ? 'AvoidableHiddenRectangle' : 'HiddenRectangle')
        : (avoidable ? 'Avoidable' : '') + (extended ? 'Extended' : '') + 'Uniqueness';
      const suffix = ({ '2-5': '2And5', '3-xz': '3Xz', '3-xy': '3Xy', '3-chain': '3AlsChain' })[type] || type;
      if (hidden && type.startsWith('3')) {
        const method = core['find' + stem + 'Type3'];
        return avoidable ? method(candidates, grid, givens, { ...opts, variant: type === '3' ? 'ahs' : type.slice(2) })
          : method(candidates, { ...opts, mode: type === '3' ? 'ahs' : type.slice(2) });
      }
      if (avoidable && type.startsWith('3')) {
        const method = core['find' + stem + 'Type3Als'];
        return method(candidates, grid, givens, { ...opts, variant: type === '3' ? undefined : type.slice(2) });
      }
      if (family === 'ExUR' && type === '9')
        return core.findUniquenessType9(candidates, { ...opts, extended: true });
      const method = 'find' + stem + 'Type' + suffix;
      if (!core[method]) return { results: [] };
      const args = avoidable ? [candidates, grid, givens, opts] : [candidates, opts];
      return core[method](...args);
    }
    if (family === 'BUG' || family === 'BUG-Lite') {
      if (!['1', 'n'].includes(type)) return core.findBugType(candidates, {
        ...opts, type, scope: family === 'BUG-Lite' ? 'lite' : 'full', maxN: 14, maxStates: 100000 });
      return core.findBug(candidates, {
        ...opts, mode: family === 'BUG-Lite' ? 'lite' : type === '1' ? '1' : 'n', maxN: 14, maxStates: 100000 });
    }
    if (family.startsWith('Avoidable-BUG')) return core.findAvoidableBug(candidates, grid, givens,
      { ...opts, type, ...(family.endsWith('Lite') ? { scope: 'lite' } : {}) });
    if (family === 'MUG' || family === 'PUG') return core.findMug(candidates, { ...opts, type, permeable: family === 'PUG' });
    if (family === 'Reverse-BUG' || family === 'Reverse-BUG-Lite') {
      const settings = { ...opts, originalGivens: givens, fixedGrid: grid };
      return family === 'Reverse-BUG-Lite' ? core.findReverseBugLite(candidates, settings)
        : type === '1' || type === 'n' ? core.findReverseBug(candidates, settings)
          : core.findReverseBugType(candidates, { ...settings, type });
    }
    if (family === 'Qiu') return core.findQiuDeadlyPattern(candidates, { ...opts, mode: type, grid, givens });
    if (family === 'S.D.G.') return core.findDoubleGuardianRectangles(candidates, { grid });
    if (family === 'Double Double') return core.findDoubleDoubleTrades(candidates, { grid });
    if (family === 'Pincer–Tuple Guardians') {
      const report = core.findEntangledGuardians(candidates, { grid });
      return { ...report, results: report.results.filter(record => record.tuplePincer) };
    }
    if (family === 'Entangled Guardians' || family === 'Layered Entangled Guardians')
      return core.findEntangledGuardians(candidates, { grid, layeredOnly: family.startsWith('Layered') });
    if (family === 'Uniqueness Clue Cover') {
      if (Object.values(options.variantSettings || {}).some(Boolean)) return { results: [] };
      const check = core.solveDlx(givens, 2, { timeoutMs: 5000 });
      if (check.timedOut || check.count !== 1 || grid.some((digit, cell) => digit && digit !== check.solution[cell]))
        return { results: [] };
      const report = global.StormDokuApp.uccCore.find(givens, grid, candidates, options.onProgress);
      return { ...report, results: report.records.map(record => ({ ...record, name: family })) };
    }
    if (family === 'Symmetrical Placement' && global.StormDokuApp?.symmetricalPlacement)
      return global.StormDokuApp.symmetricalPlacement.find(givens, grid, candidates, core, options.variantSettings);
    if (family === 'Anti Symmetrical Placement' && global.StormDokuApp?.antiSym)
      return global.StormDokuApp.antiSym.find(givens, grid, candidates, core, options.variantSettings);
    return { results: [] };
  }
  global.StormDokuAdvancedFamilies = { exocets, uniqueModes, score, rankForScore, modeForStep, find };
})(globalThis);
