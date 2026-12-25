import { createBot } from '@classicalmoser/prevail-rules/bot';
import type { Bot } from '@classicalmoser/prevail-rules/bot';
import type { PlayerSide } from '@classicalmoser/prevail-rules/domain';
import type { GameSessionStore } from '../session/game-session-store';

/**
 * The rules bot that plays one seat of one live game, made on first use.
 *
 * A rules bot is made for one side of one game: when it issues a Move order
 * it keeps the plan, and the choices that carry the order out (which unit
 * moves next, and where it ends) read it (§4.3.9). So a seat must be asked
 * through the same bot all game, and two seats or two games never share one.
 * `takeBotTurns` asks for the bot's seat of a human-vs-bot game, and
 * `playBotVsBotChoice` for whichever seat owes in a bot-vs-bot game.
 * `evictSession` drops a game's bots with the rest of the game.
 *
 * @param store - Live-game memory, which holds each game's bots.
 * @param gameId - The game the bot plays.
 * @param seat - The side the bot plays.
 * @returns The seat's bot, the same one each time it is asked for.
 */
const botForSeat = (
  store: GameSessionStore,
  gameId: string,
  seat: PlayerSide,
): Bot => {
  // The game's bots so far; a game's first bot choice starts the record.
  const bots = store.botsByGameId.get(gameId) ?? {};
  store.botsByGameId.set(gameId, bots);

  // A seat already played keeps its bot, and with it any Move order it is
  // partway through carrying out.
  const kept = bots[seat];
  if (kept !== undefined) {
    return kept;
  }

  // A seat asked for the first time gets a new bot, kept for the rest of the game.
  const made = createBot();
  bots[seat] = made;
  return made;
};

export { botForSeat };
