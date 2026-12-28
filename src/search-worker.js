/* StormDoku search worker.
 *
 * This file has no DOM responsibilities. It loads the same solver cores as
 * the page and returns structured-cloneable search results to the UI thread.
 */
importScripts(
  './browser-core.js?v=20261227-31',
  './forcing-core.js?v=20261227-31',
  './imp630-patterns.js?v=20261227-31',
  './imp630-core.js?v=20261227-31',
  './memory-chains-core.js?v=20261227-31',
  './multi-fish-core.js?v=20261227-31',
  './set-tools-core.js?v=20261227-31',
  './pom-core.js?v=20261227-31',
  './als-core.js?v=20261227-31',
  './als-dof-core.js?v=20261227-31',
  './hydra-core.js?v=20261227-31',
  './als-link-core.js?v=20261227-31',
  './ahs-core.js?v=20261227-31',
  './ahs-link-core.js?v=20261227-31',
  './subset-report-core.js?v=20261227-31',
  './mini-sectors-core.js?v=20261227-31',
  './permutation-sign-core.js?v=20261227-31',
  './parity-report-core.js?v=20261227-31',
  './parity-link-core.js?v=20261227-31',
  './fireworks-core.js?v=20261227-31',
  './fireworks-tuples-core.js?v=20261227-31',
  './strong-link-core.js?v=20261227-31',
  './chain-core.js?v=20261227-31',
  './alc-core.js?v=20261227-31',
  './ahs-xy-core.js?v=20261227-31',
  './ahs-dof-core.js?v=20261227-31',
  './msls-core.js?v=20261227-31',
  './chromatic-core.js?v=20261227-31',
  './chromatic-als-core.js?v=20261227-31',
  './guardian-seat-certificate.js?v=20261227-31',
  './uniqueness-core.js?v=20261227-31',
  './bug-core.js?v=20261227-31',
  './mug-core.js?v=20261227-31',
  './bug-types-core.js?v=20261227-31',
  './reverse-bug-core.js?v=20261227-31',
  './reverse-bug-lite-core.js?v=20261227-31',
  './reverse-bug-types-core.js?v=20261227-31',
  './qiu-deadly-pattern-core.js?v=20261227-31',
  './ucc-catalogue-data.js?v=20261227-31',
  './ucc-catalogue-level-index.js?v=20261227-31',
  './ucc-core.js?v=20261227-31',
  './parity-size2-core.js?v=20261227-31',
  './parity-large-core.js?v=20261227-31',
  './permutation-parity-core.js?v=20261227-31',
  './parity-cross-core.js?v=20261227-31',
  './parity-orientation-core.js?v=20261227-31',
  './parity-polarity-core.js?v=20261227-31',
  './app-toy-math.js?v=20261227-31',
  './app-toy-catalog.js?v=20261227-31',
  './app-toy-compatibility.js?v=20261227-31',
  './app-symmetrical-placement.js?v=20261227-31',
  './app-anti-sym.js?v=20261227-31',
  './exocet-core.js?v=20261227-31',
  './exocet-alc-dof-test-core.js?v=20261227-31',
  './exocet-msls-core.js?v=20261227-31',
  './advanced-family-core.js?v=20261227-31',
);

if (!globalThis.StormDokuUccAssetBase) {
  globalThis.StormDokuUccAssetBase = '__STORM_DOKU_UCC_ASSET_BASE__';
}
if (!globalThis.StormDokuUccAssetVersion) {
  globalThis.StormDokuUccAssetVersion = '__STORM_DOKU_UCC_ASSET_VERSION__';
}
const uccAssetBaseNamePrefix = 'StormDokuUccAssetBase:';
if (typeof self.name === 'string' && self.name.startsWith(uccAssetBaseNamePrefix)) {
  try {
    globalThis.StormDokuUccAssetBase = decodeURIComponent(self.name.slice(uccAssetBaseNamePrefix.length));
  } catch {
    // Keep the source bootstrap or per-request URL if the encoded name is malformed.
  }
}
const loadedUccCatalogueBaseBuckets = new Set();
const loadedUccCatalogueLevelBuckets = new Set();
function uccPatternBucket(pattern) {
  let hash = 2166136261;
  for (let index = 0; index < pattern.length; index++) {
    hash = Math.imul(hash ^ pattern.charCodeAt(index), 16777619) >>> 0;
  }
  return String(hash & 63).padStart(2, '0');
}
function loadUccCatalogueLevel(level, pattern, assetBaseOverride, assetVersionOverride) {
  if (typeof pattern !== 'string') return;
  const bucket = uccPatternBucket(pattern);
  const levelKey = `${level}:${bucket}`;
  const baseFiles = loadedUccCatalogueBaseBuckets.has(bucket)
    ? [] : globalThis.StormDokuUccCatalogueBaseBuckets?.[bucket] || [];
  const levelFiles = loadedUccCatalogueLevelBuckets.has(levelKey)
    ? [] : globalThis.StormDokuUccCatalogueLevelIndex?.[level]?.[bucket] || [];
  let base = assetBaseOverride || globalThis.StormDokuUccAssetBase;
  if (!base || base === '__STORM_DOKU_UCC_ASSET_BASE__') {
    if (typeof self.name === 'string' && self.name.startsWith(uccAssetBaseNamePrefix)) {
      try { base = decodeURIComponent(self.name.slice(uccAssetBaseNamePrefix.length)); } catch { /* use protocol fallback */ }
    }
  }
  if (!base || base === '__STORM_DOKU_UCC_ASSET_BASE__') {
    if (self.location.protocol === 'blob:') {
      const requestBase = assetBaseOverride ? 'present' : 'missing';
      const workerBuild = globalThis.StormDokuUccAssetVersion || 'unknown';
      const receivedBase = typeof assetBaseOverride === 'string'
        ? assetBaseOverride.slice(0, 180) : String(assetBaseOverride);
      const resolvedBase = typeof base === 'string' ? base.slice(0, 180) : String(base);
      throw new Error(`U.C.C. catalogue asset base was not provided to the offline worker (build ${workerBuild}; request base ${requestBase}: ${receivedBase}; resolved base: ${resolvedBase}).`);
    }
    base = new URL('./', self.location.href).href;
  }
  const files = [...baseFiles, ...levelFiles];
  const version = assetVersionOverride
    || new URL(self.location.href).searchParams.get('v')
    || globalThis.StormDokuUccAssetVersion;
  if (files.length) {
    importScripts(...files.map(file => {
      const url = new URL(file, base);
      if (version && version !== '__STORM_DOKU_UCC_ASSET_VERSION__') url.searchParams.set('v', version);
      return url.href;
    }));
    const catalogue = globalThis.StormDokuUccCatalogue;
    if (catalogue) catalogue.recordIndex = null;
  }
  loadedUccCatalogueBaseBuckets.add(bucket);
  loadedUccCatalogueLevelBuckets.add(levelKey);
}
globalThis.StormDokuEnsureUccCatalogueLevel = loadUccCatalogueLevel;

const core = globalThis.StormDoku;
const cancelled = new Set();
let chainInventoryCache = null;
let exocetInventoryCache = null;

function candidateGridKey(candidateGrid) {
  return (candidateGrid || []).map(cell => (cell || []).join('')).join('/');
}

function exocetInventory(payload = {}) {
  const candidateGrid = payload.candidateGrid || [];
  const maxAlsCells = Number.isInteger(payload.maxPlainAlsCells)
    ? payload.maxPlainAlsCells : 8;
  const maxAlsDigits = Number.isInteger(payload.maxPlainAlsDigits)
    ? payload.maxPlainAlsDigits : 8;
  const allAls = payload.allAlsInventory === true;
  const variantKey = JSON.stringify(payload.variantSettings || {});
  const key = [candidateGridKey(candidateGrid), variantKey, maxAlsCells, maxAlsDigits, allAls].join('::');
  const candidateKey = candidateGridKey(candidateGrid);
  const cachedChain = chainInventoryCache;
  if (!allAls && cachedChain?.candidateKey === candidateKey
    && cachedChain.variantKey === variantKey
    && cachedChain.alsList
    && cachedChain.alsMaxSizeDOF >= maxAlsCells
    && cachedChain.alsMaxSizeFox >= maxAlsDigits
    && cachedChain.ahsList
    && cachedChain.ahsMaxSize >= 10
    && cachedChain.ahsMaxFox >= 8) {
    exocetInventoryCache = {
      key,
      alsList: cachedChain.alsList,
      ahsList: cachedChain.ahsList,
    };
    return exocetInventoryCache;
  }
  if (!exocetInventoryCache || exocetInventoryCache.key !== key) {
    exocetInventoryCache = {
      key,
      alsList: core.alsConstructor(candidateGrid, {
        maxSizeDOF: maxAlsCells,
        maxSizeFox: maxAlsDigits,
        searchLimit: !allAls,
      }),
      ahsList: core.ahsConstructor(candidateGrid, {
        maxSize: 10,
        maxSizeFox: 8,
      }),
    };
  }
  return exocetInventoryCache;
}

