# Strmckr’s Double Guardian · Joining sector and escape counts

## Three necessary escape counts on unique givens

```text
007000590100590800508041070400056018051900407009008000070080030005100000000000004
```

This has 30 givens and one solution. StormDoku Basics stalls with 24 open cells and no naked or hidden singles. The three-escape result removes 2 from r6c7. Forcing r6c7=2 in the original givens gives zero solutions. The transpose also stalls at 24 open cells and gives r7c6 <> 2 on the givens `015400000000050700708019050050090010094500800001608000580040000907100300000870004`.

```text
236 4   7   8   236 23  5   9   1
1   23  236 5   9   7   8   4   236
5   9   8   236 4   1   23  7   236
4   23  23  7   5   6   9   1   8
8   5   1   9   23  23  4   6   7
7   6   9   4   1   8   23  5   23
26  7   4   26  8   9   1   3   5
36  8   5   1   367 4   67  2   9
9   1   236 236 267 5   67  8   4
```

| Count | Trade cells in order | Fillings | Escape | Orange seats | Red seats |
|---|---|---|---|---|---|
| A | r1c5 r1c6 r5c5 r5c6 | 2332 ↔ 3223 | r1c5=6 | r1c6 and r5c5 | Omit 2 gives r1c1=2 and r9c5=2. Omit 3 gives r1c1=3 and r8c5=3. |
| B | r2c2 r2c3 r4c2 r4c3 | 3223 ↔ 2332 | r2c3=6 | r2c2 and r4c3 | The omitted digit goes at r2c9 and r9c3. |
| C | r3c7 r3c9 r6c7 r6c9 | 3223 ↔ 2332 | r3c9=6 | r3c7 and r6c9 | The omitted digit goes at r3c4 and r2c9. |

In each count, omitting 2 gives two orange 3s and zero orange 2s. Omitting 3 gives two orange 2s and zero orange 3s. Each pair of switchable fillings preserves the used digit set of every affected row, column and box.

Assume r6c7=2. C cannot put an orange 2 at r6c9, so C omits 2 and requires a red 2 at r2c9. B shares that red seat and must also omit 2. This gives B a red 2 at r9c3 and an orange 3 at r2c2. Those placements block both of A's branches. A's omit-2 branch needs r9c5=2, which conflicts in r9. Its omit-3 branch needs r1c1=3, which conflicts in b1.

Each pair still has a compatible local assignment under the assumption. A and B can both omit 3 if C is dropped. A and C can both omit 2 if B is dropped. B and C can both omit 2 and share r2c9=2 if A is dropped. Type 5, extended Type 5 and Double Double do not yield this removal.

```text
Entangled Guardians: (23) r15c56 [escape (6)r1c5; orange r1c6,r5c5] + (23) r24c23 [escape (6)r2c3; orange r2c2,r4c3] + (23) r36c79 [escape (6)r3c9; orange r3c7,r6c9]; assume (2)r6c7: C omits 2 and requires red (2)r2c9; B must omit 2, forcing red (2)r9c3 and orange (3)r2c2; A's red seats (3)r1c1 or (2)r9c5 are blocked => r6c7<>2
```

## Four necessary mixed counts on unique givens

```text
000800790100590000090001000400700918081900405060000300004000000008100500900000004
```

There are 26 givens and one solution. StormDoku's Basics stalls at 28 open cells with zero naked singles and zero hidden singles. Entangled Guardians removes 2 from r4c2. The worker also reproduces r2c4 <> 2 on the transposed givens `010400009009086000000010480850790010090000000001000000700943050900100000000850004`.

```text
236 4   5   8   236 23  7   9   1
1   23  236 5   9   7   8   4   236
8   9   7   236 4   1   26  5   236
4   23  23  7   5   6   9   1   8
7   8   1   9   23  23  4   6   5
5   6   9   4   1   8   3   27  27
23  5   4   26  78  9   1   2378 267
236 7   8   1   236 4   5   23  9
9   1   236 236 78  5   26  78  4
```

| Count | Trade cells in order | Fillings | Orange | Red |
|---|---|---|---|---|
| A, sector | r1c5 r1c6 r5c5 r5c6 | 2332 ↔ 3223 | One copy of the omitted 2 or 3 at r2c9 in r23c123789 (b1+b3) | One copy at each of r1c1 and r3c4 |
| B, sector | r6c8 r6c9 r7c8 r7c9 | 2772 ↔ 7227 | Omit 2 gives one orange 2 in r89c123456 (b7+b8). Omit 7 gives an orange 7 at r8c2. | Omit 2 gives one red 2 at r7c1 or r7c4 and one at r8c8 or r9c7. Omit 7 gives red 7s at r7c5 and r9c8. |
| C, sector | r7c5 r7c8 r9c5 r9c8 | 7887 ↔ 8778 | One orange 7 at the placed r1c7 in r123456c79 (b3+b6) | Red 7s at r6c8 and r7c9. The open c8 has no outside 8, so the omit-8 branch is unavailable. |
| D, escape | r2c2 r2c3 r4c2 r4c3 | 3223 ↔ 2332 | Escape r2c3=6. Two orange copies of the retained digit at r2c2 and r4c3, and zero of the omitted digit. | Red r2c9 and r9c3 each take the omitted digit, either both 2 or both 3. |

Assume r4c2=2. D cannot put an orange 2 at r4c3, so D omits 2 and supplies a red 2 at r2c9. A uses the same placement as its orange 2, forcing red 2s at r1c1 and r3c4. C's red 7 at r7c9 blocks B's omit-7 branch, which needs r7c5=7. B must omit 2, but its row-7 red 2 seats at c1 and c4 are both blocked by A. Hence r4c2 <> 2.

