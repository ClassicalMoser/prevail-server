import type {
  EnginePorts,
  createGameRunner,
} from '@classicalmoser/prevail-rules/application';
import type { Bot } from '@classicalmoser/prevail-rules/bot';
import type { PlayerSide } from '@classicalmoser/prevail-rules/domain';
import type {
  GameSeatConnection,
  GameWatchConnection,
  LoggerPort,
  OwnedArmyStorage,
} from '@ports';
import type { GameSessionMeta } from './game-session-meta';

type GameRunner = ReturnType<typeof createGameRunner>;

/**
 * Mutable process memory for one server's live games.
 *
 * Maps are created once when the use cases are built. Each session operation
 * receives this store instead of closing over the factory.
 */
interface GameSessionStore {
  /** Who may open a game and what kind it is; a game with no entry is not hosted here. */
  metaByGameId: Map<string, GameSessionMeta>;
  /** Open seat sockets per human-vs-bot game; fanout sends each its own projected view. */
  connections: Map<string, Set<GameSeatConnection>>;
  /** Sockets watching a bot-vs-bot game. They get authoritative messages. */
  watchers: Map<string, Set<GameWatchConnection>>;
  /**
   * The rules bot playing each bot seat of each game. A bot keeps the Move
   * order it planned between the choices that carry it out, so each seat
   * keeps one bot for the whole game; `botForSeat` makes it on first use.
   */
  botsByGameId: Map<string, Partial<Record<PlayerSide, Bot>>>;
  /** The tail of each game's job chain; `enqueue` appends to it so one game's jobs never overlap. */
  submitQueues: Map<string, Promise<unknown>>;
  /** The rules engine's runner: the only judge of a choice and the only thing that applies effects. */
  runner: GameRunner;
  /** Where the engine keeps games and event streams; its write hooks drive fanout. */
  enginePorts: EnginePorts;
  /** Where a creator's saved armies are read when a game is created. */
  ownedArmyStorage: OwnedArmyStorage;
  /** Pause between consecutive bot submits so a human can follow the bot's moves. */
  botTurnGapMs: number;
  /**
   * Where a bot or engine failure is reported. A refused bot choice is a bug,
   * not a player's mistake, so it is logged here rather than sent to a socket.
   */
  logger: LoggerPort;
  /**
   * When each hosted game last saw activity: a queued job, its creation, or a
   * socket closing. Eviction drops a game idle for the limit with no socket.
   */
  lastActivityByGameId: Map<string, number>;
  /**
   * When each finished game ended. A game still in play has no entry.
   * Eviction drops a finished game once it has been kept for the retention
   * time, even with a socket still open on it.
   */
  endedAtByGameId: Map<string, number>;
  /** The clock activity is read from, in milliseconds; injected so specs set the time. */
  now: () => number;
  /**
   * Drop a game from the engine's storage when its session is evicted. The
   * rules engine ports have no delete, so composition passes the in-memory
   * adapter's own.
   */
  forgetEngineGame: (gameId: string) => void;
}

export type { GameSessionStore };
