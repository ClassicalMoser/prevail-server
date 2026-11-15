import FastifyInstance from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { createRateLimitOptions } from './rate-limit-options';

describe('createRateLimitOptions function', () => {
  it(
    'refuses a caller with 429 once it passes the per-minute allowance',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // An allowance of two requests a minute, so the third is over it.
      const app = FastifyInstance();
      await app.register(rateLimit, createRateLimitOptions(2));
      app.get('/cards', () => 'ok');
      await app.inject({ method: 'GET', url: '/cards' });
      await app.inject({ method: 'GET', url: '/cards' });
      const third = await app.inject({ method: 'GET', url: '/cards' });
      await app.close();

      // One client cannot keep the server busy for everyone else.
      expect(third.statusCode).toBe(429);
    },
  );
});
