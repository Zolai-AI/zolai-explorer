import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Zolai Explorer — Studio workbench for the live Zolai Core API.
 *
 * `base: '/'` serves the SPA from its own host, https://studio.zolai.space/,
 * where nginx owns `root /var/www/zolai-studio` and falls back to /index.html.
 * The bundle is therefore cross-origin from the API, so production builds pin
 * an absolute `VITE_API_BASE` (see `.env.production`).
 *
 * Dev requests for `/api/*` and `/health` are proxied to the API host, so the
 * relative default in `src/lib/api.ts` keeps local dev same-origin.
 */
const UPSTREAM = process.env.ZOLAI_UPSTREAM ?? 'https://api.zolai.space'

export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    // shadcn/ui resolves every component through the `@/` alias (components.json).
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return
          if (/[\\/]node_modules[\\/](recharts|d3-|victory-|internmap|delaunator|robust-predicates)[\\/]/.test(id)) {
            return 'charts'
          }
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(id)) {
            return 'react'
          }
          if (/[\\/]node_modules[\\/]@tanstack[\\/]/.test(id)) return 'tanstack'
          if (/[\\/]node_modules[\\/](@radix-ui|radix-ui|cmdk)[\\/]/.test(id)) return 'radix'
          if (/[\\/]node_modules[\\/](zod|@hookform|react-hook-form)[\\/]/.test(id)) return 'forms'
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: UPSTREAM, changeOrigin: true, secure: true },
      '/health': { target: UPSTREAM, changeOrigin: true, secure: true },
    },
    // SPA fallback: serve index.html for client-side routes so refreshing
    // pages like /tts doesn't 404 in the Vite dev server.
    configureServer: (server) => {
      server.middlewares.use((req, res, next) => {
        // Skip API proxy paths — let the proxy handle them.
        if (req.url?.startsWith('/api') || req.url?.startsWith('/health')) {
          return next()
        }
        // Skip static asset requests (files with extensions).
        if (req.url?.includes('.')) {
          return next()
        }
        // Everything else is a client-side route: serve index.html.
        res.statusCode = 200
        res.setHeader('Content-Type', 'text/html')
        res.end(fs.readFileSync(
          path.resolve(import.meta.dirname, './index.html')
        ))
      })
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
})