function chainInventory(payload) {
  const candidateGrid = payload.candidateGrid || [];
  const requestedCellCounts = Array.isArray(payload.alsCellCounts)
    ? payload.alsCellCounts.map(Number).filter(Number.isInteger)
    : [];
  const requestedCellCount = Number(payload.alsCellCount);
  const maxRequestedAlsCells = requestedCellCounts.length
    ? Math.max(...requestedCellCounts)
    : Number.isInteger(requestedCellCount) ? requestedCellCount : null;
  const actualAlsMaxSizeDOF = Math.min(
    Number.isInteger(payload.alsMaxSizeDOF) ? payload.alsMaxSizeDOF : 8,
    Number.isInteger(maxRequestedAlsCells) ? Math.max(0, maxRequestedAlsCells - 1) : 8,
  );
  const actualAhsMaxSize = Number.isInteger(payload.ahsMaxDigits)
    ? Math.max(1, payload.ahsMaxDigits - 1)
    : Number.isInteger(payload.ahsMaxSize) ? payload.ahsMaxSize : 8;
  const inventoryKey = [
    candidateGridKey(candidateGrid),
    payload.includeStrong !== false,
    Boolean(payload.includeAls),
    payload.alsMaxSizeDOF ?? '',
    payload.alsMaxSizeFox ?? '',
    payload.alsSearchLimit === true,
    payload.includeAhs === true,
    payload.ahsMaxDof ?? '',
    payload.ahsMaxLinks ?? '',
    payload.ahsMode || 'all',
    payload.ahsSearchLimit === true,
    payload.ahsMaxDigits ?? '',
    payload.ahsMaxSize ?? '',
    payload.ahsMaxCells ?? '',
    payload.ahsMaxFox ?? '',
    payload.ahsMaxNodes ?? '',
    (payload.strongLinkTypes || []).join(','),
    payload.includeAlmostMsls === true,
    payload.includeFirework === true,
    payload.includeParity === true,
    payload.includeAlmostMultiFish === true,
    payload.includeLargeParity === true,
    JSON.stringify(payload.almostFish || {}),
    requestedCellCounts.join(','),
    Number.isInteger(requestedCellCount) ? requestedCellCount : '',
  ].join('::');

  if (!chainInventoryCache || chainInventoryCache.key !== inventoryKey) {
    chainInventoryCache = {
      key: inventoryKey,
      candidateKey: candidateGridKey(candidateGrid),
      variantKey: JSON.stringify(payload.variantSettings || {}),
      alsMaxSizeDOF: actualAlsMaxSizeDOF,
      alsMaxSizeFox: Number.isInteger(payload.alsMaxSizeFox) ? payload.alsMaxSizeFox : 8,
      ahsMaxSize: actualAhsMaxSize,
      ahsMaxFox: Number.isInteger(payload.ahsMaxFox) ? payload.ahsMaxFox : 7,
      strongSet: payload.includeStrong === false ? [] : core.buildStrongLinks(candidateGrid, {
        includeAlmostFish: (payload.strongLinkTypes || []).includes(7),
        includeAlmostMsls: payload.includeAlmostMsls === true,
    includeFirework: payload.includeFirework === true,
    includeParity: payload.includeParity === true,
    includeAlmostMultiFish: payload.includeAlmostMultiFish === true,
    includeLargeParity: payload.includeLargeParity === true,
        strongLinkTypes: payload.strongLinkTypes,
        almostFish: { grid: [...(payload.fixedGrid || [])], ...(payload.almostFish || {}) },
      }),
      alsList: payload.includeAls
        ? core.alsConstructor(candidateGrid, {
            ...(Number.isInteger(payload.alsMaxSizeDOF) || Number.isInteger(maxRequestedAlsCells)
              ? { maxSizeDOF: Math.min(...[
                  Number.isInteger(payload.alsMaxSizeDOF) ? payload.alsMaxSizeDOF : 8,
                  Number.isInteger(maxRequestedAlsCells) ? Math.max(0, maxRequestedAlsCells - 1) : 8,
                ]) }
              : {}),
            ...(Number.isInteger(payload.alsMaxSizeFox)
              ? { maxSizeFox: payload.alsMaxSizeFox }
              : {}),
            searchLimit: payload.alsSearchLimit === true,
          })
        : null,
      ahsList: payload.includeAhs
        ? core.ahsConstructor(candidateGrid, {
            includeComposite: true,
            maxSize: Number.isInteger(payload.ahsMaxDigits)
              ? Math.max(1, payload.ahsMaxDigits - 1)
              : (Number.isInteger(payload.ahsMaxSize) ? payload.ahsMaxSize : 8),
            maxSizeFox: Number.isInteger(payload.ahsMaxFox) ? payload.ahsMaxFox : 7,
            searchLimit: payload.ahsSearchLimit === true,
            ...(Number.isInteger(payload.ahsMaxNodes) && payload.ahsMaxNodes > 0
              ? { maxResults: payload.ahsMaxNodes }
              : {}),
          }).filter(ahs => payload.ahsMaxCells == null
            || (ahs.ahsAllCells || []).length <= Number(payload.ahsMaxCells))
          .filter(ahs => payload.ahsMaxDigits == null
            || (ahs.ahsDigits || []).length <= Number(payload.ahsMaxDigits))
        : null,
      linkSets: new Map(),
    };
  }

  if (!payload.includeAls && !payload.includeAhs) {
    return {
      strongSet: chainInventoryCache.strongSet,
      alsList: null,
      alsLinkSet: null,
      ahsList: chainInventoryCache.ahsList,
      ahsLinkSet: null,
    };
  }

  const requestedMaxLinks = Number(payload.limits?.maxAlsLinks);
  const maxLinks = Number.isInteger(requestedMaxLinks) && requestedMaxLinks > 0
    ? requestedMaxLinks
    : undefined;
  const requestedMaxDigits = Number(payload.alsMaxDigits);
  const maxDigits = Number.isInteger(requestedMaxDigits) && requestedMaxDigits > 0
    ? requestedMaxDigits
    : null;
  const cellCount = payload.alsCellCount == null ? '*' : payload.alsCellCount;
  const cellCounts = Array.isArray(payload.alsCellCounts)
    ? new Set(payload.alsCellCounts.map(Number))
    : null;
  const linkMode = payload.alsLinkMode || 'all';
  const ahsMaxDigits = Number.isInteger(Number(payload.ahsMaxDigits))
    ? Math.max(2, Number(payload.ahsMaxDigits))
    : null;
  const ahsMaxDof = Number.isInteger(Number(payload.ahsMaxDof))
    ? Math.max(1, Number(payload.ahsMaxDof))
    : 3;
  const ahsMaxLinks = Number.isInteger(Number(payload.ahsMaxLinks))
    ? Math.max(1, Number(payload.ahsMaxLinks))
    : maxLinks;
  const linkKey = `${cellCount}:${[...(cellCounts || [])].join(',')}:${linkMode}:${maxDigits}:${maxLinks}:${payload.includeAhs === true}:${ahsMaxDigits}:${ahsMaxDof}:${ahsMaxLinks}`;
  let cachedLinks = chainInventoryCache.linkSets.get(linkKey);
  if (!cachedLinks) {
    const digitFilter = als => maxDigits == null
      || (als.alsDigits || []).length <= maxDigits;
    const alsList = payload.includeAls
      ? (cellCount === '*' && !cellCounts
        ? chainInventoryCache.alsList.filter(digitFilter)
        : chainInventoryCache.alsList.filter(als => (cellCounts
          ? cellCounts.has((als.alsAllCells || []).length)
          : (als.alsAllCells || []).length === cellCount)
          && digitFilter(als)))
      : null;
    const alsLinkSet = payload.includeAls
      ? core.buildAlsLinks(candidateGrid, {
          alsList,
          strictSingleCommon: true,
          xzOnly: linkMode === 'xz-only',
          maxLinks,
        })
      : null;
    const ahsLinkSet = payload.includeAhs
      ? core.buildAhsLinks(candidateGrid, {
          ahsList: chainInventoryCache.ahsList.filter(ahs => ahsMaxDigits == null
            || (ahs.ahsDigits || []).length <= ahsMaxDigits),
          strongLinkSet: payload.includeStrong === false ? [] : chainInventoryCache.strongSet,
          minDof: 1,
          maxDof: ahsMaxDof,
          mode: payload.ahsMode,
          strictSingleCommon: false,
          maxLinks: ahsMaxLinks,
        })
      : null;
    cachedLinks = { alsList, alsLinkSet, ahsLinkSet };
    chainInventoryCache.linkSets.set(linkKey, cachedLinks);
  }

  return {
    strongSet: chainInventoryCache.strongSet,
    alsList: cachedLinks.alsList,
    alsLinkSet: cachedLinks.alsLinkSet,
    ahsList: chainInventoryCache.ahsList,
    ahsLinkSet: cachedLinks.ahsLinkSet,
  };
}

function reportError(id, error) {
  self.postMessage({
    id,
    error: error instanceof Error ? error.message : String(error),
  });
}

