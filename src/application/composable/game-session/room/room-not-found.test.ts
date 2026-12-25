import { roomNotFound } from './room-not-found';

describe('roomNotFound function', () => {
  it('answers 404', { timeout: 5000 }, () => {
    expect.hasAssertions();

    expect(roomNotFound()).toStrictEqual({
      message: 'Room not found',
      status: 404,
      success: false,
    });
  });
});
