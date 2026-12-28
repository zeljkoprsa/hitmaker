import type { CaptureResult } from 'posthog-js';

/** Sign-in and password-reset links put live session tokens in the URL
 *  fragment for a moment, and analytics record URLs. */
const TOKEN_FRAGMENT = /#[^\s"']*(?:access_token|refresh_token|provider_token)=[^\s"']*/g;

const scrub = (value: unknown): unknown => {
  if (typeof value === 'string') return value.replace(TOKEN_FRAGMENT, '');
  if (Array.isArray(value)) return value.map(scrub);
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrub(v)]));
  }
  return value;
};

/** PostHog `before_send` hook: strips URL fragments that carry tokens. */
export const scrubAuthTokens = (event: CaptureResult | null): CaptureResult | null =>
  event && (scrub(event) as CaptureResult);
