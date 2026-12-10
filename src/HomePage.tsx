import { useEffect } from 'react'
import { sekizleAvailable } from './sekizleAvailability'
import { rememberWelcomeMessage, type WelcomeMessage } from './welcomeMessages'

export default function HomePage({ welcome }: { welcome: WelcomeMessage }) {
  useEffect(() => {
    rememberWelcomeMessage(welcome)
  }, [welcome])

  return (
    <main className="home-page">
      <section className="home-hero" aria-labelledby="home-title">
        {welcome.kind === 'easter-egg' ? (
          <h1 id="home-title" className="welcome-easter-egg">
            {welcome.lines[0]}<br />
            <span>{welcome.lines[1]}</span>
          </h1>
        ) : (
          <h1 id="home-title" className="welcome-message">{welcome.text}</h1>
        )}
      </section>

      <section className="game-catalog" aria-label="Oyunlar">
        <article className="catalog-card catalog-featured">
          <div className="catalog-copy">
            <div className="catalog-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m10 13 4-4m-6 2-2 2a3.5 3.5 0 0 0 5 5l2-2m-2-8 2-2a3.5 3.5 0 0 1 5 5l-2 2" />
              </svg>
            </div>
            <h2>Kelime Zinciri</h2>
            <p>Her kelime bir sonrakine bağlanır. İpuçlarını takip et ve zinciri tamamla.</p>
            <a className="site-button site-button-primary" href="#/kelime-zinciri">
              Oynamaya Başla <span aria-hidden="true">→</span>
            </a>
          </div>

          <div className="chain-preview" aria-hidden="true">
            {['DENİZ', 'YILDIZ', 'TOZU'].map(word => (
              <div className="preview-row" key={word}>
                {[...word].map((letter, index) => <span key={index}>{letter}</span>)}
              </div>
            ))}
          </div>
        </article>

        <article className="catalog-card catalog-daily">
          <div className="catalog-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="4" y="6" width="16" height="14" rx="2" />
              <path d="M8 4v4m8-4v4M4 11h16m-12 4h2m4 0h2" />
            </svg>
          </div>
          <h2>Günlük Kelime Zinciri</h2>
          <p>Her gün yeni bir meydan okuma.</p>
          <a className="site-button site-button-secondary" href="#/gunluk">
            Günlük Bulmacayı Aç <span aria-hidden="true">→</span>
          </a>
        </article>

        <article className="catalog-card catalog-upcoming">
          <div className="catalog-card-top">
            <div className="catalog-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <rect x="4" y="4" width="6" height="6" rx="1" />
                <rect x="14" y="4" width="6" height="6" rx="1" />
                <rect x="4" y="14" width="6" height="6" rx="1" />
                <rect x="14" y="14" width="6" height="6" rx="1" />
              </svg>
            </div>
            {!sekizleAvailable && <span className="catalog-status">Yakında</span>}
          </div>
          <h2>Sekizle</h2>
          <p>Sekiz kelime, tek mücadele.</p>
          {sekizleAvailable && (
            <a className="site-button site-button-secondary" href="#/octordle">Oynamaya Başla <span aria-hidden="true">→</span></a>
          )}
        </article>
      </section>
    </main>
  )
}
