import { botVsBotInGameWsContract } from '@classicalmoser/prevail-contracts';
import { gameSchema } from '@classicalmoser/prevail-rules/domain';
import assert from 'node:assert/strict';
import { hostedBotVsBotGame, watcher } from '@testing';
import { registerWatchConnection } from './register-watch-connection';
import { sendWatchSnapshot } from './send-watch-snapshot';
import { stepBotVsBotGame } from './step-bot-vs-bot-game';

describe('sendWatchSnapshot function', () => {
  it(
    'resends the authoritative snapshot to a registered watcher',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store, gameId } = await hostedBotVsBotGame();
      const { connection, sent } = watcher(gameId);
      // The creator registers as a watcher and receives the opening snapshot.
      await registerWatchConnection(store, connection);

      // An explicit resync request sends a second snapshot.
      const resent = await sendWatchSnapshot(store, connection);

      expect(resent).toStrictEqual({ data: undefined, success: true });
      // Each snapshot is followed by its event log.
      expect(sent.map((message) => message.type)).toStrictEqual([
        'gameSnapshot',
        'eventLog',
        'gameSnapshot',
        'eventLog',
      ]);
    },
  );

  it(
    "sends the game's whole event log, unprojected, after the snapshot",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A watched game stepped once, so it has events to send.
      const { store, enginePorts, gameId } = await hostedBotVsBotGame();
      const { connection, sent } = watcher(gameId);
      await registerWatchConnection(store, connection);
      await stepBotVsBotGame(store, connection);
      sent.length = 0;

      await sendWatchSnapshot(store, connection);

      // The log is the stored record as it is: a watcher has no hand to hide.
      const game = await enginePorts.gameStorage.getGame(gameId, 'mini');
      assert.ok(game?.result === true);
      const { events } = gameSchema.parse(game.data);
      expect(events.length).toBeGreaterThan(0);
      expect(sent[1]?.type).toBe('eventLog');
      expect(
        botVsBotInGameWsContract.validators.outbound.eventLog.parse(
          structuredClone(sent[1]?.payload),
        ),
      ).toStrictEqual(events);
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
