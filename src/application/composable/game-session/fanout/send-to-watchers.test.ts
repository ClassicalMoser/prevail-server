import type { GameWatchConnection, GameWatchOutbound } from '@ports';
import { gameSessionStore, recordingLogger, watcher } from '@testing';
import { sendToWatchers } from './send-to-watchers';

describe('sendToWatchers function', () => {
  it(
    'sends the message to every watcher of that game only',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // One watcher on game-1 and one on another game; only the first should hear it.
      const watching = watcher('game-1');
      const elsewhere = watcher('game-2');
      const store = gameSessionStore({
        watchers: new Map([
          ['game-1', new Set([watching.connection])],
          ['game-2', new Set([elsewhere.connection])],
        ]),
      });
      const message: GameWatchOutbound = { payload: {}, type: 'gameEffect' };

      sendToWatchers({ gameId: 'game-1', message, store });

      expect(watching.sent).toStrictEqual([message]);
      expect(elsewhere.sent).toStrictEqual([]);
    },
  );

  it(
    'still sends to a watcher after another watcher throws',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // Two watcher sockets on one game; the first one's send throws.
      const broken: GameWatchConnection = {
        close: vi.fn<(reason: string) => void>(),
        gameId: 'game-1',
        send: () => {
          throw new Error('socket closed');
        },
        subject: 'auth0|human',
      };
      const watching = watcher('game-1');
      const logger = recordingLogger();
      const store = gameSessionStore({
        logger,
        watchers: new Map([['game-1', new Set([broken, watching.connection])]]),
      });
      const message: GameWatchOutbound = { payload: {}, type: 'gameEffect' };

      sendToWatchers({ gameId: 'game-1', message, store });

      // The open watcher still gets the message, and the broken one is logged.
      expect(watching.sent).toStrictEqual([message]);
      expect(logger.errors).toHaveLength(1);
    },
  );
});
