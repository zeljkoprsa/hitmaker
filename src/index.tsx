// src/index.tsx
import { PostHogProvider } from 'posthog-js/react';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import App from './App';
import * as serviceWorkerRegistration from './serviceWorkerRegistration';
import { scrubAuthTokens } from './utils/analytics';

const container = document.getElementById('root');
const root = createRoot(container!);

const app = (
  <BrowserRouter>
    <App />
  </BrowserRouter>
);

// Analytics only run when a real PostHog project key is set (.env.production).
// Local development has none, so it never pollutes the production data.
const posthogKey = import.meta.env.REACT_APP_POSTHOG_KEY;

root.render(
  <React.StrictMode>
    {posthogKey ? (
      <PostHogProvider
        apiKey={posthogKey}
        options={{
          api_host: import.meta.env.REACT_APP_POSTHOG_HOST || 'https://eu.i.posthog.com',
          capture_exceptions: true,
          // The privacy policy promises anonymous usage events only
          disable_session_recording: true,
          before_send: scrubAuthTokens,
          // We use no feature flags, and that request would resend the first
          // URL a visitor opened without going through before_send
          advanced_disable_flags: true,
          debug: import.meta.env.DEV,
        }}
      >
        {app}
      </PostHogProvider>
    ) : (
      app
    )}
  </React.StrictMode>
);

// Offline support, plus the in-app banner when a new version is ready
serviceWorkerRegistration.register({
  onUpdate: registration => {
    window.dispatchEvent(new CustomEvent('swUpdateAvailable', { detail: registration }));
  },
});
