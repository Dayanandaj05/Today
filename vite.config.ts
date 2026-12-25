import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'
import { TOOLS_CACHE } from './src/vision/cache'

const base = process.env.BASE_PATH ?? '/'
// Everything comes from this origin. The dev server needs inline scripts, so CSP is applied to builds only.
const csp = [
  "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'", "img-src 'self' blob: data:", "media-src 'self' blob:",
  "font-src 'self'", "connect-src 'self' blob: data:", "object-src 'none'", "base-uri 'none'", "form-action 'none'",
].join('; ')

export default defineConfig({
  base,
  worker: { format: 'es' },
  build: { target: 'es2022' },
  plugins: [
    react(), tailwind(),
    { name: 'csp', apply: 'build', transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' }] },
    VitePWA({
      registerType: 'prompt',
      manifest: {
        id: base, name: 'Tana', short_name: 'Tana', description: 'Your wardrobe, sorted, offline.',
        start_url: base, scope: base, display: 'standalone', background_color: '#F6F2EB', theme_color: '#F6F2EB',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-mask-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,webp}'],
        globIgnores: ['wasm/**', 'models/**', '**/*italic*'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          { urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/(models|wasm)\//.test(url.pathname), handler: 'CacheFirst', options: { cacheName: TOOLS_CACHE, matchOptions: { ignoreVary: true } } },
          { urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.endsWith('.woff2'), handler: 'CacheFirst', options: { cacheName: 'fonts', matchOptions: { ignoreVary: true } } },
        ],
      },
    }),
  ],
})
