/* Shared SVG line and arc routing for chain and link overlays. */
(function installChainArcDrawing(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};
  const boxLines = [100 / 3, 200 / 3];
  const clearance = 1.45;

  function pointSegmentDistance(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const fraction = ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy || 1);
    const t = Math.max(0, Math.min(1, fraction));
    return Math.hypot(point.x - start.x - dx * t, point.y - start.y - dy * t);
  }

  function segmentsCross(a, b, c, d) {
    const side = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    const abc = side(a, b, c);
    const abd = side(a, b, d);
    const cda = side(c, d, a);
    const cdb = side(c, d, b);
    if (abc * abd < 0 && cda * cdb < 0) return true;
    // Sample boundaries can land exactly on a crossing. Handle those
    // contacts here and leave parallel overlap to the clearance penalty.
    const epsilon = .0001;
    if ([abc, abd, cda, cdb].every(value => Math.abs(value) < epsilon)) return false;
    return (Math.abs(abc) < epsilon && pointSegmentDistance(c, a, b) < epsilon)
      || (Math.abs(abd) < epsilon && pointSegmentDistance(d, a, b) < epsilon)
      || (Math.abs(cda) < epsilon && pointSegmentDistance(a, c, d) < epsilon)
      || (Math.abs(cdb) < epsilon && pointSegmentDistance(b, c, d) < epsilon);
  }

  function slotPort(anchor, x, y) {
    if (anchor.bubble || !anchor.markSize) return anchor;
    const half = anchor.markSize * .42;
    return { ...anchor, x: anchor.x + x * half, y: anchor.y + y * half };
  }

  function numeralObstacles(board) {
    if (!board || board.classList.contains('vantage-board')) return [];
    const rect = board.getBoundingClientRect();
    if (!rect.width || !rect.height) return [];
    function measure(el, cell, digit, given) {
      const box = el.getBoundingClientRect();
      return {
        cell, digit,
        x: (box.left + box.width / 2 - rect.left) / rect.width * 100,
        y: (box.top + box.height / 2 - rect.top) / rect.height * 100,
        halfWidth: box.width / rect.width * (given ? 23 : 25),
        halfHeight: box.height / rect.height * (given ? 33 : 37),
        active: !given && el.matches('.chain-digit, .chain-als-digit, .strong-link-digit, .strong-link-start-digit, .strong-link-end-digit'),
      };
    }
    return Array.from(board.children).slice(0, 81).flatMap((cell, index) => {
      const marks = cell.querySelector('.marks');
      if (!marks) return cell.textContent.trim() ? [measure(cell, index, 0, true)] : [];
      return Array.from(marks.children).flatMap((mark, digit) =>
        mark.textContent.trim() ? [measure(mark, index, digit + 1, false)] : []);
    });
  }

  function numeralCost(points, bounds, width, obstacles) {
    let cost = 0;
    let activeHits = 0;
    for (const { x, y, halfWidth, halfHeight, active } of obstacles) {
      const w = halfWidth + width;
      const h = halfHeight + width;
      if (x + w < bounds.left || x - w > bounds.right
        || y + h < bounds.top || y - h > bounds.bottom) continue;
      // Measure the closest approach over the whole polyline, including
      // short strokes whose endpoints sit on either side of a numeral.
      const origin = { x: 0, y: 0 };
      const normalized = points.map(point => ({ x: (point.x - x) / w, y: (point.y - y) / h }));
      let distance = 1;
      for (let i = 1; i < normalized.length; i += 1) {
        distance = Math.min(distance, pointSegmentDistance(origin, normalized[i - 1], normalized[i]));
      }
      cost += 45 * (1 - distance);
      if (active && distance < 1) activeHits += 1;
    }
    return { cost, activeHits };
  }

  function pathBounds(points) {
    return {
      left: Math.min(...points.map(point => point.x)),
      right: Math.max(...points.map(point => point.x)),
      top: Math.min(...points.map(point => point.y)),
      bottom: Math.max(...points.map(point => point.y)),
    };
  }

  function collisionCost(points, bounds, ends, width, previous) {
    let cost = 0;
    for (const arc of previous) {
      const gap = clearance + width + arc.width - .9;
      if (bounds.left > arc.bounds.right + gap || bounds.right < arc.bounds.left - gap
        || bounds.top > arc.bounds.bottom + gap || bounds.bottom < arc.bounds.top - gap) continue;
      const shared = ends.filter(end => arc.ends.some(other => end.cell === other.cell
        && end.digit === other.digit && Math.hypot(end.x - other.x, end.y - other.y) < .1));
      for (let i = 1; i < points.length; i += 1) {
        const a = points[i - 1];
        const b = points[i];
        const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (shared.some(end => Math.hypot(end.x - midpoint.x, end.y - midpoint.y) < 2.8)) continue;
        let nearest = gap;
        for (let j = 1; j < arc.points.length; j += 1) {
          const c = arc.points[j - 1];
          const d = arc.points[j];
          if (segmentsCross(a, b, c, d)) cost += 45;
          nearest = Math.min(nearest, pointSegmentDistance(midpoint, c, d));
        }
        cost += ((gap - nearest) / gap) * Math.hypot(b.x - a.x, b.y - a.y) * 3;
      }
    }
    return cost;
  }

  function borderCost(points, width) {
    let cost = 0;
    for (let index = 1; index < points.length; index += 1) {
      const a = points[index - 1];
      const b = points[index];
      const dx = Math.abs(b.x - a.x);
      const dy = Math.abs(b.y - a.y);
      const wall = Math.min(b.x, b.y, 100 - b.x, 100 - b.y);
      cost += Math.max(0, width + .55 - wall) * 350;
      cost += Math.max(0, width + 1.4 - wall) * Math.hypot(dx, dy);
      // Crossing a box line costs little. Following it makes the arc hard to read.
      for (const line of boxLines) {
        cost += Math.max(0, width + .75 - Math.abs((a.x + b.x) / 2 - line)) * dy;
        cost += Math.max(0, width + .75 - Math.abs((a.y + b.y) / 2 - line)) * dx;
      }
    }
    return cost;
  }

  function create({ documentRef = global.document, boardEl, routeArc, arcPath }) {
    const overlays = new WeakMap();

    function drawArc(svg, from, to, className, bend = 4, lane = 0) {
      const { arcCurve, quadraticPath, quadraticPoint, bubbleMidpointPort } = app.chainVisualGeometry;
      const lanes = Array.isArray(lane) ? lane : [lane];
      const center = lanes.reduce((sum, offset) => sum + offset, 0) / lanes.length;
      const width = .45 + Math.max(...lanes.map(offset => Math.abs(offset - center)));
      const route = routeArc(from, to, bend, center);
      if (!overlays.has(svg)) overlays.set(svg, { routes: [], numerals: numeralObstacles(boardEl) });
      const { routes: previous, numerals } = overlays.get(svg);
      const ends = [route.from, route.to];
      const dx = route.to.x - route.from.x;
      const dy = route.to.y - route.from.y;
      const distance = Math.hypot(dx, dy);
      let best;
      if (distance >= .01) {
        let bestStraight;
        let bestCurve;
        const count = Math.max(10, Math.ceil(distance / 2));
        const grouped = ends.some(end => end.bubble);
        const local = !grouped && route.from.cell != null && route.from.cell === route.to.cell;
        const midpointPorts = [bubbleMidpointPort(route.from, route.to), bubbleMidpointPort(route.to, route.from)];
        const portDx = midpointPorts[1].x - midpointPorts[0].x;
        const portDy = midpointPorts[1].y - midpointPorts[0].y;
        const sx = Math.abs(portDx) <= .35 ? 0 : Math.sign(portDx);
        const sy = Math.abs(portDy) <= .35 ? 0 : Math.sign(portDy);
        const obstacles = numerals.filter(mark => !ends.some(end =>
          (end.bubble?.hull || [end]).some(anchor => anchor.cell === mark.cell && anchor.digit === mark.digit)));
        function consider(ports, direction, scale, shift, preference) {
          const curve = arcCurve(...ports, route.bend * direction, center, scale, shift);
          if (!curve) return;
          if (ports.some(port => port.normal && port.normal.x * (curve.control.x - port.x)
            + port.normal.y * (curve.control.y - port.y) < 0)) return;
          const points = Array.from({ length: count + 1 }, (_, i) => quadraticPoint(curve, i / count));
          const bounds = pathBounds(points);
          const border = borderCost(points, width);
          const collision = collisionCost(points, bounds, ends, width, previous);
          const numerals = numeralCost(points, bounds, width, obstacles);
          // Ordinary pencilmarks rank alternative ports. A straight route
          // yields to an arc when that avoids a structural obstruction.
          const obstructions = Number(border >= 12) + Number(collision >= 12)
            + numerals.activeHits + (curve.clipped ? 0 : 100);
          const cost = border + collision + numerals.cost + preference;
          const current = scale === 0 ? bestStraight : bestCurve;
          if (current && (current.obstructions < obstructions
            || (current.obstructions === obstructions && current.cost <= cost))) return;
          const choice = { ports, direction, scale, shift, points, bounds, ends, width, cost, obstructions };
          if (scale === 0) bestStraight = choice;
          else bestCurve = choice;
        }
        if (!local && (sx || sy)) {
          // Axial links use the facing side midpoints. Both coordinates
          // are offset only when attaching a diagonal to facing corners.
          const facing = [
            slotPort(midpointPorts[0], sx, sy),
            slotPort(midpointPorts[1], -sx, -sy),
          ];
          if ((!sx || sx * (facing[1].x - facing[0].x) > 0)
            && (!sy || sy * (facing[1].y - facing[0].y) > 0)) {
            consider(facing, 1, 0, 0, sx && sy ? -2 : -9);
          }
        }
        for (const direction of [1, -1]) {
          const bendSide = direction * Math.sign(route.bend);
          const cornerX = Math.sign(sx - dy / distance * bendSide);
          const cornerY = Math.sign(sy + dx / distance * bendSide);
          const corners = [
            slotPort(midpointPorts[0], cornerX, cornerY),
            slotPort(midpointPorts[1], Math.sign(-sx - dy / distance * bendSide),
              Math.sign(-sy + dx / distance * bendSide)),
          ];
          for (const [scale, shift] of [[1, 0], [.5, 0], [1.75, 0], [2.5, 0], [2, -.24], [2, .24]]) {
            const preference = Math.abs(scale - 1) * 1.4 + Math.abs(shift) * 4 + (direction === -1 ? .15 : 0);
            consider(corners, direction, scale, shift, preference);
            if (!grouped) consider(ends, direction, scale, shift, preference + 2);
          }
        }
        if (!bestCurve && !bestStraight && grouped) consider(ends, 1, 1, 0, 0);
        best = bestStraight && (!bestCurve || bestStraight.obstructions <= bestCurve.obstructions)
          ? bestStraight : bestCurve;
        if (best) previous.push(best);
      }
      let firstPath;
      for (const offset of lanes) {
        const path = documentRef.createElementNS('http://www.w3.org/2000/svg', 'path');
        const curve = best && arcCurve(...best.ports, route.bend * best.direction, offset, best.scale, best.shift);
        let data;
        if (!curve) data = arcPath(...ends, route.bend, offset);
        else if (best.scale === 0) data = `M ${curve.start.x} ${curve.start.y} L ${curve.end.x} ${curve.end.y}`;
        else data = quadraticPath(curve);
        path.setAttribute('d', data);
        path.setAttribute('class', className);
        svg.appendChild(path);
        firstPath ||= path;
      }
      return firstPath;
    }

    return drawArc;
  }

  app.chainArcDrawing = { create };
})(window);
