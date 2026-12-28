import { createClient } from '@supabase/supabase-js';

import { parseAuthLink } from '../utils/authLink';

const supabaseUrl = import.meta.env.REACT_APP_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.REACT_APP_SUPABASE_ANON_KEY || '';

/** False when the Supabase settings are missing (e.g. a fresh clone without
 *  .env.local). The app then runs signed out, on local storage only. */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

if (!isSupabaseConfigured) {
  console.warn(
    'REACT_APP_SUPABASE_URL or REACT_APP_SUPABASE_ANON_KEY is missing. ' +
      'Sign-in and sync are disabled. See .env.example.'
  );
}

/** Read before createClient, which consumes and clears the URL fragment. */
export const initialAuthLink = parseAuthLink(window.location);

// createClient throws on an empty URL, which would take the whole app down
// at import time, so fall back to an address that never resolves.
export const supabase = createClient(
  supabaseUrl || 'https://not-configured.invalid',
  supabaseAnonKey || 'not-configured'
);
