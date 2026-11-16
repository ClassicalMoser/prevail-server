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

// Rules-side storage ports are mocked, so each write can be made to succeed or fail on demand.
/** A store whose engine writes succeed, except the one the test names. */
const storeWhere = (fails: {
  save?: string;
  stream?: string;
}): ReturnType<typeof gameSessionStore> => {
  const store = gameSessionStore({ logger: recordingLogger() });
  vi.mocked(store.enginePorts.gameStorage.saveNewGame).mockResolvedValue(
    fails.save === undefined
      ? { data: undefined, result: true }
      : { errorReason: fails.save, result: false },
  );
  vi.mocked(
    store.enginePorts.eventStreamStorage.newEventStream,
  ).mockResolvedValue(
    fails.stream === undefined
      ? { data: [], result: true }
      : { errorReason: fails.stream, result: false },
  );
  return store;
};

describe('persistNewGame function', () => {
  it(
    'saves the game and opens its round 0 stream',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Both writes succeed.
      const store = storeWhere({});

      await expect(persistNewGame(store, game)).resolves.toBeUndefined();
      expect(
        store.enginePorts.eventStreamStorage.newEventStream,
      ).toHaveBeenCalledWith('game-1', 0);
    },
  );

  it(
    'answers 500 and opens no stream when the save fails',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Saving the game fails; no event stream should be opened for a game that was not saved.
      const store = storeWhere({ save: 'disk full' });

      // The creator gets a fixed message; storage's own reason is not theirs to read.
      await expect(persistNewGame(store, game)).resolves.toStrictEqual({
        message: 'Failed to create game',
        status: 500,
        success: false,
      });
      expect(
        store.enginePorts.eventStreamStorage.newEventStream,
      ).not.toHaveBeenCalled();
    },
  );

  it(
    'answers 500 when the stream cannot be opened',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The game saves but its event stream cannot be opened; the creator still gets the failure.
      const store = storeWhere({ stream: 'no stream' });

      // The creator gets a fixed message; storage's own reason is not theirs to read.
      await expect(persistNewGame(store, game)).resolves.toStrictEqual({
        message: 'Failed to create game',
        status: 500,
        success: false,
      });
    },
  );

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

  it(
    "logs storage's reason when the stream cannot be opened",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The game saves, but its event stream fails with storage's own reason.
      const logger = recordingLogger();
      const store = storeWhere({ stream: 'no stream' });
      store.logger = logger;

      await persistNewGame(store, game);

      // The operator's log keeps the reason the creator was not shown.
      expect(logger.errors).toStrictEqual([
        'persistNewGame: opening the event stream of game game-1 failed: no stream',
      ]);
    },
  );
});