| Count left out | A compatible local assignment of the other three under r4c2=2 |
|---|---|
| A | B puts 2 at r7c4, r8c8 and r9c3. C puts 7 at r6c8, r7c9 and r1c7. D puts 2 at r2c9 and r9c3, 6 at r2c3, and 3 at r2c2 and r4c3. |
| B | A puts 2 at r1c1, r3c4 and r2c9. C puts 7 at r6c8, r7c9 and r1c7. D puts 2 at r2c9 and r9c3, 6 at r2c3, and 3 at r2c2 and r4c3. |
| C | A puts 2 at r1c1, r3c4 and r2c9. B puts 7 at r7c5, r9c8 and r8c2. D puts 2 at r2c9 and r9c3, 6 at r2c3, and 3 at r2c2 and r4c3. |
| D | A puts 3 at r1c1, r3c4 and r2c9. B puts 2 at r7c1, r8c8 and r9c4. C puts 7 at r6c8, r7c9 and r1c7. |

No smaller guardian group, Type 5, extended Type 5 or Double Double yields this removal at the checkpoint. The sufficient tree for this proof is the path D–A–B–C. Forcing r4c2=2 into the starting givens yields zero solutions.

```text
Entangled Guardians: (23) r15c56 [orange r23c123789 (b1+b3)] + (27) r67c89 [orange r89c123456 (b7+b8)] + (78) r79c58 [orange r123456c79 (b3+b6)] + (23) r24c23 [escape (6)r2c3; orange r2c2,r4c3]; assume (2)r4c2: each three-count group fits; links A–B, A–D, B–C rule out every joint orange/red assignment => r4c2<>2
```

StormDoku also finds the same removal at the same checkpoint by using the escape form of A, with r1c5=6. This gives a second minimum-four proof, with two sector counts and two escape counts.

```text
Entangled Guardians: (27) r67c89 [orange r89c123456 (b7+b8)] + (78) r79c58 [orange r123456c79 (b3+b6)] + (23) r15c56 [escape (6)r1c5; orange r1c6,r5c5] + (23) r24c23 [escape (6)r2c3; orange r2c2,r4c3]; assume (2)r4c2: each three-count group fits; links A–B, A–C, C–D rule out every joint orange/red assignment => r4c2<>2
```

The givens were generated by picking sector and escape trade sets on solved grids, rejecting conflicts with protected naked pairs, and pruning clues from the remaining clue pool while preserving uniqueness. The hit came from a solved-grid variant that kept trade cells from a known example. Singles closure and then StormDoku's full Basics served as separate screens before the exact mixed-count search.

## Three necessary counts on unique givens

Paste the givens into StormDoku and run Basics to exhaustion.

```text
047800590100590800895001070400756918581900467060408300004080000008100709900005084
```

There are 42 givens and exactly one solution. Basics leaves 25 open cells, with zero naked and hidden singles. The joined deduction is **r4c2 <> 2**.

```text
236 4   7   8   236 23  5   9   1
1   23  236 5   9   7   8   4   236
8   9   5   236 4   1   26  7   236
4   23  23  7   5   6   9   1   8
5   8   1   9   23  23  4   6   7
7   6   9   4   1   8   3   25  25
23  7   4   26  8   9   1   235 256
236 5   8   1   236 4   7   23  9
9   1   236 236 7   5   26  8   4
```

The entries with one digit in this checkpoint are placed values. Each filling below uses the listed cells in order. Both fillings were checked against the pencilmarks and preserve the used digit sets in every affected row, column and box.

| Count | Trade cells in order | Filling 1 | Filling 2 |
|---|---|---|---|
| A, sector | r1c5 r1c6 r5c5 r5c6 | 2332 | 3223 |
| B, sector | r6c8 r6c9 r7c8 r7c9 | 2552 | 5225 |
| C, escape | r2c2 r2c3 r4c2 r4c3 | 3223 | 2332 |

A sector branch names a digit omitted from the open trade mini-line. It needs two red copies, one in the open line outside its box and one in the same box outside the open line. In the other two boxes of that band, one copy of the omitted digit is already supplied by the red seat in the open line. Exactly one more is needed in orange. C instead has two orange copies of the retained digit and two outside red copies of the omitted digit.

| Count and branch | Orange | Red |
|---|---|---|
| A omits 2 | One 2 in r23c123789 (b1+b3), forced to r2c9 | 2 at r1c1 and r3c4 |
| A omits 3 | One 3 in the same region, forced to r2c9 | 3 at r1c1 and r3c4 |
| B omits 2 | One 2 in r89c123456 (b7+b8) | 2 at one of r7c1 or r7c4, and one of r8c8 or r9c7 |
| C omits 2 | Two 3s at r2c2 and r4c3, zero 2s | 2 at r2c9 and r9c3 |
| C omits 3 | Two 2s at r2c2 and r4c3, zero 3s | 3 at r2c9 and r9c3 |

B can only omit 2. Both 5s in r7 are in the trade, so 5 has no outside seat in r7. After excluding peers of the two red 2s, the orange alternatives for B are as follows.

| B's first red 2 | B's second red 2 | B's orange 2 |
|---|---|---|
| r7c1 | r8c8 | r9c4 |
| r7c1 | r9c7 | r8c5 |
| r7c4 | r8c8 | r9c3 |
| r7c4 | r9c7 | r8c1 |

