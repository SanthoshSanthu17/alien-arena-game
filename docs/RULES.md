# Game rules

## Shared setup and tie handling

The catalog contains 52 cards. A seeded 32-bit linear-congruential generator
(`state = state * 1664525 + 1013904223 mod 2^32`) drives Fisher–Yates shuffles.
Before dealing, the match seed (the start time) is scrambled with an integer
hash, so two matches started close together never get the same deal. Every
in-game card is a separate instance with a stable match-local ID.

Each round compares the top card of each deck. A decisive winner takes both
active instances and the entire accumulated pot, appending them to the bottom
of the winning deck. A tie appends both cards to the pot. Rank uses lower-is-
better; Height, Weight, Speed, Power, Intelligence, and Defense use higher-is-
better. Speed, Power, Intelligence, and Defense are scores from 1 to 100.
Height is stored in feet (for example 5.8) and Weight in kilograms (for example
60). If both decks are empty at resolution, the match is a draw; otherwise an
empty deck loses. A hard limit of 500 completed rounds produces a draw.

## Round pause

After every round both cards stay on screen for a number of seconds chosen in
Settings (Round pause, 1 to 10 seconds, default 4). It applies to Classic,
Arena, the computer's turns, and the online duel.

## Classic

Shuffle the 52-card catalog and deal 26 cards to each side. The current winner
chooses the next stat; the player starts. The computer uses its own active card
only. A tie leaves the same player as the next chooser. The first player to collect all
instances wins.

## Arena

Each side has a 26-instance deck, 100 health, and 3 energy (maximum 5). The
player does not choose a deck. The 26 strongest cards (rank 1 to 26) are
shuffled and shared out by difficulty, and the 26 weaker cards (rank 27 to 52)
fill the rest of each deck. The computer always gets every card the player does
not get, and the split changes every match:

| Difficulty | Best cards for the player | Best cards for the computer |
|---|---|---|
| Easy | 18 of 26 (70%) | 8 |
| Medium | 13 of 26 (50%) | 13 |
| Hard | 8 of 26 (30%) | 18 |

At the start of every comparison, both sides regenerate 1 energy up to 5.

Every card has one fixed ability, either Boost or Guard, and it can be used on
**both turns**:

- **Your turn:** you choose the stat and may arm your card's ability first. The
  computer (Medium and Hard) may then use its own ability too.
- **Computer's turn:** the computer chooses its stat and shows it, then waits.
  You may arm your card's ability and press REVEAL to resolve the round.

Abilities:

- **Boost, cost 2:** +12 to the owner's compared value. For Rank, subtract 12
  because lower is better. For Height and Weight, add 12% because they use feet
  and kilograms.
- **Guard, cost 2:** lowers the damage the owner takes this round from 10 to 5.
  It does nothing if the owner wins or ties.

Resolution order:

1. Regenerate energy.
2. Apply each affordable, activated ability (the player's first) and pay its cost.
3. Compare the adjusted values using the chosen stat's direction.
4. On a decisive win, award the two cards and the pot. The loser takes 10
   damage (5 if the loser activated Guard) and the winner recovers 10 health
   (maximum 100). Ties award no damage or recovery and add both cards to the pot.
5. Resolve simultaneous health/deck exhaustion as a draw; otherwise zero health
   or an empty deck loses. The 500-round limit is checked after the round. In Arena the match also ends after `ARENA_MAX_ROUNDS` (50) rounds: higher health wins, then more cards, otherwise a draw.

Running out of energy never ends a match; it only blocks abilities until energy
regenerates. The damage, guard damage, and recovery numbers are the constants
`ROUND_DAMAGE`, `GUARDED_DAMAGE`, and `ROUND_RECOVERY` at the top of
`src/game/rules.ts`. No hidden card or future deck order is read by the computer.

## Hint (Arena only)

A hint shows your win chance for each stat before you commit. It is not
available in Classic or the online duel, and not after the match has ended.

- **Cost and limit:** `HINT_COST` = 1 energy, paid immediately from your
  **stored** energy (you need at least 1). Each side may buy one hint per round.
  The usual +1 regeneration still happens afterwards, so with 2 stored energy a
  hint leaves 1, regeneration makes it 2, and a cost-2 Boost is still affordable.
- **What it shows:** for each of the 7 stats, the percentage (whole number, 0 to
  100) of the cards currently in the other deck (their hidden top card included,
  the pot excluded) that your current top card clearly beats. Ties do not count
  as wins, printed stats are used (abilities are ignored), and Rank is lower-wins.
  Only these percentages are shown; the rival's top card and the deck order are
  never revealed, and the odds are not saved (they are recalculated).
- **Your turn:** buy the hint, then every stat button shows your chance and the
  best stat is highlighted. The numbers stay for the rest of that round.
- **Computer's turn:** after the computer shows its stat, a hint shows only your
  chance on that stat, so you can decide whether to arm Boost or Guard before
  REVEAL.
- **Log:** `You used a hint (-1 energy)` or `CPU used a hint (-1 energy)`.
- **Computer:** Easy never buys one. On its own turn, before choosing a stat,
  Medium buys when (stored energy - 1 + 1 regeneration) still covers its card's
  ability cost, and Hard buys whenever it has at least 1 stored energy. After
  buying, it picks the stat with the highest odds; on equal odds it keeps the
  normal `chooseAiStat()` choice. The computer never buys on your turn.
- **Saves:** `GameState.hintRound` (`{ player?, opponent? }`, the round number of
  the last purchase) is optional, so older saves still load.

## Computer difficulty

- Easy chooses a seeded random stat and never uses abilities.
- Medium chooses the strongest visible stat on its active card (Height and
  Weight are judged by where the card stands among all 52 cards).
- Hard chooses between its two strongest visible stats using seeded randomness.
  Hard currently does **not** use Monte Carlo/depth-limited search, and its move
  time has not been benchmarked against the requested 300ms target.
- In Arena, Medium and Hard use their card's ability on both turns when they
  can afford it: Boost when the stat looks close for their card (standing
  between 40 and 88 out of 100), Guard when they expect to lose (below 55).
  They never look at your hidden card.

The UI presents the selected difficulty. AI-vs-AI match completion and
information-flow tests are not included yet.