# Double Guardian in exactly two bands and two stacks

**Six cells is the minimum** for a connected single-escape Double Guardian whose trade uses exactly two bands in each orientation. This catalogue supplies one verified fixture at every size from **6 through 25**. Only the trade cells count toward the footprint. The outside red seats can occupy an additional band or stack.

## Lower bound and witness

Make a graph with the two occupied bands and the two occupied stacks as its four vertices. An occupied box gives an edge between its band and stack. A row implication stays in one band, and a column implication stays in one stack. All the trade cells other than the escape are connected by the implications. The escape attaches to that graph because its value in filling A also occurs elsewhere in its row in filling B. Thus the four-vertex footprint is connected and needs at least three occupied boxes. Every occupied box needs at least two changed cells to preserve its digit set when switched. The lower bound is therefore six changed cells, including the escape.

The six-cell fixture below occupies boxes b1, b4 and b5. They form a path through bands 1–2 and stacks 1–2. The row and column links cycle through r1c1, r1c2, r5c2, r5c4, r4c4 and r4c1. Deleting the escape r4c1 leaves a connected path. Each link exchanges 1 and 2, so either orientation forces itself along the path. Candidate 3 has no trade peer in either filling. The orange count gives either two 1s or two 2s, at r4c4 and r1c1, and the missing digit goes in both red seats.

## Search and verification

Run `node docs/double-guardian-batch.cjs` from the checkout. The added batch samples 8,000 solved grids with a fixed seed and a 4,000-node cap per generated Sudoku filling. It freezes all cells outside the first two bands and stacks, reserves a compatible escape by a two-digit swap of up to 12 cells, and freezes up to 21 further cells in scope. Of the 8,000 starts, 7,798 had an eligible swap. No second-filling search hit its node cap. The batch found one or more verified examples of each size from 6 through 25. The catalogue uses a separately constructed six-cell witness with a simple two-digit cycle.

Verification checks that both fillings use the same digits in every affected row, column and box. It also checks both implication directions with the escape removed, the orange counts and the singleton red seats. An independent completion check found exactly one completion per pencilmark grid and rejected all four listed removals when forced, including after transposition. Each diagram has zero givens.

## Copyable diagrams

In the first grid, each two-digit token gives **A then B** for a trade cell, and `..` is outside the trade. In the second, each token gives the exact pencilmarks, with `.` expanding to `123456789`. Transpose both grids and every listed coordinate for the other orientation.

### 6 cells

Escape r4c1=3.

- Omit 1 → orange 2×2 at r4c4 and r1c1, 0×1. Red 1@r4c9 and 1@r6c1.
- Omit 2 → orange 2×1 at r4c4 and r1c1, 0×2. Red 2@r4c9 and 2@r6c1.
- Remove r4c1<>12, r4c9<>3, r6c1<>3.

```text
12 21 .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
21 .. .. 12 .. .. .. .. ..
.. 12 .. 21 .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
12 12 3 8 5 6 7 4 9
4 6 7 3 2 9 1 5 8
5 9 8 4 7 1 2 6 3
123 7 4 12 6 8 5 9 123
6 12 5 12 9 3 8 7 4
123 8 9 5 4 7 3 1 6
7 3 1 9 8 4 6 2 5
8 . . . . . . . .
3456789 . . . . . . . .
```

### 7 cells

Escape r1c1=9.

- Omit 6 → orange 2×8 at r1c4 and r2c1, 0×6. Red 6@r1c3 and 6@r4c1.
- Omit 8 → orange 2×6 at r1c4 and r2c1, 0×8. Red 8@r1c3 and 8@r4c1.
- Remove r1c1<>68, r1c3<>9, r4c1<>9.

```text
68 .. .. 86 .. .. .. .. ..
86 .. .. 28 .. 62 .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. 62 .. 26 .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
689 2 689 68 1 3 4 5 7
68 4 5 28 7 26 1 3 9
1 3 7 4 5 9 2 6 8
689 5 4 7 3 1 8 9 2
3 8 9 26 4 26 5 7 1
7 1 2 9 8 5 3 4 6
2 7 8 3 6 4 9 1 5
4 6 . . . . . . .
1234579 . . . . . . . .
```

### 8 cells

Escape r1c1=6.

- Omit 4 → orange 2×9 at r1c2 and r5c1, 0×4. Red 4@r1c9 and 4@r3c1.
- Omit 9 → orange 2×4 at r1c5 and r2c1, 0×9. Red 9@r1c9 and 9@r3c1.
- Remove r1c1<>49, r1c9<>6, r3c1<>6.

