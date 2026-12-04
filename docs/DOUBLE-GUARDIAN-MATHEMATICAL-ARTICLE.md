# Strmckr’s Double Guardian

## A set-theoretic uniqueness certificate for Sudoku

### Statement

Let `P` be a classic Sudoku candidate state and let `T` be a set of unresolved cells. A Double Guardian certificate consists of two assignments `A` and `B` on `T` such that:

1. Every trade cell admits both assigned values.
2. Every affected row, column, and box receives the same digit set from `A` and `B`.
3. After removing the escape cell `e`, the row and column implications connect every remaining trade cell in both directions.
4. The escape has candidates `{a,b,x}`, while its trade component uses only `{a,b}`.
5. The two pincer houses through `e` each have exactly one outside seat for the branch digit.
6. The orange cells have the forced minimum and maximum count for the retained branch digit.

The two fillings are therefore interchangeable. If a completion contains either filling, replacing it with the other preserves every Sudoku constraint and creates a second completion. Under the uniqueness premise, the trade cannot be completed in either orientation. The escape must take `x`, and the two outside guardian seats must lose `x`.

The logical result is

```text
e <> a,b
guardian-row <> x
guardian-column <> x
```

The visible diagram is a finite certificate for this set exchange. The proof is the invariant of the row, column, and box projections, together with the forced cardinalities in the two pincer houses.

### Identification algorithm

The StormDoku Double Guardian search now performs two complementary searches.

The established structural pass scans the encoded mini-line, larger-digit row/column, single-band, and two-band forms. It certifies box preservation, escape-peer absence, implication reachability, orange counts, and red singleton seats.

The exploratory pass starts at every three-candidate escape and tests each pair of its candidates. It follows every connected cell whose domain is exactly that pair. It then rejects a component unless both assignments preserve every affected row, column, and box, both implication directions reach the whole component after deleting the escape, the escape pair has no peer in the trade, and both pincer houses have one outside branch seat.

This is deterministic candidate-set search. It does not assume a visual rectangle, and it does not generate a random solution while solving a user’s grid. The separate research batch generates candidate fixtures for catalogue construction.

### Bounds and complete verified ranges

| Trade footprint | Minimum | Excluded sizes | Largest verified form | Catalogue |
|---|---:|---|---:|---|
| One band | 4 | 5 | 25 | [one-band catalogue](DOUBLE-GUARDIAN-ONE-BAND.md), [original catalogue](DOUBLE-GUARDIAN.md) |
| Two bands | 6 | 4 and 5 | 53 | [two-band catalogue](DOUBLE-GUARDIAN-TWO-BANDS.md), [follow-up catalogue](DOUBLE-GUARDIAN-FOLLOW-UP.md) |
| Three bands | 10 | 4–9 | 79 | [three-band catalogue](DOUBLE-GUARDIAN-THREE-BANDS.md), [original catalogue](DOUBLE-GUARDIAN.md), [follow-up catalogue](DOUBLE-GUARDIAN-FOLLOW-UP.md) |

The one-band minimum is four because each changed row and column needs at least two changed cells. A five-cell trade can occupy at most two rows and two columns, which provides only four row/column intersections. A one-band trade cannot remain in one band after transposition because that would place it in one box. The retained orange digit would then need two occurrences in that box.

For two bands and two stacks, the footprint graph has four vertices. A connected trade needs at least three occupied boxes, and each occupied box needs at least two changed cells, giving six. The six-cell witness is in the two-band catalogue.

For three bands and three stacks, the footprint graph has six vertices. A connected trade needs at least five occupied boxes, and each needs at least two changed cells, giving ten. The ten-cell witness in the three-band catalogue attains this bound.

The single-band 25-cell ceiling follows from the three-row cycle count. At 26 cells exactly one cell is unchanged. Counting clockwise row cycles in the stack containing that cell gives one modulo three, while the other stacks require zero or two modulo three. At 27 cells the escape row has no outside guardian seat. The two-band and three-band occupancy bounds are 53 and 79 because the escape row needs one outside seat in two bands, while the escape row and column need distinct outside seats in three bands.

### StormDoku-ready article figure

The [unresolved ten-cell article example](DOUBLE-GUARDIAN-ARTICLE-UNRESOLVED.md) is the recommended figure. It is the smallest verified three-band and three-stack certificate. It contains an exact candidate grid with no singleton cells, both fillings, a witness completion, the escape, the two orange seats, both guardians, and the eliminations. The earlier solved-looking figure is retained only as a validation example.

The catalogues contain copyable 81-cell candidate grids. A `.` means `123456789`. They have zero givens so the figure displays the candidate-set mathematics directly. The batch verifier independently checks one completion, both orientations, all row/column/box digit-set equalities, both pincer counts, and every listed elimination.

### Terminology for the article

Use **trade set** for `T`, **escape cell** for `e`, **trade pair** for `{a,b}`, **escape digit** for `x`, **orange pincer seats** for the retained-digit count locations, and **red guardian seats** for the two outside branch seats.

The claim is that Double Guardian is a proposed named family of uniqueness certificates. Its base principle is the established Sudoku fact that an unresolved interchangeable trade creates a second completion. The distinctive work is the connected two-pincer certificate, its min–max count proof, the band and stack bounds, and the verified StormDoku detector and catalogue.
