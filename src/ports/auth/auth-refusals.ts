import type { ErrorSignature } from '@ports/data-error-signature-port';

/**
 * The 401 a caller gets when no verified player stands behind the request: no
 * bearer token, a token Auth0 refuses, or a token with no subject.
 *
 * One envelope for every refusal of identity, so the HTTP edge, the socket
 * upgrade and the Auth0 adapter cannot drift into different words or statuses
 * for the same answer.
 */
const unauthorized: ErrorSignature = {
  success: false,
  message: 'Unauthorized',
  status: 401,
};

/**
 * The 403 a verified player gets when the route's contract requires a
 * permission their token does not carry, such as publishing a card.
 */
const forbidden: ErrorSignature = {
  success: false,
  message: 'Forbidden',
  status: 403,
};

export { forbidden, unauthorized };
