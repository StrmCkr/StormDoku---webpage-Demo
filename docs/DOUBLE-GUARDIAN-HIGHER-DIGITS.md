# Strmckr’s Double Guardian · Higher-digit counts

## Nine-digit connected trade on unique givens

```text
000520009000013000000007000000090306730600200600000805009800450070060010350040620
```

This 28-given puzzle has one solution. StormDoku Basics stalls with 42 open cells and zero naked or hidden singles. Double Guardian sets r1c2=4 and removes 4 at r1c1 and r4c2. Forcing any of the four removed candidates into the givens produces zero completions. Type 5, extended Type 5 and Double Double produce none of these removals.

The transposed givens `000076003000030075000000900500060800210900064037000000000328406000000512900605000` also stall at 42 open cells. The button gives r2c1=4, r1c1 <> 4 and r2c4 <> 4.

```text
148   148   37    5     2     6     17    38    9
59    28    67    49    1     3     57    68    24
59    12    36    49    8     7     15    36    24
1248  148   5     127   9     1248  3     47    6
7     3     48    6     5     48    2     9     1
6     9     124   1237  37    124   8     47    5
12    6     9     8     37    12    4     5     37
248   7     248   23    6     5     9     1     38
3     5     18    17    4     9     6     2     78
```

The switchable fillings use the trade cells in the order shown. Both fit the pencilmarks and preserve every affected house's digit set. When r1c2 takes 1 or 8, the filled trade can switch. Under uniqueness it must take its escape digit 4. Digit 4 also occurs elsewhere in the trade and stays outside r1c2's peers in both fillings. The remaining trade cells then have these two orientations, with r1c1 and r4c2 supplying the omitted digit.

```text
r1c2 r1c3 r1c7 r1c8 r2c1 r2c2 r2c3 r2c4 r2c7 r2c8 r2c9 r3c1 r3c2 r3c3 r3c4 r3c7 r3c8 r3c9
A 137898745625269134
B 871352697849134562
```

| Omit | Orange | Red |
|---|---|---|
| 1 | Two 8s at r1c8 and r2c2, zero 1s | 1 at r1c1 and r4c2 |
| 8 | Two 1s at r1c7 and r3c2, zero 8s | 8 at r1c1 and r4c2 |

```text
Strmckr's Double Guardian's: (123456789) 18-cell trade r23c1234789,r1c2378; r1c2 must take 4 to break the swap; orange takes one copy of the retained digit in each affected house; omit 1 → 2×8 and 0×1 in orange r1c8,r2c2 & (1)r1c1 & (1)r4c2 or omit 8 → 2×1 and 0×8 in orange r1c7,r3c2 & (8)r1c1 & (8)r4c2 => r1c2=4, r1c1<>4, r4c2<>4
```

### One-clue control

Delete only the given r7c4=4. The resulting 27-given puzzle has exactly 15 solutions and Basics leaves 43 cells open. A manual Double Guardian search prints the identical Eureka line, which is conditional on uniqueness. Both full Sudoku grids below fit the control's post-Basics pencilmarks and differ only on the trade. Their escape values are 1 and 8, respectively, and both put 4 in each red guardian.

```text
000520009000013000000007000000090306730600200600000805009000450070060010350040620
```

```text
413526789987413562526987134145298376738654291692371845869132457274865913351749628
487526139526913784913487562145298376738654291692371845869132457274865913351749628
```

### The same eighteen-cell exchange on 26 givens

Removing two clues from the 28-given puzzle above preserves the same Basics checkpoint and Double Guardian move. The shorter clue set has one solution. Basics stalls at 42 open cells with no naked or hidden singles. The button reproduces the Eureka line above and applies all four candidate removals.

```text
000520009000013000000007000000090306730600200600000800009800450070060010350000620
```

Drop only `r4c5=9` from the 26 givens to obtain the following full controls. Both obey the remaining givens and differ only at the 18 trade cells. A direct test of all 262,142 nonempty proper subsets of the cell changes found zero valid swaps.

```text
413526789987413562526987134841259376735648291692731845169872453274365918358194627
487526139526913784913487562841259376735648291692731845169872453274365918358194627
```

Searches for a different eighteen-cell layout sampled 440,000 alternate fillings across two or three bands. One connected eighteen-cell, nine-digit exchange survived the geometric checks. Five generated givens checkpoints retained its trade marks after Basics, with extra candidates or guardian decoys blocking the certificate. A separate single-band pass sampled 7,450 alternate fillings and reached 88 Basics checkpoints preserving both orientations and the escape marks. None reproduced a different eighteen-cell Guardian move in the button.

## Eight-digit connected trade on unique givens

```text
320000000100000000006002000080091300003046900209730840007109004090603780030478190
```

This is the existing 34-given, 20-cell example in StormDoku. It has one solution. Basics stalls at 37 open cells without naked or hidden singles. Double Guardian forces r2c7=2 and removes 2 from r2c8 and r7c7. Forcing any of the four reported removed candidates into the original givens gives zero completions. Type 5, extended Type 5 and Double Double produce none of those removals.

```text
3   2   58  59  16  47  46  17  89
1   47  58  39  68  47  256 256 39
9   47  6   35  18  2   45  17  38
567 8   4   2   9   1   3   56  567
57  15  3   8   4   6   9   25  1257
2   16  9   7   3   5   8   4   16
8   56  7   1   25  9   256 3   4
4   9   1   6   25  3   7   8   25
56  3   2   4   7   8   1   9   56
```

Read the trade cells in the following order. The two switchable fillings fit the pencilmarks and preserve the used digit sets in every affected row, column and box.

