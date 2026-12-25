import { hostedRoom, startedRoomGame } from './hosted-room';

describe('hostedRoom function', () => {
  it(
    'hosts a room with its creator connected and nothing sent',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store, roomId, creatorSeat } = await hostedRoom();

      expect(store.metaByGameId.get(roomId)).toMatchObject({ kind: 'room' });
      expect(store.connections.get(roomId)?.has(creatorSeat.connection)).toBe(
        true,
      );
      expect(creatorSeat.sent).toStrictEqual([]);
    },
  );
});

describe('startedRoomGame function', () => {
  it(
    'hosts a game between two players, each sent its record',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store, gameId, creatorSeat, joinerSeat } =
        await startedRoomGame();

      expect(store.metaByGameId.get(gameId)).toMatchObject({ kind: 'pvp' });
      expect(creatorSeat.sent[0]).toMatchObject({ type: 'gameRecord' });
      expect(joinerSeat.sent[0]).toMatchObject({ type: 'gameRecord' });
    },
  );
});
