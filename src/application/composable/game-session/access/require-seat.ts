import type { PlayerSide } from '@classicalmoser/prevail-rules/domain';
import type { DataErrorSignature } from '@ports';
import { gameNotFound } from './game-not-found';
import type { SeatedSessionMeta } from '../session/game-session-meta';
import type { GameSessionStore } from '../session/game-session-store';
import { subjectForSeat } from './subject-for-seat';

/**
 * Admit a subject to one seat of a game a human sits at: against the bot,
 * against another player, or a room waiting for one.
 *
 * A missing game and a bot-vs-bot game are both 404, so a watcher's game id
 * cannot be played as a seat. A subject who does not own the seat is 403: only
 * the human may play their side, and nobody may play the bot's. The same holds
 * between two players, and for the seat of a room nobody has joined yet.
 *
 * @param store - Live-game memory.
 * @param input - The game, the seat named by the socket path, and the caller.
 * @returns The session meta, or a 404 or 403 envelope.
 */
const requireSeat = (
  store: GameSessionStore,
  input: { gameId: string; side: PlayerSide; subject: string },
): DataErrorSignature<SeatedSessionMeta> => {
  const meta = store.metaByGameId.get(input.gameId);
  // A bot-vs-bot id has no seats, so a watcher game id cannot be played as one.
  if (meta === undefined || meta.kind === 'botVsBot') {
    const missing: DataErrorSignature<SeatedSessionMeta> = gameNotFound();
    return missing;
  }
  // The seat comes from the socket path, so this stops a player opening the
  // opponent's side or the bot's.
  if (input.subject !== subjectForSeat(meta, input.side)) {
    const forbidden: DataErrorSignature<SeatedSessionMeta> = {
      message: 'Seat not assigned to this player',
      status: 403,
      success: false,
    };
    return forbidden;
  }
  const admitted: DataErrorSignature<SeatedSessionMeta> = {
    data: meta,
    success: true,
  };
  return admitted;
};

export { requireSeat };
