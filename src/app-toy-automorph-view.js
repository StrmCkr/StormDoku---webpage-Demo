/* Automorphic result-panel helpers. */
(function installToyAutomorphView(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};
  function clear(results) { results.textContent = 'No automorphic identity search has been run.'; }
  function append(list, description) {
    const item = list.ownerDocument.createElement('li');
    item.appendChild(list.ownerDocument.createTextNode(description)); list.appendChild(item);
  }
  function appendResult(list, entry, data) {
    const doc = list.ownerDocument;
    const item = doc.createElement('li');
    const title = doc.createElement('strong');
    title.textContent = entry.label;
    const mapping = doc.createElement('div');
    mapping.textContent = 'Digit mapping: ' + data.formatMap(entry.mapping);
    item.appendChild(title); item.appendChild(mapping);
    if (data.fullFamilySearch) {
      const transformation = doc.createElement('div'); transformation.textContent = data.completeLabel(entry);
      item.appendChild(transformation);
    }
    list.appendChild(item);
  }
  function renderSearch(elements, data) {
    const results = elements.results; const doc = results.ownerDocument; results.textContent = '';
    const intro = doc.createElement('p');
    const isIdentity = entry => app.toyMath.isIdentityPermutation(entry.permutation);
    const identityCount = data.fullFamilySearch ? data.completeMatches.filter(isIdentity).length : 0;
    intro.textContent = data.fullFamilySearch
      ? data.total === 1 && identityCount === 1 ? 'Asymmetrical — self-mapping (identity) only.'
        : `${data.total} automorphisms found, including self-mapping.`
      : `Compared the ${data.mode}; tested ${data.tested} named family transformations against its Mini-lex grid; found ${data.total} ${data.total === 1 ? 'identity' : 'identities'}.`;
    results.appendChild(intro);
    if (data.fullFamilySearch) {
      const shortcut = doc.createElement('p');
      shortcut.textContent = `Identified ${data.classTotal} symmetry ${data.classTotal === 1 ? 'class' : 'classes'} across ${data.matchedFamilyCount} of ${data.familyNames.length} families.`;
      results.appendChild(shortcut);
      if (identityCount) {
        const identity = doc.createElement('details');
        const title = doc.createElement('summary'); title.textContent = `Automorphisms · Self-mapping (${identityCount})`;
        const list = doc.createElement('ol');
        for (const entry of data.completeMatches.filter(isIdentity)) appendResult(list, entry, data);
        identity.appendChild(title); identity.appendChild(list); results.appendChild(identity);
      }
      const details = doc.createElement('details');
      const summary = doc.createElement('summary'); summary.textContent = 'Search details';
      const statistics = doc.createElement('p');
      statistics.textContent = `Compared the ${data.mode}; tested ${data.tested.toLocaleString()} legal transformations against its Mini-lex grid; found ${data.total} complete automorphisms including self-mapping.`;
      details.appendChild(summary); details.appendChild(statistics); results.appendChild(details);
      if (data.unclassifiedTotal) {
        const unclassified = doc.createElement('p');
        unclassified.textContent = `${data.unclassifiedTotal} nonidentity ${data.unclassifiedTotal === 1 ? 'transformation has' : 'transformations have'} no class in the current catalogue.`;
        results.appendChild(unclassified);
      }
    }
    if (!data.total) {
      const none = doc.createElement('p'); none.textContent = 'No digit-renamed automorphic identity was found in the selected families.';
      results.appendChild(none);
    }
    const limit = 200;
    for (const family of data.familyNames) {
      const entries = data.matches.get(family); if (!entries?.length) continue;
      const panel = doc.createElement('details'); const summary = doc.createElement('summary');
      panel.open = true;
      summary.textContent = `${app.toyCatalog.familyLabels[family] || data.labels[family]} (${entries.length} ${entries.length === 1 ? 'transformation' : 'transformations'})`; panel.appendChild(summary);
      const list = doc.createElement('ol');
      for (const entry of entries.slice(0, limit)) appendResult(list, entry, data);
      if (entries.length > limit) append(list, `Showing ${limit} of ${entries.length} matches.`);
      panel.appendChild(list); results.appendChild(panel);
    }
    if (data.fullFamilySearch && data.unclassifiedTotal) {
      const panel = doc.createElement('details'); const summary = doc.createElement('summary');
      summary.textContent = 'Unclassified transformations (' + data.unclassifiedTotal + ')';
      const list = doc.createElement('ol');
      const entries = data.completeMatches.filter(entry => !entry.family && !isIdentity(entry));
      for (const entry of entries.slice(0, limit)) appendResult(list, entry, data);
      if (entries.length > limit) append(list, `Showing ${limit} of ${entries.length} transformations.`);
      panel.appendChild(summary); panel.appendChild(list); results.appendChild(panel);
    }
  }
  app.toyAutomorphView = { clear, renderSearch };
})(window);
