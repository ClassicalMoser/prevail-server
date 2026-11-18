import type { GameSessionRuntime } from '@application';
import { createInMemoryEnginePorts } from '@infrastructure';
import type { InMemoryEnginePorts } from '@infrastructure';

/** The part of the session the engine's write hooks call. */
type SessionFanout = Pick<GameSessionRuntime, 'fanoutEvent'>;

/**
 * Build the in-memory engine ports, wired so every write reaches the sockets.
 *
 * The engine ports must exist before the session use cases, because those
 * take them as input. But the ports' write hooks must call the session's
 * fan-out, which only exists once the use cases do. So the hooks close over a
 * slot, and `bindSession` fills it once the session is built. Composition
 * binds before the server accepts a request, so the empty slot is only seen
 * while wiring.
 *
 * A round snapshot is sent off the write path, where nothing awaits it, so a
 * snapshot that fails to reach the sockets is logged here or nowhere.
 * TODO(wrong): no round snapshot is sent now, since each socket's events
 * replay to exactly its state; only events go out, and nothing is logged here.
 *
 * @returns The engine ports, and the call that connects them to the session.
 */
const createFanoutEnginePorts = (): {
  enginePorts: InMemoryEnginePorts;
  bindSession: (session: SessionFanout) => void;
} => {
  const slot: { session?: SessionFanout } = {};

  const enginePorts = createInMemoryEnginePorts({
    // An applied event goes to every connected socket right away.
    onEventAppended: (gameId, _round, event) => {
      slot.session?.fanoutEvent(gameId, event);
    },
  });

  // Composition calls this once, after the session exists and before the server
  // accepts a request.
  const bindSession = (session: SessionFanout): void => {
    slot.session = session;
  };
  return { bindSession, enginePorts };
};

export { createFanoutEnginePorts };
