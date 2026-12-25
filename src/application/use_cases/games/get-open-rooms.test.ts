import { hostedRoom, roomCreator } from '@testing';
import { getOpenRooms } from './get-open-rooms';
import { unregisterSeatConnection } from './unregister-seat-connection';

describe('getOpenRooms function', () => {
  it(
    "lists another player's room by id and mode alone",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The creator opened a mini room on white and is connected.
      const { store, roomId } = await hostedRoom();

      const listed = await getOpenRooms(store, 'auth0|visitor');

      // No army, no player and no side are shown.
      expect(listed).toStrictEqual({
        data: [{ gameMode: 'mini', id: roomId }],
        success: true,
      });
    },
  );

  it("leaves out the caller's own room", { timeout: 5000 }, async () => {
    expect.hasAssertions();

    const { store } = await hostedRoom();

    const listed = await getOpenRooms(store, roomCreator);

    expect(listed).toStrictEqual({ data: [], success: true });
  });

  it(
    'leaves out a room whose creator has disconnected',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The creator's socket closes; the room is kept a moment for them.
      const { store, creatorSeat } = await hostedRoom();
      unregisterSeatConnection(store, creatorSeat.connection);

      const listed = await getOpenRooms(store, 'auth0|visitor');

      expect(listed).toStrictEqual({ data: [], success: true });
    },
  );

  it('leaves out games, which are not rooms', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    // The only thing hosted is a vs-bot game, with its seat connected.
    const { store, roomId, creatorSeat } = await hostedRoom();
    store.metaByGameId.set(roomId, {
      gameMode: 'mini',
      humanSide: 'white',
      humanSubject: roomCreator,
      kind: 'vsBot',
    });
    store.connections.set(roomId, new Set([creatorSeat.connection]));

    const listed = await getOpenRooms(store, 'auth0|visitor');

    expect(listed).toStrictEqual({ data: [], success: true });
  });
});
