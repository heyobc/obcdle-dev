import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import ChainGame from './games/chain/ChainGame'
import StatisticsPanel from './games/chain/StatisticsPanel'
import type { GameMode } from './games/chain/gameSession'
import HomePage from './HomePage'
import SettingsPanel from './SettingsPanel'
import { useThemePreference } from './useThemePreference'
import type { WelcomeMessage } from './welcomeMessages'
import './App.css'
import { sekizleAvailable } from './sekizleAvailability'

declare const __OBCDLE_SEKIZLE_PAGES__: boolean
const SekizleStatistics = import.meta.env.DEV || __OBCDLE_SEKIZLE_PAGES__
  ? lazy(() => import('./games/octordle/SekizleStatistics')) : null
const OctordleGame = import.meta.env.DEV || __OBCDLE_SEKIZLE_PAGES__
  ? lazy(() => import('./games/octordle/OctordleGame')) : null

const links = [
  { href: '#/', label: 'Ana sayfa' },
  { href: '#/kelime-zinciri', label: 'Kelime Zinciri' },
  ...(sekizleAvailable ? [{ href: '#/octordle', label: 'Sekizle' } as const] : []),
] as const

function getRoute() {
  if (window.location.hash === '#/gunluk') return '#/gunluk'
  return links.find(link => link.href === window.location.hash)?.href ?? '#/'
}

export default function App({ welcome }: { welcome: WelcomeMessage }) {
  const [{ route, entry }, setNavigation] = useState(() => {
    const entry = getRoute()
    return { route: entry, entry }
  })
  const [panel, setPanel] = useState<'statistics' | 'settings' | null>(null)
  const panelOpener = useRef<HTMLButtonElement>(null)
  const { preference, changePreference } = useThemePreference()

  useEffect(() => {
    function handleNavigation() {
      const entry = getRoute()
      setNavigation({ route: entry, entry })
      setPanel(null)
    }

    window.addEventListener('hashchange', handleNavigation)
    return () => window.removeEventListener('hashchange', handleNavigation)
  }, [])

  function syncGameMode(mode: GameMode) {
    const nextRoute = mode === 'daily' ? '#/gunluk' : '#/kelime-zinciri'
    if (nextRoute === route) return

    // Keep the game mounted while the URL remembers the selected mode on reload.
    window.history.replaceState(window.history.state, '', nextRoute)
    setNavigation({ route: nextRoute, entry })
  }

  function openStatistics(opener: HTMLButtonElement) {
    panelOpener.current = opener
    setPanel('statistics')
  }

  function closePanel() {
    setPanel(null)
    panelOpener.current?.focus()
  }

  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <a className="site-logo" href="#/" aria-label="OBCDLE ana sayfa">
            obcdle<span>.</span>
          </a>

          <nav className="site-nav" aria-label="Ana menü">
            {links.map(({ href, label }) => (
              <a key={href} href={href} aria-current={(route === '#/gunluk' ? '#/kelime-zinciri' : route) === href ? 'page' : undefined}>
                {label}
              </a>
            ))}
          </nav>

          <div className="site-header-actions">
            <button
              className="site-button site-button-ghost site-statistics"
              type="button"
              aria-label="İstatistikler"
              aria-haspopup="dialog"
              title="İstatistikler"
              onClick={event => openStatistics(event.currentTarget)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 4v16h16M8 15v-3m5 3V8m5 7V5" />
              </svg>
              <span>İstatistikler</span>
            </button>
            <button
              className="site-button site-button-ghost site-settings"
              type="button"
              aria-label="Ayarlar"
              aria-haspopup="dialog"
              title="Ayarlar"
              onClick={event => {
                panelOpener.current = event.currentTarget
                setPanel('settings')
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m10 3-.6 2.2-1.4.8-2.2-.6-2 3.4 1.6 1.6v3.2l-1.6 1.6 2 3.4 2.2-.6 1.4.8.6 2.2h4l.6-2.2 1.4-.8 2.2.6 2-3.4-1.6-1.6v-3.2l1.6-1.6-2-3.4-2.2.6-1.4-.8L14 3Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {route === '#/' ? (
        <HomePage welcome={welcome} />
      ) : route === '#/octordle' && OctordleGame ? (
        <Suspense fallback={null}><OctordleGame modalOpen={panel !== null} onOpenStatistics={openStatistics} /></Suspense>
      ) : (
        <ChainGame
          key={entry}
          openDaily={entry === '#/gunluk'}
          onModeChange={syncGameMode}
          externalDialogOpen={panel !== null}
          onOpenStatistics={openStatistics}
        />
      )}

      {panel === 'statistics' && (route === '#/octordle' && SekizleStatistics
        ? <Suspense fallback={null}><SekizleStatistics onClose={closePanel} /></Suspense>
        : <StatisticsPanel onClose={closePanel} />)}
      {panel === 'settings' && (
        <SettingsPanel preference={preference} onChange={changePreference} onClose={closePanel} />
      )}
    </>
  )
}
