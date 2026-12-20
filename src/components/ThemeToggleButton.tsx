import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../hooks/useTheme'

interface ThemeToggleButtonProps {
  variant?: 'compact' | 'sidebar'
}

export function ThemeToggleButton({
  variant = 'compact',
}: ThemeToggleButtonProps) {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'soft-dark'

  const nextLabel = isDark
    ? 'Chuyển sang giao diện Warm Paper'
    : 'Chuyển sang giao diện Soft Dark'

  if (variant === 'sidebar') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={nextLabel}
        aria-pressed={isDark}
        className="flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-page px-3.5 py-2.5 text-sm font-medium text-ink transition-colors duration-150 hover:border-accent/40 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          {isDark ? (
            <Moon className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          ) : (
            <Sun className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          )}
          <span className="truncate">
            {isDark ? 'Soft Dark' : 'Warm Paper'}
          </span>
        </span>
        <span className="text-xs text-ink-muted shrink-0">Đổi nền</span>
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={nextLabel}
      aria-pressed={isDark}
      className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-medium text-ink transition-colors duration-150 hover:border-accent/40 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page"
    >
      {isDark ? (
        <Moon className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
      ) : (
        <Sun className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
      )}
      <span className="hidden sm:inline">
        {isDark ? 'Soft Dark' : 'Warm Paper'}
      </span>
    </button>
  )
}
