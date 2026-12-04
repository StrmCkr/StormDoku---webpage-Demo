# Double Guardian in three bands and three stacks

**10 cells is the minimum** for the single-escape Double Guardian with a connected trade that needs three bands in both orientations. This catalogue gives independently verified pencilmark fixtures at every size from **10 through 30**. Each trade uses all three row bands and all three column stacks. Transposition exchanges those two footprints.

## Lower bound

Build a graph with the three occupied bands and the three occupied stacks as its six vertices. Each occupied box gives one edge between its band and stack. A row implication stays in one band and a column implication stays in one stack, so a connected trade gives a connected footprint graph. The candidate implication check connects all trade cells after the escape is deleted. The escape itself has a row link to another trade cell because its two distinct values belong to the same row digit set in both fillings. Thus including it also gives a connected footprint. If box implications are included, they stay inside a single footprint edge and cannot connect separate components.

Connecting six vertices takes at least five edges, so at least five boxes are occupied. Each occupied box needs at least two changed cells. With just one cell in the box, the A/B digit-set equality would force its value to stay the same. Hence there are at least **10 changed cells**, counting the escape cell as part of the switch.

The 10-cell diagram uses boxes b1, b4, b5, b8 and b9, forming one path through the six vertices. The trade swaps 1 and 2. Its row and column implications form a bidirectional cycle around the ten trade cells, and deleting r4c1 leaves a bidirectional path. Both orange branches use r4c4 and r1c1, with a different retained digit in each branch. This attains the bound using just two trade digits.

## Search and verification

Run `node docs/double-guardian-batch.cjs` from the checkout. The added search samples 24,000 starting grids with a fixed seed and a 4,000-node cap per generated Sudoku filling. It chooses a two-digit swap of up to 12 cells to reserve a compatible escape, then freezes 25–65 cells while sampling the second filling. The escape-rooted trade must touch all three bands and all three stacks. The run found 23,406 eligible starting grids. Fifty-nine second-filling samples hit the cap. The batch retained one diagram per size 10–30. The catalogue uses the separately constructed two-digit 10-cell example so the lower-bound witness is easy to inspect. The sampling does not establish the minimum. The footprint proof and the 10-cell witness do.

Verification checks the A/B digit sets of every affected row, column and box, both implications after deleting the escape, absence of the escape digit from trade peers, both orange counts and both singleton red seats. A separate completion check verified one completion per pencilmark state and rejected each of the four listed removed candidates when forced. These checks also passed after transposition. All fixtures have zero givens.

## Copyable diagrams

Each entry gives two grids. In the first, a two-digit token gives **A then B** and `..` means outside the trade. The second gives the exact pencilmarks. Expand `.` there to `123456789`. Singleton pencilmarks remain marks. Transpose the grids and every listed coordinate for the alternate layout.

### 10 cells

Escape r4c1=3.

- Omit 1 → orange 2×2 at r4c4 and r1c1, 0×1. Red 1@r4c8 and 1@r9c1.
- Omit 2 → orange 2×1 at r4c4 and r1c1, 0×2. Red 2@r4c8 and 2@r9c1.
- Remove r4c1<>12, r4c8<>3, r9c1<>3.

```text
12 21 .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
21 .. .. 12 .. .. .. .. ..
.. 12 .. .. 21 .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. 21 .. .. 12 .. ..
.. .. .. .. 12 .. 21 .. ..
.. .. .. .. .. .. .. .. ..
```

```text
12 12 3 7 8 9 6 5 4
4 6 7 3 5 2 8 1 9
5 8 9 4 6 1 3 7 2
123 4 5 12 9 8 7 123 6
6 12 8 5 12 7 9 4 3
7 9 2 6 4 3 5 8 1
8 3 4 12 . . 12 . .
3456789 . . . 12 . 12 . .
123 . . . . . . . .
```

### 11 cells

Escape r1c1=8.

- Omit 7 → orange 2×9 at r1c4 and r8c1, 0×7. Red 7@r1c3 and 7@r9c1.
- Omit 9 → orange 2×7 at r1c4 and r3c1, 0×9. Red 9@r1c3 and 9@r9c1.
- Remove r1c1<>79, r1c3<>8, r9c1<>8.

