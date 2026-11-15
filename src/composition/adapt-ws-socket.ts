import type { RegisteredWsRoute } from '@ports';
import { wsFrameToText } from './ws-frame-to-text';

/** The part of a `ws` socket the adapter uses. */
interface UpgradedSocket {
  on: {
    (
      event: 'message',
      listener: (raw: Buffer | ArrayBuffer | Buffer[]) => void,
    ): unknown;
    (event: 'close', listener: () => void): unknown;
  };
  send: (data: string) => void;
  close: (code?: number, reason?: string) => void;
}

/**
 * How many frames a client may send before the route admits it.
 *
 * A client may send its first message as soon as the upgrade completes, while
 * its token is checked and its seat is registered (which can wait behind bot
 * turns). A few such frames are expected. A client that keeps sending before it
 * is admitted would grow the held frames without bound, so past this many it is
 * closed.
 */
const maxFramesBeforeAdmission = 16;

/**
 * Hold one frame that arrived before the route admitted the client.
 *
 * Past `maxFramesBeforeAdmission` the client is closed with 1008 (policy
 * violation) and its held frames are dropped, since it will never be admitted.
 *
 * @param early - The frames held so far, and whether the client was already refused.
 * @param text - The frame's text.
 * @param socket - The socket, closed when the limit is passed.
 */
const holdEarlyFrame = (
  early: { frames: string[]; refused: boolean },
  text: string,
  socket: UpgradedSocket,
): void => {
  // A client already closed for this keeps sending until the close completes;
  // those frames are ignored and the socket is not closed twice.
  if (early.refused) {
    return;
  }
  if (early.frames.length >= maxFramesBeforeAdmission) {
    early.refused = true;
    early.frames.splice(0);
    socket.close(1008, 'Too many messages before admission');
    return;
  }
  early.frames.push(text);
};

/**
 * Present a `ws` socket as the small socket a route is written against.
 *
 * Routes register their message and close handlers after they open, so the
 * adapter keeps the handlers and the socket's events call whatever is
 * registered. A route never sees `ws`, only text frames.
 *
 * In fact `implementWsRoute` registers its close handler before it opens, and
 * its message handler after.
 *
 * The adapter is built as soon as the socket upgrades, before the token is
 * checked, because `ws` drops a frame that arrives with no listener. A frame
 * that arrives before the route has registered a handler is held, up to
 * `maxFramesBeforeAdmission`, and handed to the first handler in order; a close
 * that came first is reported to a close handler registered after it.
 *
 * @param socket - The upgraded socket.
 * @returns The socket a registered route receives.
 */
const adaptWsSocket = (
  socket: UpgradedSocket,
): Parameters<RegisteredWsRoute['onConnection']>[1] => {
  const messageHandlers: ((raw: string) => void)[] = [];
  const closeHandlers: (() => void)[] = [];
  // What happened before the route was ready to hear it: frames not yet handed
  // to a handler, whether the client already left, and whether it was already
  // closed for sending too many frames early.
  const early: { frames: string[]; left: boolean; refused: boolean } = {
    frames: [],
    left: false,
    refused: false,
  };

  // Frames become text once, here, so every route parses a string.
  socket.on('message', (raw) => {
    const text = wsFrameToText(raw);
    // No handler yet means the client is still being admitted: hold the frame so
    // a player's first message is played after admission instead of lost.
    if (messageHandlers.length === 0) {
      holdEarlyFrame(early, text, socket);
      return;
    }
    for (const handler of messageHandlers) {
      handler(text);
    }
  });
  // A route learns of a disconnect through onClose, so the game can stop
  // sending to this socket.
  socket.on('close', () => {
    early.left = true;
    for (const handler of closeHandlers) {
      handler();
    }
  });

  return {
    close: (code, reason) => {
      socket.close(code, reason);
    },
    onClose: (handler) => {
      closeHandlers.push(handler);
      // A client that left while it was being registered is reported at once,
      // so the route still takes it out of the game's fan-out set.
      if (early.left) {
        handler();
      }
    },
    onMessage: (handler) => {
      messageHandlers.push(handler);
      // The first handler is the route admitting the client: the frames it sent
      // meanwhile are handed over now, in the order they arrived.
      const held = early.frames.splice(0);
      for (const text of held) {
        handler(text);
      }
    },
    send: (data) => {
      socket.send(data);
    },
  };
};

export type { UpgradedSocket };
export { adaptWsSocket };
