# Single-band Double Guardian below 17 cells

**Four cells is the minimum** for the connected single-escape Double Guardian in one band. A valid one-band trade in this form always spans at least two stacks, so it **cannot stay in one band after transposition**. This catalogue gives one verified diagram at every possible size below 17, namely **4 and 6–16**.

## Why one box fails

A trade contained in one band in both orientations lies in the intersection of one band and one stack, which is a single box. In each escaped orientation, the retained orange digit must appear once in the escape row and once in the escape column. These are different trade cells because the row and column intersect only at the escape. If all trade cells were in one box, the retained digit would occur twice in that box. This rules out the one-box form under the same pencilmark proof used for the other catalogues.

## Minimum and the five-cell gap

Every affected row and column needs at least two changed cells. With just one, keeping the house digit set would force that cell to keep its value. Consequently a nonempty trade has at least two rows, at least two columns and at least four cells. At five cells, the same condition permits at most two rows and two columns, which can hold only four cells.

The four-cell witness uses r12c14 in boxes b1 and b2. In both fillings every affected row, column and box has one 1 and one 2. The row and column links form a bidirectional cycle. Deleting r1c1 leaves the other three cells connected in both directions. Candidate 3 is the escape and no trade peer uses it. Both branches use orange seats r1c4 and r2c1 for the retained digit, while the red seats r1c2 and r4c1 take the omitted digit. This supplies the lower-bound witness and transposes to two bands. The previously proved 25-cell single-band ceiling is recorded in [the original catalogue](DOUBLE-GUARDIAN.md).

## Bounded search and verification

Run `node docs/double-guardian-batch.cjs` from the checkout. Two seeded batches sample 8,000 solved grids each, freezing outside either the first band or its first two stacks. They reserve a compatible escape by a two-digit swap of up to 12 cells and freeze up to 16 further seats in the full-band batch or nine in the two-stack batch. Each sampled solve has a 4,000-node cap. The two batches had 7,780 and 7,782 eligible starts, respectively, and no second-filling searches hit the cap.

The full-band batch found every listed size. The two-stack batch certified sizes 4, 6, 10, 12 and 14. The catalogue uses the direct rectangle witness at size 4 and the narrower sampled footprints when available. The other entries use three stacks and transpose to three bands. The absence of other two-stack hits is a search gap.

For each grid, the verifier checked the house digit sets, both implications after deleting the escape, absence of the escape digit from trade peers, and the two orange and red branches. Independently checking completion counts gave one completion per pencilmark state, and individually forcing each listed elimination gave zero completions. Both checks were repeated after transposition.

## Copyable diagrams

The first grid in each entry gives **A then B** in each trade cell and `..` outside. The second gives the exact pencilmarks. Expand each `.` to `123456789`. All diagrams have zero givens. Transpose both grids and the coordinates to reproduce the alternate layout.

### 4 cells · 2 stacks

Escape r1c1=3.

- Omit 1 → orange 2×2 at r1c4 and r2c1, 0×1. Red 1@r1c2 and 1@r4c1.
- Omit 2 → orange 2×1 at r1c4 and r2c1, 0×2. Red 2@r1c2 and 2@r4c1.
- Remove r1c1<>12, r1c2<>3, r4c1<>3.

```text
12 .. .. 21 .. .. .. .. ..
21 .. .. 12 .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
123 123 4 12 5 6 7 8 9
12 6 9 12 7 8 3 4 5
5 7 8 3 4 9 1 2 6
123 5 2 8 3 4 9 6 7
7 4 3 9 6 5 8 1 2
8 9 6 7 1 2 5 3 4
4 2 1 5 9 3 6 7 8
6 . . . . . . . .
3456789 . . . . . . . .
```

### 6 cells · 2 stacks

Escape r1c1=1.

- Omit 5 → orange 2×6 at r1c4 and r3c1, 0×5. Red 5@r1c8 and 5@r9c1.
- Omit 6 → orange 2×5 at r1c4 and r2c1, 0×6. Red 6@r1c8 and 6@r9c1.
- Remove r1c1<>56, r1c8<>1, r9c1<>1.

```text
65 .. .. 56 .. .. .. .. ..
59 .. .. 95 .. .. .. .. ..
96 .. .. 69 .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
156 2 3 56 4 7 8 156 9
59 6 8 59 1 2 3 4 7
69 4 7 69 3 8 1 2 5
2 7 1 3 8 4 9 5 6
3 8 5 2 6 9 4 7 1
4 9 6 7 5 1 2 3 8
7 1 4 8 2 5 . . .
1234789 . . . . . . . .
156 . . . . . . . .
```

### 7 cells · 3 stacks

