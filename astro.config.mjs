import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import svelte from '@astrojs/svelte';
import tailwindcss from '@tailwindcss/vite';
import AstroPWA from '@vite-pwa/astro';

export default defineConfig({
  site: 'https://vedakosa.com',
  integrations: [
    svelte(),
    sitemap({
      filter: (page) => !page.includes('/offline') && !page.includes('/404') && !page.includes('/500'),
      i18n: {
        defaultLocale: 'en',
        locales: {
          en: 'en',
          hi: 'hi',
        },
      },
    }),
    AstroPWA({
      registerType: 'autoUpdate',
      injectRegister: 'script',
      workbox: {
        globPatterns: ['**/*.{html,js,css,woff2,svg,png,webp,json}'],
        globIgnores: ['**/db/**', '**/*.sqlite3', '**/*.opus'],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === 'font',
            handler: 'CacheFirst',
            options: {
              cacheName: 'typography-cache',
              expiration: { maxEntries: 20, maxAgeSeconds: 31536000 }
            }
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/library/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'scripture-pages-cache',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 500, maxAgeSeconds: 5184000 }
            }
          },
          {
            urlPattern: ({ request }) => request.destination === 'audio',
            handler: 'CacheFirst',
            options: {
              cacheName: 'audio-recitations-cache',
              rangeRequests: true,
              expiration: { maxEntries: 100, maxAgeSeconds: 7776000 }
            }
          }
        ]
      },
      manifest: {
        name: 'VedaKosa – Vedic Scriptures Reader',
        short_name: 'VedaKosa',
        theme_color: '#fcfbf7',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }
        ]
      }
    })
  ],
  vite: {
    plugins: [tailwindcss()],
    worker: {
      format: 'es'
    },
    optimizeDeps: {
      exclude: ['@sqlite.org/sqlite-wasm']
    },
    server: {
      watch: {
        ignored: ['**/raw-data/**', '**/.git/**', '**/public/db/**']
      }
    }
  }
});