// Exercise the actual candidate and Rn/Cn/Bn renderers with unrelated overlays off.
const assert = require('node:assert/strict');
require('../src/app-board-candidate-view');
require('../src/app-board-cell-view');
require('../src/app-vantage-view');
const app = global.StormDokuApp, noop = () => {};
function documentMock() {
  const doc = { createElement() {
    const classes = new Set();
    let text = '';
    return { ownerDocument: doc, children: [], attributes: {},
      style: { setProperty() {}, removeProperty() {} },
      get className() { return [...classes].join(' '); },
      set className(value) { classes.clear(); for (const name of value.split(' ').filter(Boolean)) classes.add(name); },
      classList: { add(...values) { values.forEach(value => classes.add(value)); }, contains: value => classes.has(value) },
      get textContent() { return text; }, set textContent(value) { text = value; this.children = []; },
      setAttribute(name, value) { this.attributes[name] = value; }, removeAttribute(name) { delete this.attributes[name]; },
      appendChild(child) { this.children.push(child); },
    };
  } };
  return doc;
}
function checkRendering(record, marks, grid) {
  const proof = app.exocetSearch.format(record, global.StormDoku);
  const step = app.exocetSearch.stepFromRecord(record, marks, grid, proof);
  const removed = new Set(step.elim.items.map(item => item.cell + ':' + item.digit));
  const neutral = new Map();
  const highlights = new Proxy({ exocetPreview: step.exocetPreview, removedMarks: removed,
    symmetryPreview: null, doubleGuardianPreview: null, guardianSeatPreview: null, hydraChains: [] }, { get(target, key) {
    if (key in target) return target[key];
    return String(key).startsWith('is') ? false : neutral;
  } });
  const documentRef = documentMock(), common = {
    highlights, cand: marks, cellHasCandidate: (cell, digit) => marks[cell].includes(digit),
    digitHighlightIsVisible: () => false, candidateSizeFilterDigitMatches: () => false,
    applyCandidateSizeFilterStyle: noop, applyMultiColoringStyle: noop, applyAlsColorVars: noop, applyAhsColorVars: noop,
  };
  function verify(elements, view) {
    for (const atom of removed) {
      const element = elements.get(atom);
      assert.ok(element?.classList.contains('elim-digit'), view + ' lost elimination ' + atom);
      assert.ok(element.textContent, view + ' hid elimination ' + atom);
      assert.ok(!/exocet-(base(?:-[1-5]|-cover)?|target|mirror|cross|locked|template|uniqueness|placement|spoiler)-digit|ahs-record-digit/.test(element.className),
        view + ' overwrote an elimination with a source colour');
    }
    for (const [atom, role] of step.exocetPreview.marks) {
      const cell = Number(atom.split(':')[0]);
      if (removed.has(atom) || grid[cell]) continue;
      const element = elements.get(atom);
      const roleClass = role === 'ahs' ? 'ahs-record-digit' : 'exocet-' + role + '-digit';
      assert.ok(element?.classList.contains(roleClass), view + ' lost ' + role + ' ' + atom);
      if ((role === 'base' || role.startsWith('base-')) && step.exocetPreview.coverMarks?.has(atom)) {
        assert.ok(element.classList.contains('exocet-base-cover-digit'), view + ' lost the base/cover split for ' + atom);
      }
      assert.ok(element.textContent, view + ' hid source ' + atom);
    }
  }
  const elements = new Map(), candidateView = app.boardCandidateView.create({ documentRef });
  for (let cell = 0; cell < 81; cell++) candidateView.render({ ...common, cell,
    markFor: (c, digit) => marks[c].includes(digit) ? String(digit) : '',
    chainCandidateIsVisible: () => false,
    bindPlayerDigitElement: (element, c, digit) => elements.set(c + ':' + digit, element),
  });
  verify(elements, 'RC');
  if (step.exocetPreview.alsBaseShade.size) {
    const cellView = app.boardCellView.create({ ...common, variantCellClasses: () => [],
      applyAlsPartitionColors: noop, bindPlayerCellElement: noop });
    for (const [cell, shade] of step.exocetPreview.alsBaseShade) {
      const el = documentRef.createElement('div');
      cellView.decorate({ el, cell, originalPuzzle: grid, promotedValues: Array(81).fill(0),
        puzzle: grid, variantSettings: {}, highlights });
      assert.ok(el.classList.contains('exocet-base-' + shade + '-cell'), 'RC lost ALS base shade');
    }
  }
  if (step.exocetPreview.condition4.size || step.placements.length) {
    const view=app.boardCellView.create({...common,variantCellClasses:()=>[],applyAlsPartitionColors:noop,bindPlayerCellElement:noop});
    for(const cell of [...step.exocetPreview.condition4,...step.placements.map(item => item.cell)]) {
      const el=documentRef.createElement('div');
      view.decorate({el,cell,originalPuzzle:grid,promotedValues:Array(81).fill(0),puzzle:grid,variantSettings:{},highlights});
      if(step.exocetPreview.condition4.has(cell))assert.ok(el.classList.contains('exocet-condition4-cell'));
      assert.equal(el.classList.contains('exocet-placement-cell'), step.exocetPreview.placements.has(cell));
    }
  }
  if (record.proofKind === 'x-rule' || record.msls) {
    const cellView = app.boardCellView.create({ ...common, variantCellClasses: () => [],
      applyAlsPartitionColors: noop, bindPlayerCellElement: noop });
    for (const cell of step.exocetPreview.xRegion) {
      const el = documentRef.createElement('div');
      cellView.decorate({ el, cell, originalPuzzle: grid, promotedValues: Array(81).fill(0), puzzle: grid, variantSettings: {}, highlights });
      assert.ok(el.classList.contains('exocet-x-region-cell'), 'RC lost X-region frame');
      if (step.exocetPreview.xGivens.has(cell)) assert.ok(el.classList.contains('exocet-x-given-cell'), 'RC lost original-clue highlight');
    }
    if(record.msls)for(const {cell} of record.msls.givens){
      const el=documentRef.createElement('div');
      cellView.decorate({el,cell,originalPuzzle:grid,promotedValues:Array(81).fill(0),puzzle:grid,variantSettings:{},highlights});
      assert.ok(el.classList.contains('exocet-x-given-cell'),'RC lost MSLS placed-digit support');
    }
  }
  const previous = global.document;
  global.document = documentRef;
  try {
    for (const view of ['Rn', 'Cn', 'Bn']) {
      const byAtom = new Map(), boardEl = documentRef.createElement('div');
      const cellAt = (v, sector, position) => v === 'Rn' ? sector * 9 + position
        : v === 'Cn' ? position * 9 + sector
          : (Math.floor(sector / 3) * 3 + Math.floor(position / 3)) * 9 + sector % 3 * 3 + position % 3;
      const slice = Array.from({ length: 9 }, (_, sector) => Array.from({ length: 9 }, (_, index) =>
        new Set(Array.from({ length: 9 }, (_, position) => position).filter(position => marks[cellAt(view, sector, position)].includes(index + 1)))));
      app.vantageView.renderBoard({ ...common, view, slice, boardEl, puzzle: grid, showFixed: true, selectedPlayerCell: null,
        vantageCellFromSlot: cellAt, atomKey: (cell, digit) => cell + ':' + digit,
        bindPlayerDigitElement: (element, cell, digit) => byAtom.set(cell + ':' + digit, element),
        renderVantageChainOverlay: noop, renderHydraAlsDofOverlay: noop, renderAlsDofOverlay: noop, renderVantageStrongLinkOverlay: noop,
      });
      verify(byAtom, view);
      for (const [cell, shade] of step.exocetPreview.alsBaseShade) {
        for (const digit of marks[cell]) {
          assert.ok(byAtom.get(cell + ':' + digit)?.classList.contains('exocet-base-' + shade + '-cell'),
            view + ' lost ALS base shade');
        }
      }
      for (const { cell, digit } of step.placements) {
        const mark = byAtom.get(cell + ':' + digit);
        assert.equal(Boolean(mark?.classList.contains('exocet-placement-cell')),
          step.exocetPreview.placements.has(cell), view + ' placement highlight mismatch');
      }
      for(const proof of record.condition4Proofs || [])for(const item of proof.nonBaseSupport) {
        if(removed.has(item.cell+':'+item.digit))continue;
        const mark=byAtom.get(item.cell+':'+item.digit);
        assert.ok(mark?.classList.contains('exocet-mirror-digit')&&mark.classList.contains('exocet-condition4-cell'),view+' lost conditional mirror fact');
      }
      if (record.proofKind === 'x-rule') for (const proof of record.uniquenessArgument.xRegions) for (const item of proof.givens) {
        const mark = byAtom.get(item.cell + ':' + item.digit);
        assert.ok(mark.classList.contains('exocet-x-given-digit') && mark.classList.contains('exocet-x-given-cell'), view + ' lost X-rule clue');
      }
      if(record.msls)for(const item of record.msls.givens){
        const mark=byAtom.get(item.cell+':'+item.digit);
        assert.ok(mark.classList.contains('exocet-x-given-digit')&&mark.classList.contains('exocet-x-given-cell'),view+' lost MSLS placed-digit support');
      }
    }
  } finally { global.document = previous; }
  return step;
}
function checkProofSwitch(first,second,marks,grid) {
  const previews=[first,second].map(record=>app.exocetSearch.stepFromRecord(record,marks,grid,'proof').exocetPreview);
  const neutral=new Map(),highlights=new Proxy({exocetPreview:previews[0],symmetryPreview:null,doubleGuardianPreview:null,guardianSeatPreview:null,hydraChains:[]},{get(target,key){
    return key in target?target[key]:String(key).startsWith('is')?false:neutral;
  }});
  const doc=documentMock(),elements=Array.from({length:81},()=>doc.createElement('div'));
  const view=app.boardCellView.create({variantCellClasses:()=>[],applyCandidateSizeFilterStyle:noop,digitHighlightIsVisible:()=>false,
    applyAlsColorVars:noop,applyAhsColorVars:noop,applyAlsPartitionColors:noop,bindPlayerCellElement:noop});
  for(const preview of previews) {
    highlights.exocetPreview=preview;
    for(let cell=0;cell<81;cell++) {
      view.decorate({el:elements[cell],cell,originalPuzzle:grid,promotedValues:Array(81).fill(0),puzzle:grid,variantSettings:{},highlights});
      for(const role of ['base','target','cross','condition4','placement']) assert.equal(elements[cell].classList.contains('exocet-'+role+'-cell'),
        (role==='target'?preview.targets:role==='placement'?preview.placements:preview[role]).has(cell),'Proof switch left an incorrect '+role+' frame at '+cell);
      assert.equal(elements[cell].classList.contains('exocet-grouped-target-cell'), !!preview.groupedTargets?.has(cell));
    }
  }
}
module.exports = { checkRendering,checkProofSwitch };
