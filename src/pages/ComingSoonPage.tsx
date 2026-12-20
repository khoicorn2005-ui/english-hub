import { ArrowRight, BookOpen, Clock, Layers } from 'lucide-react'
import { Link } from 'react-router-dom'

interface ComingSoonPageProps {
  moduleCode: string
  title: string
  description: string
  icon: 'grammar' | 'vocabulary'
}

export function ComingSoonPage({
  moduleCode,
  title,
  description,
  icon,
}: ComingSoonPageProps) {
  const Icon = icon === 'grammar' ? BookOpen : Layers

  return (
    <div className="mx-auto max-w-2xl py-8 sm:py-12">
      <div className="rounded-2xl border border-line bg-card p-8 text-center space-y-5">
        <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-subtle text-ink-muted">
          <Icon className="h-7 w-7" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1 text-xs font-medium text-ink-muted">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {moduleCode} · Sắp mở ở bước tiếp theo
          </span>
          <h1 className="text-2xl font-bold text-ink">{title}</h1>
          <p className="mx-auto max-w-lg text-base text-ink-muted">
            {description}
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/ipa"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          >
            <span>Luyện Module 0: 44 âm IPA</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            to="/"
            className="inline-flex h-11 items-center rounded-xl border border-line bg-page px-5 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          >
            Về trang Tổng quan
          </Link>
        </div>
      </div>
    </div>
  )
}
