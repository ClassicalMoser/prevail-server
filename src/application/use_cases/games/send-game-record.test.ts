import { whiteInGameWsContract } from '@classicalmoser/prevail-contracts';
import {
  gameSchema,
  projectGameForVisibility,
} from '@classicalmoser/prevail-rules/domain';
import type { GameSeatConnection, GameSessionOutbound } from '@ports';
import assert from 'node:assert/strict';
import {
  blackArmyId,
  hostedRoom,
  liveGameStore,
  miniArmy,
  whiteArmyId,
} from '@testing';
import { createVsBotGame } from './create-vs-bot-game';
import { registerSeatConnection } from './register-seat-connection';
import { sendGameRecord } from './send-game-record';

/** A fresh vs-bot game whose human plays white, and that seat's socket. */
const hostedSeat = async (): Promise<{
  store: ReturnType<typeof liveGameStore>['store'];
  enginePorts: ReturnType<typeof liveGameStore>['enginePorts'];
  socket: { connection: GameSeatConnection; sent: GameSessionOutbound[] };
}> => {
  const { store, enginePorts } = liveGameStore({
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
  // The socket keeps what it is sent, typed, so a spec can read the record.
  const sent: GameSessionOutbound[] = [];
  const socket = {
    connection: {
      close: vi.fn<(reason: string) => void>(),
      gameId: created.data,
      send: (message: GameSessionOutbound): void => {
        sent.push(message);
      },
      side: 'white' as const,
      subject: 'auth0|human-sub',
    },
    sent,
  };
  return { enginePorts, socket, store };
};

describe('sendGameRecord function', () => {
  it(
    "resends the whole game in the seat's view on request",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The human's seat is registered, and its opening record forgotten so
      // only the requested one is counted.
      const { store, enginePorts, socket } = await hostedSeat();
      await registerSeatConnection(store, socket.connection);
      socket.sent.length = 0;

      const sent = await sendGameRecord(store, socket.connection);

      // One record, as white may see the stored game: the board and the log
      // a reloaded client rebuilds from.
      const game = await enginePorts.gameStorage.getGame(
        socket.connection.gameId,
        'mini',
      );
      assert.ok(game?.result === true);
      expect(sent).toStrictEqual({ data: undefined, success: true });
      expect(socket.sent.map((message) => message.type)).toStrictEqual([
        'gameRecord',
      ]);
      expect(
        whiteInGameWsContract.validators.outbound.gameRecord.parse(
          structuredClone(socket.sent[0]?.payload),
        ),
      ).toStrictEqual(
        projectGameForVisibility(gameSchema.parse(game.data), 'whiteSeen'),
      );
    },
  );

  it(
    'refuses a seat socket that has not been registered',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The socket never registered, so a record request cannot skip the
      // open-time check.
      const { store, socket } = await hostedSeat();

      const sent = await sendGameRecord(store, socket.connection);

      expect(sent).toMatchObject({ status: 400, success: false });
      expect(socket.sent).toStrictEqual([]);
    },
  );

  it(
    'sends nothing, and refuses nothing, in a room still waiting for a second player',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The creator's socket is registered on a room nobody has joined.
      const { store, creatorSeat } = await hostedRoom();

      const result = await sendGameRecord(store, creatorSeat.connection);

      // There is no game to send yet; the record comes when a player joins.
      expect(result).toStrictEqual({ data: undefined, success: true });
      expect(creatorSeat.sent).toStrictEqual([]);
    },
  );
});
