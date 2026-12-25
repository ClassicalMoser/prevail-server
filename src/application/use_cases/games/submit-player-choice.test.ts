import { gameSessionStore, hostedRoom, roomCreator } from '@testing';
import { submitPlayerChoice } from './submit-player-choice';

describe('submitPlayerChoice function', () => {
  it(
    'returns 404 when the game is not hosted here',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // An empty store hosts no game, so the submit has nowhere to go.
      const store = gameSessionStore();
      const result = await submitPlayerChoice(store, {
        gameId: 'missing',
        playerChoice: {
          // Declining is a units allocation that orders nobody (§4.3.2); the
          // whole of Issue Commands is one issueCommands choice.
          allocation: { allocationType: 'units', units: [] },
          choiceType: 'issueCommands',
          eventType: 'playerChoice',
          player: 'white',
        },
        side: 'white',
        subject: 'auth0|human',
      });

      expect(result).toStrictEqual({
        message: 'Game not found',
        status: 404,
        success: false,
      });
    },
  );

  it(
    'returns 403 when the subject does not own the seat',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A human-vs-bot game owned by `auth0|human`.
      const store = gameSessionStore();
      store.metaByGameId.set('game-1', {
        gameMode: 'mini',
        humanSide: 'white',
        humanSubject: 'auth0|human',
        kind: 'vsBot',
      });

      // A different subject sends a choice for white's seat; only the seat's owner may submit for it.
      const result = await submitPlayerChoice(store, {
        gameId: 'game-1',
        playerChoice: {
          // Declining is a units allocation that orders nobody (§4.3.2); the
          // whole of Issue Commands is one issueCommands choice.
          allocation: { allocationType: 'units', units: [] },
          choiceType: 'issueCommands',
          eventType: 'playerChoice',
          player: 'white',
        },
        side: 'white',
        subject: 'other',
      });

      expect(result).toStrictEqual({
        message: 'Seat not assigned to this player',
        status: 403,
        success: false,
      });
    },
  );

  it(
    'refuses a choice in a room still waiting for a second player with 409',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The creator is connected to their room; nobody has joined.
      const { store, roomId } = await hostedRoom();

      const result = await submitPlayerChoice(store, {
        gameId: roomId,
        playerChoice: {
          allocation: { allocationType: 'units', units: [] },
          choiceType: 'issueCommands',
          eventType: 'playerChoice',
          player: 'white',
        },
        side: 'white',
        subject: roomCreator,
      });

      // There is no game to play a choice on yet.
      expect(result).toStrictEqual({
        message: 'The room is still waiting for a second player',
        status: 409,
        success: false,
      });
    },
  );
});
