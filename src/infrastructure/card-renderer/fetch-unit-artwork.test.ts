import { once } from 'node:events';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { recordingLogger } from '@testing';

const { fetchUnitArtwork } = await import('./fetch-unit-artwork');

/**
 * Stand in for a media host that never answers: wait until the request's
 * signal aborts, then fail the way fetch does, with the signal's reason.
 */
const hangUntilAborted = async (
  _url: string,
  init?: RequestInit,
): Promise<Response> => {
  const signal = init?.signal;
  // Without a signal the request could hang for good, which is the fault
  // the timeout is there to prevent.
  if (signal === undefined || signal === null) {
    throw new Error('fetch was called without a signal');
  }
  await once(signal, 'abort');
  signal.throwIfAborted();
  throw new Error('the signal fired without aborting');
};

/** What the media host's body stream reports about how it was read. */
interface StreamReads {
  /** How many 1 MiB chunks the server asked for. */
  chunksRead: number;
  /** Whether the server gave up on the rest of the body. */
  cancelled: boolean;
}

/**
 * Stand in for a media host that sends `chunkCount` chunks of 1 MiB, one per
 * read, and counts what the server reads, so a case can show where reading
 * stopped.
 */
const countedBody = (
  chunkCount: number,
): { body: ReadableStream<Uint8Array>; reads: StreamReads } => {
  const chunk = new Uint8Array(1024 * 1024);
  const reads: StreamReads = { chunksRead: 0, cancelled: false };
  const body = new ReadableStream<Uint8Array>(
    {
      pull: (controller): void => {
        reads.chunksRead += 1;
        controller.enqueue(chunk);
        // The host ends the body after its last chunk, as a finite file does.
        if (reads.chunksRead === chunkCount) {
          controller.close();
        }
      },
      cancel: (): void => {
        reads.cancelled = true;
      },
    },
    // No read-ahead, so each chunk counted is one the server asked for.
    { highWaterMark: 0 },
  );
  const counted = { body, reads };
  return counted;
};

