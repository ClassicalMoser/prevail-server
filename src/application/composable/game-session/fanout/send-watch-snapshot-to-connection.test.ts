import type { Event, Game } from '@classicalmoser/prevail-rules/domain';
import { createEmptyGameState } from '@classicalmoser/prevail-rules/domain';
import type { GameWatchConnection, GameWatchOutbound } from '@ports';
import { sendWatchSnapshotToConnection } from './send-watch-snapshot-to-connection';

// An empty army is enough: the test only reads what the watcher is sent.
const placeholderArmy = {
  commandCards: [],
  id: '550e8400-e29b-41d4-a716-446655440099',
  name: 'Test Army',
  units: [],
};

// One recorded choice, so the log has something in it to compare.
const recorded: Event = {
  choiceType: 'chooseWhetherToRetreat',
  choosesToRetreat: false,
  eventType: 'playerChoice',
  player: 'white',
};

describe('sendWatchSnapshotToConnection function', () => {
  it(
    'sends the authoritative state, then the whole event log',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      const messages: GameWatchOutbound[] = [];
      const connection: GameWatchConnection = {
        gameId: 'game-1',
        send: (message): void => {
          messages.push(message);
        },
        subject: 'creator',
      };
      // A game with one event recorded, standing in for the stored game.
      const game: Game = {
        blackArmy: placeholderArmy,
        blackPlayer: 'black',
        events: [recorded],
        gameMode: 'mini',
        gameState: createEmptyGameState('mini'),
        id: '550e8400-e29b-41d4-a716-446655440010',
        whiteArmy: placeholderArmy,
        whitePlayer: 'white',
      };

      sendWatchSnapshotToConnection(connection, game);

      // Nothing is projected: a watcher sees the authoritative state and every
      // event as recorded, the state first.
      expect(messages).toStrictEqual([
        { payload: game.gameState, type: 'gameSnapshot' },
        { payload: [recorded], type: 'eventLog' },
      ]);
    },
  );
});
