/**
 * Run the idle-session sweep on a timer, and hand back the call that stops it.
 *
 * Live games are held in memory only, and the session drops one idle with no
 * socket only when asked (`evictIdleSessions`). Composition starts this once
 * at startup and stops it when the app closes. The timer is unref'd, so a
 * pending sweep never keeps the process alive on shutdown by itself.
 *
 * @param input - The sweep to run, and how often.
 * @returns The call that stops the timer.
 */
const startIdleSessionSweep = (input: {
  sweep: () => void;
  intervalMs: number;
}): (() => void) => {
  const timer = setInterval(input.sweep, input.intervalMs);
  // Shutdown waits for open sockets and the database pool, not for this timer.
  timer.unref();
  const stop = (): void => {
    clearInterval(timer);
  };
  return stop;
};

export { startIdleSessionSweep };
