import { ROOM_WAIT_LIMIT_MS } from './room-wait-limit';

describe('rOOM_WAIT_LIMIT_MS constant', () => {
  it(
    'lets a room wait thirty minutes for a second player',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      expect(ROOM_WAIT_LIMIT_MS).toBe(1_800_000);
    },
  );
});
