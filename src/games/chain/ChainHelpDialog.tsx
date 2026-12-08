import { useEffect, useRef } from 'react'

export default function ChainHelpDialog({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  function closeHelp() {
    dialogRef.current?.close()
    onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className="chain-help-dialog"
      aria-labelledby="chain-help-title"
      onCancel={event => {
        event.preventDefault()
        closeHelp()
      }}
      onClick={event => {
        if (event.target === event.currentTarget) closeHelp()
      }}
    >
      <div className="chain-help-content">
        <header>
          <h2 id="chain-help-title">Nasıl Oynanır?</h2>
          <button type="button" className="site-button site-button-ghost" aria-label="Yardımı kapat" autoFocus onClick={closeHelp}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        <p>Her kelime bir sonrakine bağlanır. Verilen harften devam et, eksik harfleri yaz ve tahminini gönder.</p>
        <p className="chain-help-example">DENİZ → YILDIZ → TOZU → ŞEKERİ</p>
        <h3>Zorluk</h3>
        <ul>
          <li><strong>Kolay</strong> İlk harf ve kelime uzunluğu görünür. İki ipucu hakkın var, her ipucu bir harf açar.</li>
          <li><strong>Orta</strong> İlk harf ve kelime uzunluğu görünür. İpucu hakkı yok.</li>
          <li><strong>Zor</strong> Yalnızca ilk harf görünür. Kelime uzunluğu gizli ve ipucu hakkı yok.</li>
        </ul>
        <h3>Oyun modları</h3>
        <ul>
          <li><strong>Klasik</strong> Hazır bulmacalardan zincir çöz.</li>
          <li><strong>Sınırsız</strong> Yeni zincirlerle oynamaya devam et.</li>
          <li><strong>Günlük</strong> Her gün bir Orta seviye bulmaca. Yenisi gece yarısı açılır.</li>
        </ul>
        <p>Yanlış tahminler canını azaltabilir. Canların bittiğinde kalan kelimeler açılır. Zinciri tamamlayabilen alternatif cevaplar da kabul edilir.</p>
      </div>
    </dialog>
  )
}
