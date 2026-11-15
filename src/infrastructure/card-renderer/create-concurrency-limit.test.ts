import { createConcurrencyLimit } from './create-concurrency-limit';

/** A task the test finishes by hand, and a flag saying whether it has started. */
interface HeldTask {
  started: boolean;
  finish: () => void;
  task: () => Promise<string>;
}

const heldTask = (result: string): HeldTask => {
  const held: HeldTask = {
    started: false,
    finish: (): void => {
      /* Replaced once the task starts. */
    },
    task: async (): Promise<string> => {
      held.started = true;
      await new Promise<void>((resolve) => {
        held.finish = resolve;
      });
      return result;
    },
  };
  return held;
};

// Lets queued promise callbacks run, so a freed slot is taken before the check.
const settle = async (): Promise<void> => {
  await new Promise<void>((resolve) => {
    setImmediate(resolve);
  });
};

describe('createConcurrencyLimit function', () => {
  it(
    'starts a third task only when one of two running tasks finishes',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Two slots, three renders asked for at once.
      const limit = createConcurrencyLimit(2);
      const first = heldTask('first');
      const second = heldTask('second');
      const third = heldTask('third');
      const results = [first, second, third].map(
        async (held) => await limit.run(held.task),
      );
      await settle();

      // The third waits while both slots are busy.
      expect([first.started, second.started, third.started]).toStrictEqual([
        true,
        true,
        false,
      ]);

      // Finishing one frees its slot for the waiting task.
      first.finish();
      await settle();
      expect(third.started).toBe(true);

      second.finish();
      third.finish();
      await expect(Promise.all(results)).resolves.toStrictEqual([
        'first',
        'second',
        'third',
      ]);
    },
  );

  it('frees the slot when a task rejects', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    // One slot: a failed compile must not keep the next render waiting.
    const limit = createConcurrencyLimit(1);
    const failed = limit.run(async () => {
      throw new Error('compile failed');
    });

    await expect(failed).rejects.toThrow('compile failed');
    await expect(limit.run(async () => 'next')).resolves.toBe('next');
  });
});
