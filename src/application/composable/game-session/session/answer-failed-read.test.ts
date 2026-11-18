import { gameSessionStore } from '@testing';
import { answerFailedRead } from './answer-failed-read';

// The runner's one failure, whatever the cause.
const failure = {
  errorReason: 'Game game-1 not found',
  result: false as const,
};

describe('answerFailedRead function', () => {
  it(
    'answers 404 when storage holds no such game',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const store = gameSessionStore();
      // Storage answers with nothing, as for an id it never stored or one
      // that was evicted.
      vi.mocked(store.enginePorts.gameStorage.getGame).mockImplementation(
        async () => {
          /* storage has no game */
        },
      );

      await expect(
        answerFailedRead(store, 'game-1', 'mini', failure),
      ).resolves.toStrictEqual({
        message: 'Game not found',
        status: 404,
        success: false,
      });
    },
  );

  it(
    'throws when storage holds the game but the read failed',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const store = gameSessionStore();
      // Storage holds something for the id, so the runner refused it for
      // another reason: a failed read or a game that is not legal. That is a
      // server fault, not a game that is gone.
      vi.mocked(store.enginePorts.gameStorage.getGame).mockResolvedValue({
        data: { id: 'game-1' },
        result: true,
      });

      await expect(
        answerFailedRead(store, 'game-1', 'mini', {
          errorReason: 'not a legal game',
          result: false,
        }),
      ).rejects.toThrow(
        'answerFailedRead: game game-1 could not be read: not a legal game',
      );
    },
  );
});
