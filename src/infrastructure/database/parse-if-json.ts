/**
 * Postgres does not reliably return JSON objects as either strings or objects.
 * This function checks if the value is a string and parses it if it is.
 * The result is to get an object in either case.
 *
 * Either way, the value is then checked with `isShape` before it is returned,
 * so a stored definition of the wrong shape fails the read by name instead of
 * reaching an army builder or a game as a card with missing fields. The check
 * is the caller's: it says what the column must hold to be read at all, not
 * whether the card is legal under the current rules. A card that is no longer
 * legal still reads, so an army holding it still loads and can be repaired.
 *
 * @param value - The JSON column, as text or as the driver parsed it.
 * @param isShape - Whether the parsed value is the shape the caller reads.
 * @param label - Names the column in the error, for the operator's log.
 * @returns The parsed value, narrowed by `isShape`.
 */
function parseIfJson<T>(
  value: unknown,
  isShape: (parsed: unknown) => parsed is T,
  label: string,
): T {
  // Text is parsed; an object the driver already parsed is taken as it is.
  // Neither is trusted yet: both are only `unknown` until `isShape` says.
  const parsed: unknown = typeof value === 'string' ? JSON.parse(value) : value;
  // A stored value this server cannot read is a storage fault, not an answer
  // a player can act on, so it throws and the route edge answers 500.
  if (!isShape(parsed)) {
    throw new Error(`Stored ${label} is not the shape this server reads`);
  }
  return parsed;
}

export { parseIfJson };
