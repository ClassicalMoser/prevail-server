import { tooManySocketsFailure } from './too-many-sockets-failure';

describe('tooManySocketsFailure function', () => {
  it('admits a fourth socket', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // Three sockets are open; one more reaches the cap but does not pass it.
    expect(tooManySocketsFailure(3)).toBeUndefined();
  });

  it('refuses a fifth socket with 429', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // Four sockets are open already.
    expect(tooManySocketsFailure(4)).toStrictEqual({
      message: 'Too many sockets already open',
      status: 429,
      success: false,
    });
  });
});
