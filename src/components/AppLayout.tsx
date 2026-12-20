import {
  AudioLines,
  BookOpen,
  BookOpenText,
  Compass,
  Headphones,
  Layers,
  LayoutDashboard,
  Menu,
  Settings,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { TOTAL_GRAMMAR_COUNT } from '../data/grammarLoader'
import { TOTAL_IPA_COUNT } from '../data/ipaLoader'
import { TOTAL_LISTENING_COUNT } from '../data/listeningLoader'
import { TOTAL_READING_COUNT } from '../data/readingLoader'
import { TOTAL_VOCAB_COUNT, VOCAB_CARDS } from '../data/vocabLoader'
import { db } from '../db/database'
import { useLiveQuery } from '../hooks/useLiveQuery'
import type { SrsReviewState } from '../types/vocab'
import { getCardDisplayBucket } from '../utils/srs'
import { ThemeToggleButton } from './ThemeToggleButton'

interface NavItemConfig {
  to: string
  label: string
  icon: typeof LayoutDashboard
  badge?: string
  badgeTitle?: string
  badgeTone?: 'default' | 'attention'
  end?: boolean
}

function SidebarNav({ items }: { items: readonly NavItemConfig[] }) {
  return (
    <nav aria-label="Điều hướng chính" className="flex flex-col gap-1">
      {items.map((item) => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              [
                'group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card',
                isActive
                  ? 'bg-accent-soft text-accent'
                  : 'text-ink-muted hover:bg-subtle hover:text-ink',
              ].join(' ')
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-2.5 shrink-0">
                  <Icon
                    className={[
                      'h-4 w-4 shrink-0',
                      isActive
                        ? 'text-accent'
                        : 'text-ink-muted group-hover:text-ink',
                    ].join(' ')}
                    aria-hidden="true"
                  />
                  <span className="whitespace-nowrap">{item.label}</span>
                </span>
                {item.badge ? (
                  <span
                    title={item.badgeTitle}
                    className={[
                      'shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
                      item.badgeTone === 'attention'
                        ? 'bg-wrong-bg text-wrong'
                        : isActive
                          ? 'bg-card text-accent'
                          : 'bg-subtle text-ink-muted',
                    ].join(' ')}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </>
            )}
          </NavLink>
        )
      })}
    </nav>
  )
}

