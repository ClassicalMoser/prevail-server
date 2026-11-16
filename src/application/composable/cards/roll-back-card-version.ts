import type { DataErrorSignature, LoggerPort } from '@ports';
import { describeThrown } from '@utils';

/** What a rollback takes back, and where it reports a rollback that fails. */
interface RollBackCardVersionDeps {
  /** Deletes the version row the failed publish stored. */
  deleteVersion: () => Promise<DataErrorSignature<void>>;
  /** The operator's log; the only place a failed rollback is reported. */
  logger: LoggerPort;
  /** Names the version in the log line, such as `unit card x version 1.0.1`. */
  label: string;
}

/**
 * Run the delete, and describe how it failed, if it did.
 *
 * @param deleteVersion - Deletes the stored version row.
 * @returns Undefined when the row is gone, or what went wrong.
 */
const describeDeleteFailure = async (
  deleteVersion: () => Promise<DataErrorSignature<void>>,
): Promise<string | undefined> => {
  try {
    const deleted = await deleteVersion();
    // A refused delete carries storage's message, which tells the operator
    // why the row could not be removed.
    const refusal = deleted.success ? undefined : deleted.message;
    return refusal;
  } catch (error) {
    // A thrown delete is caught here, not left to reach the route edge: the
    // publish is already failing, and its own failure is what the author must
    // hear. The stack goes to the operator instead.
    const thrown = describeThrown(error);
    return thrown;
  }
};

/**
 * Take back a card version whose publish failed after its row was stored.
 *
 * Publishing stores the version row first and draws its assets after, so any
 * failure past the insert leaves a version in the catalog that no one can
 * print. This deletes that row. It runs on a path that is already failing, so
 * it neither throws nor answers: the author hears the publish's own failure.
 * A rollback that fails leaves the unprintable version in place, and only the
 * operator can clear it, so that is logged as an error.
 *
 * Both card kinds publish this way; `createCommandCardVersion` and
 * `createUnitCardVersion` call this, so a failed rollback reads the same in
 * the log for either.
 *
 * @param deps - The delete to run, the logger, and the version's label.
 * @returns When the delete has run, and been logged if it failed.
 */
const rollBackCardVersion = async (
  deps: RollBackCardVersionDeps,
): Promise<void> => {
  const failure = await describeDeleteFailure(deps.deleteVersion);
  // The row is gone: the catalog holds nothing unprintable, so nothing to say.
  if (failure === undefined) {
    return;
  }
  // The row stays. Say which one, so the operator can delete it by hand.
  const line = `Rolling back ${deps.label} failed; it stays in the catalog without its assets: ${failure}`;
  deps.logger.error(line);
};

export type { RollBackCardVersionDeps };
export { rollBackCardVersion };