```text
r1c3 r1c4 r1c5 r1c6 r1c7 r1c8 r1c9 r2c2 r2c3 r2c4 r2c5 r2c6 r2c7 r2c9 r3c2 r3c4 r3c5 r3c7 r3c8 r3c9
A 59146784836759758413
B 85674197598463431578
```

If r2c7 takes 5 or 6, the trade completes in one of the two switchable orientations. Uniqueness forces the escape digit 2. With 2 in that cell, the remaining nineteen cells still have only the two orientations, giving these two branches.

| Omission | Orange | Red |
|---|---|---|
| 5 | Two 6s at r1c7 and r2c5, zero 5s | 5 at r2c8 and r7c7 |
| 6 | Two 5s at r2c3 and r3c7, zero 6s | 6 at r2c8 and r7c7 |

```text
Strmckr's Double Guardian's: (13456789) 20-cell trade r12c345679,r3c245789,r1c8,r2c2; r2c7 must take 2 to break the swap; orange takes one copy of the retained digit in each affected house; omit 5 → 2×6 and 0×5 in orange r1c7,r2c5 & (5)r2c8 & (5)r7c7 or omit 6 → 2×5 and 0×6 in orange r2c3,r3c7 & (6)r2c8 & (6)r7c7 => r2c7=2, r2c8<>2, r7c7<>2
```

### What the uniqueness premise excludes

Delete just the given r5c6=6 to get the following control puzzle. It has exactly four solutions. Basics leaves 39 cells open, and a manual Double Guardian search prints the identical Eureka line. The two witnesses below show why that line depends on uniqueness.

```text
320000000100000000006002000080091300003040900209730840007109004090603780030478190
```

Starting from the post-Basics pencilmarks above, change only four cells. Allow r5c6={5,6}, r5c8={2,5,6}, r6c2={1,5,6} and r6c6={5,6}, treating any newly widened cell as unplaced. This preserves the identical 20-cell certificate and both red seats. The following two full completions fit those pencilmarks and agree with all original givens except r5c6=6. They differ only by exchanging the trade. They both have 2 at r2c8 and r7c7, while the escape takes 5 in A and 6 in B. That is the ambiguity the uniqueness premise excludes.

```text
325914678148367529976582413684291357713845962259736841867159234491623785532478196
328567419175984623946312578684291357713845962259736841867159234491623785532478196
```

## Six digits and a shared second red seat on unique givens
```text
020086000000700000060040097056007900000108000003020670070600500601005040045093000
```

The 29 givens have one solution. Basics stalls with 36 open cells and zero naked or hidden singles. The two omissions are `1` and `8`. Both branches require the same outside red seats `r4c1`. Forcing any reported removed candidate into the original givens gives zero solutions. Type 5, extended Type 5 and Double Double yield none of these removals. The transpose was checked separately with givens `000000060206500704000603015070010600804002009600780053000906500009007040007000000`.

```text
1347   2      47     9      8      6      134    35     345
1349   13     49     7      5      12     12348  2368   23468
5      6      8      3      4      12     12     9      7
128    5      6      4      3      7      9      128    128
247    9      247    1      6      8      234    235    2345
148    18     3      5      2      9      6      7      148
2389   7      29     6      1      4      5      238    238
6      38     1      28     7      5      238    4      9
28     4      5      28     9      3      7      16     16
```

Read the closed cells in the order `r1c8 r2c8 r4c8 r5c8 r7c8 r9c8` and the open cells in the order `r1c9 r2c9 r4c9 r5c9 r7c9 r9c9`. The switchable fillings are `321586 / 568231` and `568231 / 321586`. Both fit the pencilmarks, and the exchange preserves the digit sets of every affected house.

The open line's first red seat is `r6c9`. Each row below lists the complete compatible orange choices per omitted digit after taking out the required outside red seats. The last column gives compatible local trade fillings in closed/open order.

| Omit | Orange placements | Local trade fillings |
|---|---|---|
| 1 | r1c7, r2c2, r5c4, r7c5 | `362581 / 528436` |
| 8 | r1c5, r2c7, r5c6, r9c4 | `321586 / 562431` |

```text
Strmckr's Double Guardian's: (123568) twelve-cell trade r124579c89; each digit needs 6 copies in r1,r2,r4,r5,r7,r9; an omitted digit needs 4 in orange and the required red seats; omit 1 (1 digit placements) → 4×1 in orange r1c7,r2c2,r5c4,r7c5 & (1)r6c9 & (1)r4c1 or omit 8 (1 digit placements) → 4×8 in orange r1c5,r2c7,r5c6,r9c4 & (8)r6c9 & (8)r4c1 => r4c1<>2, r6c9<>4
```

## Seven digits and a shared second red seat on unique givens
```text
400780000050210400000400879700000590004070002690000708900020000502804007000090000
```

The 29 givens have one solution. Basics stalls with 32 open cells and zero naked or hidden singles. The two omissions are `1` and `3`. Both branches require the same outside red seats `r4c3`, `r5c7`, `r8c8`. Forcing any reported removed candidate into the original givens gives zero solutions. Type 5, extended Type 5 and Double Double yield none of these removals. The transpose was checked separately with givens `400706950050009000000040020724000080810070209000000040048507000007900000009028070`.

```text
4      36     9      7      8      36     12     25     15
8      5      7      2      1      9      4      36     36
2      136    13     4      5      36     8      7      9
7      2      13     6      4      8      5      9      13
13     8      4      9      7      5      136    16     2
6      9      5      1      3      2      7      4      8
9      47     68     35     2      17     136    58     1456
5      13     2      8      6      4      9      13     7
13     47     68     35     9      17     1236   258    1456
```

