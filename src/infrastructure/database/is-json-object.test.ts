import { isJsonObject } from './is-json-object';

describe('isJsonObject function', () => {
  it('accepts an object of named fields', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // A card definition as the driver hands it back.
    expect(isJsonObject({ cost: 3 })).toBe(true);
  });

  it('refuses null, an array and a string', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // Each is valid JSON, and none holds a card's fields.
    expect(isJsonObject(null)).toBe(false);
    expect(isJsonObject([1, 2])).toBe(false);
    expect(isJsonObject('archers')).toBe(false);
  });
});
