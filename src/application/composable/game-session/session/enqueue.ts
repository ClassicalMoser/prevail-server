import type { GameSessionStore } from './game-session-store';
import { touchSession } from './touch-session';

/**
 * Run work for one game after that game's previous job finishes.
 *
 * A failed prior job does not block the queue. Submit, create, and seat
 * registration share this queue so a bot turn and a human submit cannot overlap.
 * Each job counts as activity on the game when it starts and when it ends, so
 * a game is not evicted as idle while its queue is working.
 *
 * @param store - Live-game memory.
 * @param gameId - Game whose queue should run the work.
 * @param work - Job to run once the previous job settles.
 * @returns The job's result.
 */
const enqueue = async <T>(
  store: GameSessionStore,
  gameId: string,
  work: () => Promise<T>,
): Promise<T> => {
  // One chain per game: this job starts only when the one before it has finished,
  // so no two choices validate against the same stale state.
  const previous = store.submitQueues.get(gameId) ?? Promise.resolve();
  const run = (async (): Promise<T> => {
    try {
      await previous;
    } catch {
      // Keep the per-game queue moving after a prior failure.
    }
    touchSession(store, gameId);
    try {
      const result = await work();
      return result;
    } finally {
      // A long job (a run of paced bot turns) ends later than it started; the
      // idle time runs from its end.
      touchSession(store, gameId);
    }
  })();
  // The next job for this game waits on this one. Only a hosted game keeps a
  // queue: a message for a game evicted a moment ago still runs, and is
  // refused by its own access check, but leaves no entry behind that no sweep
  // would ever visit.
  if (store.metaByGameId.has(gameId)) {
    store.submitQueues.set(gameId, run);
  }
  return run;
};

export { enqueue };