Read the closed cells in the order `r7c2 r7c3 r7c4 r7c6 r7c7 r7c8 r7c9` and the open cells in the order `r9c2 r9c3 r9c4 r9c6 r9c7 r9c8 r9c9`. The switchable fillings are `4657381 / 7831654` and `7831654 / 4657381`. Both fit the pencilmarks, and the exchange preserves the digit sets of every affected house.

The open line's first red seat is `r9c1`. Each row below lists the complete compatible orange choices per omitted digit after taking out the required outside red seats. The last column gives compatible local trade fillings in closed/open order.

| Omit | Orange placements | Local trade fillings |
|---|---|---|
| 1 | r1c9, r3c2, r6c4 | `7651384 / 4837256` |
| 3 | r1c2, r2c9, r3c6 or r1c6, r2c9, r3c2 | `4637185 / 7851624` or `4637185 / 7851624` |

```text
Strmckr's Double Guardian's: (1345678) fourteen-cell trade r79c2346789; each digit needs 7 copies in c2,c3,c4,c6,c7,c8,c9; an omitted digit needs 3 in orange and the required red seats; omit 1 (1 digit placements) → 3×1 in orange r1c9,r3c2,r6c4 & (1)r9c1 & (1)r4c3 & (1)r5c7 & (1)r8c8 or omit 3 (2 digit placements) → 3×3 in orange r13c26,r2c9 & (3)r9c1 & (3)r4c3 & (3)r5c7 & (3)r8c8 => r5c7<>6
```

## Five digits and two shared second red seats on unique givens

```text
400090320096430050000100060800900030000003208300200090720000000983600000005009070
```

These 29 givens have one solution. Basics stalls with 38 open cells and zero naked or hidden singles. The button removes 5, 6 and 7 from r5c5 and 5 from r7c6. Forcing any one of the four removed candidates into the givens gives zero solutions. The transposed givens are `400803790090000280060000035041902060930000000000030009300020000256309007000080000`.

```text
4      15     8      57     9      6      3      2      17
12     9      6      4      3      27     8      5      17
25     3      7      1      58     258    49     6      49
8      14567  2      9      14567  1457   1467   3      456
156    14567  9      57     14567  3      2      14     8
3      14567  14     2      145678 14578  1467   9      456
7      2      14     3      145    145    69     8      69
9      8      3      6      147    147    5      14     2
16     146    5      8      2      9      14     7      3
```

The closed row is r4 and the open row is r6. Read c2, c5, c6, c7, c9 in order. The local fillings are `r4=14576, r6=46715` and `r4=46715, r6=14576`. They preserve the used digit sets in the affected houses. The closed masks are `14567 14567 1457 1467 456`; the open masks match per column when restricted to the trade digits. The open row additionally admits 8 at c5 and c6.

Uniqueness requires the open row to omit a trade digit. The outer seats in r6 are 3 at c1, {1,4} at c3, 2 at c4 and 9 at c8. Every omission therefore uses r6c3, and exactly one of 1 and 4 is omitted. For each branch, enumerate the placements of that digit with one copy in every row, column and box and with the five open trade cells excluded. The closed row supplies one of the five copies in the selected columns. The other four use r5c5, r7c6, and two orange cells.

| Omitted digit | First red | Required outside red seats | Compatible orange pairs from the complete single-digit placements |
|---|---|---|---|
| 1 | r6c3 | r5c5 and r7c6 | r1c2 + r2c9, or r1c9 + r9c2 |
| 4 | r6c3 | r5c5 and r7c6 | r3c7 + r9c2, or r3c9 + r9c2 |

Each of these four single-digit placements also admits a local filling of the ten trade cells for its branch. For example, row-order fillings `45716 / 56874` and `15764 / 61875` respectively witness the first omit-1 and first omit-4 placements. The single-digit placements and the local trade fillings are proof choices, with uniqueness excluding any completed Sudoku that avoids them all.

```text
Strmckr's Double Guardian's: (14567) ten-cell trade r46c25679; each digit needs 5 copies in c2,c5,c6,c7,c9; an omitted digit needs 2 in orange and the required red seats; omit 1 (2 digit placements) → 2×1 in orange r12c9,r19c2 & (1)r6c3 & (1)r5c5 & (1)r7c6 or omit 4 (2 digit placements) → 2×4 in orange r3c79,r9c2 & (4)r6c3 & (4)r5c5 & (4)r7c6 => r5c5<>567, r7c6<>5
```

## Five-digit shared first-red proof on unique givens

```text
800000000960430052034008060000000006700860049000000080000000000425380690390040020
```

The puzzle has 29 givens and one solution. Basics leaves 51 open cells, with no naked or hidden singles. Double Guardian removes 6 from r9c4. Forcing r9c4=6 gives zero solutions. The transposed givens `890070043063000029004000050040080030030060084008000000000000060056048092020690000` give r4c9 <> 6 at the same Basics checkpoint size.

```text
8     157   127   125679 12579 2569  13479 137   34
9     6     17    4     3     17    8     5     2
125   3     4     12579 12579 8     179   6     17
125   1458  12389 12579 12579 23459 12357 137   6
7     15    123   8     6     235   1235  4     9
1256  145   12369 12579 12579 23459 12357 8     35
16    178   1678  125679 12579 2569  13457 137   3458
4     2     5     3     8     17    6     9     17
3     9     1678  1567  4     56    157   2     58
```

