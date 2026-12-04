# Strmckr’s Double Guardian

The [follow-up catalogue](DOUBLE-GUARDIAN-FOLLOW-UP.md) attains both across-band bounds and fills every three-band size from 31 through 79. This page records the original batch.

The [three-band and three-stack catalogue](DOUBLE-GUARDIAN-THREE-BANDS.md) covers sizes 10 through 30 and proves the transposition-invariant minimum of 10.

The [two-band and two-stack catalogue](DOUBLE-GUARDIAN-TWO-BANDS.md) covers sizes 6 through 25 and proves the transposition-invariant minimum of six.

The [single-band catalogue](DOUBLE-GUARDIAN-ONE-BAND.md) covers size 4 and sizes 6 through 16, and proves that a single-band trade of this form cannot stay in one band after transposition.

## Original min–max count

Assume classic Sudoku, sound pencilmarks and a unique completion. If two fillings of the same candidate footprint use identical digit sets in every affected row, column and box, either filling could replace the other in a completion.

In the original rectangle the anchor mini-line uses all trade digits. If the open mini-line also uses them all, exchanging the two mini-lines preserves each affected house. All exchanged candidates exist. The open mini-line must therefore omit at least one trade digit. That digit still occurs in both the open row and the open box. The remaining intersection has no candidate for it, so these are separate red seats. The open-row seat lies in one of the other two boxes in the band and supplies that box’s only copy. The other box needs a copy outside the open row. This makes the orange minimum and maximum both one. For the four-cell fixture the alternatives are one orange 4 and two red 4s, or one orange 5 and two red 5s. The red seats coincide across branches and keep only the branch digits. The six-cell example has a third branch.

For the four- to seven-digit extensions the two trade rows occupy the same band. Exchanging the selected columns between those rows preserves the boxes. For *n* trade columns, an omitted digit needs *n* copies in those columns. The anchor row supplies one and the open row supplies zero within those columns. The remaining rows must supply *n−1* copies, at most one per row. In the four-digit fixture, the two orange rows have capacity two and the one outside supported seat must therefore be red. With that seat used, orange has minimum and maximum two. In the five- to seven-digit fixtures each surviving branch has exactly *n−1* supporting rows, one of which has the single red candidate. All other supporting rows each supply one orange copy, giving exactly *n−2* in orange. The open row also needs the omitted digit outside the selected columns. If an orange row has several marks for the digit, only one is used, and the chosen seats must also cover the columns.

## Trade with a single escape cell

Let *a* and *b* be the two trade values at the escape, and *x* the third candidate. Every other trade cell has exactly its two A/B candidates. For orientation A, draw an arrow from a cell taking its A value to any row or column trade peer whose B value is that same digit. This forces the peer to take A. The B graph reverses those arrows. With the escape vertex deleted, the verifier starts at one remaining cell and reaches all other cells in each graph. Together these checks give strong connectivity, so a choice of either orientation at any remaining cell forces that orientation everywhere. Each affected row, column and box independently passes the same-digit-set test for the two complete trade fillings.

If the escape takes *a* or *b*, the matching orientation is mandatory because the other orientation already uses that digit at a trade peer. This creates a switchable trade, so the escape takes *x*. No trade peer in its row, column or box uses *x* in either filling. The orientation with *a* removed at the escape leaves exactly one *b* in its row and one *b* in its column. The two orange marks are therefore **2×b and 0×a**. The row and column need two separate outside *a* seats. In the other orientation orange gives **2×a and 0×b**, and the outside seats take *b*. If the two singleton red seats are shared by the branches, remove *x* from both. Also remove *a* and *b* from the escape.

Adding candidate 3 at r1c3 in the 30-cell fixture leaves one completion but breaks the singleton row-seat certificate for the omitted-3 branch. The branch can no longer force r1c2 by this count alone. Where the larger fixtures had a spare outside row seat, the verification also injected a decoy in that row and checked that the original and decoy seats became alternatives. For all larger fixtures and the seed, independently forcing each listed elimination gave zero completions, including after transposition. The proof itself uses the pencilmarks and the uniqueness premise.

## Bounds and batch results

A 26-cell trade in one band has exactly one unchanged cell. Each full column permutes the three rows by a clockwise or counterclockwise 3-cycle. Each digit other than the unchanged cell’s digit also follows one of those two directions across the rows. Let *k* be the number of clockwise digits. In every stack each contributes one clockwise move because it appears once in that stack’s band box. In the exceptional stack the unchanged digit contributes zero and the exceptional column contributes one clockwise move by transposition. The other columns contribute multiples of three, giving *k* ≡ 1 mod 3. In either regular stack all columns are full and the exceptional digit contributes zero or one clockwise move, giving *k* ≡ 0 or 2 mod 3. This is impossible. At 27 cells the escape row has no outside red seat. The 25-cell fixture attains the single-band ceiling for this form.

The elementary bounds are 53 for two bands, because the escape row needs an outside seat, and 79 for three bands, because the two red seats in the escape row and column are distinct. The single-band modulo argument supplies no across-band ceiling.

Run `node docs/double-guardian-batch.cjs` from the checkout. The companion uses a fixed random seed and 4,800 trials per band count. Each trial generates two Sudoku fillings with a 4,000-node cap per filling, freezes the two chosen guardian seats and the original escape-digit peers when generating B, and takes one escape-rooted row/column component. Two-band trials freeze the last band. The first 2,400 three-band trials freeze only the required individual seats, and the remaining 2,400 freeze 15–45 total. All sizes of at least 31 are eligible. Each run tries eligible components until it has one fixture for a size. It tries both remaining orientations for the escaped state, and checks uniqueness after adding outside singleton pencilmarks as needed.

| Bands | Components ≥31 | Passed implication and trade checks | Fixture attempts | Verified sizes |
|---|---:|---:|---:|---|
| 2 | 4704 | 4626 | 579 | 31–50 |
| 3 | 3221 | 3184 | 2870 | 31, 33, 34, 36, 39, 43, 44, 45, 49, 69 |

The 30-cell seed is separate. Twenty three-band B solves hit their cap. The two-band search sampled through size 51 and the three-band search through size 77. The missing fixture sizes are search gaps. The 69-cell fixture certifies the same pencilmark proof across three bands.

## Catalogue and diagram key

The first grid in each entry gives **A then B** as a two-digit token at every trade cell. `..` is outside. The second grid gives the exact pencilmarks, with `.` expanding to `123456789`. Every grid has zero givens, including those with singleton pencilmarks. Transpose both grids and all coordinates for the transposed certificate. The early trade diagrams show one representative switch. The original proof applies to every compatible switch.

The completion check is independent and stops at two successful completions. A **≥2** example illustrates the count under a uniqueness premise, while a **1** supplies a unique pencilmark state. The 18-cell Examples entry has multiple pencilmark completions. The regression script also reaches a separate 18-cell certificate from these standalone uniquely solvable givens in six ordinary deductions.

```text
000256009000013000000078000302604057060527318750139246204361875671895423035742691
```

The early and 17–29 examples come from StormDoku’s Examples picker, with the six-cell fixture from the regression script. The finder is in `src/uniqueness-core.js` and the Eureka formatter in `src/app-uniqueness-search.js`. The formatter prints an escape assignment where the catalogue lists the two candidate removals. The historical count is reconstructed from the brief and app implementation.

### 4 cells · 2 trade digits

Completions **≥2**.

Orange region b4 b5 (r5c1 r5c2 r5c3 r5c4 r5c5 r5c6 r6c1 r6c2 r6c3 r6c4 r6c5 r6c6).

- Omit 4 → orange 1×4. Red 4@r4c4 4@r6c8.
- Omit 5 → orange 1×5. Red 5@r4c4 5@r6c8.
- Remove r4c4<>6, r6c8<>1.

