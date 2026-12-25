import assert from 'node:assert/strict';
import { createBot } from '@classicalmoser/prevail-rules/bot';
import {
  applyEvent,
  createInitialGameState,
} from '@classicalmoser/prevail-rules/domain';
import type { AuthoritativeGameState } from '@classicalmoser/prevail-rules/domain';
import {
  blackMiniStarterArmy,
  whiteMiniStarterArmy,
} from '@classicalmoser/prevail-rules/sampleValues';
import type { RunnerResponse } from '@classicalmoser/prevail-rules/application';
import { gameSessionStore, recordingLogger } from '@testing';
import type { RecordingLogger } from '@testing';
import type { GameSessionStore } from '../session/game-session-store';
import { getSeatChoice } from './get-seat-choice';
import { takeBotTurns } from './take-bot-turns';

/** A fresh mini game. It opens with white owing its setup. */
const openingState = createInitialGameState({
  blackArmy: blackMiniStarterArmy,
  gameMode: 'mini',
  whiteArmy: whiteMiniStarterArmy,
});

/**
 * Both setups played and nothing drained: the game owes its round-end effect.
 * The choices come from the bot, the same way a live game reaches this point.
 */
const effectPendingState = (): AuthoritativeGameState => {
  const afterWhite = applyEvent(
    getSeatChoice({ bot: createBot(), seat: 'white', state: openingState }),
    openingState,
  );
  const afterBlack = applyEvent(
    getSeatChoice({ bot: createBot(), seat: 'black', state: afterWhite }),
    afterWhite,
  );
  assert.ok(afterBlack.visibility === 'authoritative');
  return afterBlack;
};

/**
 * A runner submit that accepts every choice without changing the game, up to
 * `limit` submits, then refuses; `submitted.count` says how many it saw. The
 * refusal keeps a bot loop with no cap from running forever.
 */
const acceptedUntil =
  (
    limit: number,
    submitted: { count: number },
  ): (() => Promise<RunnerResponse<void>>) =>
  async () => {
    submitted.count += 1;
    const response: RunnerResponse<void> =
      submitted.count > limit
        ? {
            errorReason: 'choice refused',
            failure: 'choiceRefused',
            result: false,
          }
        : { data: undefined, result: true };
    return response;
  };

/** The game every case below hosts; the game schema requires a UUID. */
const gameId = '550e8400-e29b-41d4-a716-446655440010';

/**
 * A human-vs-bot store whose engine holds `state` for `gameId`; the human is
 * black, so the bot plays white. Nothing it is asked to write succeeds.
 */
const vsBotStoreAt = (
  state: AuthoritativeGameState,
): { store: GameSessionStore; logger: RecordingLogger } => {
  const logger = recordingLogger();
  const store = gameSessionStore({ logger });
  store.metaByGameId.set(gameId, {
    gameMode: 'mini',
    humanSide: 'black',
    humanSubject: 'auth0|human',
    kind: 'vsBot',
  });
  vi.mocked(store.enginePorts.gameStorage.getGame).mockResolvedValue({
    data: {
      blackArmy: blackMiniStarterArmy,
      blackPlayer: '550e8400-e29b-41d4-a716-446655440011',
      events: [],
      gameMode: 'mini',
      gameState: state,
      id: gameId,
      whiteArmy: whiteMiniStarterArmy,
      whitePlayer: '550e8400-e29b-41d4-a716-446655440012',
    },
    result: true,
  });
  vi.mocked(store.runner.advanceUntilPlayerChoice).mockResolvedValue({
    errorReason: 'advance refused',
    failure: 'gameOver',
    result: false,
  });
  vi.mocked(store.runner.handlePlayerChoiceSubmission).mockResolvedValue({
    errorReason: 'choice refused',
    failure: 'choiceRefused',
    result: false,
  });
  const built = { logger, store };
  return built;
};

describe('takeBotTurns function', () => {
  it(
    'returns immediately when the game has no session meta',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // An empty store has no session meta, so the function has no game to play for.
      const store = gameSessionStore();

      await takeBotTurns(store, 'game-1');

      // The engine runner is never touched: no bot turn runs.
      expect(store.runner.advanceUntilPlayerChoice).not.toHaveBeenCalled();
    },
  );

  it(
    'logs the reason when the engine refuses to drain a pending effect',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The game owes its round-end effect, and the engine refuses to apply it.
      const { store, logger } = vsBotStoreAt(effectPendingState());

      await takeBotTurns(store, gameId);

      expect(logger.errors).toStrictEqual([
        'takeBotTurns: advanceUntilPlayerChoice failed in game 550e8400-e29b-41d4-a716-446655440010: advance refused',
      ]);
    },
  );

  it(
    "logs the reason when the engine refuses the bot's choice",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // White, the bot, owes its setup at the opening; the engine refuses it.
      const { store, logger } = vsBotStoreAt(openingState);

      await takeBotTurns(store, gameId);

      expect(logger.errors).toStrictEqual([
        "takeBotTurns: the engine refused the bot's choice in game 550e8400-e29b-41d4-a716-446655440010: choice refused",
      ]);
    },
  );

  it(
    'stops at the pass cap when the game never reaches the human',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The bot owes white's setup, and each submit is accepted but changes
      // nothing, as a rules bug that never hands the turn back would. Past 10
      // submits the engine refuses, so a loop with no cap still ends.
      const { store, logger } = vsBotStoreAt(openingState);
      const submitted = { count: 0 };
      vi.mocked(store.runner.handlePlayerChoiceSubmission).mockImplementation(
        acceptedUntil(10, submitted),
      );

      // A cap of 3 stands for MAX_BOT_PASSES, so the spec does not run a
      // thousand passes; the MAX_BOT_PASSES spec pins the real cap at 1000.
      await takeBotTurns(store, gameId, 3);

      // The bot gave up at the cap and said so in the log.
      expect(submitted.count).toBe(3);
      expect(logger.errors).toStrictEqual([
        "takeBotTurns: stopped after 3 passes in game 550e8400-e29b-41d4-a716-446655440010 without reaching the human's choice",
      ]);
    },
  );
});
