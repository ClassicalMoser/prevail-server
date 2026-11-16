import { MAX_LIVE_GAMES_PER_SUBJECT } from './max-live-games-per-subject';

describe('mAX_LIVE_GAMES_PER_SUBJECT constant', () => {
  it('allows five live games per subject', { timeout: 5000 }, () => {
    expect.hasAssertions();

    expect(MAX_LIVE_GAMES_PER_SUBJECT).toBe(5);
  });
});