The closed trade is c5 and the open trade is c4. In each column read r1, r3, r4, r6, r7 in that order. The two local switchable fillings are `c4=12579, c5=57912` and `c4=57912, c5=12579`. Both fit the pencilmarks and preserve the digit sets in every affected row, column and box when exchanged.

The open trade must omit at least one digit of {1,2,5,7,9}. Every feasible omitted digit requires the same red seat r9c4 in the open column. Only 1, 5 and 7 can use it. Exactly one digit is omitted because the shared seat can hold only one digit. The selected rows each need a copy of the omitted digit. One of the five copies is in the closed trade and the other four are in orange r13467c1236789. The red copy at r9c4 lies outside those five rows. This proof fixes the first red seat. The two-red version additionally separates one of the four outside copies into a second red seat.

```text
Strmckr's Double Guardian's: (12579) ten-cell trade r13467c45; each digit needs 5 copies in r1,r3,r4,r6,r7; an omitted digit needs 4 in orange and the shared red seat; omit 1 → 4×1 in orange r13467c1236789 & (1)r9c4 or omit 5 → 4×5 in orange r13467c1236789 & (5)r9c4 or omit 7 → 4×7 in orange r13467c1236789 & (7)r9c4 => r9c4<>6
```

## Ten-cell five-digit cycle on unique givens

This 30-given puzzle was generated by varying clues from a five-digit shared-red example. The resulting exchange uses a different layout, `r13479c79`. Run Basics, then Double Guardian. Basics stalls with 24 open cells and no naked or hidden singles. The givens have one solution, and forcing either eliminated candidate leaves zero solutions.

```text
408090000096000050007100060000940030000003208301000000720000080083600512005809070
```

Read rows `r1,r3,r4,r7,r9` in order. Filling A has `c7=14693` and `c9=39164`. Filling B exchanges the two lists. These are the only two common permutations admitted by the post-Basics trade marks. They induce the single cycle `1 → 3 → 4 → 9 → 6 → 1`. No nonempty proper set of row-wise swaps is closed under this cycle. All 30 such subsets were independently checked against the full boards.

The only omission branch is 1. It needs three orange copies in `r13479c246` and red copies at `r2c9` and `r9c1`. In the unique solution, the orange 1s are at `r1c2`, `r3c4`, and `r7c6`. The button gives this exact line.

```text
Strmckr's Double Guardian's: (13469) ten-cell trade r13479c79; each digit needs 5 copies in r1,r3,r4,r7,r9; an omitted digit needs 3 in orange and both red seats; omit 1 → 3×1 in orange r13479c246 & (1)r2c9 & (1)r9c1 => r9c1<>6, r2c9<>7
```

Drop `r5c9=8` to obtain the two full control boards below. They respect every remaining given and differ only at the ten exchange cells.

```text
458796123196432758237185469572948631869513247341267895724351986983674512615829374
458796321196432758237185964572948136869513247341267895724351689983674512615829473
```

## Twelve-cell six-digit cycle on unique givens

This 29-given puzzle extends the five-digit cycle layout by adding row 6 to the trade in columns 7 and 9. It has one solution. Basics stalls with 33 open cells and no naked or hidden singles. Forcing the removed candidate `r2c9=5` gives zero solutions.

```text
408090000096000000037100060000940030000003208301000000720000080083600512005809000
```

Read rows `r1,r3,r4,r6,r7,r9` in order. Filling A has `c7=146793` and `c9=391467`. Filling B has `c7=391467` and `c9=146793`. This pair differs at all 12 cells and induces the single cycle `1 → 3 → 7 → 4 → 9 → 6 → 1`. Any nonempty proper subset of row-wise swaps breaks the column digit sets because it leaves the cycle incomplete. All 62 proper nonempty subsets were also checked directly on the full control boards. The checkpoint admits four common tuple permutations, of which only the stated pair differs at every position.

Omitting 1, 3, or 7 requires five orange copies in `r134679c1234568` and one red copy in `r2c9`. The unique solution takes the omit-1 branch. Its orange 1s are at `r1c2,r3c4,r6c3,r7c6,r9c1`.

```text
Strmckr's Double Guardian's: (134679) twelve-cell trade r134679c79; each digit needs 6 copies in r1,r3,r4,r6,r7,r9; an omitted digit needs 5 in orange and the shared red seat; omit 1 → 5×1 in orange r134679c1234568 & (1)r2c9 or omit 3 → 5×3 in orange r134679c1234568 & (3)r2c9 or omit 7 → 5×7 in orange r134679c1234568 & (7)r2c9 => r2c9<>5
```

Dropping `r1c1=4` gives the following full controls. Both respect every remaining given and differ only at the twelve trade cells.

```text
248596173196437825537182469872945631469713258351268794724351986983674512615829347
248596371196437825537182964872945136469713258351268497724351689983674512615829743
```

## Fourteen-cell seven-digit cycle on unique givens

This 30-given clue variant of the seven-digit shared-red puzzle has one solution. Basics stalls with 29 open cells and no naked or hidden singles. Forcing `r5c7=6` gives zero solutions.

```text
460780000050210400000400879700000590004070002690000708900020000502804007000090000
```

Read columns `c2,c3,c4,c6,c7,c8,c9` in order. Filling A has `r7=4837156` and `r9=7651384`. Filling B exchanges the two lists. This is the only pair of common candidate permutations that differs at all 14 positions. It induces the single cycle `4 → 7 → 1 → 3 → 5 → 8 → 6 → 4`. Switching a proper subset of columns breaks a row digit set because the subset omits part of this cycle. All 126 nonempty proper subsets were also checked on the full controls.

