# Memory Chains: source notes

The Memory Chains terminology and ORk rules are based on Denis Berthier's
work. StormDoku implements its own candidate-based searches.

## References

- Denis Berthier, [From Constraints to Resolution Rules, Part II: chains, braids, confluence and T&E](https://arxiv.org/pdf/1304.3210), sections IV–V.
- Denis Berthier, [Augmented User Manual for CSP-Rules-V2.1](https://www.researchgate.net/publication/365186265_Augmented_User_Manual_for_CSP-Rules-V21), sections 3.3–3.5.
- [CSP-Rules-V2.1](https://github.com/denis-berthier/CSP-Rules-V2.1) and [CSP-Rules-Examples](https://github.com/denis-berthier/CSP-Rules-Examples).
- [Classifications of T&E(3) Sudokus](https://github.com/denis-berthier/Classifications-of-TE3-Sudokus), sections 2 and 5.

## OR certificates

An OR relation requires at least one of its candidates to be true.
An exact-one cell or house supplies such a relation. A Tridagon supplies
one through the impossibility of its three-digit restriction. Its guardians
are all live candidates outside those three digits in the twelve cells.
The implementation checks the four box transversals and their odd
permutation parity. Its finite shape enumeration is checked by
`node scripts/check-tridagon-memory.cjs`.

ORk forcing whips compare partial whips from every alternative. A common
endpoint is true, and a candidate conflicting with every endpoint is false.
An ORk contrad-whip reaches a contradiction at the OR relation. An ORk whip
or braid can use that relation as an intermediate step.

## Imp630

The 630 impossible three-digit patterns were discovered by the forum
participant **eleven**. Berthier's classification repository explicitly
attributes the patterns to eleven and distinguishes them from his own
solutions and classifications. They extend the Tridagon setting to other
impossible patterns in two bands or stacks.

The public classification files contain rating results, not a verified
importable pattern catalogue. The existing Non-Colourable Chromatic Graph
and ALS DOF searches can certify some impossible three-colour graphs directly
from candidates. ORk searches now also consult both searches for graph
certificates. The ALS version retains its actual ALS/DOF nodes and requires
distributed support. A graph certificate does not establish that a result is
one of eleven's 630 patterns. The searches are bounded and do not establish
complete coverage of that catalogue. No full Imp630 catalogue has been imported.

Grouped ORk searches retain a group only when its candidates share a digit
and a house. A candidate is excluded by a remembered group only when it
conflicts with every member of that group. These are candidate-based proofs,
not a claim of complete reproduction of Berthier's implementation.
