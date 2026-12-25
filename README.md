# Prevail Server

> **⚠️ Work In Progress:** This project is in active development. HTTP surfaces, auth wiring, and storage adapters are evolving with [`prevail-contracts`](https://github.com/ClassicalMoser/prevail-contracts) and [`prevail-rules`](https://github.com/ClassicalMoser/prevail-rules). Expect documentation to lag and changes to be breaking.

A Node.js / Fastify backend for **Prevail: Ancient Battles**. It exposes HTTP APIs for catalog cards, owned armies, auth-gated mutations, and Typst-backed card previews.

## What This Server Does

- **Serves contract-defined HTTP routes** from `@classicalmoser/prevail-contracts`
- **Hosts live games** via contract-defined WebSockets (`@fastify/websocket`) with an event-stream + round-reconcile protocol
- **Creates human-vs-bot and bot-vs-bot games** (`POST /games/vs-bot`, `POST /games/bot-vs-bot`), hosted in memory, with the bot from `prevail-rules/bot`. Any finished game can be replayed whole by anyone signed in (`GET /games/id/:gameId/replay`)
- **Hosts rooms for two players** (`POST /rooms`, `GET /rooms/open`, `POST /rooms/id/:roomId/join`): a room waits in memory for a second player, and joining it starts a live game between the two over the same seat WebSockets

- **Persists** command cards, unit cards, and player-owned armies in Postgres
- **Authenticates** Auth0 bearer tokens and maps `sub` → local `users`
- **Renders** card preview SVGs via Typst and stores immutable assets in Cloudflare R2
- **Owns a local domain layer** (`src/domain`) for server-specific domain concerns, alongside the shared `@classicalmoser/prevail-rules` kernel

This is a **hexagonal (ports & adapters)** service: Fastify is a driving adapter, not the architecture.

`prevail-rules` sits in the same inner dependency direction as `src/domain`. Direct imports of rules anywhere are fine; local domain is for server-specific concepts, not a re-export façade. See [`src/domain/README.md`](./src/domain/README.md).

## Project Structure

```
src/
├── domain/          # Server-specific domain (alongside prevail-rules)
├── ports/           # Inbound + outbound interfaces (no implementations)
├── application/     # Use cases — wraps domain via ports
├── infrastructure/  # Adapters: Postgres, Auth0, R2, Typst
├── interface/       # Driving adapters: HTTP + WebSocket
├── composition/     # Composition root: wire adapters → Fastify
├── utils/           # Cross-cutting helpers (errors, bearer extract)
└── testing/         # Shared test helpers (alias reserved; grow as needed)
```

Layer import rules are enforced by `boundaries.ts` + oxlint. See [`LAYERS.md`](./LAYERS.md) for what each layer is for and [`DESIGN.md`](./DESIGN.md) for how they fit.

## Development

Local packages are linked from sibling checkouts:

```json
"@classicalmoser/prevail-contracts": "link:../prevail-contracts",
"@classicalmoser/prevail-rules": "link:../prevail-rules"
```

Rebuild those packages (`pnpm build`) after contract/rules changes before typechecking the server.

```bash
# Install
pnpm install

# Dev (watch build + restart)
pnpm dev

# Type check
pnpm typecheck

# Test
pnpm test

# Lint, format, typecheck
pnpm validate
```

Path aliases (`@ports`, `@application`, `@infrastructure`, …) are defined in `tsconfig.json`.

### Environment

Required at process start (see `src/composition/app.ts`):

| Variable                                    | Purpose                                 |
| ------------------------------------------- | --------------------------------------- |
| `DB_CONNECTION_STRING`                      | Postgres connection string              |
| `AUTH0_DOMAIN`                              | Auth0 tenant domain                     |
| `AUTH0_AUDIENCE`                            | API audience                            |
| `R2_S3_ENDPOINT`                            | Cloudflare R2 S3 API endpoint           |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | R2 credentials                          |
| `R2_BUCKET`                                 | Asset bucket name                       |
| `ALLOWED_MEDIA_ORIGIN`                      | Allowed origin for unit-card media URLs |

Optional:

| Variable                   | Default / notes                                                |
| -------------------------- | -------------------------------------------------------------- |
| `CLIENT_ORIGINS`           | Comma-separated CORS origins (localhost + production defaults) |
| `CARD_RENDERER_ASSETS_DIR` | Typst assets directory (defaults to `./card-renderer`)         |
| `TRUST_PROXY`              | `true` behind a load balancer; defaults to `false`             |
| `HOST` / `PORT`            | Listen address (defaults `127.0.0.1` / `3000`)                 |

Use a `.env` file with `node --env-file=.env` (see `pnpm start` / `pnpm dev`).

## Deployment

The server ships as the [`Dockerfile`](./Dockerfile): the built bundle, production dependencies, and the Typst binary that draws cards. [`.do/app.yaml`](./.do/app.yaml) is the DigitalOcean App Platform spec for `api.prevailgame.com`.

- **One instance only.** Live games are held in memory, so a second instance would split a game's seats and watchers.
- **`TRUST_PROXY=true`** (set by the image) makes the rate limit key on the forwarded client address. Without it every client behind the load balancer shares one allowance.
- **Secrets** (`DB_CONNECTION_STRING`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`) are set in the platform, never in the image.
- **Before the first build,** every dependency must resolve from npm; a `link:` dependency does not resolve inside a build.

## Documentation

- [`STYLE.md`](./STYLE.md) — functions, files, commentary, tests
- [`DESIGN.md`](./DESIGN.md) — rules kernel, envelopes, live games
- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — scripts and checks
- [`AGENTS.md`](./AGENTS.md) — pointer for agents
- [`LAYERS.md`](./LAYERS.md) — What each layer is for
- [`AUDIT_PROCESS.md`](./AUDIT_PROCESS.md) — Bringing a scope back in line
- [`ASSESSMENT-2026-11-11.md`](./ASSESSMENT-2026-11-11.md) — What is known to be open
- [`src/domain/README.md`](./src/domain/README.md) — Server domain + prevail-rules
- [`src/ports/README.md`](./src/ports/README.md) — Port conventions and result envelopes
- [`src/interface/http/README.md`](./src/interface/http/README.md) — Contract-driven HTTP pattern
- [`src/interface/ws/README.md`](./src/interface/ws/README.md) — Contract-driven WS / live game protocol
- [`src/application/README.md`](./src/application/README.md) — Use cases and composables
- [`src/infrastructure/README.md`](./src/infrastructure/README.md) — Adapter boundaries
- [`db/README.md`](./db/README.md) — SQL migrations
- [`src/composition/README.md`](./src/composition/README.md) — Composition root and Fastify mount

## License

ISC

## Repository

[GitHub](https://github.com/ClassicalMoser/prevail-server)
