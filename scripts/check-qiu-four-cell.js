const assert = require('node:assert/strict');
const vm = require('node:vm');
const { buildSearchWorkerSource } = require('./build-search-worker.js');

let reply;
const worker = { postMessage: message => { reply = message; } };
vm.runInNewContext(buildSearchWorkerSource(), { self: worker });

// Published example 1057 and branch diagram 1058.
// https://sudoku.kazusa.tech/deadly-pattern-theory/08-qiu-deadly-pattern/02-examples-of-qiu-deadly-pattern#special-case-three-digits-in-four-cells
const diagram = `
568 2 3 568 79 79 56 4 1
1568 9 7 4 1568 168 256 3 28
4 18 158 1568 2 3 9 567 78
3 18 6 7 18 5 4 2 9
18 5 9 3 4 2 17 178 6
2 7 4 168 1689 1689 3 18 5
157 4 2 9 1567 167 8 1567 3
9 3 15 125 15678 1678 12567 1567 4
1578 6 158 125 3 4 1257 9 27
`.trim().split(/\s+/);

function search(values, options = {}) {
  assert.equal(values.length, 81);
  worker.onmessage({ data: {
    id: 1, type: 'qiu-deadly-pattern-type-1-3-digit',
    payload: {
      grid: values.map(value => value.length === 1 ? Number(value) : 0),
      candidateGrid: values.map(value => value.length === 1 ? [] : Array.from(value, Number)),
      ...options,
    },
  } });
  assert.ok(reply.result, JSON.stringify(reply));
  return JSON.parse(JSON.stringify(reply.result.results)).filter(record => record.fourCellQiu);
}

const transpose = cell => (cell % 9) * 9 + Math.floor(cell / 9);
const sorted = values => values.slice().sort((a, b) => a - b);
for (const transform of [cell => cell, transpose]) {
  const [record, extra] = search(diagram.map((_, cell) => diagram[transform(cell)]));
  assert.ok(record, 'Missing four-cell Qiu deduction');
  assert.equal(extra, undefined);
  assert.equal(record.forkDigit, 5);
  assert.deepEqual(sorted(record.eliminations.map(item => item.cell)), sorted([67, 68].map(transform)));
  assert.ok(record.eliminations.every(item => item.digit === 1));
  const [single, pair, trade] = [20, 21, 25].map(cell => record.branches.find(branch => branch.seat === transform(cell)));
  assert.ok(single.witnesses.every(witness => witness.cells.length === 1 && witness.cells[0] === transform(65)));
  assert.ok(pair.witnesses.every(witness => sorted(witness.cells).join() === sorted([66, 75].map(transform)).join()));
  assert.deepEqual(record.digits, [1, 6, 7]);
  assert.ok(trade.stateTransition.verified);
}
assert.equal(search(diagram, { maxStates: 1 }).length, 0);
const brokenPair = [...diagram];
brokenPair[66] = '1258';
assert.equal(search(brokenPair).length, 0);
console.log('Four-cell three-digit Qiu worker checks passed.');

// Exercise the result controls and the real board highlight code with a
// lightweight DOM stand-in so this also runs in the Node regression suite.
const fs = require('node:fs');
class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.classes = new Set();
    this.attrs = {};
    this.events = {};
    this.classList = {
      add: (...names) => names.forEach(name => this.classes.add(name)),
      toggle: (name, enabled) => enabled ? this.classes.add(name) : this.classes.delete(name),
    };
  }
  set textContent(value) { this.text = value; this.children = []; }
  get textContent() { return this.text; }
  setAttribute(key, value) { this.attrs[key] = value; }
  removeAttribute(key) { delete this.attrs[key]; }
  appendChild(child) { this.children.push(child); }
  addEventListener(event, callback) { this.events[event] = callback; }
  click() { this.events.click(); }
}

function buttons(element) {
  return [ ...(element.tag === 'button' ? [element] : []), ...element.children.flatMap(buttons) ];
}

