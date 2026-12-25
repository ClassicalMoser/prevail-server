import type { DataErrorSignature } from '@ports';
import assert from 'node:assert/strict';
import {
  army,
  blackArmyId,
  liveGameStore,
  miniArmy,
  seatConnection,
  whiteArmyId,
} from '@testing';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { createRoom } from './create-room';

/** A live-game store whose army storage holds one mini-legal army, the white one. */
const storeWithArmy = (): GameSessionStore => {
  const { store } = liveGameStore({ [whiteArmyId]: miniArmy(whiteArmyId) });
  return store;
};

/** The body for a mini room with the white fixture army. */
const body = { armyId: whiteArmyId, gameMode: 'mini' } as const;

/** A side picker that always gives black, so a spec knows the creator's seat. */
const black = (): 'black' => 'black';

describe('createRoom function', () => {
  it(
    'hosts a room for the creator on the side picked for them, holding the army by id',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The clock reads 7 when the room opens.
      const store = storeWithArmy();
      store.now = (): number => 7;

      const created = await createRoom(store, 'auth0|creator', body, black);

      assert.ok(created.success);
      // The whole record: an army id, never an army, so no hand waits here.
      expect(store.metaByGameId.get(created.data.gameId)).toStrictEqual({
        createdAt: 7,
        creatorArmyId: whiteArmyId,
        creatorSide: 'black',
        creatorSubject: 'auth0|creator',
        gameMode: 'mini',
        kind: 'room',
      });
    },
  );

  it(
    'records the opening as activity on the room',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const store = storeWithArmy();
      store.now = (): number => 7;

      const created = await createRoom(store, 'auth0|creator', body, black);

      // The creator's time to connect runs from here.
      assert.ok(created.success);
      expect(store.lastActivityByGameId.get(created.data.gameId)).toBe(7);
    },
  );

  it(
    "closes the creator's earlier room, and any socket on it, when they open another",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The creator already has a room open, with their seat connected.
      const store = storeWithArmy();
      const earlier = await createRoom(store, 'auth0|creator', body, black);
      assert.ok(earlier.success);
      const seat = seatConnection({
        gameId: earlier.data.gameId,
        side: 'black',
        subject: 'auth0|creator',
      });
      store.connections.set(earlier.data.gameId, new Set([seat.connection]));

      const later = await createRoom(store, 'auth0|creator', body, black);

      // One room per player: only the new one is hosted.
      assert.ok(later.success);
      expect([...store.metaByGameId.keys()]).toStrictEqual([later.data.gameId]);
      expect(seat.connection.close).toHaveBeenCalledWith(
        'The game is no longer hosted',
      );
    },
  );

  it("leaves another player's room open", { timeout: 5000 }, async () => {
    expect.hasAssertions();

    const store = storeWithArmy();
    const theirs = await createRoom(store, 'auth0|other', body);
    assert.ok(theirs.success);

    await createRoom(store, 'auth0|creator', body, black);

    expect(store.metaByGameId.has(theirs.data.gameId)).toBe(true);
  });

  it(
    'refuses a room to a subject holding five live games with 429',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Five vs-bot games, all the creator's.
      const store = storeWithArmy();
      for (const gameId of ['g1', 'g2', 'g3', 'g4', 'g5']) {
        store.metaByGameId.set(gameId, {
          gameMode: 'mini',
          humanSide: 'white',
          humanSubject: 'auth0|creator',
          kind: 'vsBot',
        });
      }

      const refused = await createRoom(store, 'auth0|creator', body, black);

      expect(refused).toStrictEqual({
        message: 'Too many live games',
        status: 429,
        success: false,
      });
      expect(store.metaByGameId.size).toBe(5);
    },
  );

  it(
    'refuses a room with 503 while the server hosts five hundred games',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Five hundred games, each some other subject's.
      const store = storeWithArmy();
      for (let index = 0; index < 500; index += 1) {
        store.metaByGameId.set(`g${index}`, {
          creatorSubject: `auth0|other-${index}`,
          gameMode: 'mini',
          kind: 'botVsBot',
          stuck: false,
        });
      }

      const refused = await createRoom(store, 'auth0|creator', body, black);

      expect(refused).toStrictEqual({
        message:
          'The server is hosting as many games as it can; try again shortly',
        status: 503,
        success: false,
      });
      expect(store.metaByGameId.size).toBe(500);
    },
  );

  it(
    'answers 404 for an army the creator does not own',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The storage holds only the white army; the creator names the black one.
      const store = storeWithArmy();

      const refused = await createRoom(store, 'auth0|creator', {
        ...body,
        armyId: blackArmyId,
      });

      expect(refused).toStrictEqual({
        message: 'Not found',
        status: 404,
        success: false,
      });
      expect(store.metaByGameId.size).toBe(0);
    },
  );

  it(
    'refuses an army that fails the mode with 400, naming it as the creator own',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // An empty army, which no mode allows; the creator is on black.
      const { store } = liveGameStore({ [whiteArmyId]: army(whiteArmyId) });

      const refused = await createRoom(store, 'auth0|creator', body, black);

      // Named as theirs, not as White's: they asked for black.
      expect(refused).toMatchObject({ status: 400, success: false });
      assert.ok(!refused.success);
      expect(refused.message.startsWith('Your army: ')).toBe(true);
      expect(store.metaByGameId.size).toBe(0);
    },
  );

  it(
    'refuses an army holding a card that is not playable yet with 400',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The army passes composition, but storage says its unit type's newest
      // version is not certified for the current rules.
      const store = storeWithArmy();
      store.ownedArmyStorage = {
        ...store.ownedArmyStorage,
        getUnplayableCardIds: async (): Promise<
          DataErrorSignature<string[]>
        > => ({
          data: ['11111111-1111-4111-8111-111111111111'],
          success: true,
        }),
      };

      const refused = await createRoom(store, 'auth0|creator', body, black);

      expect(refused).toStrictEqual({
        message: 'Your army: Test Unit is not playable yet',
        status: 400,
        success: false,
      });
    },
  );

  it(
    'answers the creator with the room and the side picked for them',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const store = storeWithArmy();

      const created = await createRoom(store, 'auth0|creator', body, black);

      // The creator did not name a side; they are told the one they got.
      expect(created).toStrictEqual({
        data: { gameId: expect.any(String), side: 'black' },
        success: true,
      });
    },
  );

  it(
    'picks the side itself when no picker is passed',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const store = storeWithArmy();

      const created = await createRoom(store, 'auth0|creator', body);

      assert.ok(created.success);
      expect(['white', 'black']).toContain(created.data.side);
      expect(store.metaByGameId.get(created.data.gameId)).toMatchObject({
        creatorSide: created.data.side,
      });
    },
  );
});