```text
79 .. .. 97 .. .. .. .. ..
.. 95 .. .. .. .. .. .. 59
57 .. .. 79 .. .. .. .. 95
.. .. .. .. .. .. .. .. ..
25 52 .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
92 29 .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
789 1 789 79 5 6 2 3 4
3 59 2 1 4 8 6 7 59
57 4 6 79 2 3 1 8 59
1 6 3 4 7 5 8 9 2
25 25 8 3 9 1 7 4 6
4 7 9 8 6 2 3 5 1
6 3 1 5 8 4 9 2 7
29 29 4 . . . . . .
789 . . . . . . . .
```

### 12 cells

Escape r1c1=9.

- Omit 3 → orange 2×7 at r1c3 and r4c1, 0×3. Red 3@r1c7 and 3@r3c1.
- Omit 7 → orange 2×3 at r1c3 and r9c1, 0×7. Red 7@r1c7 and 7@r3c1.
- Remove r1c1<>37, r1c7<>9, r3c1<>9.

```text
73 .. 37 .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
47 .. 78 .. .. 84 .. .. ..
.. .. .. .. .. .. .. .. ..
84 .. .. .. .. 48 .. .. ..
.. .. .. .. .. .. .. .. ..
58 .. 83 .. .. .. .. .. 35
35 .. .. .. .. .. .. .. 53
```

```text
379 4 37 6 8 1 379 5 2
1 8 2 7 5 9 3 6 4
379 5 6 3 4 2 1 9 8
47 3 78 5 6 48 9 2 1
2 6 5 1 9 3 4 8 7
48 1 9 2 7 48 5 3 6
6 2 . . . . . . .
58 . 38 . . . . . 35
35 . . . . . . . 35
```

### 13 cells

Escape r1c1=2.

- Omit 3 → orange 2×8 at r1c2 and r6c1, 0×3. Red 3@r1c5 and 3@r3c1.
- Omit 8 → orange 2×3 at r1c2 and r5c1, 0×8. Red 8@r1c5 and 8@r3c1.
- Remove r1c1<>38, r1c5<>2, r3c1<>2.

```text
83 38 .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
36 63 .. .. .. .. .. .. ..
78 87 .. .. .. .. .. .. ..
.. .. .. .. .. 64 .. 46 ..
.. 76 .. .. .. 47 .. 64 ..
67 .. .. .. .. 76 .. .. ..
```

```text
238 38 6 4 238 1 7 5 9
4 5 1 7 9 2 6 3 8
238 9 7 5 6 3 2 1 4
9 1 2 3 4 5 8 7 6
36 36 4 2 7 8 1 9 5
78 78 5 6 1 9 4 2 3
1 2 3 . . 46 . 46 .
1245679 67 . . . 47 . 46 .
67 . . . . 67 . . .
```

### 14 cells

Escape r1c1=5.

- Omit 2 → orange 2×8 at r1c3 and r5c1, 0×2. Red 2@r1c9 and 2@r7c1.
- Omit 8 → orange 2×2 at r1c3 and r4c1, 0×8. Red 8@r1c9 and 8@r7c1.
- Remove r1c1<>28, r1c9<>5, r7c1<>5.

```text
82 .. 28 .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
24 .. 52 .. 48 85 .. .. ..
48 .. 81 .. .. .. .. .. 14
.. .. 15 .. 54 .. .. .. 41
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. 85 58 .. .. ..
```

```text
258 1 28 7 3 9 4 6 258
3 4 7 8 1 6 5 9 2
6 8 9 5 2 4 7 1 3
24 3 25 1 48 58 6 7 9
48 6 18 3 9 7 2 5 14
7 9 15 6 45 2 3 8 14
258 5 3 2 . . . . .
1345679 . . . . . . . .
1345679 . . . 58 58 . . .
```

### 15 cells

Escape r1c1=6.

- Omit 2 → orange 2×4 at r1c2 and r4c1, 0×2. Red 2@r1c4 and 2@r2c1.
- Omit 4 → orange 2×2 at r1c2 and r6c1, 0×4. Red 4@r1c4 and 4@r2c1.
- Remove r1c1<>24, r1c4<>6, r2c1<>6.

```text
24 42 .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
49 .. 74 .. 97 .. .. .. ..
.. 21 .. .. 19 .. .. .. 92
12 .. 97 .. 71 .. .. .. 29
.. .. .. .. .. .. .. .. ..
91 14 49 .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
246 24 1 246 3 7 8 9 5
246 8 3 5 4 9 6 1 7
7 9 5 1 6 8 2 4 3
49 3 47 6 79 2 1 5 8
8 12 6 3 19 5 4 7 29
12 5 79 8 17 4 3 6 29
3 6 2 . . . . . .
19 14 49 . . . . . .
1356789 . . . . . . . .
```

