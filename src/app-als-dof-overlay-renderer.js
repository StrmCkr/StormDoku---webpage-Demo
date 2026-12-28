/* StormDoku ALS-DOF overlay presentation. */
(function installAlsDofOverlayRenderer(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function create({
    boardEl, documentRef = global.document, drawArc,
    vantageClosestAnchorPair, groupedAnchorPair,
  }) {
    function drawBridge(svg, pair, lane) {
      const drawn = svg.querySelectorAll('.chain-weak-group');
      for (const anchor of [pair.from, pair.to]) {
        if (!anchor.bubble) continue;
        const path = app.chainVisualGeometry.bubblePath(anchor.bubble);
        if ([...drawn].some(outline => outline.getAttribute('d') === path)) continue;
        app.chainSideBoxDrawing.drawDigitBubble(svg, anchor.bubble,
          'strong-link-side-box strong-link-start-box chain-weak-group', documentRef);
      }
      drawArc(svg, pair.from, pair.to, 'chain-weak-line', -4.5, lane);
    }

    function render(record, vantage = false) {
      if (!record || !record.primaryA) return;
      const svg = documentRef.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'chain-overlay als-dof-overlay');
      svg.setAttribute('viewBox', '0 0 100 100');
      svg.setAttribute('aria-hidden', 'true');
      const hubSide = { cells: record.primaryA.cells || [], digits: record.primaryA.digits || [] };
      const anchorPair = vantage ? vantageClosestAnchorPair : groupedAnchorPair;
      const auxiliary = record.auxiliary || [];
      const center = (auxiliary.length - 1) / 2;
      const endpointSide = record.primaryC
        ? { cells: record.primaryC.cells || [], digits: record.primaryC.digits || [] }
        : null;
      if (record.chainForm === 'auxiliary-hub-path' && endpointSide) {
        const pathSides = [hubSide, ...auxiliary.map(node => ({
          cells: node.cells || [], digits: node.digits || [],
        })), endpointSide];
        for (let index = 0; index < pathSides.length - 1; index += 1) {
          const left = pathSides[index];
          const right = pathSides[index + 1];
          const bridgeList = index === 0
            ? auxiliary[0]?.pathPrevBridges || []
            : auxiliary[index - 1]?.pathNextBridges || [];
          const digits = bridgeList.map(bridge => bridge.digit).filter(digit => digit != null);
          const digitCenter = (digits.length - 1) / 2;
          for (const [digitIndex, digit] of digits.entries()) {
            const pair = anchorPair(left, right, digit, digit);
            if (!pair) continue;
            drawBridge(svg, pair,
              (index - (pathSides.length - 2) / 2) * 1.2 + (digitIndex - digitCenter) * .7);
          }
        }
        boardEl.appendChild(svg);
        return;
      }
      for (const [index, node] of auxiliary.entries()) {
        const side = { cells: node.cells || [], digits: node.digits || [] };
        const aBridgeDigits = (node.aBridges || []).map(bridge => bridge.digit).filter(digit => digit != null);
        const weakDigits = aBridgeDigits.length
          ? [...new Set(aBridgeDigits)]
          : node.rccDigits?.length ? node.rccDigits : [node.rccDigit ?? null].filter(digit => digit != null);
        const digitCenter = (weakDigits.length - 1) / 2;
        for (const [digitIndex, weakDigit] of weakDigits.entries()) {
          const pair = anchorPair(hubSide, side, weakDigit, weakDigit);
          if (!pair) continue;
          drawBridge(svg, pair,
            (index - center) * 1.2 + (digitIndex - digitCenter) * .7);
        }
        if (endpointSide) {
          const terminalDigits = (node.cBridges || []).map(bridge => bridge.digit).filter(digit => digit != null);
          const terminalCenter = (terminalDigits.length - 1) / 2;
          for (const [digitIndex, terminalDigit] of terminalDigits.entries()) {
            const pair = anchorPair(side, endpointSide, terminalDigit, terminalDigit);
            if (!pair) continue;
            drawBridge(svg, pair,
              (index - center) * 1.2 + (digitIndex - terminalCenter) * .7);
          }
        }
      }
      boardEl.appendChild(svg);
    }

    function renderHydra(record, vantage = false) {
      if (!record || !record.primaryA) return;
      const svg = documentRef.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'chain-overlay als-dof-overlay hydra-als-dof-overlay');
      svg.setAttribute('viewBox', '0 0 100 100');
      svg.setAttribute('aria-hidden', 'true');
      const hubSide = {
        cells: record.primaryA.cells || record.primaryA.alsAllCells || [],
        digits: record.primaryA.digits || record.primaryA.alsDigits || [],
      };
      const branchesById = new Map((record.auxiliary || []).map(node => [
        node.hydraParticipantId,
        { cells: node.cells || node.alsAllCells || [], digits: node.digits || node.alsDigits || [] },
      ]));
      for (const node of record.baseNodes || []) {
        if (node.id === record.primaryA.id) continue;
        for (const cell of node.cells || []) {
          if (!(record.primaryA.cells || []).includes(cell)) continue;
          const mark = documentRef.createElementNS('http://www.w3.org/2000/svg', 'circle');
          mark.setAttribute('cx', ((cell % 9) + .5) * 100 / 9);
          mark.setAttribute('cy', (Math.floor(cell / 9) + .5) * 100 / 9);
          mark.setAttribute('r', '1.2'); mark.setAttribute('class', 'hydra-shared-cell');
          svg.appendChild(mark);
        }
      }
      for (const branch of record.hydraBranches || []) {
        const side = branchesById.get(branch.participantId);
        if (branch.rcc?.kind === 'shared-cell' || branch.rcc?.kind === 'restricted-digit') {
          for (const bridge of [branch.rcc, branch.terminalBridge].filter(Boolean)) {
            if (bridge.kind === 'shared-cell') {
              for (const cell of bridge.leftCells || []) {
                const p = { x: ((cell % 9) + 0.5) * 100 / 9,
                  y: (Math.floor(cell / 9) + 0.5) * 100 / 9 };
                const mark = documentRef.createElementNS('http://www.w3.org/2000/svg', 'circle');
                mark.setAttribute('cx', p.x); mark.setAttribute('cy', p.y);
                mark.setAttribute('r', '1.2'); mark.setAttribute('class', 'hydra-shared-cell');
                svg.appendChild(mark);
              }
            } else if (side && bridge.digit != null) {
              const pair = (vantage ? vantageClosestAnchorPair : groupedAnchorPair)(
                { cells: bridge.leftCells, digits: [bridge.digit] },
                { cells: bridge.rightCells, digits: [bridge.digit] }, bridge.digit, bridge.digit);
              if (pair) drawBridge(svg, pair, 0);
            }
          }
          continue;
        }
        const digit = branch.rcc?.digit;
        if (!side || digit == null) continue;
        const pair = (vantage ? vantageClosestAnchorPair : groupedAnchorPair)(hubSide, side, digit, digit);
        if (pair) drawBridge(svg, pair, 0);
      }
      boardEl.appendChild(svg);
    }

    return { render, renderHydra };
  }

  app.alsDofOverlayRenderer = { create };
})(window);
