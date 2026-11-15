import { VerifyAccessTokenError } from '@auth0/auth0-api-js';
import { recordingLogger } from '@testing';
import { checkAuth0Token } from './check-auth0-token';
import type { VerifyAccessToken } from './check-auth0-token';

/** A verifier that accepts any token and answers these claims. */
const verifying =
  (claims: Record<string, unknown>): VerifyAccessToken =>
  async () =>
    claims;

/** A verifier that refuses every token with this error. */
const refusing =
  (error: Error): VerifyAccessToken =>
  async () => {
    throw error;
  };

describe('checkAuth0Token function', () => {
  it(
    'answers the subject when the token carries every required permission',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A player allowed to publish card versions, on a route that requires it.
      const verify = verifying({
        permissions: ['cards:create-version'],
        sub: 'auth0|author',
      });
      const result = await checkAuth0Token(verify, recordingLogger(), 't', {
        authRequired: true,
        permissionsRequired: ['cards:create-version'],
      });

      expect(result).toStrictEqual({ subject: 'auth0|author' });
    },
  );

  it(
    'answers 403 when a verified token lacks a required permission',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A known player with no permissions, asking to certify cards.
      const verify = verifying({ permissions: [], sub: 'auth0|player' });
      const result = await checkAuth0Token(verify, recordingLogger(), 't', {
        authRequired: true,
        permissionsRequired: ['cards:certify'],
      });

      expect(result).toStrictEqual({
        message: 'Forbidden',
        status: 403,
        success: false,
      });
    },
  );

  it(
    'answers 401 when verified claims carry no subject',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Nothing ties this token to a player, so it owns nothing.
      const verify = verifying({ permissions: [] });
      const result = await checkAuth0Token(verify, recordingLogger(), 't', {
        authRequired: true,
        permissionsRequired: [],
      });

      expect(result).toStrictEqual({
        message: 'Unauthorized',
        status: 401,
        success: false,
      });
    },
  );

  it(
    'answers 401 when Auth0 refuses the token',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // An expired token, as the SDK reports it.
      const verify = refusing(new VerifyAccessTokenError('"exp" claim failed'));
      const result = await checkAuth0Token(verify, recordingLogger(), 't', {
        authRequired: true,
        permissionsRequired: [],
      });

      expect(result).toStrictEqual({
        message: 'Unauthorized',
        status: 401,
        success: false,
      });
    },
  );

  it(
    'answers a logged 500 when verification fails some other way',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A failure the SDK did not classify as a refusal.
      const logger = recordingLogger();
      const verify = refusing(new Error('boom'));
      const result = await checkAuth0Token(verify, logger, 't', {
        authRequired: true,
        permissionsRequired: [],
      });

      expect(result).toStrictEqual({
        message: 'Failed to verify Auth0 access token',
        status: 500,
        success: false,
      });
      expect(logger.errors).toHaveLength(1);
    },
  );

  it(
    'logs why Auth0 refused a token, without the token',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The SDK reports an unreachable key set as a refusal too, so the reason
      // is the only trace an outage leaves.
      const logger = recordingLogger();
      const verify = refusing(new VerifyAccessTokenError('fetch failed'));
      await checkAuth0Token(verify, logger, 'secret-token', {
        authRequired: true,
        permissionsRequired: [],
      });

      expect(logger.warnings).toStrictEqual([
        'Auth0 refused an access token: fetch failed',
      ]);
    },
  );
});
