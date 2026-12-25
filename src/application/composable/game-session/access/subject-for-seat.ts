import type { PlayerSide } from '@classicalmoser/prevail-rules/domain';
import { BOT_SUBJECT } from '../bot/bot-subject';
import type { SeatedSessionMeta } from '../session/game-session-meta';

/**
 * Auth subject allowed to speak for a seat.
 *
 * Against the bot, the human's Auth0 subject owns their side and the opposite
 * side is the bot subject, which is not an Auth0 user. Between two players,
 * each subject owns their own side. In a room the creator owns the side they
 * took and the other seat is nobody's yet.
 *
 * @param meta - Who sits at the session and on which side.
 * @param side - Seat being checked.
 * @returns The subject that may open or submit for that seat, or undefined
 *   for the seat of a room that no player has joined.
 */
const subjectForSeat = (
  meta: SeatedSessionMeta,
  side: PlayerSide,
): string | undefined => {
  // Two players: each seat has its own subject.
  if (meta.kind === 'pvp') {
    const player = side === 'white' ? meta.whiteSubject : meta.blackSubject;
    return player;
  }
  // A room: only the creator has a seat until someone joins.
  if (meta.kind === 'room') {
    const creator = side === meta.creatorSide ? meta.creatorSubject : undefined;
    return creator;
  }
  const subject = side === meta.humanSide ? meta.humanSubject : BOT_SUBJECT;
  return subject;
};

export { subjectForSeat };
