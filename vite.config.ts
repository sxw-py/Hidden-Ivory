import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const supabaseAnon = env.VITE_SUPABASE_ANON_KEY || ''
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
        name: 'supabase-preconnect-and-prefetch',
        transformIndexHtml(html) {
          if (!supabaseOrigin) return html

          const preconnectTags =
            `  <link rel="preconnect" href="${supabaseOrigin}" crossorigin />\n` +
            `  <link rel="dns-prefetch" href="${supabaseOrigin}" />\n`

          const prefetchScript = supabaseAnon
            ? `  <script>(function(){try{var u=${JSON.stringify(supabaseOrigin)},k=${JSON.stringify(supabaseAnon)},p=location.pathname,h={apikey:k,Authorization:'Bearer '+k};function preloadImg(src){if(!src)return;var l=document.createElement('link');l.rel='preload';l.as='image';l.href=src;l.fetchPriority='high';document.head.appendChild(l)}function toThumb(src){return src&&src.indexOf('/product-images/thumbs/')===-1&&/\\/storage\\/v1\\/object\\/public\\/product-images\\/[^/]+\\/[^/]+_opt\\.webp(?:\\?.*)?$/i.test(src)?src.replace('/product-images/','/product-images/thumbs/'):src}if(p==='/'||p==='/shop'||p.indexOf('/shop/')===0){window.__HI_PRODUCTS_PROMISE__=fetch(u+'/rest/v1/products?select=*&order=sort_order.asc.nullslast',{headers:h}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(rows){if(Array.isArray(rows)&&rows.length>0&&p==='/shop'){var first=rows[0]&&rows[0].images&&rows[0].images[0];if(first)preloadImg(toThumb(first))}return rows}).catch(function(){return null})}if(p==='/'||p===''){window.__HI_HERO_PROMISE__=fetch(u+'/storage/v1/object/list/product-images',{method:'POST',headers:{apikey:k,Authorization:'Bearer '+k,'Content-Type':'application/json'},body:JSON.stringify({prefix:'hero',limit:1,offset:0,sortBy:{column:'created_at',order:'desc'}})}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(d){if(Array.isArray(d)&&d.length>0&&d[0].name){var url=u+'/storage/v1/object/public/product-images/hero/'+d[0].name;preloadImg(url);return url}return null}).catch(function(){return null})}}catch(e){}})();</script>\n`
            : ''

          return html.replace('</head>', `${preconnectTags}${prefetchScript}</head>`)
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
