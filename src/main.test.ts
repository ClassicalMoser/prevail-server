import process from 'node:process';
import { createApp } from '@composition';

describe('get /', () => {
  it('returns 404 for an unknown path', { timeout: 10_000 }, async () => {
    expect.hasAssertions();
    // The app main.ts serves, built from the test environment vitest sets.
    const app = await createApp(process.env);
    const res = await app.inject({
      method: 'GET',
      url: 'http://localhost/unknown',
    });
    // Closing runs the onClose hooks, so the pool the app opened is released.
    await app.close();
    expect(res.statusCode).toBe(404);
  });
});
