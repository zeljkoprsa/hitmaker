/** What an emailed auth link brought us back with, read from the URL. */
export type AuthLink = 'recovery' | 'expired' | null;

/**
 * Supabase returns from a password-reset email with the result in the URL
 * fragment: `type=recovery` plus a session when the link is good, or `error`
 * when it has expired or was already used.
 */
export const parseAuthLink = ({ pathname, hash }: { pathname: string; hash: string }): AuthLink => {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (params.get('type') === 'recovery' && params.has('access_token')) return 'recovery';
  // Other emailed links fail with the same error, so only treat it as a
  // failed reset on the reset path.
  if (pathname === '/reset-password' && params.has('error')) return 'expired';
  return null;
};
