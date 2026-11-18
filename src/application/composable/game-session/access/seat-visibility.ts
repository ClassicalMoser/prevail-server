import type {
  GameStateVisibility,
  PlayerSide,
} from '@classicalmoser/prevail-rules/domain';

/**
 * The view of the game a seat may see: the board, and its own hand but not
 * the opponent's.
 *
 * Every read for a seat (its snapshot, its record, the bot's view of it)
 * names its view here, so a seat cannot be handed the other side's view by
 * one call site getting the mapping backwards.
 *
 * @param side - The seat.
 * @returns `whiteSeen` for white, `blackSeen` for black.
 */
const seatVisibility = (
  side: PlayerSide,
): Extract<GameStateVisibility, 'whiteSeen' | 'blackSeen'> => {
  const visibility = side === 'white' ? 'whiteSeen' : 'blackSeen';
  return visibility;
};

export { seatVisibility };
