import { gameSessionStore, seatConnection } from '@testing';
import { roomIsOpen } from './room-is-open';

describe('roomIsOpen function', () => {
  it('is open while a socket is on the room', { timeout: 5000 }, () => {
    expect.hasAssertions();

    const store = gameSessionStore();
    const seat = seatConnection({
      gameId: 'room-1',
      side: 'white',
      subject: 'auth0|creator',
    });
    store.connections.set('room-1', new Set([seat.connection]));

    expect(roomIsOpen(store, 'room-1')).toBe(true);
  });

  it('is not open once its last socket has left', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // The set is still there, as after a close, but empty.
    const store = gameSessionStore();
    store.connections.set('room-1', new Set());

    expect(roomIsOpen(store, 'room-1')).toBe(false);
  });

  it('is not open when no socket ever opened on it', { timeout: 5000 }, () => {
    expect.hasAssertions();

    const store = gameSessionStore();

    expect(roomIsOpen(store, 'room-1')).toBe(false);
  });
});
