// src/index.tsx
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import App from './App';
import * as serviceWorkerRegistration from './serviceWorkerRegistration';
import { startAnalytics } from './utils/analytics';
import { watchHomeScreenViewport } from './utils/homeScreenViewport';

// Before the first paint, so the layout doesn't jump
watchHomeScreenViewport();

const container = document.getElementById('root');
const root = createRoot(container!);

startAnalytics();

root.render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);

// Offline support, plus the in-app banner when a new version is ready
serviceWorkerRegistration.register({
  onUpdate: registration => {
    window.dispatchEvent(new CustomEvent('swUpdateAvailable', { detail: registration }));
  },
});
