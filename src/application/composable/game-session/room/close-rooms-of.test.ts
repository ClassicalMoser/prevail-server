import { gameSessionStore } from '@testing';
import type { GameSessionStore } from '../session/game-session-store';
import { closeRoomsOf } from './close-rooms-of';

/** A store hosting a room and a vs-bot game of `auth0|a`, and a room of `auth0|b`. */
const storeWithRooms = (): GameSessionStore => {
  const store = gameSessionStore();
  store.metaByGameId.set('room-a', {
    createdAt: 0,
    creatorArmyId: 'army-a',
    creatorSide: 'white',
    creatorSubject: 'auth0|a',
    gameMode: 'mini',
    kind: 'room',
  });
  store.metaByGameId.set('game-a', {
    gameMode: 'mini',
    humanSide: 'white',
    humanSubject: 'auth0|a',
    kind: 'vsBot',
  });
  store.metaByGameId.set('room-b', {
    createdAt: 0,
    creatorArmyId: 'army-b',
    creatorSide: 'white',
    creatorSubject: 'auth0|b',
    gameMode: 'mini',
    kind: 'room',
  });
  return store;
};

describe('closeRoomsOf function', () => {
  it(
    "closes the subject's room and leaves their game and others' rooms",
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      const store = storeWithRooms();

      closeRoomsOf(store, 'auth0|a');

      expect([...store.metaByGameId.keys()]).toStrictEqual([
        'game-a',
        'room-b',
      ]);
    },
  );
});
