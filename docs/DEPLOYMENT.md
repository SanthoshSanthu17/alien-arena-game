# Deployment

The game ships as one Node web service (`render.yaml`): it serves the built
client from `dist/`, exposes WebSocket online duels at `/ws`, and answers
`GET /health` with `ok`. The client connects to the same origin, so no
environment variables are required.

## Render

- Runtime: Node (`NODE_VERSION=22`)
- Build command: `npm ci && npm run build`
- Start command: `npm start` (listens on `$PORT`)
- Health check path: `/health`

Create the service from the Blueprint (`render.yaml`) or manually with the
values above. Render's free plan spins the service down when idle; the first
visit afterwards takes about a minute, and any open rooms are lost.

Optional: set `VITE_SERVER_URL` (for example `wss://my-server.onrender.com/ws`) at
build time only if the client is hosted somewhere other than the game server.

## Limits

Rooms are in memory on a single instance: no database, accounts, reconnection,
or saved online matches. A server restart or redeploy ends all online matches.
Run exactly one instance. Offline play does not need the server.

## Local production check

```powershell
npm ci
npm run build
npm start        # http://localhost:8787
```
