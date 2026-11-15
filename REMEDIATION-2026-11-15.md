# Remediation report, 2026-11-15

This follows the audit in `ASSESSMENT-2026-11-11.md`. It covers what was fixed on `main`, what is still open, and the defaults chosen that need a decision.

Every behaviour fix landed as a failing spec commit followed by a fix commit. No contract changed. No existing comment was deleted; where a fix made one stale, it is marked `TODO(wrong)`.

`pnpm validate` is clean and `pnpm vitest run` passes 543 tests, up from 486 at the start.

## Fixed

### Auth and the request edge

- **Bearer tokens no longer reach the logs.** The request serializer drops the query string, which is where a browser socket's `access_token` travels (`composition/logger-options.ts`).
- **Handlers no longer receive the request headers.** The token stops at the auth step (`ports/routes-port.ts`, the parsers).
- **One definition of the 401 and 403 envelopes** (`ports/auth/auth-refusals.ts`). Before this, the adapter, the HTTP check and `require-auth` each had their own copy.
- **The Auth0 decision logic is split from the SDK call** (`infrastructure/auth/adapters/check-auth0-token.ts`). It is now specced: 6 cases. A refused token logs its reason, never the token.
- **Rate limit:** 300 requests a minute per client address, covering HTTP routes and socket upgrades (`composition/rate-limit-options.ts`).

### Startup and shutdown

- A malformed `PORT` fails startup by name. `HOST` is read from the environment.
- `ALLOWED_MEDIA_ORIGIN` must be a bare http(s) origin.
- In production, the default CORS origins no longer include localhost.
- SIGTERM and SIGINT close Fastify, which closes the database pool (`StoragePort.close`).
- CI runs validate and the tests (`.github/workflows/ci.yaml`).
- `pnpm validate` no longer rewrites files; `pnpm fmt` does.

### WebSocket edge

- **Early events are no longer lost.** A socket's close, or its first frames, can arrive while its token is checked and its seat is registered. Before, a close in that window left a dead socket in the fan-out set, and early frames were dropped. Now early frames are held (up to 16, then 1008) and replayed in order, and an early close removes the seat.
- **Frames are capped at 64 KiB.** The default was 100 MiB. An oversized frame closes the socket with 1009.
- One function maps a handler result to the route outcome, and one builds the refusal payload, for both seat and watcher.
- The socket's `Authorization` header is read through `extractBearerToken`, the same function HTTP uses.
- The README no longer claims commit events are redacted.

### Live games

- **Bot and engine failures now reach the server log.** They are logged through the `LoggerPort`, not `console.error`. That includes refused bot choices and refused engine advances, which were silent before.
- **A seat's resync waits on the game queue,** as a watcher's already did. It can no longer show a state that is about to be overtaken.

### Catalog

- **Game creation refuses an army holding a card that cannot be played.** That is a card whose newest version is not certified for the current rules. The refusal is a 400 naming the side and the card. Saving and loading armies are untouched, so a card update never makes an army irreparable or hides it.
- **Certification stamps the version ids it checked.** Before, it re-picked the newest version at write time, so a version published mid-check could be certified unchecked.

### Renderer and assets

- **A failed render, artwork fetch or upload gives the author a fixed message.** The operator's log gets Typst's stderr, the upstream status or R2's error. These used to leak server paths and bucket details to authors.
- **A Typst compile is killed after 30 seconds,** with SIGKILL.
- **At most 2 Typst compiles run at once,** shared by both renderers. Further renders wait in order rather than failing.

## Still open (planned, not started)

The agents doing this work were stopped before reaching these items.

**Live games**

- Fix the round-snapshot fan-out: the `TODO(wrong)` in `composition/create-fanout-engine-ports.ts`.
- `loadAuthoritativeGame` should throw on a storage or schema failure, instead of reporting "not found".
- Guard each socket send in fan-out, so one dead socket cannot break delivery to the others.
- Cap the bot loop: 1000 iterations is the proposed limit.
- `persistNewGame` should answer a fixed message.
- Per-seat and per-subject limits on sockets and live games.
- Evict idle sessions. They are currently held in memory forever.

**Catalog**

- The publish undo should also run on a throw, and log a failed rollback.
- `schema.parse` parity for unit cards.
- `parse-if-json` should validate what it reads.
- An unknown card id should answer 400, not 500.
- Check version strings.
- Split `user-storage`.
- `updateOwnedArmy` should use `getByAuthSub`.
- Migration 0002: an `armies(user_id)` index, a quantity CHECK, and `timestamptz`.
- Replace the `TODO(misleading)` in `hydrate-army.ts` with a policy comment.

**Renderer**

- A fetch timeout and a streaming size cap for artwork.

**Composition**

- Build `app.ts` inside a function rather than at import time.

## Defaults chosen; please confirm

- **Auth0 outages answer 401.** `@auth0/auth0-api-js` wraps an unreachable JWKS or discovery endpoint as `VerifyAccessTokenError`, the same class as a bad token. Separating the two would mean matching on message text, so an outage still answers 401, but now leaves a warn line per request.
- **Rate limiting is keyed by IP.** Behind a reverse proxy every client shares the proxy's address, unless Fastify's `trustProxy` is set for that deployment.
- **CI needs read access to the sibling repos.** If `prevail-rules` and `prevail-contracts` are private, add a `PREVAIL_REPOS_TOKEN` secret; the workflow falls back to `github.token`.
- **Shutdown has not been watched in a real process.** If the AWS SDK's keep-alive sockets hold it open after `app.close()`, the R2 client also needs `destroy()` in the close hook.
- **The limits are judgment calls:** 300 requests a minute, 64 KiB frames, 16 early frames, a 30 s compile, 2 concurrent compiles.
- **The `@fastify/rate-limit` dependency landed in its test commit** (52bc8a5), not in the fix commit. This is cosmetic.

## Decisions only you can make

- Should draft (uncertified) cards be publicly readable? This needs a contract change.
- How should a stalled vs-bot game be shown to the human player? This also needs a contract change.
- What should `armies.public` default to?
- What should the maximum army name length be?
