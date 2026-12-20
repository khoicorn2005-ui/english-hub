import { useContext } from 'react'
import {
  ThemeContext,
  type ThemeContextValue,
} from '../context/themeContextValue'

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme phải được sử dụng bên trong ThemeProvider.')
  }
  return ctx
}
