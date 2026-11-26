import { createEmptyGameState } from '@classicalmoser/prevail-rules/domain';
import type {
  AuthoritativeGameState,
  Event,
  Game,
} from '@classicalmoser/prevail-rules/domain';
import { createFanoutEnginePorts } from './create-fanout-engine-ports';

// One small player-choice event; the ports only forward it.
const choiceEvent: Event = {
  // Declining is a units allocation that orders nobody (§4.3.2); the whole of
  // Issue Commands is one issueCommands choice.
  allocation: { allocationType: 'units', units: [] },
  choiceType: 'issueCommands',
  eventType: 'playerChoice',
  player: 'white',
};

// An army with no units or command cards: the ports only store the game.
const placeholderArmy = {
  commandCards: [],
  id: '550e8400-e29b-41d4-a716-446655440099',
  name: 'Test Army',
  units: [],
};

// A mini game in setup (round 0) with nothing recorded, stored before any
// event is, as a created game is.
const setupGame: Game = {
  blackArmy: placeholderArmy,
  blackPlayer: 'black',
  events: [],
  gameMode: 'mini',
  gameState: createEmptyGameState('mini'),
  id: 'game-1',
  whiteArmy: placeholderArmy,
  whitePlayer: 'white',
};

/** The setup state moved on to the given round, as a round's last event leaves it. */
const stateInRound = (roundNumber: number): AuthoritativeGameState => ({
  ...setupGame.gameState,
  currentRoundState: { ...setupGame.gameState.currentRoundState, roundNumber },
});

/** A session that records what the engine hooks send it. */
// A session stand-in that records what the engine hooks send it, in place of
// the live game's connections.
const recordingSession = (): {
  session: Parameters<
    ReturnType<typeof createFanoutEnginePorts>['bindSession']
  >[0];
  events: unknown[];
} => {
  const events: unknown[] = [];
  const session = {
    fanoutEvent: (gameId: string, event: Event): void => {
      events.push([gameId, event]);
    },
  };
  return { events, session };
};

describe('createFanoutEnginePorts function', () => {
  it(
    'sends an appended event to the bound session',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The engine ports are built first and the live session is bound
      // afterwards.
      const { enginePorts, bindSession } = createFanoutEnginePorts();
      const { session, events } = recordingSession();
      bindSession(session);
      // The game must be stored before an event can be recorded on it.
      await enginePorts.gameStorage.saveNewGame(setupGame);
      await enginePorts.gameStorage.recordEvent(
        'game-1',
        choiceEvent,
        setupGame.gameState,
      );

      // Watchers hear of each appended event: the session got this game id and
      // event.
      expect(events).toStrictEqual([['game-1', choiceEvent]]);
    },
  );

  it(
    'drops writes made before a session is bound, without failing',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // No session is bound: this is a game being set up before anyone is
      // connected.
      const { enginePorts } = createFanoutEnginePorts();
      await enginePorts.gameStorage.saveNewGame(setupGame);

      await expect(
        enginePorts.gameStorage.recordEvent(
          'game-1',
          choiceEvent,
          stateInRound(1),
        ),
        // The write still succeeds; there is just nobody to tell.
      ).resolves.toMatchObject({ result: true });
    },
  );
});
