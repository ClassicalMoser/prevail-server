/**
 * The browser origins allowed to call this server when none are configured:
 * the desktop app's dev server, and the production web app.
 */
const DEFAULT_CLIENT_ORIGINS =
  'http://localhost:1420,http://127.0.0.1:1420,https://app.prevailgame.com';

/**
 * The default in production: the web app alone. Port 1420 is the desktop
 * app's dev server, and in production any page on a visitor's own machine
 * could claim that origin.
 */
const PRODUCTION_CLIENT_ORIGINS = 'https://app.prevailgame.com';

/**
 * Read the CORS origin allowlist from a comma-separated setting.
 *
 * @param raw - The `CLIENT_ORIGINS` value, if set.
 * @param nodeEnv - The `NODE_ENV` value; `production` drops the dev origins
 *   from the default.
 * @returns One trimmed origin per entry, blanks dropped. Defaults when unset.
 */
const readClientOrigins = (
  raw: string | undefined,
  nodeEnv?: string,
): string[] => {
  // An explicit setting always wins; only the fallback depends on the stage.
  const fallback =
    nodeEnv === 'production'
      ? PRODUCTION_CLIENT_ORIGINS
      : DEFAULT_CLIENT_ORIGINS;
  // Entries are trimmed and blanks dropped, so a stray comma never becomes an
  // empty origin.
  const origins = (raw ?? fallback)
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
  return origins;
};

export { readClientOrigins };
