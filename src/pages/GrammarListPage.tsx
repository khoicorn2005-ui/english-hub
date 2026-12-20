import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  NotebookPen,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  getGrammarExerciseById,
  GRAMMAR_LESSONS,
  TOTAL_GRAMMAR_COUNT,
} from '../data/grammarLoader'
import { db } from '../db/database'
import { useLiveQuery } from '../hooks/useLiveQuery'
import type { GrammarProgressRecord } from '../types/grammar'

const UPCOMING_TOPICS = [
  'Thì Hiện tại tiếp diễn (Present Continuous)',
  'Thì Quá khứ đơn (Past Simple)',
  'Thì Tương lai đơn (Future Simple)',
  'Danh từ đếm được, không đếm được & Mạo từ (a / an / the)',
] as const

const DATE_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

function formatShortDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return DATE_FORMATTER.format(date)
}

export function GrammarListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab =
    searchParams.get('tab') === 'mistakes' ? 'mistakes' : 'lessons'

  const progressList = useLiveQuery(() => db.grammarProgress.toArray(), [], [])
  const grammarMistakes = useLiveQuery(
    () => db.mistakes.where('source').equals('grammar').toArray(),
    [],
    [],
  )

  const {
    progressByLessonId,
    completedCount,
    nextLessonToStudy,
    unresolvedMistakes,
    resolvedMistakes,
  } = useMemo(() => {
    const progressMap = new Map<string, GrammarProgressRecord>()
    let completed = 0
    for (const record of progressList) {
      progressMap.set(record.lessonId, record)
      if (record.completed) {
        completed += 1
      }
    }

    const nextLesson =
      GRAMMAR_LESSONS.find((lesson) => !progressMap.get(lesson.id)?.completed) ??
      GRAMMAR_LESSONS[0]

    const sortedMistakes = grammarMistakes.toSorted((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    )

    const unresolved = sortedMistakes.filter((item) => !item.resolved)
    const resolved = sortedMistakes.filter((item) => item.resolved)

    return {
      progressByLessonId: progressMap,
      completedCount: completed,
      nextLessonToStudy: nextLesson,
      unresolvedMistakes: unresolved,
      resolvedMistakes: resolved,
    }
  }, [progressList, grammarMistakes])

  const completionPercent =
    TOTAL_GRAMMAR_COUNT > 0
      ? Math.round((completedCount / TOTAL_GRAMMAR_COUNT) * 100)
      : 0

  const handleSelectTab = (tab: 'lessons' | 'mistakes') => {
    if (tab === 'lessons') {
      setSearchParams({}, { replace: true })
    } else {
      setSearchParams({ tab: 'mistakes' }, { replace: true })
    }
  }

  return (
    <div className="space-y-7">
      {/* Page Header */}
      <header className="space-y-2">
        <p className="text-sm font-medium text-accent">
          Ngữ pháp từ mất gốc · Học chậm mà chắc
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Ngữ pháp nền tảng
        </h1>
        <p className="max-w-2xl text-base text-ink-muted">
          Hiểu bản chất câu tiếng Anh bằng màu sắc trực quan, nghe câu ví dụ có
          giọng đọc chuẩn và làm bài tập ngay trong chế độ tập trung. Mọi câu
          làm sai sẽ tự động lưu vào Sổ tay lỗi sai để bạn ôn lại.
        </p>
      </header>

      {/* Progress & Quick Actions Strip */}
      <section
        aria-label="Tóm tắt tiến độ ngữ pháp"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        <div className="rounded-2xl border border-line bg-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink-muted">
              Tiến độ bài học
            </span>
            <span className="text-xs font-semibold text-accent tabular-nums">
              {completionPercent}%
            </span>
          </div>
          <p className="text-2xl font-bold text-ink tabular-nums">
            {completedCount}{' '}
            <span className="text-base font-normal text-ink-muted">
              / {TOTAL_GRAMMAR_COUNT} bài sẵn sàng
            </span>
          </p>
          <div
            role="progressbar"
            aria-label="Tiến độ hoàn thành bài ngữ pháp"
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

        <div className="rounded-2xl border border-line bg-card p-5 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <span className="text-sm font-medium text-ink-muted">
              Sổ tay lỗi sai
            </span>
            <p className="text-2xl font-bold text-ink tabular-nums">
              {unresolvedMistakes.length}{' '}
              <span className="text-base font-normal text-ink-muted">
                câu cần ôn lại
              </span>
            </p>
          </div>
          {unresolvedMistakes.length > 0 ? (
            <Link
              to="/grammar/mistakes/review"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Ôn lại {unresolvedMistakes.length} câu sai ngay</span>
            </Link>
          ) : (
            <p className="text-sm text-ink-muted">
              Chưa có câu sai nào cần ôn. Làm bài tập để kiểm tra kiến thức nhé!
            </p>
          )}
        </div>
      </section>

      {/* Tabs: Lộ trình bài học | Sổ tay lỗi sai */}
      <div
        role="tablist"
        aria-label="Chuyển giữa lộ trình bài học và sổ tay lỗi sai"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-card p-1.5 sm:inline-flex"
      >
        <button
          type="button"
          role="tab"
          id="tab-lessons"
          aria-selected={activeTab === 'lessons'}
          aria-controls="panel-lessons"
          onClick={() => handleSelectTab('lessons')}
          className={[
            'inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
            activeTab === 'lessons'
              ? 'bg-accent-soft text-accent'
              : 'text-ink-muted hover:bg-subtle hover:text-ink',
          ].join(' ')}
        >
          <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Lộ trình bài học</span>
          <span className="rounded-full bg-card px-2 py-0.5 text-xs tabular-nums text-ink-muted">
            {completedCount}/{TOTAL_GRAMMAR_COUNT}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          id="tab-mistakes"
          aria-selected={activeTab === 'mistakes'}
          aria-controls="panel-mistakes"
          onClick={() => handleSelectTab('mistakes')}
          className={[
            'inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
            activeTab === 'mistakes'
              ? 'bg-accent-soft text-accent'
              : 'text-ink-muted hover:bg-subtle hover:text-ink',
          ].join(' ')}
        >
          <NotebookPen className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Sổ tay lỗi sai</span>
          <span
            className={[
              'rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
              unresolvedMistakes.length > 0
                ? 'bg-wrong-bg text-wrong'
                : 'bg-card text-ink-muted',
            ].join(' ')}
          >
            {unresolvedMistakes.length}
          </span>
        </button>
      </div>

      {/* Panel 1: Lessons Roadmap */}
      {activeTab === 'lessons' ? (
        <section
          id="panel-lessons"
          role="tabpanel"
          aria-labelledby="tab-lessons"
          className="space-y-6"
        >
          <ol className="space-y-4">
            {GRAMMAR_LESSONS.map((lesson) => {
              const progress = progressByLessonId.get(lesson.id)
              const isCompleted = Boolean(progress?.completed)
              const isRecommended =
                !isCompleted && nextLessonToStudy?.id === lesson.id

              return (
                <li
                  key={lesson.id}
                  className="rounded-2xl border border-line bg-card p-5 sm:p-6 transition-colors duration-150"
                >
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-4 min-w-0">
                      <span
                        className={[
                          'mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-bold tabular-nums',
                          isCompleted
                            ? 'bg-correct-bg text-correct'
                            : 'bg-accent-soft text-accent',
                        ].join(' ')}
                      >
                        {isCompleted ? (
                          <CheckCircle2
                            className="h-5 w-5"
                            aria-hidden="true"
                          />
                        ) : (
                          <span>{lesson.order}</span>
                        )}
                      </span>

                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                            Bài {lesson.order}
                          </span>

                          {isCompleted ? (
                            <span className="rounded-full bg-correct-bg px-2.5 py-0.5 text-xs font-semibold text-correct tabular-nums">
                              Đã hoàn thành · {progress?.score ?? 0}%
                            </span>
                          ) : progress ? (
                            <span className="rounded-full bg-wrong-bg px-2.5 py-0.5 text-xs font-semibold text-wrong tabular-nums">
                              Đang luyện · Cao nhất {progress.score}%
                            </span>
                          ) : (
                            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                              Sẵn sàng học
                            </span>
                          )}

                          {isRecommended ? (
                            <span className="rounded-full border border-accent/30 bg-page px-2.5 py-0.5 text-xs font-medium text-accent">
                              Gợi ý tiếp theo
                            </span>
                          ) : null}
                        </div>

                        <div className="space-y-0.5">
                          <h2 className="text-lg font-semibold text-ink">
                            {lesson.titleVi}
                          </h2>
                          <p
                            translate="no"
                            className="text-sm font-medium text-ink-muted"
                          >
                            {lesson.titleEn}
                          </p>
                        </div>

                        <p className="max-w-2xl text-[15px] leading-relaxed text-ink-muted">
                          {lesson.summaryVi}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-ink-muted tabular-nums">
                          {lesson.estimatedMinutes ? (
                            <span className="inline-flex items-center gap-1">
                              <Clock
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Khoảng {lesson.estimatedMinutes} phút
                            </span>
                          ) : null}
                          <span>{lesson.examples.length} câu ví dụ có âm thanh</span>
                          <span>{lesson.exercises.length} câu bài tập</span>
                          {progress?.lastStudiedAt ? (
                            <span>
                              Học gần nhất:{' '}
                              {formatShortDate(progress.lastStudiedAt)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <Link
                      to={`/grammar/${lesson.id}`}
                      className={[
                        'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card',
                        isCompleted
                          ? 'border border-line bg-page text-ink hover:bg-subtle'
                          : 'bg-accent text-accent-ink hover:bg-accent-hover',
                      ].join(' ')}
                    >
                      <span>
                        {isCompleted
                          ? 'Ôn lại bài'
                          : progress
                            ? 'Luyện tiếp'
                            : 'Bắt đầu học'}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              )
            })}
          </ol>

          {/* Calm preview of upcoming lessons */}
          <div className="rounded-2xl border border-dashed border-line bg-page p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Sparkles
                className="h-4 w-4 text-accent"
                aria-hidden="true"
              />
              <span>Các chủ điểm sắp bổ sung tiếp trong lộ trình</span>
            </div>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {UPCOMING_TOPICS.map((topic) => (
                <li
                  key={topic}
                  className="rounded-xl border border-line bg-card/60 px-3.5 py-2.5 text-sm text-ink-muted"
                >
                  {topic}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : (
        /* Panel 2: Mistake Notebook */
        <section
          id="panel-mistakes"
          role="tabpanel"
          aria-labelledby="tab-mistakes"
          className="space-y-6"
        >
          {unresolvedMistakes.length === 0 ? (
            <div className="rounded-2xl border border-line bg-card p-8 text-center space-y-3">
              <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-correct-bg text-correct">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="text-lg font-semibold text-ink">
                Sổ tay lỗi sai đang sạch bóng!
              </h2>
              <p className="mx-auto max-w-md text-[15px] leading-relaxed text-ink-muted">
                Bạn hiện không có câu ngữ pháp nào cần ôn lại. Mỗi khi làm nhầm
                một câu trong bài tập, câu đó sẽ tự động xuất hiện ở đây để bạn
                luyện lại thật nhẹ nhàng.
              </p>
              <div className="pt-2">
                <Link
                  to={`/grammar/${nextLessonToStudy.id}`}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span>Vào học bài ngữ pháp</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1 min-w-0">
                  <h2 className="text-lg font-semibold text-ink">
                    Có {unresolvedMistakes.length} câu đang chờ bạn ôn lại
                  </h2>
                  <p className="text-sm text-ink-muted">
                    Khi bạn làm đúng lại trong chế độ ôn tập, câu đó sẽ tự động
                    được đánh dấu đã khắc phục và gỡ khỏi danh sách này.
                  </p>
                </div>
                <Link
                  to="/grammar/mistakes/review"
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Ôn lại các câu sai</span>
                </Link>
              </div>

              <ul className="space-y-3">
                {unresolvedMistakes.map((entry) => {
                  const found = getGrammarExerciseById(entry.itemId)
                  const dateText = formatShortDate(entry.createdAt)

                  return (
                    <li
                      key={entry.id ?? entry.itemId}
                      className="rounded-2xl border border-line bg-card p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-full bg-subtle px-3 py-0.5 text-xs font-medium text-ink-muted">
                          {found
                            ? `Bài ${found.lesson.order}: ${found.lesson.titleVi}`
                            : 'Ngữ pháp nền tảng'}
                        </span>
                        {dateText ? (
                          <span className="text-xs text-ink-muted tabular-nums">
                            Lưu ngày {dateText}
                          </span>
                        ) : null}
                      </div>

                      <div className="space-y-1">
                        <p className="text-base font-semibold text-ink">
                          {entry.prompt}
                        </p>
                        {found?.exercise.questionEn ? (
                          <p
                            translate="no"
                            className="text-[15px] text-ink-muted"
                          >
                            {found.exercise.questionEn}
                          </p>
                        ) : null}
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="rounded-xl bg-wrong-bg px-3.5 py-2.5 text-sm">
                          <span className="block text-xs font-medium text-wrong">
                            Bạn đã chọn / điền:
                          </span>
                          <span className="font-semibold text-ink break-words">
                            {entry.userAnswer || '(Bỏ trống)'}
                          </span>
                        </div>
                        <div className="rounded-xl bg-correct-bg px-3.5 py-2.5 text-sm">
                          <span className="block text-xs font-medium text-correct">
                            Đáp án đúng:
                          </span>
                          <span
                            translate="no"
                            className="font-semibold text-ink break-words"
                          >
                            {entry.correctAnswer}
                          </span>
                        </div>
                      </div>

                      {entry.noteVi ? (
                        <p className="text-sm leading-relaxed text-ink-muted">
                          {entry.noteVi}
                        </p>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          {/* Resolved Mistakes History */}
          {resolvedMistakes.length > 0 ? (
            <div className="space-y-3 pt-2">
              <h3 className="text-sm font-semibold text-ink-muted">
                Đã khắc phục ({resolvedMistakes.length} câu)
              </h3>
              <ul className="space-y-2">
                {resolvedMistakes.slice(0, 8).map((entry) => (
                  <li
                    key={entry.id ?? entry.itemId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-page px-4 py-3 text-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-correct"
                        aria-hidden="true"
                      />
                      <span className="truncate text-ink">{entry.prompt}</span>
                    </div>
                    <span
                      translate="no"
                      className="shrink-0 rounded-lg bg-correct-bg px-2.5 py-0.5 text-xs font-semibold text-correct"
                    >
                      {entry.correctAnswer}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      )}
    </div>
  )
}
