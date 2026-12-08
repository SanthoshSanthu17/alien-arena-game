# Architecture

The current implementation is a frontend-only prototype. The UI calls pure
TypeScript game functions; it does not call a server or access a database.
Local matches are persisted through an IndexedDB helper with a localStorage
fallback.

```mermaid
flowchart LR
  User --> ReactUI[React screens and components]
  ReactUI --> Rules[Pure deterministic rules engine]
  Rules --> Catalog[Typed 52-card catalog]
  ReactUI --> LocalStore[IndexedDB match save]
  LocalStore -. fallback .-> LocalStorage[Browser localStorage]
  ReactUI --> Profile[Local profile and settings]
  Profile --> LocalStorage
  FutureRemote[Future GameService / API / WebSocket] -. not implemented .-> ReactUI
  FutureRemote -. requires .-> Postgres[(PostgreSQL)]
```

## Local match flow

1. The play screen calls `createGame` with a seed and optional Arena deck.
2. `playRound` clones the current state, resolves comparison, pot, resources,
   health, win conditions, and appends the event log.
3. The computer reads only its visible active card and current state to select a
   stat; no opponent hidden deck order is used by the strategy.
4. The resulting state is saved after each playable round. The save includes
   card-instance order, pot, active chooser,    health, energy, round, start time, and RNG state.
5. Progress and match history are updated locally after a terminal result.

## Deliberate gaps

There is no `GameService` abstraction yet, remote service, server-side
authorization, WebSocket protocol, PostgreSQL schema, migrations, asset
provider, service worker, or account identity. Those are prerequisites for
online play and durable cross-device progress.
