import { parseIfJson } from './parse-if-json';

/**
 * A shape check for these specs: an object with a string `id`.
 *
 * @param value - The parsed value.
 * @returns True when it holds a string `id`.
 */
const isIdRecord = (value: unknown): value is { id: string } =>
  typeof value === 'object' &&
  value !== null &&
  'id' in value &&
  typeof value.id === 'string';

describe('parseIfJson function', () => {
  it('parses a JSON string into the object shape', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // A card definition column may arrive as JSON text; it is parsed into the
    // object the mapper reads.
    const value = parseIfJson('{"id":"card-1"}', isIdRecord, 'test column');

    expect(value).toStrictEqual({ id: 'card-1' });
  });

  it('returns an already-parsed object unchanged', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // The driver may already have parsed the column; the same object comes
    // back, not a copy.
    const input = { id: 'card-1' };
    const value = parseIfJson(input, isIdRecord, 'test column');

    expect(value).toBe(input);
  });

  it(
    'throws, naming the column, when the parsed text fails the shape check',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // Valid JSON, but an array, not the object the caller reads.
      expect(() => parseIfJson('[1]', isIdRecord, 'test column')).toThrow(
        'Stored test column is not the shape this server reads',
      );
    },
  );

  it(
    'throws when an object the driver parsed fails the shape check',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // Already an object, so nothing is parsed, but it is still checked.
      expect(() => parseIfJson({ id: 7 }, isIdRecord, 'test column')).toThrow(
        'Stored test column is not the shape this server reads',
      );
    },
  );
});
