import {
  authoritativeProjectedGameSchema,
  gameSchema,
} from '@classicalmoser/prevail-rules/domain';
import assert from 'node:assert/strict';
import { hostedBotVsBotGame, watcher } from '@testing';
import { registerWatchConnection } from './register-watch-connection';
import { stepBotVsBotGame } from './step-bot-vs-bot-game';

describe('stepBotVsBotGame function', () => {
  it(
    'sends only events when a step begins a new round, no snapshot',
    { timeout: 15_000 },
    async () => {
      expect.hasAssertions();

      // A watched game, stepped until setup is over and round 1 has begun.
      const { store, enginePorts, gameId } = await hostedBotVsBotGame();
      const { connection, sent } = watcher(gameId);
      await registerWatchConnection(store, connection);
      // Forget what registration sent: the snapshot and log on connect stay.
      sent.length = 0;
      const roundNow = async (): Promise<number> => {
        const game = await enginePorts.gameStorage.getGame(gameId, 'mini');
        assert.ok(game?.result === true);
        return gameSchema.parse(game.data).gameState.currentRoundState
          .roundNumber;
      };
      // White sets up, then black; black's setup ends round 0 and begins round 1.
      await stepBotVsBotGame(store, connection);
      await stepBotVsBotGame(store, connection);
      await expect(roundNow()).resolves.toBe(1);

      // The events alone carry the watcher into the new round: replaying them
      // matches the game exactly, so no snapshot is sent to correct it.
      expect(sent.length).toBeGreaterThan(0);
      expect(
        sent.filter((message) => message.type === 'gameSnapshot'),
      ).toStrictEqual([]);
    },
  );

  it(
    'returns 404 when the game is not hosted here',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store } = await hostedBotVsBotGame();
      // A watcher for a game id this process does not host.
      const { connection } = watcher('missing');

      const stepped = await stepBotVsBotGame(store, connection);

      expect(stepped).toStrictEqual({
        message: 'Game not found',
        status: 404,
        success: false,
      });
    },
  );

  it(
    'refuses a watcher that has not been registered',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store, gameId } = await hostedBotVsBotGame();
      // The creator's watcher never registered, so it may not step the game.
      const { connection } = watcher(gameId);

      const stepped = await stepBotVsBotGame(store, connection);

      expect(stepped).toMatchObject({ status: 400, success: false });
    },
  );

  it(
    'streams white setup, then black setup, to the watcher as separate steps',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store, gameId } = await hostedBotVsBotGame();
      const { connection, sent } = watcher(gameId);
      // The creator registers as a watcher so it may step the game.
      await registerWatchConnection(store, connection);

      // Each step plays one bot choice; the first is white's setup, the second black's.
      await stepBotVsBotGame(store, connection);
      await stepBotVsBotGame(store, connection);

      // Keep only the choices; the watcher also receives snapshots and other events.
      const choices = sent.filter((message) => message.type === 'playerChoice');

      expect(choices).toMatchObject([
        { payload: { choiceType: 'setupUnits', player: 'white' } },
        { payload: { choiceType: 'setupUnits', player: 'black' } },
      ]);
    },
  );

  it('refuses a step once the game is over', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    const { store, enginePorts, gameId } = await hostedBotVsBotGame();
    const { connection, sent } = watcher(gameId);
    await registerWatchConnection(store, connection);
    // TODO(wrong): the opening message is the game record; its current state
    // is the stored state.
    // The opening snapshot is the stored state; end the game from it.
    const opening = authoritativeProjectedGameSchema.parse(
      sent[0]?.payload,
    ).gameState;
    // Set a winner directly in storage: a finished game owes no further choice.
    // Storage only moves a state on by recording an event; a declined retreat
    // stands in for whatever ended the game.
    await enginePorts.gameStorage.recordEvent(
      gameId,
      {
        choiceType: 'chooseWhetherToRetreat',
        choosesToRetreat: false,
        eventType: 'playerChoice',
        player: 'white',
      },
      { ...opening, winner: 'white' },
    );

    const stepped = await stepBotVsBotGame(store, connection);

    expect(stepped).toStrictEqual({
      message: 'The game is over',
      status: 409,
      success: false,
    });
  });
});
