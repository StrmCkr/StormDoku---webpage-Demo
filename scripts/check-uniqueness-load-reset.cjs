const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('src/app-uniqueness-search.js', 'utf8');
const start = source.indexOf('    function resetRectangleReports() {');
const end = source.indexOf('\n    function rememberProofs', start);
assert.ok(start >= 0 && end > start);
const initial = { originalGivens: Array(81).fill(0) };
const state = new Proxy(initial, {
  set(target, key, value) { assert.ok(key in target, 'Unknown state accessor: ' + key); target[key] = value; return true; },
});
const keys = ['report','type2Report','type3Report','type3XzReport','type3XyReport','type3ChainReport',
  'type4Report','type6Report','type7Report','type8Report','type9Report',
  ...['1','2','3','3Xz','3Xy','3Chain','4','6','7','8','9'].map(n=>'extendedType'+n+'Report'),
  'doubleGuardianReport','selectedDoubleGuardianIndex','selectedIndex','selectedType3Family','activeType',
  ...[2,3,4,5,6,7,8,9].map(n=>'selectedType'+n+'Index'),
  ...[1,2,4,6,7,8,9].map(n=>'selectedExtendedType'+n+'Index')];
for (const key of keys) initial[key] = { old: true };
initial.activeStep = null;
const elements = Object.fromEntries(['results','extendedResults','hiddenRectangleResults','avoidableUrResults',
  'avoidableEurResults','avoidableHiddenResults','doubleGuardianResults'].map(k=>[k,{textContent:'old proof'}]));
const context = { state, elements, ordinaryReportKeys: keys.slice(0,11),
  extendedReportKeys: keys.slice(11,22), hiddenRectangleReports: new Map([['old',{}]]),
  avoidableRectangleReports: new Map([['old',{}]]), proofSnapshots: new WeakMap(),
  reportEpoch: 0, boardKey:'', uccResults:{textContent:'old'}, uccEmpty:'No UCC' };
vm.runInNewContext(source.slice(start,end) + '\nresetRectangleReports();', context);
for (const key of keys) assert.equal(state[key], null, key);
for (const element of Object.values(elements)) assert.match(element.textContent, /^No .* search has been run\./);
assert.equal(context.reportEpoch, 1);
assert.equal(context.hiddenRectangleReports.size, 0);
assert.equal(context.avoidableRectangleReports.size, 0);
console.log('Uniqueness reports, panes and pending-search epoch reset.');
