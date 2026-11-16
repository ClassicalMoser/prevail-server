import { gameSessionStore } from '@testing';
import { loadAuthoritativeGame } from './load-authoritative-game';

describe('loadAuthoritativeGame function', () => {
  it(
    'returns undefined when storage has no game',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const store = gameSessionStore();
      // Storage answers with nothing, as for an id it has never stored.
      vi.mocked(store.enginePorts.gameStorage.getGame).mockImplementation(
        async () => {
          /* storage has no game */
        },
      );

      const loaded = await loadAuthoritativeGame(store, 'game-1', 'mini');

      expect(loaded).toBeUndefined();
    },
  );

  it('throws when storage reports a failure', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    const store = gameSessionStore();
    // TODO(wrong): callers no longer treat a failure as a game that is gone.
    // Storage answers with a failure result; callers treat that as a game that is gone.
    // A failed read is a server fault, so it throws and reaches the edge as a
    // 500 or a 1011 close, rather than telling the player the game is gone.
    vi.mocked(store.enginePorts.gameStorage.getGame).mockResolvedValue({
      errorReason: 'missing',
      result: false,
    });

    await expect(
      loadAuthoritativeGame(store, 'game-1', 'mini'),
    ).rejects.toThrow(
      'loadAuthoritativeGame: game game-1 failed to load: missing',
    );
  });

  it(
    'throws when the stored game is not a valid game',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const store = gameSessionStore();
      // Storage hands back something that is not a game: a corrupt record is a
      // server fault, not an absent game.
      vi.mocked(store.enginePorts.gameStorage.getGame).mockResolvedValue({
        data: { id: 'game-1' },
        result: true,
      });

      await expect(
        loadAuthoritativeGame(store, 'game-1', 'mini'),
      ).rejects.toThrow(
        'loadAuthoritativeGame: game game-1 is not a valid game',
      );
    },
  );
});
