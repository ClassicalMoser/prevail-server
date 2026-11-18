import { gameSessionStore, miniArmy, recordingLogger } from '@testing';
import { buildNewGame } from './build-new-game';
import { persistNewGame } from './persist-new-game';

const game = buildNewGame({
  blackArmy: miniArmy('b'),
  blackPlayerId: 'black-player',
  gameId: 'game-1',
  gameMode: 'mini',
  whiteArmy: miniArmy('w'),
  whitePlayerId: 'white-player',
});

// Rules-side storage ports are mocked, so the save can be made to succeed or fail on demand.
/** A store whose game save succeeds, or fails with the reason the test names. */
const storeWhere = (fails: {
  save?: string;
}): ReturnType<typeof gameSessionStore> => {
  const store = gameSessionStore({ logger: recordingLogger() });
  vi.mocked(store.enginePorts.gameStorage.saveNewGame).mockResolvedValue(
    fails.save === undefined
      ? { data: undefined, result: true }
      : { errorReason: fails.save, result: false },
  );
  return store;
};

describe('persistNewGame function', () => {
  it(
    'saves the game, with its stream of events still empty',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The save succeeds.
      const store = storeWhere({});

      await expect(persistNewGame(store, game)).resolves.toBeUndefined();
      // The game is saved as built: nothing played, so no events recorded.
      expect(store.enginePorts.gameStorage.saveNewGame).toHaveBeenCalledWith(
        expect.objectContaining({ events: [], id: 'game-1' }),
      );
    },
  );

  it('answers 500 when the save fails', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    // Saving the game fails.
    const store = storeWhere({ save: 'disk full' });

    // The creator gets a fixed message; storage's own reason is not theirs to read.
    await expect(persistNewGame(store, game)).resolves.toStrictEqual({
      message: 'Failed to create game',
      status: 500,
      success: false,
    });
  });

  it(
    "logs storage's reason when the save fails",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Saving the game fails with storage's own reason.
      const logger = recordingLogger();
      const store = storeWhere({ save: 'disk full' });
      store.logger = logger;

      await persistNewGame(store, game);

      // The operator's log keeps the reason the creator was not shown.
      expect(logger.errors).toStrictEqual([
        'persistNewGame: saving game game-1 failed: disk full',
      ]);
    },
  );
});
