import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/gartenapp/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Gartenapp',
        short_name: 'Garten',
        description: 'Gartenkarte, Mischkultur und Aufgaben für deinen Garten',
        lang: 'de',
        theme_color: '#1F4D2B',
        background_color: '#F6F5EF',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/mapsneu\.wien\.gv\.at\/basemap\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'luftbild',
              expiration: { maxEntries: 3000, maxAgeSeconds: 60 * 60 * 24 * 180 }
            }
          }
        ]
      }
    })
  ]
});