function runSimple(payload, onProgress = null) {
  if (payload.directType === 'box-line') {
    return core.boxLineStep(payload.candidateGrid);
  }
  if (payload.subsetOnly) {
    const enabledTechniques = new Set(payload.moveTypes || []);
    return core.genericSubsetOrFishStep(payload.candidateGrid, { enabledTechniques });
  }
  const fishOptions = {
    ...(payload.fishOptions || {}),
    grid: [...(payload.fixedGrid || [])],
    omissionFishSearch: core.omissionFishStep,
    enabledTechniques: new Set(payload.moveTypes || []),
    onProgress,
  };
  return core.genericSubsetOrFishStep(payload.candidateGrid, fishOptions);
}

function runFish(payload) {
  return core.findOmissionFishReports(payload.candidateGrid, {
    ...(payload.options || {}),
    grid: [...(payload.fixedGrid || [])],
  });
}

function runChains(payload, onProgress = null) {
  const candidateGrid = payload.candidateGrid;
  if (payload.ahsMode === 'xy') {
    const pure = core.findAhsXyChains(candidateGrid, {
      maxSize: payload.ahsMaxSize,
      maxSizeFox: payload.ahsMaxFox,
      maxNodes: payload.ahsMaxNodes,
      maxTriples: payload.maxTriples,
      maxChains: payload.limits?.maxChains,
      onProgress,
    });
    const mixed = core.findAhsMixedChains(candidateGrid, {
      mode: 'xy',
      maxChains: payload.limits?.maxChains,
      onProgress,
    });
    return { chains: [...pure.chains, ...mixed.chains],
      stats: { ...pure.stats, mixed: mixed.stats } };
  }
  const strongLinkTypes = payload.strongLinkTypes || [];
  const includeAls = Boolean(payload.includeAls);
  const requestedLimits = payload.limits || {};
  const interactiveDeepLimits = payload.budget === 'interactive' && payload.maxDepth >= 5
    ? {
      maxChains: Math.min(requestedLimits.maxChains ?? 500, 500),
      maxResultAttempts: Math.min(requestedLimits.maxResultAttempts ?? 5000, 5000),
      maxResultAttemptsPerStart: Math.min(requestedLimits.maxResultAttemptsPerStart ?? 150, 150),
      maxStates: Math.min(requestedLimits.maxStates ?? 12000, 12000),
      maxQueue: Math.min(requestedLimits.maxQueue ?? 12000, 12000),
      maxBranching: Math.min(requestedLimits.maxBranching ?? 150, 150),
      maxStartViews: Math.min(requestedLimits.maxStartViews ?? 500, 500),
      maxAlsLinks: Math.min(requestedLimits.maxAlsLinks ?? 1500, 1500),
    }
    : {};
  const limits = payload.budget === 'interactive' && payload.maxDepth >= 5
    ? {
      ...requestedLimits,
      ...interactiveDeepLimits,
    }
    : payload.maxDepth >= 8
    ? {
      ...requestedLimits,
      maxStates: Math.min(requestedLimits.maxStates ?? 30000, 30000),
      maxQueue: Math.min(requestedLimits.maxQueue ?? 30000, 30000),
      maxBranching: Math.min(requestedLimits.maxBranching ?? 250, 250),
      maxStartViews: Math.min(requestedLimits.maxStartViews ?? 900, 900),
      maxAlsLinks: Math.min(requestedLimits.maxAlsLinks ?? 3000, 3000),
    }
    : requestedLimits;
  const inventory = chainInventory(payload);
  const strongSet = inventory.strongSet;
  const alsList = includeAls ? inventory.alsList : null;
  const alsLinkSet = includeAls ? inventory.alsLinkSet : null;
  const filteredAlsLinkSet = payload.alsModuleKinds && alsLinkSet
    ? alsLinkSet.map(bucket => bucket.filter(link => payload.alsModuleKinds.includes(link.moduleKind)))
    : alsLinkSet;
  const scopedAlsLinkSet = payload.alsLinkMode === 'rcc-only' && filteredAlsLinkSet
    ? filteredAlsLinkSet.map((bucket, index) => index === core.ALS_RCC ? bucket : [])
    : filteredAlsLinkSet;
  const chromaticLinkSet = payload.includeChromatic
    ? (payload.chromaticLinkSet || runChromaticChainLinks({
      candidateGrid,
      ...(payload.chromaticOptions || {}),
      maxResults: payload.chromaticOptions?.maxResults || 120,
    }).links)
    : [];

  const report = core.findAicChains(candidateGrid, {
    onProgress,
    strongLinkSet: strongSet,
    alsList,
    alsLinkSet: scopedAlsLinkSet,
    ahsList: payload.includeAhs ? inventory.ahsList : null,
    ahsLinkSet: payload.includeAhs ? inventory.ahsLinkSet : null,
    includeAls,
    strongLinkTypes,
    maxDepth: payload.maxDepth,
    maxChains: limits.maxChains,
    maxResultAttempts: limits.maxResultAttempts,
    maxResultAttemptsPerStart: limits.maxResultAttemptsPerStart,
    maxStates: limits.maxStates,
    maxQueue: limits.maxQueue,
    maxBranching: limits.maxBranching,
    maxStartViews: limits.maxStartViews,
    maxAlsLinks: limits.maxAlsLinks,
    maxAhsLinks: limits.maxAhsLinks,
    includeAhs: payload.includeAhs === true,
    excludePureAhs: payload.excludePureAhs === true,
    includeHydra: payload.includeHydra === true,
    hydraLinkSet: payload.hydraLinkSet || [],
    includeChromatic: payload.includeChromatic === true,
    includeAlmostMsls: payload.includeAlmostMsls === true,
    includeFirework: payload.includeFirework === true,
    includeParity: payload.includeParity === true,
    includeAlmostMultiFish: payload.includeAlmostMultiFish === true,
    includeLargeParity: payload.includeLargeParity === true,
    chromaticLinkSet,
  });

  // The UI only needs chain data and statistics for generator ranking. Keeping
  // the large graph/link indexes in the worker avoids a needless clone.
  return {
    chains: report.chains || [],
    stats: report.stats || {},
  };
}

function runAlsXz(payload, onProgress = null) {
  return runChains({
    ...payload,
    includeAls: true,
    includeAhs: false,
    alsLinkMode: 'xz-only',
    alsModuleKinds: ['ALS_XZ'],
  }, onProgress);
}

function runChromaticChainLinks(payload) {
  const options = {
    unitType: payload.unitType || 'box',
    minSectors: Math.max(4, Number(payload.minSectors) || 4),
    maxSectors: Math.min(6, Math.max(4, Number(payload.maxSectors) || 6)),
    minDigits: Math.max(2, Number(payload.minDigits) || 2),
    maxDigits: Math.min(6, Math.max(2, Number(payload.maxDigits) || 5)),
    maxCells: Math.max(12, Number(payload.maxCells) || 32),
    maxResults: Math.min(500, Math.max(1, Number(payload.maxResults) || 200)),
    maxTests: Math.max(1000, Number(payload.maxTests) || 50000),
  };
  const plain = globalThis.StormChromaticCore.find(payload.candidateGrid, options);
  const als = globalThis.StormChromaticAlsCore.find(payload.candidateGrid, options);
  const records = [...(plain.results || []), ...(als.results || [])];
  return {
    links: globalThis.StormChromaticCore.buildChromaticType3Links(
      payload.candidateGrid, records,
    ),
    stats: {
      records: records.length,
      plain: plain.results?.length || 0,
      als: als.results?.length || 0,
    },
  };
}

function extendedGuardianOptions(payload) {
  if (!payload.includeChromatic || payload.chromaticLinkSet) return payload;
  return { ...payload, chromaticLinkSet: runChromaticChainLinks({ candidateGrid: payload.candidateGrid,
    ...(payload.chromaticOptions || {}) }).links };
}

