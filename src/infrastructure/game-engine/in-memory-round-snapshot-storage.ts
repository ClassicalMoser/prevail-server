import type { RoundSnapshotStorage } from '@classicalmoser/prevail-rules/application';
import type { GameState } from '@classicalmoser/prevail-rules/domain';
import type { ForgetsGames } from './forgets-games';
import type { InMemoryEnginePortHooks } from './in-memory-engine-port-hooks';
import { ok, okVoid } from './port-response';
import { streamKey } from './stream-key';
import { streamKeyPrefix } from './stream-key-prefix';

/**
 * In-process round snapshots keyed by game and round, with optional save hooks.
 *
 * @param hooks - Callbacks fired when a snapshot is saved (for WS fanout).
 * `forgetGame` drops every round of a game when its session is evicted.
 *
 * @returns A RoundSnapshotStorage implementation backed by a Map.
 */
const createInMemoryRoundSnapshotStorage = (
  hooks: InMemoryEnginePortHooks,
): RoundSnapshotStorage & ForgetsGames => {
  const snapshots = new Map<string, GameState>();

  return {
    // An evicted game's snapshots go for every round it reached.
    forgetGame: (gameId) => {
      const prefix = streamKeyPrefix(gameId);
      for (const key of snapshots.keys()) {
        if (key.startsWith(prefix)) {
          snapshots.delete(key);
        }
      }
    },
    getRoundSnapshot: async (gameId, roundNumber) => {
      // No snapshot for a round is a success with no value: the round has not
      // been saved yet.
      const snapshot = ok(snapshots.get(streamKey(gameId, roundNumber)));
      return snapshot;
    },
    saveRoundSnapshot: async (gameId, roundNumber, gameState) => {
      snapshots.set(streamKey(gameId, roundNumber), gameState);
      // The saved snapshot is the reconcile point sockets resync from.
      hooks.onRoundSnapshotSaved?.(gameId, roundNumber, gameState);
      const response = okVoid();
      return response;
    },
  };
};

export { createInMemoryRoundSnapshotStorage };
