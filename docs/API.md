# API status

There is no HTTP API. The only network interface is the WebSocket used by the
online duel (Classic rules only). The server is `server/index.ts`; it also
serves the built client from `dist/` and answers `GET /health` with `ok`.

## Local game functions

The offline game uses local functions only:

- `createGame(mode, difficulty, seed)`: builds a match. Classic deals random
  26/26 halves. Arena deals 26 cards to each side by difficulty (see
  [RULES.md](RULES.md)). The seed is scrambled internally, so different start
  times give different deals.
- `playRound(state, stat, options?)`: resolves one round.
  `options.playerAbility` and `options.opponentAbility` activate the active
  card's ability (Boost or Guard) in Arena mode.
- `chooseAiStat(cardId, difficulty, seed)`: the computer's stat choice.
- `aiWantsAbility(state, stat)`: whether the computer spends energy on its
  Boost or Guard this round (never on Easy or in Classic).
- `hintOdds(state, who)`: Arena hint odds. For each of the 7 stats, the
  integer percentage (0-100) that `who`'s current top card clearly beats a card
  from the other deck (ties are not wins, abilities ignored). Returns only the
  percentages, never a card or the deck order.
- `buyHint(state, who)`: pays `HINT_COST` (1) stored energy and returns a new
  state with a log line and `hintRound` set. It returns the same state object,
  unchanged, when a hint is not allowed (not Arena, match over, no stored
  energy, or already bought this round). `canBuyHint` and `hasBoughtHint` are
  the matching checks.
- `aiWantsHint(state)` / `chooseAiTurn(state)`: the computer's hint decision
  (Medium and Hard, own turn only) and its stat choice for the turn; without a
  hint it equals `chooseAiStat()`.
- `formatStat(stat, value)`: shows Height as feet (`5.6 ft`) and Weight as
  kilograms (`60 kg`).
- `saveGame(state)` / `loadGame()`: offline match save.

## Online duel WebSocket

- Path `/ws` on the server port (`PORT`, default `8787`). In development the
  client connects to the same host; set `VITE_SERVER_URL` to point elsewhere.
- Client messages: `{ t: "create", name }`, `{ t: "join", code, name }`,
  `{ t: "pick", stat }`, `{ t: "leave" }`.
- Server messages: `{ t: "created", code }`, `{ t: "started", ... }`,
  `{ t: "round", reveal, view }`, `{ t: "opponent-left" }`,
  `{ t: "error", message }`. The types are in `src/online/protocol.ts`.
- Room codes are 6 characters, A–Z and 0–9. The server shuffles, deals, and
  resolves every round with the shared rules in `src/game/rules.ts`. Height and
  Weight values in a reveal are feet and kilograms.
- The server sends each round result immediately. The Round pause setting is
  applied by the client, which holds the next view back for that many seconds.
- Limits: messages over 1024 bytes are rejected, each connection has a small
  message budget (20 messages per 5 seconds), and rooms idle for 30 minutes are
  removed. Rooms live in server memory only.

No authentication, accounts, profile endpoint, CORS policy, WebSocket origin
checks, or persistent storage exist. A production API design must define and
validate these before the online duel is exposed publicly.