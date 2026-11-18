import { botVsBotCreator, hostedBotVsBotGame, watcher } from '@testing';
import { registerWatchConnection } from './register-watch-connection';

describe('registerWatchConnection function', () => {
  it(
    'sends the authoritative opening snapshot first',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A hosted bot-vs-bot game created by `botVsBotCreator`; the default watcher is that creator.
      const { store, gameId } = await hostedBotVsBotGame();
      const { connection, sent } = watcher(gameId);

      // A watcher is sent the authoritative state first: it has no hand to hide.
      const registered = await registerWatchConnection(store, connection);

      expect(registered).toStrictEqual({ data: undefined, success: true });
      // Then the game's events so far, none yet before a step, so a reload
      // restores the log beside the board.
      expect(sent).toMatchObject([
        {
          payload: { visibility: 'authoritative' },
          type: 'gameSnapshot',
        },
        { payload: [], type: 'eventLog' },
      ]);
    },
  );

  it(
    'refuses a subject that did not create the game',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store, gameId } = await hostedBotVsBotGame();
      // A different subject from the creator: only the creator may watch.
      const { connection, sent } = watcher(gameId, `${botVsBotCreator}-other`);

      const registered = await registerWatchConnection(store, connection);

      expect(registered).toMatchObject({ status: 403, success: false });
      expect(sent).toStrictEqual([]);
    },
  );

  it(
    'refuses a fifth watcher socket on one game with 429',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A hosted bot-vs-bot game its creator already watches from four sockets.
      const { store, gameId } = await hostedBotVsBotGame();
      const open = Array.from({ length: 4 }, () => watcher(gameId).connection);
      store.watchers.set(gameId, new Set(open));

      // The creator opens a fifth.
      const fifth = watcher(gameId);
      const registered = await registerWatchConnection(store, fifth.connection);

      // Refused before it joins the watcher set, and sent nothing.
      expect(registered).toStrictEqual({
        message: 'Too many sockets already open',
        status: 429,
        success: false,
      });
      expect(fifth.sent).toStrictEqual([]);
    },
  );
});
