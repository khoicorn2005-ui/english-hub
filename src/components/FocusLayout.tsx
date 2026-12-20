import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ThemeToggleButton } from './ThemeToggleButton'

interface FocusLayoutProps {
  exitTo: string
  exitLabel?: string
  progressPercent: number
  progressLabel: string
  statusText?: string
  children: ReactNode
}

export function FocusLayout({
  exitTo,
  exitLabel = 'Thoát',
  progressPercent,
  progressLabel,
  statusText,
  children,
}: FocusLayoutProps) {
  const clampedProgress = Math.max(0, Math.min(100, Math.round(progressPercent)))

  return (
    <div className="min-h-svh bg-page text-ink">
      <a
        href="#focus-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-ink"
      >
        Chuyển đến nội dung luyện tập
      </a>

      <header className="sticky top-0 z-30 border-b border-line bg-page/95 backdrop-blur-xs">
        {/* Thin top progress bar */}
        <div
          role="progressbar"
          aria-label={progressLabel}
          aria-valuenow={clampedProgress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1 w-full bg-subtle"
        >
          <div
            className="h-full bg-accent transition-[width] duration-200 ease-out"
            style={{ width: `${clampedProgress}%` }}
          />
        </div>

        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to={exitTo}
            className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-ink-muted transition-colors duration-150 hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{exitLabel}</span>
          </Link>

          {statusText ? (
            <p className="truncate text-sm font-medium text-ink-muted tabular-nums">
              {statusText}
            </p>
          ) : null}

          <ThemeToggleButton variant="compact" />
        </div>
      </header>

      <main
        id="focus-content"
        className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 sm:py-10"
      >
        {children}
      </main>
    </div>
  )
}
