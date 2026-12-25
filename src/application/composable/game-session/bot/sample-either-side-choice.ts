import type { Bot } from '@classicalmoser/prevail-rules/bot';
import type {
  AuthoritativeGameState,
  LegalPlayerChoiceOptions,
  PlayerChoiceEvent,
  PlayerSide,
} from '@classicalmoser/prevail-rules/domain';
import type { LoggerPort } from '@ports';
import { findOwingSeats } from './find-owing-seats';
import { trySeatChoice } from './try-seat-choice';

/** What `sampleEitherSideChoice` needs: the options that say who owes, the state, and each seat's bot. */
interface SampleEitherSideChoiceInput {
  /** Legal options for the authoritative state; they say who owes. */
  options: LegalPlayerChoiceOptions;
  state: AuthoritativeGameState;
  /**
   * The bot that plays a seat. Only the seat that owes is known here, and
   * each seat keeps its own bot all game (`botForSeat`).
   */
  botFor: (seat: PlayerSide) => Bot;
  /** The game stepped, so a logged bot throw says which game it hit. */
  gameId: string;
  /** Where a rules bot throw is reported. */
  logger: LoggerPort;
}

/**
 * The rules bot's choice for the first seat that owes the current prompt.
 *
 * White goes first when both still owe a card, so the opening choose-card
 * prompt plays white on the first step and black on the next.
 *
 * @param input - Legal options, authoritative state, and each seat's bot.
 * @returns One player-choice event, or undefined when no seat owes one or the bot threw.
 */
const sampleEitherSideChoice = (
  input: SampleEitherSideChoiceInput,
): PlayerChoiceEvent | undefined => {
  // No seat owing means nothing to play, and the rules bot throws for a seat that
  // owes nothing.
  const [seat] = findOwingSeats(input.options);
  if (seat === undefined) {
    return undefined;
  }
  // The owing seat's own bot, so a Move order it planned is carried out as planned.
  const choice = trySeatChoice({
    bot: input.botFor(seat),
    gameId: input.gameId,
    logger: input.logger,
    seat,
    state: input.state,
  });
  return choice;
};

export type { SampleEitherSideChoiceInput };
export { sampleEitherSideChoice };
