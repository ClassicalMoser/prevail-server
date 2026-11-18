import type { Game } from '@classicalmoser/prevail-rules/domain';
import {
  createEmptyGameState,
  projectGameForVisibility,
} from '@classicalmoser/prevail-rules/domain';
import type { GameWatchConnection, GameWatchOutbound } from '@ports';
import { miniArmy } from '@testing';
import { sendWatchRecordToConnection } from './send-watch-record-to-connection';

describe('sendWatchRecordToConnection function', () => {
  it('sends the watcher the game, authoritative', { timeout: 5000 }, () => {
    expect.hasAssertions();

    const messages: GameWatchOutbound[] = [];
    const connection: GameWatchConnection = {
      gameId: 'game-1',
      send: (message): void => {
        messages.push(message);
      },
      subject: 'creator',
    };
    // A mini game with real armies, since the record rebuilds its opening
    // state from them.
    const game: Game = {
      blackArmy: miniArmy('550e8400-e29b-41d4-a716-446655440002'),
      blackPlayer: '550e8400-e29b-41d4-a716-446655440011',
      events: [],
      gameMode: 'mini',
      gameState: createEmptyGameState('mini'),
      id: '550e8400-e29b-41d4-a716-446655440010',
      whiteArmy: miniArmy('550e8400-e29b-41d4-a716-446655440001'),
      whitePlayer: '550e8400-e29b-41d4-a716-446655440012',
    };

    sendWatchRecordToConnection(connection, game);

    // Both seats are bots, so nothing is hidden from the watcher.
    expect(messages).toStrictEqual([
      {
        payload: projectGameForVisibility(game, 'authoritative'),
        type: 'gameRecord',
      },
    ]);
  });
});
