import { gameSessionStore } from '@testing';
import { hostedGameLimitFailure } from './hosted-game-limit-failure';

/** A store hosting `count` bot-vs-bot games, each a different subject's. */
const storeHosting = (count: number): ReturnType<typeof gameSessionStore> => {
  const store = gameSessionStore();
  for (let index = 0; index < count; index += 1) {
    store.metaByGameId.set(`g${index}`, {
      creatorSubject: `auth0|${index}`,
      gameMode: 'mini',
      kind: 'botVsBot',
      stuck: false,
    });
  }
  return store;
};

describe('hostedGameLimitFailure function', () => {
  it(
    'refuses a new game with 503 once five hundred are hosted',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      const store = storeHosting(500);

      expect(hostedGameLimitFailure(store)).toStrictEqual({
        message:
          'The server is hosting as many games as it can; try again shortly',
        status: 503,
        success: false,
      });
    },
  );

  it('allows a new game while fewer are hosted', { timeout: 5000 }, () => {
    expect.hasAssertions();

    const store = storeHosting(499);

    expect(hostedGameLimitFailure(store)).toBeUndefined();
  });
});
