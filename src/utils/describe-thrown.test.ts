import { describeThrown } from './describe-thrown';

describe('describeThrown function', () => {
  it('gives an Error as its stack', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // A thrown Error carries a stack whose first line is its name and message.
    const described = describeThrown(new Error('engine refused'));

    expect(described.startsWith('Error: engine refused\n')).toBe(true);
  });

  it('gives anything else as its string form', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // A rules module may throw a plain string; it still reaches the log.
    const described = describeThrown('no seat owes');

    expect(described).toBe('no seat owes');
  });
});
