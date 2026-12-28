/* StormDoku generic chain SVG overlay presentation. */
(function installChainOverlayRenderer(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function create({
    boardEl, documentRef = global.document, orientedDisplayChainSteps,
    isModuleVisualStep, isAlmostFishVisualStep, drawAlmostFishOverlay,
    drawSideDigitBoxes, drawGroupedEndpointBox, visibleChainExitSide,
    visibleChainEntrySide, drawChainSectorFrames, digitAnchor, drawArc,
    resolvedWeakDigits,
    moduleVisualSides, crossDigitAnchorPair, groupedAnchorPair,
    drawStrongConnection,
  }) {
    function drawWeakConnection(
      svg,
      fromSide,
      toSide,
      weakFromDigit = null,
      weakToDigit = weakFromDigit,
      allowMissing = false,
      forcing = false,
      walked = false,
      lane = 0,
    ) {
      ({ fromDigit: weakFromDigit, toDigit: weakToDigit } = resolvedWeakDigits(
        fromSide, toSide, weakFromDigit, weakToDigit, walked,
      ));
      const pair = groupedAnchorPair(
        fromSide,
        toSide,
        weakFromDigit,
        weakToDigit,
        allowMissing,
      );
      if (!pair) return;
      for (const [anchor, className] of [
        [pair.from, forcing ? 'uniqueness-forcing-on-box' : 'strong-link-start-box'],
        [pair.to, forcing ? 'uniqueness-forcing-off-box' : 'strong-link-start-box'],
      ]) {
        if (anchor.bubble) app.chainSideBoxDrawing.drawDigitBubble(svg, anchor.bubble,
          'strong-link-side-box ' + className, documentRef);
      }
      drawArc(svg, pair.from, pair.to, 'chain-weak-line', -4.5, lane);
    }

    function drawWeakConnections(svg, fromSide, toSide, weakDigits = []) {
      const digits = [...new Set((Array.isArray(weakDigits) ? weakDigits : [weakDigits])
        .filter(digit => digit != null))];
      if (!digits.length) {
        drawWeakConnection(svg, fromSide, toSide);
        return;
      }

      const center = (digits.length - 1) / 2;
      for (let index = 0; index < digits.length; index += 1) {
        drawWeakConnection(svg, fromSide, toSide, digits[index], digits[index],
          false, false, true, (index - center) * 1.1);
      }
    }

    function drawAhsXzBridgeConnections(svg, step) {
      const module = step.module;
      const bridgeCells = module?.rccBridgeCells || [];
      if (!bridgeCells.length) return false;
      const entryMap = module.entrySideRccDigitsByCell || {};
      const exitMap = module.exitSideRccDigitsByCell || {};
      const moduleSides = moduleVisualSides(step);
      const digitsIn = value => (Array.isArray(value) ? value : [value])
        .flatMap(item => String(item ?? '').match(/[1-9]/g) || [])
        .map(Number);
      const digitsFor = map => [...new Set(bridgeCells.flatMap(cell =>
        digitsIn(map[cell] || map[String(cell)])))];
      const entryDigits = digitsFor(entryMap);
      const exitDigits = digitsFor(exitMap);
      if (!entryDigits.length && !exitDigits.length) return false;
      const entryBridge = { cells: bridgeCells, digits: entryDigits };
      const exitBridge = { cells: bridgeCells, digits: exitDigits };
      const entryPair = crossDigitAnchorPair(
        moduleSides.entry,
        entryBridge,
        moduleSides.entry?.digits,
        entryDigits,
      );
      const exitPair = crossDigitAnchorPair(
        exitBridge,
        moduleSides.exit,
        exitDigits,
        moduleSides.exit?.digits,
      );
      if (entryPair) drawArc(svg, entryPair.from, entryPair.to, 'chain-weak-line', -4.5, 0);
      if (exitPair) drawArc(svg, exitPair.from, exitPair.to, 'chain-weak-line', -4.5, 0);
      return !!(entryPair || exitPair);
    }

    function drawDirectAlcContacts(svg, chain, fromSide, toSide, reverse = false) {
      const contacts = chain?.alcXz?.contacts || [];
      if (!contacts.length) return false;
      const fromCells = new Set(fromSide?.cells || []);
      const toCells = new Set(toSide?.cells || []);
      let drawn = false;
      contacts.forEach((contact, index) => {
        const candidates = (contact.pairs || [])
          .map(pair => reverse ? [pair[1], pair[0]] : pair)
          .filter(pair => fromCells.has(pair[0]) && toCells.has(pair[1])
            && (fromSide?.digitsByCell?.[String(pair[0])] || fromSide?.digits || [])
              .includes(Number(contact.digit))
            && (toSide?.digitsByCell?.[String(pair[1])] || toSide?.digits || [])
              .includes(Number(contact.digit)));
        if (!candidates.length) return;
        const pair = candidates[0];
        const from = digitAnchor(pair[0], Number(contact.digit));
        const to = digitAnchor(pair[1], Number(contact.digit));
        if (!from || !to) return;
        drawArc(svg, from, to, 'chain-weak-line', -4.5, (index - (contacts.length - 1) / 2) * 1.1);
        drawn = true;
      });
      return drawn;
    }

    function render(chain) {
      const svg = documentRef.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'chain-overlay');
      svg.setAttribute('viewBox', '0 0 100 100');
      svg.setAttribute('aria-hidden', 'true');
      const steps = orientedDisplayChainSteps(chain.steps);
      const isPureXyChain = steps.length > 0
        && steps.every(step => step.family === 'SL' && Number(step.linkType) === 4);
      if (steps.length) {
        const digits = [...new Set((chain.eliminations || []).map(item => item.digit))];
        for (const [step, side, className] of [
          [steps[0], visibleChainEntrySide(steps[0]), 'strong-link-side-box strong-link-start-box'],
          [steps[steps.length - 1], visibleChainExitSide(steps[steps.length - 1]), 'strong-link-side-box strong-link-end-box'],
        ]) {
          if (step.family === 'ALS') drawSideDigitBoxes(svg, side, className, null, digits);
        }
      }

      if (chain.ahsXy) {
        for (const [index, step] of steps.entries()) {
          const boxClass = index % 2
            ? 'strong-link-side-box strong-link-end-box'
            : 'strong-link-side-box strong-link-start-box';
          drawSideDigitBoxes(svg, step.entry, boxClass);
        }
        for (const bridge of chain.ahsXy.bridges || []) {
          if (bridge?.kind !== 'Position') continue;
          for (const pair of bridge.pairs || []) {
            if (!Array.isArray(pair) || pair.length < 2) continue;
            drawWeakConnection(svg,
              { cells: [pair[0]], digits: [bridge.digit] },
              { cells: [pair[1]], digits: [bridge.digit] });
          }
        }
        boardEl.appendChild(svg);
        return;
      }

      for (let index = 0; index < steps.length; index += 1) {
        const step = steps[index];
        drawAlmostFishOverlay(svg, step);
        // Cell and candidate colours for grouped Fireworks are supplied by
        // the chain highlight builder, using the standard AHS palette.

        if (!step.groupedFirework && !isModuleVisualStep(step) && !isPureXyChain) {
          if (index > 0) {
            drawSideDigitBoxes(svg, step.entry, 'strong-link-side-box strong-link-start-box');
          }
          if (index < steps.length - 1) {
            drawSideDigitBoxes(svg, step.exit, 'strong-link-side-box strong-link-end-box');
          }
        }
        if (!step.groupedFirework && !isModuleVisualStep(step) && !isPureXyChain) {
          if (index === 0) drawGroupedEndpointBox(svg, step.entry, 'strong-link-side-box strong-link-start-box');
          if (index === steps.length - 1) drawGroupedEndpointBox(svg, step.exit, 'strong-link-side-box strong-link-end-box');
        }
        if (index > 0) {
          const fromSide = visibleChainExitSide(steps[index - 1]);
          const toSide = visibleChainEntrySide(step);
          const weakFromDigit = step.weakFromDigit ?? step.weakDigit;
          const weakToDigit = step.weakToDigit ?? step.weakDigit;
          drawChainSectorFrames(svg, step.weakSectors);
          const drewDirectAlc = chain?.alcXz && steps.length === 2
            && drawDirectAlcContacts(svg, chain, fromSide, toSide);
          const gate = step.groupedFirework || steps[index - 1].groupedFirework;
          if (gate) {
            const endpoint = step.groupedFirework ? fromSide : toSide;
            const digit = step.groupedFirework ? weakFromDigit : weakToDigit;
            const d = digit ?? endpoint.digits?.[0];
            const contacts = [...new Set((gate.sets || []).flatMap(set =>
              (set.atoms || []).filter(atom => atom.digit === d).map(atom => atom.cell)))];
            for (const cell of contacts) {
              const sees = (a,b) => a !== b && (Math.floor(a/9) === Math.floor(b/9)
                || a%9 === b%9 || (Math.floor(a/27) === Math.floor(b/27)
                  && Math.floor(a%9/3) === Math.floor(b%9/3)));
              if (!(endpoint.cells || []).every(c => sees(c,cell))) continue;
              const contact = {cells:[cell], digits:[d]};
              drawWeakConnection(svg, step.groupedFirework ? endpoint : contact,
                step.groupedFirework ? contact : endpoint, d, d, false, false, true);
            }
          }
          if (!drewDirectAlc && !gate) {
            drawWeakConnection(svg, fromSide, toSide, weakFromDigit, weakToDigit, true, false,
              step.walked && steps[index - 1].walked);
          }
        }
        // Firework interiors are constraints on grouped AHSs. An arc between
        // their endpoint digits would suggest a pairwise link that does not exist.
        const construction = step.xorConstruction || step.view?.node?.raw?.xorConstruction;
        const isFirework = construction?.kind === 'firework'
          || !!(step.module?.fireworkProof || step.module?.pairedAhsProof);
        if (!isFirework && isModuleVisualStep(step) && step.module?.common) {
          const moduleSides = moduleVisualSides(step);
          const common = step.module.common;
          const drewAhsBridge = step.family === 'AHS'
            && drawAhsXzBridgeConnections(svg, step);
          if (!drewAhsBridge) {
            const weakDigits = common.restrictedDigits?.length
              ? common.restrictedDigits : (common.digits || []);
            drawWeakConnections(svg, moduleSides.entry, moduleSides.exit, weakDigits);
          }
        }
        if (!isFirework && !isModuleVisualStep(step) && !isAlmostFishVisualStep(step)) {
          drawStrongConnection(svg, step.entry, step.exit, true);
        }
      }

      if (chain.isRing && steps.length) {
        const ringFrom = visibleChainExitSide(steps[steps.length - 1]);
        const ringTo = visibleChainEntrySide(steps[0]);
        if (!(chain?.alcXz && steps.length === 2)) {
          drawWeakConnection(svg, ringFrom, ringTo,
            chain.ringWeakFromDigit ?? chain.ringWeakDigit,
            chain.ringWeakToDigit ?? chain.ringWeakDigit, false, false,
            steps[steps.length - 1].walked && steps[0].walked);
        }
      }
      boardEl.appendChild(svg);
    }

    function renderWeakLinks(links = []) {
      const usable = links.filter(link => link?.digit != null
        && link.leftCells?.length && link.rightCells?.length);
      if (!usable.length) return;
      const svg = documentRef.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'chain-overlay');
      svg.setAttribute('viewBox', '0 0 100 100');
      svg.setAttribute('aria-hidden', 'true');
      for (const link of usable) {
        const toDigit = link.toDigit ?? link.digit;
        drawWeakConnection(svg,
          { cells: link.leftCells, digits: [link.digit] },
          { cells: link.rightCells, digits: [toDigit] },
          link.digit, toDigit, false, link.forcing === true);
      }
      boardEl.appendChild(svg);
    }

    return { render, renderWeakLinks };
  }

  app.chainOverlayRenderer = { create };
})(window);