The omission branches are 1 and 3. Each takes two orange copies and five red copies, at `r9c1,r3c2,r4c3,r5c7,r8c8`. The orange seats are `r1c9,r6c4` for 1 and `r1c6,r2c9` for 3.

```text
Strmckr's Double Guardian's: (1345678) fourteen-cell trade r79c2346789; each digit needs 7 copies in c2,c3,c4,c6,c7,c8,c9; an omitted digit needs 2 in orange and the required red seats; omit 1 (1 digit placements) → 2×1 in orange r1c9,r6c4 & (1)r9c1 & (1)r3c2 & (1)r4c3 & (1)r5c7 & (1)r8c8 or omit 3 (1 digit placements) → 2×3 in orange r1c6,r2c9 & (3)r9c1 & (3)r3c2 & (3)r4c3 & (3)r5c7 & (3)r8c8 => r5c7<>6
```

Dropping `r8c3=2` gives these two full boards. Both respect the remaining clues and differ only in the fourteen exchange cells.

```text
469783215857219463312456879723648591184975632695132748948327156531864927276591384
469783215857219463312456879723648591184975632695132748976521384531864927248397156
```

## Combining reports for the same trade

Double Guardian groups reports with the same trade cells and digit set when they come from the same candidate snapshot. Each sector or escape certificate retains its own branches and conclusions. The combined move applies the union of their proved removals, with shared removals applied once. Further deductions from the interaction need a joint assignment check.

For example, the 26-given mixed-four puzzle has a sector certificate and an escape certificate for (23) r24c23. The sector certificate removes 6 from r1c1 and r2c9. The escape certificate removes 2 and 3 from r2c3 and 6 from r2c9 and r9c3. The combined move applies all five distinct candidate removals.

```text
Strmckr's Double Guardian's: [(23) UR r24c23; orange r13c456789 (b2+b3) cannot hold 2×2 and 2×3 together; 1×2 in orange → (2)r2c9 & (2)r1c1 or 1×3 in orange → (3)r2c9 & (3)r1c1 gives r1c1<>6, r2c9<>6] + [(23) UR r24c23; r2c3 must take 6 to break the swap; orange takes one copy of the retained digit in each affected house; omit 2 → 2×3 and 0×2 in orange r2c2,r4c3 & (2)r2c9 & (2)r9c3 or omit 3 → 2×2 and 0×3 in orange r2c2,r4c3 & (3)r2c9 & (3)r9c3 gives r2c3=6, r2c9<>6, r9c3<>6] => r2c3<>23, r1c1<>6, r2c9<>6, r9c3<>6
```

## Two-row min–max argument

Take N selected columns in two rows of the same band. The N closed-row cells contain precisely the trade digit set D, and each selected cell in the open row admits all of D. If the open row also uses all of D in those cells, exchanging the two sets of placements preserves the digit set in each affected row, column and box. In a unique puzzle, the open row must therefore omit at least one digit of D from its selected cells. Transposition gives the column form.

If the open row omits d, the N selected columns still require N copies of d. The closed row supplies one. The open row supplies none to those columns, and its own copy of d lies outside the selected columns in the first red region. The seven rows outside the two trade rows must supply the other N−1 copies to the selected columns. If one of those is the second red copy, the remaining N−2 copies belong in orange.

## A stronger count when the branches share a red seat

If every feasible omitted digit requires the same second red cell, two different digits cannot both be omitted. Exactly one is omitted. The selected open cells therefore hold each of the N−1 retained trade digits once, plus one digit outside D. More generally, if the second red copy of each omitted digit must use a cell from the same set of m red cells, at most m digits can be omitted. Each omission also requires a distinct seat outside the selected cells in the open row, giving a bound of min(m, 9−N).

For five or more digits, this common-seat construction must touch all three stacks. If the selected columns miss a whole stack, the closed row puts three outside digits in that box. The three open-row cells in that same box cannot use those three digits, so they have at most 9−N−3 outside digits available. At least N−3 trade digits must then occur outside the selected open cells. That gives at least two simultaneous omissions, which would require two digits to occupy the same shared red cell.

There is an additional column test. Once the orange and second red copies of an omitted digit have been placed in N−1 distinct selected columns, the one uncovered column identifies that digit’s seat in the closed row. In the common-seat case, one can then check whether the open cells can hold all N−1 retained digits and one outside digit with mutually compatible placements. An assumed candidate fails if it rules out every compatible choice. The first test of this refinement on the saved unique-givens examples did not yield a new removal.

To join proofs on different digit sets, use each proof’s complete local assignments as choices. A pair of choices conflicts if they assign different digits to the same cell or repeat a digit in a shared house. This works for different orange counts and different trade digit sets. Identical assignments to the same cell can be shared. The necessary condition is a compatible choice for every count, with the target candidate assumed. A one-count or smaller-group deduction has to be tested before attributing the removal to a larger join.

## Seven digits can genuinely use uniqueness

StormDoku’s existing seven-digit pencilmark example uses r12c1234578, with five copies of the omitted digit in orange and red seats r2c6 and r3c2. Its uniqueness deduction includes r2c6 <> 8. Both completed Sudoku grids below satisfy the example’s pencilmarks and have r2c6=8. Their only differences are the exchanged fourteen cells. They directly witness the ambiguity forbidden by uniqueness.

```text
136259478245678139798134562314895726852367941967421385523716894681943257479582613
245679138136258479798134562314895726852367941967421385523716894681943257479582613
```

