import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const PAPER = '#F6F2E9';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // A plain registration script, without the plugin's virtual module, so an
      // update never reloads a page someone is typing in. The new version takes
      // over in the background and is used on the next visit.
      injectRegister: 'script-defer',
      manifest: {
        id: '/',
        name: 'Pet Booklet',
        short_name: 'Pet Booklet',
        description:
          "Vaccines, medications and weight records for your pets, kept on this device.",
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: PAPER,
        background_color: PAPER,
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallback: '/index.html',
        // Manifest icons are added by the plugin. Fonts are limited to the
        // Latin and Latin Extended subsets that names are written in.
        globPatterns: [
          '**/*.{js,css,html}',
          'assets/*latin*.woff2',
          'mascot/**/*.{png,gif,json}',
          'icons/{apple-touch-icon,favicon-32}.png',
          'favicon.ico',
        ],
      },
    }),
  ],
});
