import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { prefetchProducts } from './lib/useProducts'
import { prefetchHeroImage } from './lib/heroImage'

// Start data fetches immediately in parallel with React boot
const path = window.location.pathname
if (path === '/' || path === '/shop' || path.startsWith('/shop/')) {
  void prefetchProducts().catch(() => {})
}
if (path === '/' || path === '') {
  void prefetchHeroImage()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
