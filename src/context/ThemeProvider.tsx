import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { THEME_STORAGE_KEY, updateUserSettings } from '../db/database'
import type { ThemeMode } from '../types/settings'
import { ThemeContext } from './themeContextValue'

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'warm-paper'
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    if (stored === 'soft-dark' || stored === 'warm-paper') {
      return stored
    }
  } catch {
    // Ignore storage access errors
  }
  return 'warm-paper'
}

function applyThemeToDocument(theme: ThemeMode): void {
  const root = document.documentElement
  root.dataset.theme = theme
  root.style.colorScheme = theme === 'soft-dark' ? 'dark' : 'light'

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute('content', theme === 'soft-dark' ? '#111827' : '#FAF8F5')
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme)

  useEffect(() => {
    applyThemeToDocument(theme)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // Ignore storage access errors
    }
  }, [theme])

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next)
    void updateUserSettings({ theme: next })
  }, [])

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'warm-paper' ? 'soft-dark' : 'warm-paper'
      void updateUserSettings({ theme: next })
      return next
    })
  }, [])

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
