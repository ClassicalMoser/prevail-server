import { createBot } from '@classicalmoser/prevail-rules/bot';
import { gameSessionStore, seatConnection, watcher } from '@testing';
import { evictSession } from './evict-session';

describe('evictSession function', () => {
  it(
    'drops everything the store and the engine hold for the game',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A hosted game with meta, an (empty) seat set and watcher set, a bot,
      // a queue and an activity time, and an engine that records what it forgets.
      const forgetEngineGame = vi.fn<(gameId: string) => void>();
      const store = gameSessionStore({ forgetEngineGame });
      store.metaByGameId.set('game-1', {
        creatorSubject: 'auth0|a',
        gameMode: 'mini',
        kind: 'botVsBot',
        stuck: false,
      });
      store.connections.set('game-1', new Set());
      store.watchers.set('game-1', new Set());
      store.botsByGameId.set('game-1', { white: createBot() });
      store.submitQueues.set('game-1', Promise.resolve());
      store.lastActivityByGameId.set('game-1', 5);

      evictSession(store, 'game-1');

      // Nothing of game-1 is left in the session's maps.
      expect({
        activity: store.lastActivityByGameId.size,
        bots: store.botsByGameId.size,
        connections: store.connections.size,
        meta: store.metaByGameId.size,
        queues: store.submitQueues.size,
        watchers: store.watchers.size,
      }).toStrictEqual({
        activity: 0,
        bots: 0,
        connections: 0,
        meta: 0,
        queues: 0,
        watchers: 0,
      });
      // The engine dropped the game, its streams and snapshots.
      expect(forgetEngineGame).toHaveBeenCalledWith('game-1');
    },
  );

  it('leaves another game alone', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // Game-2 has a seat open; only game-1 is evicted.
    const store = gameSessionStore();
    const seat = seatConnection({
      gameId: 'game-2',
      side: 'white',
      subject: 'a',
    });
    store.connections.set('game-2', new Set([seat.connection]));
    store.watchers.set('game-2', new Set([watcher('game-2').connection]));

    evictSession(store, 'game-1');

    expect(store.connections.get('game-2')?.size).toBe(1);
    expect(store.watchers.get('game-2')?.size).toBe(1);
  });
});
