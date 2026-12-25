import { gameSessionStore } from '@testing';
import { botForSeat } from './bot-for-seat';

describe('botForSeat function', () => {
  it(
    'hands back the same bot each time a seat is asked for',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // White's bot is asked for twice in the same game, as two turns would.
      const store = gameSessionStore();
      const first = botForSeat(store, 'game-1', 'white');
      const second = botForSeat(store, 'game-1', 'white');

      expect(second).toBe(first);
    },
  );

  it('gives each seat of a game its own bot', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // Both seats of one bot-vs-bot game.
    const store = gameSessionStore();
    const white = botForSeat(store, 'game-1', 'white');
    const black = botForSeat(store, 'game-1', 'black');

    expect(black).not.toBe(white);
  });

  it(
    'gives the same seat of another game its own bot',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // White in two different games.
      const store = gameSessionStore();
      const inFirst = botForSeat(store, 'game-1', 'white');
      const inSecond = botForSeat(store, 'game-2', 'white');

      expect(inSecond).not.toBe(inFirst);
    },
  );
});
