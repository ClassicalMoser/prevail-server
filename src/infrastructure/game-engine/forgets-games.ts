/**
 * What an in-memory engine storage adds to the rules port: dropping one game.
 *
 * The rules ports have no delete, because a durable store keeps a game's
 * record. A live game held in memory must be dropped when its session is
 * evicted, or every game ever played would stay in the process until restart.
 */
interface ForgetsGames {
  /** Drop everything this storage holds for the game; a later read finds nothing. */
  forgetGame: (gameId: string) => void;
}

export type { ForgetsGames };