function hydraAicParticipants(payload, alsList, onProgress = null, forChaining = false) {
  payload = extendedGuardianOptions(payload);
  const strongLinkTypes = Array.isArray(payload.strongLinkTypes)
    ? payload.strongLinkTypes
    : [0, 1, 2, 3, 4];
  const strongLinkSet = core.buildStrongLinks(payload.candidateGrid, { strongLinkTypes,
    includeAlmostMsls: payload.includeAlmostMsls === true,
    includeFirework: payload.includeFirework === true,
    includeParity: payload.includeParity === true,
    includeAlmostMultiFish: payload.includeAlmostMultiFish === true,
    includeLargeParity: payload.includeLargeParity === true,
    includeAlmostFish: strongLinkTypes.includes(7) && payload.includeAlmostFish !== false,
    almostFish: payload.almostFish || {} });
  const alsLinkSet = core.buildAlsLinks(payload.candidateGrid, {
    alsList,
    strictSingleCommon: true,
    maxLinks: payload.maxAlsLinks,
  });
  const includeAhs = payload.includeAhs !== false;
  const ahsList = includeAhs ? core.ahsConstructor(payload.candidateGrid, {
    includeComposite: true,
    maxSize: Math.max(1, Number(payload.maxDigits) - 1 || 4),
    maxSizeFox: Math.max(1, Number(payload.maxDigits) - 1 || 4),
  }) : [];
  const ahsLinkSet = includeAhs ? core.buildAhsLinks(payload.candidateGrid, {
    ahsList,
    strongLinkSet,
    minDof: 1,
    maxDof: 3,
    strictSingleCommon: false,
    maxLinks: payload.maxAhsLinks || 5000,
  }) : [];
  const participants = [];
  let aicChainsChecked = 0;
  const maxParticipants = Math.max(1, Number(payload.maxParticipants) || 2000);
  const maxChains = Math.min(2000, Math.max(1, Number(payload.maxAicChains) || 500));
  for (const auxiliary of alsList) {
    if (participants.length >= maxParticipants) break;
    const aicReport = core.findAicChains(payload.candidateGrid, {
      onProgress,
      strongLinkSet,
      alsList,
      alsLinkSet,
      includeAls: true,
      ahsList,
      ahsLinkSet,
      includeAhs,
      includeChromatic: payload.includeChromatic === true, chromaticLinkSet: payload.chromaticLinkSet || [],
      includeAlmostMsls: payload.includeAlmostMsls === true,
    includeFirework: payload.includeFirework === true,
    includeParity: payload.includeParity === true,
    includeAlmostMultiFish: payload.includeAlmostMultiFish === true,
    includeLargeParity: payload.includeLargeParity === true,
      collectAlsBranches: forChaining,
      maxAlsBranches: maxParticipants,
      strongLinkTypes,
      startNodeIds: [auxiliary.uniqueID || auxiliary.id],
      startNodeCells: auxiliary.alsAllCells || auxiliary.cells || [],
      maxDepth: Math.max(2, Number(payload.aicDepth) || 4),
      maxChains,
    });
    const chains = [...(aicReport.chains || []), ...(aicReport.alsBranches || [])];
    aicChainsChecked += chains.length;
    // Resolve every ALS touched by the walk.  A branch may start at an
    // auxiliary and arrive at the hub or another auxiliary; limiting this
    // list to the start node prevents those endpoints becoming Hydra nodes.
    participants.push(...core.hydraParticipantsFromAicChains(
      payload.candidateGrid,
      chains,
      alsList,
      alsLinkSet,
      { maxParticipants: maxParticipants - participants.length, forChaining },
    ));
  }
  return { participants, aicChainsChecked };
}

function normaliseHydraAhsNodes(ahsList = []) {
  return ahsList.map((ahs, index) => ({
    ...ahs,
    source: ahs,
    family: 'AHS',
    id: ahs.uniqueID || `ahs-${index}`,
    uniqueID: ahs.uniqueID || `ahs-${index}`,
    cells: [...(ahs.ahsAllCells || [])],
    digits: [...(ahs.ahsDigits || [])],
    sector: ahs.ahsSector,
    dof: Number.isInteger(ahs.ahsDOF) ? ahs.ahsDOF : 0,
    rccList: (ahs.rccList || []).flatMap(rcc =>
      (rcc.rccDigits || []).map(digit => ({
        digit,
        cells: [rcc.rccCell],
        sectors: [...(rcc.rccSectors || [])],
      }))),
  }));
}

function hydraFamilyParticipants(payload, family, sourceNodes, onProgress = null, mixed = null) {
  payload = extendedGuardianOptions(payload);
  const strongLinkTypes = Array.isArray(payload.strongLinkTypes)
    ? payload.strongLinkTypes : [0, 1, 2, 3, 4];
  const strongLinkSet = core.buildStrongLinks(payload.candidateGrid, { strongLinkTypes,
    includeAlmostMsls: payload.includeAlmostMsls === true,
    includeFirework: payload.includeFirework === true,
    includeParity: payload.includeParity === true,
    includeAlmostMultiFish: payload.includeAlmostMultiFish === true,
    includeLargeParity: payload.includeLargeParity === true,
    includeAlmostFish: strongLinkTypes.includes(7) && payload.includeAlmostFish !== false,
    almostFish: payload.almostFish || {} });
  const isAhs = family === 'AHS';
  const alsList = mixed?.als || (isAhs ? [] : sourceNodes.filter(node => node.family !== 'AHS'));
  const ahsList = mixed?.ahs || (isAhs ? sourceNodes : []);
  const alsLinkSet = alsList.length ? core.buildAlsLinks(payload.candidateGrid, {
    alsList, strictSingleCommon: true, maxLinks: payload.maxAlsLinks,
  }) : [];
  const ahsLinkSet = ahsList.length ? core.buildAhsLinks(payload.candidateGrid, {
    ahsList: ahsList.map(node => node.source || node), strongLinkSet,
    minDof: 1, maxDof: 3, strictSingleCommon: false,
    maxLinks: payload.maxAhsLinks || 5000,
  }) : [];
  const links = family === 'AHS' ? ahsLinkSet : alsLinkSet;
  const participants = [];
  let aicChainsChecked = 0;
  let truncated = false;
  const maxParticipants = Math.max(1, Number(payload.maxParticipants) || 2000);
  const maxChains = Math.min(2000, Math.max(1, Number(payload.maxAicChains) || 500));
  {
    const report = core.findAicChains(payload.candidateGrid, {
      onProgress, strongLinkSet, alsList, alsLinkSet, includeAls: !!alsList.length,
      ahsList: ahsList.map(node => node.source || node), ahsLinkSet,
      includeAhs: !!ahsList.length, includeAlc: !!mixed, alcOnly: !!mixed,
      includeStrong: !mixed || strongLinkTypes.includes(7),
      strongLinkTypes: mixed ? (strongLinkTypes.includes(7) ? [7] : []) : strongLinkTypes,
      includeChromatic: payload.includeChromatic === true, chromaticLinkSet: payload.chromaticLinkSet || [],
      collectAlsBranches: true,
      maxAlsBranches: maxParticipants, strongLinkTypes,
      startFamilies: [family],
      maxDepth: Math.max(2, Number(payload.aicDepth) || 4),
      maxChains,
      maxStates: Math.max(1000, Number(payload.maxAicStates) || 30000),
      maxQueue: 10000,
      maxResultAttempts: 10000,
      maxStartViews: 500,
      skipAhsPlacementVerification: true,
    });
    const chains = [...(report.chains || []), ...(report.alsBranches || [])]
      .filter(chain => chain.steps?.some(step => step.family === family));
    truncated = !!report.stats?.truncated;
    aicChainsChecked += chains.length;
    participants.push(...core.hydraParticipantsFromAicChains(
      payload.candidateGrid, chains, sourceNodes, links,
      { maxParticipants: maxParticipants - participants.length, forChaining: true, family,
        linkSets: report.linkSets },
    ));
  }
  return { participants, aicChainsChecked, truncated };
}

function runHydraFamily(payload, family, onProgress = null) {
  payload = extendedGuardianOptions(payload);
  const maxDigits = Math.min(9, Math.max(2, Number(payload.maxDigits) || 9));
  const maxAuxiliary = Math.min(9, Math.max(1, Number(payload.maxAuxiliary) || 9));
  const alsList = family === 'AHS' ? [] : core.alsConstructor(payload.candidateGrid, {
    maxSizeDOF: maxDigits - 1, maxSizeFox: maxDigits - 1,
  }).map(node => ({ ...node, source: node, family: 'ALS', sector: node.alsSector, cells: node.alsAllCells, digits: node.alsDigits,
    dof: node.alsDOF, id: node.uniqueID }));
  const ahsList = normaliseHydraAhsNodes(core.ahsConstructor(payload.candidateGrid, {
    includeComposite: true,
    maxSize: Math.min(8, maxDigits), maxSizeFox: Math.min(7, maxDigits - 1),
  }));
  const sourceNodes = family === 'ALS' ? alsList : family === 'AHS' ? ahsList : [...alsList, ...ahsList];
  const participantFamily = family === 'ALC' ? null : family;
  const mixed = family === 'ALC' ? { als: alsList, ahs: ahsList } : null;
  const reports = participantFamily
    ? [hydraFamilyParticipants(payload, participantFamily, sourceNodes, onProgress)]
    : ['ALS', 'AHS'].map(f => hydraFamilyParticipants(payload, f, f === 'ALS' ? alsList : ahsList, onProgress, mixed));
  const aic = { participants: reports.flatMap(r => r.participants),
    aicChainsChecked: reports.reduce((sum, r) => sum + r.aicChainsChecked, 0) };
  const searchHydra = core.findHydraRootDof;
  const report = searchHydra(payload.candidateGrid, {
    sourceNodes,
    participants: aic.participants,
    nodeFamilies: family === 'ALC' ? ['ALS', 'AHS'] : [family],
    families: family === 'ALC' ? ['ALS', 'AHS'] : [family],
    maxDigits, maxAuxiliary, maxResults: payload.maxResults,
    maxCollections: payload.maxCollections, maxVisits: payload.maxVisits,
    maxProofStates: payload.maxProofStates, maxRoots: payload.maxRoots,
    maxDof: payload.maxDof, maxAhsCells: payload.maxAhsCells,
    requireVerifiedParticipants: payload.requireVerifiedParticipants !== false,
    name: `Hydra ${family} DOF`, type: `HYDRA_${family}_DOF`, family,
  });
  return { ...report, stats: { ...(report.stats || {}),
    truncated: !!report.stats?.truncated || reports.some(r => r.truncated), aicChainsChecked: aic.aicChainsChecked,
    hydraParticipants: aic.participants.length } };
}

