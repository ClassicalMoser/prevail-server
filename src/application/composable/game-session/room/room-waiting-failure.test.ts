import { roomWaitingFailure } from './room-waiting-failure';

describe('roomWaitingFailure function', () => {
  it(
    'answers 409, saying the room waits for a second player',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      expect(roomWaitingFailure()).toStrictEqual({
        message: 'The room is still waiting for a second player',
        status: 409,
        success: false,
      });
    },
  );
});
