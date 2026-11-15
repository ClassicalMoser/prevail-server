import {
  InvalidRequestError,
  VerifyAccessTokenError,
} from '@auth0/auth0-api-js';
import type {
  AuthRequired,
  Permission,
} from '@classicalmoser/prevail-contracts';
import { PERMISSIONS } from '@classicalmoser/prevail-contracts';
import type { AuthSuccess, ErrorSignature, LoggerPort } from '@ports';
import { forbidden, unauthorized } from '@ports';
import { handleError } from '@utils';

/**
 * Verifies an access token and answers its claims; throws when Auth0 refuses
 * it. In production this is the Auth0 `ApiClient`'s `verifyAccessToken`.
 */
type VerifyAccessToken = (token: string) => Promise<Record<string, unknown>>;

const toStringArray = (value: unknown): readonly string[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((entry): entry is string => typeof entry === 'string');
};

const knownPermissions = new Set<string>(PERMISSIONS);

const isPermission = (value: string): value is Permission =>
  knownPermissions.has(value);

const toPermissions = (
  claims: Record<string, unknown>,
): readonly Permission[] => {
  // Auth0 puts the player's granted API permissions in the `permissions` claim.
  const granted = toStringArray(claims.permissions).filter((entry) =>
    isPermission(entry),
  );
  return granted;
};

const hasPermissions = (
  granted: readonly Permission[],
  required: readonly Permission[],
): boolean => {
  // A route that names no permission only needs a verified player.
  if (required.length === 0) {
    return true;
  }

  // Every required permission must be held; holding extras does not matter.
  const grantedSet = new Set(granted);
  return required.every((permission) => grantedSet.has(permission));
};

/**
 * Check one bearer token against a route's auth requirement.
 *
 * A verification failure is 401. A token that is valid but missing a required
 * permission is 403. Empty `permissionsRequired` still means the token must
 * verify. Permissions on the token that are not in the contract list are
 * ignored.
 *
 * @param verify - Verifies the token with Auth0 and answers its claims.
 * @param logger - Where unexpected verification failures are recorded.
 * @param token - The bearer token the caller sent.
 * @param required - The route's auth requirement, from its contract.
 * @returns The verified subject, or the refusal to send.
 */
const checkAuth0Token = async (
  verify: VerifyAccessToken,
  logger: LoggerPort,
  token: string,
  required: AuthRequired,
): Promise<AuthSuccess | ErrorSignature> => {
  try {
    const claims = await verify(token);

    // The subject is the player's identity and owns their armies; a token
    // without one cannot be tied to anyone.
    if (typeof claims.sub !== 'string') {
      return unauthorized;
    }

    // 403 not 401: the player is known but the route's contract requires more.
    if (!hasPermissions(toPermissions(claims), required.permissionsRequired)) {
      return forbidden;
    }

    return { subject: claims.sub };
  } catch (error) {
    // A bad, expired or wrongly addressed token is the client's problem (401);
    // anything else is an outage on our side and is logged as 500.
    if (
      error instanceof VerifyAccessTokenError ||
      error instanceof InvalidRequestError
    ) {
      // The SDK also wraps an unreachable Auth0 (discovery or key-set fetch)
      // as a VerifyAccessTokenError, keeping only the message, so an outage
      // reaches this branch and answers 401 like a bad token. The reason is
      // logged, never the token, so an outage shows as a run of refusals
      // instead of passing silently.
      logger.warn(`Auth0 refused an access token: ${error.message}`);
      return unauthorized;
    }

    const failure = handleError({
      error,
      logger,
      context: 'verifying Auth0 access token',
      message: 'Failed to verify Auth0 access token',
      status: 500,
    });
    return failure;
  }
};

export type { VerifyAccessToken };
export { checkAuth0Token };
