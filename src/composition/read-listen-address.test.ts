import { readListenAddress } from './read-listen-address';

describe('readListenAddress function', () => {
  it(
    'listens on localhost port 3000 when neither is set',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A developer starting the server with an empty environment.
      expect(readListenAddress({})).toStrictEqual({
        host: '127.0.0.1',
        port: 3000,
      });
    },
  );

  it('answers the host and port that are set', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // A container that must accept connections from outside itself.
    expect(readListenAddress({ HOST: '0.0.0.0', PORT: '8080' })).toStrictEqual({
      host: '0.0.0.0',
      port: 8080,
    });
  });

  it(
    'refuses a port that is not a whole number in range',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A typo fails at startup, naming the variable, not as a NaN port.
      expect(() => readListenAddress({ PORT: 'eighty' })).toThrow(
        'PORT must be a whole number from 1 to 65535',
      );
    },
  );
});
