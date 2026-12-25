import { gameSessionStore, seatConnection } from '@testing';
import type { GameSessionStore } from './game-session-store';
import { evictIdleSessions } from './evict-idle-sessions';

/**
 * A store hosting game-1, last active at `lastActive`, with the clock at
 * `now` and an engine that records what it forgets.
 */
const storeAt = (input: {
  lastActive: number;
  now: number;
}): { store: GameSessionStore; forgotten: string[] } => {
  const forgotten: string[] = [];
  const store = gameSessionStore({
    forgetEngineGame: (gameId) => {
      forgotten.push(gameId);
    },
    now: () => input.now,
  });
  store.metaByGameId.set('game-1', {
    gameMode: 'mini',
    humanSide: 'white',
    humanSubject: 'auth0|a',
    kind: 'vsBot',
  });
  store.lastActivityByGameId.set('game-1', input.lastActive);
  const built = { forgotten, store };
  return built;
};

describe('evictIdleSessions function', () => {
  it(
    'evicts a game with no sockets idle for ten minutes',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // Last active at 0; the clock reads exactly ten minutes later.
      const { store, forgotten } = storeAt({ lastActive: 0, now: 600_000 });

      evictIdleSessions(store);

      expect(store.metaByGameId.has('game-1')).toBe(false);
      expect(forgotten).toStrictEqual(['game-1']);
    },
  );

  it('keeps a game active less than ten minutes ago', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // Last active one millisecond short of ten minutes before the clock.
    const { store, forgotten } = storeAt({ lastActive: 1, now: 600_000 });

    evictIdleSessions(store);

    expect(store.metaByGameId.has('game-1')).toBe(true);
    expect(forgotten).toStrictEqual([]);
  });

  it(
    'keeps a game with a socket open however long it was idle',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // An hour without activity, but the human's seat is still connected.
      const { store, forgotten } = storeAt({ lastActive: 0, now: 3_600_000 });
      const seat = seatConnection({
        gameId: 'game-1',
        side: 'white',
        subject: 'auth0|a',
      });
      store.connections.set('game-1', new Set([seat.connection]));

      evictIdleSessions(store);

      expect(store.metaByGameId.has('game-1')).toBe(true);
      expect(forgotten).toStrictEqual([]);
    },
  );

  it(
    'starts the clock for a hosted game with no recorded activity',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A hosted game the store has no activity time for.
      const { store } = storeAt({ lastActive: 0, now: 600_000 });
      store.lastActivityByGameId.clear();

      evictIdleSessions(store);

      // Kept, and its ten minutes start now.
      expect(store.metaByGameId.has('game-1')).toBe(true);
      expect(store.lastActivityByGameId.get('game-1')).toBe(600_000);
    },
  );

  it(
    'evicts a game that ended thirty minutes ago, even with a socket open',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // The game ended at 0 and the clock reads exactly thirty minutes later;
      // the human's seat is still connected, on the final board.
      const { store, forgotten } = storeAt({ lastActive: 0, now: 1_800_000 });
      store.endedAtByGameId.set('game-1', 0);
      const seat = seatConnection({
        gameId: 'game-1',
        side: 'white',
        subject: 'auth0|a',
      });
      store.connections.set('game-1', new Set([seat.connection]));

      evictIdleSessions(store);

      expect(store.metaByGameId.has('game-1')).toBe(false);
      expect(forgotten).toStrictEqual(['game-1']);
    },
  );

  it(
    'keeps a game that ended less than thirty minutes ago while a socket is open',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // Ended one millisecond short of thirty minutes before the clock.
      const { store, forgotten } = storeAt({ lastActive: 0, now: 1_800_000 });
      store.endedAtByGameId.set('game-1', 1);
      const seat = seatConnection({
        gameId: 'game-1',
        side: 'white',
        subject: 'auth0|a',
      });
      store.connections.set('game-1', new Set([seat.connection]));

      evictIdleSessions(store);

      expect(store.metaByGameId.has('game-1')).toBe(true);
      expect(forgotten).toStrictEqual([]);
    },
  );

  it(
    'evicts a room thirty seconds after its creator left',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A room with no socket, last active at 0; the clock reads thirty
      // seconds later, far short of a game's ten minutes.
      const { store, forgotten } = storeAt({ lastActive: 0, now: 30_000 });
      store.metaByGameId.set('game-1', {
        createdAt: 0,
        creatorArmyId: 'army-1',
        creatorSide: 'white',
        creatorSubject: 'auth0|a',
        gameMode: 'mini',
        kind: 'room',
      });

      evictIdleSessions(store);

      expect(store.metaByGameId.has('game-1')).toBe(false);
      expect(forgotten).toStrictEqual(['game-1']);
    },
  );

  it(
    'keeps a room whose creator is connected, short of thirty minutes',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // Opened at 1; the clock reads thirty minutes after 0, one millisecond
      // short of the room's limit. The creator's seat is connected.
      const { store, forgotten } = storeAt({ lastActive: 1, now: 1_800_000 });
      store.metaByGameId.set('game-1', {
        createdAt: 1,
        creatorArmyId: 'army-1',
        creatorSide: 'white',
        creatorSubject: 'auth0|a',
        gameMode: 'mini',
        kind: 'room',
      });
      const seat = seatConnection({
        gameId: 'game-1',
        side: 'white',
        subject: 'auth0|a',
      });
      store.connections.set('game-1', new Set([seat.connection]));

      evictIdleSessions(store);

      expect(store.metaByGameId.has('game-1')).toBe(true);
      expect(forgotten).toStrictEqual([]);
    },
  );

  it(
    'closes a room that has waited thirty minutes, though its creator is connected',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // Opened at 0; the clock reads exactly thirty minutes later.
      const { store } = storeAt({ lastActive: 0, now: 1_800_000 });
      store.metaByGameId.set('game-1', {
        createdAt: 0,
        creatorArmyId: 'army-1',
        creatorSide: 'white',
        creatorSubject: 'auth0|a',
        gameMode: 'mini',
        kind: 'room',
      });
      const seat = seatConnection({
        gameId: 'game-1',
        side: 'white',
        subject: 'auth0|a',
      });
      store.connections.set('game-1', new Set([seat.connection]));

      evictIdleSessions(store);

      // The room is gone and the creator's socket is told.
      expect(store.metaByGameId.has('game-1')).toBe(false);
      expect(seat.connection.close).toHaveBeenCalledWith(
        'The game is no longer hosted',
      );
    },
  );
});
