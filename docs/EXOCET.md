# Exocet searches

Source: David P Bird's [JExocet Compendium](https://demo.forum.sudoked.com/viewtopic.php?t=32370), downloaded from the forum's ODT attachments. The main reference is **02 Junior Exocet Definition v2b**, with **06 JE+ Examples v2a**, **09 Almost JE Examples v2a** and **14 Senior Exocets** for the other searches. Regression fixtures reproduce candidate states from documents 04, 05, 06, 09 and 14.

The dedicated **Exocet { Flying Fish }** panel has separate Champagne searches for **Exocet**, **Inverse** and **Complex**, plus separate David P Bird searches for **JR**, **JE**, **JE2**, **JE3**, **JE4**, **SR**, **Weak**, **Complex** and **Almost**. Plain Exocet and Inverse use the Champagne ALS/AHS proof layer. Champagne Complex prefers the Strmckr ALS/AHS representation and retains a verified base/target template-cover fallback when no matching ALS/AHS certificate exists. David Complex remains grouped-target/template-only. David-only extensions are never injected into the Champagne ALS/AHS proof layer.

## Naming and classification

The historical terms are related but not interchangeable:

- **Flying Fish** is an elementary Bi Bi: one base digit or digit-group implies that one of two target cells must contain that digit. A single elementary relation is not yet a full Exocet.
- **Exocet** is the full Bi Bi: a two-cell base group in one house has a shared base-digit set, and every retained base assignment is paired with the same two distant target cells in both orientations. The plain finder verifies both orientations against the unchanged candidate houses and reports only common removals; it does not borrow JR/SR geometry or Almost logic.
- **Junior Exocet** and **Senior Exocet** are geometric subclasses of the full Exocet, not alternate names for Bi Bi itself.
- **Almost Exocet** is a conditional/degenerate Exocet whose ordinary branch is incomplete or disproved, with only common branch consequences retained.
- **JE+** is the historical Junior-specific AHS extension: a target group is an Almost Hidden Set with a locked non-base member. It remains a subtype of Junior Exocet.
- **Exocet+** is the broader implementation extension layer. It may use verified ALS, AHS, ALC and MSLS certificates. A proof should retain its historical subtype when one exists, such as `JE+ · AHS`, while naming other auxiliary certificates explicitly, such as `Exocet+ · ALS` or `Exocet+ · MSLS`. The Plain/Champagne search now promotes a target-seeded `ALS/AHS/ALC DOF` collection when its AHS covers actually contain the verified target cells and the collection has real removals; that cover mathematics is the Strmckr extension, not a Champagne attribution. This bridge is bounded and is not injected into the David searches.
- **Double Exocet** is the composite search for two independently verified Exocets and their joint effects. **Twin Exocet** is treated as a descriptive shared-base/shared-target or AHS-dependent Double form, not as a separate search family.
- **QExocet** is retained only as an internal compatibility label for broader analyzer/template constructions that do not meet the strict JR/SR definition. It is not a user-facing technique button.

**Complex target collections** are shared by the Champagne and David layers. A
target may be larger than two cells or represented by disjoint target groups.
The Complex search first tries to express the collection through verified
Champagne ALS/AHS covers. If that representation is unavailable, it retains
the same target geometry and proves it with David-style digit templates. The
fallback is reported as a template/target proof, never relabelled as an
ALS/AHS proof and never applied to Plain Exocet, Inverse, JR, JE, SR, Weak or
Almost.

