import type { HeartbeatSocket } from './heartbeat-socket';
import { startSocketHeartbeat } from './start-socket-heartbeat';

/** A socket that records each ping and each drop, and never answers. */
const silentSocket = (calls: string[]): HeartbeatSocket => {
  const socket: HeartbeatSocket = {
    on: vi.fn<HeartbeatSocket['on']>(),
    ping: () => {
      calls.push('ping');
    },
    terminate: () => {
      calls.push('terminate');
    },
  };
  return socket;
};

describe('startSocketHeartbeat function', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it(
    'pings a watched socket after one interval and drops it, unanswered, after two',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A fake clock, so the intervals pass without the test waiting.
      vi.useFakeTimers();
      const calls: string[] = [];
      const heartbeat = startSocketHeartbeat({ intervalMs: 30_000 });
      heartbeat.watch(silentSocket(calls));

      // Nothing before the first interval is up; then a ping; then, with no
      // pong, the drop.
      vi.advanceTimersByTime(29_999);
      expect(calls).toStrictEqual([]);
      vi.advanceTimersByTime(1);
      expect(calls).toStrictEqual(['ping']);
      vi.advanceTimersByTime(30_000);
      expect(calls).toStrictEqual(['ping', 'terminate']);
      heartbeat.stop();
    },
  );

  it('stops pinging once stopped', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // The app closes before the first interval is up.
    vi.useFakeTimers();
    const calls: string[] = [];
    const heartbeat = startSocketHeartbeat({ intervalMs: 30_000 });
    heartbeat.watch(silentSocket(calls));

    heartbeat.stop();
    vi.advanceTimersByTime(300_000);

    expect(calls).toStrictEqual([]);
  });
});