```text
49 95 .. .. 54 .. .. .. ..
74 57 .. .. 45 .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
97 79 .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
469 59 1 2 45 3 7 8 469
47 57 2 1 45 8 3 6 9
469 3 8 6 7 9 1 2 5
1 6 3 8 2 4 9 5 7
79 79 4 3 6 5 2 1 8
2 8 5 7 9 1 4 3 6
3 4 7 5 1 6 8 9 2
5 . . . . . . . .
1235678 . . . . . . . .
```

### 9 cells

Escape r1c1=5.

- Omit 2 → orange 2×4 at r1c3 and r6c1, 0×2. Red 2@r1c5 and 2@r2c1.
- Omit 4 → orange 2×2 at r1c2 and r6c1, 0×4. Red 4@r1c5 and 4@r2c1.
- Remove r1c1<>24, r1c5<>5, r2c1<>5.

```text
24 72 47 .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. 14 41 .. .. .. .. ..
42 27 71 14 .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
245 27 47 3 245 1 6 8 9
245 1 3 6 8 9 4 5 7
8 9 6 5 4 7 1 2 3
3 5 9 7 6 2 8 1 4
6 8 14 14 5 3 7 9 2
24 27 17 14 9 8 3 6 5
1 4 2 8 3 5 9 7 6
7 3 . . . . . . .
1356789 . . . . . . . .
```

### 10 cells

Escape r1c1=5.

- Omit 7 → orange 2×9 at r1c3 and r6c1, 0×7. Red 7@r1c9 and 7@r3c1.
- Omit 9 → orange 2×7 at r1c3 and r5c1, 0×9. Red 9@r1c9 and 9@r3c1.
- Remove r1c1<>79, r1c9<>5, r3c1<>5.

```text
79 .. 97 .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. 69 96 .. .. .. ..
.. .. .. .. .. .. .. .. ..
17 .. 79 96 61 .. .. .. ..
91 .. .. .. 19 .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
579 4 79 1 2 3 6 8 579
2 1 6 5 7 8 3 4 9
579 3 8 69 69 4 1 2 5
6 2 3 4 8 5 7 9 1
17 5 79 69 16 2 4 3 8
19 8 4 3 19 7 2 5 6
3 9 1 8 4 6 5 7 2
4 . . . . . . . .
1234568 . . . . . . . .
```

### 11 cells

Escape r1c1=1.

- Omit 6 → orange 2×8 at r1c4 and r2c1, 0×6. Red 6@r1c8 and 6@r9c1.
- Omit 8 → orange 2×6 at r1c4 and r3c1, 0×8. Red 8@r1c8 and 8@r9c1.
- Remove r1c1<>68, r1c8<>1, r9c1<>1.

```text
86 .. .. 68 .. .. .. .. ..
48 .. .. 81 14 .. .. .. ..
64 .. .. .. 43 36 .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. 16 31 63 .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
168 3 7 68 2 5 4 168 9
48 2 9 18 14 7 3 5 6
46 5 8 9 34 36 1 2 7
3 6 4 2 7 9 5 1 8
7 9 1 4 5 8 2 6 3
5 8 2 16 13 36 9 7 4
2 4 3 7 6 1 8 9 5
9 1 . . . . . . .
168 . . . . . . . .
```

### 12 cells

Escape r1c1=2.

- Omit 6 → orange 2×7 at r1c3 and r6c1, 0×6. Red 6@r1c5 and 6@r3c1.
- Omit 7 → orange 2×6 at r1c3 and r6c1, 0×7. Red 7@r1c5 and 7@r3c1.
- Remove r1c1<>67, r1c5<>2, r3c1<>2.

```text
67 .. 76 .. .. .. .. .. ..
.. .. .. 87 48 74 .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. 68 .. 84 46 .. .. ..
.. .. 87 78 .. .. .. .. ..
76 .. .. .. .. 67 .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
267 4 67 1 267 3 5 8 9
3 5 9 78 48 47 1 2 6
267 8 1 2 5 9 3 4 7
1 2 68 5 48 46 7 9 3
4 3 78 78 9 1 2 6 5
67 9 5 3 2 67 4 1 8
5 6 3 9 1 2 8 7 4
8 . . . . . . . .
1234589 . . . . . . . .
```

### 13 cells

Escape r1c1=8.

