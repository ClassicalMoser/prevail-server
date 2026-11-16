import { cardVersionOutOfRange } from './card-version-out-of-range';

describe('cardVersionOutOfRange function', () => {
  it('accepts the largest version each column holds', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // 32767 is the top of a smallint, so every part still fits.
    expect(cardVersionOutOfRange('32767.32767.32767')).toBeUndefined();
  });

  it('refuses a patch number one past the limit', { timeout: 5000 }, () => {
    expect.hasAssertions();

    expect(cardVersionOutOfRange('1.0.32768')).toStrictEqual({
      message: 'Each part of a card version must be at most 32767',
      status: 400,
      success: false,
    });
  });

  it('leaves a malformed version to the card schema', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // Not three numbers: the write mapper's schema check names this mistake.
    expect(cardVersionOutOfRange('v1')).toBeUndefined();
  });
});
