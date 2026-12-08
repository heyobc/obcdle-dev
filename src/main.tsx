import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { chooseWelcomeForPage } from './welcomeMessages'

const welcome = chooseWelcomeForPage()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App welcome={welcome} />
  </StrictMode>,
)