### 16 cells

Escape r1c1=4.

- Omit 8 → orange 2×9 at r1c3 and r9c1, 0×8. Red 8@r1c6 and 8@r3c1.
- Omit 9 → orange 2×8 at r1c3 and r5c1, 0×9. Red 9@r1c6 and 9@r3c1.
- Remove r1c1<>89, r1c6<>4, r3c1<>4.

```text
89 .. 98 .. .. .. .. .. ..
.. .. .. 97 79 .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. 85 .. 58 .. ..
78 .. 85 .. 57 .. .. .. ..
57 .. .. 78 .. .. 85 .. ..
.. .. .. 89 98 .. .. .. ..
.. .. .. .. .. .. .. .. ..
95 .. 59 .. .. .. .. .. ..
```

```text
489 5 89 2 1 489 3 6 7
2 3 6 79 79 4 1 5 8
489 1 7 5 3 6 2 4 9
1 4 2 3 58 9 58 7 6
78 9 58 6 57 1 4 2 3
57 6 3 78 4 2 58 9 1
3 . . 89 89 . . . .
1234567 . . . . . . . .
59 . 59 . . . . . .
```

### 17 cells

Escape r1c1=3.

- Omit 1 → orange 2×4 at r1c2 and r5c1, 0×1. Red 1@r1c4 and 1@r8c1.
- Omit 4 → orange 2×1 at r1c9 and r2c1, 0×4. Red 4@r1c4 and 4@r8c1.
- Remove r1c1<>14, r1c4<>3, r8c1<>3.

```text
41 94 .. .. .. .. .. .. 19
15 .. .. .. .. .. .. .. 51
.. .. 59 .. .. .. 95 .. ..
.. .. .. .. .. 74 49 .. 97
54 .. .. .. .. 47 .. .. 75
.. 45 .. .. .. .. 54 .. ..
.. .. .. .. .. .. .. .. ..
.. 59 95 .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
134 49 2 134 6 5 7 8 19
15 7 4 8 3 9 2 6 15
6 8 59 2 7 1 59 4 3
2 3 6 5 8 47 49 1 79
45 1 8 3 9 47 6 2 57
9 45 7 1 2 6 45 3 8
7 2 1 9 4 3 . . .
134 59 59 . . . . . .
2356789 . . . . . . . .
```

### 18 cells

Escape r1c1=2.

- Omit 3 → orange 2×4 at r1c3 and r6c1, 0×3. Red 3@r1c2 and 3@r9c1.
- Omit 4 → orange 2×3 at r1c6 and r3c1, 0×4. Red 4@r1c2 and 4@r9c1.
- Remove r1c1<>34, r1c2<>2, r9c1<>2.

```text
34 .. 48 .. .. 53 .. 85 ..
.. 81 .. .. .. .. .. .. 18
63 76 17 .. .. 35 .. 51 ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
46 67 74 .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. 18 81
.. 18 81 .. .. .. .. .. ..
```

```text
234 234 48 1 9 35 6 58 7
5 18 9 4 6 7 2 3 18
36 67 17 2 8 35 4 15 9
1 5 2 7 3 9 8 6 4
8 9 3 6 4 2 1 7 5
46 67 47 5 1 8 9 2 3
7 4 5 8 2 1 3 9 6
9 2 6 3 7 . . 18 18
234 18 18 . . . . . .
```

### 19 cells

Escape r1c1=1.

- Omit 2 → orange 2×5 at r1c7 and r3c1, 0×2. Red 2@r1c3 and 2@r4c1.
- Omit 5 → orange 2×2 at r1c7 and r2c1, 0×5. Red 5@r1c3 and 5@r4c1.
- Remove r1c1<>25, r1c3<>1, r4c1<>1.

```text
52 .. .. .. .. .. 25 .. ..
24 43 36 .. .. 65 72 .. 57
65 .. .. .. .. 56 .. .. ..
.. .. .. .. .. .. 67 .. 76
.. .. .. .. .. .. .. .. ..
46 34 63 .. .. .. 51 .. 15
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. 16 .. 61
.. .. .. .. .. .. .. .. ..
```

