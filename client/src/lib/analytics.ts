/**
 * Env-gated analytics (Umami-style script). Deliberately OFF by default:
 * nothing loads unless BOTH build-time vars are set to real values:
 *   VITE_ANALYTICS_ENDPOINT  https URL of the analytics script
 *   VITE_ANALYTICS_WEBSITE_ID  site id issued by the provider
 * The production CSP is `script-src 'self'`, so the server must also be
 * told the origin via ANALYTICS_ORIGIN (see server/_core/security.ts) or
 * the browser will block the script. No placeholder URL is ever shipped.
 */
export function analyticsConfig(env: {
  VITE_ANALYTICS_ENDPOINT?: string;
  VITE_ANALYTICS_WEBSITE_ID?: string;
}): { endpoint: string; websiteId: string } | null {
  const endpoint = env.VITE_ANALYTICS_ENDPOINT?.trim();
  const websiteId = env.VITE_ANALYTICS_WEBSITE_ID?.trim();
  if (!endpoint || !websiteId) return null;
  try {
    if (new URL(endpoint).protocol !== "https:") return null;
  } catch {
    return null;
  }
  return { endpoint, websiteId };
}

export function loadAnalytics() {
  const config = analyticsConfig(import.meta.env as Record<string, string | undefined>);
  if (!config || typeof document === "undefined") return;
  const script = document.createElement("script");
  script.src = config.endpoint;
  script.defer = true;
  script.dataset.websiteId = config.websiteId;
  document.head.appendChild(script);
}
