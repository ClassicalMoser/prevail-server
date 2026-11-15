import { ApiClient } from '@auth0/auth0-api-js';
import type { AuthRequired } from '@classicalmoser/prevail-contracts';
import type { AuthPort, LoggerPort } from '@ports';
import type { AuthInfrastructureConfig } from '../auth-config';
import { checkAuth0Token } from './check-auth0-token';
import type { VerifyAccessToken } from './check-auth0-token';

/**
 * Auth0 access-token check for a route's auth requirement.
 *
 * A verification failure is 401. A token that is valid but missing a required
 * permission is 403. Empty `permissionsRequired` still means the token must
 * verify. Permissions on the token that are not in the contract list are
 * ignored.
 *
 * @param logger - Where unexpected verification failures are recorded.
 * @param config - Auth0 domain and audience.
 * @returns The {@link AuthPort}.
 */
const createAuth0Adapter = (
  logger: LoggerPort,
  config: AuthInfrastructureConfig,
): AuthPort => {
  const apiClient = new ApiClient({
    domain: config.domain,
    audience: config.audience,
  });
  // The one call that reaches Auth0; everything the check decides is in
  // checkAuth0Token, so it can be exercised without a tenant.
  const verify: VerifyAccessToken = async (token) => {
    const claims = await apiClient.verifyAccessToken({ accessToken: token });
    return claims;
  };

  const port: AuthPort = {
    checkToken: async (token: string, required: AuthRequired) => {
      const checked = await checkAuth0Token(verify, logger, token, required);
      return checked;
    },
  };
  return port;
};

export { createAuth0Adapter };