- **JR:** two base cells in one box/mini-line, the unused base cross-line and two further cross-lines, and two targets in the base band/stack. A companion may retain a base candidate that is absent from its associated target; shared target/companion base candidates fail this recognition check. Retained companion candidates remain in the S-cell cover count. Aligned and diagonal targets are supported.
- **JE / JE+:** the dedicated JE search includes ordinary Junior-compatible target groups and the historical JE+ extension. Either or both target groups can instead be a pair of unsolved cells with a locked non-base digit. A row, column or box must actually confine that digit to the pair; mere presence in both cells is insufficient. Each model chooses which cell takes a true base digit and assigns the locked non-base digit to the other. The two target groups hold different base digits. Records and proofs identify the groups, locked digits and locking houses and use the label **JE+**, including the two-locked-pair form. Supporting mirror candidates are checked against every legal assignment using the unchanged domains. No subsequent grid edits or cascading are used. Ordinary JR does not run this JE extension.
- **JE2 / JE3 / JE4:** these are JE subtypes within the single JE search, not separate user-facing buttons. JE2 is the ordinary two-target component form; JE3 is a verified Double-JE record whose union has three distinct target cells (one shared target); JE4 has four distinct target cells. These classifications do not invent a new fish rule or use solution digits. JE1 remains a separate one-target/wildcard extension because it needs its absent-base object-pair certificate.
- **SR:** document 14 selects two targets from the expanded S-cells outside the bases' visibility. This includes targets in the base band/stack, one or two transferred targets, and targets on the base cross-line. A valid result is not suppressed because JR can also report it. The other exposed cross-line cells in each target's parallel line must be free of base candidates, as required by the compendium. All remaining expanded S-cell occurrences, including solved/given digits, must satisfy the cover checks. Proofs identify the target layout. When in-band targets also satisfy JR geometry, verify the JR mirror nodes and rules for that result; transferred targets never inherit JR mirror rules merely from the SR label.
- **Double JR / Double SR:** the respective buttons combine two independently verified constructs with disjoint base pairs on different mini-lines of one band/stack. Both shared and different cross-line sets are allowed. Retain only simultaneous component assignments that fit every house; test candidate support against that complete intersection using the unchanged domains. Recheck each component's structural mirror and cover rules against the joint assignments as well. Require an additional joint effect, including the three-target/shared-digit JE3 and four-target JE4 forms, then report the full move: component effects plus joint effects, deduplicated by cell and digit. This is an ordinary counting/house argument, with no uniqueness assumption. Proofs identify both components, their compatible joint assignment count and applicable direct rules. Partial or empty intersections never produce a deduction. Component and assignment/check budgets bound the search; exceeding a budget skips that combined proof rather than using partial results.
- **Almost:** Junior geometry with one base digit failing the two-cover condition. Enumerate both the ordinary Exocet outcome and the outcome where that digit occupies three S-cells. Companion cells may contain base candidates: keep those occurrences in the S-cell counts and complete both branches rather than applying SR's clean-companion recognition filter. Report only consequences common to both, never the ordinary JE eliminations alone. Incomplete enumeration cannot produce a deduction. The published example has bases r1c12, targets r2c4/r3c7 and rogue digit 3, giving r3c7<>9; candidate-restoration fixtures check the companion cases separately.

The Weak search also recognizes David P Bird's **AK mode** (adrenaline-infusion extension) as a conditional footprint. It is reported only when the crossover Y block, the lost-X witnesses, the Z escape block and the W target-box cells are all present in the unchanged pencilmarks. The proof records those four footprints separately. A partial footprint is not promoted to an AK result, and the ordinary Weak eliminations remain the only unconditional removals until the complete conditional incidence is available.

**Almost JE condition 4** also handles a completely disproved ordinary branch. A separate target-house matching certificate must prove that assigning a base digit to a target leaves its mirror node with non-base digits only. This certificate respects the actual mirror geometry; aligned layouts with relaxed companions do not borrow a mirror theorem they have not established. The ordinary branch must have zero surviving assignments, while the escaping branch must be nonempty and completely checked. Every surviving assignment then contains the rogue digit in the base group, and any S-cell truth common to all those assignments is an explicit placement. This is ordinary conditional counting and local house matching, with neither a solution lookup nor a uniqueness assumption.

