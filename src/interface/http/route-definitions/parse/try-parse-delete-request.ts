import type { DeleteRouteValidators } from '@classicalmoser/prevail-contracts';
import type { GetRouteRequest, WireRouteRequest } from '@ports';
import type { ParseResult } from './parse-result';
import { tryParseParamsQuery } from './try-parse-params-query';

/**
 * Parse a DELETE wire request into typed params and query.
 *
 * @param wire - Raw Fastify request fields.
 * @param validators - DELETE contract validators.
 * @returns Parsed request shaped like GET (no body), or a 400 error.
 */
const tryParseDeleteRequest = <
  TParams extends Record<string, unknown>,
  TQuery extends Record<string, unknown>,
>(
  wire: WireRouteRequest,
  validators: DeleteRouteValidators<TParams, TQuery>,
): ParseResult<GetRouteRequest<TParams, TQuery>> => {
  // A DELETE has no body to parse; params and query are checked. The headers
  // stay at the edge, where auth has already read them.
  const parsed = tryParseParamsQuery(wire, validators);
  return parsed;
};

export { tryParseDeleteRequest };
