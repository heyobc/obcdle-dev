import { useEffect, useRef } from 'react'
import type { ThemePreference } from './useThemePreference'
import './SettingsPanel.css'

const options = [
  { value: 'light', label: 'Açık' },
  { value: 'dark', label: 'Koyu' },
  { value: 'system', label: 'Sistem' },
] as const

const themeIcons: Record<ThemePreference, string> = {
  light: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  dark: 'M20.5 14.2A8.7 8.7 0 0 1 9.8 3.5a8.8 8.8 0 1 0 10.7 10.7Z',
  system: 'M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm8 13v4m-4 0h8',
}

interface SettingsPanelProps {
  preference: ThemePreference
  onChange: (preference: ThemePreference) => void
  onClose: () => void
}

export default function SettingsPanel({ preference, onChange, onClose }: SettingsPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    dialog?.querySelector<HTMLInputElement>('input:checked')?.focus()
    return () => dialog?.close()
  }, [])

  function closePanel() {
    dialogRef.current?.close()
    onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className="settings-dialog"
      aria-labelledby="settings-title"
      onCancel={event => {
        event.preventDefault()
        closePanel()
      }}
      onClick={event => {
        if (event.target !== event.currentTarget) return

        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
          closePanel()
        }
      }}
    >
      <div className="settings-panel">
        <header>
          <h2 id="settings-title">Ayarlar</h2>
          <button type="button" className="site-button site-button-ghost settings-close" aria-label="Ayarları kapat" onClick={closePanel}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        <fieldset>
          <legend>Görünüm</legend>
          {options.map(({ value, label }) => (
            <label key={value} className="theme-option">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={themeIcons[value]} />
              </svg>
              <span>{label}</span>
              <input
                type="radio"
                name="theme"
                value={value}
                checked={preference === value}
                onChange={() => onChange(value)}
              />
            </label>
          ))}
        </fieldset>
      </div>
    </dialog>
  )
}