```text
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. 45 54 ..
.. .. .. .. .. .. 54 45 ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
12369 12369 2369 1234569 1234569 1234569 78 78 12369
45 45 236789 1236789 1236789 1236789 12369 12369 12369
1236789 1236789 236789 123789 123789 123789 45 45 12369
1236789 236789 1236789 456 236789 236789 23456789 23456789 236789
23456789 23456789 23456789 . . . 1236789 1236789 1236789
23456789 23456789 23456789 . . . 1236789 145 1236789
. . 23456789 . . . 1236789 1236789 1236789
. . 23456789 . . . 1236789 1236789 45
. . 23456789 . . . 1236789 1236789 45
```

### 6 cells · 3 trade digits

Completions **≥2**.

Orange region b4 b5 (r5c1 r5c2 r5c3 r5c4 r5c5 r5c6 r6c1 r6c2 r6c3 r6c4 r6c5 r6c6).

- Omit 4 → orange 1×4. Red 4@r4c4 4@r6c8.
- Omit 5 → orange 1×5. Red 5@r4c4 5@r6c8.
- Omit 6 → orange 1×6. Red 6@r4c4 6@r6c8.
- Remove r4c4<>7, r6c8<>1.

```text
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. 45 56 64
.. .. .. .. .. .. 54 65 46
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
. . . . . . . . .
. . . . . . . . .
. . . . . . 456 456 456
123789 123789 123789 4567 123789 123789 . . .
. . . . . . 123789 123789 123789
. . . . . . 123789 1456 123789
. . . . . . . . .
. . . . . . . . .
. . . . . . . . .
```

### 8 cells · 4 trade digits

Completions **≥2**.

Orange region r4 r7 (r4c1 r4c2 r4c4 r4c7 r7c1 r7c2 r7c4 r7c7). Trade columns c1 c2 c4 c7.

- Omit 1 → orange 2×1. Red 1@r2c5 1@r3c1.
- Omit 2 → orange 2×2. Red 2@r2c5 2@r3c1.
- Omit 3 → orange 2×3. Red 3@r2c5 3@r3c1.
- Omit 4 → orange 2×4. Red 4@r2c5 4@r3c1.
- Remove r2c5<>5, r3c1<>6.

```text
13 24 .. 31 .. .. 42 .. ..
31 42 .. 13 .. .. 24 .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
1234 1234 . 1234 . . 1234 . .
. . 56789 . 12345 56789 . 56789 56789
12346 56789 . 56789 . . 56789 . .
. . . . . . . . .
56789 56789 . 56789 . . 56789 . .
56789 56789 . 56789 . . 56789 . .
. . . . . . . . .
56789 56789 . 56789 . . 56789 . .
56789 56789 . 56789 . . 56789 . .
```

### 10 cells · 5 trade digits

Completions **≥2** (verified by transposition).

Orange region varies by digit. Trade columns c1 c2 c4 c5 c7.

- Omit 1 → orange 3×1 in r3 r5 r9 within the trade columns. Red 1@r2c8 1@r6c1.
- Omit 2 → orange 3×2 in r3 r4 r5 within the trade columns. Red 2@r2c8 2@r6c1.
- Omit 3 → orange 3×3 in r7 r8 r9 within the trade columns. Red 3@r2c8 3@r6c1.
- Omit 5 → orange 3×5 in r3 r7 r8 within the trade columns. Red 5@r2c8 5@r6c1.
- Remove r2c8<>9, r6c1<>49.

```text
13 24 .. 35 41 .. 52 .. ..
31 42 .. 53 14 .. 25 .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
12345 12345 . 12345 12345 . 12345 . .
. . 6789 . . 6789 . 12359 6789
1256789 1256789 . 1256789 1256789 . 1256789 . .
246789 246789 . 246789 246789 . 246789 . .
1246789 1246789 . 1246789 1246789 . 1246789 . .
123459 46789 . 46789 46789 . 46789 . .
356789 356789 . 356789 356789 . 356789 . .
356789 356789 . 356789 356789 . 356789 . .
136789 136789 . 136789 136789 . 136789 . .
```

### 12 cells · 6 trade digits

Completions **≥2**.

Orange region varies by digit. Trade columns c1 c2 c4 c5 c7 c8.

- Omit 2 → orange 4×2 in r4 r7 r8 r9 within the trade columns. Red 2@r2c6 2@r3c2.
- Omit 4 → orange 4×4 in r4 r5 r7 r8 within the trade columns. Red 4@r2c6 4@r3c2.
- Omit 6 → orange 4×6 in r5 r7 r8 r9 within the trade columns. Red 6@r2c6 6@r3c2.
- Remove r2c6<>8, r3c2<>1358.

```text
13 24 .. 35 46 .. 51 62 ..
31 42 .. 53 64 .. 15 26 ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
123456 123456 . 123456 123456 . 123456 123456 .
. . 789 . . 2468 . . 789
135789 1234568 . 135789 135789 . 135789 135789 .
2345789 2345789 . 2345789 2345789 . 2345789 2345789 .
1346789 1346789 . 1346789 1346789 . 1346789 1346789 .
135789 135789 . 135789 135789 . 135789 135789 .
246789 246789 . 246789 246789 . 246789 246789 .
2456789 2456789 . 2456789 2456789 . 2456789 2456789 .
126789 126789 . 126789 126789 . 126789 126789 .
```

### 14 cells · 7 trade digits

Completions **≥2**.

Orange region varies by digit. Trade columns c1 c2 c3 c4 c5 c7 c8.

- Omit 2 → orange 5×2 in r4 r5 r6 r7 r8 within the trade columns. Red 2@r2c6 2@r3c2.
- Omit 4 → orange 5×4 in r4 r5 r6 r8 r9 within the trade columns. Red 4@r2c6 4@r3c2.
- Remove r2c6<>8, r3c2<>135679.

```text
14 25 36 47 51 .. 62 73 ..
41 52 63 74 15 .. 26 37 ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
1234567 1234567 1234567 1234567 1234567 . 1234567 1234567 .
. . . . . 248 . . 89
1356789 12345679 1356789 1356789 1356789 . 1356789 1356789 .
1234789 1234789 1234789 1234789 1234789 . 1234789 1234789 .
2345689 2345689 2345689 2345689 2345689 . 2345689 2345689 .
2346789 2346789 2346789 2346789 2346789 . 2346789 2346789 .
1235789 1235789 1235789 1235789 1235789 . 1235789 1235789 .
1245689 1245689 1245689 1245689 1245689 . 1245689 1245689 .
1456789 1456789 1456789 1456789 1456789 . 1456789 1456789 .
```

### 17 cells · 8 trade digits

Completions **≥2**. Escape r4c1=9.

- Omit 3 → orange 2×7 at r4c6 r6c1, 0×3. Red 3@r4c2 3@r1c1.
- Omit 7 → orange 2×3 at r4c9 r6c1, 0×7. Red 7@r4c2 7@r1c1.
- Remove r1c1<>4, r4c1<>37, r4c2<>9.

```text
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
37 .. 82 18 46 75 24 51 63
.. .. .. .. .. 57 .. 75 ..
73 .. 28 81 64 .. 42 17 36
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
347 . . . . . . . .
1245689 . . . . . . . .
1245689 . . . . . . . .
379 379 28 18 46 57 24 15 36
1245689 . . . . 57 . 57 .
37 . 28 18 46 . 24 17 36
1245689 . . . . . . . .
1245689 . . . . . . . .
1245689 . . . . . . . .
```

### 18 cells · 9 trade digits

Completions **≥2**. Escape r1c2=4.

- Omit 1 → orange 2×8 at r1c8 r2c2, 0×1. Red 1@r1c1 1@r4c2.
- Omit 8 → orange 2×1 at r1c7 r3c2, 0×8. Red 8@r1c1 8@r4c2.
- Remove r1c1<>4, r1c2<>18, r4c2<>9.

