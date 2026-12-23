function parseTrustProxyHops(value: string | undefined): number {
  const parsed = Number.parseInt(value ?? "0", 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(parsed, 10);
}

export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  /**
   * Number of trusted reverse-proxy hops in front of this server.
   * Default 0: X-Forwarded-For is ignored entirely and the socket IP is
   * used for rate limiting. Set TRUST_PROXY=1 only when exactly one
   * trusted proxy (which appends to XFF) sits in front of the app.
   */
  trustProxyHops: parseTrustProxyHops(process.env.TRUST_PROXY),
  /**
   * Manus preview mirrors the session token into sessionStorage and the
   * client forwards it as a Bearer token when iframe cookies are blocked.
   * That mirror is a token-theft risk, so Bearer auth is OFF unless this
   * is explicitly enabled (pair with VITE_ALLOW_SESSION_STORAGE_TOKEN_MIRROR
   * on the client build). Never enable in production.
   */
  allowSessionStorageTokenMirror:
    process.env.ALLOW_SESSION_STORAGE_TOKEN_MIRROR === "true",
  /**
   * Origin (https://host) of the optional analytics script. Empty = no
   * analytics in the CSP. Pair with the client's VITE_ANALYTICS_* build vars.
   */
  analyticsOrigin: process.env.ANALYTICS_ORIGIN ?? "",
  /** Public base URL for payment callbacks (Paystack return URL). */
  appBaseUrl: process.env.APP_BASE_URL ?? "http://localhost:3000",
};

export const MIN_JWT_SECRET_LENGTH = 32;

/**
 * JWT_SECRET is required, with a minimum length, in EVERY environment.
 * Signing/verifying with an empty or weak secret would let anyone forge a
 * session (including an admin session) for a known openId.
 */
export function assertJwtSecret() {
  if (!ENV.cookieSecret || ENV.cookieSecret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET is required and must be at least ${MIN_JWT_SECRET_LENGTH} characters in every environment`
    );
  }
}

export function validateRuntimeConfig() {
  assertJwtSecret();
  const required = [
    ["DATABASE_URL", ENV.databaseUrl],
    ["OAUTH_SERVER_URL", ENV.oAuthServerUrl],
    ["VITE_APP_ID", ENV.appId],
  ] as const;
  const missing = required.filter(([, value]) => !value).map(([name]) => name);
  if (!missing.length) return;
  const message = `Missing runtime configuration: ${missing.join(", ")}`;
  if (ENV.isProduction) throw new Error(message);
  console.warn(`[Config] Development mode: ${message}`);
}