function runHydraAhsDof(payload, onProgress = null) {
  return runHydraFamily(payload, 'AHS', onProgress);
}

function runHydraAlcDof(payload, onProgress = null) {
  return runHydraFamily(payload, 'ALC', onProgress);
}

function runHydraAlsDof(payload, onProgress = null) {
  const maxDigits = Math.min(9, Math.max(2, Number(payload.maxDigits) || 9));
  const maxAuxiliary = Math.min(9, Math.max(1, Number(payload.maxAuxiliary) || 9));
  const alsList = core.alsConstructor(payload.candidateGrid, {
    maxSizeDOF: maxDigits - 1,
    maxSizeFox: maxDigits - 1,
  });
  const includeHydra = payload.includeHydra !== false;
  const aic = includeHydra
    ? hydraAicParticipants(payload, alsList, onProgress, true)
    : { participants: [], aicChainsChecked: 0 };
  const participants = aic.participants;
  const report = core.findHydraAlsDof(payload.candidateGrid, {
    alsList,
    participants: payload.participants?.length ? payload.participants : participants,
    maxDigits,
    maxAuxiliary,
    maxResults: payload.maxResults,
    requireVerifiedParticipants: payload.requireVerifiedParticipants !== false,
    families: payload.families,
    includeHydra,
  });
  return {
    ...report,
    stats: {
      ...(report.stats || {}),
      aicChainsChecked: aic.aicChainsChecked,
      hydraParticipants: participants.length,
    },
  };
}


function runAlsDof(payload) {
  const maxDigits = Math.min(9, Math.max(2, Number(payload.maxDigits) || 9));
  const maxAuxiliary = Math.min(9, Math.max(1, Number(payload.maxAuxiliary) || 9));
  const alsList = core.alsConstructor(payload.candidateGrid, {
    maxSizeDOF: maxDigits - 1,
    maxSizeFox: maxDigits - 1,
  });
  const includeHydra = payload.includeHydra === true;
  const aic = includeHydra
    ? hydraAicParticipants(payload, alsList, null, true)
    : { participants: [], aicChainsChecked: 0 };
  const raw = core.findAlsDofNets(payload.candidateGrid, {
    alsList,
    maxAuxiliary,
    maxDigits,
    maxResults: payload.maxResults || 5000,
    includeChain: true,
    includeHydra,
    participants: aic.participants,
  });
  const accepted = [];
  const rejected = [];
  for (const result of raw.results || []) {
    const verification = core.verifyAlsDofNet(payload.candidateGrid, result, { alsList });
    if (verification.ok) accepted.push({ ...result, verification });
    else rejected.push({ result, verification });
  }
  return {
    ...raw,
    results: accepted,
    rejectedResults: rejected,
    stats: {
      ...(raw.stats || {}),
      aicChainsChecked: aic.aicChainsChecked,
      verifierChecked: (raw.results || []).length,
      verifierRejected: rejected.length,
    },
  };
}

function runAlsDofChain(payload, onProgress = null) {
  const maxDigits = Math.min(9, Math.max(2, Number(payload.maxDigits) || 5));
  const maxAuxiliary = Math.min(9, Math.max(1, Number(payload.maxAuxiliary) || 5));
  const alsList = core.alsConstructor(payload.candidateGrid, {
    maxSizeDOF: maxDigits - 1,
    maxSizeFox: maxDigits - 1,
  });
  const includeHydra = payload.includeHydra !== false;
  const aic = includeHydra
    ? hydraAicParticipants(payload, alsList, onProgress, true)
    : { participants: [], aicChainsChecked: 0 };
  onProgress?.({ stage: 'als-dof-chain' });
  const raw = core.findAlsDofChains(payload.candidateGrid, {
    onProgress,
    alsList,
    maxAuxiliary,
    maxDigits,
    maxResults: Math.min(5000, Math.max(1, Number(payload.maxResults) || 500)),
    includePathChain: false,
    includeHydra,
    participants: payload.participants || aic.participants,
  });
  const accepted = [];
  const rejected = [];
  for (const result of raw.results || []) {
    const verification = core.verifyAlsDofNet(payload.candidateGrid, result, { alsList });
    if (verification.ok) accepted.push({ ...result, verification });
    else rejected.push({ result, verification });
  }
  return {
    ...raw,
    results: accepted,
    rejectedResults: rejected,
    stats: {
      ...(raw.stats || {}),
      aicChainsChecked: aic.aicChainsChecked,
      verifierChecked: (raw.results || []).length,
      verifierRejected: rejected.length,
    },
  };
}

function runAhsDof(payload) {
  const ahsList = core.ahsConstructor(payload.candidateGrid, {
    includeComposite: true,
    maxSize: Number.isInteger(payload.maxAhsSize) ? payload.maxAhsSize : 8,
    maxSizeFox: Number.isInteger(payload.maxAhsFox) ? payload.maxAhsFox : 7,
  });
  const raw = core.findAhsDofNets(payload.candidateGrid, {
    ahsList,
    minDof: payload.minDof,
    maxDof: payload.maxDof,
    maxAhsSize: payload.maxAhsSize,
    maxAhsFox: payload.maxAhsFox,
    maxCells: payload.maxCells,
    maxAuxiliary: payload.maxAuxiliary,
    maxResults: payload.maxResults,
  });
  const accepted = [];
  const rejected = [];
  for (const result of raw.results || []) {
    const verification = core.verifyAhsDofNet(payload.candidateGrid, result);
    if (verification.ok) accepted.push({ ...result, verification });
    else rejected.push({ result, verification });
  }
  return {
    ...raw,
    results: accepted,
    rejectedResults: rejected,
    stats: {
      ...(raw.stats || {}),
      verifierChecked: (raw.results || []).length,
      verifierRejected: rejected.length,
    },
  };
}

function runAhsDofChain(payload) {
  const ahsList = core.ahsConstructor(payload.candidateGrid, {
    includeComposite: true,
    maxSize: Number.isInteger(payload.maxAhsSize) ? payload.maxAhsSize : 8,
    maxSizeFox: Number.isInteger(payload.maxAhsFox) ? payload.maxAhsFox : 7,
  });
  const netReport = core.findAhsDofNets(payload.candidateGrid, {
    ahsList,
    minDof: payload.minDof,
    maxDof: payload.maxDof,
    maxAhsSize: payload.maxAhsSize,
    maxAhsFox: payload.maxAhsFox,
    maxCells: payload.maxCells,
    maxAuxiliary: payload.maxAuxiliary,
    maxResults: payload.maxNetResults || 2000,
  });
  const raw = core.findAhsDofChains(payload.candidateGrid, {
    netReport,
    maxDepth: payload.maxDepth,
    maxResults: payload.maxResults || 500,
  });
  const accepted = [];
  const rejected = [];
  for (const result of raw.results || []) {
    const verification = core.verifyAhsDofChain(payload.candidateGrid, result);
    if (verification.ok) accepted.push({ ...result, verification });
    else rejected.push({ result, verification });
  }
  const hydraReport = payload.includeHydra === true
    ? runHydraAhsDof({ ...payload, maxDigits: payload.maxAhsSize || 8,
      maxAhsCells: payload.maxCells, aicDepth: payload.maxDepth }, onProgress)
    : null;
  return {
    ...raw,
    results: accepted,
    hydraReport,
    rejectedResults: rejected,
    stats: {
      ...(raw.stats || {}),
      verifierChecked: (raw.results || []).length,
      verifierRejected: rejected.length,
    },
  };
}

function runAlcXz(payload, onProgress = null) {
  return core.findAlcXz(payload.candidateGrid, { ...payload, onProgress });
}

function runAlcXy(payload, onProgress = null) {
  return core.findAlcXy(payload.candidateGrid, { ...payload, onProgress });
}

function runAlcChain(payload, onProgress = null) {
  return core.findAlcChain(payload.candidateGrid, { ...payload, onProgress });
}

function runAlcDof(payload, onProgress = null) {
  const report = core.findAlcDofChains(payload.candidateGrid, { ...payload, onProgress });
  return payload.includeHydra === true
    ? { ...report, hydraReport: runHydraAlcDof({ ...payload, maxDigits: payload.maxAlsDigits || 5,
      maxAuxiliary: payload.maxAlsAuxiliary || 5, maxDof: payload.maxAhsDof || 3 }, onProgress) }
    : report;
}

function runToyAutomorph(payload, onProgress) {
  const { toyMath: math, toyCatalog: catalog, toyCompatibility: compatibility } = globalThis.StormDokuApp;
  const { comparison, familyNames, fullFamilySearch, variantSettings = {} } = payload;
  onProgress({ stage: 'canonicalizing' });
  const { columnMaps } = math.cachedMiniLexLayoutMaps();
  const best = math.miniLexCanonicalize(comparison.source, columnMaps, math.permutations([0, 1, 2]), {
    orientedRows: math.miniLexOrientedRows, rowMasks: math.miniLexRowMasks,
    bestRowMaps: math.miniLexBestRowMaps, compare: math.compareNumberArrays, normalize: math.digitNormalizeDetails,
  });
  if (!best) return { miniLex: null, search: null };
  const miniLex = { key: best.key, values: best.values,
    label: best.orientation ? 'Transpose + full structural search' : 'Full structural search',
    sourceMode: comparison.mode, transformation: best.transformation };
  onProgress({ stage: 'automorphisms' });
  const preserves = permutation => compatibility.preservesActiveVariants(permutation, core, variantSettings);
  const search = math.searchAutomorphisms(familyNames, catalog.getRecords(), comparison.source,
    comparison.target, best.values, fullFamilySearch, {
      normalizedKey: math.normalizedValueKey, mapValues: math.mapValues, digitPatternMap: math.digitPatternMap,
      verifyDigitMap: math.verifyDigitMap, isIdentity: math.isIdentityPermutation, preserves,
      complete: values => catalog.completeSearch(values, preserves),
    });
  return { miniLex, search };
}