```text
.. 18 37 .. .. .. 71 83 ..
95 82 76 49 .. .. 57 68 24
59 21 63 94 .. .. 15 36 42
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
148 148 37 2345679 2345679 2345679 17 38 2345679
59 28 67 49 . . 57 68 24
59 12 36 49 . . 15 36 24
. 189 . . . . . . .
. 2345679 . . . . . . .
. 2345679 . . . . . . .
. 2345679 . . . . . . .
. 2345679 . . . . . . .
. 2345679 . . . . . . .
```

### 19 cells · 8 trade digits

Completions **≥2**. Escape r1c3=9.

- Omit 2 → orange 2×8 at r1c4 r3c3, 0×2. Red 2@r1c2 2@r5c3.
- Omit 8 → orange 2×2 at r1c4 r2c3, 0×8. Red 8@r1c2 8@r5c3.
- Remove r1c2<>9, r1c3<>28, r5c3<>9.

```text
65 .. 28 82 41 73 37 54 16
56 .. 42 28 14 35 83 .. 61
.. .. 84 .. .. 57 78 45 ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
56 289 289 28 14 37 37 45 16
56 . 24 28 14 35 38 . 16
. . 48 . . 57 78 45 .
. . 1345679 . . . . . .
. . 289 . . . . . .
. . 1345679 . . . . . .
. . 1345679 . . . . . .
. . 1345679 . . . . . .
. . 1345679 . . . . . .
```

### 20 cells · 8 trade digits

Completions **≥2**. Escape r1c5=3.

- Omit 5 → orange 2×6 at r1c9 r2c5, 0×5. Red 5@r1c4 5@r5c5.
- Omit 6 → orange 2×5 at r1c7 r3c5, 0×6. Red 6@r1c4 6@r5c5.
- Remove r1c4<>3, r1c5<>56, r5c5<>3.

```text
.. .. 87 .. 56 71 15 .. 68
.. 13 76 24 68 .. 41 37 82
.. 31 68 42 85 17 54 73 26
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
1234789 1234789 78 356 356 17 15 1234789 68
. 13 67 24 68 . 14 37 28
. 13 68 24 58 17 45 37 26
. . . . 1234789 . . . .
. . . . 356 . . . .
. . . . 1234789 . . . .
. . . . 1234789 . . . .
. . . . 1234789 . . . .
. . . . 1234789 . . . .
```

### 21 cells · 9 trade digits

Completions **≥2**. Escape r1c2=7.

- Omit 3 → orange 2×6 at r1c7 r2c2, 0×3. Red 3@r1c1 3@r8c2.
- Omit 6 → orange 2×3 at r1c7 r2c2, 0×6. Red 6@r1c1 6@r8c2.
- Remove r1c1<>7, r1c2<>36, r8c2<>7.

```text
.. 36 45 59 81 24 63 92 18
.. 63 .. 75 16 32 .. 27 51
.. .. 54 97 68 43 36 79 85
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
367 367 45 59 18 24 36 29 18
. 36 . 57 16 23 . 27 15
. 1245789 45 79 68 34 36 79 58
. 1245789 . . . . . . .
. 1245789 . . . . . . .
. 1245789 . . . . . . .
. 1245789 . . . . . . .
. 367 . . . . . . .
. 1245789 . . . . . . .
```

### 22 cells · 9 trade digits

Completions **≥2**. Escape r1c2=6.

- Omit 1 → orange 2×7 at r1c6 r2c2, 0×1. Red 1@r1c1 1@r6c2.
- Omit 7 → orange 2×1 at r1c8 r2c2, 0×7. Red 7@r1c1 7@r6c2.
- Remove r1c1<>6, r1c2<>17, r6c2<>6.

```text
.. 17 48 54 .. 79 .. 91 85
23 71 84 35 16 98 67 49 52
32 .. .. 43 61 87 76 14 28
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
167 167 48 45 2345689 79 2345689 19 58
23 17 48 35 16 89 67 49 25
23 2345689 . 34 16 78 67 14 28
. 2345689 . . . . . . .
. 2345689 . . . . . . .
. 167 . . . . . . .
. 2345689 . . . . . . .
. 2345689 . . . . . . .
. 2345689 . . . . . . .
```

### 23 cells · 9 trade digits

Completions **1**. Escape r1c5=7.

- Omit 5 → orange 2×8 at r1c3 r3c5, 0×5. Red 5@r1c6 5@r8c5.
- Omit 8 → orange 2×5 at r1c7 r2c5, 0×8. Red 8@r1c6 8@r8c5.
- Remove r1c5<>58, r1c6<>7, r8c5<>7.

```text
29 41 86 34 58 .. 15 93 62
52 14 78 23 65 .. 41 37 86
95 .. 67 42 86 .. 54 79 28
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
29 14 68 34 578 578 15 39 26
25 14 78 23 56 . 14 37 68
59 . 67 24 68 . 45 79 28
. . . . 1234679 . . . .
. . . . 1234679 . 3 4 5
. . . . 1234679 . 2 . 1
. . 3 . 1234679 . . . .
. . 1 . 578 . 7 . .
. . 5 7 9 2 8 . .
```

### 24 cells · 9 trade digits

Completions **1**. Escape r1c1=3.

- Omit 2 → orange 2×4 at r1c8 r2c1, 0×2. Red 2@r1c3 2@r4c1.
- Omit 4 → orange 2×2 at r1c9 r2c1, 0×4. Red 4@r1c3 4@r4c1.
- Remove r1c1<>24, r1c3<>3, r4c1<>3.

```text
24 61 .. 76 59 .. 15 47 92
42 17 85 64 91 23 58 76 39
.. 76 58 47 15 32 81 64 23
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
234 16 234 67 59 1356789 15 47 29
24 17 58 46 19 23 58 67 39
1356789 67 58 47 15 23 18 46 23
234 . . . . . . . .
1356789 . . . . . . . .
1356789 . . 1 2 . . . 7
1356789 . 2 . . 5 . . 6
1356789 . 3 . . 9 . . 1
1356789 . 6 . . . 7 3 5
```

### 25 cells · 9 trade digits

Completions **1**. Escape r1c1=4.

- Omit 2 → orange 2×5 at r1c5 r2c1, 0×2. Red 2@r1c2 2@r4c1.
- Omit 5 → orange 2×2 at r1c4 r3c1, 0×5. Red 5@r1c2 5@r4c1.
- Remove r1c1<>25, r1c2<>4, r4c1<>4.

```text
25 .. 87 32 56 79 .. 93 68
59 13 76 24 68 91 45 37 82
92 31 68 43 85 17 54 79 26
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
245 245 78 23 56 79 1346789 39 68
59 13 67 24 68 19 45 37 28
29 13 68 34 58 17 45 79 26
245 . . . . . . . .
1346789 . . . . . . . 1
1346789 . . . . . 8 4 .
1346789 . 2 . . 3 . . 9
1346789 7 . . . 8 . . .
1346789 . 3 . 7 . 6 1 5
```

### 26 cells · 7 trade digits

Completions **1**. Escape r1c1=7.

- Omit 2 → orange 2×3 at r1c4 r2c1, 0×2. Red 2@r1c7 2@r3c1.
- Omit 3 → orange 2×2 at r1c8 r4c1, 0×3. Red 3@r1c7 3@r3c1.
- Remove r1c1<>23, r1c7<>7, r3c1<>7.

