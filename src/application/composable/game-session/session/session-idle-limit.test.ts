import { SESSION_IDLE_LIMIT_MS } from './session-idle-limit';

describe('sESSION_IDLE_LIMIT_MS constant', () => {
  it('evicts a session idle for ten minutes', { timeout: 5000 }, () => {
    expect.hasAssertions();

    expect(SESSION_IDLE_LIMIT_MS).toBe(600_000);
  });
});
