import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import './index.css'
import './desktop.css'
import './modelo.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    {/* Métricas anónimas de visitas (Vercel Web Analytics, sin cookies) */}
    <Analytics />
  </StrictMode>,
)

// PWA: cachea la app después de la primera visita para poder usarla sin internet.
// En desarrollo no se registra para no interferir con el HMR de Vite.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('[PWA] No se pudo registrar el service worker.', error)
    })
  })
}
