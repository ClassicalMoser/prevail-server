import { createGameRunner } from '@classicalmoser/prevail-rules/application';
import type { EnginePorts } from '@classicalmoser/prevail-rules/application';
import type { Event } from '@classicalmoser/prevail-rules/domain';
import type {
  GameSessionUseCasesPort,
  LoggerPort,
  OwnedArmyStorage,
} from '@ports';
import { createBotVsBotGame } from './create-bot-vs-bot-game';
import { createRoom } from './create-room';
import { createVsBotGame } from './create-vs-bot-game';
import { getOpenRooms } from './get-open-rooms';
import { joinRoom } from './join-room';
import { DEFAULT_BOT_TURN_GAP_MS } from '@application/composable/game-session/bot/default-bot-turn-gap';
import { evictIdleSessions } from '@application/composable/game-session/session/evict-idle-sessions';
import { getGameReplay } from './get-game-replay';
import { sendGameRecord } from './send-game-record';
import { sendWatchRecord } from './send-watch-record';
import { fanoutEvent } from '@application/composable/game-session/fanout/fanout-event';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { noteGameEnded } from '@application/composable/game-session/session/note-game-ended';
import { getSeatSubject } from './get-seat-subject';
import { registerSeatConnection } from './register-seat-connection';
import { registerWatchConnection } from './register-watch-connection';
import { sendGameSnapshot } from './send-game-snapshot';
import { sendWatchSnapshot } from './send-watch-snapshot';
import { stepBotVsBotGame } from './step-bot-vs-bot-game';
import { submitPlayerChoice } from './submit-player-choice';
import { unregisterSeatConnection } from './unregister-seat-connection';
import { unregisterWatchConnection } from './unregister-watch-connection';

/** What the session API is built from: the engine's storage and the army lists. */
interface GameSessionUseCasesDeps {
  enginePorts: EnginePorts;
  ownedArmyStorage: OwnedArmyStorage;
  /** Gap between consecutive bot submits. Defaults to 1s; use `0` in tests. */
  botTurnGapMs?: number;
  /** Where a bot or engine failure in a live game is reported; composition passes Fastify's logger. */
  logger: LoggerPort;
  /**
   * Drop a game from the engine's storage when its session is evicted;
   * composition passes the in-memory engine ports' `forgetGame`.
   */
  forgetEngineGame: (gameId: string) => void;
  /** The clock idle time is measured on. Defaults to `Date.now`; specs pass their own. */
  now?: () => number;
}

/** Session API plus fanout hooks for engine port wiring. */
interface GameSessionRuntime extends GameSessionUseCasesPort {
  /** Called by the engine's event-append hook so each applied event reaches the sockets. */
  fanoutEvent: (gameId: string, event: Event) => void;
  /** Called by composition's timer, so games idle with no socket leave memory. */
  evictIdleSessions: () => void;
}

/**
 * Build the live-game session API for this process.
 *
 * Maps and the rules runner live here. Each operation is a separate module
 * that receives that store. Fan-out hooks are returned alongside the port so
 * composition can pass them to the in-memory engine.
 *
 * @param deps - Engine ports, army storage, and an optional bot turn gap.
 * @returns Use cases plus the two fan-out hooks and the idle-session sweep.
 */
const createGameSessionUseCases = (
  deps: GameSessionUseCasesDeps,
): GameSessionRuntime => {
  // The one mutable store for this process: games are not persisted, and a
  // restart drops them.
  const store: GameSessionStore = {
    botTurnGapMs: deps.botTurnGapMs ?? DEFAULT_BOT_TURN_GAP_MS,
    botsByGameId: new Map(),
    connections: new Map(),
    endedAtByGameId: new Map(),
    enginePorts: deps.enginePorts,
    forgetEngineGame: deps.forgetEngineGame,
    lastActivityByGameId: new Map(),
    logger: deps.logger,
    metaByGameId: new Map(),
    now: deps.now ?? Date.now,
    ownedArmyStorage: deps.ownedArmyStorage,
    runner: createGameRunner(deps.enginePorts),
    submitQueues: new Map(),
    watchers: new Map(),
  };

  return {
    createBotVsBotGame: (subject, body) =>
      createBotVsBotGame(store, subject, body),
    createRoom: (subject, body) => createRoom(store, subject, body),
    createVsBotGame: (subject, body) => createVsBotGame(store, subject, body),
    evictIdleSessions: () => {
      evictIdleSessions(store);
    },
    fanoutEvent: (gameId, event) => {
      // The ending is noted before the event goes out, so the game's retention
      // runs from the moment its winner was named.
      noteGameEnded(store, gameId, event);
      fanoutEvent(store, gameId, event);
    },
    getGameReplay: (subject, gameId) => getGameReplay(store, subject, gameId),
    getOpenRooms: (subject) => getOpenRooms(store, subject),
    getSeatSubject: (gameId, side) => getSeatSubject(store, gameId, side),
    joinRoom: (subject, roomId, body) => joinRoom(store, subject, roomId, body),
    registerSeatConnection: (connection) =>
      registerSeatConnection(store, connection),
    registerWatchConnection: (connection) =>
      registerWatchConnection(store, connection),
    sendGameRecord: (connection) => sendGameRecord(store, connection),
    sendGameSnapshot: (connection) => sendGameSnapshot(store, connection),
    sendWatchRecord: (connection) => sendWatchRecord(store, connection),
    sendWatchSnapshot: (connection) => sendWatchSnapshot(store, connection),
    stepBotVsBotGame: (connection) => stepBotVsBotGame(store, connection),
    submitPlayerChoice: (input) => submitPlayerChoice(store, input),
    unregisterSeatConnection: (connection) =>
      unregisterSeatConnection(store, connection),
    unregisterWatchConnection: (connection) =>
      unregisterWatchConnection(store, connection),
  };
};

export type { GameSessionRuntime, GameSessionUseCasesDeps };
export { BOT_SUBJECT } from '@application/composable/game-session/bot/bot-subject';
export { createGameSessionUseCases };