In the [user-supplied condition 4 example](https://demo.forum.sudoked.com/exocet-pattern-in-hardest-puzzles-t6546-255.html#p217499), bases `r3c12` and targets `r2c4,r1c8` use rogue digit 1. If `r1c8` held a base digit, row 1 would confine mirror `r1c79` to `{56}`, leaving no mirror place for the other true base digit. The ordinary JE is impossible: `(1)r3c12` is true and the common escaping truth is `r8c4=1`. The same result includes `r8c4<>346`, its direct peer exclusions, the base group's common-peer exclusions and the rogue-off targets. No additional singles are propagated while deriving the proof. The grouped base candidates are highlighted separately from the single placement; conditional mirror facts include the placed 6. Apply uses the standard removal, promotion, undo and log path, including an unqueued placement when its exclusions were already performed.

The parallel-cross-line searches require every base digit's S-cell occurrences to be covered by at most two rows/columns, including a mixed row/column cover. Given and solved digits count as occurrences. The two true base digits therefore each require a target occurrence to complete their three cross-lines. These counting arguments do not require uniqueness.

**Mixed-house Senior** additionally searches three parallel cross-lines plus a perpendicular house in the base band/stack. One target lies at their intersection and the other is transferred. For every base digit, completely enumerate compatible placements covering the selected cross-houses using only S-cells. The proof requires this target-avoiding allocation set to be empty. A true base digit must therefore occupy a target; the two different base truths occupy different targets. An intersection is one cell covering two houses, not two independent placements. This capacity certificate replaces the parallel-only two-cover test. Incomplete capacity/assignment/probe checks discard the construct. Ordinary conditional one-digit templates remain optional.

The user's mixed Senior example has bases `r1c56`, targets `r2c3,r8c4`, and cross-houses `r2,c348`. It proves `r8c4<>6`, `r1c5,r2c3,r8c4<>3` and `r2c5<>3` with POM disabled as well. Candidate probes use the complete unchanged assignment set and local house matching, without applying earlier removals or solving a completed grid. Proofs retain the capacity certificates and target-house locks; for example every assignment confines `(3)c4` to `r23c4`, excluding its common peers. Those actual source candidates are highlighted. Parallel JR direct rules and mirror theorems are not imported into mixed layouts.

Double SR combines parallel/mixed and mixed/mixed components as well as parallel pairs. Its proof key includes **both** components' cross-houses; identical bases and targets with different second-component houses remain separate selectable proofs. The bounded search gives all three pair categories turns, and reserves Double slots when the overall report limit is reached. Each Double retains the full deduplicated component and joint eliminations, actual component capacities and lock sources, with each component's own cross-houses in its text. Selecting another proof replaces the candidate marks and cell frames. Regression fixtures preserve two different completed grids, verifying that these deductions do not require uniqueness.

The **Uniqueness arguments · X-Rule / base-pair compatibility** control enables two separately labelled checks. The core API opts in with `includeUniqueness: true`; the UI enables the visibly labelled control by default. **Base-pair compatibility** is the existing Compendium UR extension (document 04), not the specific X-Rule. For each ordinary legal assignment, verify whether another pair in the base stack/band must hold both base digits, producing an intact two-box rectangle with the base cells. All four corners must be unsolved and retain both alternate digits. The digit locations in the threat box must actually be confined to that pair after the assignment's explicit truths are applied. Givens and disrupted alternatives therefore prevent the generic UR argument, rather than relying on a diagonal-box shortcut alone.

Remove those assignments only under the uniqueness assumption. Report additional consequences separately as **Base-pair compatibility · Uniqueness argument**, retaining the incompatible pairs and concrete UR cells in the proof and highlighting the threat corners. The selectable uniqueness result is a complete standalone move, so it retains the ordinary JE eliminations as well as its uniqueness-only additions; the internal `uniquenessArgument.eliminations` list remains uniqueness-only for provenance. Ordinary reports are unchanged. Incompatible pair relations with no additional elimination are not listed as results. An empty surviving assignment set yields no uniqueness report. Both uniqueness checks are disabled with active variant rules, whose constraints may invalidate a classic rectangle swap.

**X-Rule · Uniqueness argument** implements the specific Region-X theorem described in the [provided Tieba article](https://tieba.baidu.com/p/5916787916) and illustrated/proved in the [Region-X explanation](https://github.com/kyoyama-kazusa/Sudoku/blob/main/docs/tutorial/exocet/05-potential-eliminations-of-exocet/06-region-x-theorem.md). For a JR construct, verify a two-by-three arrangement of **six two-cell mini-lines**, plus six excluded crossings containing no base candidates. This is not a six-cell cover rectangle. The four boxes outside the base box's band and stack contribute exactly four cells each to a 16-cell X-region, avoiding the crossing lines and excluded lines. Two original givens of each rejected digit must occupy opposite box diagonals, with the two digits together occupying all four boxes. Reject their base pair under uniqueness; preserve ordinary assignments and report only additional consequences in the X proof. Pair proofs sharing a region are collated. The proof lists all 16 cells, scaffold nodes, excluded crossings, original clues and rejected pairs; the grid frames the region and highlights its actual given digits.

The X check requires an explicit, consistent 81-cell **original `givens`** array. It never falls back to solved or promoted values in `grid`. The controller copies the original clues into the worker payload. Omitted givens, a broken diagonal arrangement, base candidates in an excluded crossing, a non-JR geometry, or active variants prevent this check. No solution or uniqueness oracle is used. The published example with bases `r12c7` rejects `(27)` and `(47)` to give `r1c7<>7`; tests verify the original clue grid, its complete candidate transcription, transformations and negative controls.

Generic compatibility also accepts verified **eUR, B.U.G and B.U.G -Lite** witnesses. Start from each ordinary legal Exocet assignment and remove only candidates directly seen by its explicit truths. A witness must contain an actual guardian removed by that assignment, retain at least two candidates in every construct cell, and exclude all placed or assumed-true cells. Reports identify the assumed base case, the actual Exocet truths removing the guardians, and the resulting construct. No subsequent singles, cascading, solution lookup or unrelated forcing search is used.

For Bivalve constructs, every digit must occur exactly twice or not at all in every touched row, column and box. A consistent parity certificate supplies complementary legal fillings with identical footprints in all 27 houses. A construct covering every remaining free cell is labelled B.U.G; a partial construct is B.U.G -Lite, or eUR when it is a verified three-digit extended formation. Three-digit eUR components of 6–27 cells can also contain trivalve cells: enumerate all legal local fillings and require **every** house-footprint group to contain at least two distinct fillings. Merely finding two fillings somewhere is insufficient. Changing one construct filling to its certified alternative preserves every outside value, including the original givens.

Discovery and universal verification have separate bounds. Incomplete enumeration, exhausted discovery budgets, inconsistent complement constraints and zero-fill constructs supply no uniqueness witness; their Exocet assignments remain eligible. The retained structured certificates include the cell domains, actual removed guardians and their causes, and the complementary fillings/house footprints. Uniqueness highlights frame the construct cells and mark their actual remaining digits. Ordinary Exocet supports remain independent. Both compatibility and X-Rule results require at least one additional elimination; pair restrictions alone are not listed.

The search covers the usual three- and four-digit base sets. `maxBaseDigits` can raise this bound for core callers. Double Exocets are included in JR/SR; JE/MSLS combinations are exposed through the dedicated JE button. Its optional uniqueness deductions retain the specific **Base-pair compatibility** or **X-Rule** label and additional eliminations only. Ordinary JR mirror nodes now receive the same complete conditional candidate-support checks used for JE+, without applying earlier deductions first.

For a candidate construct, enumerate the two base truths and compatible single-digit placements in all three cross-lines. Check the targets against every retained combination. Each combination must fit the current candidates and the all-different constraint of every house after its explicit truths exclude peer candidates. This is house matching, not a full-grid completion search or a solution lookup. It also verifies mirror feasibility and provides the local ALS/house contradiction needed by the published Almost example.

JR/JE+ and SR additionally perform a **JE template check**: enumerate complete one-digit templates (one occurrence in each row, column and box, respecting all placed digits and active constraints). For every ordinary base/target assignment, retain only templates containing its true occurrences and avoiding cells assigned other digits. Each base digit must have at least one compatible template. A candidate absent from every retained template across every retained assignment is eliminated. Digits false in the bases are checked as well as those true there. This is independent single-digit templating; it does not search for a complete nine-digit solution or apply any deductions between checks. Ordinary and uniqueness-only supports remain separate. Template generation and filtering budgets discard incomplete constructs. `includePom: false` disables this extra check. Almost continues to use its existing two-branch proof without this extension.

**Templating does not assume uniqueness.** Every valid completion selects one permitted template for each digit. A candidate absent from all permitted templates cannot belong to any completion, whether there is one completion or many. Ordinary target/mirror/counting checks work with POM disabled; POM adds restrictions that those local checks may not prove. The explicitly labelled X-Rule and generic compatibility checks use a unique-solution assumption.

Double JR/SR now recheck complete one-digit templates against both component assignments simultaneously, not merely against each component separately. Candidate probes must satisfy that same joint template condition as well as the house checks. JR/JE+ mirror probes additionally test their candidate against the conditional templates (including the probed non-base digit); this prevents a locally feasible but globally unsupported mirror candidate from surviving. Exhausted budgets discard a proof rather than treating missing checks as contradictions.

For diagonal JR targets, the mirror nodes are the two remaining cells in each target's own mini-line (each node corresponds to the opposite target). For aligned targets, they lie on the other non-base mini-line. JE+ checks all possible mirror mini-lines. **Locked members** in reports mean that when the digit is true in a base cell, the relevant cross-line has only the identified target available outside the bases' visibility; the label alone does not assert an unconditional placement.

Transferred SR targets do not automatically preserve the JR mirror theorem. SR and Double SR use their actual targets, expanded S-cells, house constraints and conditional templates. Only components independently satisfying JR geometry acquire JR mirror nodes; a Double SR may combine in-band and transferred components, each with its own verified mirror eligibility. Double JR preserves its components' verified mirror nodes and locked non-base groups, including JE+ components. Supported candidates outside the base/target/mirror/S roles use a separate **Template support** mark when the digit has a template exclusion. Eliminations always take visual priority. Ordinary and uniqueness-only template supports and removals are stored separately; enabling X-Rule must leave all ordinary reports unchanged.

Direct rules follow the [SudokuCoach rule numbering](https://www.taupierbw.be/SudokuCoach/SC_Exocet.shtml), itself taken from the Compendium:

- **Rule 8 — mirror locked digit:** for each locally feasible base/cross/target assignment, enumerate the two-cell mirror alternatives. One cell must hold the opposite target's true base digit; the other is false in the bases. Only a digit guaranteed in a mirror node in every assignment may exclude its common peers. Uncertain JE+ target locations are handled per assignment. If a relaxed companion could hold the required digit, the ordinary two-cell mirror theorem is not assumed for that branch. No solved cell is required. A mirror-proof budget discards the incomplete mirror conclusion, retaining independently proved counting rules.
- **Rule 11 — cover confinement:** a digit true in the bases, or having at most one simultaneous escape occurrence, needs two S-cell occurrences. With two cover houses both are occupied. Check every valid pair of cover houses, including mixed row/column pairs; remove the digit from their non-S cells. Checking all pairs preserves deductions under transposition instead of depending on the first cover pair found.
- **Rule 12 — two-S-cell protection:** for a digit known true in the bases, reject a candidate that conflicts with a required S-cell occurrence in every locally feasible assignment.

These proofs use the complete local assignment set **before** any POM or uniqueness filtering. They therefore work with both POM and uniqueness disabled, and never apply an earlier deduction to obtain another. Records retain the rule, digit, source cells, cover houses and removals; highlights use mirror/S roles. Ordinary common-peer removals are included in the same move and deduplicated. Uniqueness-only results do not inherit ordinary direct-rule highlights. JR and JE+ use the verified mirror geometry; SR retains counting rules without importing the JR mirror theorem. Double reports retain their component effects and also recheck these rules against the complete joint models, without applying any prior eliminations. `includeDirectRules: false` disables these extensions for core comparisons.

No eliminations are applied while discovering other eliminations. Empty or incomplete enumerations produce no report; the assignment budget discards the entire construct. Records retain cover houses, source cells, legal assignment counts, both Almost branches, their common spoilers, and rejecting house checks. The UI shows the proof and actual grouped removals, runs searches in the existing worker, and uses the normal Apply/undo/log path. Candidate additions invalidate Apply until a fresh search; monotonic reductions preserve the report.

### Junior Exocet / MSLS combinations

JR also checks the interlocking rectangular MSLS construction in the supplied
**03 JE & SK Loop Combination Patterns** notes. Reports use **MSLS** terminology.
Four placed pivot digits locate eight two-cell nodes in four boxes. The finder
independently verifies 16 cell truths covered by 16 saturated sector-digit
constraints, with every node candidate covered exactly once. Cover digits
already placed in their house disqualify that certificate. Every one of the
four base digits must occur twice among the placed digits in the four boxes.

The remaining eight connector cells must be restricted to those four digits.
The central base pair must independently pass the ordinary Junior Exocet
cover, companion, mirror and complete local assignment checks. A Saltire or
rectangular MSLS alone does not establish an Exocet. This implementation
recognizes the documented eight-node rectangular construction; it does not
assume that all MSLS shapes have these same connector properties.

The combined proof establishes three locked quads:

- The two base cells and their two same-house connector partners contain
  the four base digits once each.
- The JE targets and those partners contain the same four digits once each:
  the targets contain the true base pair and their partners its complement.
- Each base digit occurs twice among all eight connector cells. Subtracting
  the preceding quad leaves one occurrence of each digit in the other four
  connectors.

Each guaranteed digit excludes common peers of its actual source locations.
MSLS removals, JE removals and the quad consequences appear in one selectable,
applicable move. Saturated cover certificates and complete JE models are
retained internally after their initial removals, even when they no longer
have standalone effects; empty final results are never listed. Certificate
conclusions restrict the compound proof's domains without editing the user
grid, running basics or propagating newly created singles.

The finder completely checks the eight nodes' possible two-digit masks,
saturated cover capacities and connector quad counts. A pair becomes a
**Single Truth Pair (STP)** only when every retained count state contains
exactly one of its digits. The omitted cell orientations enlarge support;
they never eliminate additional states. These interlocking JE/MSLS count
certificates prove STPs without uniqueness. This is a stronger premise than
the notes' separate MSLS-to-UR argument, which would need an explicitly
labelled uniqueness proof and is not silently imported here. An exhausted
node-state budget supplies no STPs.

Proof records also retain **Conjugate Quad Node (CQN)** partitions and
**External Weak Inference Set (EWIS)** digit counts. In four pivot boxes the
number of off-loop occurrences of digit d is exactly
`4 − placed occurrences − saturated loop covers for d`.
Only count one is labelled EWIS. STP and CQN gates are exact-one; two STPs
with a mutually exclusive common companion give a **strong-only** gate
between their other ends. The latter is deliberately not labelled XOR or
weak. Candidate contradictions may use these certified gates or an exact-one
outside count directly. Optional one-digit templating checks the saturated
covers and all three quads simultaneously; incomplete template support
contributes no template removals.

The shared mathematics with one-digit fish, ALS, AHS and ALC is capacity and
confinement. A one-digit fish uses sector-digit truths and cover houses; an
ALS needs its verified n cells / n+1 digits; an AHS needs its own verified
digit-to-cell confinement; ALC transports only the supported interface
between such constructs. A count relation alone does not satisfy those
definitions. The compound records expose typed, source-backed gates, but
this change does **not** register them as generic ALS/AHS/ALC links in the
global AIC inventory or enable all of the notes' subsequent chains. That
needs a separate adapter preserving strong-only versus weak-only semantics
and the actual walked sources. No chain effect is inferred from a visual
node connection.

The two published specimens reproduce their MSLS effects plus four connector
removals, with both POM and uniqueness disabled. Tests cover 36 transformed
layouts/digit relabellings, ordinary solution preservation as a test oracle,
STP/count certificates, the Saltire counterexample, uncovered candidates,
partial enumeration, searches after the original MSLS effects, worker parity
and the actual RC/Rn/Cn/Bn renderers. No completed solution is available to the
production proof. Loop support uses the muted template colour, connecting
quad support the locked colour, and placed pivot-box support amber; existing
base, target and elimination colours take priority.

```
node scripts/check-exocet-msls.js
```

Other Exocet checks:

```
node scripts/check-exocet-plain.js
node scripts/check-exocet.js
node scripts/check-exocet-almost.js
node scripts/check-exocet-condition4.js
node scripts/check-exocet-condition4-actions.js
node scripts/check-exocet-senior.js
node scripts/check-exocet-mixed.js
node scripts/check-exocet-double-mixed.js
node scripts/check-exocet-ui.js
node scripts/check-exocet-uniqueness.js
node scripts/check-exocet-plus.js
node scripts/check-exocet-double.js
node scripts/check-exocet-templates.js
node scripts/check-exocet-audit.js
node scripts/check-exocet-direct.js
node scripts/check-exocet-x-rule.js
node scripts/check-exocet-unavoidable.js
node scripts/build-search-worker.js --check
node scripts/check-build-id.js
```
