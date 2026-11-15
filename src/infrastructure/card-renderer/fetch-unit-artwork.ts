import { writeFile } from 'node:fs/promises';
import type { DataErrorSignature, LoggerPort } from '@ports';
import { assertAllowedMediaOrigin } from './assert-allowed-media-origin';

const MAX_ARTWORK_BYTES = 10 * 1024 * 1024;

// What an author reads when the media host fails the server. The upstream
// status or network error is the operator's to chase, so it goes to the log;
// the author can do nothing with it but retry.
const ARTWORK_FETCH_FAILED = 'Failed to fetch unit artwork';

const toFetchError = (
  message: string,
  status = 500,
): DataErrorSignature<boolean> => ({
  success: false,
  message,
  status,
});

/**
 * Download unit artwork into the Typst workspace after origin checks.
 *
 * Redirects are rejected. Bodies over 10 MiB fail with 400. On success the
 * boolean data is `true` so the renderer can set `unitImage` in details.
 *
 * @param imageUrl - Absolute artwork URL from the unit type.
 * @param destinationPath - Path inside the render workspace to write.
 * @param allowedMediaOrigin - Origin allowlist from process env.
 * @param logger - Receives the upstream status or network error behind a 500.
 * @returns Success with `data: true`, or an error envelope.
 */
const fetchUnitArtwork = async (
  imageUrl: string,
  destinationPath: string,
  allowedMediaOrigin: string,
  logger: LoggerPort,
): Promise<DataErrorSignature<boolean>> => {
  // Artwork URLs are author-supplied; the server only fetches from the media origin.
  const originResult = assertAllowedMediaOrigin(imageUrl, allowedMediaOrigin);
  if (!originResult.success) {
    return originResult;
  }

  try {
    // `manual` so a redirect cannot send the server to a host the origin check never saw.
    const response = await fetch(imageUrl, { redirect: 'manual' });
    if (response.status >= 300 && response.status < 400) {
      const redirectRejected = toFetchError(
        'Redirects are not allowed for unit artwork',
        400,
      );
      return redirectRejected;
    }

    if (!response.ok) {
      // The media host's status says why (missing file, outage); the operator
      // needs it, the author only needs to know the card could not be drawn.
      logger.error(
        `${ARTWORK_FETCH_FAILED}: ${imageUrl} answered ${response.status} ${response.statusText}`,
      );
      const fetchFailed = toFetchError(ARTWORK_FETCH_FAILED);
      return fetchFailed;
    }

    // Cheap early rejection before downloading the body; the byte check below
    // covers a server that omits or understates the header.
    const contentLength = response.headers.get('content-length');
    if (
      typeof contentLength === 'string' &&
      Number(contentLength) > MAX_ARTWORK_BYTES
    ) {
      const tooLargeHeader = toFetchError(
        'Unit artwork exceeds size limit',
        400,
      );
      return tooLargeHeader;
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > MAX_ARTWORK_BYTES) {
      const tooLargeBody = toFetchError('Unit artwork exceeds size limit', 400);
      return tooLargeBody;
    }

    await writeFile(destinationPath, buffer);
    return { success: true, data: true };
  } catch (error: unknown) {
    // A network failure or a failed write into the workspace: the thrown text
    // can name hosts or server paths, so it is logged and not answered.
    const detail = error instanceof Error ? error.message : String(error);
    logger.error(`${ARTWORK_FETCH_FAILED}: ${imageUrl} failed: ${detail}`);
    const fetchError = toFetchError(ARTWORK_FETCH_FAILED);
    return fetchError;
  }
};

export { fetchUnitArtwork };
