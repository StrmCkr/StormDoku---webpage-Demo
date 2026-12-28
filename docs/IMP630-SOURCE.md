# Imp630 source catalogue

Saved in data/imp630-patterns.json from Denis Berthier's
[CSP-Rules-V2.1 Imp630 rules](https://github.com/denis-berthier/CSP-Rules-V2.1/tree/master/SudoRules-V20.1/EXOTIC/Imp630).
The three-digit impossible patterns are attributed to the forum participant
**eleven**. Denis generated the CLIPS rules and published the Select1–4
configurations in [IMP630-ORk-W-module.clp](https://github.com/denis-berthier/CSP-Rules-V2.1/blob/master/SudoRules-V20.1/MODULES/IMP630-ORk-W-module.clp).

The upstream directory contains 592 distinct rule files, despite the family
name Imp630. Its numbered ranges have gaps. We extracted the 81-cell diagrams
from every available rule, preserving the original IDs and zero-based cell
indexes. No missing IDs have been fabricated.

The [classification levels](https://github.com/denis-berthier/Classifications-of-TE3-Sudokus/blob/main/Imp630-OR5W-levels.txt)
are puzzle ratings, not pattern definitions. The
[example solutions](https://github.com/denis-berthier/CSP-Rules-Examples/tree/main/Sudoku-b/Imp630)
are available separately.

Run `node scripts/check-imp630-catalogue.cjs` to validate the extracted data.
The diagrams are loaded by the page and offline worker. The Imp630
matcher searches both band and stack orientations, allowing legal row and
column permutations. It identifies live outside-digit guardians and supplies
their OR relation to the ORk Memory Chains searches. Proof descriptions
include the source pattern ID, cells, digits, and guardians.

Run `node scripts/check-imp630-memory.cjs` and
`node scripts/check-imp630-ork.cjs` for independent impossibility and OR
handoff checks. The search is bounded by maxImp630Checks,
maxImp630Sources, and maxGuardians. A truncated search is reported as
incomplete. This is not a guarantee of exhaustive detection on every grid.
