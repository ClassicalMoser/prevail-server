import {
  createBotVsBotGameContract,
  createRoomContract,
  createVsBotGameContract,
  getGameReplayContract,
  getOpenRoomsContract,
  joinRoomContract,
} from '@classicalmoser/prevail-contracts';
import type {
  GameSessionUseCasesPort,
  LoggerPort,
  RouteRegistry,
} from '@ports';
import {
  implementGetRoute,
  implementPostRoute,
  withSubject,
} from '../route-definitions';

/**
 * HTTP routes for live game sessions.
 *
 * Both return a game id. Vs-bot continues on a seat socket; bot-vs-bot
 * continues on the bot-vs-bot socket, which watches and steps the game.
 * TODO(wrong): "both" was the two creates; the replay route is a third,
 * which returns a finished game whole rather than an id.
 *
 * The three room routes open a room, list the open ones and join one. A room
 * continues on a seat socket like a vs-bot game: the creator's from the
 * moment it opens, the joiner's once they have joined.
 *
 * @param gameSessionUseCases - Game session use cases.
 * @param logger - Passed into the route helpers for unexpected failures.
 * @returns The game route registry.
 */
const createGameRoutes = (
  gameSessionUseCases: GameSessionUseCasesPort,
  logger: LoggerPort,
): RouteRegistry => [
  // The subject becomes the human seat's owner: only that subject may open
  // that seat's socket.
  implementPostRoute(createVsBotGameContract, logger, {
    handler: withSubject(async (subject, request) =>
      gameSessionUseCases.createVsBotGame(subject, request.body),
    ),
  }),
  // The subject is the creator, the only one who may watch and step the game.
  implementPostRoute(createBotVsBotGameContract, logger, {
    handler: withSubject(async (subject, request) =>
      gameSessionUseCases.createBotVsBotGame(subject, request.body),
    ),
  }),
  // The subject becomes the room's creator: they wait on their seat's socket,
  // and the room is open to others only while that socket is.
  implementPostRoute(createRoomContract, logger, {
    handler: withSubject(async (subject, request) =>
      gameSessionUseCases.createRoom(subject, request.body),
    ),
  }),
  // The subject sees the rooms they could join: never their own.
  implementGetRoute(getOpenRoomsContract, logger, {
    handler: withSubject(async (subject) =>
      gameSessionUseCases.getOpenRooms(subject),
    ),
  }),
  // The subject takes the seat the creator left free, and the game starts.
  implementPostRoute(joinRoomContract, logger, {
    handler: withSubject(async (subject, request) =>
      gameSessionUseCases.joinRoom(
        subject,
        request.params.roomId,
        request.body,
      ),
    ),
  }),
  // Any subject may replay a game, since played games are public, but only
  // once it is over: until then the whole game would show both hands.
  implementGetRoute(getGameReplayContract, logger, {
    handler: withSubject(async (subject, request) =>
      gameSessionUseCases.getGameReplay(subject, request.params.gameId),
    ),
  }),
];

export { createGameRoutes };
