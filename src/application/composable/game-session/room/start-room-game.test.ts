import { gameSchema } from '@classicalmoser/prevail-rules/domain';
import assert from 'node:assert/strict';
import {
  blackArmyId,
  liveGameStore,
  miniArmy,
  seatConnection,
  whiteArmyId,
} from '@testing';
import type { RoomSessionMeta } from '../session/game-session-meta';
import { startRoomGame } from './start-room-game';

/** The room's id, which the game takes: a game id is a UUID. */
const roomId = '66666666-6666-4666-8666-666666666666';

/** A room the creator opened on black. */
const room: RoomSessionMeta = {
  createdAt: 0,
  creatorArmyId: blackArmyId,
  creatorSide: 'black',
  creatorSubject: 'auth0|creator',
  gameMode: 'mini',
  kind: 'room',
};

describe('startRoomGame function', () => {
  it(
    "saves the game under the room id, each army on its player's side",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store, enginePorts } = liveGameStore({});
      store.metaByGameId.set(roomId, room);

      // The creator, on black, brought the black fixture army; the joiner the white.
      const failure = await startRoomGame(store, {
        creatorArmy: miniArmy(blackArmyId),
        joinerArmy: miniArmy(whiteArmyId),
        joinerSubject: 'auth0|joiner',
        room,
        roomId,
      });

      expect(failure).toBeUndefined();
      const saved = await enginePorts.gameStorage.getGame(roomId, 'mini');
      assert.ok(saved !== undefined);
      assert.ok(saved.result);
      const game = gameSchema.parse(saved.data);
      expect(game.blackArmy.id).toBe(blackArmyId);
      expect(game.whiteArmy.id).toBe(whiteArmyId);
    },
  );

  it(
    'replaces the room record with a game between the two subjects',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store } = liveGameStore({});
      store.metaByGameId.set(roomId, room);

      await startRoomGame(store, {
        creatorArmy: miniArmy(blackArmyId),
        joinerArmy: miniArmy(whiteArmyId),
        joinerSubject: 'auth0|joiner',
        room,
        roomId,
      });

      expect(store.metaByGameId.get(roomId)).toStrictEqual({
        blackSubject: 'auth0|creator',
        gameMode: 'mini',
        kind: 'pvp',
        whiteSubject: 'auth0|joiner',
      });
    },
  );

  it(
    "sends the game record to the creator's waiting socket",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store } = liveGameStore({});
      store.metaByGameId.set(roomId, room);
      const waiting = seatConnection({
        gameId: roomId,
        side: 'black',
        subject: 'auth0|creator',
      });
      store.connections.set(roomId, new Set([waiting.connection]));

      await startRoomGame(store, {
        creatorArmy: miniArmy(blackArmyId),
        joinerArmy: miniArmy(whiteArmyId),
        joinerSubject: 'auth0|joiner',
        room,
        roomId,
      });

      expect(waiting.sent).toHaveLength(1);
      expect(waiting.sent[0]).toMatchObject({
        payload: { id: roomId },
        type: 'gameRecord',
      });
    },
  );
});
