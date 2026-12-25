import type { Event } from '@classicalmoser/prevail-rules/domain';
import { gameSessionStore } from '@testing';
import type { GameSessionStore } from './game-session-store';
import { noteGameEnded } from './note-game-ended';

/** The effect that ends a game, naming White the winner. */
const whiteWins: Event = {
  effectType: 'gameOver',
  eventType: 'gameEffect',
  winner: 'white',
};

/** A store hosting game-1, with the clock reading 42. */
const storeHostingGame = (): GameSessionStore => {
  const store = gameSessionStore({ now: () => 42 });
  store.metaByGameId.set('game-1', {
    gameMode: 'mini',
    humanSide: 'white',
    humanSubject: 'auth0|a',
    kind: 'vsBot',
  });
  return store;
};

describe('noteGameEnded function', () => {
  it(
    'records the time the game over effect was applied',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      const store = storeHostingGame();

      noteGameEnded(store, 'game-1', whiteWins);

      expect(store.endedAtByGameId.get('game-1')).toBe(42);
    },
  );

  it(
    'records nothing for an event that leaves the game in play',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // The end of Phase 2 is a game effect too, but the game goes on.
      const store = storeHostingGame();
      const phaseEnds: Event = {
        effectType: 'completeMoveCommandersPhase',
        eventType: 'gameEffect',
      };

      noteGameEnded(store, 'game-1', phaseEnds);

      expect(store.endedAtByGameId.size).toBe(0);
    },
  );

  it(
    'records nothing for a game the session does not host',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      const store = gameSessionStore();

      noteGameEnded(store, 'unknown', whiteWins);

      // No entry is made that a sweep would never visit.
      expect(store.endedAtByGameId.size).toBe(0);
    },
  );
});
