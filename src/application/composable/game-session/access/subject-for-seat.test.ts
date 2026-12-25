import { BOT_SUBJECT } from '../bot/bot-subject';
import { subjectForSeat } from './subject-for-seat';

describe('subjectForSeat function', () => {
  it(
    'gives the human subject their side and the bot subject the other',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A human-vs-bot game with the human on white; the bot holds black.
      const meta = {
        gameMode: 'mini' as const,
        humanSide: 'white' as const,
        humanSubject: 'auth0|human',
        kind: 'vsBot' as const,
      };

      expect(subjectForSeat(meta, 'white')).toBe('auth0|human');
      expect(subjectForSeat(meta, 'black')).toBe(BOT_SUBJECT);
    },
  );

  it('gives each of two players their own side', { timeout: 5000 }, () => {
    expect.hasAssertions();

    const meta = {
      blackSubject: 'auth0|black',
      gameMode: 'mini' as const,
      kind: 'pvp' as const,
      whiteSubject: 'auth0|white',
    };

    expect(subjectForSeat(meta, 'white')).toBe('auth0|white');
    expect(subjectForSeat(meta, 'black')).toBe('auth0|black');
  });

  it(
    "gives a room's creator their side and nobody the other",
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A room opened on black; white is free until a player joins.
      const meta = {
        createdAt: 0,
        creatorArmyId: 'army-1',
        creatorSide: 'black' as const,
        creatorSubject: 'auth0|creator',
        gameMode: 'mini' as const,
        kind: 'room' as const,
      };

      expect(subjectForSeat(meta, 'black')).toBe('auth0|creator');
      expect(subjectForSeat(meta, 'white')).toBeUndefined();
    },
  );
});
