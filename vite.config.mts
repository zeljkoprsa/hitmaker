/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const src = (path: string) => fileURLToPath(new URL(`./src/${path}`, import.meta.url));

/**
 * Catalog, Sessions and Inbox are shelved: hidden from the menu and left out of
 * the build. Their code, saved data and database tables are kept, so setting
 * this to true brings all three back.
 */
const PRACTICE_LIBRARY = false;

export default defineConfig({
  define: { __PRACTICE_LIBRARY__: JSON.stringify(PRACTICE_LIBRARY) },
  // Only variables with this prefix reach the browser
  envPrefix: 'REACT_APP_',
  plugins: [
    react(),
    // Compiles src/service-worker.ts to /service-worker.js. The URL must stay the
    // same: installed copies of the app look there for updates.
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'service-worker.ts',
      injectRegister: false,
      manifest: false,
      injectManifest: {
        globPatterns: ['index.html', 'guide.html', 'static/**/*.{js,css,woff2}'],
      },
    }),
  ],
  resolve: {
    alias: {
      '@core': src('core'),
      '@features': src('features'),
      '@components': src('components'),
    },
  },
  server: { port: 3000 },
  build: {
    outDir: 'build',
    // Not "assets": public/assets holds the sounds and images
    assetsDir: 'static',
    target: ['es2020', 'safari14'],
    rolldownOptions: {
      input: ['index.html', 'guide.html'],
      output: {
        minify: { compress: { dropConsole: true }, mangle: true, codegen: true },
        // Libraries change rarely, so an app update doesn't download them again
        codeSplitting: { groups: [{ name: 'vendor', test: /node_modules/ }] },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
