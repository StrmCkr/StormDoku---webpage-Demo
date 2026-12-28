# Fireworks

Shye introduced the Firework in the [Players' Forum discussion](https://forum.sudoked.com/viewtopic.php?t=39513).

For digit d, consider the intersection of a row and column in a box. If
the intersection is false, the row and column each need d outside that
box. Thus at least one of the intersection or the two outside arms holds d.
The outside arms may both be true. They are not an exclusive OR.

The same argument applies to two AHS source houses when their occurrences
of d in the shared cells exclude all occurrences in either exclusive part.
The implementation requires every shared candidate to see every exclusive
candidate. A candidate seeing every seat of both alternatives can be removed.

## Search buttons

- Single searches direct placements and two-AHS Firework eliminations.
- Fireworks combines 3 or more distinct digit requirements into an
  n-cell locked set when their combined possible seats number n.
- Fireworks XZ combines two two-digit Firework orientations, using four AHS
  house restrictions. Each pair shares an intersection. The search checks
  compatible local placements jointly and displays the four AHSs. The general
  Firework relation is inclusive OR unless exclusivity is separately proved.
- Fireworks XY composes three links with a different middle digit and
  matching endpoint digits.
- Fireworks Chain searches longer compositions, subject to a state/depth limit.
- Fireworks - A.I.C searches the general A.I.C walker with a Firework node.

These XZ/XY/Chain names are StormDoku's composition categories. The search
uses verified weak inferences between groups. It does not assume that a
Firework OR is exclusive. A search-limit message means results may be incomplete.

Regression checks include check-firework-single-placement.cjs,
check-fireworks-triple-laser.cjs, check-fireworks-overlap.cjs and
check-fireworks-connections.cjs.
