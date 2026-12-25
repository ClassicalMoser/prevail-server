/**
 * Whether the server sits behind a proxy whose forwarded client address it
 * should believe.
 *
 * Behind a load balancer the socket peer is always the balancer, so the
 * per-address rate limit would count every player as one client. Trusting
 * `X-Forwarded-For` is only safe when a proxy we run sets it, so it is off
 * unless a deployment turns it on.
 *
 * @param env - The process environment.
 * @returns `true` when `TRUST_PROXY` is "true"; `false` when unset or "false".
 */
const readTrustProxy = (
  env: Readonly<Record<string, string | undefined>>,
): boolean => {
  const raw = env.TRUST_PROXY;
  if (raw === undefined || raw === 'false') {
    return false;
  }
  // Anything but the two spellings is a typo in deployment, named at startup.
  if (raw !== 'true') {
    throw new Error('TRUST_PROXY must be "true" or "false"');
  }
  return true;
};

export { readTrustProxy };
