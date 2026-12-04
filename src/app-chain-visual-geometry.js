/* StormDoku chain visual geometry helpers. */
(function installChainVisualGeometry(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function digitAnchor(boardEl, cell, digit) {
    const cellSize = 100 / 9;
    const markSize = cellSize / 3;
    const cellEl = boardEl?.children?.[cell];
    const markEl = cellEl?.querySelector?.('.marks')?.children?.[digit - 1];
    const boardRect = boardEl?.getBoundingClientRect?.();
    const markRect = markEl?.getBoundingClientRect?.();
    if (boardRect?.width && boardRect?.height && markRect?.width && markRect?.height) {
      return {
        cell,
        digit,
        markSize: Math.min(markRect.width / boardRect.width, markRect.height / boardRect.height) * 100,
        x: ((markRect.left + markRect.width / 2) - boardRect.left) / boardRect.width * 100,
        y: ((markRect.top + markRect.height / 2) - boardRect.top) / boardRect.height * 100,
      };
    }
    return {
      cell,
      digit,
      markSize,
      x: (cell % 9) * cellSize + (((digit - 1) % 3) + 0.5) * markSize,
      y: Math.floor(cell / 9) * cellSize + (Math.floor((digit - 1) / 3) + 0.5) * markSize,
    };
  }

  function vantageCellSlot(view, cell) {
    const row = Math.floor(cell / 9);
    const col = cell % 9;
    if (view === 'Rn') return { sector: row, position: col };
    if (view === 'Cn') return { sector: col, position: row };
    const box = Math.floor(row / 3) * 3 + Math.floor(col / 3);
    return { sector: box, position: (row % 3) * 3 + (col % 3) };
  }

  function vantageCellFromSlot(view, sector, position) {
    if (view === 'Rn') return sector * 9 + position;
    if (view === 'Cn') return position * 9 + sector;
    const boxRow = Math.floor(sector / 3);
    const boxCol = sector % 3;
    const row = boxRow * 3 + Math.floor(position / 3);
    const col = boxCol * 3 + (position % 3);
    return row * 9 + col;
  }

  function vantageAtomAnchor(view, cell, digit) {
    const { sector, position } = vantageCellSlot(view, cell);
    const tileIndex = sector * 9 + (digit - 1);
    const tileRow = Math.floor(tileIndex / 9);
    const tileCol = tileIndex % 9;
    const positionRow = Math.floor(position / 3);
    const positionCol = position % 3;
    const tileSize = 100 / 9;
    const markSize = tileSize / 3;
    return {
      cell,
      digit,
      markSize,
      x: tileCol * tileSize + (positionCol + 0.5) * markSize,
      y: tileRow * tileSize + (positionRow + 0.5) * markSize,
    };
  }

  function digitBoxBounds(anchor, pad = 0.12) {
    const half = anchor.markSize * 0.42;
    return {
      left: anchor.x - half - pad,
      top: anchor.y - half - pad,
      right: anchor.x + half + pad,
      bottom: anchor.y + half + pad,
    };
  }

  function sideAnchors(side, forcedDigit, existingOnly, { digitAnchor, chainCandidateIsVisible }) {
    const sideDigits = side.digits || [];
    const digits = forcedDigit == null ? sideDigits : [forcedDigit];
    const anchors = [];
    for (const cell of side.cells || []) {
      for (const digit of digits) {
        if (!sideDigits.includes(digit) || !(side.digitsByCell?.[cell] || sideDigits).includes(digit)) continue;
        if (existingOnly && !chainCandidateIsVisible(cell, digit)) continue;
        anchors.push(digitAnchor(cell, digit));
      }
    }
    return anchors;
  }

  function closestAnchorPair(fromSide, toSide, forcedDigit, toDigit, existingOnly, callbacks) {
    const fromAnchors = sideAnchors(fromSide, forcedDigit, existingOnly, callbacks);
    const toAnchors = sideAnchors(toSide, toDigit, existingOnly, callbacks);
    let best = null;
    for (const from of fromAnchors) {
      for (const to of toAnchors) {
        const dx = from.x - to.x;
        const dy = from.y - to.y;
        const distance = dx * dx + dy * dy;
        if (!best || distance < best.distance) best = { from, to, distance };
      }
    }
    return best;
  }

  function anchorRow(anchor) {
    return Math.floor(anchor.cell / 9);
  }

  function anchorCol(anchor) {
    return anchor.cell % 9;
  }

  function orderedEdgeArc(from, to) {
    const fromRow = anchorRow(from);
    const toRow = anchorRow(to);
    const fromCol = anchorCol(from);
    const toCol = anchorCol(to);
    if (fromRow === toRow && fromRow === 8) return from.x <= to.x ? { from, to, edge: 'row' } : { from: to, to: from, edge: 'row' };
    if (fromRow === toRow && fromRow === 0) return from.x >= to.x ? { from, to, edge: 'row' } : { from: to, to: from, edge: 'row' };
    if (fromCol === toCol && fromCol === 8) return from.y <= to.y ? { from, to, edge: 'col' } : { from: to, to: from, edge: 'col' };
    if (fromCol === toCol && fromCol === 0) return from.y >= to.y ? { from, to, edge: 'col' } : { from: to, to: from, edge: 'col' };
    return { from, to, edge: null };
  }

  function arcControlPoint(from, to, bendSign = 1, lane = 0) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy);
    if (length < 0.01) return { x: from.x, y: from.y };
    const normalX = -dy / length;
    const normalY = dx / length;
    const curve = Math.max(2.2, Math.min(7.5, length * 0.18)) * bendSign;
    return {
      x: (from.x + to.x) / 2 + normalX * (curve + lane),
      y: (from.y + to.y) / 2 + normalY * (curve + lane),
    };
  }

  function boardOverflow(point, margin = 0.75) {
    return Math.max(0, margin - point.x, point.x - (100 - margin), margin - point.y, point.y - (100 - margin));
  }

  function bendSignForArc(from, to, preferredSign = 1, lane = 0, edge = null) {
    if (edge === 'row') return -1;
    if (edge === 'col') return 1;
    const preferredOverflow = boardOverflow(arcControlPoint(from, to, preferredSign, lane));
    const flippedOverflow = boardOverflow(arcControlPoint(from, to, -preferredSign, lane));
    return flippedOverflow < preferredOverflow ? -preferredSign : preferredSign;
  }

  function routeArc(from, to, bend = 4, lane = 0) {
    const ordered = orderedEdgeArc(from, to);
    const magnitude = Math.abs(bend || 4);
    const preferredSign = Math.sign(bend || 1);
    const sign = bendSignForArc(ordered.from, ordered.to, preferredSign, lane, ordered.edge);
    return { from: ordered.from, to: ordered.to, bend: magnitude * sign, lane };
  }

  function quadraticPoint({ start, control, end }, t) {
    return {
      x: (1 - t) ** 2 * start.x + 2 * t * (1 - t) * control.x + t ** 2 * end.x,
      y: (1 - t) ** 2 * start.y + 2 * t * (1 - t) * control.y + t ** 2 * end.y,
    };
  }

  function arcCurve(from, to, bend = 4, lane = 0, scale = 1, shift = 0) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy);
    if (length < 0.01) return null;
    const normalX = -dy / length;
    const normalY = dx / length;
    const control = arcControlPoint(from, to, Math.sign(bend || 1) * scale, lane);
    control.x += dx * shift;
    control.y += dy * shift;
    const curve = {
      start: { x: from.x + normalX * lane, y: from.y + normalY * lane },
      control,
      end: { x: to.x + normalX * lane, y: to.y + normalY * lane },
      clipped: true,
    };
    if (!from.bubble && !to.bubble) return curve;
    const pointAt = t => quadraticPoint(curve, t);
    const first = bubbleExit(from.bubble, pointAt, 0, 1);
    const last = bubbleExit(to.bubble, pointAt, 1, 0);
    if (first === null || last === null || first >= last) return { ...curve, clipped: false };
    const start = pointAt(first);
    const tangent = {
      x: (1 - first) * (control.x - curve.start.x) + first * (curve.end.x - control.x),
      y: (1 - first) * (control.y - curve.start.y) + first * (curve.end.y - control.y),
    };
    return {
      start,
      control: {
        x: start.x + tangent.x * (last - first),
        y: start.y + tangent.y * (last - first),
      },
      end: pointAt(last),
      clipped: true,
    };
  }

  function quadraticPath({ start, control, end }) {
    return 'M ' + start.x + ' ' + start.y + ' Q ' + control.x + ' ' + control.y + ' ' + end.x + ' ' + end.y;
  }

  function arcPath(from, to, bend = 4, lane = 0) {
    const curve = arcCurve(from, to, bend, lane);
    if (curve) return quadraticPath(curve);
    const radius = 1.2 + Math.abs(lane);
    return 'M ' + (from.x + radius) + ' ' + from.y + ' '
      + 'C ' + (from.x + radius) + ' ' + (from.y - radius * 1.5) + ', ' + (from.x - radius) + ' ' + (from.y - radius * 1.5) + ', ' + (from.x - radius) + ' ' + from.y + ' '
      + 'C ' + (from.x - radius) + ' ' + (from.y + radius * 1.5) + ', ' + (from.x + radius) + ' ' + (from.y + radius * 1.5) + ', ' + (from.x + radius) + ' ' + from.y;
  }

  function sideDigitGroups(side, sideAnchorsFn) {
    const groups = new Map();
    for (const anchor of sideAnchorsFn(side, null, true)) {
      const group = groups.get(anchor.digit) || [];
      group.push(anchor);
      groups.set(anchor.digit, group);
    }
    return [...groups.values()];
  }

  function digitBoundsFromAnchors(anchors, includeSingleCell = false) {
    if (!anchors.length || (!includeSingleCell
      && new Set(anchors.map(anchor => anchor.cell)).size <= 1)) return null;
    const bounds = anchors.map(anchor => digitBoxBounds(anchor));
    return {
      left: Math.max(0, Math.min(...bounds.map(box => box.left))),
      top: Math.max(0, Math.min(...bounds.map(box => box.top))),
      right: Math.min(100, Math.max(...bounds.map(box => box.right))),
      bottom: Math.min(100, Math.max(...bounds.map(box => box.bottom))),
    };
  }

  function groupedSideDigits(side, sideDigitGroupsFn) {
    return sideDigitGroupsFn(side)
      .filter(anchors => new Set(anchors.map(anchor => anchor.cell)).size > 1)
      .map(anchors => anchors[0]?.digit)
      .filter(digit => digit != null);
  }

  function turn(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  }

  function groupedDigitBubble(anchors) {
    const points = [...new Map(anchors.map(anchor => [anchor.cell, anchor])).values()]
      .sort((a, b) => a.x - b.x || a.y - b.y);
    if (points.length < 2) return null;
    function halfHull(ordered) {
      const hull = [];
      for (const point of ordered) {
        while (hull.length > 1 && turn(hull[hull.length - 2], hull[hull.length - 1], point) <= 0.0001) {
          hull.pop();
        }
        hull.push(point);
      }
      return hull.slice(0, -1);
    }
    const hull = [...halfHull(points), ...halfHull([...points].reverse())];
    const radius = Math.max(...points.map(point => point.markSize)) * 0.42 + 0.12;
    return { hull, radius };
  }

  function bubblePath({ hull, radius }) {
    const edges = hull.map((start, index) => {
      const end = hull[(index + 1) % hull.length];
      const length = Math.hypot(end.x - start.x, end.y - start.y);
      const x = (end.y - start.y) / length * radius;
      const y = (start.x - end.x) / length * radius;
      return { start: [start.x + x, start.y + y], end: [end.x + x, end.y + y] };
    });
    return 'M ' + edges[0].start.join(' ') + edges.map((edge, index) => {
      const next = edges[(index + 1) % edges.length];
      return ' L ' + edge.end.join(' ') + ' A ' + radius + ' ' + radius + ' 0 0 1 ' + next.start.join(' ');
    }).join('') + ' Z';
  }

  function bubbleContains({ hull, radius }, point) {
    if (hull.length > 2 && hull.every((start, index) =>
      turn(start, hull[(index + 1) % hull.length], point) >= 0)) return true;
    return hull.some((start, index) => {
      const end = hull[(index + 1) % hull.length];
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const t = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy)
        / (dx * dx + dy * dy)));
      return Math.hypot(point.x - start.x - dx * t, point.y - start.y - dy * t) <= radius;
    });
  }

  function bubbleExit(bubble, pointAt, start, end) {
    if (!bubble) return start;
    let inside = start;
    for (let sample = 1; sample <= 32; sample += 1) {
      let outside = start + (end - start) * sample / 32;
      if (bubbleContains(bubble, pointAt(outside))) {
        inside = outside;
        continue;
      }
      for (let step = 0; step < 12; step += 1) {
        const middle = (inside + outside) / 2;
        if (bubbleContains(bubble, pointAt(middle))) inside = middle;
        else outside = middle;
      }
      return outside;
    }
    return null;
  }

  function bubbleMidpointPort(anchor, target) {
    const { bubble } = anchor;
    if (!bubble) return anchor;
    const { hull, radius } = bubble;
    const center = hull.reduce((point, member) => ({
      x: point.x + member.x / hull.length,
      y: point.y + member.y / hull.length,
    }), { x: 0, y: 0 });
    const dx = target.x - center.x;
    const dy = target.y - center.y;
    const normal = Math.abs(dx) >= Math.abs(dy)
      ? { x: Math.sign(dx) || 1, y: 0 }
      : { x: 0, y: Math.sign(dy) };
    const length = Math.max(...hull.map(point => Math.hypot(point.x - center.x, point.y - center.y))) + radius + 1;
    const ray = t => ({ x: center.x + t * length * normal.x, y: center.y + t * length * normal.y });
    return { ...anchor, ...ray(bubbleExit(bubble, ray, 0, 1)), normal };
  }

  function attachGroupedBubbles(pair, fromAnchors, toAnchors) {
    if (!pair) return pair;
    const fromBubble = groupedDigitBubble(fromAnchors(pair.from.digit));
    const toBubble = groupedDigitBubble(toAnchors(pair.to.digit));
    return {
      ...pair,
      from: fromBubble ? { ...pair.from, bubble: fromBubble } : pair.from,
      to: toBubble ? { ...pair.to, bubble: toBubble } : pair.to,
    };
  }

  function boxEdgeAnchor(box, target, fallback) {
    const center = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
    const dx = target.x - center.x;
    const dy = target.y - center.y;
    if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return fallback;
    const halfWidth = Math.max(0.1, (box.right - box.left) / 2 - 0.15);
    const halfHeight = Math.max(0.1, (box.bottom - box.top) / 2 - 0.15);
    const scale = Math.min(
      Math.abs(dx) < 0.01 ? Infinity : halfWidth / Math.abs(dx),
      Math.abs(dy) < 0.01 ? Infinity : halfHeight / Math.abs(dy),
    );
    return { ...fallback, x: center.x + dx * scale, y: center.y + dy * scale };
  }

  function groupedAnchorPair(
    fromSide,
    toSide,
    forcedDigit = null,
    toDigit = forcedDigit,
    allowMissing = false,
    callbacks,
  ) {
    let existingOnly = true;
    let pair = callbacks.closestAnchorPair(fromSide, toSide, forcedDigit, toDigit, true);
    if (!pair && allowMissing) {
      existingOnly = false;
      pair = callbacks.closestAnchorPair(fromSide, toSide, forcedDigit, toDigit, false);
    }
    return attachGroupedBubbles(pair,
      digit => callbacks.sideAnchors(fromSide, digit, existingOnly),
      digit => callbacks.sideAnchors(toSide, digit, existingOnly));
  }

  function crossDigitAnchorPair(fromSide, toSide, fromDigits, toDigits, sideAnchorsFn) {
    const fromAnchors = (fromDigits || []).flatMap(digit =>
      sideAnchorsFn(fromSide, digit, true));
    const toAnchors = (toDigits || []).flatMap(digit =>
      sideAnchorsFn(toSide, digit, true));
    let best = null;
    for (const from of fromAnchors) {
      for (const to of toAnchors) {
        const dx = from.x - to.x;
        const dy = from.y - to.y;
        const distance = dx * dx + dy * dy;
        if (!best || distance < best.distance) best = { from, to, distance };
      }
    }
    return best;
  }

  function chainSectorFrameData(sectors, variantUnitNameFn, sectorFrameRectsFn) {
    const frames = [];
    for (const sector of sectors || []) {
      const name = variantUnitNameFn?.(sector);
      if (!name) continue;
      const type = name === 'D1'
        ? 'diagonal'
        : name === 'AD1'
          ? 'anti-diagonal'
          : 'variant-sector';
      for (const rect of sectorFrameRectsFn({ type, indices: [sector] })) {
        frames.push({ name, rect });
      }
    }
    return frames;
  }

  app.chainVisualGeometry = {
    digitAnchor,
    vantageCellSlot,
    vantageCellFromSlot,
    vantageAtomAnchor,
    digitBoxBounds,
    sideAnchors,
    closestAnchorPair,
    anchorRow,
    anchorCol,
    orderedEdgeArc,
    arcControlPoint,
    boardOverflow,
    bendSignForArc,
    routeArc,
    arcPath,
    arcCurve,
    quadraticPath,
    quadraticPoint,
    sideDigitGroups,
    digitBoundsFromAnchors,
    groupedSideDigits,
    boxEdgeAnchor,
    groupedDigitBubble,
    bubbleMidpointPort,
    bubblePath,
    attachGroupedBubbles,
    groupedAnchorPair,
    crossDigitAnchorPair,
    chainSectorFrameData,
  };
})(window);
