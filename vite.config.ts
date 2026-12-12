import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

// GitHub Pages serves the app from https://migueraoui.github.io/PawStudy/ (default);
// Firebase Hosting serves it from the domain root: build with PAWSTUDY_BASE=/
const BASE = process.env.PAWSTUDY_BASE ?? '/PawStudy/';

export default defineConfig({
  base: BASE,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    // the commit deployed, to tell from Réglages whether a phone has the latest build
    __APP_BUILD__: JSON.stringify((process.env.GITHUB_SHA ?? 'dev').slice(0, 7)),
  },
  plugins: [
    react(),
    VitePWA({
      // Show a « Nouvelle version » prompt instead of swapping code under the user mid-session.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'favicon.ico', 'icons/apple-touch-icon.png'],
      manifest: {
        id: BASE,
        name: 'PawStudy',
        short_name: 'PawStudy',
        description: 'Flashcards de médecine avec répétition espacée (FSRS) et Dr. Paw.',
        lang: 'fr',
        dir: 'ltr',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0f0b0c',
        theme_color: '#0f0b0c',
        categories: ['education', 'medical'],
        icons: [
          { src: 'icons/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/pwa-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,json}'],
        globIgnores: ['**/.well-known/**', 'push-sw.js'],
        // daily revision reminder: shows the notification and opens the app on tap
        importScripts: ['push-sw.js'],
        navigateFallback: `${BASE}index.html`,
        // Firebase Hosting's reserved /__/ URLs (Google sign-in handler) and the
        // Android app's Digital Asset Links file must reach the network
        navigateFallbackDenylist: [/^\/__\//, /^\/\.well-known\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
