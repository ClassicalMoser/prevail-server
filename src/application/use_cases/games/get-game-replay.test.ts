import type { EnginePorts } from '@classicalmoser/prevail-rules/application';
import { gameSchema } from '@classicalmoser/prevail-rules/domain';
import assert from 'node:assert/strict';
import {
  blackArmyId,
  botVsBotCreator,
  hostedBotVsBotGame,
  liveGameStore,
  miniArmy,
  whiteArmyId,
} from '@testing';
import { createVsBotGame } from './create-vs-bot-game';
import { getGameReplay } from './get-game-replay';

/**
 * End a stored game by recording a win for white. Storage moves a state on
 * only by recording an event; a declined retreat stands in for whatever
 * ended the game.
 */
const finish = async (
  enginePorts: EnginePorts,
  gameId: string,
): Promise<void> => {
  const game = await enginePorts.gameStorage.getGame(gameId, 'mini');
  assert.ok(game?.result === true);
  const { gameState } = gameSchema.parse(game.data);
  await enginePorts.gameStorage.recordEvent(
    gameId,
    {
      choiceType: 'chooseWhetherToRetreat',
      choosesToRetreat: false,
      eventType: 'playerChoice',
      player: 'white',
    },
    { ...gameState, winner: 'white' },
  );
};

describe('getGameReplay function', () => {
  it(
    'serves a finished game whole to its creator',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A bot-vs-bot game that has ended.
      const { store, enginePorts, gameId } = await hostedBotVsBotGame();
      await finish(enginePorts, gameId);

      const replay = await getGameReplay(store, botVsBotCreator, gameId);

      // The whole stored game: both armies, every event, the final state.
      const stored = await enginePorts.gameStorage.getGame(gameId, 'mini');
      assert.ok(stored?.result === true);
      expect(replay).toStrictEqual({
        data: gameSchema.parse(stored.data),
        success: true,
      });
    },
  );

  it(
    'serves a finished vs-bot game to its human player',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A vs-bot game the human played to its end.
      const { store, enginePorts } = liveGameStore({
        [blackArmyId]: miniArmy(blackArmyId),
        [whiteArmyId]: miniArmy(whiteArmyId),
      });
      const created = await createVsBotGame(store, 'auth0|human-sub', {
        blackArmyId,
        gameMode: 'mini',
        humanSide: 'white',
        whiteArmyId,
      });
      assert.ok(created.success);
      await finish(enginePorts, created.data);

      const replay = await getGameReplay(
        store,
        'auth0|human-sub',
        created.data,
      );

      expect(replay).toMatchObject({
        data: { id: created.data, gameState: { winner: 'white' } },
        success: true,
      });
    },
  );

  it('refuses a game still in play with 409', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    // A game nobody has won: its hands are still secret, so it is not
    // served whole even to its creator.
    const { store, gameId } = await hostedBotVsBotGame();

    const replay = await getGameReplay(store, botVsBotCreator, gameId);

    expect(replay).toStrictEqual({
      message: 'The game is not over',
      status: 409,
      success: false,
    });
  });

  it(
    'serves a finished game to a subject who did not play it',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A finished game, asked for by someone other than its creator. Played
      // games are public: there is nothing in one to keep from anyone.
      const { store, enginePorts, gameId } = await hostedBotVsBotGame();
      await finish(enginePorts, gameId);

      const replay = await getGameReplay(
        store,
        `${botVsBotCreator}-other`,
        gameId,
      );

      expect(replay).toMatchObject({
        data: { id: gameId, gameState: { winner: 'white' } },
        success: true,
      });
    },
  );

  it('answers 404 for a game not hosted here', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    // An id this process holds no game for: never created, or evicted.
    const { store } = await hostedBotVsBotGame();

    const replay = await getGameReplay(store, botVsBotCreator, 'missing');

    expect(replay).toStrictEqual({
      message: 'Game not found',
      status: 404,
      success: false,
    });
  });
});
