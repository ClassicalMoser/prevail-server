import { gameSessionStore } from '@testing';
import { requireSeat } from './require-seat';

const vsBotMeta = {
  gameMode: 'mini',
  humanSide: 'white',
  humanSubject: 'auth0|human',
  kind: 'vsBot',
} as const;

const botVsBotMeta = {
  creatorSubject: 'auth0|human',
  gameMode: 'mini',
  kind: 'botVsBot',
  stuck: false,
} as const;

describe('requireSeat function', () => {
  it('admits the human to their own seat', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // A human-vs-bot game where the human plays white.
    const store = gameSessionStore({
      metaByGameId: new Map([['game-1', { ...vsBotMeta }]]),
    });

    expect(
      requireSeat(store, {
        gameId: 'game-1',
        side: 'white',
        subject: 'auth0|human',
      }),
    ).toMatchObject({ data: { kind: 'vsBot' }, success: true });
  });

  it("refuses the human the bot's seat with 403", { timeout: 5000 }, () => {
    expect.hasAssertions();

    // The human holds white, so black is the bot's seat; a human may not speak for it.
    const store = gameSessionStore({
      metaByGameId: new Map([['game-1', { ...vsBotMeta }]]),
    });

    expect(
      requireSeat(store, {
        gameId: 'game-1',
        side: 'black',
        subject: 'auth0|human',
      }),
    ).toMatchObject({ status: 403, success: false });
  });

  it(
    'answers 404 for a game this process does not host',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      expect(
        // An empty store: this process hosts no such game, so the answer is not-found.
        requireSeat(gameSessionStore(), {
          gameId: 'nope',
          side: 'white',
          subject: 'auth0|human',
        }),
      ).toMatchObject({ status: 404, success: false });
    },
  );

  it(
    'answers 404 for a bot-vs-bot game, which has no seats',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A bot-vs-bot game has only watchers, so asking for a seat in it finds nothing.
      const store = gameSessionStore({
        metaByGameId: new Map([['game-1', { ...botVsBotMeta }]]),
      });

      expect(
        requireSeat(store, {
          gameId: 'game-1',
          side: 'white',
          subject: 'auth0|human',
        }),
      ).toMatchObject({ status: 404, success: false });
    },
  );

  it('admits each of two players to their own seat', { timeout: 5000 }, () => {
    expect.hasAssertions();

    const store = gameSessionStore({
      metaByGameId: new Map([
        [
          'game-1',
          {
            blackSubject: 'auth0|black',
            gameMode: 'mini',
            kind: 'pvp',
            whiteSubject: 'auth0|white',
          },
        ],
      ]),
    });

    expect(
      requireSeat(store, {
        gameId: 'game-1',
        side: 'black',
        subject: 'auth0|black',
      }),
    ).toMatchObject({ data: { kind: 'pvp' }, success: true });
  });

  it(
    "refuses a player the other player's seat with 403",
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      const store = gameSessionStore({
        metaByGameId: new Map([
          [
            'game-1',
            {
              blackSubject: 'auth0|black',
              gameMode: 'mini',
              kind: 'pvp',
              whiteSubject: 'auth0|white',
            },
          ],
        ]),
      });

      expect(
        requireSeat(store, {
          gameId: 'game-1',
          side: 'white',
          subject: 'auth0|black',
        }),
      ).toMatchObject({ status: 403, success: false });
    },
  );

  it(
    'refuses anyone the free seat of a room nobody has joined, with 403',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // The creator holds white; black is nobody's yet, not even theirs.
      const store = gameSessionStore({
        metaByGameId: new Map([
          [
            'room-1',
            {
              createdAt: 0,
              creatorArmyId: 'army-1',
              creatorSide: 'white',
              creatorSubject: 'auth0|creator',
              gameMode: 'mini',
              kind: 'room',
            },
          ],
        ]),
      });

      expect(
        requireSeat(store, {
          gameId: 'room-1',
          side: 'black',
          subject: 'auth0|creator',
        }),
      ).toMatchObject({ status: 403, success: false });
    },
  );
});
