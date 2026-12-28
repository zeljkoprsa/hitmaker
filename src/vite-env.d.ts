/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly REACT_APP_BYPASS_AUTH?: string;
  readonly REACT_APP_LOG_LEVEL?: string;
  readonly REACT_APP_POSTHOG_HOST?: string;
  readonly REACT_APP_POSTHOG_KEY?: string;
  readonly REACT_APP_SUPABASE_ANON_KEY?: string;
  readonly REACT_APP_SUPABASE_URL?: string;
}
