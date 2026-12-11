# Alien Arena

Alien Arena is an original, browser-based sci-fi card-battle prototype with a
local computer opponent. Character names are included as requested, but all card
art is generated locally and no official branding, sound, or images are bundled.
This project is not affiliated with any character rights holder.

## Requirements

- Node.js 20.19+ or 22.12+ (tested here with Node 26.13.1)
- npm 10+

## Install and run

```powershell
npm ci
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). The app starts with its
30-second skippable intro video (plays on every launch, replayable from the title screen) and first-run tutorial. It works without a network
connection after the initial app bundle is loaded.

## Play

- **Classic:** a deterministic shuffle of all 52 cards, split 26/26. Choose one
  stat; higher wins except Rank, where lower wins.
- **Arena:** you are dealt 26 cards that depend on difficulty (you get 70% of
  the 26 best cards on Easy, 50% on Medium, 30% on Hard, reshuffled every
  match), then play with health, energy, and card abilities. See
  [docs/RULES.md](docs/RULES.md). In Arena you can also pay 1 energy per round
  for a Hint that shows your win chance on each stat.
- **Computer:** Easy is seeded random; Medium and Hard use visible-card stat
  heuristics. The Hard setting is not a search/Monte Carlo agent.
- **Online duel:** create a private room, share the 6-character code, and a second
  player joins. Classic rules only; the server shuffles, deals, and resolves every
  round. If a player leaves mid-match, the other wins by forfeit. Rooms live in
  server memory (no accounts, no saved online matches) and expire after 30 idle minutes.
- **Collection, Tutorial, Settings (including Round pause), Daily XP:** available from the
  hub. Profile, settings, and rewards are stored locally in the browser.
  **Round pause** (1 to 10 seconds) sets how long both cards stay on screen
  after each round, including in the online duel.

Offline match state is saved in IndexedDB and falls back to localStorage where
IndexedDB cannot be opened. An incompatible/corrupt save is ignored for play
without deleting its original stored value.

## Development and validation

```powershell
npm run check
npm test
npm run build
npm run preview
```

`npm run build` performs strict TypeScript checking followed by the Vite
production bundle. Unit tests cover catalog integrity and core round rules.

## Render static-site deployment

This repository currently builds only a static frontend. `render.yaml` describes
a Render Static Site deployment; it does **not** create an online multiplayer
backend or PostgreSQL database.

1. Push this repository to a Git provider connected to Render.
2. In Render, choose **New > Blueprint** and select the repository, or create a
   Static Site manually.
3. Use build command `npm ci && npm run build` and publish directory `dist`.
4. No environment variables are required for the frontend-only build.
5. After deploy, verify the site manually on desktop and mobile.

No live deployment was created or tested by this project. A Render Web Service,
WebSocket server, database, migrations, auth, and production online data
persistence are not implemented. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Adding cards and authorized assets

Card seed data currently lives in `src/data/cards.ts` (Height in feet, Weight in
kilograms, the other stats from 1 to 100); keep IDs and ranks stable,
then update `validateCatalog` and tests when changing the catalog. For licensed
art/audio, obtain written distribution permission first, record source, license,
scope, checksum, and verification in [LICENSE_NOTES.md](LICENSE_NOTES.md), and
build a reviewed asset pipeline before enabling remote sources. Do not add
unlicensed hotlinks or secrets to frontend code.

## Known limitations

- Online duel supports Classic rules only, has no accounts, and keeps rooms in
  server memory only (no PostgreSQL persistence).
- Hard AI is a deterministic top-stat heuristic, not bounded Monte Carlo.
- Settings control motion and synthesized one-shot UI tones; there is no music,
  master mixer, haptics, account system, or server profile.
- This build does not include service-worker/PWA app-shell caching, full
  Playwright/e2e coverage, formal accessibility certification, or a load test.
- Character and franchise publication rights have not been reviewed or cleared.

The project is **not ready for production** until these limitations and rights
requirements are addressed.

## Character artwork

Supplied images live in public/characters/ and show by default; see LICENSE_NOTES.md.