```text
23 95 49 34 .. .. .. 52 ..
34 .. .. 23 52 .. 45 .. ..
.. 52 .. .. 95 49 .. 24 ..
42 .. .. .. 26 .. 64 .. ..
.. 89 54 .. .. 98 .. 45 ..
.. 28 95 42 69 84 56 .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
237 59 49 34 1456789 1456789 237 25 1456789
34 . . 23 25 . 45 . .
237 25 . . 59 49 7 24 .
24 . . . 26 . 46 . .
1456789 89 45 . . 89 . 45 .
1456789 28 59 24 69 48 56 . .
1456789 . . . . . . . .
1456789 . . . . . . 7 3
1456789 . . . 4 3 9 6 .
```

### 27 cells · 8 trade digits

Completions **1**. Escape r1c1=1.

- Omit 2 → orange 2×3 at r1c4 r2c1, 0×2. Red 2@r1c7 2@r3c1.
- Omit 3 → orange 2×2 at r1c8 r4c1, 0×3. Red 3@r1c7 3@r3c1.
- Remove r1c1<>23, r1c7<>1, r3c1<>1.

```text
23 75 49 34 97 .. .. 52 ..
34 57 .. 23 72 .. 45 .. ..
.. 92 .. .. .. 49 .. 24 ..
42 .. .. .. 26 .. 64 .. ..
.. 89 54 .. .. 98 .. 45 ..
.. 28 95 42 69 84 56 .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
123 57 49 34 79 1456789 123 25 1456789
34 57 . 23 27 . 45 . .
123 29 . . . 49 1 24 .
24 . . . 26 . 46 . .
1456789 89 45 . . 89 . 45 .
1456789 28 59 24 69 48 56 . .
1456789 . . . . . . . 3
1456789 . . . . 7 9 . .
1456789 . . . 8 . . 7 5
```

### 28 cells · 8 trade digits

Completions **1**. Escape r1c1=5.

- Omit 1 → orange 2×3 at r1c3 r4c1, 0×1. Red 1@r1c2 1@r6c1.
- Omit 3 → orange 2×1 at r1c6 r3c1, 0×3. Red 3@r1c2 3@r6c1.
- Remove r1c1<>13, r1c2<>5, r6c1<>5.

```text
13 .. 39 74 27 91 .. 42 ..
.. .. .. .. 62 16 25 51 ..
21 92 .. .. .. 49 .. 14 ..
32 .. 93 47 76 .. 64 29 ..
.. 29 .. .. 93 .. 52 35 ..
.. .. .. .. 39 64 46 93 ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
135 135 39 47 27 19 2456789 24 2456789
2456789 . . . 26 16 25 15 .
12 29 . . . 49 . 14 .
23 . 39 47 67 . 46 29 .
2456789 29 . . 39 . 25 35 .
135 5 . . 39 46 46 39 .
2456789 . . . . . . . .
2456789 . . . . . . 6 4
2456789 . . . 8 . 9 . .
```

### 29 cells · 8 trade digits

Completions **1**. Escape r1c2=3.

- Omit 5 → orange 2×7 at r1c5 r2c2, 0×5. Red 5@r1c1 5@r6c2.
- Omit 7 → orange 2×5 at r1c7 r4c2, 0×7. Red 7@r1c1 7@r6c2.
- Remove r1c1<>3, r1c2<>57, r6c2<>3.

```text
.. 57 .. 42 76 .. 85 24 68
.. 72 .. .. 27 65 56 .. ..
16 21 65 .. 59 94 .. 42 ..
21 15 .. .. 62 58 .. .. 86
62 .. .. .. .. 86 28 .. ..
.. .. 56 24 95 49 62 .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
357 357 1234689 24 67 1234689 58 24 68
. 27 . . 27 56 56 . .
16 12 56 . 59 49 . 24 .
12 15 . . 26 58 . . 68
26 1234689 . . . 68 28 . .
. 357 56 24 59 49 26 . .
. 1234689 . . . . . . .
. 1234689 . . . 2 . . 4
. 1234689 . 5 4 . 7 6 .
```

### 30 cells · 2 bands

Completions **1**. Escape r1c1=5.

- Omit 3 → orange 2×2 at r1c8 r4c1, 0×3. Red 3@r1c2 3@r7c1.
- Omit 2 → orange 2×3 at r1c5 r3c1, 0×2. Red 2@r1c2 2@r7c1.
- Remove r1c1<>23, r1c2<>5, r7c1<>5.

```text
32 .. .. 47 73 16 .. 24 61
46 .. 84 38 .. 61 .. 13 ..
13 21 68 84 .. .. .. 42 36
21 18 36 72 67 .. .. .. 83
64 .. 43 .. 36 .. .. .. ..
.. 82 .. 23 .. .. .. 31 18
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
235 235 1456789 47 37 16 1456789 24 16
46 . 48 38 . 16 . 13 .
13 12 68 48 . . . 24 36
12 18 36 27 67 . . . 38
46 . 34 . 36 . . . .
1456789 28 . 23 . . . 13 18
235 . . . . . . . .
1456789 . . . . 2 . . 4
1456789 . . . 8 . 2 5 .
```

### 31 cells · 2 bands

Completions **1**. Escape r1c1=4.

- Omit 5 → orange 2×8 at r1c6 r2c1, 0×5. Red 5@r1c3 5@r8c1.
- Omit 8 → orange 2×5 at r1c6 r5c1, 0×8. Red 8@r1c3 8@r8c1.
- Remove r1c1<>58, r1c3<>4, r8c1<>4.

```text
58 73 .. .. .. 85 97 .. 39
87 .. .. .. .. .. 58 75 ..
.. 35 .. .. .. 58 .. .. 83
62 51 39 45 83 16 74 27 98
75 17 .. 54 .. 91 49 .. ..
26 .. 93 .. 38 69 85 52 ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
458 37 458 2 1 58 79 6 39
78 6 1 9 4 3 58 57 2
9 35 2 6 7 58 1 4 38
26 15 39 45 38 16 47 27 89
57 17 8 45 2 19 49 3 6
26 4 39 7 38 69 58 25 1
1 8 6 3 5 4 2 9 7
458 9 7 1 6 2 3 8 4
1234679 . . . . . . . .
```

### 32 cells · 2 bands

Completions **1**. Escape r1c1=7.

- Omit 3 → orange 2×4 at r1c4 r3c1, 0×3. Red 3@r1c5 3@r5c1.
- Omit 4 → orange 2×3 at r1c8 r3c1, 0×4. Red 4@r1c5 4@r5c1.
- Remove r1c1<>34, r1c5<>7, r5c1<>7.

```text
34 .. 89 42 .. .. .. 23 98
58 .. 92 84 .. 27 15 49 71
43 25 .. .. .. 78 54 82 37
.. .. 48 .. 54 .. .. .. 85
.. .. .. 28 45 82 .. 94 59
85 52 24 .. .. .. 41 38 13
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
347 1 89 24 347 5 6 23 89
58 3 29 48 6 27 15 49 17
34 25 6 1 9 78 45 28 37
9 7 48 3 45 1 2 6 58
347 6 1 28 45 28 7 49 59
58 25 24 6 7 9 14 38 13
1 8 3 7 2 4 9 5 6
2 . . . . . . . .
1256789 . . . . . . . .
```

### 33 cells · 2 bands

Completions **1**. Escape r1c1=2.

- Omit 3 → orange 2×4 at r1c5 r3c1, 0×3. Red 3@r1c7 3@r4c1.
- Omit 4 → orange 2×3 at r1c5 r2c1, 0×4. Red 4@r1c7 4@r4c1.
- Remove r1c1<>34, r1c7<>2, r4c1<>2.

```text
34 .. 68 89 43 .. .. 91 16
83 .. .. .. 31 18 .. .. ..
46 .. .. 27 94 72 .. .. 69
.. .. 76 48 .. 27 64 12 81
68 41 82 94 16 .. .. 29 ..
.. 14 27 72 69 81 46 .. 98
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
234 7 68 89 34 5 234 19 16
38 5 9 6 13 18 2 4 7
46 3 1 27 49 27 5 8 69
234 9 67 48 5 27 46 12 18
68 14 28 49 16 3 7 29 5
5 14 27 27 69 18 46 3 89
1 6 4 3 7 9 8 5 2
7 2 . . . . . . .
1256789 . . . . . . . .
```

