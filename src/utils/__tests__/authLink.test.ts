import type { CaptureResult } from 'posthog-js';

import { scrubAuthTokens } from '../analytics';
import { parseAuthLink } from '../authLink';

describe('parseAuthLink', () => {
  const at = (pathname: string, hash: string) => parseAuthLink({ pathname, hash });

  it('recognises a good reset link on any path', () => {
    const hash = '#access_token=a.b.c&refresh_token=r&type=recovery';
    expect(at('/reset-password', hash)).toBe('recovery');
    expect(at('/', hash)).toBe('recovery');
  });

  it('recognises an expired reset link only on the reset path', () => {
    const hash = '#error=access_denied&error_code=otp_expired';
    expect(at('/reset-password', hash)).toBe('expired');
    expect(at('/', hash)).toBeNull();
  });

  it('ignores ordinary visits and Google sign-in', () => {
    expect(at('/', '')).toBeNull();
    expect(at('/', '#access_token=a.b.c&token_type=bearer')).toBeNull();
    expect(at('/', '#type=recovery')).toBeNull();
  });
});

describe('scrubAuthTokens', () => {
  it('removes token fragments anywhere in the event and keeps the rest', () => {
    const event = {
      event: '$pageview',
      properties: {
        $current_url: 'https://x.test/reset-password#access_token=SECRET&type=recovery',
        $referrer: 'https://x.test/#section',
        nested: [{ href: 'https://x.test/#provider_token=SECRET' }],
        count: 2,
      },
      $set_once: { $initial_current_url: 'https://x.test/#a=1&refresh_token=SECRET' },
    } as unknown as CaptureResult;

    const result = scrubAuthTokens(event);
    expect(JSON.stringify(result)).not.toContain('SECRET');
    expect(result?.properties).toEqual({
      $current_url: 'https://x.test/reset-password',
      $referrer: 'https://x.test/#section',
      nested: [{ href: 'https://x.test/' }],
      count: 2,
    });
    expect(scrubAuthTokens(null)).toBeNull();
  });
});
