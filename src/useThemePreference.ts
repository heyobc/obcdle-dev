import { useEffect, useState } from 'react'

export type ThemePreference = 'light' | 'dark' | 'system'

const storageKey = 'obcdle_theme_v1'
const systemThemeQuery = '(prefers-color-scheme: light)'

function getInitialPreference(): ThemePreference {
  const preference = document.documentElement.dataset.themePreference
  return preference === 'light' || preference === 'system' ? preference : 'dark'
}

function applyTheme(theme: 'light' | 'dark') {
  const root = document.documentElement
  if (root.dataset.theme === theme) return

  // Resolve the new colors together before restoring interaction transitions.
  root.setAttribute('data-theme-changing', '')
  root.dataset.theme = theme
  void root.offsetWidth
  root.removeAttribute('data-theme-changing')
}

export function useThemePreference() {
  const [preference, setPreference] = useState(getInitialPreference)

  useEffect(() => {
    if (preference !== 'system') return

    const systemTheme = window.matchMedia(systemThemeQuery)
    const updateTheme = () => {
      applyTheme(systemTheme.matches ? 'light' : 'dark')
    }

    updateTheme()
    systemTheme.addEventListener('change', updateTheme)
    return () => systemTheme.removeEventListener('change', updateTheme)
  }, [preference])

  function changePreference(next: ThemePreference) {
    document.documentElement.dataset.themePreference = next
    applyTheme(next === 'system'
      ? (window.matchMedia(systemThemeQuery).matches ? 'light' : 'dark')
      : next)
    setPreference(next)

    try {
      window.localStorage.setItem(storageKey, next)
    } catch {
      // The selected theme still applies when storage is unavailable.
    }
  }

  return { preference, changePreference }
}
