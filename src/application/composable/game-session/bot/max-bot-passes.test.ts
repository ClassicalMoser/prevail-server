import { MAX_BOT_PASSES } from './max-bot-passes';

describe('mAX_BOT_PASSES constant', () => {
  it('stops one bot run after 1000 passes', { timeout: 5000 }, () => {
    expect.hasAssertions();

    expect(MAX_BOT_PASSES).toBe(1000);
  });
});
