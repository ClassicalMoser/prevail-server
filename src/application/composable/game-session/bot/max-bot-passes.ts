/**
 * The most passes one run of the bot makes before it gives up.
 *
 * A pass is one bot choice or one drain of pending effects. A run normally
 * ends within a handful of passes, at the human's next decision or the end
 * of the game. A run still going at the cap is a bug in rules or this server
 * that never hands the turn back; without the cap it would hold the game's
 * queue forever, and every later choice on that game would wait behind it.
 */
const MAX_BOT_PASSES = 1000;

export { MAX_BOT_PASSES };
