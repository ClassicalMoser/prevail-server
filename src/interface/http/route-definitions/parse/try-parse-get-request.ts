import type { GetRouteValidators } from '@classicalmoser/prevail-contracts';
import type { GetRouteRequest, WireRouteRequest } from '@ports';
import type { ParseResult } from './parse-result';
import { tryParseParamsQuery } from './try-parse-params-query';

/**
 * Parse a GET wire request into typed params and query.
 *
 * @param wire - Raw Fastify request fields.
 * @param validators - GET contract validators.
 * @returns Parsed GET request, or a 400 error envelope.
 */
const tryParseGetRequest = <
  TParams extends Record<string, unknown>,
  TQuery extends Record<string, unknown>,
  TReturn,
>(
  wire: WireRouteRequest,
  validators: GetRouteValidators<TParams, TQuery, TReturn>,
): ParseResult<GetRouteRequest<TParams, TQuery>> => {
  // A GET has no body to parse; params and query are checked. The headers
  // stay at the edge, where auth has already read them.
  const parsed = tryParseParamsQuery(wire, validators);
  return parsed;
};

export { tryParseGetRequest };