In C, the escape is r2c3=6. If it takes 2 or 3, the trade completes and the two fillings can be exchanged under the uniqueness premise. Once 6 occupies the escape, the other three trade cells reduce to the two orientations in the count table.

### The two links that make the deduction

1. Assume r4c2=2. The 2 in r4 eliminates the orange 2 at r4c3 in C's omit-3 branch. C therefore omits 2 and sends a red 2 to r2c9.
2. That red 2 occupies A's orange seat. A must omit 2 and put red 2s at r1c1 and r3c4.
3. B needs a red 2 in r7 at c1 or c4. A's red 2s block both columns. Therefore r4c2 <> 2.

The sufficient links form the path **C–A–B**. The full compatibility graph for this assumption also has a B–C edge.

### Why all three counts are needed

Each row shows a compatible local assignment under r4c2=2 after dropping one count. These assignments witness compatibility of the indicated counts.

| Drop | Compatible local assignments for the other two |
|---|---|
| A | B puts 2 at r7c4, r8c8 and r9c3. C puts 2 at r2c9 and r9c3, 6 at r2c3, and 3 at r2c2 and r4c3. Both counts can use the same r9c3=2. |
| B | A puts 2 at r1c1, r3c4 and r2c9. C puts 2 at r2c9 and r9c3, 6 at r2c3, and 3 at r2c2 and r4c3. |
| C | A puts 3 at r1c1, r3c4 and r2c9. B puts 2 at r7c1, r8c8 and r9c4. |

The research search also tested every available one- and two-count combination at this checkpoint. StormDoku’s Type 5, extended Type 5 and Double Double routes did not produce this removal. Forcing r4c2=2 in the givens gave zero completions in a separate exact solution count.

**StormDoku Eureka line**

```text
Entangled Guardians: (23) r15c56 [orange r23c123789 (b1+b3)] + (25) r67c89 [orange r89c123456 (b7+b8)] + (23) r24c23 [escape (6)r2c3; orange r2c2,r4c3]; assume (2)r4c2: C omits 2 and requires red (2)r2c9; A must omit 2, forcing red (2)r1c1 and (2)r3c4; B's red seats (2)r7c1 or (2)r7c4 are blocked => r4c2<>2
```

Run Basics, open Entangled Guardians, and select the result ending in `r4c2<>2`. The list also contains a sector-pair move with other removals.

The transposed givens also have one solution, stall with 25 open cells and zero singles, and give the transposed removal r2c4 <> 2.

```text
018450009409086000705010480850794010090500800001608005580943070907160008000870094
```

## Strmckr’s Pincer–Tuple Guardians

### Unique givens and both full-grid controls

Paste the 29 givens into StormDoku, run **Basics**, then use **Entangled Guardians**. The puzzle has exactly one completion. Basics stalls with 45 open cells and zero naked or hidden singles. The button produces the line below. Forcing any of its six removed candidates into the givens gives zero completions. Type 5, extended Type 5, and Double Double produce none of these six removals at this checkpoint.

```text
500000340000506970400300000000408009000000804800002030002060403005100002360020091
```

```text
Strmckr’s Pincer–Tuple Guardians: purple (12) r34c78 + grey (123) r24c123; orange r56c123456 takes 2 copies or 1 copy with 2 red copies in r4c123456,b6p456789; check the remaining digits by house matching; assume (2)r2c1 or (3)r2c2 or (1)r2c3 or (3)r4c3 or (7)r4c5 or (7)r5c3: either swap alone is avoidable, but every compatible tuple placement allows at least one swap => r2c3<>1, r2c1<>2, r2c2<>3, r4c3<>3, r4c5<>7, r5c3<>7
```

The green tuple is `{1,2,3}` in `r2c123` and `r789c9`. The upper purple `{1,2}` pair is in `r3c78`. The grey exchange swaps the values in `r2c123` and `r4c123` column by column whenever both triples contain `{1,2,3}` and the swapped values fit their marks. The orange region is `r56c123456` and the red arms are `r4c123456` and `r56c789`.

After placing the three tuple digits, the search checks that each remaining digit can appear once in every row, column and box, and that each house's remaining cells can match its remaining digits. It intersects the candidate supports of those house matchings before repeating the check. These are necessary conditions on a completion, so testing them cannot discard a valid completion. Seven projected placements survive. One avoids both exchanges, four permit only purple, and two permit only grey. Each of the six candidates in the Eureka line is supported in at least one purple-only placement and one grey-only placement. The sole placement that avoids both exchanges supports none of them.

| Example placement under r4c5=7 | Orange 1 | Orange 2 | Row-arm red 1 and 2 | Box-arm red 1 and 2 |
|---|---|---|---|---|
| Purple only | r5c1, r6c5 | r5c2, r6c6 | Neither | Neither |
| Grey only | r5c5 | r6c6 | r4c1=1, r4c2=2 | r6c7=1, r5c8=2 |

In both rows of the table, 3 has one orange copy at `r5c6` and two red copies at `r4c3` and `r6c8`. Purple swaps `12/21` with `21/12` in `r3c78/r4c78`. Grey swaps `231/123` with `123/231` in `r2c123/r4c123`.

For a full-grid control, assume `r4c5=7`. Remove only `r5c7=8` from the givens to get the two purple completions below. They differ only in the purple cells and keep grey broken. Remove only `r3c1=4` from the original givens to get the two grey completions. They differ only in the green and grey cells and keep purple broken. These relaxed givens give full witnesses for the two separate possibilities. The placement-class test above establishes that both swap exclusions are needed in the actual puzzle's certificate.