### 34 cells · 2 bands

Completions **1**. Escape r1c1=1.

- Omit 7 → orange 2×3 at r1c6 r2c1, 0×7. Red 7@r1c2 7@r8c1.
- Omit 3 → orange 2×7 at r1c3 r5c1, 0×3. Red 3@r1c2 3@r8c1.
- Remove r1c1<>37, r1c2<>1, r8c1<>1.

```text
73 .. 57 .. .. 34 .. 85 48
36 48 85 57 73 .. .. 69 94
.. 64 .. 45 .. .. .. 56 ..
64 82 73 .. 27 41 36 18 ..
47 21 38 74 .. 16 63 92 89
.. 16 .. .. 32 63 .. 21 ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
137 137 57 6 9 34 2 58 48
36 48 58 57 37 2 1 69 49
9 46 2 45 1 8 7 56 3
46 28 37 9 27 14 36 18 5
47 12 38 47 5 16 36 29 89
5 16 9 8 23 36 4 12 7
2 3 4 1 8 9 5 7 6
137 9 1 . . . . . .
1245689 . . . . . . . .
```

### 35 cells · 2 bands

Completions **1**. Escape r1c1=7.

- Omit 4 → orange 2×5 at r1c5 r3c1, 0×4. Red 4@r1c2 4@r5c1.
- Omit 5 → orange 2×4 at r1c8 r2c1, 0×5. Red 5@r1c2 5@r5c1.
- Remove r1c1<>45, r1c2<>7, r5c1<>7.

```text
45 .. .. 28 52 83 36 64 ..
84 .. 98 69 36 .. .. 45 53
56 .. 69 .. 45 94 .. .. ..
68 57 26 92 73 39 .. .. 85
.. .. 32 85 27 .. 63 56 78
.. 75 83 56 64 48 .. .. 37
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
457 457 1 28 25 38 36 46 9
48 2 89 69 36 7 1 45 35
56 3 69 1 45 49 7 8 2
68 57 26 29 37 39 4 1 58
457 9 23 58 27 1 36 56 78
1 57 38 56 46 48 2 9 37
2 1 4 3 9 5 8 7 6
3 . . . . . . . .
1236789 . . . . . . . .
```

### 36 cells · 2 bands

Completions **1**. Escape r1c1=2.

- Omit 4 → orange 2×6 at r1c5 r5c1, 0×4. Red 4@r1c3 4@r8c1.
- Omit 6 → orange 2×4 at r1c9 r2c1, 0×6. Red 6@r1c3 6@r8c1.
- Remove r1c1<>46, r1c3<>2, r8c1<>2.

```text
46 .. .. .. 68 73 89 37 94
34 69 18 52 86 97 21 73 45
73 91 87 25 .. 39 12 .. 58
.. 14 71 49 37 .. 98 .. 83
67 86 .. 98 .. .. .. .. 79
.. 48 .. 84 73 .. .. .. 37
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
246 5 246 1 68 37 89 37 49
34 69 18 25 68 79 12 37 45
37 19 78 25 4 39 12 6 58
5 14 17 49 37 6 89 2 38
67 68 3 89 2 5 4 1 79
9 48 2 48 37 1 6 5 37
1 2 9 7 5 4 3 8 6
246 3 . . . . . . .
1235789 . . . . . . . .
```

### 37 cells · 2 bands

Completions **1**. Escape r1c1=8.

- Omit 6 → orange 2×4 at r1c4 r5c1, 0×6. Red 6@r1c2 6@r9c1.
- Omit 4 → orange 2×6 at r1c5 r2c1, 0×4. Red 4@r1c2 4@r9c1.
- Remove r1c1<>46, r1c2<>8, r9c1<>8.

```text
64 .. .. 47 76 59 95 .. ..
26 15 59 34 61 92 83 .. 48
.. 41 92 .. 13 25 36 59 64
91 .. 68 53 39 .. .. 15 86
49 .. 85 .. .. .. 58 94 ..
12 54 26 75 97 .. 69 41 ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
468 468 3 47 67 59 59 2 1
26 15 59 34 16 29 38 7 48
7 14 29 8 13 25 36 59 46
19 7 68 35 39 4 2 15 68
49 3 58 1 2 6 58 49 7
12 45 26 57 79 8 69 14 3
3 8 4 2 5 1 7 6 9
5 9 1 . . . . . .
468 . . . . . . . .
```

### 38 cells · 2 bands

Completions **1**. Escape r1c1=5.

- Omit 2 → orange 2×4 at r1c6 r3c1, 0×2. Red 2@r1c2 2@r8c1.
- Omit 4 → orange 2×2 at r1c9 r6c1, 0×4. Red 4@r1c2 4@r8c1.
- Remove r1c1<>24, r1c2<>5, r8c1<>5.

```text
24 .. .. .. .. 46 69 93 32
.. .. .. 74 63 32 46 .. 27
46 .. 62 27 .. .. 84 18 71
78 41 .. .. 87 29 92 .. 14
87 54 .. 12 76 63 28 31 45
62 15 26 41 38 94 .. 89 53
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
245 245 7 8 1 46 69 39 23
1 9 8 47 36 23 46 5 27
46 3 26 27 9 5 48 18 17
78 14 3 5 78 29 29 6 14
78 45 9 12 67 36 28 13 45
26 15 26 14 38 49 7 89 35
3 7 4 6 5 8 1 2 9
245 6 . . . . . . .
1356789 . . . . . . . .
```

### 39 cells · 2 bands

Completions **1**. Escape r1c1=8.

- Omit 4 → orange 2×7 at r1c9 r4c1, 0×4. Red 4@r1c3 4@r7c1.
- Omit 7 → orange 2×4 at r1c4 r6c1, 0×7. Red 7@r1c3 7@r7c1.
- Remove r1c1<>47, r1c3<>8, r7c1<>8.

```text
47 .. .. 54 .. 63 15 36 71
.. 34 96 45 28 72 89 63 57
69 73 .. 37 86 .. 98 .. ..
72 41 69 .. .. 37 23 94 16
96 57 .. 73 12 24 31 49 65
24 15 .. .. 61 46 52 .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
478 2 478 45 9 36 15 36 17
1 34 69 45 28 27 89 36 57
69 37 5 37 68 1 89 2 4
27 14 69 8 5 37 23 49 16
69 57 8 37 12 24 13 49 56
24 15 3 9 16 46 25 7 8
478 8 7 1 3 9 6 5 2
3 6 1 2 4 . . . .
1235689 . . . . . . . .
```

### 40 cells · 2 bands

Completions **1**. Escape r1c1=8.

- Omit 5 → orange 2×3 at r1c6 r6c1, 0×5. Red 5@r1c2 5@r9c1.
- Omit 3 → orange 2×5 at r1c9 r3c1, 0×3. Red 3@r1c2 3@r9c1.
- Remove r1c1<>35, r1c2<>8, r9c1<>8.

```text
53 .. .. .. .. 37 .. .. 75
76 .. .. 45 54 .. 67 .. ..
65 34 47 21 73 12 86 59 98
21 83 .. 12 38 76 .. 65 57
12 46 75 54 87 63 28 91 39
37 68 54 .. 45 21 72 16 83
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
358 358 2 6 9 37 1 4 57
67 9 1 45 45 8 67 3 2
56 34 47 12 37 12 68 59 89
12 38 9 12 38 67 4 56 57
12 46 57 45 78 36 28 19 39
37 68 45 9 45 12 27 16 38
4 2 3 7 6 5 9 8 1
9 1 . . . . . . .
358 . . . . . . . .
```

