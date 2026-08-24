import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import DesignSystem from './design-system/DesignSystem.jsx'
import './styles/styles.scss'

const pathname = window.location.pathname.replace(/\/$/, '')
const rootPage = pathname === '/design-system' ? <DesignSystem /> : <App />

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {rootPage}
  </StrictMode>,
)
