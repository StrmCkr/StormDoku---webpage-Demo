/* StormDoku worker runtime helpers. */
(function installWorkerRuntime(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};
  let offlineSourcePromise = null;
  const appBuildId = new URL(document.currentScript?.src || document.baseURI, document.baseURI)
    .searchParams.get('v') || '';

  function loadLocalScript(src, globalName, failureMessage) {
    if (global[globalName]) return Promise.resolve(global[globalName]);
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => global[globalName]
        ? resolve(global[globalName])
        : reject(new Error(failureMessage));
      script.onerror = () => reject(new Error(failureMessage));
      document.head.appendChild(script);
    });
  }

  function loadOfflineWorkerSource() {
    if (typeof global.StormDokuSearchWorkerSource === 'string') {
      return Promise.resolve(global.StormDokuSearchWorkerSource);
    }
    if (!offlineSourcePromise) {
      const offlineCacheBust = document.baseURI.startsWith('file:')
        ? `&offline=${Date.now()}` : '';
      const offlineSourcePath = './src/search-worker-source.js?v=20261221-14';
      offlineSourcePromise = loadLocalScript(
        offlineSourcePath + offlineCacheBust,
        'StormDokuSearchWorkerSource',
        'Offline search worker source could not be loaded.',
      );
    }
    return offlineSourcePromise;
  }

  function resolveWorkerUrl(path) {
    return new URL(path, document.baseURI);
  }

  function versionedUccUrl(filename) {
    const url = new URL(`./src/${filename}`, document.baseURI);
    if (appBuildId) url.searchParams.set('v', appBuildId);
    return url.href;
  }

  function createWorker(path, options = {}) {
    return new Worker(resolveWorkerUrl(path), options);
  }

  async function createOfflineWorkerBlobUrl() {
    const source = await loadOfflineWorkerSource();
    const uccBase = new URL('./src/', document.baseURI).href;
    const uccBootstrap = `globalThis.StormDokuUccAssetBase = ${JSON.stringify(uccBase)};\n`
      + `globalThis.StormDokuUccAssetVersion = ${JSON.stringify(appBuildId)};\n`;
    const workerSource = uccBootstrap + source
      .replace('/*__STORM_DOKU_UCC_IMPORTS__*/', `importScripts(
        ${JSON.stringify(versionedUccUrl('ucc-catalogue-data.js'))},
        ${JSON.stringify(versionedUccUrl('ucc-catalogue-level-index.js'))},
      );`);
    return URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
  }

  function withVariantSettings(payload, variantSettings) {
    return payload && typeof payload === 'object'
      ? { ...payload, variantSettings: { ...variantSettings } }
      : payload;
  }

  function diagnosticsPayload(payload, options = {}, activePhase = null) {
    return {
      ...payload,
      diagnosticPhase: options.diagnosticPhase
        || payload?.diagnosticPhase
        || activePhase,
    };
  }

  function describeWorkerErrorEvent(event) {
    return [
      event?.message,
      event?.filename && `(${event.filename})`,
      event?.lineno && `line ${event.lineno}`,
      event?.colno && `column ${event.colno}`,
      event?.type === 'error' && !event?.message ? 'uncaught worker error' : null,
    ].filter(Boolean).join(' ');
  }

  function createSearchWorkerLifecycle({ state, diagnostics, workerPath, onProgressActivity }) {
    function releaseBlobUrl() {
      if (state.blobUrl === null) return;
      URL.revokeObjectURL(state.blobUrl);
      state.blobUrl = null;
    }

    function disable(error = null) {
      state.disabled = true;
      diagnostics.finish(error?.message || 'Search worker unavailable.');
      if (state.worker) state.worker.terminate();
      state.worker = null;
      releaseBlobUrl();
      for (const job of state.jobs.values()) {
        job.reject(error || new Error('Search worker unavailable.'));
      }
      state.jobs.clear();
    }

    async function ensure() {
      if (state.disabled) return null;
      if (state.worker) return state.worker;
      if (typeof Worker === 'undefined') {
        disable(new Error('Web Workers are not supported.'));
        return null;
      }

      try {
        releaseBlobUrl();
        let workerUrl = resolveWorkerUrl(workerPath);
        let workerOptions = { type: 'classic' };
        if (document.baseURI.startsWith('file:')) {
          const uccBase = new URL('./src/', document.baseURI).href;
          state.blobUrl = await createOfflineWorkerBlobUrl();
          workerUrl = state.blobUrl;
          // Also pass the local asset root in WorkerGlobalScope.name. This
          // survives cases where an existing/cached offline bundle misses the
          // source bootstrap replacement.
          workerOptions = { type: 'classic', name: `StormDokuUccAssetBase:${encodeURIComponent(uccBase)}` };
        }
        state.worker = createWorker(workerUrl, workerOptions);
        const currentWorker = state.worker;
        // Initialize worker configuration before any search requests. In
        // particular, file:// workers have an opaque Blob URL, so U.C.C. must
        // receive the page-relative catalogue directory explicitly.
        currentWorker.postMessage({
          type: 'initialize',
          payload: {
            uccAssetBase: new URL('./src/', document.baseURI).href,
            uccAssetVersion: appBuildId,
          },
        });
        currentWorker.onmessage = event => {
          if (state.worker !== currentWorker) return;
          const { id, result, error, type } = event.data || {};
          const job = state.jobs.get(id);
          if (!job) return;
          if (type === 'progress') {
            onProgressActivity?.();
            job.onProgress?.(event.data);
            return;
          }
          releaseBlobUrl();
          state.jobs.delete(id);
          if (error) {
            diagnostics.finish(error);
            job.reject(new Error(error));
          } else {
            diagnostics.finish(null, result);
            job.resolve(result);
          }
        };
        currentWorker.onerror = event => {
          if (state.worker !== currentWorker) return;
          const details = describeWorkerErrorEvent(event);
          const error = new Error(details || 'Search worker failed.');
          diagnostics.finish(error.message);
          state.worker = null;
          currentWorker.terminate();
          releaseBlobUrl();
          for (const job of state.jobs.values()) job.reject(error);
          state.jobs.clear();
        };
        return state.worker;
      } catch (error) {
        disable(error);
        return null;
      }
    }

    async function run(type, payload, options = {}, {
      getVariantSettings,
      getActiveHierarchyPhase,
    } = {}) {
      const worker = await ensure();
      if (!worker) throw new Error('Search worker unavailable.');

      const id = ++state.jobId;
      const variantSettings = getVariantSettings?.();
      const workerPayload = withVariantSettings(payload, variantSettings);
      if (type === 'uniqueness-clue-cover' && workerPayload && typeof workerPayload === 'object') {
        // Blob workers have an opaque URL and cannot resolve relative U.C.C.
        // catalogue chunk paths from self.location.href. Pass the page URL's
        // absolute src directory so lazy imports work in both worker modes.
        workerPayload.uccAssetBase = new URL('./src/', document.baseURI).href;
        workerPayload.uccAssetVersion = appBuildId;
      }
      diagnostics.begin(
        type,
        diagnosticsPayload(workerPayload, options, getActiveHierarchyPhase?.()),
      );
      return new Promise((resolve, reject) => {
        state.jobs.set(id, {
          resolve,
          reject,
          onProgress: progress => {
            diagnostics.update(progress);
            options.onProgress?.(progress);
          },
        });
        try {
          onProgressActivity?.();
          worker.postMessage({ id, type, payload: workerPayload });
        } catch (error) {
          state.jobs.delete(id);
          diagnostics.finish(error);
          reject(error);
        }
      });
    }

    return { releaseBlobUrl, disable, ensure, run };
  }

  app.workerRuntime = {
    loadLocalScript,
    loadOfflineWorkerSource,
    resolveWorkerUrl,
    createWorker,
    createOfflineWorkerBlobUrl,
    withVariantSettings,
    diagnosticsPayload,
    describeWorkerErrorEvent,
    createSearchWorkerLifecycle,
  };
})(window);