```text
Strmckr's Double Guardian's: (1234567) fourteen-cell trade r12c1234578; each digit needs 7 copies in c1,c2,c3,c4,c5,c7,c8; an omitted digit needs 5 in orange and both red seats; omit 2 → 5×2 in orange r45678c1234578 & (2)r2c6 & (2)r3c2 or omit 4 → 5×4 in orange r45689c1234578 & (4)r2c6 & (4)r3c2 => r3c2<>135679, r2c6<>8
```

This verifies actual uniqueness dependence in a seven-digit pencilmark state. The givens-only search has a separate acceptance criterion.

## Eight digits reaches the count boundary

For N=8 the one unselected cell in the closed row is forced to take the only digit e outside D. The unselected open cell shares its column and cannot take e. It must take a digit from D, so the open trade already has one omission by ordinary Sudoku rules. The eight-digit form can carry six orange copies, but the omission in this two-row geometry does not depend on uniqueness. Seven is therefore the sharp upper bound for uniqueness dependence in this particular form. This bound does not apply to connected escape trades or exchanges spread across more rows.

The following pencilmarks use a placed 1 at r1c9. All other entries are candidates. The local switchable fillings in row order are `23456789 / 56789234` and `56789234 / 23456789`. The fixture has multiple candidate-state completions.

```text
23456789 23456789 23456789 23456789 23456789 23456789 23456789 23456789 1
123456789 123456789 123456789 123456789 123456789 123456789 23456789 23456789 37
123456789 123456789 123456789 123456789 123456789 123456789 23456789 23456789 23456789
123456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789 23456789
1245689 1245689 1245689 1245689 1245689 137 1245689 1245689 23456789
123456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789 23456789
123456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789 23456789
123456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789 23456789
123456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789 23456789
```

Either 3 or 7 is omitted. One red copy is at r2c9 and the other at r5c6. Each branch needs six orange copies in r346789c12345678. In this fixture, the hidden pair (37)r5c69 also proves r5c6 <> 1. Forcing r5c6=1 gives zero completions without a uniqueness assumption.

```text
Strmckr's Double Guardian's: (23456789) sixteen-cell trade r12c12345678; each digit needs 8 copies in c1,c2,c3,c4,c5,c6,c7,c8; an omitted digit needs 6 in orange and both red seats; omit 3 → 6×3 in orange r346789c12345678 & (3)r2c9 & (3)r5c6 or omit 7 → 6×7 in orange r346789c12345678 & (7)r2c9 & (7)r5c6 => r5c6<>1
```

## Sixteen-cell eight-digit connected exchange on unique givens

The earlier two-line swap stops at seven digits. With eight selected cells on each line, both lines would need the ninth digit in their only remaining cell. Those two cells share a perpendicular house, so the two all-trade fillings cannot occur in a completed grid. The connected exchange below uses rows 1, 2, 3 and 5 across two bands.

```text
500000304300000960900000021000027010700000842020064759670041008040702106001086070
```

There are 36 givens and exactly one solution. Basics stalls at 30 open cells, with zero naked and hidden singles. The Double Guardian button gives the following line and applies four candidate removals.

```text
Strmckr's Double Guardian's: (12345678) sixteen-cell trade r123c2345,r235c6,r5c5; r5c5 must take 9 to break the swap; orange takes one copy of the retained digit in each affected house; omit 3 → 2×5 and 0×3 in orange r2c5,r5c6 & (3)r5c2 & (3)r8c5 or omit 5 → 2×3 and 0×5 in orange r3c5,r5c6 & (5)r5c2 & (5)r8c5 => r5c5=9, r5c2<>9, r8c5<>9
```

In row-major trade-cell order, the two fillings are `1267842156743853` and `6721124588467335`. The escape is `r5c5=9`. The omit-3 branch places two 5s in orange at `r2c5,r5c6` and 3 in both red seats at `r5c2,r8c5`. The omit-5 branch puts two 3s in orange at `r3c5,r5c6` and 5 in both red seats.

Drop `r6c2=2` and `r9c3=1` to obtain full boards for both exchange orientations. These boards agree with all remaining givens and differ only at the sixteen trade cells. Testing all 65,534 nonempty proper subsets of those cell changes yields zero valid boards.

```text
512679384384215967967438521458927613796153842231864759673541298845792136129386475
567219384312458967984673521458927613796135842231864759673541298845792136129386475
```

## Twenty-cell nine-digit exchange control

These valid full boards differ in exactly 20 cells and use all nine digits in the changed cells. The changed cells form one irreducible exchange. All 1,048,574 nonempty proper subsets of those changes were checked against the rows, columns and boxes, with zero valid partial swaps.

```text
861735249439216578527948361392487156678591432145362897756824913984173625213659784
628735491439216578571948362392487156865391247147562839756824913984173625213659784
```

The exchange also has a one-completion pencilmark control. Its escape is `r1c1=3` and both branches use `r1c5,r7c1` as red seats. Omitting 6 puts two 8s at `r1c3,r5c1`. Omitting 8 puts two 6s at `r1c2,r5c1`. An experimental detector with the twenty-cell nine-digit size enabled verifies the certificate on these supplied marks. The one-completion result here depends on the supplied marks.

```text
368 26 18 7 368 5 24 49 19
5 8 4 1 9 2 7 6 3
9 27 17 4 3 6 5 8 12
2 9 3 6 4 7 8 1 5
68 67 58 35 1 9 24 34 27
1 4 57 35 2 8 6 39 79
368 1 6 2 5 3 9 7 4
4 123456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789
1234579 123456789 123456789 123456789 123456789 123456789 123456789 123456789 123456789
```

