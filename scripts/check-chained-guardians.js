const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

require('../src/search-worker-source');

let response;
const context = vm.createContext({
  self: { postMessage(message) { if (message.result || message.error) response = message; } },
});
vm.runInContext(globalThis.StormDokuSearchWorkerSource, context);
context.window = {};
vm.runInContext(fs.readFileSync(require.resolve('../src/app-uniqueness-search.js'), 'utf8'), context);

const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
const examples = [...html.matchAll(/data-example-puzzle="([^"]+)"/g)]
  .map((match, index) => ({ index, text: match[1] }))
  .map(item => ({ ...item, parsed: context.StormDoku.parse729Data(item.text) }))
  .filter(item => item.parsed?.valid);

const hits = [];
const unsupported = new Set();
for (const example of examples) {
  response = null;
  context.self.onmessage({ data: {
    id: example.index,
    type: 'uniqueness-chained-guardians',
    payload: { candidateGrid: example.parsed.candidates, grid: example.parsed.grid },
  } });
  assert.ok(response?.result, response?.error || `example ${example.index} did not answer`);
  for (const name of response.result.unsupportedClasses || []) unsupported.add(name);
  for (const record of response.result.results || []) {
    assert.equal(record.tech, 'uniqueness-chained-guardians');
    assert.equal(record.classification, "Strmckr's Chained Guardians");
    assert.ok(record.chain?.forcingPlacements?.length);
    assert.ok(record.guardians?.length);
    assert.ok(record.eliminations?.length);
    const step = context.window.StormDokuApp.uniquenessSearch.doubleGuardianStep(
      record, example.parsed.candidates, context.StormDoku);
    assert.ok(step.uniquenessForcingOnAtoms?.length);
    assert.ok(step.uniquenessForcingOffAtoms?.length);
    assert.ok(step.guardianChainRootAtoms?.length);
    assert.ok(step.uniquenessStrongLinks?.every(link => link.linkType === 0));
    hits.push({
      example: example.index,
      sourceClass: record.sourceClass,
      root: `${record.chain.externalCell}:${record.chain.externalDigit}`,
      guardians: record.guardians.map(item => `${item.cell}:${item.digit}`).sort(),
      eliminations: record.eliminations.map(item => `${item.cell}:${item.digit}`).sort(),
      chainLength: record.chain.forcingPlacements.length,
    });
  }
}

console.log(JSON.stringify({ examples: examples.length, hits, unsupportedClasses: [...unsupported] }, null, 2));