### 41 cells · 2 bands

Completions **1**. Escape r1c1=1.

- Omit 5 → orange 2×8 at r1c4 r2c1, 0×5. Red 5@r1c2 5@r7c1.
- Omit 8 → orange 2×5 at r1c8 r4c1, 0×8. Red 8@r1c2 8@r7c1.
- Remove r1c1<>58, r1c2<>1, r7c1<>1.

```text
58 .. 36 82 .. 43 24 65 ..
84 79 23 98 65 36 52 17 41
42 97 65 54 19 21 .. 76 ..
25 48 52 39 86 14 63 91 ..
.. .. .. 25 98 62 46 59 84
.. 84 .. 43 51 .. 35 .. 18
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
158 158 36 28 7 34 24 56 9
48 79 23 89 56 36 25 17 14
24 79 56 45 19 12 8 67 3
25 48 25 39 68 14 36 19 7
3 1 7 25 89 26 46 59 48
6 48 9 34 15 7 35 2 18
158 2 1 7 4 8 9 3 6
7 3 4 . . . . . .
1234679 . . . . . . . .
```

### 42 cells · 2 bands

Completions **1**. Escape r1c1=5.

- Omit 9 → orange 2×6 at r1c3 r4c1, 0×9. Red 9@r1c2 9@r9c1.
- Omit 6 → orange 2×9 at r1c4 r6c1, 0×6. Red 6@r1c2 6@r9c1.
- Remove r1c1<>69, r1c2<>5, r9c1<>5.

```text
96 .. 61 39 47 18 .. 84 73
47 38 .. 94 76 83 .. .. 69
74 13 89 .. .. 61 46 98 37
63 85 .. 41 58 26 14 39 92
.. 51 98 13 64 39 .. 45 86
39 .. 16 .. 85 92 61 53 28
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
569 569 16 39 47 18 2 48 37
47 38 2 49 67 38 5 1 69
47 13 89 5 2 16 46 89 37
36 58 7 14 58 26 14 39 29
2 15 89 13 46 39 7 45 68
39 4 16 7 58 29 16 35 28
1 2 4 8 3 7 9 6 5
8 6 . . . . . . .
569 . . . . . . . .
```

### 43 cells · 2 bands

Completions **1**. Escape r1c1=9.

- Omit 6 → orange 2×5 at r1c4 r5c1, 0×6. Red 6@r1c2 6@r7c1.
- Omit 5 → orange 2×6 at r1c4 r4c1, 0×5. Red 5@r1c2 5@r7c1.
- Remove r1c1<>56, r1c2<>9, r7c1<>9.

```text
65 .. 12 56 24 .. .. 41 ..
84 28 46 13 39 91 72 65 57
.. 51 .. .. 42 65 24 16 ..
46 85 29 64 78 52 97 .. ..
58 13 61 35 97 29 46 84 72
.. 32 94 41 83 16 69 58 25
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
569 569 12 56 24 7 3 14 8
48 28 46 13 39 19 27 56 57
3 15 7 8 24 56 24 16 9
46 58 29 46 78 25 79 3 1
58 13 16 35 79 29 46 48 27
7 23 49 14 38 16 69 58 25
569 7 3 2 1 8 5 9 4
1 . . . . . . . .
1234789 . . . . . . . .
```

### 44 cells · 2 bands

Completions **1**. Escape r1c1=7.

- Omit 3 → orange 2×1 at r1c6 r2c1, 0×3. Red 3@r1c3 3@r7c1.
- Omit 1 → orange 2×3 at r1c9 r4c1, 0×1. Red 1@r1c3 1@r7c1.
- Remove r1c1<>13, r1c3<>7, r7c1<>7.

```text
31 24 .. .. 82 15 48 56 63
18 .. 45 63 .. 56 34 81 ..
.. 83 52 38 24 41 .. 15 ..
93 38 17 26 45 69 81 72 54
89 46 21 12 58 74 93 67 35
.. 62 74 81 .. 97 19 28 46
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
137 24 137 9 28 15 48 56 36
18 9 45 36 7 56 34 18 2
6 38 25 38 24 14 7 15 9
39 38 17 26 45 69 18 27 45
89 46 12 12 58 47 39 67 35
5 26 47 18 3 79 19 28 46
137 1 8 4 6 2 5 9 7
2 5 . . . . . . .
2456789 . . . . . . . .
```

### 45 cells · 2 bands

Completions **1**. Escape r1c1=9.

- Omit 5 → orange 2×4 at r1c6 r4c1, 0×5. Red 5@r1c3 5@r8c1.
- Omit 4 → orange 2×5 at r1c8 r3c1, 0×4. Red 4@r1c3 4@r8c1.
- Remove r1c1<>45, r1c3<>9, r8c1<>9.

```text
54 71 .. 18 83 46 67 35 ..
26 82 43 .. 39 65 98 51 14
35 67 18 52 94 21 76 89 43
43 .. 81 .. 76 14 .. 68 37
62 18 34 21 47 53 89 96 75
.. 26 .. 85 68 32 .. 13 51
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
459 17 459 18 38 46 67 35 2
26 28 34 7 39 56 89 15 14
35 67 18 25 49 12 67 89 34
34 5 18 9 67 14 2 68 37
26 18 34 12 47 35 89 69 57
7 26 9 58 68 23 4 13 15
1 4 6 3 2 8 . . .
459 . . . . . . . .
1236789 . . . . . . . .
```

### 46 cells · 2 bands

Completions **1**. Escape r1c1=7.

- Omit 3 → orange 2×5 at r1c9 r4c1, 0×3. Red 3@r1c2 3@r7c1.
- Omit 5 → orange 2×3 at r1c8 r3c1, 0×5. Red 5@r1c2 5@r7c1.
- Remove r1c1<>35, r1c2<>7, r7c1<>7.

```text
35 .. 48 .. 61 86 14 93 59
.. 19 .. 53 94 .. 41 38 85
93 51 84 38 15 49 .. .. ..
51 68 37 85 49 24 72 16 93
14 85 23 71 36 92 57 69 48
49 96 72 17 53 68 25 81 34
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
357 357 48 2 16 68 14 39 59
2 19 6 35 49 7 14 38 58
39 15 48 38 15 49 6 2 7
15 68 37 58 49 24 27 16 39
14 58 23 17 36 29 57 69 48
49 69 27 17 35 68 25 18 34
357 4 5 9 2 1 8 7 6
6 . . . . . . . .
1246789 . . . . . . . .
```

### 47 cells · 2 bands

Completions **1**. Escape r1c1=1.

- Omit 3 → orange 2×4 at r1c9 r3c1, 0×3. Red 3@r1c3 3@r7c1.
- Omit 4 → orange 2×3 at r1c9 r5c1, 0×4. Red 4@r1c3 4@r7c1.
- Remove r1c1<>34, r1c3<>1, r7c1<>1.

```text
34 87 .. .. 96 29 62 78 43
65 .. .. 73 48 31 17 86 54
46 73 58 67 84 12 29 31 95
79 16 84 38 .. 43 91 67 ..
53 61 42 86 29 97 75 14 38
97 38 25 .. 62 74 56 43 89
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
134 78 134 5 69 29 26 78 34
56 2 9 37 48 13 17 68 45
46 37 58 67 48 12 29 13 59
79 16 48 38 5 34 19 67 2
35 16 24 68 29 79 57 14 38
79 38 25 1 26 47 56 34 89
134 4 6 2 1 5 8 9 7
2 . . . . . . . .
1256789 . . . . . . . .
```

### 48 cells · 2 bands

Completions **1**. Escape r1c1=2.

- Omit 3 → orange 2×7 at r1c7 r6c1, 0×3. Red 3@r1c2 3@r9c1.
- Omit 7 → orange 2×3 at r1c4 r5c1, 0×7. Red 7@r1c2 7@r9c1.
- Remove r1c1<>37, r1c2<>2, r9c1<>2.

