/** `Cache-Control` for a response that shared caches must not store. */
export const NO_SHARED_CACHE_CONTROL = "private, no-store";

/**
 * `Cache-Control` for a 308 whose target depends only on the URL (never on
 * headers or cookies). The Cloudflare Workers Cache keeps it for a year, so
 * repeat requests do not invoke the Worker; that cache resets on every
 * deploy. Its cache key includes the query string, which the redirect keeps.
 * Browsers keep the redirect for a day.
 */
export const PERMANENT_REDIRECT_CACHE_CONTROL =
  "public, max-age=86400, s-maxage=31536000";
