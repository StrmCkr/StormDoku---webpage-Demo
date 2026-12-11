/* StormDoku board cell shell and cell-level highlight presentation. */
(function installBoardCellView(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function create({ variantCellClasses, applyCandidateSizeFilterStyle, digitHighlightIsVisible,
    applyAlsColorVars, applyAhsColorVars, applyAlsPartitionColors, bindPlayerCellElement }) {
    function decorate({ el, cell, originalPuzzle, promotedValues, puzzle, variantSettings, highlights }) {
      el.className = 'cell';
      if (originalPuzzle[cell]) el.classList.add('given');
      if (promotedValues[cell]) el.classList.add('solved');
      el.classList.add(...variantCellClasses(cell, variantSettings));
      if (highlights.candidateSizeFilterCells.has(cell)) {
        el.classList.add('candidate-size-filter-cell');
        applyCandidateSizeFilterStyle(el, highlights.candidateSizeFilterStyle);
      }
      const fixedDigit = puzzle[cell] || promotedValues[cell] || 0;
      if (fixedDigit && digitHighlightIsVisible(cell, fixedDigit)) {
        el.classList.add('digit-focus-cell', 'digit-focus-' + fixedDigit);
      }
      if (highlights.isChromatic && highlights.chromaticCells.has(cell)) {
        el.classList.add('chromatic-cell');
        if (highlights.chromaticCoreCells.has(cell)) el.classList.add('chromatic-core-cell');
        if (highlights.chromaticGuardians.has(cell)) el.classList.add('chromatic-guardian-cell');
      }
      if (highlights.symmetryPreview?.cells.has(cell)) el.classList.add('symmetry-proof-cell');
      const doubleGuardian = highlights.doubleGuardianPreview;
      if (doubleGuardian?.orangeCells.has(cell)) el.classList.add('double-guardian-orange');
      if (doubleGuardian?.guardianCells.has(cell)) el.classList.add('double-guardian-red');
      const guardianRoles = highlights.guardianSeatPreview?.cells.get(cell);
      if (guardianRoles?.length) {
        const palette = highlights.guardianSeatPreview.groupColours || [
          '#7847b8', '#2868ae', '#248377', '#a44285', '#52762a', '#555ba3',
        ];
        const groups = [...new Set(guardianRoles.map(item => item.index))];
        const colors = groups.map(index => palette[index % palette.length]);
        const stops = colors.map((color, i) =>
          `${color} ${100 * i / colors.length}% ${100 * (i + 1) / colors.length}%`);
        el.classList.add('guardian-seat-colour');
        if (guardianRoles.some(item => item.role === 'T')) el.classList.add('guardian-seat-exchange');
        el.style.setProperty('--guardian-seat-colors', `linear-gradient(90deg,${stops.join(',')})`);
        el.style.setProperty('--guardian-seat-primary', colors[0]);
      } else {
        el.style.removeProperty('--guardian-seat-colors');
        el.style.removeProperty('--guardian-seat-primary');
      }
      if (highlights.variantXorLeftCells?.has(cell)) el.classList.add('variant-blr-left-cell');
      if (highlights.variantXorRightCells?.has(cell)) el.classList.add('variant-blr-right-cell');
      if (highlights.exocetPreview?.base.has(cell)) el.classList.add('exocet-base-cell');
      const exocetBaseShade = highlights.exocetPreview?.alsBaseShade?.get(cell);
      if (exocetBaseShade) el.classList.add('exocet-base-' + exocetBaseShade + '-cell');
      if (highlights.exocetPreview?.targets.has(cell)) el.classList.add('exocet-target-cell');
      if (highlights.exocetPreview?.groupedTargets?.has(cell)) el.classList.add('exocet-grouped-target-cell');
      if (highlights.exocetPreview?.linkedAls?.has(cell)) el.classList.add('exocet-base-cell');
      if (highlights.exocetPreview?.linkedAhs?.has(cell)) el.classList.add('ahs-record-cell');
      if (highlights.exocetPreview?.cross.has(cell)) el.classList.add('exocet-cross-cell');
      if (highlights.exocetPreview?.condition4?.has(cell)) el.classList.add('exocet-condition4-cell');
      if (highlights.exocetPreview?.placements?.has(cell)) el.classList.add('exocet-placement-cell');
      if (highlights.exocetPreview?.uniqueness?.has(cell)) el.classList.add('exocet-uniqueness-cell');
      if (highlights.exocetPreview?.xRegion?.has(cell)) el.classList.add('exocet-x-region-cell');
      if (highlights.exocetPreview?.xGivens?.has(cell)) el.classList.add('exocet-x-given-cell');
      const symmetryOrder = highlights.symmetryPreview?.order.get(cell);
      if (symmetryOrder) el.setAttribute('data-symmetry-order', String(symmetryOrder));
      else el.removeAttribute('data-symmetry-order');
      if (highlights.isFish && highlights.fishCells.has(cell)) el.classList.add('fish-intersection');
      if (highlights.isMsls && highlights.mslsBaseCells.has(cell)) el.classList.add('msls-base');
      if (highlights.isMsls && highlights.mslsCoverCells.has(cell)) el.classList.add('msls-cover');
      if (highlights.isFish && highlights.fins.has(cell) && !highlights.vertices.has(cell)) el.classList.add('fish-fin');
      if (highlights.isSubset && !highlights.isHiddenSubset && highlights.vertices.has(cell)) el.classList.add('subset-vertex');
      if (highlights.isFish && highlights.vertices.has(cell)) el.classList.add('fish-vertex');
      if (highlights.isChain && highlights.chainAlsCells.has(cell)) {
        el.classList.add('chain-als-cell');
        applyAlsColorVars(el, highlights.chainAlsStyleByCell.get(cell));
      }
      if (highlights.isChain && highlights.chainAhsCells.has(cell)) {
        el.classList.add('ahs-record-cell');
        applyAhsColorVars(el, highlights.chainAhsStyleByCell.get(cell));
      }
      if (highlights.isAlsRecord && highlights.alsRecordCells.has(cell)) {
        el.classList.add('chain-als-cell');
        const styles = highlights.alsRecordStylesByCell?.get(cell);
        if (styles?.length > 1) applyAlsPartitionColors(el, styles);
        else applyAlsColorVars(el, styles?.[0] || highlights.alsRecordColor);
      }
      if (highlights.isAlsDof && highlights.alsDofCells.has(cell)) {
        el.classList.add('chain-als-cell');
        applyAlsPartitionColors(el, highlights.alsDofStylesByCell.get(cell));
      }
      if (highlights.isNonConsecutiveAlsDof && highlights.alsDofClauseCells.has(cell)) el.classList.add('chain-als-cell');
      if (highlights.isAhsRecord && highlights.ahsRecordCells.has(cell)) {
        el.classList.add('ahs-record-cell');
        applyAhsColorVars(el, highlights.ahsRecordStylesByCell?.get(cell) || highlights.ahsRecordColor);
      }
      if (highlights.isAhsDof && highlights.ahsDofRecordCells.has(cell)) {
        el.classList.add('ahs-record-cell');
        applyAhsColorVars(el, highlights.ahsDofRecordColor);
      }
      if (highlights.isChain && highlights.chainAlsEntryCells.has(cell)) el.classList.add('chain-als-entry');
      if (highlights.isChain && highlights.chainAlsExitCells.has(cell)) el.classList.add('chain-als-exit');
      if (highlights.isStrongLink && highlights.strongLink.activeCells?.includes(cell)) el.classList.add('strong-link-active-cell');
      if (highlights.isStrongLink && highlights.strongLink.linkedCells?.includes(cell)) el.classList.add('strong-link-linked-cell');
      const strongLinkPartition = highlights.strongLinkPartitionByCell.get(cell);
      if (strongLinkPartition === 'active') el.classList.add('strong-link-partition-active');
      if (strongLinkPartition === 'linked') el.classList.add('strong-link-partition-linked');
      if (strongLinkPartition === 'empty') el.classList.add('strong-link-partition-empty');
      bindPlayerCellElement(el, cell);
      return strongLinkPartition;
    }

    return { decorate };
  }

  app.boardCellView = { create };
})(window);