```text
Purple A 578291346231546978496387125653478219127953684849612537712869453985134762364725891
Purple B 578291346231546978496387215653478129127953684849612537712869453985134762364725891
Grey A   579281346231546978648397215123478659756913824894652137912765483485139762367824591
Grey B   579281346123546978648397215231478659756913824894652137912765483485139762367824591
```

The hit came from a systematic search close to the two strongest earlier clue sets. The batch attempted 3,581 clue strings and replayed 332 Basics-stalled checkpoints before the hit. The transposed pencilmark state yields all six transposed removals.

### Original pencilmark fixture

This pencilmark fixture uses the original diagram's coordinates. The two green tuples are `{1,2,3}` at `r2c123` and `r789c9`. Blue has `r1c7=3` and `r1c8=9`. The right green tuple excludes 1, 2 and 3 from the rest of c9. The left green tuple excludes them from the rest of r2. In b3, the 1 and 2 cannot use the blue cells, so they must occupy `r3c78`.

```text
6 5 58 12 14 27 3 9 47
23 13 12 9 8 47 456 57 56
49 49 7 5 6 3 12 12 8
23 1358 126 4 7 89 126 1258 569
479 156 689 12 23 58 468 37 479
79 14 258 6 13 589 148 23 579
1 69 69 7 24 24 58 58 3
5 2 3 8 9 6 7 4 1
8 7 4 3 5 1 9 6 2
```

Paste as pencilmarks and use **Entangled Guardians** at this state. A separate count found one completion of the supplied marks. Basics consumes the target in this earlier fixture. The givens example above uses a different puzzle and a stronger placement check.

```text
Strmckr’s Pincer–Tuple Guardians: purple (12) r34c78 + grey (123) r24c123; orange r56c123456 takes 2 copies or 1 copy with 2 red copies in r4c123456,b6p456789; assume (4)r6c2: either swap alone is avoidable, but every compatible tuple placement allows at least one swap => r6c2<>4
```

### Orange and the two red arms

Orange is `r56c123456`. The red arms are `r4c123456` and `r56c789`. For each tuple digit, the band has exactly three copies. If that digit is in the intersection `r4c789`, it occupies two orange seats and zero red seats. If it is outside the intersection, it occupies one orange seat and one red seat in each arm. The green tuple excludes all three digits from the c9 red cells.

| Tuple placement class under r6c2=4 | Orange seats for 1 | Orange seats for 2 | Red copies for 1 and 2 |
|---|---|---|---|
| Purple can exchange, grey cannot | r5c2, r6c5 | r5c4, r6c3 | Zero for each |
| Grey can exchange, purple cannot | r5c4 | r5c5 | One in each red arm per digit |

In the second class, the box arm has `r6c7=1` and `r6c8=2`. The row arm has 1 and 2 in the grey triple. In the two orientations of that triple, the row-arm placements are either `r4c2=1,r4c3=2` or `r4c3=1,r4c1=2`.

The search enumerates placements of 1, 2 and 3 with one copy of each in every row, column and box, no shared cell, and every cell restricted to the tuple occupied. There are five placements on these marks. Only one avoids both exchanges, and it puts `1` in `r6c2`. Under `r6c2=4`, two placements allow purple only and two allow grey only. Each prohibited exchange preserves the digit sets in all affected houses and fits the marks. A unique puzzle cannot realize either exchange. The one surviving placement therefore eliminates 4.

### Separate controls

Relax `r1c2` from `5` to `58` in the pencilmark control. Both pairs below have `r6c2=4`. The first pair differs only in purple and keeps grey broken. The second differs only in `r2c123/r4c123` and keeps purple broken.

```text
Purple A 685142397231987456497563128356478219918235674742619835169724583523896741874351962
Purple B 685142397231987456497563218356478129918235674742619835169724583523896741874351962
Grey A   685217394231984576497563218312479685756128439948635127169742853523896741874351962
Grey B   685217394312984576497563218231479685756128439948635127169742853523896741874351962
```

The switchable purple values are `12/21` and `21/12` in `r3c78/r4c78`. The switchable grey values are `231/312` and `312/231` in `r2c123/r4c123`. Avoiding purple alone keeps the grey control. Avoiding grey alone keeps the purple control. The relaxed state has seven completions. The controls demonstrate the independent need for both exclusions in the certificate without claiming multiple solutions for the one-completion fixture.

### Search for a givens puzzle

Five bounded generation and mutation passes screened 48,665 clue strings and reached 2,361 Basics-stalled checkpoints across overlapping runs. At 465 checkpoints there were placements allowing only purple and placements allowing only grey, but no candidate required the two exclusions together. At the closest replay below, the 29 givens give one solution. StormDoku's full Basics stalls with 46 open cells and zero naked or hidden singles. The tuple has 25 candidate-compatible placements that avoid both exchanges, eight that allow only purple and four that allow only grey. The 25 placements still support every candidate shared by the two exchange classes.

```text
500000340000506970400300000000408009050000800800002030002060403005100002360020091
```

A follow-up checked whether placements of the other six digits could rule out some of the surviving tuple placements. Its closest near miss had 30 givens, one solution, and 41 open cells after Basics. A single matching pass leaves six placements that avoid both exchanges, four that allow only purple, and two that allow only grey. All 28 false candidates shared by the two exchange classes still have support among the six placements that avoid both. The button reports no Pincer–Tuple Guardians move on that grid.

