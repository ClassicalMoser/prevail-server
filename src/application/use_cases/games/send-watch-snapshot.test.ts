import { gameSchema } from '@classicalmoser/prevail-rules/domain';
import assert from 'node:assert/strict';
import { hostedBotVsBotGame, watcher } from '@testing';
import { registerWatchConnection } from './register-watch-connection';
import { sendWatchSnapshot } from './send-watch-snapshot';

describe('sendWatchSnapshot function', () => {
  it(
    'resends the authoritative snapshot to a registered watcher',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store, enginePorts, gameId } = await hostedBotVsBotGame();
      const { connection, sent } = watcher(gameId);
      // TODO(wrong): registration now sends the opening game record, not a
      // snapshot.
      // The creator registers as a watcher and receives the opening snapshot.
      await registerWatchConnection(store, connection);

      // An explicit resync request sends a second snapshot.
      const resent = await sendWatchSnapshot(store, connection);

      expect(resent).toStrictEqual({ data: undefined, success: true });
      // The opening record, then the resync: a snapshot alone.
      expect(sent.map((message) => message.type)).toStrictEqual([
        'gameRecord',
        'gameSnapshot',
      ]);
      // Nothing is projected: both seats are bots, so the watcher is sent the
      // stored state as it is, every card in view.
      const stored = await enginePorts.gameStorage.getGame(gameId, 'mini');
      assert.ok(stored?.result === true);
      expect(sent[1]?.payload).toStrictEqual(
        gameSchema.parse(stored.data).gameState,
      );
    },
  );

  it(
    'refuses a watcher that has not been registered',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store, gameId } = await hostedBotVsBotGame();
      // This watcher never registers, so a resync request cannot skip the open-time check.
      const { connection, sent } = watcher(gameId);

      const resent = await sendWatchSnapshot(store, connection);

      expect(resent).toMatchObject({ status: 400, success: false });
      expect(sent).toStrictEqual([]);
    },
  );
});
