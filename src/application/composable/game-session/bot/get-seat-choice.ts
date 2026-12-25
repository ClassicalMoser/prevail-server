import type { Bot } from '@classicalmoser/prevail-rules/bot';
import { projectGameStateForVisibility } from '@classicalmoser/prevail-rules/domain';
import type {
  AuthoritativeGameState,
  PlayerChoiceEvent,
  PlayerSide,
} from '@classicalmoser/prevail-rules/domain';
import { seatVisibility } from '../access/seat-visibility';

/** What `getSeatChoice` needs: the game, the seat the bot plays, and that seat's bot. */
interface GetSeatChoiceInput {
  /** The authoritative state. The bot is shown only its seat's view of it. */
  state: AuthoritativeGameState;
  /** The side the bot plays. It must owe the current choice. */
  seat: PlayerSide;
  /**
   * The bot that plays this seat for the whole game (`botForSeat`). It keeps
   * the Move order it planned, so the choices that carry the order out must
   * come from the same bot.
   */
  bot: Bot;
}

/**
 * The rules bot's choice for a seat that owes one.
 *
 * The decision itself lives in `prevail-rules/bot`. The bot is deterministic:
 * it draws no randomness, so the same view and the same plan give the same
 * choice. The server only hands it the seat's projected view, so the bot
 * cannot read the opponent's hand. Ask only for a seat that `findOwingSeats`
 * names: the rules bot throws when its seat owes nothing.
 *
 * @param input - Authoritative state, the owing seat, and that seat's bot.
 * @returns The bot's choice.
 * @throws When the seat owes no choice.
 */
const getSeatChoice = (input: GetSeatChoiceInput): PlayerChoiceEvent => {
  const { bot, state, seat } = input;
  // A seat sees the board and its own hand, the same as a human client would.
  const view = projectGameStateForVisibility(state, seatVisibility(seat));
  const choice = bot(view, seat);
  return choice;
};

export type { GetSeatChoiceInput };
export { getSeatChoice };