Five follow-up passes attempted 49,160 clue strings and reached 2,296 Basics-stalled checkpoints across overlapping runs. The passes varied the givens around both trade sets, allowed the green column tuple to remain open, and tested the remaining-digit and house-matching checks. A separate completion-pair generator sampled 52,000 starts, found nine uniquely solvable maximal clue sets preserving the targeted marks, and reached 23 Basics-stalled checkpoints after pruning those clues. No joined removal qualified in these batches.

```text
500000340000506970400300000000008009050003800800002030710060403005100002360020091
```

## Three-exchange Pincer–Tuple Guardians control

This is a pencilmark control with 14 full completions. It isolates the three exchange prohibitions and shows why banning any pair is insufficient for the assumption `r8c5=9`. The later 29-given example below reproduces the same three-exchange logic after Basics.

```text
58 58 6 17 127 27 3 9 4
123 12 13 6 4 9 5 78 78
479 79 479 5 8 3 12 12 6
2368 1289 12379 39 267 4 126 1278 5
236 137 5 139 127 68 4 237 89
1238 4 279 129 5 678 16 23 789
347 23 247 8 367 267 9 5 1
179 6 12 27 29 5 8 4 3
59 359 8 4 39 1 7 6 2
```

The purple pincer is on `r34c78` for {1,2}, and the grey tuple exchanges `r2c123` with `r4c123` for {1,2,3}. The third exchange is the {2,3} rectangle in `r56c18`. Its cells cross two stacks within the middle band. For each exchange, the two fillings preserve the used digit sets in every affected row, column and box.

| Exchange | Cell order | Filling A | Filling B |
|---|---|---|---|
| Purple | r3c7 r3c8 r4c7 r4c8 | 2112 | 1221 |
| Grey | r2c1 r2c2 r2c3 r4c1 r4c2 r4c3 | 213321 | 321213 |
| Third | r5c1 r5c8 r6c1 r6c8 | 2332 | 3223 |

Orange is `r56c123456`. The red arms are `r4c123456` and `r56c789`. The first full witness in each pair below supplies the following orange and red placements.

| Sole available exchange | Digit | Orange | Row red | Box red |
|---|---|---|---|---|
| Purple | 1 | r5c4, r6c1 | — | — |
| Purple | 2 | r5c5, r6c3 | — | — |
| Purple | 3 | r5c2 | r4c4 | r6c8 |
| Grey | 1 | r5c5 | r4c3 | r6c7 |
| Grey | 2 | r6c4 | r4c2 | r5c8 |
| Grey | 3 | r5c4 | r4c1 | r6c8 |
| Third | 1 | r5c2, r6c4 | — | — |
| Third | 2 | r5c1 | r4c5 | r6c8 |
| Third | 3 | r6c1 | r4c4 | r5c8 |

Forcing `r8c5=9` into these marks leaves exactly 12 completions. Six allow only purple, four allow only grey, and two allow only the third rectangle, among the three listed exchanges. Each pair below agrees with the supplied marks and has `r8c5=9`. Swapping one pair does not activate either of the other two exchanges.

```text
Purple A 586712394213649587479583216897364125635128479142957638324876951761295843958431762
Purple B 586712394213649587479583126897364215635128479142957638324876951761295843958431762
Grey A   586127394213649578497583216321974685675318429849256137734862951162795843958431762
Grey B   586127394321649578497583216213974685675318429849256137734862951162795843958431762
Third A  856712394123649587974583216689324175215976438347158629432867951761295843598431762
Third B  856712394123649587974583216689324175315976428247158639432867951761295843598431762
```

The finite placement test enumerates separate row, column and box placements of {1,2,3}, rejects overlapping placements, and checks the remaining digits and their house matchings. Under the assumption there are eight placements that permit purple or grey and two that permit neither of those. Those last two permit the third rectangle. For each pair of prohibitions a full witness above remains, so the three-exchange count cannot be reduced to any pair of these three. This is a control for the logical construction. The published two-exchange givens still provide the button-reproducible puzzle.

### Givens search

The search sampled 38,000 starts to build three separate swap controls on common pencilmarks. It produced three control sets with full witnesses for each of the three exchanges. A separate givens search mutated known checkpoints, generated clues around the three trade sets, and systematically checked clue edits around the best near matches. Including the targeted follow-up and the additional check that pairs of remaining digit placements can coexist, the bounded passes inspected 184,162 clue strings and reached 6,468 Basics-stalled checkpoints across overlapping runs.

The verified givens puzzle below has 29 givens, one completion, and 46 open cells with no naked or hidden singles after StormDoku's full Basics. Use `r24c23` as the third exchange alongside purple `r34c78` and grey `r24c123`. Under `r5c5=1`, each pair of prohibitions leaves a compatible witness. The combined placement and house-matching check rejects the last two placements that avoid all three exchanges. The button returns `r5c5<>1`.

```text
500200340000506970400300000000408009000000804800000030002060403905100002060020091
```

Each of the three full-grid controls drops one given and assumes `r5c5=1`. Dropping `r5c9=4` leaves the purple pair below. Dropping `r4c9=9` leaves the grey pair. Dropping `r1c1=5` leaves the third-exchange pair. Each control preserves the other two exchanges as broken.

```text
Purple A 598271346123546978476389125637458219249613857851792634712965483985134762364827591
Purple B 598271346123546978476389215637458129249613857851792634712965483985134762364827591

Grey A   598271346123546978476389215231498657659713824847652139712965483985134762364827591
Grey B   598271346231546978476389215123498657659713824847652139712965483985134762364827591

Third A  796281345213546978458397216631478529527913864849652137182769453975134682364825791
Third B  796281345231546978458397216613478529527913864849652137182769453975134682364825791
```

The exact StormDoku output is

