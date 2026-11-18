import { answerFailedRead } from './answer-failed-read';

describe('answerFailedRead function', () => {
  it(
    'answers 404 when the runner found no such game',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // The runner found nothing for the id: one never made here, or one
      // evicted for idling. That game is gone, an ordinary answer.
      const answered = answerFailedRead('game-1', {
        errorReason: 'Game game-1 not found',
        failure: 'gameNotFound',
        result: false,
      });

      expect(answered).toStrictEqual({
        message: 'Game not found',
        status: 404,
        success: false,
      });
    },
  );

  it(
    'throws when the game is there but could not be read',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A stored game that is not legal is a server fault, not a game that is
      // gone; so is a failed storage read.
      expect(() =>
        answerFailedRead('game-1', {
          errorReason: 'not a legal game',
          failure: 'illegalGame',
          result: false,
        }),
      ).toThrow(
        'answerFailedRead: game game-1 could not be read: not a legal game',
      );
    },
  );

  it('throws when the game is in another mode', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // The mode asked for is the one this server recorded when it made the
    // game, so a mismatch is the server's own inconsistency, not the
    // player's: a fault, not a 404.
    expect(() =>
      answerFailedRead('game-1', {
        errorReason: 'game game-1 is not in mini mode',
        failure: 'gameModeMismatch',
        result: false,
      }),
    ).toThrow('answerFailedRead: game game-1 could not be read');
  });
});
