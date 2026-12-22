# U.C.C. larger-area research

## What is proved

A Uniqueness Clue Cover is defined by a pattern `P` inside a designated area
`A`. A completion fills every cell of `A` while obeying the row, column, and
box rules that involve cells in `A`.

The completion footprint is the 27-tuple of digit sets:

`rows 1..9, columns 1..9, boxes 1..9`

`P` covers a completion exactly when no other completion of `P` has the same
footprint. For a candidate `x`, the U.C.C. test is:

1. `P` must cover at least one completion.
2. `P+x` must have at least one completion.
3. No completion of `P+x` may be covered by `P`.

Only then is `x` a uniqueness-dependent elimination. Local dead-end
completions are part of the definition and must not be silently discarded.

## Area families

The area is a parameter, not a new solving rule. The safe area families are:

- one band
- one stack
- one box
- all 49 box-aligned rectangles formed by selecting one, two, or three band
  groups and one, two, or three stack groups, including 2×2-box regions
- two rows
- two columns
- arbitrary explicitly selected cell masks

Areas spanning multiple bands or stacks are therefore legal search domains,
but must be checked as one area with their own completion footprint. They must
not be treated as concatenations of independent band results. The runtime
checks all 49 box-aligned rectangles, as well as row and column pairs, using
an exact completion search with a fixed node limit. The current limits are
10,000,000 nodes for 27-cell bands/stacks, 500 for areas up to 36 cells and
18-cell row/column pairs, and 100 for 54-cell and 81-cell rectangles. A truncated area is marked incomplete
and contributes no eliminations. The smaller limits make wider families
conservative discovery passes; an incomplete result does not mean the area has
no U.C.C. proof.

## Current catalogue database

The source page lists one two-clue and five three-clue one-band patterns. All
six source patterns are stored in
`data/ucc/catalogue-seeds.json`. `scripts/generate-ucc-catalogue.js` rebuilds
`src/ucc-catalogue-data.js` by rerunning the exact completion/footprint test,
checking that each source diagram's listed eliminations are present, and
canonicalizing the full elimination set. CI checks that the generated file is
current.

The database also contains 13,459 exact-verified extension patterns found by
extending known patterns with placements: one three-clue, two four-clue, 16
five-clue, four six-clue, ten seven-clue, ten eight-clue, 33 nine-clue, 90 ten-clue, 167 eleven-clue, 298 twelve-clue, 570 thirteen-clue, and 1,449 fourteen-clue classes. Each extension records its parent
pattern; the latest parent-extension layer adds 10,809 fifteen-clue patterns.
The exhaustive passes independently added 20 four-clue, 77 five-clue, 239
six-clue, 528 seven-clue, 1,081 eight-clue, 2,247 nine-clue, and 5,213 ten-clue patterns. Together with the six
published entries, this gives 22,870 canonical records, of which 22,864 are added exact-verified
patterns. Each
retained pattern has its full eliminations recomputed by the same exact
completion/footprint test.
The exhaustive level enumerator independently generates all valid clue
patterns modulo band-preserving cell permutations and digit relabeling. It
completes levels 2 and 3: six canonical two-clue patterns were
checked and one is U.C.C.; 23 canonical three-clue patterns were checked and
six are U.C.C. (the five published patterns plus one already found by
extension). Level 4 is complete: 115 canonical four-clue patterns were
checked and 22 are U.C.C.; 20 of those were new to the catalogue. Level 5 is
complete: 560 canonical five-clue patterns were checked and 93 are U.C.C.; 77
were new to the catalogue. Level 6 is complete: 3,002 canonical six-clue
patterns were checked and 243 are U.C.C.; 239 were new to the catalogue.
Level 7 is complete: 15,185 canonical seven-clue patterns were checked and 538
are U.C.C.; 528 were new to the catalogue. Level 8 is complete: 75,201
canonical eight-clue patterns were checked by exact completion/footprint
analysis; 1,091 are U.C.C., including 1,081 new catalogue patterns. Level 9 is complete:
352,345 canonical nine-clue patterns were checked; 2,280 are U.C.C., including
2,247 new catalogue patterns. Level 10 is complete: 1,556,206 canonical
ten-clue patterns were checked; 5,303 are U.C.C., including 5,213 new catalogue
patterns. Level 11 checked 6,369,979 patterns and found 16,949 U.C.C. patterns.
Level 12 checked 23,633,234 patterns and found 85,912 U.C.C. patterns.
Levels above 12 remain incomplete. Extension from known parents does not prove
completeness for those levels.

For one-band generation, each row is built as a permutation while column and
box conflicts are checked incrementally. Candidate extensions are drawn only
from cell/digit values supported by at least one legal parent completion.
Digits absent from the parent are interchangeable under digit relabeling, so
the extension search examines one representative of that orbit. A child is
kept only after its own exact completion/footprint check proves eliminations;
symmetry canonicalization is applied to those verified children.

The canonical key covers all 7,776 row/column permutations preserving a band,
and the runtime also transposes each pattern for stacks. Stored
classes match their band/stack scrambles without thousands of duplicate
records. A catalogue match is used only for that exact clue pattern; other
patterns go through the ordinary exact completion verifier.

The runtime can inspect one band, one stack, row/column pairs, and two-band/
every band/stack-aligned rectangle and row/column pairs, but the larger areas are bounded discovery checks. If a
check is truncated it is reported as incomplete and yields no eliminations.
There is not yet an exhaustive precomputed database for thirteen-or-more-clue
patterns or arbitrary non-rectangular area masks; those are checked on demand
within the runtime node budget.

## Implementation rule

The runtime solver may use only:

- a catalogue entry whose footprint test has been completed, or
- an exact bounded search that finishes without truncation.

If completion enumeration reaches its limit, the result is `incomplete` and
must produce no eliminations.

Pattern equivalence should be canonicalized under row, column, band, stack,
box, and digit relabeling before storing catalogue entries. This is what makes
larger-area generation practical and prevents duplicate reports.

## Extending the database

The exact offline generator is the source of truth for each added entry. A
future expansion must enumerate a stated finite scope (area family, clue
count, and any placement policy), retain dead-end local completions, compute
the complete 27-house footprint, verify both U.C.C. conditions, canonicalize
equivalent patterns, and save a resumable checkpoint before widening scope.
The generated catalogue must record its scope and completion status; a partial
run must never be described as exhaustive.

The current database has 125,266 canonical patterns. Levels 2 through 12 are
exhaustive for the one-band/one-stack scope. Level 11 checked 6,369,979 patterns
and found 16,949 U.C.C. patterns. Level 12 checked 23,633,234 patterns and found
85,912 U.C.C. patterns, including 85,614 new entries. The full U.C.C. catalogue
is not exhaustive. Levels above 12 and larger areas remain to be enumerated.

Local checkpoints and pattern shards live in `data/ucc-checkpoints/` and are
excluded from Git. For larger levels, generate layouts from the previous
level with `enumerate-ucc-level.js --layouts-only --parent-layouts=...`, then
run `run-ucc-level.js --clues=N --workers=12`. The stream proof pass checks
each generated pattern before merging discoveries. A level remains incomplete
if any exact analysis hits its node budget. Runtime fallback searches cannot
turn a truncated search into a deduction.