```text
125 7 125 3 4 9 25 6 8
24 34 36 1 8 56 27 9 57
56 8 9 2 7 56 3 1 4
125 9 1 4 3 8 67 2 67
7 2 8 5 6 1 4 3 9
46 34 36 9 2 7 15 8 15
9 1 7 6 5 2 . . .
1346789 . . . . . 16 . 16
1346789 . . . . . . . .
```

### 20 cells

Escape r1c1=3.

- Omit 6 → orange 2×9 at r1c2 and r9c1, 0×6. Red 6@r1c6 and 6@r3c1.
- Omit 9 → orange 2×6 at r1c2 and r6c1, 0×9. Red 9@r1c6 and 9@r3c1.
- Remove r1c1<>69, r1c6<>3, r3c1<>3.

```text
96 69 .. 14 41 .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
28 .. 13 .. .. 85 .. 51 32
.. .. 31 .. 13 .. .. .. ..
62 86 .. 41 34 58 .. 15 23
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
89 98 .. .. .. .. .. .. ..
```

```text
369 69 5 14 14 369 2 7 8
4 1 7 6 8 2 5 3 9
369 2 8 5 7 3 1 4 6
28 4 13 7 9 58 6 15 23
5 7 13 2 13 6 8 9 4
26 68 9 14 34 58 7 15 23
1 3 4 8 2 . . . .
1234578 . . . . . . . .
89 89 . . . . . . .
```

### 21 cells

Escape r1c1=3.

- Omit 5 → orange 2×8 at r1c6 and r3c1, 0×5. Red 5@r1c7 and 5@r2c1.
- Omit 8 → orange 2×5 at r1c4 and r3c1, 0×8. Red 8@r1c7 and 8@r2c1.
- Remove r1c1<>58, r1c7<>3, r2c1<>3.

```text
58 .. .. 45 .. 84 .. .. ..
.. .. .. .. .. .. .. .. ..
85 .. .. 52 28 .. 61 .. 16
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. 46 .. 64
.. .. .. .. .. .. .. .. ..
.. .. 48 .. 85 .. 14 .. 51
.. .. 83 24 52 48 .. .. 35
.. .. 34 .. .. .. .. .. 43
```

```text
358 1 6 45 9 48 358 2 7
358 2 9 6 7 1 3 4 8
58 4 7 25 28 3 16 9 16
4 3 1 8 6 9 7 5 2
9 8 2 7 3 5 46 1 46
6 . . . . . . . .
1234679 . 48 . 58 . 14 . 15
1234679 . 38 24 25 48 . . 35
1234679 . 34 . . . . . 34
```

### 22 cells

Escape r1c1=8.

- Omit 2 → orange 2×6 at r1c2 and r9c1, 0×2. Red 2@r1c5 and 2@r3c1.
- Omit 6 → orange 2×2 at r1c3 and r7c1, 0×6. Red 6@r1c5 and 6@r3c1.
- Remove r1c1<>26, r1c5<>8, r3c1<>8.

```text
62 76 27 .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. 32 23 .. .. ..
.. .. .. .. .. .. 24 .. 42
21 67 .. 14 73 36 42 .. ..
13 .. 72 41 .. .. .. 37 24
36 .. .. .. 27 62 .. 73 ..
```

```text
268 67 27 3 268 4 1 9 5
5 1 4 9 8 7 3 2 6
268 9 3 2 1 5 7 4 8
7 . . . . . . . .
1345789 . . . 23 23 . . .
1345789 . . . . . 24 . 24
12 67 . 14 37 36 24 . .
13 . 27 14 . . . 37 24
36 . . . 27 26 . 37 .
```

### 23 cells

Escape r1c1=8.

- Omit 5 → orange 2×6 at r1c3 and r4c1, 0×5. Red 5@r1c6 and 5@r3c1.
- Omit 6 → orange 2×5 at r1c2 and r6c1, 0×6. Red 6@r1c6 and 6@r3c1.
- Remove r1c1<>56, r1c6<>8, r3c1<>8.

```text
65 57 76 41 14 .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
26 .. 89 .. 48 74 67 .. 92
.. .. 68 .. 81 .. 16 .. ..
52 95 .. .. .. 17 71 .. 29
.. .. .. .. .. .. .. .. ..
.. 79 97 .. .. .. .. .. ..
.. .. .. 14 .. 41 .. .. ..
```

