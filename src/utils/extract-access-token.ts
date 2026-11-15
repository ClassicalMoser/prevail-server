import { extractBearerToken } from './extract-bearer-token';

/**
 * Resolves a bearer token from Authorization, or `access_token` query for
 * browser WebSocket upgrades (which cannot set Authorization headers).
 */
const extractAccessToken = (
  headers: Readonly<Record<string, string | undefined>>,
  query: Readonly<Record<string, string | string[] | undefined>>,
): string | undefined => {
  // The header wins when present and well formed; otherwise fall back to the
  // query value a browser socket must use.
  // The header is read the same way HTTP reads it, so a token a socket sends in
  // Authorization is accepted or ignored exactly as a request's would be.
  const headerToken = extractBearerToken(headers);
  if (headerToken !== undefined) {
    return headerToken;
  }

  // Query fallback: browsers cannot set Authorization on a socket upgrade. A token
  // in a URL is easier to leak through logs than a header.
  const raw = query.access_token;
  if (typeof raw === 'string' && raw !== '') {
    return raw;
  }
  // A repeated access_token parameter: the first one is used.
  if (Array.isArray(raw)) {
    const first = raw[0];
    if (typeof first === 'string' && first !== '') {
      return first;
    }
  }

  return undefined;
};

export { extractAccessToken };
