import type { PlayerChoiceEvent } from '@classicalmoser/prevail-rules/domain';
import type { LoggerPort } from '@ports';
import { describeThrown } from '@utils';
import { getSeatChoice } from './get-seat-choice';
import type { GetSeatChoiceInput } from './get-seat-choice';

/** What `trySeatChoice` needs: the bot's input, and where a throw is reported. */
interface TrySeatChoiceInput extends GetSeatChoiceInput {
  /** The game asked about, so the log line says which game the bug hit. */
  gameId: string;
  /** Where the rules bot's throw is reported. */
  logger: LoggerPort;
}

/**
 * The rules bot's choice for a seat, or undefined when the bot throws.
 *
 * Callers ask only for a seat that owes, so a throw is a bug (DESIGN.md, "The bot"). It is
 * logged here, and the caller stops the bot instead of failing the human's
 * request or the step that asked.
 *
 * @param input - Authoritative state, the owing seat, and an optional random source.
 * @returns The bot's choice, or undefined when the rules bot threw.
 */
const trySeatChoice = (
  input: TrySeatChoiceInput,
): PlayerChoiceEvent | undefined => {
  try {
    const choice = getSeatChoice(input);
    return choice;
  } catch (error) {
    // The throw goes to the server's log, never to the human's socket: it is a
    // bug for whoever reads the log, not something the player can act on.
    input.logger.error(
      `trySeatChoice: the rules bot threw for ${input.seat} in game ${input.gameId}: ${describeThrown(error)}`,
    );
    return undefined;
  }
};

export type { TrySeatChoiceInput };
export { trySeatChoice };
