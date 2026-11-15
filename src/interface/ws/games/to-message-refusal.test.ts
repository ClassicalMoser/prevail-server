import { toMessageRefusal } from './to-message-refusal';

describe('toMessageRefusal function', () => {
  it(
    "carries the use case's message and drops its status",
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // The session refused a choice made out of turn.
      const refusal = toMessageRefusal({
        message: 'Not your turn',
        status: 400,
        success: false,
      });

      // The client is told why, as a failed validation with no HTTP status.
      expect(refusal).toStrictEqual({
        errorReason: 'Not your turn',
        result: false,
      });
    },
  );
});