function runMsls(payload) {
  const sourceOptions = payload.options || {};
  const options = { ...sourceOptions };
  if (options.componentMatching !== false) {
    // Reuse the worker's shared ALS/AHS inventory instead of rebuilding a
    // second component model inside MSLS.
    const inventory = exocetInventory({
      candidateGrid: payload.candidateGrid,
      variantSettings: payload.variantSettings,
      maxPlainAlsCells: options.maxAlsCells ?? 8,
      maxPlainAlsDigits: options.maxAlsDigits ?? 8,
      allAlsInventory: true,
    });
    options.alsInventory = inventory.alsList;
    options.ahsInventory = inventory.ahsList;
  }
  const runStandard = () => options.model === 'MS-AHS' && typeof core.findMsAhs === 'function'
    ? core.findMsAhs(payload.candidateGrid, options)
    : core.findMsls(payload.candidateGrid, options);
  if (!options.includeAhsAhs || typeof core.findMslsHidden !== 'function') return runStandard();
  const standard = runStandard();
  const hidden = core.findMslsHidden(payload.candidateGrid, {
    ...(options.ahsAhsOptions || {}),
    ahsInventory: options.ahsInventory || core.ahsConstructor(payload.candidateGrid, { maxSize: 8, maxSizeFox: 8 }),
  });
  const results = [...standard.results, ...hidden.results];
  return { results, stats: {
    ...standard.stats,
    results: results.length,
    ahsAhsResults: hidden.results.length,
    ahsAhsStats: hidden.stats,
    truncated: !!standard.stats?.truncated || !!hidden.stats?.truncated,
    incomplete: !!standard.stats?.incomplete || !!hidden.stats?.incomplete,
  } };
}

const coreSearchMethods = new Set([
  'pomCheck', 'alsConstructor', 'buildAlsLinks', 'ahsConstructor',
  'buildAhsLinks', 'buildStrongLinks', 'buildSimpleColoring',
  'buildThreeDMedusa', 'buildMultiColoring', 'buildThreeDMedusaMultiColoring',
  'findBoxLineReports', 'findGenericSubsetReports', 'findAicChains', 'findImplicationPaths', 'findUniquenessType9', 'findAhsXyChains',
  'findAhsMixedChains', 'generate', 'generateSukaku', 'solveDlx', 'solveSukaku',
]);

function runCoreSearch(payload) {
  const { method, args = [] } = payload;
  if (!coreSearchMethods.has(method)) throw new Error(`Unknown core search: ${method}`);
  // Functions cannot be cloned into a worker; reconstruct this existing filter here.
  if (method === 'findAicChains' && args[1]?.ahsChainOnly) {
    args[1].resultFilter = steps => steps.length > 3
      && steps.some(step => step.view.node.family === 'AHS')
      && steps.every(step => step.view.node.family === 'AHS'
        || (step.view.node.family === 'SL' && [0, 1].includes(step.view.node.linkType)));
  }
  if (method === 'findUniquenessType9' && args[1]?.includeChromatic && !args[1].chromaticLinkSet) {
    args[1] = extendedGuardianOptions({ ...args[1], candidateGrid: args[0] });
  }
  return core[method](...args);
}

