import type { FailValidationResult } from '@classicalmoser/prevail-rules/domain';
import type { ErrorSignature } from '@ports';

/**
 * The refusal a seat or watcher is sent when a session use case says no.
 *
 * A refused choice, step or resync goes back to that client alone, carrying the
 * use case's message so the player or watcher can see why. The envelope's
 * status is an HTTP notion and is not sent on a socket. Seat and watcher
 * handlers both build their payload here, so the two cannot drift apart.
 *
 * @param failure - The use case's error envelope.
 * @returns The payload a `choiceRejected` or `stepRejected` message carries.
 */
const toMessageRefusal = (failure: ErrorSignature): FailValidationResult => {
  // The client shows errorReason; result: false marks it as a refusal, the same
  // shape the rules engine gives a refused choice.
  const refusal: FailValidationResult = {
    errorReason: failure.message,
    result: false,
  };
  return refusal;
};

export { toMessageRefusal };
