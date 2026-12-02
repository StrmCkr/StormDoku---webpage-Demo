/* Shared SVG digit outlines for chain overlays. */
(function installChainSideBoxDrawing(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function drawDigitBubble(svg, bubble, className, documentRef) {
    const path = documentRef.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', app.chainVisualGeometry.bubblePath(bubble));
    path.setAttribute('class', className);
    svg.appendChild(path);
    return path;
  }

  function create({
    documentRef = global.document,
    sideDigitGroups,
    digitBoundsFromAnchors,
    groupedSideDigits,
    applyAlsColorVars,
  }) {
    function drawSideDigitBoxes(svg, side, className, color = null, onlyDigits = null) {
      for (const anchors of sideDigitGroups(side)) {
        if (onlyDigits && !onlyDigits.includes(anchors[0]?.digit)) continue;
        const bubble = app.chainVisualGeometry.groupedDigitBubble(anchors);
        if (bubble) {
          applyAlsColorVars(drawDigitBubble(svg, bubble, className, documentRef), color);
          continue;
        }
        const box = digitBoundsFromAnchors(anchors, true);
        if (!box) continue;
        const rect = documentRef.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('x', String(box.left));
        rect.setAttribute('y', String(box.top));
        rect.setAttribute('width', String(Math.max(0.9, box.right - box.left)));
        rect.setAttribute('height', String(Math.max(0.9, box.bottom - box.top)));
        rect.setAttribute('rx', '0.45');
        rect.setAttribute('ry', '0.45');
        rect.setAttribute('class', className);
        applyAlsColorVars(rect, color);
        svg.appendChild(rect);
      }
    }

    function drawGroupedEndpointBox(svg, side, className) {
      const digits = groupedSideDigits(side);
      if (digits.length) drawSideDigitBoxes(svg, side, className, null, digits);
    }

    return { drawSideDigitBoxes, drawGroupedEndpointBox };
  }

  app.chainSideBoxDrawing = { create, drawDigitBubble };
})(window);
