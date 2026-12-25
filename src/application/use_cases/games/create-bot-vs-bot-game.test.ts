import type { DataErrorSignature } from '@ports';
import assert from 'node:assert/strict';
import {
  army,
  blackArmyId,
  liveGameStore,
  miniArmy,
  standardArmy,
  whiteArmyId,
} from '@testing';
import { createBotVsBotGame } from './create-bot-vs-bot-game';

describe('createBotVsBotGame function', () => {
  it(
    'returns the id of a game saved in the requested mode',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The creator owns a standard-mode-legal army for each side; owned-army storage is an in-memory stand-in.
      const { store, enginePorts } = liveGameStore({
        [blackArmyId]: standardArmy(blackArmyId),
        [whiteArmyId]: standardArmy(whiteArmyId),
      });

      // Standard mode is requested, so the stored game must carry that mode.
      const created = await createBotVsBotGame(store, 'auth0|human', {
        blackArmyId,
        gameMode: 'standard',
        whiteArmyId,
      });

      assert.ok(created.success);
      // Read the game back from engine storage: a returned id only counts if the game was saved.
      const saved = await enginePorts.gameStorage.getGame(
        created.data,
        'standard',
      );

      expect(saved).toMatchObject({
        data: { gameMode: 'standard', id: created.data },
        result: true,
      });
    },
  );

  it(
    'rejects an army that fails the requested mode',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Empty armies, which fail the mini mode's composition rules.
      const { store } = liveGameStore({
        [blackArmyId]: army(blackArmyId),
        [whiteArmyId]: army(whiteArmyId),
      });

      // The creator asked for mini with unfit armies: their mistake, so 400.
      const created = await createBotVsBotGame(store, 'auth0|human', {
        blackArmyId,
        gameMode: 'mini',
        whiteArmyId,
      });

      expect(created).toMatchObject({ status: 400, success: false });
    },
  );

  it(
    'refuses with 400 naming the white army when a card both armies hold is not playable yet',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Both armies pass standard composition, but storage says one command
      // card both lists hold is not certified for the current rules.
      const { store } = liveGameStore({
        [blackArmyId]: standardArmy(blackArmyId),
        [whiteArmyId]: standardArmy(whiteArmyId),
      });
      store.ownedArmyStorage = {
        ...store.ownedArmyStorage,
        getUnplayableCardIds: async (): Promise<
          DataErrorSignature<string[]>
        > => ({
          data: ['22222222-2222-4222-8222-222222222210'],
          success: true,
        }),
      };

      const created = await createBotVsBotGame(store, 'auth0|human', {
        blackArmyId,
        gameMode: 'standard',
        whiteArmyId,
      });

      // White is checked first, so its copy of the card is the one named.
      expect(created).toStrictEqual({
        message: 'White army: Card 1-10 is not playable yet',
        status: 400,
        success: false,
      });
    },
  );

  it(
    'refuses a new game with 503 while the server hosts five hundred',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Five hundred games are hosted, each some other subject's, so the
      // creator is within their own limit.
      const { store } = liveGameStore({
        [blackArmyId]: miniArmy(blackArmyId),
        [whiteArmyId]: miniArmy(whiteArmyId),
      });
      for (let index = 0; index < 500; index += 1) {
        store.metaByGameId.set(`g${index}`, {
          creatorSubject: `auth0|other-${index}`,
          gameMode: 'mini',
          kind: 'botVsBot',
          stuck: false,
        });
      }

      const refused = await createBotVsBotGame(store, 'auth0|human', {
        blackArmyId,
        gameMode: 'mini',
        whiteArmyId,
      });

      // Refused, and nothing more is held.
      expect(refused).toStrictEqual({
        message:
          'The server is hosting as many games as it can; try again shortly',
        status: 503,
        success: false,
      });
      expect(store.metaByGameId.size).toBe(500);
    },
  );

  it(
    'refuses a sixth live game for one subject with 429',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The creator already has five bot-vs-bot games in memory.
      const { store } = liveGameStore({
        [blackArmyId]: miniArmy(blackArmyId),
        [whiteArmyId]: miniArmy(whiteArmyId),
      });
      for (const gameId of ['g1', 'g2', 'g3', 'g4', 'g5']) {
        store.metaByGameId.set(gameId, {
          creatorSubject: 'auth0|human',
          gameMode: 'mini',
          kind: 'botVsBot',
          stuck: false,
        });
      }

      const created = await createBotVsBotGame(store, 'auth0|human', {
        blackArmyId,
        gameMode: 'mini',
        whiteArmyId,
      });

      // Refused, and no sixth game is held.
      expect(created).toStrictEqual({
        message: 'Too many live games',
        status: 429,
        success: false,
      });
      expect(store.metaByGameId.size).toBe(5);
    },
  );

  it(
    'records the creation as activity on the game',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The clock reads 9 when the creator makes the game.
      const { store } = liveGameStore({
        [blackArmyId]: miniArmy(blackArmyId),
        [whiteArmyId]: miniArmy(whiteArmyId),
      });
      store.now = (): number => 9;

      const created = await createBotVsBotGame(store, 'auth0|human', {
        blackArmyId,
        gameMode: 'mini',
        whiteArmyId,
      });
      assert.ok(created.success);

      // The new game's ten idle minutes start at its creation.
      expect(store.lastActivityByGameId.get(created.data)).toBe(9);
    },
  );
});