Escape r1c1=6.

- Omit 8 → orange 2×9 at r1c6 and r2c1, 0×8. Red 8@r1c7 and 8@r8c1.
- Omit 9 → orange 2×8 at r1c6 and r3c1, 0×9. Red 9@r1c7 and 9@r8c1.
- Remove r1c1<>89, r1c7<>6, r8c1<>6.

```text
98 .. .. .. .. 89 .. .. ..
49 .. .. .. .. 98 .. .. 84
84 .. .. .. .. .. .. .. 48
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
689 1 2 4 7 89 689 3 5
49 3 5 1 2 89 6 7 48
48 7 9 3 5 6 1 2 48
1 5 4 7 6 2 3 8 9
2 8 6 5 9 3 4 1 7
3 9 7 8 1 4 2 5 6
5 4 3 6 . . . . .
689 . . . . . . . .
1234567 . . . . . . . .
```

### 8 cells · 3 stacks

Escape r1c1=8.

- Omit 4 → orange 2×6 at r1c8 and r3c1, 0×4. Red 4@r1c3 and 4@r7c1.
- Omit 6 → orange 2×4 at r1c4 and r3c1, 0×6. Red 6@r1c3 and 6@r7c1.
- Remove r1c1<>46, r1c3<>8, r7c1<>8.

```text
64 39 .. 43 .. .. .. 96 ..
.. .. .. .. .. .. .. .. ..
46 93 .. 34 .. .. .. 69 ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
468 39 468 34 1 2 5 69 7
2 5 7 6 8 9 1 3 4
46 39 1 34 5 7 2 69 8
1 6 2 8 4 5 9 7 3
3 7 4 2 9 1 6 8 5
5 8 9 7 3 6 4 1 2
468 1 3 5 2 8 7 4 9
7 2 . . . . . . .
1235789 . . . . . . . .
```

### 9 cells · 3 stacks

Escape r1c1=5.

- Omit 2 → orange 2×8 at r1c9 and r2c1, 0×2. Red 2@r1c2 and 2@r4c1.
- Omit 8 → orange 2×2 at r1c6 and r3c1, 0×8. Red 8@r1c2 and 8@r4c1.
- Remove r1c1<>28, r1c2<>5, r4c1<>5.

```text
82 .. .. .. .. 27 .. .. 78
68 .. .. .. 86 .. .. .. ..
26 .. .. .. 68 72 .. .. 87
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
258 258 1 3 4 27 6 9 78
68 7 9 1 68 5 2 3 4
26 3 4 9 68 27 1 5 78
258 5 2 4 3 6 7 1 9
7 1 3 2 9 8 4 6 5
4 9 6 5 7 1 3 8 2
1 4 5 6 2 9 8 7 3
3 6 7 . . . . . .
1345679 . . . . . . . .
```

### 10 cells · 2 stacks

Escape r1c1=6.

- Omit 1 → orange 2×3 at r1c6 and r3c1, 0×1. Red 1@r1c3 and 1@r7c1.
- Omit 3 → orange 2×1 at r1c4 and r2c1, 0×3. Red 3@r1c3 and 3@r7c1.
- Remove r1c1<>13, r1c3<>6, r7c1<>6.

```text
13 97 .. 71 .. 39 .. .. ..
81 .. .. 18 .. .. .. .. ..
38 79 .. 87 .. 93 .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
136 79 136 17 2 39 4 5 8
18 2 4 18 5 6 3 7 9
38 79 5 78 4 39 1 2 6
2 1 7 5 8 4 9 6 3
4 3 8 6 9 7 2 1 5
5 6 9 2 3 1 7 8 4
136 4 2 3 6 5 8 9 7
7 . . . . . . . .
2456789 . . . . . . . .
```

### 11 cells · 3 stacks

Escape r1c1=8.

- Omit 1 → orange 2×9 at r1c5 and r2c1, 0×1. Red 1@r1c3 and 1@r6c1.
- Omit 9 → orange 2×1 at r1c5 and r3c1, 0×9. Red 9@r1c3 and 9@r6c1.
- Remove r1c1<>19, r1c3<>8, r6c1<>8.

```text
91 .. .. .. 19 .. .. .. ..
39 24 .. 43 .. .. 92 .. ..
13 42 .. 34 91 .. 29 .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
189 5 189 2 19 6 3 4 7
39 24 6 34 7 8 29 1 5
13 24 7 34 19 5 29 6 8
2 6 1 8 4 7 5 9 3
4 7 3 5 2 9 1 8 6
189 8 5 1 6 3 7 2 4
5 1 4 6 3 2 8 7 9
6 . . . . . . . .
2345678 . . . . . . . .
```

