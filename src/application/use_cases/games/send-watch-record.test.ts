import { botVsBotInGameWsContract } from '@classicalmoser/prevail-contracts';
import {
  gameSchema,
  projectGameForVisibility,
} from '@classicalmoser/prevail-rules/domain';
import assert from 'node:assert/strict';
import { hostedBotVsBotGame, watcher } from '@testing';
import { registerWatchConnection } from './register-watch-connection';
import { sendWatchRecord } from './send-watch-record';
import { stepBotVsBotGame } from './step-bot-vs-bot-game';

describe('sendWatchRecord function', () => {
  it(
    'resends the whole game, authoritative, on request',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A watched game stepped once, so its record holds events; the opening
      // record is forgotten so only the requested one is counted.
      const { store, enginePorts, gameId } = await hostedBotVsBotGame();
      const { connection, sent } = watcher(gameId);
      await registerWatchConnection(store, connection);
      await stepBotVsBotGame(store, connection);
      sent.length = 0;

      const resent = await sendWatchRecord(store, connection);

      // Nothing is hidden from a watcher: the record is the stored game in
      // the authoritative view.
      const game = await enginePorts.gameStorage.getGame(gameId, 'mini');
      assert.ok(game?.result === true);
      const stored = gameSchema.parse(game.data);
      expect(stored.events.length).toBeGreaterThan(0);
      expect(resent).toStrictEqual({ data: undefined, success: true });
      expect(sent.map((message) => message.type)).toStrictEqual(['gameRecord']);
      expect(
        botVsBotInGameWsContract.validators.outbound.gameRecord.parse(
          structuredClone(sent[0]?.payload),
        ),
      ).toStrictEqual(projectGameForVisibility(stored, 'authoritative'));
    },
  );

  it(
    'refuses a watcher that has not been registered',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // This watcher never registers, so a record request cannot skip the
      // open-time check.
      const { store, gameId } = await hostedBotVsBotGame();
      const { connection, sent } = watcher(gameId);

      const resent = await sendWatchRecord(store, connection);

      expect(resent).toMatchObject({ status: 400, success: false });
      expect(sent).toStrictEqual([]);
    },
  );
});
