import { gameSessionStore } from '@testing';
import { enqueue } from './enqueue';

describe('enqueue function', () => {
  it(
    'runs the next job after the previous job rejects',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const store = gameSessionStore();
      // The first job rejects; the queue must not stay broken for the game.
      const failed = enqueue(store, 'game-1', async () => {
        throw new Error('prior');
      });
      // A second job queued behind the failed one still runs.
      const next = enqueue(store, 'game-1', async () => 'kept moving');

      await expect(failed).rejects.toThrow('prior');
      await expect(next).resolves.toBe('kept moving');
    },
  );

  it(
    'records activity for a hosted game when a job runs',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A hosted game, and a clock reading 42.
      const store = gameSessionStore({ now: () => 42 });
      store.metaByGameId.set('game-1', {
        creatorSubject: 'auth0|a',
        gameMode: 'mini',
        kind: 'botVsBot',
        stuck: false,
      });

      await enqueue(store, 'game-1', async () => 'stepped');

      // A job on the game counts as activity, so the game is not idle.
      expect(store.lastActivityByGameId.get('game-1')).toBe(42);
    },
  );

  it(
    'keeps no queue for a game that is not hosted',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A message for a game evicted a moment ago still runs its job.
      const store = gameSessionStore();

      const ran = await enqueue(store, 'gone', async () => 'ran');

      // Nothing is left behind that no sweep would visit.
      expect(ran).toBe('ran');
      expect(store.submitQueues.size).toBe(0);
    },
  );
});
