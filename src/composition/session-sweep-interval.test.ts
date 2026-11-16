import { SESSION_SWEEP_INTERVAL_MS } from './session-sweep-interval';

describe('sESSION_SWEEP_INTERVAL_MS constant', () => {
  it('sweeps idle sessions once a minute', { timeout: 5000 }, () => {
    expect.hasAssertions();

    expect(SESSION_SWEEP_INTERVAL_MS).toBe(60_000);
  });
});