export function AppLayout({ children }: { children: ReactNode }) {
  const [openedPath, setOpenedPath] = useState<string | null>(null)
  const location = useLocation()
  const mobileMenuOpen = openedPath === location.pathname

  const masteredIpaCount = useLiveQuery(
    () => db.ipaProgress.filter((item) => item.mastered).count(),
    [],
    0,
  )

  const completedGrammarCount = useLiveQuery(
    () => db.grammarProgress.filter((item) => item.completed).count(),
    [],
    0,
  )

  const completedReadingCount = useLiveQuery(
    () => db.readingProgress.filter((item) => item.completed).count(),
    [],
    0,
  )

  const completedListeningCount = useLiveQuery(
    () => db.listeningProgress.filter((item) => item.completed).count(),
    [],
    0,
  )

  const vocabSnapshot = useLiveQuery(
    async () => {
      const [items, savedRecords] = await Promise.all([
        db.srsStates.toArray(),
        db.savedVocab.toArray(),
      ])
      return {
        items,
        savedIds: savedRecords.map((item) => item.id),
        nowMs: Date.now(),
      }
    },
    [],
    { items: [] as SrsReviewState[], savedIds: [] as string[], nowMs: 0 },
  )

  const { dueVocabCount, rememberedVocabCount, totalVocabCount } = useMemo(() => {
    const stateMap = new Map<string, SrsReviewState>()
    for (const record of vocabSnapshot.items) {
      stateMap.set(record.cardId, record)
    }
    let due = 0
    let remembered = 0
    const allCardIds = [
      ...VOCAB_CARDS.map((card) => card.id),
      ...vocabSnapshot.savedIds,
    ]
    for (const cardId of allCardIds) {
      const bucket = getCardDisplayBucket(
        stateMap.get(cardId),
        vocabSnapshot.nowMs,
      )
      if (bucket === 'due') due += 1
      else if (bucket === 'remembered') remembered += 1
    }
    return {
      dueVocabCount: due,
      rememberedVocabCount: remembered,
      totalVocabCount: TOTAL_VOCAB_COUNT + vocabSnapshot.savedIds.length,
    }
  }, [vocabSnapshot])

  useEffect(() => {
    if (!mobileMenuOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenedPath(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileMenuOpen])

  const navItems = useMemo<NavItemConfig[]>(
    () => [
      {
        to: '/',
        label: 'Tổng quan',
        icon: LayoutDashboard,
        end: true,
      },
      {
        to: '/ipa',
        label: '44 âm IPA',
        icon: AudioLines,
        badge: `${masteredIpaCount}/${TOTAL_IPA_COUNT}`,
        badgeTitle: `Đã nắm ${masteredIpaCount} trên ${TOTAL_IPA_COUNT} âm IPA`,
      },
      {
        to: '/grammar',
        label: 'Ngữ pháp',
        icon: BookOpen,
        badge: `${completedGrammarCount}/${TOTAL_GRAMMAR_COUNT}`,
        badgeTitle: `Đã hoàn thành ${completedGrammarCount} trên ${TOTAL_GRAMMAR_COUNT} bài ngữ pháp`,
      },
      {
        to: '/vocabulary',
        label: 'Từ vựng',
        icon: Layers,
        badge:
          dueVocabCount > 0
            ? `Ôn ${dueVocabCount}`
            : `${rememberedVocabCount}/${totalVocabCount}`,
        badgeTitle:
          dueVocabCount > 0
            ? `${dueVocabCount} từ cần ôn hôm nay`
            : `Đã nhớ ${rememberedVocabCount} trên ${totalVocabCount} từ`,
        badgeTone: dueVocabCount > 0 ? 'attention' : 'default',
      },
      {
        to: '/reading',
        label: 'Đọc hiểu',
        icon: BookOpenText,
        badge: `${completedReadingCount}/${TOTAL_READING_COUNT}`,
        badgeTitle: `Đã hoàn thành ${completedReadingCount} trên ${TOTAL_READING_COUNT} bài đọc hiểu`,
      },
      {
        to: '/listening',
        label: 'Luyện nghe',
        icon: Headphones,
        badge: `${completedListeningCount}/${TOTAL_LISTENING_COUNT}`,
        badgeTitle: `Đã hoàn thành ${completedListeningCount} trên ${TOTAL_LISTENING_COUNT} bài luyện nghe`,
      },
      {
        to: '/settings',
        label: 'Cài đặt',
        icon: Settings,
      },
    ],
    [
      masteredIpaCount,
      completedGrammarCount,
      dueVocabCount,
      rememberedVocabCount,
      totalVocabCount,
      completedReadingCount,
      completedListeningCount,
    ],
  )

  return (
    <div className="min-h-svh bg-page text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-ink"
      >
        Chuyển đến nội dung chính
      </a>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-card/95 px-4 backdrop-blur-xs lg:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setOpenedPath(location.pathname)}
            aria-label="Mở menu điều hướng"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-sidebar"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-page text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <Link
            to="/"
            translate="no"
            className="flex items-center gap-2 text-base font-semibold text-ink truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg"
          >
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="truncate">English Hub</span>
          </Link>
        </div>

        <ThemeToggleButton variant="compact" />
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu điều hướng">
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-[1px]"
            onClick={() => setOpenedPath(null)}
            aria-hidden="true"
          />
          <aside
            id="mobile-sidebar"
            className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col justify-between border-r border-line bg-card p-5 overscroll-contain"
          >
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-2">
                <Link
                  to="/"
                  translate="no"
                  className="flex items-center gap-2.5 text-base font-semibold text-ink"
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Compass className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span>English Hub</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setOpenedPath(null)}
                  aria-label="Đóng menu điều hướng"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-ink-muted hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <SidebarNav items={navItems} />
            </div>
            <div className="border-t border-line pt-4">
              <ThemeToggleButton variant="sidebar" />
            </div>
          </aside>
        </div>
      ) : null}

      <div className="flex min-h-svh">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-line lg:bg-card lg:sticky lg:top-0 lg:h-svh lg:p-5">
          <div className="space-y-7">
            <Link
              to="/"
              className="flex items-center gap-3 rounded-xl p-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Compass className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p translate="no" className="text-base font-semibold leading-tight text-ink whitespace-nowrap">
                  English Hub
                </p>
                <p className="text-xs text-ink-muted whitespace-nowrap">
                  Lộ trình TOEIC 4 kỹ năng
                </p>
              </div>
            </Link>

            <SidebarNav items={navItems} />
          </div>

          <div className="space-y-3 border-t border-line pt-4">
            <ThemeToggleButton variant="sidebar" />
          </div>
        </aside>

        {/* Main Content */}
        <main
          id="main-content"
          className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-10"
        >
          <div className="mx-auto w-full max-w-4xl">{children}</div>
        </main>
      </div>
    </div>
  )
}
