# API status

There is no HTTP or WebSocket API in this build. The online room screen is
disabled and explicitly reports that no service is configured; it does not
pretend to create or join rooms.

The current client uses local functions only:

- `createGame(mode, difficulty, seed, deckIds?)`
- `playRound(state, stat, options?)`
- `chooseAiStat(cardId, difficulty, seed)`
- `saveGame(state)` / `loadGame()`

No authentication, profile endpoint, network authorization, server-side move
validation, rate limiting, CORS policy, or WebSocket origin checks exist. A
production API design must define and validate these before enabling the online
controls.