describe('fetchUnitArtwork', () => {
  // The only origin artwork may be fetched from.
  const allowedOrigin = 'https://assets.example.com';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it(
    'writes the response body to the destination path',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A temporary folder stands in for the render workspace the artwork is
      // saved into.
      const dir = await mkdtemp(path.join(tmpdir(), 'unit-artwork-'));
      const destinationPath = path.join(dir, 'unit-image.png');
      const body = Buffer.from('png-bytes');

      // A stubbed fetch answers 200 with the body, so no network is used.
      // A real Response carries it, so the body can be read as a stream the
      // way the media host's answer is.
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body)));

      const result = await fetchUnitArtwork(
        'https://assets.example.com/unit.png',
        destinationPath,
        allowedOrigin,
        recordingLogger(),
      );

      // The fetch reports success.
      expect(result).toStrictEqual({ success: true, data: true });
      // The bytes written equal the response body.
      await expect(readFile(destinationPath)).resolves.toStrictEqual(body);
    },
  );

  it(
    'rejects artwork from a disallowed origin',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const result = await fetchUnitArtwork(
        // A URL on another origin: it is refused before any request is made.
        'https://evil.example.com/unit.png',
        '/tmp/unit-image.png',
        allowedOrigin,
        recordingLogger(),
      );

      expect(result).toStrictEqual({
        success: false,
        message: 'Image URL origin is not allowed',
        status: 400,
      });
    },
  );

  it('rejects redirects', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    // A 302 answer stands for a redirect to somewhere else.
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 302,
        statusText: 'Found',
        headers: {
          get: vi.fn<(name: string) => string | null>(),
        },
      }),
    );

    const result = await fetchUnitArtwork(
      'https://assets.example.com/redirect.png',
      '/tmp/unit-image.png',
      allowedOrigin,
      recordingLogger(),
    );

    // Artwork is only taken from the allowed origin, so a redirect, which could
    // lead off it, is refused with 400.
    expect(result).toStrictEqual({
      success: false,
      message: 'Redirects are not allowed for unit artwork',
      status: 400,
    });
  });

  it(
    'returns an error when the response is not ok',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: false,
          status: 404,
          statusText: 'Not Found',
          headers: {
            get: vi.fn<(name: string) => string | null>(),
          },
        }),
      );

      const logger = recordingLogger();
      const result = await fetchUnitArtwork(
        // A URL the allowed origin answers with 404.
        'https://assets.example.com/missing.png',
        '/tmp/unit-image.png',
        allowedOrigin,
        logger,
      );

      // A missing image is the server's failure to render, status 500, with the
      // upstream status in the message.
      // The upstream status is kept in the operator's log rather than the
      // message: the author reads a fixed text with no upstream detail.
      expect(result).toStrictEqual({
        success: false,
        message: 'Failed to fetch unit artwork',
        status: 500,
      });
      expect(logger.errors).toStrictEqual([
        'Failed to fetch unit artwork: https://assets.example.com/missing.png answered 404 Not Found',
      ]);
    },
  );

  it('returns an error when fetch throws', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    vi.stubGlobal(
      'fetch',
      // A network error stands for the artwork host being unreachable.
      vi.fn().mockRejectedValue(new Error('network down')),
    );

    const logger = recordingLogger();
    const result = await fetchUnitArtwork(
      'https://assets.example.com/unit.png',
      '/tmp/unit-image.png',
      allowedOrigin,
      logger,
    );

    // The thrown error's message is passed back, with status 500.
    // Status 500 stands, but the thrown message goes to the operator's log;
    // the author reads the fixed text in its place.
    expect(result).toStrictEqual({
      success: false,
      message: 'Failed to fetch unit artwork',
      status: 500,
    });
    expect(logger.errors).toStrictEqual([
      'Failed to fetch unit artwork: https://assets.example.com/unit.png failed: network down',
    ]);
  });

  it(
    'answers the fixed message when the artwork host does not answer within 10 seconds',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The 10 s limit is shortened to 50 ms so the case does not wait it out;
      // the spy still records the limit the fetch asked for.
      const shortTimeout = AbortSignal.timeout(50);
      const timeoutSpy = vi
        .spyOn(AbortSignal, 'timeout')
        .mockReturnValue(shortTimeout);

      // A host that never answers: the stub holds the request until its signal
      // gives up.
      vi.stubGlobal('fetch', vi.fn(hangUntilAborted));

      const logger = recordingLogger();
      const result = await fetchUnitArtwork(
        'https://assets.example.com/slow.png',
        '/tmp/unit-image.png',
        allowedOrigin,
        logger,
      );

      // The request was bounded at 10 seconds.
      expect(timeoutSpy).toHaveBeenCalledWith(10_000);
      // The author reads the fixed text, as for any failed fetch.
      expect(result).toStrictEqual({
        success: false,
        message: 'Failed to fetch unit artwork',
        status: 500,
      });
      // The operator's log says the host timed out.
      expect(logger.errors).toStrictEqual([
        'Failed to fetch unit artwork: https://assets.example.com/slow.png failed: The operation was aborted due to timeout',
      ]);
    },
  );

  it(
    'stops reading artwork once the body passes 10 MiB',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A body of twenty 1 MiB chunks with no content-length header: the
      // header check cannot catch it, so only the byte count can.
      const { body, reads } = countedBody(20);
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body)));

      const result = await fetchUnitArtwork(
        'https://assets.example.com/huge.png',
        '/tmp/unit-image.png',
        allowedOrigin,
        recordingLogger(),
      );

      // The oversized artwork is refused as the author's error.
      expect(result).toStrictEqual({
        success: false,
        message: 'Unit artwork exceeds size limit',
        status: 400,
      });
      // The eleventh chunk takes the count past 10 MiB; nothing after it is read.
      expect(reads.chunksRead).toBe(11);
      // The rest of the body is abandoned rather than drained.
      expect(reads.cancelled).toBe(true);
    },
  );
});
