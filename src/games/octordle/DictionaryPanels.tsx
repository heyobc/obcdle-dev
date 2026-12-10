import { useRef, useState } from 'react'
import { localDictionary } from './localDictionary'
import { formatWordReport, saveWordReport } from './wordReports'
import { centralWordReportsEnabled, sendWordReport } from '../../lib/wordReporting'

export function DictionarySources({ roundVersion }: { roundVersion: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  if (!localDictionary) return null
  const { attributionBase, version } = localDictionary
  return <>
    <button type="button" className="site-button site-button-ghost" aria-haspopup="dialog"
      onClick={() => dialog.current?.showModal()}>Sözlük ve Kaynaklar</button>
    <dialog className="octordle-help octordle-dictionary" ref={dialog} aria-labelledby="sekizle-source-title"
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}>
      <div>
        <h2 id="sekizle-source-title">Sözlük ve Kaynaklar</h2>
        <p>Yerel sözlük <strong>{version}</strong></p>
        {roundVersion !== version && <p>Bu oyun <strong>{roundVersion}</strong> sözlüğüyle devam ediyor.</p>}
        <h3>UD Turkish BOUN</h3>
        <p>Boğaziçi Üniversitesi TABILAB, Türkçe Ulusal Derlem metinlerini etiketledi.
          Sabit kaynak sürümü <code>09521f40</code>.</p>
        <ul>
          <li><a href="https://github.com/UniversalDependencies/UD_Turkish-BOUN/tree/09521f40c90904df85524b8e0b43afba6e4c7823">BOUN kaynak sürümü</a></li>
          <li><a href={`${attributionBase}ud-boun/ATTRIBUTION.md`}>BOUN katkı sahipleri ve atıflar</a></li>
          <li><a href={`${attributionBase}ud-boun/LICENSE.txt`}>BOUN lisans belgesi</a></li>
        </ul>
        <h3>Türkçe Wikisözlük</h3>
        <p>2 Ekim 2026 dökümündeki Türkçe madde ve çekim kayıtları, Kaikki/Wiktextract tarafından
          3 Kasım 2026 tarihinde çıkarıldı. Katkı sahiplerine madde sayfalarındaki Geçmişi gör bağlantısıyla ulaşılabilir.</p>
        <ul>
          <li><a href="https://tr.wiktionary.org/">Türkçe Wikisözlük</a> · <a href="https://kaikki.org/trwiktionary/rawdata.html">Kaikki kaynak kaydı</a></li>
          <li><a href={`${attributionBase}tr-wiktionary/PAGE_ATTRIBUTION.tsv`}>Kelime bazında madde ve kök atıfları</a></li>
          <li><a href={`${attributionBase}tr-wiktionary/ATTRIBUTION.md`}>Wikisözlük atıf bildirimi</a> · <a href={`${attributionBase}tr-wiktionary/LICENSE.txt`}>Wikisözlük lisans metni</a></li>
        </ul>
        <p>OBCDLE yazımları normalleştirdi, madde başlarını ve çekimleri ayırdı, beş harfli listeleri seçti.
          RC4’te cevap adayları kaynak kayıtları ve AI ön incelemesiyle yeniden değerlendirildi.</p>
        <p>Sözlük verisi <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> koşullarıyla uyarlanmıştır.
          Yeniden dağıtımda kaynak, katkı ve değişiklik bildirimleri korunur. Uyarlamalar aynı veya izin verilen uyumlu lisansla paylaşılır.
          Oyun kodunun lisansı ayrı değerlendirilir.</p>
        <p><a href={`${attributionBase}manifest.json`}>RC4 sürüm ve kaynak manifestosu</a></p>
        <button type="button" className="site-button site-button-secondary" onClick={() => dialog.current?.close()}>Kapat</button>
      </div>
    </dialog>
  </>
}

export function WordReportButton({ word, version }: { word: string; version: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [saved, setSaved] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const [delivery, setDelivery] = useState<'idle' | 'sending' | 'sent' | 'failed' | 'limited'>('idle')
  const text = formatWordReport({ word, dictionaryVersion: version, game: 'Sekizle' })
  return <>
    <button type="button" className="site-button site-button-ghost" aria-haspopup="dialog" onClick={() => {
      setSaved(saveWordReport(word, version) !== null)
      setCopyStatus('')
      dialog.current?.showModal()
    }}>Kelimeyi Bildir</button>
    <dialog className="octordle-help octordle-dictionary" ref={dialog} aria-labelledby="sekizle-report-title"
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}>
      <div>
        <h2 id="sekizle-report-title">Kelime bildirimi</h2>
        <p>{saved ? 'Bildirim bu cihazda kaydedildi. Paylaşmak için metni kopyalayabilirsin.'
          : 'Bildirim bu cihazda kaydedilemedi. Metni kopyalayabilirsin.'}</p>
        <textarea aria-label="Bildirim metni" readOnly rows={4} value={text} onFocus={event => event.currentTarget.select()} />
        <div className="octordle-report-actions">
          {centralWordReportsEnabled && <button type="button" className="site-button site-button-primary"
            disabled={delivery === 'sending' || delivery === 'sent'} onClick={async () => {
              setDelivery('sending')
              setDelivery(await sendWordReport({ word, game: 'sekizle', dictionaryVersion: version }))
            }}>{delivery === 'sending' ? 'Gönderiliyor…' : delivery === 'failed' || delivery === 'limited'
                ? 'Tekrar Gönder' : 'İncelemeye Gönder'}</button>}
          <button type="button" className="site-button site-button-secondary" onClick={async () => {
            try {
              await navigator.clipboard.writeText(text)
              setCopyStatus('Bildirim kopyalandı.')
            } catch {
              dialog.current?.querySelector('textarea')?.focus()
              setCopyStatus('Seçili metni elle kopyalayabilirsin.')
            }
          }}>Kopyala</button>
          <button type="button" className="site-button site-button-ghost" onClick={() => dialog.current?.close()}>Kapat</button>
        </div>
        <p role="status">{copyStatus}</p>
        <p role="status">{delivery === 'sent' ? 'Bildirim incelemeye gönderildi.'
          : delivery === 'limited' ? 'Gönderim sınırına ulaşıldı. Daha sonra yeniden deneyebilirsin.'
            : delivery === 'failed' ? 'Bildirim gönderilemedi. Metni kopyalayabilir veya yeniden deneyebilirsin.' : ''}</p>
      </div>
    </dialog>
  </>
}
