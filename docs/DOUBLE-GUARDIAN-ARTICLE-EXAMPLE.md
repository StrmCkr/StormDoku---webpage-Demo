# Strmckr’s Double Guardian

## A ten-cell three-band example

This is a zero-given, deliberately unresolved pencilmark state. Every `.` means `123456789`. No cell is a singleton. The completed grid below is one witness completion, not a set of givens.

Paste this single line into StormDoku’s candidate-grid loader. It is 81 space-separated cell candidate strings in row order.

```text
12 12 123456789 123456789 123456789 123456789 123456789 123456789 123456789 3456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789 3456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789 123 3456789 3456789 12 3456789 3456789 3456789 123 3456789 3456789 12 123456789 123456789 12 123456789 123456789 123456789 123456789 3456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789 3456789 123456789 123456789 12 123456789 123456789 12 123456789 123456789 3456789 123456789 123456789 123456789 12 123456789 12 123456789 123456789 123 123456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789
```

For a normal Sudoku solver, paste this completed-solution string as a solved grid. It is included only as a validation reference. It is not the proof input.

```text
123789654467352819589461372345198726618527943792643581834276195956814237271935468
```

```text
12 12 3 7 8 9 6 5 4
4 6 7 3 5 2 8 1 9
5 8 9 4 6 1 3 7 2
123 4 5 12 9 8 7 123 6
6 12 8 5 12 7 9 4 3
7 9 2 6 4 3 5 8 1
8 3 4 12 123456789 123456789 12 123456789 123456789
3456789 123456789 123456789 123456789 12 123456789 12 123456789 123456789
123 123456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789
```

The two switchable trade fillings are shown below. A two-digit token gives filling A followed by filling B. `..` is outside the trade.

```text
12 21 .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
21 .. .. 12 .. .. .. .. ..
.. 12 .. .. 21 .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. 21 .. .. 12 .. ..
.. .. .. .. 12 .. .. 21 ..
.. .. .. .. .. .. .. .. ..
```

For identification, read the pattern from the escape outward. `E` is the escape, `O` marks the two orange seats, and `R` marks the two red guardian seats.

```text
 O  T  .  .  .  .  .  .  .
 .  .  .  .  .  .  .  .  .
 .  .  .  .  .  .  .  .  .
 E  .  .  O  .  .  .  R  .
 .  T  .  .  T  .  .  .  .
 .  .  .  .  .  .  .  .  .
 .  .  .  T  .  .  T  .  .
 .  .  .  .  T  .  .  T  .
 R  .  .  .  .  .  .  .  .
```

The ten-cell trade footprint `T` spans three bands and three stacks. Starting at `E=r4c1`, follow the two pincer houses. The row pincer is `r4`, whose outside guardian seat is `r4c8`. The column pincer is `c1`, whose outside guardian seat is `r9c1`. These are the two red cells. The orange seats are the trade occurrences of the retained digit in the escape row and escape column, `r4c4` and `r1c1`.

The identification sequence is:

1. Find an escape cell with exactly three candidates, here `r4c1={1,2,3}`.
2. Treat two candidates as the trade pair, here `{1,2}`. Follow every connected cell with exactly `{1,2}` in the relevant rows and columns.
3. Check that the resulting two fillings preserve each affected row, column, and box.
4. From the escape, inspect its row and column. Each must have exactly one outside seat for the branch digit. Those seats are the two guardians.
5. Count the retained digit in the two orange pincer routes. Each branch requires exactly two orange copies and zero copies of the omitted digit there.
6. Remove the two trade candidates from `E` and remove the escape digit from both guardian seats.

The corresponding completed Sudoku solution is:

```text
123789654
467352819
589461372
345198726
618527943
792643581
834276195
956814237
271935468
```

The escape is `r4c1={1,2,3}`. The trade uses the ten cells

```text
r1c1 r1c2 r4c1 r4c4 r5c2 r5c5 r7c4 r7c7 r8c5 r8c8
```

Filling A and filling B preserve the same digit set in every affected row, column, and box. With the escape removed, the row and column implications connect all remaining trade cells in both directions. Candidate 3 has no trade peer in either filling.

If `r4c1=1`, filling B is forced. If `r4c1=2`, filling A is forced. Either choice therefore creates the alternate completion. The escape must be 3.

The two count branches are:

- Omit 2. The orange cells `r4c4` and `r1c1` must contain two copies of 1. The red seats are `r4c8` and `r9c1`, each carrying 2.
- Omit 1. The same orange cells must contain two copies of 2. The red seats are `r4c8` and `r9c1`, each carrying 1.

Therefore the Double Guardian eliminations are:

```text
r4c1 <> 1,2
r4c8 <> 3
r9c1 <> 3
```

This is a uniqueness-premise proof. The pencilmark state is independently verified to have one completion, and forcing any one of the four listed removals gives zero completions. Its transpose is also verified.
