import { once } from 'node:events';

/** A gate that lets at most a fixed number of tasks run at the same time. */
interface ConcurrencyLimit {
  /**
   * Run `task` once a slot is free, and answer what it answers.
   *
   * The slot is given back whether the task resolves or rejects.
   */
  run: <T>(task: () => Promise<T>) => Promise<T>;
}

/**
 * Build a gate that runs at most `max` tasks at once; the rest wait in order.
 *
 * The card renderers share one so that many authors previewing, or one
 * publish projecting every asset of a card, cannot start more Typst processes
 * than the host can hold. A request over the limit waits for a slot rather
 * than failing: an author's preview is slower under load, never refused.
 *
 * @param max - How many tasks may run at the same time.
 * @returns The gate's `run`.
 */
const createConcurrencyLimit = (max: number): ConcurrencyLimit => {
  // Slots in use, and the tasks waiting for one, oldest first so no author's
  // render is overtaken indefinitely.
  let active = 0;
  const waiting: (() => void)[] = [];

  const acquire = async (): Promise<void> => {
    // A free slot is taken at once.
    if (active < max) {
      active += 1;
      return;
    }

    // Otherwise wait until a finishing task hands its slot over.
    // The waiter listens before anyone can call it: release runs on a later
    // turn, after this listener is in place.
    const handover = new EventTarget();
    waiting.push(() => {
      handover.dispatchEvent(new Event('slot'));
    });
    await once(handover, 'slot');
  };

  const release = (): void => {
    // The slot passes straight to the oldest waiter, so `active` stays the
    // same; with nobody waiting it is freed.
    const next = waiting.shift();
    if (next === undefined) {
      active -= 1;
      return;
    }

    next();
  };

  const run = async <T>(task: () => Promise<T>): Promise<T> => {
    await acquire();
    // `finally` gives the slot back even when the compile fails, so one bad
    // card cannot block every render after it.
    try {
      const result = await task();
      return result;
    } finally {
      release();
    }
  };

  const limit: ConcurrencyLimit = { run };
  return limit;
};

export type { ConcurrencyLimit };
export { createConcurrencyLimit };
