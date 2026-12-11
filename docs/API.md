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