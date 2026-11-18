import type { Game } from '@classicalmoser/prevail-rules/domain';
import {
  createEmptyGameState,
  projectGameForVisibility,
} from '@classicalmoser/prevail-rules/domain';
import type { GameSeatConnection, GameSessionOutbound } from '@ports';
import { miniArmy } from '@testing';
import { sendGameRecordToConnection } from './send-game-record-to-connection';

// A mini game with real armies, since the record rebuilds its opening state
// from them, and nothing played yet.
const sampleGame = (): Game => ({
  blackArmy: miniArmy('550e8400-e29b-41d4-a716-446655440002'),
  blackPlayer: '550e8400-e29b-41d4-a716-446655440011',
  events: [],
  gameMode: 'mini',
  gameState: createEmptyGameState('mini'),
  id: '550e8400-e29b-41d4-a716-446655440010',
  whiteArmy: miniArmy('550e8400-e29b-41d4-a716-446655440001'),
  whitePlayer: '550e8400-e29b-41d4-a716-446655440012',
});

/** A seat socket for the given side that keeps what it is sent. */
const seat = (
  side: 'white' | 'black',
): { connection: GameSeatConnection; messages: GameSessionOutbound[] } => {
  const messages: GameSessionOutbound[] = [];
  const connection: GameSeatConnection = {
    gameId: 'game-1',
    send: (message): void => {
      messages.push(message);
    },
    side,
    subject: 'human',
  };
  return { connection, messages };
};

describe('sendGameRecordToConnection function', () => {
  it(
    "sends each seat the game in its own side's view",
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      const game = sampleGame();
      const white = seat('white');
      const black = seat('black');

      sendGameRecordToConnection(white.connection, game);
      sendGameRecordToConnection(black.connection, game);

      // The seat path fixes the view, so neither seat sees the other's hand.
      expect([white.messages, black.messages]).toStrictEqual([
        [
          {
            payload: projectGameForVisibility(game, 'whiteSeen'),
            type: 'gameRecord',
          },
        ],
        [
          {
            payload: projectGameForVisibility(game, 'blackSeen'),
            type: 'gameRecord',
          },
        ],
      ]);
    },
  );
});