```text
568 57 67 14 14 568 2 9 3
9 2 1 3 5 8 4 6 7
568 4 3 7 9 2 5 1 8
26 1 89 5 48 47 67 3 29
7 3 68 2 18 9 16 4 5
25 59 4 6 3 17 17 8 29
1 6 2 . . . . . .
1234789 79 79 . . . . . .
1234789 . . 14 . 14 . . .
```

### 24 cells

Escape r1c1=9.

- Omit 2 → orange 2×6 at r1c2 and r6c1, 0×2. Red 2@r1c4 and 2@r7c1.
- Omit 6 → orange 2×2 at r1c3 and r5c1, 0×6. Red 6@r1c4 and 6@r7c1.
- Remove r1c1<>26, r1c4<>9, r7c1<>9.

```text
62 56 25 .. .. .. .. .. ..
.. 43 34 .. .. .. .. .. ..
71 17 .. .. .. .. .. .. ..
.. .. 78 87 .. 64 .. 46 ..
27 34 82 73 .. 46 .. 68 ..
16 61 43 38 .. .. .. 84 ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. 75 57 .. .. .. .. .. ..
```

```text
269 56 25 269 3 1 4 7 8
8 34 34 2 7 5 6 9 1
17 17 6 4 9 8 3 2 5
5 9 78 78 1 46 2 46 3
27 34 28 37 5 46 1 68 9
16 16 34 38 2 9 5 48 7
269 2 1 5 8 7 9 3 4
3 . . . . . . . .
1345789 57 57 . . . . . .
```

### 25 cells

Escape r1c1=1.

- Omit 5 → orange 2×9 at r1c9 and r2c1, 0×5. Red 5@r1c3 and 5@r4c1.
- Omit 9 → orange 2×5 at r1c2 and r7c1, 0×9. Red 9@r1c3 and 9@r4c1.
- Remove r1c1<>59, r1c3<>1, r4c1<>1.

```text
95 57 .. .. 78 .. .. .. 89
69 .. 74 45 .. .. .. 57 96
36 43 .. 54 87 .. .. 75 68
.. 75 57 .. .. .. .. .. ..
.. 34 .. .. .. 73 47 .. ..
43 .. .. .. .. 37 74 .. ..
54 .. 45 .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
159 57 159 6 78 2 3 4 89
69 8 47 45 3 1 2 57 69
36 34 2 45 78 9 1 57 68
159 57 57 2 1 4 6 8 3
2 34 1 8 6 37 47 9 5
34 6 8 9 5 37 47 1 2
45 1 45 3 2 8 9 6 7
7 . . . . . . . .
1234678 . . . . . . . .
```

### 26 cells

Escape r1c1=8.

- Omit 6 → orange 2×7 at r1c9 and r2c1, 0×6. Red 6@r1c3 and 6@r7c1.
- Omit 7 → orange 2×6 at r1c7 and r6c1, 0×7. Red 7@r1c3 and 7@r7c1.
- Remove r1c1<>67, r1c3<>8, r7c1<>8.

```text
67 .. .. .. 13 94 46 31 79
79 .. .. .. 41 .. 17 .. 94
91 16 .. .. .. 39 .. 63 ..
.. .. .. .. .. .. 64 46 ..
.. .. .. .. 35 53 71 .. 17
16 61 .. .. .. .. .. .. ..
.. .. .. .. .. .. .. 14 41
.. .. .. .. 54 45 .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
678 2 678 5 13 49 46 13 79
79 3 5 8 14 6 17 2 49
19 16 4 2 7 39 5 36 8
5 7 3 9 8 1 46 46 2
2 4 8 6 35 35 17 9 17
16 16 9 4 2 7 3 8 5
678 5 7 3 9 2 . 14 14
1234589 . . . 45 45 . . .
1234589 . . . . . . . .
```

### 27 cells

Escape r1c1=8.

- Omit 1 → orange 2×4 at r1c7 and r3c1, 0×1. Red 1@r1c3 and 1@r9c1.
- Omit 4 → orange 2×1 at r1c7 and r2c1, 0×4. Red 4@r1c3 and 4@r9c1.
- Remove r1c1<>14, r1c3<>8, r9c1<>8.

