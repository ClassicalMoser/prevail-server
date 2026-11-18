import { seatVisibility } from './seat-visibility';

describe('seatVisibility function', () => {
  it('gives each seat its own view', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // Each side sees its own hand, never the opponent's.
    expect([seatVisibility('white'), seatVisibility('black')]).toStrictEqual([
      'whiteSeen',
      'blackSeen',
    ]);
  });
});
