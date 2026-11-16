# Remediation report, 2026-11-15

This follows the audit in `ASSESSMENT-2026-11-11.md`. It covers what was fixed on `main`, what is still open, and the defaults chosen that need a decision.

Every behaviour fix landed as a failing spec commit followed by a fix commit. No contract changed. No existing comment was deleted; where a fix made one stale, it is marked `TODO(wrong)`.

`pnpm validate` is clean and `pnpm vitest run` passes 622 tests, up from 486 at the start. Every item planned from the audit is done. The second round of work is in the sections marked "(second round)".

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
- (second round) **Idle games are evicted.** A game with no socket and no activity for 10 minutes is dropped from the session and from the engine. A sweep runs once a minute, and closing the app stops it. This is the interim policy until persistence and time controls.
- (second round) **Limits:** 5 live games per subject and 4 sockets per seat or per game's watchers. Past either, the server answers 429. Two creations that race can both pass the game limit; a comment in the code notes this.
- (second round) **Fan-out is guarded.** One socket that throws on send no longer stops delivery to the others, and a round snapshot that fails to send is logged. This resolves the `TODO(wrong)` in `create-fanout-engine-ports.ts`.
- (second round) **A failed or corrupt game load throws** (a 500, or a 1011 close) instead of telling the player the game is gone.
- (second round) **A bot run stops after 1000 passes** and logs it. A failed game save answers 'Failed to create game' and logs storage's reason.

### Catalog

- **Game creation refuses an army holding a card that cannot be played.** That is a card whose newest version is not certified for the current rules. The refusal is a 400 naming the side and the card. Saving and loading armies are untouched, so a card update never makes an army irreparable or hides it.
- **Certification stamps the version ids it checked.** Before, it re-picked the newest version at write time, so a version published mid-check could be certified unchecked.
- (second round) **A publish that throws is rolled back,** not only one that returns a failure, and a rollback that fails is logged with the version to delete by hand.
- (second round) **Unit cards are checked against the domain schema before they are written,** as command cards already were.
- (second round) **Stored card JSON is checked structurally on read,** and a wrong shape fails, naming the column. The read deliberately does not apply the domain schema. Doing so would make cards stored under older rules unreadable, and with them the armies that hold those cards.
- (second round) **An army naming a card that is not in the catalog answers 400,** naming the card, instead of a foreign-key 500. A version part over 32767 answers 400 instead of overflowing its smallint column.
- (second round) **`user-storage` is split into one function per operation.** An army update no longer creates a user: it resolves the owner with `getByAuthSub`.
- (second round) **Migration `0002`:**
  - an index on `armies(user_id)`;
  - positive-quantity checks, added `NOT VALID` and then validated only if no stored row breaks them; bad rows are reported, never deleted;
  - `unit_card_versions.created_at` changed to `timestamptz`, with existing values read as UTC;
  - a SQL comment on `armies.public` recording that its default is undecided.
- (second round) The `hydrate-army.ts` `TODO(misleading)` now has the policy comment beside it.

### Renderer and assets

- **A failed render, artwork fetch or upload gives the author a fixed message.** The operator's log gets Typst's stderr, the upstream status or R2's error. These used to leak server paths and bucket details to authors.
- **A Typst compile is killed after 30 seconds,** with SIGKILL.
- **At most 2 Typst compiles run at once,** shared by both renderers. Further renders wait in order rather than failing.
- (second round) **An artwork fetch times out after 10 s,** headers and body together. The 10 MiB cap is enforced while the body streams, so an oversized body is never fully downloaded.

### Composition (second round)

- **`createApp(env)` builds the app;** importing composition has no side effects, and `main.ts` calls it once.
- **Closing the app releases the database pool and the R2 client,** and stops the idle-game sweep.
- **Adapted to the latest `prevail-rules`:** `defaultRandom` became `mathRandom` from `/application`, and stopping is an `issueCommand` with no order. Rules now also ships its own `createInMemoryEnginePorts`; the server keeps its copy for now, since its storage must forget evicted games.

## Still open

Nothing from the plan. Found along the way:

- **`armyWriteBodySchema` in `prevail-contracts` runs `refineArmyRules` when an army is saved:** unit limits and duplicates. That is a rules check at save time, which conflicts with the policy that a saved army is never refused for legality. It is a contract change, so it was left alone.
- **`hydrateArmy`'s mappers drop a saved card that has no versions,** which could hide part of what an army holds. Unchanged.
- **`enqueue` on an unknown game id leaves an empty queue entry** that the sweep does not clean up. Every caller checks access first, so a client cannot reach it today.
- **On an army update, the unknown-card check runs before the ownership check,** so a non-owner naming an unknown card gets a 400 rather than a 404. Card ids are public, so nothing leaks.
- **A few JSDoc `@returns` and `@param` lines were extended in place** (for example "…or a 404, 403 or 429 envelope"), keeping their original text as a prefix, rather than marked and duplicated.

## Defaults chosen; please confirm

- **Auth0 outages answer 401.** `@auth0/auth0-api-js` wraps an unreachable JWKS or discovery endpoint as `VerifyAccessTokenError`, the same class as a bad token. Separating the two would mean matching on message text, so an outage still answers 401, but now leaves a warn line per request.
- **Rate limiting is keyed by IP.** Behind a reverse proxy every client shares the proxy's address, unless Fastify's `trustProxy` is set for that deployment.
- **CI checks out the sibling repos for now.** Once rules and contracts are published to npm, the workflow can install them like any other dependency. The sibling checkout and `PREVAIL_REPOS_TOKEN` can then be dropped.
- **Shutdown has not been watched in a real process.** The R2 client is now destroyed on close, which was the likely culprit, but nobody has yet seen a real SIGTERM exit cleanly.
- **The limits are judgment calls:** 300 requests a minute, 64 KiB frames, 16 early frames, a 30 s compile, 2 concurrent compiles, a 10 s artwork fetch, 5 live games per player, 4 sockets per seat, and 1000 bot passes. The 10-minute eviction is your call.
- **Migration 0002 assumes existing `unit_card_versions.created_at` values were written in UTC.** If the database's `TimeZone` was not UTC, edit that line before applying. The index is not built `CONCURRENTLY`, so writes to `armies` briefly block while it builds.
- **The `@fastify/rate-limit` dependency landed in its test commit** (52bc8a5), not in the fix commit. This is cosmetic.

## Decisions only you can make

- Should draft (uncertified) cards be publicly readable? This needs a contract change.
- How should a stalled vs-bot game be shown to the human player? This also needs a contract change.
- What should `armies.public` default to?
- What should the maximum army name length be?