### 12 cells · 2 stacks

Escape r1c1=5.

- Omit 3 → orange 2×4 at r1c5 and r2c1, 0×3. Red 3@r1c2 and 3@r5c1.
- Omit 4 → orange 2×3 at r1c5 and r3c1, 0×4. Red 4@r1c2 and 4@r5c1.
- Remove r1c1<>34, r1c2<>5, r5c1<>5.

```text
34 .. 97 79 43 .. .. .. ..
42 .. 76 27 64 .. .. .. ..
23 .. 69 92 36 .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
345 345 79 79 34 1 2 6 8
24 1 67 27 46 8 3 5 9
23 8 69 29 36 5 1 4 7
1 6 2 4 5 7 9 8 3
345 7 4 6 8 9 5 1 2
8 9 5 1 2 3 4 7 6
6 4 3 8 1 2 7 9 5
7 2 1 . . . . . .
1256789 . . . . . . . .
```

### 13 cells · 3 stacks

Escape r1c1=5.

- Omit 1 → orange 2×3 at r1c7 and r3c1, 0×1. Red 1@r1c2 and 1@r4c1.
- Omit 3 → orange 2×1 at r1c8 and r3c1, 0×3. Red 3@r1c2 and 3@r4c1.
- Remove r1c1<>13, r1c2<>5, r4c1<>5.

```text
13 .. 46 .. .. 74 37 61 ..
.. 87 .. .. .. .. 78 .. ..
31 78 64 .. .. 47 83 16 ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
135 135 46 8 9 47 37 16 2
2 78 9 1 3 6 78 4 5
13 78 46 2 5 47 38 16 9
135 3 2 9 4 8 5 7 6
8 4 5 6 7 2 9 3 1
9 6 7 3 1 5 2 8 4
4 2 8 5 6 3 1 9 7
6 5 . . . . . . .
2456789 . . . . . . . .
```

### 14 cells · 2 stacks

Escape r1c1=8.

- Omit 4 → orange 2×6 at r1c4 and r2c1, 0×4. Red 4@r1c3 and 4@r4c1.
- Omit 6 → orange 2×4 at r1c6 and r3c1, 0×6. Red 6@r1c3 and 6@r4c1.
- Remove r1c1<>46, r1c3<>8, r4c1<>8.

```text
64 71 .. 16 .. 47 .. .. ..
56 .. 32 63 25 .. .. .. ..
45 17 23 31 52 74 .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
468 17 468 16 9 47 2 3 5
56 9 23 36 25 8 1 4 7
45 17 23 13 25 47 6 8 9
468 2 7 8 4 1 9 5 3
1 4 8 5 3 9 7 2 6
3 5 9 7 6 2 4 1 8
2 6 5 4 7 3 8 9 1
7 . . . . . . . .
1235789 . . . . . . . .
```

### 15 cells · 3 stacks

Escape r1c1=2.

- Omit 6 → orange 2×7 at r1c5 and r2c1, 0×6. Red 6@r1c2 and 6@r4c1.
- Omit 7 → orange 2×6 at r1c5 and r3c1, 0×7. Red 7@r1c2 and 7@r4c1.
- Remove r1c1<>67, r1c2<>2, r4c1<>2.

```text
67 .. 84 45 76 .. 58 .. ..
79 53 48 94 37 .. 85 .. ..
96 35 .. 59 63 .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
267 267 48 45 67 1 58 3 9
79 35 48 49 37 2 58 1 6
69 35 1 59 36 8 2 4 7
267 4 2 1 5 7 9 8 3
1 7 5 3 8 9 4 6 2
3 8 9 2 4 6 1 7 5
4 2 6 8 9 3 7 5 1
5 1 3 . . . . . .
1234589 . . . . . . . .
```

### 16 cells · 3 stacks

Escape r1c1=5.

- Omit 2 → orange 2×3 at r1c6 and r3c1, 0×2. Red 2@r1c8 and 2@r8c1.
- Omit 3 → orange 2×2 at r1c7 and r3c1, 0×3. Red 3@r1c8 and 3@r8c1.
- Remove r1c1<>23, r1c8<>5, r8c1<>5.

```text
32 76 91 .. 87 63 29 .. 18
.. 68 .. .. .. 16 .. .. 81
23 87 19 .. 78 31 92 .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
235 67 19 4 78 36 29 235 18
4 68 3 2 9 16 5 7 18
23 78 19 5 78 13 29 4 6
1 3 2 6 4 8 7 5 9
6 5 4 7 1 9 3 8 2
7 9 8 3 5 2 1 6 4
8 2 6 1 3 5 . . .
235 . . . . . . . .
1456789 . . . . . . . .
```
