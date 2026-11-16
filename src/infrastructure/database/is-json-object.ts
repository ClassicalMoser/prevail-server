/**
 * Whether a parsed JSON value is an object of named fields.
 *
 * A card definition column holds one object. A string, a number, `null` or
 * an array parses as JSON too, and none of them has the fields a card reader
 * spreads into a card. The shape checks for stored definitions start here.
 *
 * @param value - A value parsed from a JSON column.
 * @returns True for a non-null object that is not an array.
 */
const isJsonObject = (value: unknown): value is Record<string, unknown> => {
  // `typeof null` is 'object', and an array is an object too; neither holds
  // named fields.
  const isObject =
    typeof value === 'object' && value !== null && !Array.isArray(value);
  return isObject;
};

export { isJsonObject };
