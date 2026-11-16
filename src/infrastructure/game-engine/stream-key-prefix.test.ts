import { streamKey } from './stream-key';
import { streamKeyPrefix } from './stream-key-prefix';

describe('streamKeyPrefix function', () => {
  it('is the start of every round key of the game', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // Round 12's key of game-1 starts with game-1's prefix.
    expect(streamKey('game-1', 12).startsWith(streamKeyPrefix('game-1'))).toBe(
      true,
    );
  });

  it(
    'is not the start of another game whose id extends it',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // game-10 is not game-1: the colon ends the id.
      expect(
        streamKey('game-10', 1).startsWith(streamKeyPrefix('game-1')),
      ).toBe(false);
    },
  );
});