The closest single-band givens replay has 34 givens, one solution and a full Basics stall with 32 open cells. It preserves both exchange fillings and both red seats. The four surplus trade marks are `r1c4=2`, `r2c3=2`, `r3c4=2` and `r3c6=9`. They leave the start-of-move certificate incomplete.

```text
000000000040300009067000000000420060021000047000001382004073106073195024019640730
```

The bounded search screened 247,223 clue sets across overlapping generation and mutation batches. It sampled one-band, two-band and three-band exchanges and tested nearby clue changes on the strongest seeds. None gave a twenty-cell nine-digit certificate immediately after full Basics on a unique-givens puzzle.

### Follow-up around the 34-given grid

On the solution of the 34-given grid, the only 2s that can directly block `r2c3=2` are `r1c3=2` and `r2c6=2`. Both are in the exchange. Adding either as a given would cut off one of its orientations. The outside clue `r7c4=2` directly blocks the extra 2s in `r1c4` and `r3c4`, and `r4c6=9` directly blocks the extra 9 in `r3c6`. Full Basics solves the grid when either outside clue is added on its own, or when both are added.

A batch of 62,270 clue variations anchored on those outside clues yielded five Basics stalls in unique puzzles. A separate search around alternate completions that preserve the trade and its red-seat locations tried 3,920 clue sets and reached 304 stalled checkpoints. Neither batch cleared all four marks while keeping the certificate. The 31-given variant below still has one solution. After full Basics it has 32 open cells and retains both fillings, both guards at `r1c2,r4c3`, and the same four surplus marks. StormDoku reports zero Double Guardian results at that checkpoint.

```text
000000000040300009067000000000420060021000047000001302000073106003195024019640730
```

### Proof with surplus marks inside the trade

Exact bivalue masks are sufficient to find the exchange, but a proof can use broader masks. Enumerate the assignments on the proposed trade cells from the current marks. Reject an assignment if it repeats a digit in any row, column or box, or conflicts with a placed value outside the trade. This is only a necessary test for extension to a full solution. Every full solution still supplies an assignment on the list.

The certificate requires every assignment to be one of the two switchable fillings, or one of the same fillings with the escape cell replaced by its escape digit. Verify separately that both switchable fillings fit the marks and preserve every affected house's digit set. The uniqueness premise excludes the two original fillings. In each retained branch, the omitted digit must occupy one outside seat in each escape house. If both branches require the same red seats, count those seats and the retained digit in orange as in the ordinary Double Guardian proof.

On the 34-given checkpoint, the trade cells in row-major order are `r1c13456789,r2c35678,r3c1456789`. There are exactly four assignments after the local house tests. None uses any of the four extra marks. Read the escape at the second position, `r1c3`.

| Escape | Trade assignments |
|---|---|
| 5 | `35914678867259582413` |
| 8 | `98567413582673914258` |
| 2 | `32914678867259582413` or `92567413582673914258` |

The omitted digit is 5 or 8. Both branches require their omitted digit in the same red seats, `r1c2,r4c3`. The local test retains the two switchable assignments with escape values 5 and 8. Expanding the scope to the entire top band leaves just two compatible band assignments, `352914678148367259967582413` and `982567413145382679367914258`, including outside placed-value restrictions. Both already have `r1c3=2`. This checkpoint demonstrates that the surplus-mark proof works. It also provides an ordinary band-assignment proof of the escape, so it cannot by itself establish that uniqueness is necessary for the deduction.

The twenty-cell pencilmark control above gives a separate test of the wider certificate. Widen `r1c3` from `18` to `128`. The added 2 survives the test against placed peers. The trade-only house test still returns exactly the same four assignments as before, in row-major trade order.

| Escape | Trade assignments |
|---|---|
| 6 | `62849171286532477539` |
| 8 | `86124927167854325397` |
| 3 | `32849171286532477539` or `36124927167854325397` |

Thus the widened state still has one completion, both original exchange orientations still fit the marks, and the orange/red branch counts remain valid.

### Automatic discovery and the uniqueness control

The Double Guardian button now uses compatible sector assignments to propose a trade, then exhaustively checks the original trade-cell marks against the two switchable fillings and the two escape branches. That second check rejects unsupported surplus marks. The search can certify the existing longer single-band sizes through 25 cells under the same rule.

On the 34-given example, run Basics and then Double Guardian. The button prints the following line. The listed house exclusions justify the trade, and the applied move removes 5 and 8 from `r1c3`.

```text
Strmckr's Double Guardian's: (123456789) 20-cell trade r13c1456789,r2c35678,r1c3; trade house compatibility excludes r13c4<>2, r2c3<>2, r3c6<>9; r1c3 must take 2 to break the swap; orange takes one copy of the retained digit in each affected house; omit 8 → 2×5 and 0×8 in orange r1c4,r2c3 & (8)r1c2 & (8)r4c3 or omit 5 → 2×8 and 0×5 in orange r1c9,r2c3 & (5)r1c2 & (5)r4c3 => r1c3=2
```

Remove `r4c5=2` and `r5c2=2` from the 34-given puzzle. The two full completions below obey the remaining givens, fit the original marks on every trade cell, and differ only at the twenty trade cells. One places 5 in `r1c3`. The other places 8 there. Each respects the same house rules on the trade. Uniqueness is the step that excludes both switchable fillings in the general certificate. The original 34-given checkpoint also admits the independent full-band proof described above.

The relaxed givens have 43 solutions. To replay the control as pencilmarks, start with the original post-Basics state and union each cell's marks with the values from the two boards below. Treat any widened placed cell as unplaced. The button still displays the surplus-mark proof on this control, and both boards satisfy the widened marks. Thus applying the uniqueness conclusion on that control would remove an escape candidate which occurs in a completion.

