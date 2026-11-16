import { startIdleSessionSweep } from './start-idle-session-sweep';

describe('startIdleSessionSweep function', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('sweeps once per interval', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // A fake clock, so the minute passes without the test waiting for it.
    vi.useFakeTimers();
    const sweep = vi.fn<() => void>();
    const stop = startIdleSessionSweep({ intervalMs: 60_000, sweep });

    // Nothing runs before the first minute is up; then one sweep a minute.
    vi.advanceTimersByTime(59_999);
    expect(sweep).toHaveBeenCalledTimes(0);
    vi.advanceTimersByTime(120_001);
    expect(sweep).toHaveBeenCalledTimes(3);
    stop();
  });

  it('stops sweeping once stopped', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // The app closes after the first sweep.
    vi.useFakeTimers();
    const sweep = vi.fn<() => void>();
    const stop = startIdleSessionSweep({ intervalMs: 60_000, sweep });
    vi.advanceTimersByTime(60_000);

    stop();
    vi.advanceTimersByTime(600_000);

    // Only the sweep before the stop ran.
    expect(sweep).toHaveBeenCalledTimes(1);
  });
});