self.onmessage = event => {
  const { id, type, payload } = event.data || {};
  if (type === 'initialize') {
    if (typeof payload?.uccAssetBase === 'string' && payload.uccAssetBase) {
      globalThis.StormDokuUccAssetBase = payload.uccAssetBase;
    }
    if (typeof payload?.uccAssetVersion === 'string' && payload.uccAssetVersion) {
      globalThis.StormDokuUccAssetVersion = payload.uccAssetVersion;
    }
    self.postMessage({ type: 'initialized' });
    return;
  }
  if (type === 'cancel') {
    cancelled.add(id);
    return;
  }

  try {
    if (typeof core.configureVariants === 'function') {
      core.configureVariants(payload?.variantSettings || {});
    }
    if (cancelled.has(id)) {
      cancelled.delete(id);
      return;
    }

    let lastProgressTime = 0;
    let lastProgressStage = null;
    const onProgress = progress => {
      const now = Date.now();
      if (progress.stage === lastProgressStage && now - lastProgressTime < 1000) return;
      lastProgressTime = now;
      lastProgressStage = progress.stage;
      self.postMessage({ id, type: 'progress', operation: type, ...progress });
    };
    onProgress({ stage: 'start' });
    let result;
    if (type === 'advanced-family') result = globalThis.StormDokuAdvancedFamilies.find(
      payload.kind, payload.mode, payload.candidateGrid, payload.grid, payload.givens,
      { ...payload.options, onProgress },
    );
    else if (type === 'toy-automorph') result = runToyAutomorph(payload || {}, onProgress);
    else if (type === 'anti-sym') result = globalThis.StormDokuApp.antiSym.find(
      payload.givens, payload.grid, payload.candidateGrid, core, payload.variantSettings,
      { onProgress, discoverySolution: payload.discoverySolution || null });
    else if (type === 'exocet') {
      const inventory = exocetInventory(payload);
      result = core.exocet.find(payload.candidateGrid, payload.grid, {
      mode: payload.mode, includeUniqueness: payload.includeUniqueness === true, variantSettings: payload.variantSettings,
      plainVariant: payload.plainVariant,
      inverseVariant: payload.inverseVariant,
      givens: payload.givens,
      includePom: payload.includePom,
      includeLinkedTemplateFootprint: payload.includeLinkedTemplateFootprint === true,
      includeLinkedTemplateNetworks: payload.includeLinkedTemplateNetworks === true,
      maxLinkedAls: payload.maxLinkedAls,
      minLinkedAlsDof: payload.minLinkedAlsDof,
      maxLinkedAlsDof: payload.maxLinkedAlsDof,
      minLinkedAhs: payload.minLinkedAhs,
      maxLinkedAhs: payload.maxLinkedAhs,
      primaryLinkedAhs: payload.primaryLinkedAhs,
      minLinkedAhsDof: payload.minLinkedAhsDof,
      maxLinkedAhsDof: payload.maxLinkedAhsDof,
      minLinkedExtraAhsDof: payload.minLinkedExtraAhsDof,
      maxLinkedExtraAhsDof: payload.maxLinkedExtraAhsDof,
      maxInverseAls: payload.maxInverseAls,
      minInverseAlsDof: payload.minInverseAlsDof,
      maxInverseAlsDof: payload.maxInverseAlsDof,
      minInverseAhs: payload.minInverseAhs,
      maxInverseAhs: payload.maxInverseAhs,
      minInverseAhsDof: payload.minInverseAhsDof,
      maxInverseAhsDof: payload.maxInverseAhsDof,
      minInverseExtraAlsDof: payload.minInverseExtraAlsDof,
      maxInverseExtraAlsDof: payload.maxInverseExtraAlsDof,
      maxLinkedBaseChecks: payload.maxLinkedBaseChecks,
      maxLinkedAhsChecks: payload.maxLinkedAhsChecks,
      alsInventory: inventory.alsList,
      ahsInventory: inventory.ahsList,
      });
    }
    else if (type === 'exocet-alc-dof-test') result = core.exocetAlcDofTest.compareConstruct(
      payload.candidateGrid,
      payload.oracle,
      payload.options || {},
    );
    else if (type === 'exocet-alc-dof-collections-test') result = core.exocetAlcDofTest.findDofCollections(
      payload.candidateGrid,
      payload.options || {},
    );
    else if (type === 'simple') result = runSimple(payload || {}, onProgress);
    else if (type === 'bug-1' || type === 'bug-n' || type === 'bug-lite') {
      result = core.findBug(payload.candidateGrid, { mode: type.slice(4), maxN: payload.maxN, maxStates: payload.maxStates, onProgress });
    }
    else if (type.startsWith('bug-type-')) {
      result = core.findBugType(payload.candidateGrid, {
        type: type.slice(9), enableFullGuardianLinks: payload.enableFullGuardianLinks,
        scope: payload.bugScope,
        maxN: payload.maxN, maxStates: payload.maxStates, onProgress,
      });
    }
    else if (type === 'avoidable-bug') {
      result = core.findAvoidableBug(payload.candidateGrid, payload.grid, payload.givens || payload.originalGivens, {
        type: payload.avoidableType,
        maxFloorCells: payload.maxFloorCells,
        maxSubsets: payload.maxSubsets,
        onProgress,
      });
    }
    else if (type === 'mug-type-1') {
      result = core.findMugType1(payload.candidateGrid, { onProgress });
    }
    else if (type === 'pug-type-1') {
      result = core.findPugType1(payload.candidateGrid, { onProgress });
    }
    else if (['2,5', '3', '3-xz', '3-xy', '3-chain', '4', '6', '7', '8', '9'].some(mode => type === 'pug-type-' + mode)) {
      result = core.findMug(payload.candidateGrid, { type: type.slice('pug-type-'.length), permeable: true, onProgress });
    }
    else if (['2,5', '3', '3-xz', '3-xy', '3-chain', '4', '6', '7', '8', '9'].some(mode => type === 'mug-type-' + mode)) {
      result = core.findMug(payload.candidateGrid, { type: type.slice('mug-type-'.length), onProgress });
    }
    else if (type === 'reverse-bug') {
      result = core.findReverseBug(payload.candidateGrid, {
        originalGivens: payload.originalGivens, fixedGrid: payload.fixedGrid, onProgress,
      });
    }
    else if (type === 'reverse-bug-lite') {
      result = core.findReverseBugLite(payload.candidateGrid, {
        originalGivens: payload.originalGivens, fixedGrid: payload.fixedGrid, onProgress,
      });
    }
    else if (type === 'uniqueness-clue-cover') {
      const { originalGivens, grid, candidateGrid, variantSettings } = payload;
      // Also take the location from the individual U.C.C. request. This keeps
      // lazy catalogue loading independent of worker startup timing/caching.
      if (typeof payload.uccAssetBase === 'string' && payload.uccAssetBase) {
        globalThis.StormDokuUccAssetBase = payload.uccAssetBase;
      }
      if (typeof payload.uccAssetVersion === 'string' && payload.uccAssetVersion) {
        globalThis.StormDokuUccAssetVersion = payload.uccAssetVersion;
      }
      if (Object.values(variantSettings || {}).some(Boolean)) {
        result = { unavailable: 'Uniqueness Clue Cover currently supports classic Sudoku.' };
      } else {
        const check = core.solveDlx(originalGivens, 2, { timeoutMs: 5000 });
        if (check.timedOut || check.count !== 1) {
          result = { unavailable: 'Uniqueness Clue Cover requires verified unique original givens.' };
        } else if (grid.some((digit, cell) => digit && digit !== check.solution[cell])) {
          result = { unavailable: 'A current placement conflicts with the original givens.' };
        } else {
          result = globalThis.StormDokuApp.uccCore.find(
            originalGivens, grid, candidateGrid, onProgress,
            { assetBase: payload.uccAssetBase, assetVersion: payload.uccAssetVersion },
          );
        }
      }
    }
    else if (type.startsWith('qiu-deadly-pattern-')) {
      result = core.findQiuDeadlyPattern(payload.candidateGrid, {
        mode: type.slice('qiu-deadly-pattern-'.length),
        grid: payload.grid,
        givens: payload.givens,
        patterns: payload.patterns,
        maxStates: payload.maxStates,
        onProgress,
      });
    }
    else if (['2,5', '3', '3-xz', '3-xy', '3-chain', '4', '6', '7', '8', '9'].some(mode => type === 'reverse-bug-type-' + mode)) {
      result = core.findReverseBugType(payload.candidateGrid, {
        type: type.slice('reverse-bug-type-'.length),
        enableFullGuardianLinks: payload.enableFullGuardianLinks,
        originalGivens: payload.originalGivens, fixedGrid: payload.fixedGrid, onProgress,
      });
    }
    else if (type === 'fish') result = runFish(payload || {});
    else if (type === 'multi-fish') {
      result = globalThis.StormDokuMultiFish.find(payload.candidateGrid, payload.fixedGrid, core,
        { ...payload.options, almost: false });
    }
    else if (type === 'chains') result = runChains(payload || {}, onProgress);
    else if (type === 'als-xz') result = runAlsXz(payload || {}, onProgress);
    else if (type === 'chromatic-chain-links') result = runChromaticChainLinks(payload || {});
    else if (type === 'hydra-als-dof') result = runHydraAlsDof(payload || {}, onProgress);
    else if (type === 'hydra-ahs-dof') result = runHydraAhsDof(payload || {}, onProgress);
    else if (type === 'hydra-alc-dof') result = runHydraAlcDof(payload || {}, onProgress);
    else if (type === 'als-dof') result = runAlsDof(payload || {});
    else if (type === 'als-dof-chain') result = runAlsDofChain(payload || {}, onProgress);
    else if (type === 'ahs-dof') result = runAhsDof(payload || {});
    else if (type === 'ahs-dof-chain') result = runAhsDofChain(payload || {});
    else if (type === 'alc-xz') result = runAlcXz(payload || {}, onProgress);
    else if (type === 'alc-xy') result = runAlcXy(payload || {}, onProgress);
    else if (type === 'alc-chain') result = runAlcChain(payload || {}, onProgress);
    else if (type === 'alc-dof') result = runAlcDof(payload || {}, onProgress);
    else if (type === 'msls') result = runMsls(payload || {});
    else if (type === 'size-2-parity') {
      const g = payload.candidateGrid.map((ds,c) => payload.grid?.[c] ? [payload.grid[c]] : ds);
      result = globalThis.StormDokuApp.size2Parity.find(g,core);
    }
    else if (type === 'large-parity') {
      const g = payload.candidateGrid.map((ds,c) => payload.grid?.[c] ? [payload.grid[c]] : ds);
      result = globalThis.StormDokuApp.largeParity.find(g, core, payload.options || {});
    }
    else if (type === 'permutation-parity') {
      const g = payload.candidateGrid.map((ds,c) => payload.grid?.[c] ? [payload.grid[c]] : ds);
      const app = globalThis.StormDokuApp;
      const local = app.permutationParity.find(g, core);
      const cross = app.parityCross.find(g, core);
      const orientations = app.parityOrientations.find(g, core);
      const polarity = app.parityPolarity.find(g, core);
      result = {records:app.parityReports.combine([...polarity.records, ...orientations.records,
        ...cross.records.map(r => ({...r,kind:'cross'})), ...local.records]), incomplete:local.incomplete || cross.incomplete || orientations.incomplete || polarity.incomplete};
    }
    else if (type === 'fireworks') {
      if (payload.mode === 'chain') {
        // Firework is the required seed for this dedicated search. All
        // other link families follow the current player chain settings.
        const options=extendedGuardianOptions(core.fireworksChainOptions(payload));
        const report=core.findAicChains(payload.candidateGrid,options);
        result={records:report.chains.filter(c=>c.steps.some(s=>s.xorConstruction?.kind==='firework')),
          incomplete:!!report.stats?.truncated,stats:report.stats};
      } else {
        // Single uses one digit and does not build or search AHS sets.
        const ahsList=payload.mode==='single' ? []
          : core.ahsConstructor(payload.candidateGrid,{searchLimit:true});
        result=core.findFireworks(payload.candidateGrid,payload.mode,{ahsList});
      }
    }
    else if (type === 'memory-chains') result = globalThis.StormDokuMemory.find(
      payload.mode, payload.candidateGrid, payload.grid, core, payload.limits || {});
    else if (type === 'forcing-all') result = globalThis.StormDokuForcing.findAll(payload.mode, payload.candidateGrid, core, payload.grid, payload.limits || {});
    else if (type === 'forcing') result = globalThis.StormDokuForcing.find(payload.mode, payload.candidateGrid, core, payload.grid, payload.limits || {});
    else if (type === 'core-search') result = runCoreSearch(payload || {});
    else if (type === 'chromatic') result = globalThis.StormChromaticCore.find(payload.candidateGrid, payload.options);
    else if (type === 'chromatic-als') result = globalThis.StormChromaticAlsCore.find(payload.candidateGrid, payload.options);
    else if (type === 'uniqueness') result = core.findUniquenessType1(payload.candidateGrid, { onProgress });
    else if (type === 'avoidable-hidden-rectangle-type-1') {
      result = core.findAvoidableHiddenRectangleType1(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-hidden-rectangle-type-2-5') {
      result = core.findAvoidableHiddenRectangleType2And5(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (/^avoidable-hidden-rectangle-type-3-(ahs|xz|xy|chain)$/.test(type)) {
      result = core.findAvoidableHiddenRectangleType3(payload.candidateGrid, payload.grid, payload.givens,
        { onProgress, variant: type.slice('avoidable-hidden-rectangle-type-3-'.length) });
    }
    else if (type === 'avoidable-hidden-rectangle-type-4') {
      result = core.findAvoidableHiddenRectangleType4(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-hidden-rectangle-type-6') {
      result = core.findAvoidableHiddenRectangleType6(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-hidden-rectangle-type-7') {
      result = core.findAvoidableHiddenRectangleType7(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-hidden-rectangle-type-8') {
      result = core.findAvoidableHiddenRectangleType8(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-hidden-rectangle-type-9') {
      result = core.findAvoidableHiddenRectangleType9(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-uniqueness-type-1') {
      result = core.findAvoidableUniquenessType1(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-uniqueness-type-2-5') {
      result = core.findAvoidableUniquenessType2And5(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-uniqueness-type-3') {
      result = core.findAvoidableUniquenessType3(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-uniqueness-type-3-als' || type === 'avoidable-uniqueness-type-3-xz'
      || type === 'avoidable-uniqueness-type-3-xy' || type === 'avoidable-uniqueness-type-3-chain') {
      const suffix = type.slice('avoidable-uniqueness-type-3-'.length);
      result = core.findAvoidableUniquenessType3Als(payload.candidateGrid, payload.grid, payload.givens,
        { variant: suffix === 'als' ? null : suffix, onProgress });
    }
    else if (type === 'avoidable-uniqueness-type-4') {
      result = core.findAvoidableUniquenessType4(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-uniqueness-type-6') {
      result = core.findAvoidableUniquenessType6(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-uniqueness-type-7') {
      result = core.findAvoidableUniquenessType7(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-uniqueness-type-8') {
      result = core.findAvoidableUniquenessType8(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-extended-uniqueness-type-1') {
      result = core.findAvoidableExtendedUniquenessType1(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-uniqueness-type-9') {
      result = core.findAvoidableUniquenessType9(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-extended-uniqueness-type-2-5') {
      result = core.findAvoidableExtendedUniquenessType2And5(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-extended-uniqueness-type-3-als' || type === 'avoidable-extended-uniqueness-type-3-xz'
      || type === 'avoidable-extended-uniqueness-type-3-xy' || type === 'avoidable-extended-uniqueness-type-3-chain') {
      const suffix = type.slice('avoidable-extended-uniqueness-type-3-'.length);
      result = core.findAvoidableExtendedUniquenessType3Als(payload.candidateGrid, payload.grid, payload.givens,
        { variant: suffix === 'als' ? 'als' : suffix, onProgress });
    }
    else if (type === 'avoidable-extended-uniqueness-type-4') {
      result = core.findAvoidableExtendedUniquenessType4(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-extended-uniqueness-type-6') {
      result = core.findAvoidableExtendedUniquenessType6(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-extended-uniqueness-type-7') {
      result = core.findAvoidableExtendedUniquenessType7(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-extended-uniqueness-type-8') {
      result = core.findAvoidableExtendedUniquenessType8(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'avoidable-extended-uniqueness-type-9') {
      result = core.findAvoidableExtendedUniquenessType9(payload.candidateGrid, payload.grid, payload.givens, { onProgress });
    }
    else if (type === 'uniqueness-extended-type-1') {
      result = core.findExtendedUniquenessType1(payload.candidateGrid, { onProgress });
    }
    else if (type === 'uniqueness-extended-type-2-5') {
      result = core.findExtendedUniquenessType2And5(payload.candidateGrid, { onProgress });
    }
    else if (type === 'uniqueness-type-2') result = core.findUniquenessType2(payload.candidateGrid, { onProgress });
    else if (type === 'uniqueness-type-2-5') {
      result = core.findUniquenessType2And5(payload.candidateGrid, { onProgress });
    }
    else if (type === 'uniqueness-type-4') result = core.findUniquenessType4(payload.candidateGrid, { onProgress });
    else if (type === 'uniqueness-extended-type-4') result = core.findExtendedUniquenessType4(payload.candidateGrid, { onProgress });
    else if (type === 'uniqueness-type-6') result = core.findUniquenessType6(payload.candidateGrid, { onProgress });
    else if (type === 'uniqueness-extended-type-6') result = core.findExtendedUniquenessType6(payload.candidateGrid, { onProgress });
    else if (type === 'uniqueness-type-7') result = core.findUniquenessType7(payload.candidateGrid, { onProgress });
    else if (type === 'uniqueness-extended-type-7') result = core.findExtendedUniquenessType7(payload.candidateGrid, { onProgress });
    else if (type === 'uniqueness-type-8') result = core.findUniquenessType8(payload.candidateGrid, { onProgress });
    else if (type === 'hidden-rectangle-type-1') {
      result = core.findHiddenRectangleType1(payload.candidateGrid, { onProgress });
    }
    else if (/^hidden-rectangle-type-3-(ahs|xz|xy|chain)$/.test(type)) {
      result = core.findHiddenRectangleType3(payload.candidateGrid, {
        mode: type.slice('hidden-rectangle-type-3-'.length), onProgress,
      });
    }
    else if (type === 'hidden-rectangle-type-2-5') {
      result = core.findHiddenRectangleType2And5(payload.candidateGrid, { onProgress });
    }
    else if (type === 'hidden-rectangle-type-4') {
      result = core.findHiddenRectangleType4(payload.candidateGrid, { onProgress });
    }
    else if (type === 'hidden-rectangle-type-6') {
      result = core.findHiddenRectangleType6(payload.candidateGrid, { onProgress });
    }
    else if (type === 'hidden-rectangle-type-7') {
      result = core.findHiddenRectangleType7(payload.candidateGrid, { onProgress });
    }
    else if (type === 'hidden-rectangle-type-8') {
      result = core.findHiddenRectangleType8(payload.candidateGrid, { onProgress });
    }
    else if (type === 'hidden-rectangle-type-9') {
      result = core.findHiddenRectangleType9(payload.candidateGrid, { onProgress });
    }
    else if (type === 'uniqueness-double-guardian') {
      result = core.findDoubleGuardianRectangles(payload.candidateGrid, { grid: payload.grid });
    }
    else if (type === 'uniqueness-double-double') {
      result = core.findDoubleDoubleTrades(payload.candidateGrid, { grid: payload.grid });
    }
    else if (type === 'uniqueness-layered-entangled-guardians') {
      result = core.findEntangledGuardians(payload.candidateGrid, { grid: payload.grid, layeredOnly: true });
    }
    else if (type === 'uniqueness-entangled-guardians') {
      result = core.findEntangledGuardians(payload.candidateGrid, { grid: payload.grid });
      if (!result.unsupportedVariants?.length) {
        const countResults = globalThis.StormDokuGuardianSeats.searchGuardianCountClasses(payload.candidateGrid, payload.grid);
        result = { ...result, results: [...countResults, ...result.results] };
      }
    }
    else if (type === 'uniqueness-type-9') result = core.findUniquenessType9(payload.candidateGrid, { ...extendedGuardianOptions(payload), onProgress });
    else if (type === 'uniqueness-extended-type-9') {
      result = core.findUniquenessType9(payload.candidateGrid, { ...extendedGuardianOptions(payload), extended: true, onProgress });
    }
    else if (type === 'uniqueness-extended-type-8') result = core.findExtendedUniquenessType8(payload.candidateGrid, { onProgress });
    else if (type === 'uniqueness-extended-type-3') {
      result = core.findExtendedUniquenessType3(payload.candidateGrid, { onProgress });
    }
    else if (type === 'uniqueness-extended-type-3-xz') {
      result = core.findExtendedUniquenessType3Xz(payload.candidateGrid, { onProgress });
    }
    else if (type === 'uniqueness-extended-type-3-xy') {
      result = core.findExtendedUniquenessType3Xy(payload.candidateGrid, { onProgress });
    }
    else if (type === 'uniqueness-extended-type-3-chain') {
      result = core.findExtendedUniquenessType3AlsChain(payload.candidateGrid, { onProgress });
    }
    else if (type === 'uniqueness-type-3') {
      const alsList = core.alsConstructor(payload.candidateGrid, {
        maxSizeDOF: 8,
        maxSizeFox: 8,
        searchLimit: true,
      });
      result = core.findUniquenessType3(payload.candidateGrid, { alsList, onProgress });
    }
    else if (type === 'uniqueness-type-3-xz') {
      const alsList = core.alsConstructor(payload.candidateGrid, {
        maxSizeDOF: 8,
        maxSizeFox: 8,
        searchLimit: true,
      });
      result = core.findUniquenessType3Xz(payload.candidateGrid, { alsList, onProgress });
    }
    else if (type === 'uniqueness-type-3-xy') {
      const alsList = core.alsConstructor(payload.candidateGrid, {
        maxSizeDOF: 8,
        maxSizeFox: 8,
        searchLimit: true,
      });
      result = core.findUniquenessType3Xy(payload.candidateGrid, { alsList, onProgress });
    }
    else if (type === 'uniqueness-type-3-chain') {
      const alsList = core.alsConstructor(payload.candidateGrid, {
        maxSizeDOF: 8,
        maxSizeFox: 8,
        searchLimit: true,
      });
      result = core.findUniquenessType3AlsChain(payload.candidateGrid, { alsList, onProgress });
    }
    else throw new Error(`Unknown search worker operation: ${type}`);

    if ((type.startsWith('reverse-bug') || type === 'avoidable-bug') && core.bugSingleConsequences) {
      for (const record of result?.results || []) {
        const primary = record.primaryEliminations || record.eliminations || [];
        const consequences = core.bugSingleConsequences(payload.candidateGrid, primary);
        record.primaryEliminations = primary;
        record.eliminations = consequences.eliminations;
        record.resolvedSingles = consequences.singles;
      }
    }

    if (cancelled.has(id)) {
      cancelled.delete(id);
      return;
    }
    self.postMessage({ id, result });
  } catch (error) {
    reportError(id, error);
  }
};

self.postMessage({ type: 'ready' });
