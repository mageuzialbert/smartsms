import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Laravel backend. In development every /api and /images request is
  // proxied there, so the browser sees one origin and the Laravel session +
  // XSRF cookies just work. Open the app on 127.0.0.1 (not localhost) so the
  // same cookies also reach the classic pages on the backend's port.
  const backend = env.VITE_BACKEND_URL || 'http://127.0.0.1:8130'

  return {
    // Path the built app is served from, e.g. "/app/" while it runs beside
    // the Blade app on the same domain. Defaults to the domain root.
    base: env.VITE_BASE_PATH || '/',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      host: '127.0.0.1',
      // 5173 and 5180 are taken by other local projects on this machine.
      port: 5190,
      proxy: {
        '/api': { target: backend },
        // Profile pictures and logos stored by the Laravel app (public/images).
        '/images': { target: backend },
      },
    },
  }
})