```text
Strmckr’s Pincer–Tuple Guardians: purple (12) r34c78 + grey (123) r24c123 + third (13) r24c23; orange r56c123456 takes 2 copies or 1 copy with 2 red copies in r4c123456,b6p456789; check remaining digit matches in c7 and r3+c2; assume (1)r5c5: every pair of exchange prohibitions leaves a compatible placement; all three leave none => r5c5<>1
```

### Four-swap extension search

The next extension treats each additional exchange as a vertex in the same compatibility graph. A qualifying four-swap certificate needs a witness for every three-exchange subset and no witness after all four are prohibited. I checked the current Examples catalogue and found no additional four-swap record. The three-swap givens puzzle remains the largest verified Pincer–Tuple example.

The search target is therefore a four-vertex cover condition. For each assumed candidate, retain only placements that satisfy the remaining digit matchings. Record which exchanges each placement permits. Every three-swap subset must have at least one placement that permits its omitted exchange, while the full four-swap set must have none. A result should also be checked against all pairs and all ordinary uniqueness techniques before it is promoted to the button.

The initial catalogue scan found one two-exchange pencilmark record on imported marks. The three-swap givens example is verified by running full Basics and passing the resulting candidates to the Entangled Guardians worker.

A follow-up probe tested a fourth aligned exchange on the same three-digit pincer. At the verified `r5c5=1` checkpoint, the extra rectangles `r25c12` and `r56c26` occur in projected placements. Neither has a placement in which it is the only available exchange among itself and the three in the existing proof. The fourth-exchange search tested 32,163 clue strings and 1,708 preliminary Basics stalls across overlapping passes. It found no four-exchange certificate within this geometry and matching scope. An independent pass for a different third exchange tested 21,392 clue strings and 968 preliminary stalls. Its nearest replay, `500000340000506970400300000000008009050000804800002030002060403905100002060020091`, has 29 givens, one completion, and 45 open cells after full Basics. It still permits three projected placements that avoid all three exchanges under `r5c3=7` with `r24c12` as the third trade. The button gives no result at that checkpoint.

A final pass around that near miss tried up to three matching checks, including pairs of disjoint houses with peer constraints between them. Across 16,331 clue strings and 655 preliminary stalls, it found no qualifying alternate third exchange.

### Four-digit two-row exchanges

A direct extension of the grey exchange from three to four columns has a restriction. If the rows are in different bands, each affected box must receive exactly the digit set it gives up. A stack containing just one chosen column would therefore require that column's two occupants to be equal, contrary to the column rule. Four columns must split as two plus two across two stacks. Each stack can then switch independently, so the four-column exchange decomposes into two rectangles.

If the rows are in the same band, the column exchanges leave the contents of each box unchanged. A four-digit exchange of this form must still touch all three stacks. If it used only two stacks, both copies of every trade digit in the two selected rows would lie in those two stacks. The third row would have to put all four trade digits in the remaining box's three cells.

Here is a same-band eight-cell control on `r12c1247`. Across `c1,c2,c4,c7`, row 1 switches `1324 ↔ 2431` and row 2 switches `2431 ↔ 1324`. The column swaps act on the digits as the single cycle `1 → 2 → 3 → 4 → 1`. All 14 nonempty proper subsets of the four column swaps were checked, and every one violates a house. Both complete boards are valid and differ only in those eight cells.

```text
135267489246389157789145236361824975527931864498576312653412798874693521912758643
245367189136289457789145236361824975527931864498576312653412798874693521912758643
```

These boards provide the exchange control for a wider tuple.

The eight-cell exchange also has a unique-givens example. Load the 28 givens below and run Basics. StormDoku stalls with 43 open cells and no naked or hidden singles. The new clue set was found by modifying a relabelled four-digit example to put the exchange on the target coordinates. Its checkpoint admits both specified trade fillings.

```text
008070065009050000700000000007030020000001070096800003003580019900000000081693002
```

The only omission branch is 3. It requires two orange copies in `r35c1247`, plus red copies at `r2c8` and `r8c7`. The solution puts the orange 3s at `r3c4` and `r5c1`. Forcing any one of the five removed candidates into the givens gives zero solutions.

```text
Strmckr's Double Guardian's: (1234) eight-cell trade r12c1247; orange r35c1247 (r3+r5) each digit needs 4 copies in c1,c2,c4,c7; an omitted digit needs 2 in orange and both red seats; omit 3 → 2×3 in orange & (3)r2c8 & (3)r8c7 => r8c7<>4568, r2c8<>8
```

For full-board switch witnesses on these givens, drop `r3c1=7` and `r6c9=3`. Both boards below satisfy every remaining given and differ only on `r12c1247`. They realize the original `1324/2431 ↔ 2431/1324` cycle.

```text
138279465249356187675148293817435926352961874496827351723584619964712538581693742
248379165139256487675148293817435926352961874496827351723584619964712538581693742
```

## A sector count joined to a six-cell escape trade

```text
030807000609030780000000060090300070000000904000050006043070100000000050500004007
```

This 24-given puzzle has one solution. Basics stalls with 32 open cells and zero singles. The sector uses {6,7} and the six-cell trade uses {1,2}, with a 7 as the escape. The join removes 6 from r5c2.

| Trade cells in order | Filling 1 | Filling 2 |
|---|---|---|
| r5c2 r5c3 r8c2 r8c3 | 6776 | 7667 |
| r5c5 r5c8 r6c4 r6c8 r8c4 r8c5 | 211221 | 122112 |

