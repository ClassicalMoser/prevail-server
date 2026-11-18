import { hostedBotVsBotGame, watcher } from '@testing';
import { registerWatchConnection } from './register-watch-connection';
import { stepBotVsBotGame } from './step-bot-vs-bot-game';
import { unregisterWatchConnection } from './unregister-watch-connection';

describe('unregisterWatchConnection function', () => {
  it(
    'stops a closed watcher from receiving the stream',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store, gameId } = await hostedBotVsBotGame();
      const { connection, sent } = watcher(gameId);
      await registerWatchConnection(store, connection);

      // The watcher closes; a later step from the same socket is then refused rather than streamed.
      unregisterWatchConnection(store, connection);
      const stepped = await stepBotVsBotGame(store, connection);

      // Once closed, it is no longer a registered watcher at all.
      expect(stepped).toMatchObject({ status: 400, success: false });
      // Only what registration sent: the opening snapshot and its event log.
      expect(sent).toHaveLength(2);
    },
  );

  it(
    'records the close as activity on the game',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A watcher registered on a hosted game, which closes when the clock
      // reads 31.
      const { store, gameId } = await hostedBotVsBotGame();
      const { connection } = watcher(gameId);
      await registerWatchConnection(store, connection);
      store.now = (): number => 31;

      unregisterWatchConnection(store, connection);

      // The idle time starts when the last socket left.
      expect(store.lastActivityByGameId.get(gameId)).toBe(31);
    },
  );
});