```text
325914678148367259967582413782439561531826947496751382854273196673195824219648735
928567413145382679367914258782439561531826947496751382854273196673195824219648735
```

### Larger surplus-mark controls

For each of the existing 21-, 22-, 23-, 24-, and 25-cell single-band pencilmark examples, add `1` to `r3c9`. The worker rediscovers the original trade and both Guardian branches, and lists `r3c9<>1` in the trade house-compatibility check. These are reproducible pencilmark controls through the 25-cell single-band ceiling. They widen the supplied marks and use the same discovery and certification path as the 34-given puzzle.

## Scope of the clue search

The initial constructive batches sampled 27,598 two-row shapes on 56 known solutions and produced 3,870 unique-givens clue sets around the shapes. Both batches retained some five-digit clue pools with one solution, but none of the generated checkpoints produced a five-or-more-digit move after Basics. None of the 6–8-digit maximal clue pools sampled in these batches was unique. A separate exploratory batch targeted three through five digits. These are sample results.

A follow-up join search attempted 14,540 clue variations around near matches and known higher-digit puzzles. It reached 58 mixed checkpoints with at least one trade on three or more digits and another count. None yielded a new higher-digit join. The earlier nine-digit puzzle was solved by full Basics, although its proof could be reached through a particular six-step sequence. The new 28-given puzzle above preserves the connected proof after full Basics.

The five-digit shared first-red fixture came from a new clue search that preserved the ten trade domains. A focused follow-up tested 1,031 variations around the two closest five-digit seeds. Fifteen checkpoints retained the five-digit trade domains and nine yielded a reported move. None gave a shared second red seat with multiple omission branches after Basics.

### Nine digits and at least 21 trade cells

The search combined mutations of the 21- and 22-cell pencilmark fixtures, fresh band trades, and pairs of completions from relaxed givens. The focused mutation passes made 44,704 clue-set attempts and reached 1,022 Basics stalls across overlapping runs. A separate search around the three closest 22-cell roots exhausted all sets differing from a root by at most four allowed clue changes, with at most three deletions. It entered the five-change range before its time limit. It encountered 2,346,386 distinct clue strings across the three roots and screened 159 stalled checkpoints after deduplicating the results of singles and checking uniqueness. A separate template run sampled 12,000 distinct completions for the published 23-, 24- and 25-cell trades. In each sample, the maximal set of givens that preserved the trade and red candidates admitted more than one completion. These limits bound the batches only.

The closest replay below has 27 givens, one completion, and 36 unsolved cells when StormDoku's Basics stalls. All intended 22-cell trade marks are present. The five surplus trade candidates are `r1c6=6`, `r2c2=6`, `r2c5=7`, `r3c5=7`, and `r3c6=6`. The omit-1 branch has `r6c2` as its only outside column seat. The omit-7 branch also has `r8c2=7`, so that branch cannot claim the shared second red seat from the count. The Double Guardian button produces zero results on this checkpoint. The 18-cell example above remains the verified nine-digit givens example with the shared seat and a two-orientation control.

```text
000020300000000000059000000080053020040001060002004850400030009001045006030802401
```

## Extension rules to test

| Extension | Certificate and current status |
|---|---|
| Matched candidate gaps | **Verified on the 29-given puzzle above.** The closed trade can be a naked N-set with different masks in different cells. For each paired position, the open cell's candidates restricted to the trade digits must match the closed cell's candidates. A completed all-trade filling can then still be exchanged. |
| Shared second red from compatible placements | **Verified and implemented.** The support-line count certifies a singleton seat when the supply exactly matches demand. If more lines have candidates, filter by compatible row, column and box placements for each omitted digit. Intersect the required red seats across surviving branches. Every shared outside seat can be counted as red, leaving N−1 minus the number of those seats in orange. |
| Several omitted digits | **Necessary rule proved.** If a branch omits a set of digits, every omitted digit needs its own first red placement and every required outside copy. Where seats overlap, use a matching with one assignment per cell. A failed matching rules out the branch. A matching that ignores box conflicts cannot establish that the branch is feasible. |
| Both trade lines open | **Sufficient count proved.** If a valid exchange is possible whenever both lines use the whole digit set, uniqueness forces an omission in at least one line. A digit omitted from both lines needs N outside copies in the selected perpendicular houses. A digit omitted from one line needs at least N−1. Which line omits it belongs in the branch data. |
| Retained digits inside the trade | **Projection tested.** When a shared red seat permits exactly one omission, the open trade must contain every retained digit plus one outside digit. The uncovered perpendicular house also fixes the omitted digit's position in the closed line once the outside copies are placed. A local assignment can check these constraints together. |
| Several escape cells in one exchange | **Open construction.** If completing the exchange would require every escape to take a trade digit, uniqueness requires at least one escape. A certificate must show which combinations actually break all valid exchanges before claiming red or orange placements. Three separate single-escape counts are already verified, and they establish a different condition. |
| Entanglement across larger digit sets | **Open givens target.** A sector or escape count can contribute its candidate assignments regardless of its digit set. Look for a joined removal requiring a constituent on three or more digits, then check every smaller group at the same Basics checkpoint. |
| Branching and cyclic joins | **Open fixture targets.** A failing spanning tree suffices even when the full compatibility graph has extra edges. Check for a three-arm four-count tree, or for a joint contradiction whose three-link trees all admit assignments. Earlier verified four-count examples have sufficient paths. |
