/* Shared SVG arc routing for chain and link overlays. */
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
    return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  }

  function pathBounds(points) {
    return {
      left: Math.min(...points.map(point => point.x)),
      right: Math.max(...points.map(point => point.x)),
      top: Math.min(...points.map(point => point.y)),
      bottom: Math.max(...points.map(point => point.y)),
    };
  }

  function collisionCost(points, bounds, ends, previous) {
    let cost = 0;
    for (const arc of previous) {
      if (bounds.left > arc.bounds.right + clearance || bounds.right < arc.bounds.left - clearance
        || bounds.top > arc.bounds.bottom + clearance || bounds.bottom < arc.bounds.top - clearance) continue;
      const shared = ends.filter(end => arc.ends.some(other => end.cell === other.cell
        && end.digit === other.digit && Math.hypot(end.x - other.x, end.y - other.y) < .1));
      for (let i = 1; i < points.length; i += 1) {
        const a = points[i - 1];
        const b = points[i];
        const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (shared.some(end => Math.hypot(end.x - midpoint.x, end.y - midpoint.y) < 2.8)) continue;
        let nearest = clearance;
        for (let j = 1; j < arc.points.length; j += 1) {
          const c = arc.points[j - 1];
          const d = arc.points[j];
          if (segmentsCross(a, b, c, d)) cost += 45;
          nearest = Math.min(nearest, pointSegmentDistance(midpoint, c, d));
        }
        cost += ((clearance - nearest) / clearance) * Math.hypot(b.x - a.x, b.y - a.y) * 3;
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

  function create({ documentRef = global.document, routeArc, arcPath }) {
    const overlays = new WeakMap();

    function drawArc(svg, from, to, className, bend = 4, lane = 0) {
      const { arcCurve, quadraticPath, quadraticPoint } = app.chainVisualGeometry;
      const lanes = Array.isArray(lane) ? lane : [lane];
      const center = lanes.reduce((sum, offset) => sum + offset, 0) / lanes.length;
      const width = .45 + Math.max(...lanes.map(offset => Math.abs(offset - center)));
      const route = routeArc(from, to, bend, center);
      const previous = overlays.get(svg) || [];
      const ends = [route.from, route.to];
      const distance = Math.hypot(route.to.x - route.from.x, route.to.y - route.from.y);
      let best;
      if (distance >= .01) {
        const count = Math.max(10, Math.ceil(distance / 2));
        for (const direction of [1, -1]) {
          for (const [scale, shift] of [[1, 0], [.5, 0], [1.75, 0], [2.5, 0], [2, -.24], [2, .24]]) {
            const curve = arcCurve(...ends, route.bend * direction, center, scale, shift);
            const points = Array.from({ length: count + 1 }, (_, i) => quadraticPoint(curve, i / count));
            const bounds = pathBounds(points);
            const cost = borderCost(points, width) + collisionCost(points, bounds, ends, previous)
              + Math.abs(scale - 1) * 1.4 + Math.abs(shift) * 4 + (direction === -1 ? .15 : 0)
              + (curve.clipped ? 0 : 500);
            if (!best || cost < best.cost) best = { direction, scale, shift, points, bounds, ends, cost };
          }
        }
        previous.push(best);
        overlays.set(svg, previous);
      }
      let firstPath;
      for (const offset of lanes) {
        const path = documentRef.createElementNS('http://www.w3.org/2000/svg', 'path');
        const curve = best && arcCurve(...ends, route.bend * best.direction, offset, best.scale, best.shift);
        path.setAttribute('d', curve ? quadraticPath(curve) : arcPath(...ends, route.bend, offset));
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