```text
41 .. .. 36 23 62 14 .. ..
19 96 .. .. .. .. 61 .. ..
24 .. 62 .. .. .. .. 46 ..
32 .. 23 61 .. 14 46 .. ..
.. 49 96 23 32 .. .. 64 ..
.. 64 .. .. .. 46 .. .. ..
.. .. .. 12 .. 21 .. .. ..
93 .. 39 .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
148 5 148 36 23 26 14 7 9
19 69 7 4 8 5 16 2 3
24 3 26 7 1 9 5 46 8
23 8 23 16 9 14 46 5 7
5 49 69 23 23 7 8 46 1
7 46 1 8 5 46 3 . .
2356789 . . 12 . 12 . . .
39 . 39 . . . . . .
148 . . . . . . . .
```

### 28 cells

Escape r1c1=3.

- Omit 4 → orange 2×6 at r1c4 and r3c1, 0×4. Red 4@r1c5 and 4@r4c1.
- Omit 6 → orange 2×4 at r1c9 and r3c1, 0×6. Red 6@r1c5 and 6@r4c1.
- Remove r1c1<>46, r1c5<>3, r4c1<>3.

```text
46 .. .. 69 .. .. .. .. 94
.. .. .. 17 .. 91 78 .. 89
64 .. .. .. .. 76 41 .. 17
.. .. .. 96 .. 29 .. .. 62
.. .. .. .. .. 32 13 .. 21
.. .. .. .. .. 63 34 .. 46
.. .. 73 31 .. 17 .. .. ..
.. .. 37 .. .. .. .. .. 73
.. .. .. 73 .. .. 87 .. 38
```

```text
346 7 1 69 346 8 2 5 49
2 4 5 17 3 19 78 6 89
46 8 9 2 5 67 14 3 17
346 3 8 69 1 29 5 7 26
7 5 6 4 8 23 13 9 12
1 9 2 5 7 36 34 8 46
8 2 37 13 6 17 . . .
1235789 . 37 . . . . . 37
1235789 . . 37 . . 78 . 38
```

### 29 cells

Escape r1c1=6.

- Omit 4 → orange 2×7 at r1c8 and r2c1, 0×4. Red 4@r1c2 and 4@r9c1.
- Omit 7 → orange 2×4 at r1c5 and r8c1, 0×7. Red 7@r1c2 and 7@r9c1.
- Remove r1c1<>47, r1c2<>6, r9c1<>6.

```text
74 .. 98 .. 49 .. .. 17 81
57 45 .. .. .. .. .. .. 74
89 .. .. .. 94 .. 48 .. ..
.. .. .. .. 75 .. .. .. 57
.. 58 .. .. .. .. 84 .. 45
25 82 .. .. 57 .. .. 79 98
92 .. .. .. .. .. .. .. 29
48 .. 89 .. .. .. .. 94 ..
.. 24 .. .. .. .. .. 41 12
```

```text
467 467 89 3 49 5 2 17 18
57 45 2 6 1 8 9 3 47
89 1 3 7 49 2 48 5 6
3 9 4 8 57 6 1 2 57
1 58 7 2 3 9 48 6 45
25 28 6 1 57 4 3 79 89
29 3 1 4 6 7 5 8 29
48 6 89 . . . . 49 .
467 24 . . . . . 14 12
```

### 30 cells

Escape r1c1=7.

- Omit 3 → orange 2×9 at r1c4 and r8c1, 0×3. Red 3@r1c5 and 3@r6c1.
- Omit 9 → orange 2×3 at r1c2 and r8c1, 0×9. Red 9@r1c5 and 9@r6c1.
- Remove r1c1<>39, r1c5<>7, r6c1<>7.

```text
39 83 .. 94 .. .. .. 48 ..
.. 25 94 .. 52 49 .. .. ..
42 58 .. .. 26 65 .. 84 ..
25 .. 59 62 .. 96 .. .. ..
84 .. 48 29 .. .. .. 92 ..
.. 92 .. .. .. .. .. 29 ..
58 .. 85 .. .. .. .. .. ..
93 39 .. 46 65 54 .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
379 38 6 49 379 1 2 48 5
1 25 49 8 25 49 3 6 7
24 58 3 7 26 56 1 48 9
25 1 59 26 4 69 7 3 8
48 6 48 29 7 3 5 29 1
379 29 7 5 1 8 4 29 .
58 . 58 . . . . . .
39 39 . 46 56 45 . . .
1245678 . . . . . . . .
```