```text
37 .. 96 13 81 54 78 69 45
19 78 83 67 .. 45 94 31 56
41 64 .. 79 38 96 87 13 ..
95 17 32 51 43 68 29 86 74
53 41 28 36 74 89 12 95 67
74 86 69 95 17 .. 41 58 ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
237 237 69 13 18 45 78 69 45
19 78 38 67 2 45 49 13 56
14 46 5 79 38 69 78 13 2
59 17 23 15 34 68 29 68 47
35 14 28 36 47 89 12 59 67
47 68 69 59 17 2 14 58 3
6 2 4 8 5 1 3 7 9
8 5 7 2 . . . . .
237 . . . . . . . .
```

### 49 cells · 2 bands

Completions **1**. Escape r1c1=5.

- Omit 2 → orange 2×1 at r1c6 r5c1, 0×2. Red 2@r1c3 2@r8c1.
- Omit 1 → orange 2×2 at r1c2 r6c1, 0×1. Red 1@r1c3 1@r8c1.
- Remove r1c1<>12, r1c3<>5, r8c1<>5.

```text
21 32 .. 84 43 19 96 67 78
.. 43 17 26 65 78 54 31 82
.. 84 78 52 37 91 25 49 13
.. 59 86 45 14 .. 68 93 31
13 98 41 69 56 37 82 74 25
32 25 64 98 71 83 49 16 57
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
125 23 125 48 34 19 69 67 78
9 34 17 26 56 78 45 13 28
6 48 78 25 37 19 25 49 13
7 59 68 45 14 2 68 39 13
13 89 14 69 56 37 28 47 25
23 25 46 89 17 38 49 16 57
4 6 3 1 2 5 7 8 9
125 1 9 7 8 4 3 5 .
3456789 . . . . . . . .
```

### 50 cells · 2 bands

Completions **1**. Escape r1c1=5.

- Omit 6 → orange 2×3 at r1c8 r4c1, 0×6. Red 6@r1c2 6@r7c1.
- Omit 3 → orange 2×6 at r1c4 r6c1, 0×3. Red 3@r1c2 3@r7c1.
- Remove r1c1<>36, r1c2<>5, r7c1<>5.

```text
63 .. 18 46 87 29 92 31 74
24 71 87 65 93 32 19 56 48
49 32 96 71 18 54 27 65 83
32 13 71 24 69 95 46 .. 57
98 .. 65 57 36 83 71 19 ..
86 27 59 12 71 48 64 93 35
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
.. .. .. .. .. .. .. .. ..
```

```text
356 356 18 46 78 29 29 13 47
24 17 78 56 39 23 19 56 48
49 23 69 17 18 45 27 56 38
23 13 17 24 69 59 46 8 57
89 4 56 57 36 38 17 19 2
68 27 59 12 17 48 46 39 35
356 5 2 3 4 1 8 7 9
1 8 3 . . . . . .
1245789 . . . . . . . .
```

### 31 cells · 3 bands

Completions **1**. Escape r1c1=4.

- Omit 8 → orange 2×3 at r1c5 r3c1, 0×8. Red 8@r1c3 8@r8c1.
- Omit 3 → orange 2×8 at r1c9 r2c1, 0×3. Red 3@r1c3 3@r8c1.
- Remove r1c1<>38, r1c3<>4, r8c1<>4.

```text
83 .. .. .. 32 .. .. .. 28
58 .. .. .. .. .. .. .. 85
35 .. .. .. 28 83 .. 57 72
.. .. 39 53 .. 48 82 25 94
.. .. 93 85 .. 39 57 78 ..
.. .. .. .. .. 94 .. .. 49
.. .. .. 78 85 .. .. .. 57
.. .. .. 37 53 .. 75 .. ..
.. .. .. .. .. .. 28 82 ..
```

```text
348 7 348 1 23 5 9 6 28
58 9 2 6 4 7 3 1 58
35 6 1 9 28 38 4 57 27
6 1 39 35 7 48 28 25 49
2 4 39 58 6 39 57 78 1
7 8 5 2 1 49 6 3 49
9 3 6 78 58 2 1 4 57
348 2 4 37 35 . 57 . .
1245679 . . . . . 28 28 .
```

### 33 cells · 3 bands

Completions **1**. Escape r1c1=6.

- Omit 3 → orange 2×8 at r1c4 r2c1, 0×3. Red 3@r1c3 3@r5c1.
- Omit 8 → orange 2×3 at r1c5 r3c1, 0×8. Red 8@r1c3 8@r5c1.
- Remove r1c1<>38, r1c3<>6, r5c1<>6.

```text
38 .. .. 84 43 .. .. .. ..
84 .. .. 56 68 35 49 93 ..
43 .. .. .. .. .. .. 34 ..
.. .. .. .. .. 46 .. .. 64
.. .. .. 69 95 54 .. .. 46
.. .. .. 18 81 .. .. .. ..
.. .. .. 25 14 .. 91 49 52
.. 45 .. 91 59 .. 14 .. ..
.. 54 .. 42 36 63 .. .. 25
```

```text
368 9 368 48 34 1 2 5 7
48 2 7 56 68 35 49 39 1
34 1 5 7 2 9 6 34 8
1 . . . . 46 . . 46
368 . . 69 59 45 . . 46
1245679 . . 18 18 . . . .
1245679 . . 25 14 . 19 49 25
1245679 45 . 19 59 . 14 . .
1245679 45 . 24 36 36 . . 25
```

### 34 cells · 3 bands

Completions **1**. Escape r1c1=4.

- Omit 5 → orange 2×8 at r1c5 r5c1, 0×5. Red 5@r1c8 5@r8c1.
- Omit 8 → orange 2×5 at r1c4 r3c1, 0×8. Red 8@r1c8 8@r8c1.
- Remove r1c1<>58, r1c8<>4, r8c1<>4.

```text
58 71 97 15 89 .. .. .. ..
23 .. .. 32 .. 91 .. 19 ..
35 82 19 53 28 .. .. 91 ..
.. .. .. 86 61 18 .. .. ..
82 28 .. .. 35 59 .. .. 93
17 .. 71 .. 93 .. .. .. 39
.. .. .. .. .. .. .. .. ..
.. .. .. 21 12 .. .. .. ..
71 17 .. 68 56 85 .. .. ..
```

```text
458 17 79 15 89 6 3 458 2
23 6 5 23 4 19 7 19 8
35 28 19 35 28 7 4 19 6
9 3 4 68 16 18 2 7 5
28 28 6 7 35 59 1 4 39
17 5 17 4 39 2 6 . 39
1234679 . . . . . . . .
458 . . 12 12 . . . .
17 17 . 68 56 58 . . .
```

### 36 cells · 3 bands

Completions **1**. Escape r1c1=6.

- Omit 7 → orange 2×3 at r1c5 r3c1, 0×7. Red 7@r1c2 7@r9c1.
- Omit 3 → orange 2×7 at r1c5 r3c1, 0×3. Red 3@r1c2 3@r9c1.
- Remove r1c1<>37, r1c2<>6, r9c1<>6.

```text
73 .. .. 54 37 .. 25 .. 42
.. .. .. 43 61 16 .. .. 34
37 .. .. .. .. 75 .. 53 ..
.. 63 .. 16 .. .. 57 35 71
51 36 .. 65 .. .. 42 24 13
15 .. .. 31 73 57 .. .. ..
.. .. .. .. 16 31 73 62 27
.. .. .. .. .. 64 .. 46 ..
.. .. .. .. .. 43 34 .. ..
```

