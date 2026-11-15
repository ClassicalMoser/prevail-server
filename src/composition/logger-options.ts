import type { FastifyServerOptions } from 'fastify';
import type { Writable } from 'node:stream';

/** What a request log line records about the request. */
interface LoggedRequest {
  method: string;
  url: string;
  host: string;
  remoteAddress: string;
  // Fastify's serializer result is open-ended; this says the shape fits it.
  [field: string]: unknown;
}

/** The request fields the serializer reads; Fastify's request has them all. */
interface SerializableRequest {
  method: string;
  url: string;
  host: string;
  ip: string;
}

/**
 * Describe a request for the log without its query string.
 *
 * Browsers cannot set `Authorization` on a WebSocket upgrade, so a seat or
 * watcher socket carries its bearer as `access_token` in the query. Fastify's
 * default request line logs the whole URL, which would put a replayable token
 * in front of anyone who reads the logs. No route takes anything else in its
 * query that a log needs, so the whole query is dropped rather than one
 * parameter redacted.
 *
 * @param request - The incoming request.
 * @returns The method, the path alone, and where the request came from.
 */
const serializeRequest = (request: SerializableRequest): LoggedRequest => {
  // Everything from the first `?` on is the query.
  const [path = ''] = request.url.split('?');
  const logged: LoggedRequest = {
    method: request.method,
    url: path,
    host: request.host,
    remoteAddress: request.ip,
  };
  return logged;
};

/**
 * Fastify logger settings for the process.
 *
 * Logging stays on at Fastify's defaults; only the request serializer is
 * replaced, so a logged request never carries a token.
 *
 * @param stream - Where log lines go; tests pass a buffer, the process omits it.
 * @returns The `logger` option for the Fastify factory.
 */
const createLoggerOptions = (
  stream?: Writable,
): NonNullable<FastifyServerOptions['logger']> => {
  const serializers = { req: serializeRequest };
  // Without a stream, pino writes to stdout as Fastify's default does.
  if (stream === undefined) {
    const toStdout = { serializers };
    return toStdout;
  }
  const toStream = { serializers, stream };
  return toStream;
};

export { createLoggerOptions };