- Omit 7 → orange 2×9 at r1c3 and r4c1, 0×7. Red 7@r1c5 and 7@r3c1.
- Omit 9 → orange 2×7 at r1c6 and r2c1, 0×9. Red 9@r1c5 and 9@r3c1.
- Remove r1c1<>79, r1c5<>8, r3c1<>8.

```text
97 45 59 .. .. 74 .. .. ..
73 .. 34 .. .. 47 .. .. ..
.. .. .. .. .. .. .. .. ..
39 .. 93 .. .. .. .. .. ..
.. .. 45 54 .. .. .. .. ..
.. 54 .. 45 .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
789 45 59 1 789 47 2 3 6
37 1 34 2 6 47 5 8 9
789 2 6 3 5 8 1 4 7
39 6 39 7 2 1 4 5 8
1 7 45 45 8 6 3 9 2
2 45 8 45 3 9 6 7 1
4 9 2 8 1 3 7 6 5
5 . . . . . . . .
1234568 . . . . . . . .
```

### 14 cells

Escape r1c1=8.

- Omit 5 → orange 2×7 at r1c2 and r6c1, 0×5. Red 5@r1c3 and 5@r5c1.
- Omit 7 → orange 2×5 at r1c5 and r2c1, 0×7. Red 7@r1c3 and 7@r5c1.
- Remove r1c1<>57, r1c3<>8, r5c1<>8.

```text
57 79 .. .. 95 .. .. .. ..
35 .. .. .. 53 .. .. .. ..
.. 93 .. 32 29 .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. 34 .. 23 42 .. .. .. ..
73 47 .. .. 34 .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
578 79 578 1 59 4 2 3 6
35 1 2 6 35 8 4 7 9
4 39 6 23 29 7 1 5 8
6 2 1 9 7 5 3 8 4
578 34 8 23 24 6 7 9 1
37 47 9 8 34 1 5 6 2
1 5 3 4 6 9 8 2 7
2 . . . . . . . .
1234689 . . . . . . . .
```

### 15 cells

Escape r1c1=3.

- Omit 7 → orange 2×8 at r1c6 and r2c1, 0×7. Red 7@r1c2 and 7@r7c1.
- Omit 8 → orange 2×7 at r1c4 and r2c1, 0×8. Red 8@r1c2 and 8@r7c1.
- Remove r1c1<>78, r1c2<>3, r7c1<>3.

```text
87 .. .. 79 .. 98 .. .. ..
78 .. .. 47 54 85 .. .. ..
95 59 .. .. .. .. .. .. ..
59 45 .. 94 .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. 94 .. .. 45 59 .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
378 378 2 79 1 89 4 5 6
78 1 6 47 45 58 2 3 9
59 59 4 2 3 6 1 7 8
59 45 3 49 6 7 8 1 2
1 6 7 3 8 2 5 9 4
2 49 8 1 45 59 3 6 7
378 7 1 5 9 4 6 2 3
4 2 . . . . . . .
1234569 . . . . . . . .
```

### 16 cells

Escape r1c1=1.

- Omit 4 → orange 2×6 at r1c6 and r3c1, 0×4. Red 4@r1c5 and 4@r2c1.
- Omit 6 → orange 2×4 at r1c2 and r4c1, 0×6. Red 6@r1c5 and 6@r2c1.
- Remove r1c1<>46, r1c5<>1, r2c1<>1.

```text
46 84 .. 38 .. 63 .. .. ..
.. .. .. .. .. .. .. .. ..
68 .. .. .. 86 .. .. .. ..
94 .. .. 43 69 36 .. .. ..
82 48 .. 24 .. .. .. .. ..
29 .. .. 82 98 .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
146 48 2 38 146 36 5 7 9
146 5 3 7 2 9 6 8 1
68 7 9 1 68 5 2 3 4
49 1 5 34 69 36 7 2 8
28 48 6 24 5 7 1 9 3
29 3 7 28 89 1 4 5 6
3 2 4 5 1 8 9 6 7
5 6 . . . . . . .
1235789 . . . . . . . .
```

### 17 cells

Escape r1c1=2.

- Omit 1 → orange 2×4 at r1c3 and r5c1, 0×1. Red 1@r1c5 and 1@r2c1.
- Omit 4 → orange 2×1 at r1c4 and r5c1, 0×4. Red 4@r1c5 and 4@r2c1.
- Remove r1c1<>14, r1c5<>2, r2c1<>2.

