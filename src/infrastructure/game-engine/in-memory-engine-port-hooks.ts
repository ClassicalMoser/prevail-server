import type { Event, GameState } from '@classicalmoser/prevail-rules/domain';

/** Host hooks for WS fanout (event-stream + round-reconcile protocol). */
interface InMemoryEnginePortHooks {
  /** Called after an event is stored, to send it to the game's connected sockets. */
  onEventAppended?: (gameId: string, roundNumber: number, event: Event) => void;
  /**
   * Called after an event that began a new round is stored, with the state it
   * led to, so sockets can resync to the round's opening state. Rules no
   * longer keeps a snapshot per round; the round's turn is read off the
   * stored game, whose round number the event changed.
   */
  onNewRound?: (
    gameId: string,
    roundNumber: number,
    gameState: GameState,
  ) => void;
}

export type { InMemoryEnginePortHooks };
