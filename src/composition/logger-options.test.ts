import FastifyInstance from 'fastify';
import { Writable } from 'node:stream';
import { createLoggerOptions } from './logger-options';

/** Collect every log line Fastify writes, so a test can search them. */
const captureLines = (): { lines: string[]; stream: Writable } => {
  const lines: string[] = [];
  const stream = new Writable({
    write: (chunk: Buffer, _encoding, done): void => {
      lines.push(chunk.toString('utf8'));
      done();
    },
  });
  return { lines, stream };
};

describe('createLoggerOptions function', () => {
  it(
    'logs a request path without its access_token query',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A browser socket upgrade carries its bearer in the query string.
      const { lines, stream } = captureLines();
      const app = FastifyInstance({ logger: createLoggerOptions(stream) });
      app.get('/ws/games/id/:gameId/white', () => 'ok');
      await app.inject({
        method: 'GET',
        url: '/ws/games/id/g1/white?access_token=secret-token',
      });
      await app.close();

      // The path still reaches the log so a request can be traced; the token,
      // which anyone reading logs could replay, does not.
      const logged = lines.join('\n');
      expect(logged).toContain('/ws/games/id/g1/white');
      expect(logged).not.toContain('secret-token');
    },
  );
});
