import type {
  EnginePorts,
  GameRunner,
} from '@classicalmoser/prevail-rules/application';
import { mathRandom } from '@classicalmoser/prevail-rules/application';
import type { GameSessionStore } from '@application';
import type { OwnedArmyStorage } from '@ports';
import { recordingLogger } from './recording-logger';

/**
 * Stands for armies storage in a test that never reads it; every call is an
 * unprogrammed mock.
 */
const idleArmyStorage = (): OwnedArmyStorage => ({
  archiveOwnedArmy: vi.fn(),
  createOwnedArmy: vi.fn(),
  getOwnedArmies: vi.fn(),
  getOwnedArmyById: vi.fn(),
  getUnplayableCardIds: vi.fn(),
  updateOwnedArmy: vi.fn(),
});

/** Stands for the rules runner in a test that never advances a game. */
const idleRunner = (): GameRunner => ({
  advanceUntilPlayerChoice: vi.fn(),
  handlePlayerChoiceSubmission: vi.fn(),
  requestGameRecord: vi.fn(),
  requestGameStateSnapshot: vi.fn(),
  startNewGame: vi.fn(),
});

/**
 * Stands for the engine's storage in a test that never writes through it. Random
 * is the real default, so nothing seeded is faked.
 */
const idleEnginePorts = (): EnginePorts => ({
  random: mathRandom,
  gameStateSubscribers: [],
  gameStorage: {
    getGame: vi.fn(),
    recordEvent: vi.fn(),
    saveNewGame: vi.fn(),
  },
});

/** Empty live-game memory. Tests replace the maps and ports they write. */
const gameSessionStore = (
  patch: Partial<GameSessionStore> = {},
): GameSessionStore => ({
  // No pause between bot turns, so tests do not wait on a timer.
  botTurnGapMs: 0,
  botsByGameId: new Map(),
  connections: new Map(),
  endedAtByGameId: new Map(),
  enginePorts: idleEnginePorts(),
  // Eviction is recorded, not performed: no engine holds the game.
  forgetEngineGame: vi.fn(),
  lastActivityByGameId: new Map(),
  // A failure is recorded, not printed, so a suite that expects one stays quiet
  // and one that asserts on it passes its own `recordingLogger`.
  logger: recordingLogger(),
  metaByGameId: new Map(),
  // The clock stands still at 0; a test of idle time passes its own.
  now: () => 0,
  ownedArmyStorage: idleArmyStorage(),
  runner: idleRunner(),
  submitQueues: new Map(),
  watchers: new Map(),
  ...patch,
});

export { gameSessionStore };
