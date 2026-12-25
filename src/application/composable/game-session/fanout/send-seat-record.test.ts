import { gameSessionStore, seatConnection, startedRoomGame } from '@testing';
import { sendSeatRecord } from './send-seat-record';

describe('sendSeatRecord function', () => {
  it(
    'sends the seat the whole game in its own view, as a game record',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A game between two players; black's socket asks again for the record.
      const { store, gameId, joinerSeat } = await startedRoomGame();
      const before = joinerSeat.sent.length;

      const sent = await sendSeatRecord(store, joinerSeat.connection, 'mini');

      expect(sent).toStrictEqual({ data: undefined, success: true });
      expect(joinerSeat.sent[before]).toMatchObject({
        payload: { id: gameId },
        type: 'gameRecord',
      });
      // No army is in a seat's record: the opponent's would show their hand.
      expect(JSON.stringify(joinerSeat.sent[before])).not.toContain(
        '"whiteArmy"',
      );
    },
  );

  it(
    'answers 404, sending nothing, for a game the engine does not hold',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The runner answers as the real one does for an unknown game.
      const store = gameSessionStore();
      vi.spyOn(store.runner, 'requestGameRecord').mockResolvedValue({
        errorReason: 'No such game',
        failure: 'gameNotFound',
        result: false,
      });
      const seat = seatConnection({
        gameId: 'gone',
        side: 'white',
        subject: 'auth0|a',
      });

      const sent = await sendSeatRecord(store, seat.connection, 'mini');

      expect(sent).toStrictEqual({
        message: 'Game not found',
        status: 404,
        success: false,
      });
      expect(seat.sent).toStrictEqual([]);
    },
  );
});
