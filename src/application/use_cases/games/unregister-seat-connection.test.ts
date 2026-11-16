import type { GameSeatConnection } from '@ports';
import { gameSessionStore } from '@testing';
import { unregisterSeatConnection } from './unregister-seat-connection';

describe('unregisterSeatConnection function', () => {
  it('removes the closed socket from the game set', { timeout: 5000 }, () => {
    expect.hasAssertions();

    const store = gameSessionStore();
    // A seat socket already registered in the game's connection set.
    const connection: GameSeatConnection = {
      gameId: 'game-1',
      send: vi.fn<(message: unknown) => void>(),
      side: 'white',
      subject: 'human',
    };
    store.connections.set('game-1', new Set([connection]));

    // The socket closes, so it must leave the set and stop receiving fanout.
    unregisterSeatConnection(store, connection);

    expect(store.connections.get('game-1')?.has(connection)).toBe(false);
  });

  it('records the close as activity on the game', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // A hosted game whose human seat closes when the clock reads 77.
    const store = gameSessionStore({ now: () => 77 });
    store.metaByGameId.set('game-1', {
      gameMode: 'mini',
      humanSide: 'white',
      humanSubject: 'human',
      kind: 'vsBot',
    });
    const connection: GameSeatConnection = {
      gameId: 'game-1',
      send: vi.fn<(message: unknown) => void>(),
      side: 'white',
      subject: 'human',
    };
    store.connections.set('game-1', new Set([connection]));

    unregisterSeatConnection(store, connection);

    // The idle time starts when the last socket left.
    expect(store.lastActivityByGameId.get('game-1')).toBe(77);
  });
});
