import { ArrowLeft, CheckCircle2, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FocusLayout } from '../components/FocusLayout'
import {
  GrammarExerciseCard,
  type ExerciseCheckResult,
} from '../components/grammar/GrammarExerciseCard'
import { getGrammarExerciseById } from '../data/grammarLoader'
import {
  db,
  recordMistakeRetryWrong,
  resolveMistake,
} from '../db/database'
import type { GrammarExercise } from '../types/grammar'
import type { MistakeEntry } from '../types/mistake'

interface ReviewQueueItem {
  mistake: MistakeEntry
  exercise: GrammarExercise
  lessonTitleVi?: string
}

function buildFallbackExercise(entry: MistakeEntry): GrammarExercise {
  return {
    id: entry.itemId,
    type: 'fill-blank',
    promptVi: entry.prompt,
    questionEn: 'Điền lại đáp án chính xác:',
    correctAnswer: entry.correctAnswer,
    explanationVi:
      entry.noteVi || `Đáp án đúng của câu này là “${entry.correctAnswer}”.`,
  }
}

export function MistakeReviewFocusPage() {
  const [loading, setLoading] = useState(true)
  const [queue, setQueue] = useState<ReviewQueueItem[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [resolvedInSession, setResolvedInSession] = useState(0)
  const [stillWrongInSession, setStillWrongInSession] = useState(0)
  const [statusNote, setStatusNote] = useState('')
  const [sessionDone, setSessionDone] = useState(false)
  const [sessionSeed, setSessionSeed] = useState(0)

  useEffect(() => {
    let cancelled = false

    const loadQueue = async () => {
      setLoading(true)
      const allGrammarMistakes = await db.mistakes
        .where('source')
        .equals('grammar')
        .toArray()

      if (cancelled) return

      const unresolved = allGrammarMistakes
        .filter((item) => !item.resolved)
        .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt))

      const items: ReviewQueueItem[] = unresolved.map((entry) => {
        const matched = getGrammarExerciseById(entry.itemId)
        if (matched) {
          return {
            mistake: entry,
            exercise: matched.exercise,
            lessonTitleVi: `Bài ${matched.lesson.order}: ${matched.lesson.titleVi}`,
          }
        }
        return {
          mistake: entry,
          exercise: buildFallbackExercise(entry),
        }
      })

      setQueue(items)
      setCurrentIndex(0)
      setResolvedInSession(0)
      setStillWrongInSession(0)
      setStatusNote('')
      setSessionDone(false)
      setLoading(false)
    }

    void loadQueue()
    return () => {
      cancelled = true
    }
  }, [sessionSeed])

  const total = queue.length
  const currentItem = queue[currentIndex]

  const handleChecked = (result: ExerciseCheckResult) => {
    if (!currentItem) return
    const mistakeId = currentItem.mistake.id

    if (result.isCorrect) {
      setResolvedInSession((prev) => prev + 1)
      setStatusNote(
        'Đã khắc phục! Câu này đã được gỡ khỏi danh sách cần ôn.',
      )
      if (mistakeId !== undefined) {
        void resolveMistake(mistakeId)
      }
    } else {
      setStillWrongInSession((prev) => prev + 1)
      setStatusNote(
        'Câu này vẫn được giữ trong Sổ tay lỗi sai để bạn ôn lại lượt sau.',
      )
      if (mistakeId !== undefined) {
        void recordMistakeRetryWrong(mistakeId, result.userAnswer)
      }
    }
  }

  const handleNext = () => {
    setStatusNote('')
    if (currentIndex + 1 < total) {
      setCurrentIndex((prev) => prev + 1)
    } else {
      setSessionDone(true)
    }
  }

  const handleReloadRemaining = () => {
    setSessionSeed((prev) => prev + 1)
  }

  const answeredCount = resolvedInSession + stillWrongInSession
  const progressPercent =
    total === 0
      ? 100
      : sessionDone
        ? 100
        : Math.round((answeredCount / total) * 100)

  const statusText =
    total > 0 && !sessionDone
      ? `Ôn câu sai · ${currentIndex + 1}/${total}`
      : 'Sổ tay lỗi sai'

  return (
    <FocusLayout
      exitTo="/grammar?tab=mistakes"
      exitLabel="Sổ tay lỗi sai"
      progressPercent={progressPercent}
      progressLabel="Tiến độ ôn lại các câu sai"
      statusText={statusText}
    >
      {loading ? (
        <div className="rounded-2xl border border-line bg-card p-8 text-center text-base text-ink-muted">
          Đang tải danh sách câu cần ôn…
        </div>
      ) : total === 0 ? (
        <section className="rounded-2xl border border-line bg-card p-8 text-center space-y-4">
          <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-correct-bg text-correct">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </span>
          <h1 className="text-xl font-bold text-ink">
            Không còn câu sai nào cần ôn!
          </h1>
          <p className="mx-auto max-w-md text-base text-ink-muted">
            Bạn đã xử lý hết các lỗi sai ngữ pháp. Hãy tiếp tục học bài mới hoặc
            quay lại danh sách bài học nhé.
          </p>
          <div className="pt-2">
            <Link
              to="/grammar"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Về trang Ngữ pháp</span>
            </Link>
          </div>
        </section>
      ) : sessionDone ? (
        <section className="rounded-2xl border border-line bg-card p-6 sm:p-8 text-center space-y-5">
          <span
            className={[
              'mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl',
              stillWrongInSession === 0
                ? 'bg-correct-bg text-correct'
                : 'bg-accent-soft text-accent',
            ].join(' ')}
          >
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </span>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-ink">
              {stillWrongInSession === 0
                ? 'Hoàn hảo! Bạn đã khắc phục toàn bộ lỗi sai'
                : 'Đã hoàn tất lượt ôn tập'}
            </h1>
            <p className="text-base text-ink-muted tabular-nums">
              Đã khắc phục:{' '}
              <strong className="text-correct">{resolvedInSession} câu</strong>
              {stillWrongInSession > 0 ? (
                <>
                  {' '}
                  · Còn lại:{' '}
                  <strong className="text-wrong">
                    {stillWrongInSession} câu
                  </strong>
                </>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {stillWrongInSession > 0 ? (
              <button
                type="button"
                onClick={handleReloadRemaining}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Ôn tiếp {stillWrongInSession} câu còn lại</span>
              </button>
            ) : null}

            <Link
              to="/grammar?tab=mistakes"
              className={[
                'inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                stillWrongInSession === 0
                  ? 'bg-accent text-accent-ink hover:bg-accent-hover'
                  : 'border border-line bg-page text-ink hover:bg-subtle',
              ].join(' ')}
            >
              <span>Về Sổ tay lỗi sai</span>
            </Link>
          </div>
        </section>
      ) : currentItem ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-ink">
                Ôn lại các câu sai
              </h1>
              <p className="text-sm font-medium text-ink-muted tabular-nums">
                Câu {currentIndex + 1} / {total}
              </p>
            </div>
            <p className="text-sm text-ink-muted tabular-nums">
              Đã khắc phục:{' '}
              <strong className="text-correct">{resolvedInSession}</strong>
            </p>
          </div>

          {currentItem.mistake.userAnswer ? (
            <div className="rounded-xl border border-line bg-card px-4 py-3 text-sm text-ink-muted">
              Lần trước bạn đã trả lời:{' '}
              <span className="font-semibold text-wrong">
                {currentItem.mistake.userAnswer}
              </span>
            </div>
          ) : null}

          <GrammarExerciseCard
            key={`${sessionSeed}-${currentItem.mistake.id ?? currentItem.mistake.itemId}`}
            exercise={currentItem.exercise}
            lessonTitleVi={currentItem.lessonTitleVi}
            onChecked={handleChecked}
            onNext={handleNext}
            nextButtonLabel={
              currentIndex + 1 < total ? 'Câu tiếp theo' : 'Xem tổng kết ôn tập'
            }
            extraStatusNote={statusNote}
          />
        </div>
      ) : null}
    </FocusLayout>
  )
}
