import type { EnginePorts } from '@classicalmoser/prevail-rules/application';
import { defaultRandom } from '@classicalmoser/prevail-rules/domain';
import { createInMemoryEventStreamStorage } from './in-memory-event-stream-storage';
import { createInMemoryGameStorage } from './in-memory-game-storage';
import type { ForgetsGames } from './forgets-games';
import type { InMemoryEnginePortHooks } from './in-memory-engine-port-hooks';
import { createInMemoryRoundSnapshotStorage } from './in-memory-round-snapshot-storage';

/** The engine ports, plus the call that drops one game from all three storages. */
type InMemoryEnginePorts = EnginePorts & ForgetsGames;

/**
 * In-memory {@link EnginePorts} for live games (no durable persistence).
 * Optional hooks drive WebSocket fanout on event append / round snapshot.
 *
 * `forgetGame` drops a game from the game, stream and snapshot storage at
 * once, so an evicted session leaves nothing of its game behind.
 *
 * @param hooks - Callbacks fired on event append and round snapshot save.
 * @returns The engine ports, and `forgetGame`.
 */
const createInMemoryEnginePorts = (
  hooks: InMemoryEnginePortHooks = {},
): InMemoryEnginePorts => {
  const eventStreamStorage = createInMemoryEventStreamStorage(hooks);
  const gameStorage = createInMemoryGameStorage();
  const roundSnapshotStorage = createInMemoryRoundSnapshotStorage(hooks);
  const ports: InMemoryEnginePorts = {
    eventStreamStorage,
    // Eviction drops the game from every storage that holds part of it, so
    // none keeps a round of a game no session can reach.
    forgetGame: (gameId) => {
      gameStorage.forgetGame(gameId);
      eventStreamStorage.forgetGame(gameId);
      roundSnapshotStorage.forgetGame(gameId);
    },
    gameStateSubscribers: [],
    gameStorage,
    // Live games draw for real; a recorded flow passes its own fixed source.
    random: defaultRandom,
    roundSnapshotStorage,
  };
  return ports;
};

export type { InMemoryEnginePortHooks } from './in-memory-engine-port-hooks';
export type { InMemoryEnginePorts };
export { createInMemoryEnginePorts };