```text
41 58 84 15 .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. 15 .. 51 .. .. .. .. ..
.. 83 42 38 .. 24 .. .. ..
14 31 29 93 .. 42 .. .. ..
.. .. 98 89 .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
124 58 48 15 124 6 3 7 9
124 7 3 2 8 9 1 5 6
9 15 6 15 3 7 4 8 2
5 38 24 38 6 24 9 1 7
14 13 29 39 7 24 5 6 8
7 6 89 89 1 5 2 3 4
3 4 7 6 2 1 8 9 5
6 . . . . . . . .
2356789 . . . . . . . .
```

### 18 cells

Escape r1c1=7.

- Omit 1 → orange 2×8 at r1c6 and r2c1, 0×1. Red 1@r1c2 and 1@r8c1.
- Omit 8 → orange 2×1 at r1c4 and r2c1, 0×8. Red 8@r1c2 and 8@r8c1.
- Remove r1c1<>18, r1c2<>7, r8c1<>7.

```text
81 .. .. 16 .. 68 .. .. ..
18 53 .. 35 81 .. .. .. ..
65 36 .. 53 .. .. .. .. ..
.. 65 .. .. .. 56 .. .. ..
.. .. 81 .. 18 .. .. .. ..
56 .. 18 61 .. 85 .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
178 178 2 16 4 68 3 5 9
18 35 4 35 18 9 2 7 6
56 36 9 35 2 7 1 8 4
2 56 3 4 7 56 8 9 1
4 7 18 9 18 2 5 6 3
56 9 18 16 3 58 4 2 7
3 2 5 7 6 1 9 4 8
178 1 6 . . . . . .
2345679 . . . . . . . .
```

### 19 cells

Escape r1c1=1.

- Omit 4 → orange 2×7 at r1c2 and r4c1, 0×4. Red 4@r1c7 and 4@r2c1.
- Omit 7 → orange 2×4 at r1c6 and r3c1, 0×7. Red 7@r1c7 and 7@r2c1.
- Remove r1c1<>47, r1c7<>1, r2c1<>1.

```text
74 37 .. .. .. 43 .. .. ..
.. 23 .. .. .. 32 .. .. ..
49 82 98 .. .. 24 .. .. ..
27 71 83 32 18 .. .. .. ..
92 .. 39 23 .. .. .. .. ..
.. 18 .. .. 81 .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
147 37 5 8 6 34 147 2 9
147 23 6 9 5 23 4 8 1
49 28 89 1 7 24 3 5 6
27 17 38 23 18 5 6 9 4
29 5 39 23 4 6 1 7 8
6 18 4 7 18 9 2 3 5
3 9 1 4 2 8 5 6 7
5 . . . . . . . .
1235689 . . . . . . . .
```

### 20 cells

Escape r1c1=7.

- Omit 1 → orange 2×2 at r1c3 and r5c1, 0×1. Red 1@r1c8 and 1@r3c1.
- Omit 2 → orange 2×1 at r1c6 and r2c1, 0×2. Red 2@r1c8 and 2@r3c1.
- Remove r1c1<>12, r1c8<>7, r3c1<>7.

```text
12 .. 28 86 .. 61 .. .. ..
41 94 .. .. 29 12 .. .. ..
.. .. 89 .. 98 .. .. .. ..
64 49 .. 98 82 26 .. .. ..
25 .. 92 59 .. .. .. .. ..
56 .. .. 65 .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
127 3 28 68 4 16 5 127 9
14 49 5 3 29 12 6 7 8
127 6 89 7 89 5 3 2 4
46 49 1 89 28 26 7 3 5
25 7 29 59 1 3 4 8 6
56 8 3 56 7 4 1 9 2
3 1 4 2 5 8 9 6 7
8 . . . . . . . .
3456789 . . . . . . . .
```

### 21 cells

Escape r1c1=2.

- Omit 3 → orange 2×7 at r1c5 and r2c1, 0×3. Red 3@r1c2 and 3@r6c1.
- Omit 7 → orange 2×3 at r1c6 and r3c1, 0×7. Red 7@r1c2 and 7@r6c1.
- Remove r1c1<>37, r1c2<>2, r6c1<>2.

```text
73 .. 98 .. 87 39 .. .. ..
47 69 .. 96 74 .. .. .. ..
34 .. 86 65 48 53 .. .. ..
.. .. 34 53 .. 45 .. .. ..
.. 96 69 .. .. .. .. .. ..
.. .. 43 39 .. 94 .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
237 237 89 1 78 39 4 5 6
47 69 5 69 47 2 1 3 8
34 1 68 56 48 35 7 2 9
1 2 34 35 6 45 8 9 7
5 69 69 7 1 8 2 4 3
237 8 34 39 2 49 5 6 1
6 4 2 8 9 1 3 7 5
8 3 7 2 . . . . .
1245689 . . . . . . . .
```

