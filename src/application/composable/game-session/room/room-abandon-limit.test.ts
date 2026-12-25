import { ROOM_ABANDON_LIMIT_MS } from './room-abandon-limit';

describe('rOOM_ABANDON_LIMIT_MS constant', () => {
  it(
    'keeps a room thirty seconds without its creator',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      expect(ROOM_ABANDON_LIMIT_MS).toBe(30_000);
    },
  );
});
