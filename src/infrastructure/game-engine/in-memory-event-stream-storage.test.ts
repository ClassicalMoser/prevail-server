import type { Event } from '@classicalmoser/prevail-rules/domain';
import { createInMemoryEventStreamStorage } from './in-memory-event-stream-storage';

// One small player-choice event; the storage never reads its contents.
const choiceEvent = {
  choiceType: 'issueCommand',
  eventType: 'playerChoice',
  // Stopping is an issueCommand with no order; rules dropped doneIssuingCommands.
  order: null,
  player: 'white',
} as Event; // narrow fixture; Event is a large domain union

describe('createInMemoryEventStreamStorage function', () => {
  it(
    'creates, appends, and reads events for one round stream',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const storage = createInMemoryEventStreamStorage({});
      // Create the stream for game-1 round 1, append one event, then read it
      // back.
      const created = await storage.newEventStream('game-1', 1);
      const appended = await storage.addEventToStream('game-1', 1, choiceEvent);
      const loaded = await storage.getEventStream('game-1', 1);

      // A new stream starts empty.
      expect(created).toStrictEqual({ data: [], result: true });
      // Appending returns the stream including the new event.
      expect(appended).toStrictEqual({ data: [choiceEvent], result: true });
      // A later read returns the same events: the stream is stored per game and
      // round.
      expect(loaded).toStrictEqual({ data: [choiceEvent], result: true });
    },
  );

  it(
    'fails append when the stream was never created',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const storage = createInMemoryEventStreamStorage({});
      // No newEventStream was called for this round.
      const appended = await storage.addEventToStream('game-1', 1, choiceEvent);

      // An event can only be added to a stream the engine started, so a missing
      // stream fails rather than creating one.
      expect(appended).toStrictEqual({
        errorReason: 'Event stream not initialized',
        result: false,
      });
    },
  );

  it(
    "forgets every round's stream of one game and keeps another game's",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Two round streams of game-1 and one of game-2 are open; game-1 is evicted.
      const storage = createInMemoryEventStreamStorage({});
      await storage.newEventStream('game-1', 0);
      await storage.newEventStream('game-1', 1);
      await storage.newEventStream('game-2', 0);

      storage.forgetGame('game-1');

      // Game-1's streams read as never opened; game-2's is still there.
      await expect(storage.getEventStream('game-1', 0)).resolves.toStrictEqual({
        data: undefined,
        result: true,
      });
      await expect(storage.getEventStream('game-1', 1)).resolves.toStrictEqual({
        data: undefined,
        result: true,
      });
      await expect(storage.getEventStream('game-2', 0)).resolves.toStrictEqual({
        data: [],
        result: true,
      });
    },
  );
});
