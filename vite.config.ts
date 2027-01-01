import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { precachePlugin } from './src/pwa/precachePlugin.ts'
import assets from './src/scene/assets.json' with { type: 'json' }

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'preload-terrain',
      transformIndexHtml() {
        // Match Three's anonymous fetch so the GLTF loader reuses the in-flight download.
        return [{
          tag: 'link',
          attrs: { rel: 'preload', as: 'fetch', crossorigin: 'anonymous', href: assets.floor.model },
        }]
      },
    },
    precachePlugin(),
  ],
  build: {
    rollupOptions: {
      // The service worker is a second entry, emitted as /sw.js (not hashed: the browser looks for it at a fixed address).
      input: { index: 'index.html', sw: 'src/pwa/sw.ts' },
      output: { entryFileNames: (chunk) => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js') },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'worker/**/*.test.ts', 'scripts/**/*.test.mjs'],
  },
})
