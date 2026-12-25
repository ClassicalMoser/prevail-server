import { randomSide } from './random-side';

describe('randomSide function', () => {
  it('gives both sides over many picks', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // Two hundred picks; missing a side by chance is one in 2^199.
    const picked = new Set(Array.from({ length: 200 }, () => randomSide()));

    expect([...picked].toSorted()).toStrictEqual(['black', 'white']);
  });
});
