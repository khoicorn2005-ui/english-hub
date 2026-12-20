import {
  ArrowRight,
  Bookmark,
  BookOpen,
  BookOpenText,
  CheckCircle2,
  Clock,
  Mail,
  Megaphone,
  MessageSquare,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  countPassageWords,
  getReadingCategoryLabel,
  READING_CATEGORIES,
  READING_PASSAGES,
  SAVED_READING_TOPIC_ID,
  TOTAL_READING_COUNT,
} from '../data/readingLoader'
import { db } from '../db/database'
import { useLiveQuery } from '../hooks/useLiveQuery'
import type {
  ReadingCategory,
  ReadingPassage,
  ReadingProgressRecord,
} from '../types/reading'

type CategoryFilter = 'all' | ReadingCategory

const VALID_CATEGORIES = new Set<string>(READING_CATEGORIES)

const CATEGORY_ICONS: Record<ReadingCategory, typeof Mail> = {
  email: Mail,
  notice: Megaphone,
  dialogue: MessageSquare,
  lifestyle: BookOpen,
}

function PassageCardVisualStrip({ passage }: { passage: ReadingPassage }) {
  const layout = passage.layoutType ?? passage.category

  if (layout === 'email') {
    return (
      <div
        aria-hidden="true"
        className="flex items-center justify-between gap-3 border-b border-line bg-page/75 px-5 py-3.5"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent">
            LT
          </span>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-16 rounded-full bg-ink/20" />
              <span className="h-1.5 w-10 rounded-full bg-line" />
            </div>
            <div className="h-1.5 w-28 rounded-full bg-accent/35" />
          </div>
        </div>
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-card text-accent">
          <Mail className="h-4 w-4" />
        </span>
      </div>
    )
  }

  if (layout === 'notice') {
    return (
      <div aria-hidden="true" className="border-b border-line bg-page/75">
        <div className="h-1 w-full bg-accent/80" />
        <div className="flex items-center justify-between gap-3 px-5 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Megaphone className="h-4 w-4" />
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md border border-line bg-card px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                7:00 – 21:00
              </span>
              <span className="rounded-md bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                -20%
              </span>
            </div>
          </div>
          <span className="rounded-full border border-line bg-card px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
            Bảng tin
          </span>
        </div>
      </div>
    )
  }

  if (layout === 'chat' || layout === 'dialogue') {
    return (
      <div
        aria-hidden="true"
        className="flex items-center justify-between gap-3 border-b border-line bg-page/75 px-5 py-3.5"
      >
        <div className="flex flex-1 flex-col gap-1.5 max-w-[190px]">
          <div className="flex items-center gap-1.5 self-start">
            <span className="h-4 w-4 shrink-0 rounded-full border border-line bg-card" />
            <span className="h-4 w-24 rounded-xl rounded-bl-xs border border-line bg-card" />
          </div>
          <div className="flex items-center gap-1.5 self-end">
            <span className="h-4 w-20 rounded-xl rounded-br-xs border border-accent/25 bg-accent-soft" />
            <span className="h-4 w-4 shrink-0 rounded-full bg-accent/80" />
          </div>
        </div>
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-card text-accent">
          <MessageSquare className="h-4 w-4" />
        </span>
      </div>
    )
  }

  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-between gap-3 border-b border-line bg-page/75 px-5 py-3"
    >
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <BookOpen className="h-4 w-4" />
        </span>
        <div className="space-y-1">
          <span className="block text-[11px] font-semibold text-accent">
            Tạp chí &amp; Ghi chú
          </span>
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-16 rounded-full bg-ink/20" />
            <span className="h-1.5 w-10 rounded-full bg-line" />
          </div>
        </div>
      </div>
      <svg
        width="44"
        height="32"
        viewBox="0 0 44 32"
        fill="none"
        className="shrink-0"
      >
        <rect
          x="3"
          y="5"
          width="22"
          height="22"
          rx="4"
          className="fill-card stroke-line"
          strokeWidth="1.5"
        />
        <path
          d="M8 12H20M8 17H18M8 22H15"
          className="stroke-ink-muted/50"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle
          cx="33"
          cy="17"
          r="8"
          className="fill-accent-soft stroke-accent"
          strokeWidth="1.5"
        />
        <path
          d="M33 13V17L36 19"
          className="stroke-accent"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

function parseCategoryParam(raw: string | null): CategoryFilter {
  if (raw && VALID_CATEGORIES.has(raw)) {
    return raw as ReadingCategory
  }
  return 'all'
}

export function ReadingListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeCategory = parseCategoryParam(searchParams.get('category'))

  const progressList = useLiveQuery(() => db.readingProgress.toArray(), [], [])
  const savedVocabCount = useLiveQuery(() => db.savedVocab.count(), [], 0)

  const { progressByPassageId, completedCount, filteredPassages, categoryCounts } =
    useMemo(() => {
      const map = new Map<string, ReadingProgressRecord>()
      let completed = 0
      for (const record of progressList) {
        map.set(record.passageId, record)
        if (record.completed) {
          completed += 1
        }
      }

      const counts: Record<ReadingCategory, number> = {
        email: 0,
        notice: 0,
        dialogue: 0,
        lifestyle: 0,
      }
      for (const passage of READING_PASSAGES) {
        counts[passage.category] += 1
      }

      const filtered =
        activeCategory === 'all'
          ? READING_PASSAGES
          : READING_PASSAGES.filter(
              (passage) => passage.category === activeCategory,
            )

      return {
        progressByPassageId: map,
        completedCount: completed,
        filteredPassages: filtered,
        categoryCounts: counts,
      }
    }, [progressList, activeCategory])

  const completionPercent =
    TOTAL_READING_COUNT > 0
      ? Math.round((completedCount / TOTAL_READING_COUNT) * 100)
      : 0

  const handleCategoryChange = (next: CategoryFilter) => {
    if (next === 'all') {
      setSearchParams({}, { replace: true })
    } else {
      setSearchParams({ category: next }, { replace: true })
    }
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <header className="space-y-2">
        <p className="text-sm font-medium text-accent">
          Đọc hiểu tương tác · A1 – A2
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Đọc hiểu tình huống thực tế
        </h1>
        <p className="max-w-2xl text-base text-ink-muted">
          Đọc các văn bản ngắn quen thuộc như email công sở, thông báo cửa hàng
          và hội thoại hằng ngày. Bấm trực tiếp vào bất kỳ từ nào trong bài để
          nghe phát âm, xem nghĩa tiếng Việt và lưu ngay vào kho từ vựng.
        </p>
      </header>

      {/* Compact Summary Strip */}
      <section
        aria-label="Tóm tắt tiến độ đọc hiểu"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        <div className="rounded-2xl border border-line bg-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink-muted">
              Tiến độ bài đọc
            </span>
            <span className="text-xs font-semibold text-accent tabular-nums">
              {completionPercent}%
            </span>
          </div>
          <p className="text-2xl font-bold text-ink tabular-nums">
            {completedCount}{' '}
            <span className="text-base font-normal text-ink-muted">
              / {TOTAL_READING_COUNT} bài đã hoàn thành
            </span>
          </p>
          <div
            role="progressbar"
            aria-label="Tiến độ hoàn thành bài đọc hiểu"
            aria-valuenow={completionPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 w-full overflow-hidden rounded-full bg-subtle"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-200"
              style={{ width: `${completionPercent}%` }}
            />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-line bg-card p-5">
          <div className="space-y-1">
            <span className="text-sm font-medium text-ink-muted">
              Từ đã lưu khi đọc
            </span>
            <p className="text-2xl font-bold text-ink tabular-nums">
              {savedVocabCount}{' '}
              <span className="text-base font-normal text-ink-muted">
                từ trong kho ôn tập
              </span>
            </p>
          </div>

          {savedVocabCount > 0 ? (
            <Link
              to={`/vocabulary?topic=${SAVED_READING_TOPIC_ID}`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-line bg-page px-4 text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent/40 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Bookmark className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>Ôn {savedVocabCount} từ đã lưu</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <p className="text-sm text-ink-muted">
              Bấm vào từ mới khi đang đọc để lưu thẳng sang trang Từ vựng và hẹn
              lịch ôn tự động.
            </p>
          )}
        </div>
      </section>

      {/* Category Filter Pills */}
      <section aria-labelledby="reading-list-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="reading-list-heading" className="text-lg font-semibold text-ink">
            Danh sách bài đọc ({filteredPassages.length})
          </h2>

          <div
            role="group"
            aria-label="Lọc bài đọc theo thể loại"
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              aria-pressed={activeCategory === 'all'}
              onClick={() => handleCategoryChange('all')}
              className={[
                'inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                activeCategory === 'all'
                  ? 'border-accent bg-accent-soft text-accent font-semibold'
                  : 'border-line bg-card text-ink-muted hover:bg-subtle hover:text-ink',
              ].join(' ')}
            >
              <span>Tất cả</span>
              <span className="text-xs tabular-nums opacity-80">
                ({TOTAL_READING_COUNT})
              </span>
            </button>

            {READING_CATEGORIES.map((category) => {
              const selected = activeCategory === category
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleCategoryChange(category)}
                  className={[
                    'inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    selected
                      ? 'border-accent bg-accent-soft text-accent font-semibold'
                      : 'border-line bg-card text-ink-muted hover:bg-subtle hover:text-ink',
                  ].join(' ')}
                >
                  <span>{getReadingCategoryLabel(category)}</span>
                  <span className="text-xs tabular-nums opacity-80">
                    ({categoryCounts[category]})
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Passage Cards Grid */}
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredPassages.map((passage) => {
            const progress = progressByPassageId.get(passage.id)
            const isCompleted = Boolean(progress?.completed)
            const CategoryIcon = CATEGORY_ICONS[passage.category]
            const wordCount = countPassageWords(passage)

            return (
              <li
                key={passage.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-line bg-card transition-colors duration-150 hover:border-accent/40"
              >
                <div>
                  <PassageCardVisualStrip passage={passage} />

                  <div className="space-y-3 p-5 pb-4">
                    {/* Top metadata badges */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                          <CategoryIcon
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>{getReadingCategoryLabel(passage.category)}</span>
                        </span>
                        <span className="rounded-full bg-subtle px-2.5 py-0.5 text-xs font-semibold text-ink-muted">
                          {passage.level}
                        </span>
                      </div>

                      {isCompleted ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-correct-bg px-2.5 py-0.5 text-xs font-semibold text-correct">
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>Đã hoàn thành</span>
                        </span>
                      ) : (
                        <span className="rounded-full border border-line bg-page px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                          Chưa đọc
                        </span>
                      )}
                    </div>

                    {/* Title & Subtitle */}
                    <div className="space-y-1">
                      <h3 className="text-lg font-semibold leading-snug text-ink">
                        {passage.title}
                      </h3>
                      <p
                        translate="no"
                        className="text-xs font-medium text-ink-muted"
                      >
                        {passage.titleEn}
                      </p>
                    </div>

                    {/* Summary */}
                    <p className="text-sm leading-relaxed text-ink-muted">
                      {passage.summaryVi}
                    </p>

                    {/* Reading Meta Info */}
                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-ink-muted tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Khoảng {passage.estimatedMinutes} phút</span>
                      </span>
                      <span>~{wordCount} từ</span>
                      <span>{passage.questions.length} câu hỏi</span>
                      {progress ? (
                        <span className="font-semibold text-accent">
                          Đúng tốt nhất: {progress.bestCorrectCount}/
                          {progress.totalQuestions || passage.questions.length} câu
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Action Button */}
                <div className="px-5 pb-5 pt-1">
                  <Link
                    to={`/reading/${passage.id}`}
                    className={[
                      'inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card',
                      isCompleted
                        ? 'border border-line bg-page text-ink hover:bg-subtle'
                        : 'bg-accent text-accent-ink hover:bg-accent-hover',
                    ].join(' ')}
                  >
                    <BookOpenText className="h-4 w-4" aria-hidden="true" />
                    <span>{isCompleted ? 'Đọc lại bài' : 'Bắt đầu đọc'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
