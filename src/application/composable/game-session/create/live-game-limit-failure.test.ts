import { gameSessionStore } from '@testing';
import { liveGameLimitFailure } from './live-game-limit-failure';

/** A store holding four vs-bot games for `auth0|a`, and one bot-vs-bot game for `subject`. */
const storeHolding = (subject: string): ReturnType<typeof gameSessionStore> => {
  const store = gameSessionStore();
  for (const gameId of ['g1', 'g2', 'g3', 'g4']) {
    store.metaByGameId.set(gameId, {
      gameMode: 'mini',
      humanSide: 'white',
      humanSubject: 'auth0|a',
      kind: 'vsBot',
    });
  }
  store.metaByGameId.set('g5', {
    creatorSubject: subject,
    gameMode: 'mini',
    kind: 'botVsBot',
    stuck: false,
  });
  return store;
};

describe('liveGameLimitFailure function', () => {
  it(
    'refuses a subject holding five games of either kind with 429',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // Four vs-bot games and one bot-vs-bot game, all the same subject's.
      const store = storeHolding('auth0|a');

      expect(liveGameLimitFailure(store, 'auth0|a')).toStrictEqual({
        message: 'Too many live games',
        status: 429,
        success: false,
      });
    },
  );

  it('does not count games another subject holds', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // The fifth game is someone else's, so this subject holds four.
    const store = storeHolding('auth0|b');

    expect(liveGameLimitFailure(store, 'auth0|a')).toBeUndefined();
  });
});
