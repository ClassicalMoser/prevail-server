import { readTrustProxy } from './read-trust-proxy';

describe('readTrustProxy function', () => {
  it('trusts no proxy when TRUST_PROXY is unset', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // A developer's machine: the socket peer is the client.
    expect(readTrustProxy({})).toBe(false);
  });

  it(
    'trusts the proxy in front when TRUST_PROXY is "true"',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // Behind the platform's load balancer, which names the client in
      // X-Forwarded-For; without this every client shares the balancer's address
      // and one rate-limit allowance.
      expect(readTrustProxy({ TRUST_PROXY: 'true' })).toBe(true);
    },
  );

  it('refuses a value that is not "true" or "false"', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // A typo must not quietly leave the whole fleet behind one address.
    expect(() => readTrustProxy({ TRUST_PROXY: 'yes' })).toThrow(
      'TRUST_PROXY must be "true" or "false"',
    );
  });
});
