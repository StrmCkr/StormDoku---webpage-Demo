const assert = require('node:assert/strict');
const vm = require('node:vm');
global.window = global;
for (const file of ['browser-core', 'exocet-core', 'app-exocet-search', 'search-worker-source']) require('../src/' + file);
const { checkRendering } = require('./exocet-render-harness');
const core = global.StormDoku;

// Synthetic candidate state built around a known, compatible completion.
const rows = [
  '12456789 234 234 1456789 156789 123456789 13456789 12356789 12356789',
  '13456789 12456789 13456789 12456789 123456789 1256789 234 234 1456789',
  '123456789 1356789 12456789 234 234 1256789 156789 1456789 12456789',
  '12356789 13456789 123456789 13456789 156789 123456789 156789 1456789 12356789',
  '1256789 156789 123456789 156789 156789 13456789 13456789 13456789 12456789',
  '12356789 1356789 12456789 1256789 12456789 13456789 12456789 12456789 123456789',
  '123456789 156789 12456789 156789 156789 123456789 156789 123456789 1356789',
  '12456789 156789 156789 156789 123456789 123456789 1456789 13456789 12356789',
  '12356789 156789 123456789 156789 13456789 13456789 156789 12456789 123456789',
];
const marks = rows.join(' ').split(' ').map(value => Array.from(value, Number));
const grid = Array(81).fill(0);
const completion = Array.from('123456789457189236689327514246713958871594362935268471364971825598632147712845693', Number);
assert.ok(completion.every((digit, cell) => marks[cell].includes(digit)));
assert.ok(core.UNITS.every(unit => new Set(unit.map(cell => completion[cell])).size === 9));

const messages = [];
const self = { postMessage: message => messages.push(JSON.parse(JSON.stringify(message))) };
const context = vm.createContext({ self });
vm.runInContext(global.StormDokuSearchWorkerSource, context);
context.StormDoku.solveDlx = () => { throw new Error('Triple Exocet must use candidates only'); };
context.StormDoku.countSolutionsDlx = context.StormDoku.solveDlx;
self.onmessage({ data: { id: 1, type: 'exocet', payload: {
  candidateGrid: marks, grid, mode: 'Plain', includeLinkedTemplateFootprint: true,
  includeLinkedTemplateNetworks: true,
} } });
const response = messages.find(message => message.id === 1 && message.type !== 'progress');
assert.ok(response?.result, JSON.stringify(response));
const triple = response.result.results.find(record => record.proofKind === 'three-als-cover-triple'
  && record.base.join() === '1,2,15,16,21,22'
  && record.coverProof.covers.map(cover => cover.sector).join() === '10,12,13,15');
assert.ok(triple, 'the regular Plain worker search must find the three-ALS proof');
const expected = [2, 13, 14, 22, 52, 72, 82, 102, 132, 134, 142, 182, 202, 273, 293, 353, 413];
assert.deepEqual(triple.eliminations.map(item => item.cell * 10 + item.digit), expected);
assert.deepEqual(triple.coverProof.needsThree.map(item => item.cell * 10 + item.digit), [353, 413]);
assert.ok(triple.eliminations.every(item => completion[item.cell] !== item.digit));

const ui = global.StormDokuApp.exocetSearch;
const eureka = ui.format(triple, core);
assert.match(eureka, /^Almost Triple Exocet · ALS\/AHS DOF: ALS DOF 1: r1c23 \{234\} \+ ALS DOF 1: r2c78 \{234\} \+ ALS DOF 1: r3c45 \{234\}/);
const coverNames = triple.coverProof.covers.map(cover => core.cellGroupName([...new Set(cover.atoms.map(item => item.cell))]));
assert.ok(eureka.includes('AHS covers {234}: ' + coverNames.slice(0, 3).join(' + ')));
assert.match(eureka, /Almost cover: AHS DOF 2: r12568c7 \{234\}/);
assert.doesNotMatch(eureka, /Targets|template|Twin/);
const step = checkRendering(triple, marks, grid);
const { exocetPreview: preview } = step;
assert.deepEqual([...preview.linkedAhs].sort((a, b) => a - b),
  [...new Set(triple.coverProof.covers.flatMap(cover => cover.atoms.map(item => item.cell)))].sort((a, b) => a - b));
assert.deepEqual(preview.alsBaseShade, new Map([[15, 1], [16, 1], [21, 2], [22, 2]]));
const overlap = [...preview.coverMarks].filter(atom => /^base(?:-[12])?$/.test(preview.marks.get(atom))
  && !step.elim.items.some(item => item.cell + ':' + item.digit === atom));
assert.ok(overlap.length, 'the renderer must check a live split-color candidate');
console.log(eureka);
console.log('Three-ALS Triple Exocet verified through the built worker and all four rendering views.');
