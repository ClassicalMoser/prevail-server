import type { GameSeatConnection, GameSessionOutbound } from '@ports';
import { gameSessionStore, recordingLogger } from '@testing';
import { sendToSeat } from './send-to-seat';

describe('sendToSeat function', () => {
  it('sends only to sockets on the named side', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // A white and a black socket in one game, each recording what it receives.
    const whiteMessages: GameSessionOutbound[] = [];
    const blackMessages: GameSessionOutbound[] = [];
    const white: GameSeatConnection = {
      close: vi.fn<(reason: string) => void>(),
      gameId: 'game-1',
      send: (message) => {
        whiteMessages.push(message);
      },
      side: 'white',
      subject: 'human',
    };
    const black: GameSeatConnection = {
      close: vi.fn<(reason: string) => void>(),
      gameId: 'game-1',
      send: (message) => {
        blackMessages.push(message);
      },
      side: 'black',
      subject: 'bot',
    };
    const store = gameSessionStore({
      connections: new Map([['game-1', new Set([white, black])]]),
    });
    const message: GameSessionOutbound = {
      payload: { id: 'snap' },
      type: 'gameSnapshot',
    };

    // Only white is addressed; black's socket must stay silent.
    sendToSeat({ gameId: 'game-1', message, side: 'white', store });

    expect(whiteMessages).toStrictEqual([message]);
    expect(blackMessages).toStrictEqual([]);
  });

  it(
    'still sends to a socket after another on the side throws',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // Two white sockets, as a reconnect overlapping the old one leaves; the
      // first one's send throws.
      const delivered: GameSessionOutbound[] = [];
      const broken: GameSeatConnection = {
        close: vi.fn<(reason: string) => void>(),
        gameId: 'game-1',
        send: () => {
          throw new Error('socket closed');
        },
        side: 'white',
        subject: 'human',
      };
      const open: GameSeatConnection = {
        close: vi.fn<(reason: string) => void>(),
        gameId: 'game-1',
        send: (message) => {
          delivered.push(message);
        },
        side: 'white',
        subject: 'human',
      };
      const logger = recordingLogger();
      const store = gameSessionStore({
        connections: new Map([['game-1', new Set([broken, open])]]),
        logger,
      });
      const message: GameSessionOutbound = {
        payload: { id: 'snap' },
        type: 'gameSnapshot',
      };

      sendToSeat({ gameId: 'game-1', message, side: 'white', store });

      // The open socket still gets the message, and the broken one is logged.
      expect(delivered).toStrictEqual([message]);
      expect(logger.errors).toHaveLength(1);
    },
  );
});
