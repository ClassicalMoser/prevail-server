import type { ErrorSignature, LoggerPort } from '@ports';

/**
 * Pick the most useful text a failed render threw, for the operator's log.
 *
 * Typst writes its diagnostic to stderr; `execFile` attaches that to the error
 * it rejects with. Anything else falls back to the message, or the value
 * stringified.
 *
 * @param error - Whatever the render threw.
 * @returns The text to log.
 */
const renderFailureDetail = (error: unknown): string => {
  if (!(error instanceof Error)) {
    const stringError = String(error);
    return stringError;
  }

  // Typst's stderr names the template line that failed, which is what an
  // operator needs to fix a card layout.
  if ('stderr' in error && typeof error.stderr === 'string') {
    const stderr = error.stderr.trim();
    if (stderr.length > 0) {
      return stderr;
    }
  }

  return error.message;
};

/**
 * Log why a card render failed and answer the author with a fixed message.
 *
 * Shared by the unit and command renderers so both keep the same split:
 * Typst's stderr and thrown messages hold server paths and template internals,
 * so they go to the log, and the author previewing or publishing a card reads
 * only `message`.
 *
 * @param error - Whatever the render threw (a failed or timed-out compile, a
 * workspace write).
 * @param message - The fixed text the author receives.
 * @param logger - Where the detail is recorded for the operator.
 * @returns A 500 envelope carrying `message`.
 */
const toRenderFailure = (
  error: unknown,
  message: string,
  logger: LoggerPort,
): ErrorSignature => {
  // The detail stays in the log, prefixed with the fixed message so a log
  // line can be matched to the failure the author reported.
  const detail = renderFailureDetail(error);
  logger.error(`${message}: ${detail}`);

  // A render failure is the server's, not the author's: 500.
  const failure: ErrorSignature = { success: false, message, status: 500 };
  return failure;
};

export { toRenderFailure };
