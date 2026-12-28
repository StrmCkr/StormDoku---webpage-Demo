# AHS sector-lock interaction — TODO

Status: research / regression candidate. No solver behavior changed.

The pencilmark example suggests a same-digit interaction between AHSs in
r1 and c9 with an additional b3 constraint. Existing AHS-XZ bridge rules
may omit this form. Check whether it belongs in AHS-XZ or needs its own
sector-lock representation.

Marked targets to verify independently:
- r1c1<>679
- r1c9<>89
- r2c7<>2
- r3c8<>1
- r9c9<>47

Candidate grid (original pencilmarks, including marked candidates)
```
123679 4 5 67 6789 89 268 189 12389
2369 2369 269 1 45689 4589 2568 7 2389
8 169 1679 567 2 3 456 1459 149
23456 2356 246 9 358 7 1 4568 48
145679 1569 14679 25 158 1258 3 45689 4789
13579 8 179 4 135 6 57 2 79
12469 1269 3 267 14679 1249 2478 148 5
12459 7 1249 8 1459 12459 24 3 6
12456 1256 8 3 14567 1245 9 14 1247
```

Proposed checks: derive each elimination from house and cell constraints
only, document the role of b3, check additional peer restrictions and
verify rotations, reflections and digit relabelings. Compare against
existing AHS-XZ, AHS-XY and AHS DOF searches before adding a new rule.
Keep proofs clickable with actual support cells and live eliminations.
Do not use a completed solution as the proof.
