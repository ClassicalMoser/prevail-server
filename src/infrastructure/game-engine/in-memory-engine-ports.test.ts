import type { Event, Game } from '@classicalmoser/prevail-rules/domain';
import { createEmptyGameState } from '@classicalmoser/prevail-rules/domain';
import { createInMemoryEnginePorts } from './in-memory-engine-ports';

// An army with no units or command cards: the ports store games, and these
// cases never read the army.
const placeholderArmy = {
  commandCards: [],
  id: '550e8400-e29b-41d4-a716-446655440099',
  name: 'Test Army',
  units: [],
};

// A mini-mode game with an empty board state and a fixed id.
const sampleGame = (): Game => ({
  blackArmy: placeholderArmy,
  blackPlayer: 'black',
  events: [],
  gameMode: 'mini',
  gameState: createEmptyGameState('mini'),
  id: '550e8400-e29b-41d4-a716-446655440010',
  whiteArmy: placeholderArmy,
  whitePlayer: 'white',
});

describe('in-memory engine ports', () => {
  it('saves and loads a game by id and mode', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    // TODO(wrong): there is one storage now, games, each holding its own
    // stream of events; rules dropped the round snapshots.
    // The ports hold games, event streams and round snapshots in memory, as a
    // live game does between database writes.
    const ports = createInMemoryEnginePorts();
    const game = sampleGame();

    const save = await ports.gameStorage.saveNewGame(game);
    expect(save.result).toBe(true);

    const loaded = await ports.gameStorage.getGame(game.id, 'mini');
    // Loading with the same id and mode returns the game that was saved.
    expect(loaded).toMatchObject({ result: true, data: { id: game.id } });
  });

  it(
    'notifies onEventAppended when an event is recorded',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The hook records what the server would broadcast to watchers when an
      // event is appended, and the round it was applied in.
      const appended: [number, Event][] = [];
      const ports = createInMemoryEnginePorts({
        onEventAppended: (_gameId, round, event) => {
          appended.push([round, event]);
        },
      });
      // The game must be stored before an event can be recorded on it.
      const game = sampleGame();
      await ports.gameStorage.saveNewGame(game);
      // A white player's choice not to retreat, one small event.
      const event: Event = {
        choiceType: 'chooseWhetherToRetreat',
        choosesToRetreat: false,
        eventType: 'playerChoice',
        player: 'white',
      };

      const result = await ports.gameStorage.recordEvent(
        game.id,
        event,
        game.gameState,
      );

      expect(result.result).toBe(true);
      // The hook received exactly the event that was stored, filed under
      // round 0, the round it was applied in.
      expect(appended).toStrictEqual([[0, event]]);
    },
  );

  it(
    'notifies onNewRound only when an event moves the round on',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The hook records which round numbers began.
      const begun: number[] = [];
      const ports = createInMemoryEnginePorts({
        onNewRound: (_gameId, roundNumber) => {
          begun.push(roundNumber);
        },
      });
      const game = sampleGame();
      await ports.gameStorage.saveNewGame(game);
      const event: Event = {
        choiceType: 'chooseWhetherToRetreat',
        choosesToRetreat: false,
        eventType: 'playerChoice',
        player: 'white',
      };
      // Only the round number matters here: the first event stays in round 0,
      // the second leaves the game in round 1.
      const roundOne = {
        ...game.gameState,
        currentRoundState: {
          ...game.gameState.currentRoundState,
          roundNumber: 1,
        },
      };

      await ports.gameStorage.recordEvent(game.id, event, game.gameState);
      await ports.gameStorage.recordEvent(game.id, event, roundOne);

      // Round 1 began once, on the event that moved the game into it.
      expect(begun).toStrictEqual([1]);
    },
  );

  it(
    'keeps each recorded event on its game, in order',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Two events recorded on a stored game, as the engine records a game's
      // record of play.
      const ports = createInMemoryEnginePorts();
      const game = sampleGame();
      await ports.gameStorage.saveNewGame(game);
      const stays: Event = {
        choiceType: 'chooseWhetherToRetreat',
        choosesToRetreat: false,
        eventType: 'playerChoice',
        player: 'white',
      };
      const retreats: Event = { ...stays, choosesToRetreat: true };

      await ports.gameStorage.recordEvent(game.id, stays, game.gameState);
      await ports.gameStorage.recordEvent(game.id, retreats, game.gameState);

      // The game loads with both events, first recorded first.
      await expect(
        ports.gameStorage.getGame(game.id, 'mini'),
      ).resolves.toMatchObject({ data: { events: [stays, retreats] } });
    },
  );

  it(
    'forgets a game, with its stream of events',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A game with an event recorded on it, then evicted.
      const ports = createInMemoryEnginePorts();
      const game = sampleGame();
      await ports.gameStorage.saveNewGame(game);
      await ports.gameStorage.recordEvent(
        game.id,
        {
          choiceType: 'chooseWhetherToRetreat',
          choosesToRetreat: false,
          eventType: 'playerChoice',
          player: 'white',
        },
        game.gameState,
      );

      ports.forgetGame(game.id);

      // Nothing of the game is left: its events went with it.
      await expect(
        ports.gameStorage.getGame(game.id, 'mini'),
      ).resolves.toBeUndefined();
    },
  );
});
