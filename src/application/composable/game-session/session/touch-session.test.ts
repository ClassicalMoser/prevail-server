import { gameSessionStore } from '@testing';
import { touchSession } from './touch-session';

describe('touchSession function', () => {
  it(
    'records the clock as the last activity of a hosted game',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A hosted game, and a clock reading 1234.
      const store = gameSessionStore({ now: () => 1234 });
      store.metaByGameId.set('game-1', {
        creatorSubject: 'auth0|a',
        gameMode: 'mini',
        kind: 'botVsBot',
        stuck: false,
      });

      touchSession(store, 'game-1');

      expect(store.lastActivityByGameId.get('game-1')).toBe(1234);
    },
  );

  it(
    'records nothing for a game this server does not host',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // No meta for game-9: a socket asked about an id that was never created.
      const store = gameSessionStore({ now: () => 1234 });

      touchSession(store, 'game-9');

      expect(store.lastActivityByGameId.size).toBe(0);
    },
  );
});
