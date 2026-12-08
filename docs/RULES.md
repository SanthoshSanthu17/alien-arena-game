# Game rules

## Shared setup and tie handling

The catalog contains 52 cards. A seeded 32-bit linear-congruential generator
(`state = state * 1664525 + 1013904223 mod 2^32`) drives Fisher–Yates shuffles.
Every in-game card is a separate instance with a stable match-local ID, even
when two decks contain the same catalog character.

Each round compares the top card of each deck. A decisive winner takes both
active instances and the entire accumulated pot, appending them to the bottom
of the winning deck. A tie appends both cards to the pot. Rank uses lower-is-
better; Height, Weight, Speed, Power, Intelligence, and Defense use higher-is-
better. If both decks are empty at resolution, the match is a draw; otherwise
an empty deck loses. A hard limit of 500 completed rounds produces a draw.

## Classic

Shuffle the 52-card catalog and deal 26 cards to each side. The current winner
chooses the next stat; the player starts. The computer uses its own active card
only. Ties leave the player as next chooser. The first player to collect all
instances wins.

## Arena

Each side has a 26-instance deck, 100 health, and 3 energy (maximum 5). At the
start of every comparison, both regenerate 1 energy up to 5. The player chooses
a stat and may activate their active card's ability if affordable.

Resolution order:

1. Regenerate energy.
2. Apply the element edge (+5 in the advantaged direction; for Rank, subtract
   5 because lower is better).
3. Apply affordable activated abilities: Overcharge +12 to the ability owner's
   compared value (for Rank, subtract 12 because lower is better); Phase Guard
   lowers damage received by its owner from 10 to
   4; Energy Siphon removes 1 energy from the opponent, to a minimum of 0.
4. Compare the adjusted values using the chosen stat's direction.
5. On a decisive win, award the two cards and pot, then deal damage to the
   losing player (4 if that player activated Guard, otherwise 10). Ties award
   no damage and add both cards to the pot.
6. Resolve simultaneous health/deck exhaustion as a draw; otherwise zero health
   or an empty deck loses. The 500-round limit is checked after the round.

Element cycle: Plasma beats Frost, Frost beats Terra, Terra beats Volt, Volt
beats Tide, and Tide beats Plasma. Cosmic has no edge in this prototype.

The selected element edge is visible via the card labels; damage and resource
changes are reflected in the next state. No hidden card or future deck order is
read by the computer.

## Computer difficulty

- Easy chooses a seeded random stat.
- Medium chooses the strongest visible stat on its active card.
- Hard chooses between its two strongest visible stats using seeded randomness.
  Hard currently does **not** use Monte Carlo/depth-limited search, and its move
  time has not been benchmarked against the requested 300ms target.

The UI presents the selected difficulty. AI-vs-AI match completion and
information-flow tests are not included yet.
