import { toWsOutcome } from './to-ws-outcome';

describe('toWsOutcome function', () => {
  it('answers ok for a handled message', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // A seat or watcher handler that did what was asked.
    const outcome = toWsOutcome({ ok: true });

    // Nothing is sent back to the client.
    expect(outcome).toStrictEqual({ ok: true });
  });

  it(
    "puts a seat's choiceRejected payload under rejection",
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A seat handler refused a choice that was out of turn.
      const outcome = toWsOutcome({
        choiceRejected: { errorReason: 'Not your turn', result: false },
        ok: false,
      });

      // The same payload, under the key the shared route code reads.
      expect(outcome).toStrictEqual({
        ok: false,
        rejection: { errorReason: 'Not your turn', result: false },
      });
    },
  );

  it(
    "puts a watcher's stepRejected payload under rejection",
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A watcher handler refused a step because the game is over.
      const outcome = toWsOutcome({
        ok: false,
        stepRejected: { errorReason: 'The game is over', result: false },
      });

      // The same payload, under the key the shared route code reads.
      expect(outcome).toStrictEqual({
        ok: false,
        rejection: { errorReason: 'The game is over', result: false },
      });
    },
  );
});
