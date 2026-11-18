import type { Event } from '@classicalmoser/prevail-rules/domain';

// TODO(wrong): there is no round reconcile now; events alone keep a socket
// exact, so only the event hook remains.
/** Host hooks for WS fanout (event-stream + round-reconcile protocol). */
interface InMemoryEnginePortHooks {
  /** Called after an event is stored, to send it to the game's connected sockets. */
  onEventAppended?: (gameId: string, roundNumber: number, event: Event) => void;
}

export type { InMemoryEnginePortHooks };
