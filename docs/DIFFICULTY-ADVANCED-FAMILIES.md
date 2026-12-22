# Advanced family difficulty

These scores are provisional estimates of proof complexity. They have not been calibrated against a human solving sample. The shared score function in `src/advanced-family-core.js` supplies both the difficulty table and solver ordering.

## Rectangles

| Type | UR score |
| --- | ---: |
| 1 | 3 |
| 2/5 | 3.25 |
| 4 | 3.5 |
| 7 | 4.25 |
| 3 | 5 |
| 6 | 5.5 |
| 8 | 6.25 |
| 3-XZ | 7 |
| 3-XY | 8 |
| 3-Chain | 10 |
| 9 | 10.5 |

Avoidable forms add 0.25 for checking solved corners. Hidden forms add 0.75 for the sector locks. Extended forms add 1, with a further 0.25 per additional pair of cells beyond six. These are starting estimates for the available proof types.

## Graves and other uniqueness arguments

BUG starts at 5 for Type 1, 6 for Types 2/5, 6.5 for Type 4, 6.75 for Type 6, 7 for Type 3 and BUG+n, 7.25 for Type 7, 8 for 3-XZ, 8.25 for Type 8, 9 for 3-XY, 10 for 3-Chain and 10.5 for Type 9. The shared scorer adds the family modifier for Lite, Avoidable, MUG, PUG and Reverse forms.

Q.D.P. scores range from 6.25 for the three-digit Type 1 to 10 for Dual. S.D.G. scores 7.5, Double Double 9, Pincer–Tuple Guardians 9.5, Entangled Guardians 10.5, Layered Entangled Guardians 11.5, Uniqueness Clue Cover 12.5 and Symmetrical Placement 12.75.

## Search order

Uniqueness searches are inserted after the existing techniques in their score range. They remain off by default in Players settings. The automatic solver requires a verified unique puzzle before using them.

Exocets follow MSLS. Champagne modes run first, followed by David's JR, JE, SR, Weak, Complex and Almost. Scores start at 14.5 and increase by 0.0625 per button. Later modes therefore fall in Transcendent.

Collect representative solves and compare the actual proofs before treating these estimates as calibrated ratings.
