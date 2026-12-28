/// <reference types="vite/client" />

/** Whether Catalog, Sessions and Inbox are available. Set in vite.config.mts. */
declare const __PRACTICE_LIBRARY__: boolean;

interface ImportMetaEnv {
  readonly REACT_APP_BYPASS_AUTH?: string;
  readonly REACT_APP_LOG_LEVEL?: string;
  readonly REACT_APP_POSTHOG_HOST?: string;
  readonly REACT_APP_POSTHOG_KEY?: string;
  readonly REACT_APP_SUPABASE_ANON_KEY?: string;
  readonly REACT_APP_SUPABASE_URL?: string;
}
