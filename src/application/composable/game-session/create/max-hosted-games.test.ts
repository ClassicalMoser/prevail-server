import { MAX_HOSTED_GAMES } from './max-hosted-games';

describe('mAX_HOSTED_GAMES constant', () => {
  it(
    'allows five hundred hosted games on the server',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      expect(MAX_HOSTED_GAMES).toBe(500);
    },
  );
});
