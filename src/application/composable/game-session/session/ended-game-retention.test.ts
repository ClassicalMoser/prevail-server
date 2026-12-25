import { ENDED_GAME_RETENTION_MS } from './ended-game-retention';

describe('eNDED_GAME_RETENTION_MS constant', () => {
  it('keeps a finished game for thirty minutes', { timeout: 5000 }, () => {
    expect.hasAssertions();

    expect(ENDED_GAME_RETENTION_MS).toBe(1_800_000);
  });
});
