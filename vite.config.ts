import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  let supabaseOrigin = ''
  if (env.VITE_SUPABASE_URL) {
    try {
      supabaseOrigin = new URL(env.VITE_SUPABASE_URL).origin
    } catch {
      supabaseOrigin = ''
    }
  }

  return {
    plugins: [
      react(),
      {
        name: 'supabase-preconnect',
        transformIndexHtml(html) {
          if (!supabaseOrigin) return html
          const tag = `  <link rel="preconnect" href="${supabaseOrigin}" crossorigin />\n  <link rel="dns-prefetch" href="${supabaseOrigin}" />\n`
          return html.replace('</head>', `${tag}</head>`)
        },
      },
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'react-vendor': ['react', 'react-dom', 'react-router-dom'],
            'supabase': ['@supabase/supabase-js'],
          },
        },
      },
    },
  }
})
