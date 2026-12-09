import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { startFeedbackSync } from './games/chain/feedbackSync'
import { chooseWelcomeForPage } from './welcomeMessages'

const welcome = chooseWelcomeForPage()
startFeedbackSync()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App welcome={welcome} />
  </StrictMode>,
)
