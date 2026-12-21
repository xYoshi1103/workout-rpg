import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ensureDefaults } from './db/settings'
import './styles/global.css'

// Persistenten Speicher anfragen, damit der Browser die Daten nicht von selbst loescht.
void navigator.storage?.persist?.()

void ensureDefaults().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
