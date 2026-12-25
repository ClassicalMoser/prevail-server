# WebSocket Interface

Driving adapter for live in-game seats. Routes are **not** invented here — they are implemented from `@classicalmoser/prevail-contracts` via `implementInGameSeatWs`.

## Protocol

Event-stream + round reconcile (server authoritative):

There is no round reconcile now: the projected events alone replay to exactly the seat's state, so a snapshot is sent only on connect and on request.

| When           | Server sends                                 | Client does                                |
| -------------- | -------------------------------------------- | ------------------------------------------ |
| Mid-round      | Seat-projected `playerChoice` / `gameEffect` | `applyEvent` fold locally                  |
| Connect        | Seat-projected `gameRecord`                  | Replace local state and history            |
| Client rebuild | `requestGameRecord` → `gameRecord`           | Replace local state and history            |
| Client resync  | `requestGameSnapshot` → `gameSnapshot`       | Replace local state                        |
| Bad submit     | `choiceRejected` (submitter only)            | Keep prior state                           |
| Always         | Event order is the order in the round        | Send the choice; server accepts or rejects |

Inbound / outbound use tagged envelopes:

```ts
// inbound
{
  type: ('playerChoice' | 'requestGameSnapshot' | 'requestGameRecord', payload);
}
// outbound
{
  type: ('playerChoice' |
    'gameEffect' |
    'gameSnapshot' |
    'gameRecord' |
    'choiceRejected',
    payload);
}
```

`gameRecord` is the whole game in the socket's view: the opening state, every event so far and the current state, with no armies. It is projected for the seat, or authoritative for the bot-vs-bot watcher. It replaced the earlier `eventLog`.

Opponent `chooseCard` card fields are redacted to `'hidden'` via `projectEventForVisibility` in `prevail-rules`. Commit events (`commitToMelee`, `commitToMovement`, `commitToRangedAttack`, `commitToRangedDefense`) are not redacted: a commitment is public as soon as it is made, so the opponent's commit keeps its real card.

## Pattern: one route core, two message tables

`implementInGameSeatWs` (seats) and `implementInGameBotVsBotWs` (the watcher) are thin. Each builds its context, its message table, and the rejection its client expects, then hands them to `implementWsRoute`, which does the rest:

1. `findAdmittedConnection`: `safeParse` the path params and require `auth` from composition, or close with 1008
2. `openWsConnection`: run the open handler; a throw closes with 1011
3. `routeWsMessage`, per frame: `readInboundEnvelope` → the route's handler for that `type` → the contract schema check → run off the message loop (`runWsMessage`)
4. A refused or throwing message answers its client with `choiceRejected` (seat) or `stepRejected` (watcher); `sendRejection` writes both
5. On close, the route tells the game so the socket leaves the fan-out set

A seat's table is `playerChoice` and `requestGameSnapshot`; a watcher's is `step` and `requestGameSnapshot`. Adding a message type means adding one `createInboundHandler` entry to a table.

## Entry point: open and join a room

`POST /rooms` (`createRoomContract`) hosts a room from one of the caller's owned armies and a mode, and returns `{ gameId, side }`: the room's id and the side the server picked for the creator. The creator connects at once to the seat for that side:

- `/ws/games/id/:roomId/white` or `/black`

and receives nothing while the room waits. `POST /rooms/id/:roomId/join` (`joinRoomContract`) answers the joining player with `{ gameId, side }`; `gameId` is the room's id. The creator's waiting socket then receives `gameRecord` as its first message, and the joiner connects to the seat for `side` and receives the same, in their own view. The free seat of a room belongs to nobody: a socket for it is closed until a player has joined. A `requestGameRecord` or `requestGameSnapshot` sent on a room that is still waiting is answered with nothing, since the record comes when a player joins; a `playerChoice` is answered `choiceRejected`.

The server may close a socket itself with 1000 and a reason: when a room has waited thirty minutes, when its creator opens another room, and when a finished game has been kept thirty minutes.

## Entry point: create vs-bot game

`POST /games/vs-bot` (`createVsBotGameContract`) creates an in-memory **mini or standard** game from the caller's two owned army ids (`whiteArmyId` / `blackArmyId`) and returns the game id. The bot seat plays the rules bot (`prevail-rules/bot`) when it is the bot's turn. The authenticated human connects to:

- `/ws/games/id/:gameId/white` or
- `/ws/games/id/:gameId/black`

matching `humanSide` from the create body. Wrong seat / subject → connection closed.

## Entry point: create bot-vs-bot game

`POST /games/bot-vs-bot` (`createBotVsBotGameContract`) creates an in-memory game from the caller's two owned army ids and returns the game id. The creator then connects to:

- `/ws/games/id/:gameId/bot-vs-bot` (`botVsBotInGameWsContract`, built with `implementInGameBotVsBotWs`)

It is the same stream a seat gets, with two differences. There is no seat, so nothing is projected: the snapshot and events are authoritative. And the watcher drives play: inbound `step` plays one bot choice for whichever side owes it, and the choice and its effects arrive as `playerChoice` / `gameEffect`. A step that plays nothing (game over, or the bots are stuck) answers `stepRejected`, as does a malformed message. `requestGameSnapshot` resyncs. Only the creator may connect.

## Mounting (composition)

`registerWs` registers `@fastify/websocket`, authenticates with `AuthPort`, then calls each route’s `onConnection`.

Token sources (either works):

1. `Authorization: Bearer <jwt>` header
2. `access_token` query param — required for browser clients, which cannot set Authorization on WebSocket upgrade

Example: `wss://host/ws/games/id/:gameId/white?access_token=<jwt>`

## Related

- [`../../../STYLE.md`](../../../STYLE.md) — functions, files, commentary, tests
- [`../../../DESIGN.md`](../../../DESIGN.md) — rules kernel, envelopes, live games
- [`../http/README.md`](../http/README.md) — HTTP twin pattern
- [`../../../DESIGN.md`](../../../DESIGN.md) — The stream, seats, watchers and the queue
- Contract sources: `prevail-contracts/src/contracts/ws/` and `.../http/games/create-vs-bot-game.ts`