const ui = { document: {
  createElement: tag => new Element(tag),
  querySelectorAll: () => [],
  getElementById: () => null,
} };
ui.window = ui;
vm.createContext(ui);
for (const file of ['browser-core', 'app-bug-search', 'app-highlight-context', 'app-board-cell-view', 'app-board-candidate-view']) {
  vm.runInContext(fs.readFileSync(require('node:path').join(__dirname, '..', 'src', file + '.js'), 'utf8'), ui);
}

const state = {
  grid: diagram.map(value => value.length === 1 ? Number(value) : 0),
  candidates: diagram.map(value => value.length === 1 ? [] : Array.from(value, Number)),
};
const [proof] = search(diagram);
const regular = {
  ...proof, name: 'Regular proof', fourCellQiu: false,
  highlights: { base: [61, 70], support: [58, 59, 67, 68] },
};
state.reports = { tested: { results: [proof, regular], gridKey: JSON.stringify([state.candidates, state.grid]) } };
const results = new Element('div');
const noop = () => {};
const controller = ui.StormDokuApp.bugSearch.create({
  elements: { results, button: new Element('button') }, state, core: ui.StormDoku,
  qiu: true, actions: { renderBoard: noop, openReportPanel: noop, focusMap: noop, setStatus: noop },
});
const app = ui.StormDokuApp;
const cellView = app.boardCellView.create({
  variantCellClasses: () => [], digitHighlightIsVisible: () => false, bindPlayerCellElement: noop,
});
const candidateView = app.boardCandidateView.create({ documentRef: ui.document });

function highlightedBoard() {
  const empty = new Map();
  const context = app.highlightContext.buildActiveStepHighlightContext({
    activeStep: state.activeStep, activeStepRemoved: state.activeStep.elim.items,
  });
  const highlights = new Proxy(context, {
    get: (target, key) => key in target ? target[key]
      : /(?:Marks|ByCell|ByAtom)$/.test(key) ? empty : undefined,
  });
  const subset = [], elims = [], assumptions = [];
  for (let cell = 0; cell < 81; cell += 1) {
    const el = new Element('div');
    cellView.decorate({ el, cell, originalPuzzle: state.grid, promotedValues: [], puzzle: state.grid, highlights });
    if (el.classes.has('subset-vertex')) subset.push(cell);
    const marks = candidateView.render({
      cell, highlights, cand: state.candidates,
      cellHasCandidate: (index, digit) => state.candidates[index].includes(digit),
      digitHighlightIsVisible: () => false, candidateSizeFilterDigitMatches: () => false,
      markFor: () => '', bindPlayerDigitElement: noop, chainCandidateIsVisible: () => false,
    });
    for (const [index, mark] of marks.children.entries()) {
      if (mark.classes.has('elim-digit')) elims.push([cell, index + 1]);
      if (mark.classes.has('uniqueness-forcing-on-digit')) assumptions.push([cell, index + 1]);
    }
  }
  return { subset, elims, assumptions };
}
controller.render();
buttons(results)[0].click();
assert.equal(buttons(results).filter(button => button.attrs['aria-pressed'] === 'true').length, 1);
for (const [seat, expected] of [[20, [20, 65]], [21, [21, 66, 75]], [25, [25, 58, 59, 61, 67, 68, 70]]]) {
  const label = ui.StormDoku.cellName(seat) + '=5';
  buttons(results).find(button => button.textContent.startsWith(label)).click();
  const selected = buttons(results).filter(button => button.attrs['aria-pressed'] === 'true');
  assert.equal(selected.length, 1);
  assert.ok(selected[0].textContent.startsWith(label));
  assert.deepEqual(highlightedBoard(), { subset: expected, elims: [[67, 1], [68, 1]], assumptions: [[seat, 5]] });
}
buttons(results).find(button => button.textContent.startsWith('Regular proof')).click();
assert.equal(buttons(results).length, 2);
assert.deepEqual(highlightedBoard(), { subset: [58, 59, 61, 67, 68, 70], elims: [[67, 1], [68, 1]], assumptions: [] });
console.log('Qiu result selection and board mark checks passed.');
