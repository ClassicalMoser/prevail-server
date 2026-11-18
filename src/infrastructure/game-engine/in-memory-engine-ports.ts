import type { EnginePorts } from '@classicalmoser/prevail-rules/application';
import { mathRandom } from '@classicalmoser/prevail-rules/application';
import { createInMemoryGameStorage } from './in-memory-game-storage';
import type { ForgetsGames } from './forgets-games';
import type { InMemoryEnginePortHooks } from './in-memory-engine-port-hooks';

// TODO(wrong): rules now has one storage, the game storage, which holds the
// game's whole event stream; there are no longer three to drop a game from.
/** The engine ports, plus the call that drops one game from all three storages. */
type InMemoryEnginePorts = EnginePorts & ForgetsGames;

/**
 * In-memory {@link EnginePorts} for live games (no durable persistence).
 * Optional hooks drive WebSocket fanout on event append / round snapshot.
 *
 * `forgetGame` drops a game from the game, stream and snapshot storage at
 * once, so an evicted session leaves nothing of its game behind.
 * TODO(wrong): the stream and snapshot storages are gone, and so is the
 * round snapshot. The game storage records each event on its game and fires
 * `onEventAppended`; there is no round snapshot hook.
 *
 * @param hooks - Callbacks fired on event append and round snapshot save.
 * @returns The engine ports, and `forgetGame`.
 */
const createInMemoryEnginePorts = (
  hooks: InMemoryEnginePortHooks = {},
): InMemoryEnginePorts => {
  const gameStorage = createInMemoryGameStorage(hooks);
  const ports: InMemoryEnginePorts = {
    // Eviction drops the game from every storage that holds part of it, so
    // none keeps a round of a game no session can reach.
    forgetGame: (gameId) => {
      gameStorage.forgetGame(gameId);
    },
    gameStateSubscribers: [],
    gameStorage,
    // Live games draw for real; a recorded flow passes its own fixed source.
    random: mathRandom,
  };
  return ports;
};

export type { InMemoryEnginePortHooks } from './in-memory-engine-port-hooks';
export type { InMemoryEnginePorts };
export { createInMemoryEnginePorts };