Both pairs preserve each affected house’s used digit set. The orange region of the sector is r46c456789 (b5+b6). Omitting 6 requires one orange 6 at r4c6 and red 6s at r5c4 and r4c3. Omitting 7 requires one orange 7, supplied by the placed r4c8=7, and red 7s at r5c4 and one of r6c1 or r6c2.

The six-cell proof forces r6c4=7. Omitting 1 in that proof puts two orange 2s at r6c8 and r8c4, and two red 1s at r6c2 and r3c4. Omitting 2 puts two orange 1s and two red 2s in the same respective seats. The escape 7 at r6c4 blocks the sector’s red 7 at r5c4. The sector must therefore omit 6 and put a red 6 at r5c4. This removes 6 from r5c2. It also forces r4c3=6, removing 1 and 2 there.

Each count separately admits the three tested candidates r5c2=6, r4c3=1 and r4c3=2 as local assignments. Forcing any one of them in the givens gave zero solutions. StormDoku’s current Entangled Guardians button returned no moves on this checkpoint. The transposed givens independently reproduce the first removal as r2c5 <> 6.

## Four-count path and an orange-to-red pair

The earlier four-count grid has 32 givens, one solution, and 28 open cells with zero singles after Basics.

```text
500800004420006381089100000000208693000040000093000842602001030000400000004003106
```

This is the exact current StormDoku line for the four-count removal. The links A–B, C–D and B–D form a sufficient path A–B–D–C.

```text
Entangled Guardians: (59) r27c45 [orange r89c123789 (b7+b9)] + (59) r29c45 [orange r78c123789 (b7+b9)] + (17) r46c15 [orange r123789c46 (b2+b8)] + (57) r79c24 [orange r123456c56 (b2+b5)]; assume (7)r7c2: A requires (9)r7c9, forcing (5)r8c8 in B; C requires (7)r6c6, forcing (5)r8c6 in D; (5)r8c8 conflicts with (5)r8c6 => r7c2<>7
```

The same checkpoint also gives the research removal r6c5 <> 1 from C and D. C requires red r6c6=7. D needs one orange 5, with r6c5 and r6c6 as its only viable orange seats. Assuming r6c5=1 blocks the first seat and C blocks the second. Each count separately admits the assumption, and forcing r6c5=1 gives zero completions.

## Extending the proof

### Four-count detector fixture with a single escape

This is a pencilmark fixture for the detector. One-digit entries are placed values. Moving from the original givens through Basics removes a required candidate for this proof. In particular, the closed {5,9} pair at r2c45 locks a 5 in b2 on r2, so Basics removes the escape trade's red 5 at r3c5.

```text
5 1 6 8 3 27 9 27 4
4 2 7 59 59 6 3 8 1
3 8 9 1 257 4 257 6 57
17 457 45 2 157 8 6 9 3
2 6 8 3 4 9 57 1 57
17 9 3 6 157 57 8 4 2
6 357 2 579 589 1 4 357 589
89 37 1 4 6 257 257 237 89
89 47 45 579 25789 3 1 257 6
```

| Count | Orange | Red |
|---|---|---|
| A (59) r27c45 | One copy of the omitted digit in r89c123789 (b7+b9) | Omit 5 gives one seat from r7c289 and one from r8c6 or r9c45. Omit 9 gives r7c9 and one of r9c45. |
| B (59) r29c45 | One copy of the omitted digit in r78c123789 (b7+b9) | Omit 5 gives one of r9c38 and one of r7c45 or r8c6. Omit 9 gives r9c1 and one of r7c45. |
| C (17) r46c15 | One 7 in r123789c46 (b2+b8) | Omit 7 gives one of r3c5 or r9c5 and r6c6. |
| D (57) r35c79 | Escape r3c7=2. Two copies of the retained digit in r3c9 and r5c7, and zero copies of the omitted digit. | Omit 5 gives two 5s at r3c5 and r8c7. Omit 7 gives two 7s at those same seats. |

The two switchable fillings in each trade, read in row-major cell order, are A `5995 ↔ 9559`, B `5995 ↔ 9559`, C `1771 ↔ 7117`, and D `5775 ↔ 7557`. Each exchange preserves the used digit sets in its affected houses.

Assume r7c4=5. A must omit 9, so its red r7c9=9 blocks B's omit-9 branch, which would need an orange 9 at r8c9. B then needs an orange 5 at r8c7. Under the assumption C needs a red 7 at r3c5. D has no branch left. Its omit-5 branch conflicts with C at r3c5, and its omit-7 branch conflicts with B at r8c7.

The links A–B, B–D and C–D suffice. Every three-count subset has a compatible local assignment with the candidate assumed. The worker suppresses matches from Type 5, extended Type 5 and Double Double.

The follow-up givens search covered at least 23,125 recorded clue variations and catalogue checks across overlapping batches. It evaluated at least 542 checkpoints with four mixed counts after Basics. Those samples yielded no verified minimum-four deduction from givens. The fixture above verifies detector behavior on the supplied pencilmarks.

| Count dropped | Compatible local assignments with r7c4=5 |
|---|---|
| A | B puts 9 at r9c1, r7c5 and r8c9. C puts 7 at r3c5, r6c6 and r9c4. D puts 7 at r3c5 and r8c7, 2 at r3c7, and 5 at r3c9 and r5c7. |
| B | A puts 9 at r7c9, r9c5 and r8c1. C puts 7 at r3c5, r6c6 and r9c4. D puts 7 at r3c5 and r8c7, 2 at r3c7, and 5 at r3c9 and r5c7. |
| C | A puts 9 at r7c9, r9c4 and r8c1. B puts 5 at r9c3, r7c4 and r8c7. D puts 5 at r3c5 and r8c7, 2 at r3c7, and 7 at r3c9 and r5c7. |
| D | A puts 9 at r7c9, r9c5 and r8c1. B puts 5 at r9c3, r7c4 and r8c7. C puts 7 at r3c5, r6c6 and r9c4. |