### 22 cells

Escape r1c1=3.

- Omit 2 → orange 2×6 at r1c3 and r4c1, 0×2. Red 2@r1c5 and 2@r3c1.
- Omit 6 → orange 2×2 at r1c2 and r5c1, 0×6. Red 6@r1c5 and 6@r3c1.
- Remove r1c1<>26, r1c5<>3, r3c1<>3.

```text
62 25 56 .. .. .. .. .. ..
.. .. 19 91 .. .. .. .. ..
.. 41 94 15 .. 59 .. .. ..
86 12 .. 58 21 65 .. .. ..
29 .. 61 .. 12 96 .. .. ..
98 54 45 89 .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
236 25 56 7 236 4 1 8 9
7 8 19 19 3 2 4 6 5
236 14 49 15 8 59 2 3 7
68 12 3 58 12 56 7 9 4
29 7 16 4 12 69 3 5 8
89 45 45 89 7 3 6 1 2
1 9 2 3 5 7 8 4 6
4 3 . . . . . . .
1345789 . . . . . . . .
```

### 23 cells

Escape r1c1=8.

- Omit 7 → orange 2×9 at r1c2 and r6c1, 0×7. Red 7@r1c6 and 7@r3c1.
- Omit 9 → orange 2×7 at r1c4 and r2c1, 0×9. Red 9@r1c6 and 9@r3c1.
- Remove r1c1<>79, r1c6<>8, r3c1<>8.

```text
97 29 .. 72 .. .. .. .. ..
75 32 53 67 .. 26 .. .. ..
.. .. .. 54 43 35 .. .. ..
51 .. 35 .. .. 13 .. .. ..
.. 73 .. 25 37 52 .. .. ..
19 97 .. 46 74 61 .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
789 29 4 27 1 789 3 5 6
57 23 35 67 8 26 1 4 9
789 1 6 45 34 35 2 8 7
15 4 35 8 9 13 6 7 2
6 37 8 25 37 25 4 9 1
19 79 2 46 47 16 5 3 8
2 6 7 3 5 8 9 1 4
3 8 1 9 2 . . . .
1234568 . . . . . . . .
```

### 24 cells

Escape r1c1=4.

- Omit 1 → orange 2×5 at r1c3 and r5c1, 0×1. Red 1@r1c2 and 1@r8c1.
- Omit 5 → orange 2×1 at r1c5 and r6c1, 0×5. Red 5@r1c2 and 5@r8c1.
- Remove r1c1<>15, r1c2<>4, r8c1<>4.

```text
51 .. 75 .. 17 .. .. .. ..
.. 13 .. 25 32 51 .. .. ..
.. 37 .. 84 78 43 .. .. ..
.. 71 67 42 26 14 .. .. ..
95 .. 56 .. 63 39 .. .. ..
19 .. .. 58 81 95 .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
145 145 57 9 17 6 2 3 8
6 13 8 25 23 15 4 9 7
2 37 9 48 78 34 6 5 1
3 17 67 24 26 14 9 8 5
59 8 56 7 36 39 1 2 4
19 2 4 58 18 59 3 7 6
7 6 1 3 5 2 8 4 9
145 9 2 1 . . . . .
2346789 . . . . . . . .
```

### 25 cells

Escape r1c1=5.

- Omit 3 → orange 2×6 at r1c2 and r6c1, 0×3. Red 3@r1c6 and 3@r2c1.
- Omit 6 → orange 2×3 at r1c4 and r3c1, 0×6. Red 6@r1c6 and 6@r2c1.
- Remove r1c1<>36, r1c6<>5, r2c1<>5.

```text
63 16 .. 31 .. .. .. .. ..
.. 29 92 87 78 .. .. .. ..
37 .. 71 .. 12 23 .. .. ..
.. 31 19 73 27 92 .. .. ..
78 62 27 .. 86 .. .. .. ..
86 93 .. 18 61 39 .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
356 16 4 13 9 356 2 7 8
356 29 29 78 78 4 3 5 1
37 8 17 5 12 23 4 6 9
4 13 19 37 27 29 6 8 5
78 26 27 4 68 5 1 9 3
68 39 5 18 16 39 7 2 4
1 4 6 9 5 7 8 3 2
2 5 3 . . . . . .
1245789 . . . . . . . .
```
