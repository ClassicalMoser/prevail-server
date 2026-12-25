import { whiteInGameWsContract } from '@classicalmoser/prevail-contracts';
import type { GameSessionOutbound } from '@ports';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { enqueue } from '@application/composable/game-session/session/enqueue';
import {
  blackArmyId,
  hostedRoom,
  liveGameStore,
  miniArmy,
  seatConnection,
  whiteArmyId,
} from '@testing';
import { createVsBotGame } from './create-vs-bot-game';
import { registerSeatConnection } from './register-seat-connection';
import { sendGameSnapshot } from './send-game-snapshot';

describe('sendGameSnapshot function', () => {
  it(
    'resends the current seat-visible gameSnapshot on explicit request',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Mini-legal armies for both sides, so a vs-bot game can be created.
      const { store } = liveGameStore({
        [blackArmyId]: miniArmy(blackArmyId),
        [whiteArmyId]: miniArmy(whiteArmyId),
      });

      const created = await createVsBotGame(store, 'auth0|human-sub', {
        blackArmyId,
        gameMode: 'mini',
        humanSide: 'white',
        whiteArmyId,
      });
      assert.ok(created.success);

      const messages: GameSessionOutbound[] = [];
      const connection = {
        close: vi.fn<(reason: string) => void>(),
        gameId: created.data,
        send: (message: GameSessionOutbound): void => {
          messages.push(message);
        },
        side: 'white' as const,
        subject: 'auth0|human-sub',
      };
      // TODO(wrong): the opening message is the game record now, not a
      // snapshot; it is still cleared below before the resync is counted.
      // The human connects and gets an opening snapshot.
      const registered = await registerSeatConnection(store, connection);
      expect(registered.success).toBe(true);
      // Forget the opening snapshot so only the explicitly requested resend is counted.
      messages.length = 0;

      // The client asks again; it receives the current state once more, as its own side sees it.
      const sent = await sendGameSnapshot(store, connection);
      expect(sent).toStrictEqual({ data: undefined, success: true });
      // Only the snapshot: the cheap catch-up, with no record or events.
      expect(messages).toStrictEqual([
        expect.objectContaining({ type: 'gameSnapshot' }),
      ]);
      expect(
        whiteInGameWsContract.validators.outbound.gameSnapshot.parse(
          structuredClone(messages[0]?.payload),
        ).visibility,
      ).toBe('whiteSeen');
    },
  );

  it(
    'waits for the job already on the game queue before it sends',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A registered human seat on a fresh vs-bot game.
      const { store } = liveGameStore({
        [blackArmyId]: miniArmy(blackArmyId),
        [whiteArmyId]: miniArmy(whiteArmyId),
      });
      const created = await createVsBotGame(store, 'auth0|human-sub', {
        blackArmyId,
        gameMode: 'mini',
        humanSide: 'white',
        whiteArmyId,
      });
      assert.ok(created.success);
      const { connection, sent } = seatConnection({
        gameId: created.data,
        side: 'white',
        subject: 'auth0|human-sub',
      });
      await registerSeatConnection(store, connection);
      sent.length = 0;

      // A job (standing in for a choice and its bot turns) holds the queue open.
      const gate = new EventTarget();
      const held = enqueue(store, created.data, async () => {
        await once(gate, 'open');
      });

      // The resync is asked for while that job runs; it must not land mid-job.
      const resync = sendGameSnapshot(store, connection);
      await delay(20);
      expect(sent).toStrictEqual([]);

      // Once the job finishes, the resync sends.
      gate.dispatchEvent(new Event('open'));
      await held;
      await resync;
      // The snapshot, once.
      expect(sent).toMatchObject([{ type: 'gameSnapshot' }]);
    },
  );

  it(
    'sends nothing, and refuses nothing, in a room still waiting for a second player',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The creator's socket is registered on a room nobody has joined.
      const { store, creatorSeat } = await hostedRoom();

      const result = await sendGameSnapshot(store, creatorSeat.connection);

      // There is no game to send yet; the record comes when a player joins.
      expect(result).toStrictEqual({ data: undefined, success: true });
      expect(creatorSeat.sent).toStrictEqual([]);
    },
  );
});
