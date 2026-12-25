# Current state — 2026-11-11

What is known to be open in `prevail-server`, and nothing else. It replaces `docs/adr/`, whose decisions are now written as present-tense design in [`DESIGN.md`](./DESIGN.md) and whose history is in version control. It was written from the code and the old ADRs, not from a full scan, so it lists what is known, not everything that could be found. Rechecked against the code on 2026-11-26.

The gate: `pnpm validate` clean and `pnpm test` passing.

## Open: live games

1. **No resume from a known event.** A client that drops heals by asking for the whole game again (`requestGameRecord`, or `requestGameSnapshot` for the state alone). There is no last-acknowledged event number to resume from.
2. **No integration test** drives a full round through the socket on two seats, folding what it receives.
3. **`choiceRejected` carries a reason string only** (contracts' `failValidationResultSchema`). The UI has no structured code to branch on.
4. **Outbound messages are not checked at send time.** Use cases build them and the socket trusts them. An encode-time check would catch a fanout bug earlier. HTTP responses have the same gap.
5. **The bot's army is the creator's.** Both armies come from the creator's owned list until rules builds a bot army; then the second army id leaves the create contract. Likewise the bootstrap of a vs-bot game should become a rules call when rules offers one.
6. **No difficulty** on the create contracts. Rules has one bot, deterministic and without a temperament; each bot seat keeps its own for the game (`botForSeat`).
7. **Only the creator may watch** a bot-vs-bot game. Spectators wait on games that are not one person's.
8. **The bot subject cannot connect in production.** Registering a bot seat is test-only; a spectator or debug seat would make it meaningful.
9. **`access_token` query parameter** carries the bearer for browsers. It leaks into logs more easily than a header. Revisit with a short-lived token, a cookie, or `Sec-WebSocket-Protocol`.
10. **Bot errors are logged, not surfaced.** `trySeatChoice` logs; a stuck bot-vs-bot game answers 409. Nothing alerts anyone.

## Open: structure found by the first scout

These are the cleanup's own backlog, in the order [`AUDIT_PROCESS.md`](./AUDIT_PROCESS.md) would take them.

1. **Twins.**
   - Done: the seat and bot-vs-bot socket implementations now share `implementWsRoute` and its helpers (`findAdmittedConnection`, `openWsConnection`, `routeWsMessage`, `runWsMessage`, `sendRejection`). Each keeps only its own message table.
   - Done: the two create use cases share `loadOwnedArmy`, `buildNewGame` and `persistNewGame` (`composable/game-session/create/`). They still word a missing army differently; vs-bot carries a `TODO(misleading)` for the author to settle.
   - Done: those suites, and the seat and watcher suites, now call the use case directly with `liveGameStore` / `hostedBotVsBotGame`. Only `game-session-use-cases.test.ts` builds the factory, as it should.
   - The seat and watcher versions of register, unregister, send-snapshot and send-record repeat one pattern.
   - `toSeatMessageResult` and `toWatchMessageResult` differ only in the rejection key, which the two `@ports` result types fix (`TODO(composition)` in both handler files).
2. **Factory closures that hold the implementations.** Done for `createOwnedArmyStorage`: each operation is its own file under `adapters/owned-army/`, wrapped in `storageOp` once. Its old suite covered only the update rollback; reads, create and archive had no test until the split. Likewise the command-card and unit-card adapters (`adapters/command-card/`, `adapters/unit-card/`), with `certifyWithLatestRules` shared and `mapUnitCardVersions` added beside its command-card twin.
   - `getLatestRulesVersionIdQuery` sits under the command-card queries but unit cards use it too (`TODO(composition)`). A missing rules version is a silent 500 (`TODO(wrong)` in `certifyWithLatestRules`).
   - `getOwnedArmies` runs a row query and four hydrate queries per army (`TODO(composition)` in the file).
3. Done: the card use cases follow the application README. Each method with its own policy is a file under `use_cases/cards/` and the factories only compose them. The two factory-level suites were split per method; their storage doubles and fixtures moved to `@testing` (`card-use-case-doubles`, `card-fixtures`).
4. Done: `composable/game-session/` is now `access/` (who may touch a game: `subject-for-seat`, `require-*`, `gameNotFound`), `create/`, `session/` (store, meta, queue, loads), `bot/` and `fanout/`.
5. **`use_cases/`** is the one directory name not in kebab-case. It is historical; changing it is the author's call.
6. Done: `certifyCardVersions` took `prepare` as required, so its `undefined as TContext` assertion is gone. No production code asserts a type now.
7. **`return <call>`** is gone from the HTTP routes, `register-ws.ts` and `storage-op.ts`. Eighteen remain, nearly all `return notFound(...)` and `return voidSuccess()` in the database adapters, plus two in `check-auth0-token.ts`.
8. Done: suites that defined a no-op `LoggerPort` stub now use `recordingLogger` from `@testing`. `handle-error.test.ts` keeps its own, because it asserts on the calls.
9. **Commentary density** in source is under 20% in `ports`, `application`, `infrastructure` and `interface` (see Deferred).

## Open: marks in the code, for the author's walk

Each is a `TODO(...)` where it stands; this only indexes them. Paths are under `src/`.

### Comments the code has outgrown

Each mark states what is true now. The authored comment beside it awaits the author's rewrite.

- No round snapshot; events alone keep a socket exact: `composition/app.ts` (the ports take no logger), `composition/create-fanout-engine-ports.ts`, `infrastructure/game-engine/in-memory-engine-ports.ts` (twice), `in-memory-engine-port-hooks.ts`, `in-memory-engine-ports.test.ts`. `DESIGN.md` carries two marks for the same change.
- A socket opens with its game record, not a snapshot: `use_cases/games/register-seat-connection.ts`, `register-watch-connection.ts`, and the specs `register-seat-connection.test.ts`, `register-watch-connection.test.ts`, `send-game-snapshot.test.ts`, `send-watch-snapshot.test.ts`, `step-bot-vs-bot-game.test.ts`.
- A socket takes three message types, `requestGameRecord` the third: `interface/ws/implement-in-game-seat-ws.ts`, `implement-in-game-bot-vs-bot-ws.ts`.
- A failed read throws; only a missing game reads as gone: `composable/game-session/session/load-authoritative-game.ts` (twice) and its spec; `answer-failed-read.ts` (the runner names the cause, so storage is not asked again). `DESIGN.md` carries the same mark.
- The event stream lives on the game: `composable/game-session/create/persist-new-game.ts` (one write, not two), `infrastructure/game-engine/in-memory-game-storage.test.ts` (it records an event).
- There is no `configureApp`; each `createApp` builds and mounts its own instance: `composition/app.ts` (twice).
- Certification names versions, not cards, with no `DISTINCT ON`: `composable/cards/certify-card-versions.ts`, `infrastructure/database/adapters/certify-with-latest-rules.ts`, `queries/command-card/write/insert-command-card-certifications-query.ts`, `queries/unit-card/write/insert-unit-card-certifications-query.ts`.
- `interface/http/games/game-routes.ts`: "both" creates; the replay route is a third.
- `composable/assets/put-rendered-asset.ts`: a sentence predates the fixed upload message.
- `infrastructure/database/adapters/owned-army/update-owned-army.ts` (twice): the `@returns` omits the 400 for an unknown card, and update no longer shares create's user lookup.
- `composable/game-session/bot/find-owing-seats.test.ts`: the fixture is a rally now, since rules dropped `doneIssuingCommands`.

### Questions for the author

- `composition/send-route-result.ts` `TODO(composition)`: a success with neither data nor a 204 status sends nothing.
- `use_cases/games/create-vs-bot-game.ts` `TODO(misleading)`: the human's and the bot's missing army are worded differently, and differ from bot-vs-bot.
- `use_cases/games/get-seat-subject.ts` `TODO(misleading)`: `get` answers `undefined`, which DESIGN calls `find`; the name is the port's.
- `use_cases/armies/owned-army-use-cases.ts` `TODO(composition)`: do archived armies stay referenced by past games?
- `infrastructure/database/adapters/certify-with-latest-rules.ts` `TODO(wrong)`: no rules version is a silent 500.
- `infrastructure/database/adapters/owned-army/get-owned-armies.ts` `TODO(composition)`: one row query and four hydrate queries per army.
- `infrastructure/database/adapters/owned-army/hydrate-army.ts` `TODO(misleading)`: the JSDoc says "latest certified" cards; the by-ids queries filter on no certification.
- `infrastructure/database/queries/command-card/read/get-latest-rules-version-id-query.ts` `TODO(composition)`: rules versions are not command-card data.
- `interface/ws/games/create-seat-handlers.ts`, `create-watch-handlers.ts` `TODO(composition)`: the twin result mappers above.

## Deferred

- Commentary is still under rules' 25% by `pnpm check:commentary` (the rules script, ported): source 15% overall (application 16%, infrastructure 12%, interface 12%, ports 15%, composition 21%), specs 12% (application 8%, the rest 12–18%), as of 2026-11-26. `testing` is not a boundary, so it is not measured. Two reading passes found that most steps already had their reason written; what is left is mainly SQL (explained above the function, which the in-body measure does not see) and plain delegation. A low number in those places is expected; the human read decides whether a file needs more.
- A self-proof check that no spec reaches its own subject (rules has `check:selfProof`; not ported).
- Spec titles and setup, once structure holds still.
