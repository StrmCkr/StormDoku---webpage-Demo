# Nishio and Bowman’s Bingo

These searches appear under Force Logic. Both test a live candidate as true
and report its removal only after deriving a contradiction. They retain the
assumption, dependencies and contradiction for the proof viewer.

## Interpretations used here

Nishio uses a single digit. A true candidate excludes that digit from its
peers. When a house has only one remaining position for the digit, that
position becomes true. An empty house or conflicting truth disproves the
assumption. No other digit is propagated.

Bowman’s Bingo follows a single assumption through all cell and house singles.
It can therefore branch into a network of consequences across digits. This
implementation reports a contradiction, not a guessed solution. It does not
perform nested guesses or declare a puzzle solved merely because an assumption
produces a complete grid.

Search depth and seed limits apply. Failure to find a contradiction within
those limits does not establish that a candidate is true.

## Player discussions

- [r/sudoku discussion of Nishio and Bowman's Bingo](https://www.reddit.com/r/sudoku/comments/w0eoav/)
- [Player discussion distinguishing single Nishio](https://www.reddit.com/r/sudoku/comments/euyt2q/)
- [Discussion of limits of Bowman's Bingo](https://www.reddit.com/r/sudoku/comments/14npbu7/)

The names are used differently by different players. StormDoku uses the
explicit restrictions above so the searches remain distinguishable.