```text
367 367 1 45 37 8 25 9 24
2 5 . 34 16 16 . . 34
37 . . . . 57 . 35 .
1245689 36 . 16 . . 57 35 17
15 36 . 56 . . 24 24 13
15 . . 13 37 57 . . .
1245689 . . . 16 13 37 26 27
1245689 . . . . 46 . 46 .
367 . . . . 34 34 . .
```

### 39 cells · 3 bands

Completions **1**. Escape r1c1=8.

- Omit 1 → orange 2×6 at r1c6 r6c1, 0×1. Red 1@r1c7 1@r7c1.
- Omit 6 → orange 2×1 at r1c6 r6c1, 0×6. Red 6@r1c7 6@r7c1.
- Remove r1c1<>16, r1c7<>8, r7c1<>8.

```text
16 .. .. 74 47 61 .. .. ..
.. 61 .. .. 16 .. .. .. ..
.. .. .. .. 29 92 .. .. ..
29 16 .. 81 58 .. 92 65 ..
92 48 .. 19 64 .. 26 .. 81
61 84 .. .. 95 46 .. 58 19
.. .. .. 67 .. .. .. 76 ..
.. .. 46 98 82 24 69 .. ..
.. .. 64 46 71 19 .. 87 98
```

```text
168 3 2 47 47 16 168 9 5
4 16 9 5 16 8 3 2 7
5 7 1 . 29 29 . . .
29 16 . 18 58 . 29 56 .
29 48 . 19 46 . 26 . 18
16 48 . . 59 46 . 58 19
168 . . 67 . . . 67 .
2345789 . 46 89 28 24 69 . .
2345789 . 46 46 17 19 . 78 89
```

### 43 cells · 3 bands

Completions **1**. Escape r1c1=3.

- Omit 5 → orange 2×9 at r1c6 r7c1, 0×5. Red 5@r1c3 5@r8c1.
- Omit 9 → orange 2×5 at r1c9 r2c1, 0×9. Red 9@r1c3 9@r8c1.
- Remove r1c1<>59, r1c3<>3, r8c1<>3.

```text
59 16 .. 61 .. 98 .. .. 85
75 .. .. 17 32 23 51 .. ..
21 67 92 86 .. 79 13 34 48
82 95 79 58 .. .. 37 23 ..
48 .. 27 75 .. .. .. 82 54
14 51 .. .. 83 37 78 45 ..
97 79 .. .. .. .. 85 58 ..
.. 28 .. .. .. 82 .. .. ..
.. 82 .. .. 28 .. .. .. ..
```

```text
359 16 359 16 4 89 2 7 58
57 4 8 17 23 23 15 9 6
12 67 29 68 5 79 13 34 48
28 59 79 58 6 4 37 23 1
48 3 27 57 9 1 6 28 45
14 15 6 2 38 37 78 45 9
79 79 3 . . . 58 58 .
359 28 . . . 28 . . .
1234678 28 . . 28 . . . .
```

### 44 cells · 3 bands

Completions **1**. Escape r1c1=4.

- Omit 8 → orange 2×3 at r1c9 r2c1, 0×8. Red 8@r1c3 8@r6c1.
- Omit 3 → orange 2×8 at r1c5 r8c1, 0×3. Red 3@r1c3 3@r6c1.
- Remove r1c1<>38, r1c3<>4, r6c1<>4.

```text
83 76 .. .. 18 .. 69 91 37
32 28 .. 67 .. 41 86 73 14
17 61 .. 86 74 .. 45 .. 58
71 17 .. 34 .. .. 93 49 ..
.. .. .. 73 .. .. 38 17 81
.. .. .. .. 47 .. 74 .. ..
.. 82 73 48 .. 17 21 34 ..
28 .. 37 .. 81 .. 12 .. 73
.. .. .. .. .. 74 57 .. 45
```

```text
348 67 348 5 18 2 69 19 37
23 28 5 67 9 14 68 37 14
17 16 9 68 47 3 45 2 58
17 17 2 34 . . 39 49 .
1245679 . . 37 . . 38 17 18
348 . . . 47 . 47 . .
1245679 28 37 48 . 17 12 34 .
28 . 37 . 18 . 12 . 37
1245679 . . . . 47 57 . 45
```

### 45 cells · 3 bands

Completions **1**. Escape r1c1=1.

- Omit 8 → orange 2×4 at r1c4 r6c1, 0×8. Red 8@r1c2 8@r7c1.
- Omit 4 → orange 2×8 at r1c8 r3c1, 0×4. Red 4@r1c2 4@r7c1.
- Remove r1c1<>48, r1c2<>1, r7c1<>1.

```text
84 .. .. 49 .. 93 .. 38 ..
37 .. 43 18 51 25 82 .. 74
78 .. .. 82 34 .. .. 47 23
63 .. .. 24 46 39 .. .. 92
96 12 34 61 .. .. 43 25 59
49 21 .. 93 15 52 34 .. ..
.. 37 .. .. .. .. .. 73 ..
.. 73 .. 37 .. .. .. 54 45
.. .. .. 76 63 .. 28 82 37
```

```text
148 148 2 49 7 39 5 38 6
37 6 34 18 15 25 28 9 47
78 9 . 28 34 . . 47 23
36 . . 24 46 39 . . 29
69 12 34 16 . . 34 25 59
49 12 . 39 15 25 34 . .
148 37 . . . . . 37 .
1235679 37 . 37 . . . 45 45
1235679 . . 67 36 . 28 28 37
```

### 49 cells · 3 bands

Completions **1**. Escape r1c1=8.

- Omit 6 → orange 2×9 at r1c7 r6c1, 0×6. Red 6@r1c3 6@r8c1.
- Omit 9 → orange 2×6 at r1c5 r6c1, 0×9. Red 9@r1c3 9@r8c1.
- Remove r1c1<>69, r1c3<>8, r8c1<>8.

```text
69 .. .. 71 16 24 97 .. 42
.. 26 94 .. 62 47 79 .. ..
47 71 12 .. .. .. 24 .. ..
.. .. .. .. 21 92 18 .. 89
.. 68 .. 43 54 89 32 96 25
96 82 29 38 .. 15 61 .. 53
74 .. .. .. 43 .. .. .. 37
.. 17 .. 84 39 71 43 .. 98
.. .. 41 17 95 58 86 69 74
```

```text
689 1234578 689 17 16 24 79 1234578 24
1234578 26 49 . 26 47 79 . .
47 17 12 . . . 24 . .
1234578 . . . 12 29 18 . 89
1234578 68 . 34 45 89 23 69 25
69 28 29 38 . 15 16 . 35
47 . . . 34 . . . 37
689 17 . 48 39 17 34 . 89
1234578 . 14 17 59 58 68 69 47
```

### 69 cells · 3 bands

Completions **1**. Escape r1c1=6.

- Omit 5 → orange 2×2 at r1c5 r8c1, 0×5. Red 5@r1c2 5@r9c1.
- Omit 2 → orange 2×5 at r1c7 r2c1, 0×2. Red 2@r1c2 2@r9c1.
- Remove r1c1<>25, r1c2<>6, r9c1<>6.

```text
52 .. 47 78 23 91 35 14 89
95 83 71 39 .. 12 57 68 26
14 38 29 56 65 87 72 41 93
71 14 .. 62 59 43 26 95 37
39 92 65 81 17 26 .. 73 58
43 27 56 95 78 34 .. 89 62
.. 49 32 14 96 .. 63 27 71
27 71 94 43 32 69 .. 56 15
.. .. 13 27 81 78 .. 32 ..
```

```text
256 256 47 78 23 19 35 14 89
59 38 17 39 4 12 57 68 26
14 38 29 56 56 78 27 14 39
17 14 8 26 59 34 26 59 37
39 29 56 18 17 26 4 37 58
34 27 56 59 78 34 1 89 26
8 49 23 14 69 5 36 27 17
27 17 49 34 23 69 8 56 15
256 6 13 27 18 78 . 23 .
```
