import type { SeatMessageResult, WatchMessageResult } from '@ports';
import type { WsOutcome } from './ws-types';

/**
 * Rename a seat or watcher handler's refusal to the shared outcome shape.
 *
 * A seat handler speaks `choiceRejected` and a watcher handler speaks
 * `stepRejected`, because those are the messages their clients read. The shared
 * route code (`runWsMessage`) speaks `rejection` and sends it under the route's
 * own rejection type, so one mapping serves both routes and cannot drift.
 *
 * @param result - What the seat or watcher handler answered.
 * @returns The same answer, with the refusal under `rejection`.
 */
const toWsOutcome = (
  result: SeatMessageResult | WatchMessageResult,
): WsOutcome => {
  // A handled message sends nothing back; its effects reach the client as events.
  if (result.ok) {
    const done: WsOutcome = { ok: true };
    return done;
  }
  // A seat's refused choice or resync: the payload its choiceRejected carries.
  // Handlers speak choiceRejected; the shared route code speaks rejection.
  if ('choiceRejected' in result) {
    const refusedChoice: WsOutcome = {
      ok: false,
      rejection: result.choiceRejected,
    };
    return refusedChoice;
  }
  // A watcher's step that played nothing, or a refused resync: the payload its
  // stepRejected carries.
  // Handlers speak stepRejected; the shared route code speaks rejection.
  const refusedStep: WsOutcome = { ok: false, rejection: result.stepRejected };
  return refusedStep;
};

export { toWsOutcome };
