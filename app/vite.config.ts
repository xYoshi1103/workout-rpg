import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

// base './' damit die App auch unter GitHub Pages (Unterpfad) laeuft.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Workout RPG',
        short_name: 'Workout RPG',
        description: '10-Wochen-Programm mit eigener Mine',
        lang: 'de',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0B0D1A',
        theme_color: '#0B0D1A',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
        // Freistellung der Fotos: groß, darum erst beim ersten Gebrauch laden, danach auch ohne Netz da
        runtimeCaching: [{
          urlPattern: /\.(tflite|wasm)$/,
          handler: 'CacheFirst',
          options: { cacheName: 'freistellen', expiration: { maxEntries: 4 }, cacheableResponse: { statuses: [200] } },
        }],
      },
    }),
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
