import {
  getExpectedEvent,
  getLegalPlayerChoiceOptions,
} from '@classicalmoser/prevail-rules/domain';
import { setTimeout as delay } from 'node:timers/promises';
import { describeThrown } from '@utils';
import type { GameSessionStore } from '../session/game-session-store';
import { loadAuthoritativeState } from '../session/load-authoritative-state';
import { otherSide } from '../session/other-side';
import { findOwingSeats } from './find-owing-seats';
import { MAX_BOT_PASSES } from './max-bot-passes';
import { botForSeat } from './bot-for-seat';
import { trySeatChoice } from './try-seat-choice';

/**
 * Submit bot choices until the next choice belongs to the human.
 *
 * A null legal-options result means a game effect is pending, or the expected
 * event getter threw. Effects are drained only when one is actually expected.
 * Consecutive submits pause by `botTurnGapMs` so the human can follow.
 * A run stops after `MAX_BOT_PASSES` passes and logs an error, so a game that
 * never hands the turn back cannot hold its queue forever.
 *
 * @param store - Live-game memory.
 * @param gameId - Game the bot should advance.
 * @param maxPasses - The cap; every caller leaves it at `MAX_BOT_PASSES`. Its
 * spec passes a small one, so a thousand passes need not run under a timeout.
 */
const takeBotTurns = async (
  store: GameSessionStore,
  gameId: string,
  maxPasses: number = MAX_BOT_PASSES,
): Promise<void> => {
  // Only a human-vs-bot game plays the bot on its own; a bot-vs-bot game moves
  // only when its creator steps.
  const meta = store.metaByGameId.get(gameId);
  if (meta === undefined || meta.kind !== 'vsBot') {
    return;
  }
  const botSide = otherSide(meta.humanSide);
  let submittedPriorTurn = false;

  // Each pass plays one bot choice or drains one run of effects. The cap ends a
  // run that never reaches the human's decision, which is a bug.
  for (let pass = 0; pass < maxPasses; pass += 1) {
    // Reload each pass: every submit and drained effect changes the game, and the
    // bot must choose against the stored state.
    const state = await loadAuthoritativeState(store, gameId, meta.gameMode);
    if (state === undefined) {
      return;
    }
    // `winner` names a side once the terminal `gameOver` effect is applied, and
    // reads 'pending' until then. There is no draw (§11.3), so every game that
    // ends names one.
    if (state.winner !== 'pending') {
      return;
    }

    const options = getLegalPlayerChoiceOptions(state);
    if (options === null) {
      // Player-choice router returns null for game effects *or* when
      // getExpectedEvent throws. Only drain effects when one is expected.
      let expected: ReturnType<typeof getExpectedEvent> | undefined = undefined;
      try {
        expected = getExpectedEvent(state);
      } catch (error) {
        store.logger.error(
          `takeBotTurns: getExpectedEvent failed in game ${gameId}: ${describeThrown(error)}`,
        );
        return;
      }
      if (expected.actionType !== 'gameEffect') {
        return;
      }
      const advanced = await store.runner.advanceUntilPlayerChoice(
        gameId,
        meta.gameMode,
      );
      if (!advanced.result) {
        // The engine refusing its own pending effect is a bug, like a refused bot
        // choice: the bot stops and the human's request still succeeds, so the log
        // is the only place the failure shows.
        store.logger.error(
          `takeBotTurns: advanceUntilPlayerChoice failed in game ${gameId}: ${advanced.errorReason}`,
        );
        return;
      }
    } else if (!findOwingSeats(options).includes(botSide)) {
      // The human owes this choice, or both chose cards and the bot's is down.
      return;
    } else {
      // The rules bot throwing is a bug, not a refusal: stop the bot and leave the
      // human's request successful. The bot seat keeps one bot all game, so a
      // Move order it planned is carried out as planned.
      const choice = trySeatChoice({
        bot: botForSeat(store, gameId, botSide),
        gameId,
        logger: store.logger,
        seat: botSide,
        state,
      });
      if (choice === undefined) {
        store.logger.error(
          `takeBotTurns: no bot choice in game ${gameId} for ${options.choiceType} (${options.playerSource})`,
        );
        return;
      }

      // Pause between consecutive bot moves so the human can follow them; the first
      // move needs no wait.
      if (submittedPriorTurn && store.botTurnGapMs > 0) {
        await delay(store.botTurnGapMs);
      }

      // The rules engine judges the bot's choice like a human's; a refusal ends the
      // run rather than retrying the same choice.
      const result = await store.runner.handlePlayerChoiceSubmission(
        gameId,
        meta.gameMode,
        choice,
      );
      if (!result.result) {
        // DESIGN.md, "The bot": a bot choice the rules refuse is a bug, not a
        // normal refusal, so it is logged; the human's request is left successful.
        store.logger.error(
          `takeBotTurns: the engine refused the bot's choice in game ${gameId}: ${result.errorReason}`,
        );
        return;
      }
      submittedPriorTurn = true;
    }
  }
  // The cap was reached: the bot stops, the human's request still succeeds, and
  // the log is where the bug shows, as for a refused bot choice.
  store.logger.error(
    `takeBotTurns: stopped after ${maxPasses} passes in game ${gameId} without reaching the human's choice`,
  );
};

export { takeBotTurns };
