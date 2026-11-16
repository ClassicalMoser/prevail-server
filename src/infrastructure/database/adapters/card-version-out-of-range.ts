import type { ErrorSignature } from '@ports';
import { parseVersionTriple } from '../mappers';

/** The largest value a postgres `smallint` holds; each version part is one. */
const MAX_VERSION_PART = 32_767;

/**
 * A 400 when a card version has a part too large for its column.
 *
 * The card schema accepts any `major.minor.patch` of digits, but each part is
 * stored as a `smallint`. Without this check, an author who publishes
 * `1.0.40000` gets a 500 from the insert, as if the server broke; the version
 * is theirs to fix, so they get a 400 saying what to change. Both card kinds
 * publish through `createUnitCardVersion` and `createCommandCardVersion`,
 * which call this before the insert.
 *
 * A version that is not three numbers is left to the card schema, which the
 * write mapper runs and which names that mistake itself.
 *
 * @param version - The dotted version the author sent.
 * @returns A 400 when any part is over the column's limit, or undefined.
 */
const cardVersionOutOfRange = (version: string): ErrorSignature | undefined => {
  const { major, minor, patch } = parseVersionTriple(version);
  // A malformed part reads as NaN, which compares false, so only a real
  // number over the limit is refused here.
  const tooLarge = [major, minor, patch].some(
    (part) => part > MAX_VERSION_PART,
  );
  if (!tooLarge) {
    return undefined;
  }
  const failure: ErrorSignature = {
    message: `Each part of a card version must be at most ${MAX_VERSION_PART}`,
    status: 400,
    success: false,
  };
  return failure;
};

export { cardVersionOutOfRange };