```text
Entangled Guardians: (59) r27c45 [orange r89c123789 (b7+b9)] + (59) r29c45 [orange r78c123789 (b7+b9)] + (17) r46c15 [orange r123789c46 (b2+b8)] + (57) r35c79 [escape (2)r3c7; orange r3c9,r5c7]; assume (5)r7c4: each three-count group fits; links A–B, B–D, C–D rule out every joint orange/red assignment => r7c4<>5
```

### General join rule

For each certified count, enumerate the allowed assignments to its required orange and red seats. In an escape count include the forced escape assignment. Reject a selection when its assignments put different digits in one cell or repeat a digit in a shared house. The same cell with the same digit can satisfy two counts. That equality matters in the necessity checks above.

An assumed candidate is eliminated if every joint selection fails. This follows because a completion under that assumption would supply a compatible selection across all the counts. A solution count verifies a fixture independently.

On a tree, work from the leaves toward the root. An option at a node survives if it has a compatible surviving option in each child subtree. If the root has no option, the assumed candidate fails. In a network with extra links, a failing spanning tree is enough for a deduction. If the tree passes, the remaining links may still rule out its selections. A branching four-count tree could have three options at its center, each blocked by a different leaf. That gives a search criterion for a four-count proof with three necessary arms.

A five-count extension can also come from a capacity limit. If five distinct required orange or red copies of one digit belong to five different rows, they must use five different columns. They cannot fit if the five requirements collectively offer only four columns. For example, the abstract column lists `{1}, {1,2}, {2,3}, {3,4}, {4}` have that defect, while every group of four has a matching. To use this in Sudoku, each row obligation and its seat list must first be proved from its count. The lists are a proof target for the search.

### Current extrapolation boundary

The implementation now covers ordinary Double Guardian counts, shared red-seat variants, multiple escape counts, Entangled Guardians trees, and the verified three-exchange Pincer–Tuple form. It does not yet claim a four-exchange or five-exchange givens result. Those require a general minimal-blocking-set search over exchange vertices and capacity matchings, rather than adding another fixed branch to the current three-exchange detector.

The next useful search object is a demand hypergraph. A vertex is one switchable filling. An edge records a set of orange and red placements that can coexist. A candidate is eliminated when every completion of the demand hypergraph contains at least one forbidden exchange, while every proper exchange subset still has a witness. This single representation covers the existing three-swap proof, four-count trees, shared red seats, and the proposed capacity defects.

For the two-row sector exchange on N digits, an omitted digit needs N copies across the N perpendicular houses. One is in the closed trade row. Of the N−1 outside copies, N−2 are orange and one is the second red copy. The first red copy is in the open row outside the selected perpendicular houses. This gives the same join rule for larger digit sets. The specific two-row form has at most seven rows outside the trade, and the open row needs an outside red seat. Both conditions give N ≤ 8 for this form. Larger or differently arranged exchanges require their own count certificate.

## Bounded search results

- A follow-up search targeted four single-escape counts. Protected clue generation and a branch-first search produced 2,428 unique-givens checks across overlapping batches. A separate pass attempted 4,270 nearby clue variations and reached 214 Basics-stalled checkpoints after deduplication and uniqueness checks. None of these checkpoints retained four escape certificates.
- One targeted construction packs four disjoint rectangles on one common pair, with one shared red seat at each link of a chain and identical red seats in both omission branches. Preserving the marked alternatives forbids clues of both trade digits. The trade positions already need both digits, and the remaining positions either need both digits as red candidates or would block an endpoint red candidate if given. Swapping the two digits in a full solution therefore preserves all eligible clues. This obstruction applies to that construction.
- A second packing used branch-specific red seats so that one clue could break the common-pair symmetry. It produced 130 uniquely solvable maximal clue sets and 2,075 unique-givens subsets across the sample. Its 262 deduplicated Basics-stalled checkpoints yielded zero states with all four escape certificates.
- A seeded five-count pass tried 3,200 mutations and random starts in addition to its seeds. It accepted 1,461 distinct uniquely solvable givens, of which 355 stalled in the preliminary Basics pass and 23 reached the full joint search for a five-count candidate. It yielded no verified minimum-five elimination.
- A separate four-count pass tried 2,400 mutations plus seeds. It accepted 651 unique givens, with 228 preliminary stalls and 34 candidates reaching the full joint search. It yielded no minimum-four example with a sufficient branching star.
- Two higher-digit passes used 2,400 and 2,000 mutations plus seeds. A separate catalogue scan checked 57 uniquely solvable givens, 47 of which stalled under full Basics. These passes yielded no new joined deduction with a constituent trade on four or more digits. The existing four-digit sector example still works independently.
- The larger-trade pass built givens around the specific StormDoku 21–29-cell pencilmark fixtures. It sampled up to 16 puzzle completions per fixture. For each completion it first kept every possible clue that preserved both switchable fillings, the escape and the required red candidates. For 21 and 22 cells, uniqueness survived this test for six and four completions respectively. The search tried 600 and 400 unique clue subsets respectively, with no 21+ cell escape move surviving full Basics. At 23–29 cells, the fixture completion already had multiple givens-only solutions even with every such clue present. Removing clues from those particular supersets cannot restore uniqueness.

