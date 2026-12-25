import type {
  LoggerPort,
  RegisteredWsRoute,
  RequestAuth,
  WireWsConnection,
  WsOpenResult,
} from '@ports';
import type { RouteAuth } from '@classicalmoser/prevail-contracts';
import type { InboundHandler } from './create-inbound-handler';
import type { ParamsSchema } from './find-admitted-connection';
import { findAdmittedConnection } from './find-admitted-connection';
import { openWsConnection } from './open-ws-connection';
import { routeWsMessage } from './route-ws-message';
import type { RejectionType, SendJson, WsSocket } from './ws-types';

/**
 * Build one mountable WebSocket route.
 *
 * The seat route and the bot-vs-bot watcher route differ only in the context
 * their handlers see, the messages they take, and the rejection a client is
 * sent. This holds the rest: admit the client, open it, route its messages,
 * and tell the game when it leaves.
 *
 * @param input - The contract's path, auth and params schema, plus the route's handlers.
 * @returns A route the composition root can mount.
 */
const implementWsRoute = <TParams, TContext, THandle>(input: {
  path: string;
  auth: RouteAuth;
  paramsSchema: ParamsSchema<TParams>;
  rejectedType: RejectionType;
  logger: LoggerPort;
  /** Builds what this route's handlers see about the connected client. */
  buildContext: (
    admitted: { params: TParams; auth: RequestAuth },
    wire: WireWsConnection,
  ) => TContext;
  open: (
    context: TContext,
    sendJson: SendJson,
    /** Ends the socket from the server's side, with a reason for the client. */
    closeSocket: (reason: string) => void,
  ) => Promise<WsOpenResult<THandle>>;
  close: (context: TContext, connectionHandle: THandle) => void;
  inbound: ReadonlyMap<string, InboundHandler<TContext, THandle>>;
}): RegisteredWsRoute => {
  const onConnection = async (
    wire: WireWsConnection,
    socket: WsSocket,
  ): Promise<void> => {
    const admitted = findAdmittedConnection({
      paramsSchema: input.paramsSchema,
      socket,
      wire,
    });
    if (admitted === undefined) {
      return;
    }

    const context = input.buildContext(admitted, wire);
    // The client reads JSON text frames, so every outbound message (events,
    // snapshots, rejections) is stringified here once.
    const sendJson: SendJson = (message) => {
      socket.send(JSON.stringify(message));
    };

    // The game may stop being hosted while this client is still connected (a
    // finished game past its keeping time). 1000 is a normal closure: the
    // client did nothing wrong, and the reason says why the board went quiet.
    const closeSocket = (reason: string): void => {
      socket.close(1000, reason);
    };
    // Registration can wait seconds in the game's queue (bot turns pause between
    // choices), and the client may leave meanwhile. The close is heard from now
    // on; the game is told once there is a registered connection to remove.
    const presence: {
      left: boolean;
      opened: { connectionHandle: THandle } | undefined;
    } = { left: false, opened: undefined };
    // A closed socket must leave the game's fan-out set.
    socket.onClose(() => {
      presence.left = true;
      if (presence.opened !== undefined) {
        input.close(context, presence.opened.connectionHandle);
      }
    });

    // Opening registers the client with the game and may send its first snapshot.
    const opened = await openWsConnection({
      logger: input.logger,
      open: () => input.open(context, sendJson, closeSocket),
      path: input.path,
    });
    if (!opened.ok) {
      // A refusal from the game (not your seat, not the creator) is a policy
      // violation, 1008; only a thrown open supplies its own code, 1011.
      socket.close(opened.closeCode ?? 1008, opened.reason);
      return;
    }
    const { connectionHandle } = opened;
    // The client left while it was being registered: registration still
    // finished, so take it straight back out, or the game would keep sending to
    // a dead socket.
    if (presence.left) {
      input.close(context, connectionHandle);
      return;
    }
    presence.opened = { connectionHandle };

    // Only after the open succeeded does the client's traffic reach the route,
    // so a refused client never gets a message handled. Frames the client sent
    // before this point were held by the socket and are handed over now, in order.
    socket.onMessage((raw) => {
      routeWsMessage({
        connectionHandle,
        context,
        inbound: input.inbound,
        logger: input.logger,
        path: input.path,
        raw,
        rejectedType: input.rejectedType,
        sendJson,
      });
    });
  };

  const route: RegisteredWsRoute = {
    auth: input.auth,
    onConnection,
    path: input.path,
  };
  return route;
};

export { implementWsRoute };
