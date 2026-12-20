import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Headphones,
  Image as ImageIcon,
  Keyboard,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ListeningSceneArt } from '../components/listening/ListeningSceneArt'
import {
  DICTATION_EXERCISES,
  PICTURE_EXERCISES,
  TOTAL_LISTENING_COUNT,
} from '../data/listeningLoader'
import { db } from '../db/database'
import { useLiveQuery } from '../hooks/useLiveQuery'
import type {
  DictationExercise,
  ListeningProgressRecord,
  PictureExercise,
} from '../types/listening'

type ListeningTab = 'all' | 'dictation' | 'picture'

const MINI_WAVE_HEIGHTS = [36, 68, 48, 88, 60, 96, 52, 78, 42, 66] as const

function parseTabParam(raw: string | null): ListeningTab {
  if (raw === 'dictation' || raw === 'picture') return raw
  return 'all'
}

function DictationCardStrip({ sentenceCount }: { sentenceCount: number }) {
  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-between gap-3 border-b border-line bg-page/75 px-5 py-3.5"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <Keyboard className="h-4 w-4" />
        </span>
        <div className="flex h-6 items-end gap-1">
          {MINI_WAVE_HEIGHTS.map((height, idx) => (
            <span
              key={idx}
              className="w-1 rounded-full bg-accent/45"
              style={{ height: `${height}%` }}
            />
          ))}
        </div>
      </div>
      <span className="rounded-full border border-line bg-card px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted tabular-nums">
        {sentenceCount} câu ngắn
      </span>
    </div>
  )
}

function DictationCard({
  exercise,
  progress,
}: {
  exercise: DictationExercise
  progress?: ListeningProgressRecord
}) {
  const isCompleted = Boolean(progress?.completed)

  return (
    <li className="flex flex-col justify-between overflow-hidden rounded-2xl border border-line bg-card transition-colors duration-150 hover:border-accent/40">
      <div>
        <DictationCardStrip sentenceCount={exercise.sentences.length} />

        <div className="space-y-3 p-5 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Chép chính tả</span>
              </span>
              <span className="rounded-full bg-subtle px-2.5 py-0.5 text-xs font-semibold text-ink-muted">
                {exercise.level}
              </span>
            </div>

            {isCompleted ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-correct-bg px-2.5 py-0.5 text-xs font-semibold text-correct">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đã hoàn thành</span>
              </span>
            ) : (
              <span className="rounded-full border border-line bg-page px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                Chưa học
              </span>
            )}
          </div>

          <div className="space-y-1">
            <h3 className="text-lg font-semibold leading-snug text-ink">
              {exercise.title}
            </h3>
            <p translate="no" className="text-xs font-medium text-ink-muted">
              {exercise.titleEn}
            </p>
          </div>

          <p className="text-sm leading-relaxed text-ink-muted">
            {exercise.summaryVi}
          </p>

          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-ink-muted tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Khoảng {exercise.estimatedMinutes} phút</span>
            </span>
            <span>{exercise.sentences.length} câu</span>
            {progress ? (
              <span className="font-semibold text-accent">
                Điểm tốt nhất: {progress.bestScore}%
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="px-5 pb-5 pt-1">
        <Link
          to={`/listening/${exercise.id}`}
          className={[
            'inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card',
            isCompleted
              ? 'border border-line bg-page text-ink hover:bg-subtle'
              : 'bg-accent text-accent-ink hover:bg-accent-hover',
          ].join(' ')}
        >
          <Headphones className="h-4 w-4" aria-hidden="true" />
          <span>{isCompleted ? 'Nghe luyện lại' : 'Bắt đầu nghe'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </li>
  )
}

function PictureCard({
  exercise,
  progress,
}: {
  exercise: PictureExercise
  progress?: ListeningProgressRecord
}) {
  const isCompleted = Boolean(progress?.completed)

  return (
    <li className="flex flex-col justify-between overflow-hidden rounded-2xl border border-line bg-card transition-colors duration-150 hover:border-accent/40">
      <div>
        <div className="border-b border-line">
          <ListeningSceneArt
            sceneId={exercise.sceneId}
            imageUrl={exercise.imageUrl}
            alt={exercise.imageAlt}
            compact
          />
        </div>

        <div className="space-y-3 p-5 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mô tả tranh · Part 1</span>
              </span>
              <span className="rounded-full bg-subtle px-2.5 py-0.5 text-xs font-semibold text-ink-muted">
                {exercise.level}
              </span>
            </div>

            {isCompleted ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-correct-bg px-2.5 py-0.5 text-xs font-semibold text-correct">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đã hoàn thành</span>
              </span>
            ) : (
              <span className="rounded-full border border-line bg-page px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                Chưa học
              </span>
            )}
          </div>

          <div className="space-y-1">
            <h3 className="text-lg font-semibold leading-snug text-ink">
              {exercise.title}
            </h3>
            <p translate="no" className="text-xs font-medium text-ink-muted">
              {exercise.titleEn}
            </p>
          </div>

          <p className="text-sm leading-relaxed text-ink-muted">
            {exercise.summaryVi}
          </p>

          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-ink-muted tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Khoảng {exercise.estimatedMinutes} phút</span>
            </span>
            <span>4 câu A–B–C–D</span>
            {progress ? (
              <span className="font-semibold text-accent">
                Điểm tốt nhất: {progress.bestScore}%
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="px-5 pb-5 pt-1">
        <Link
          to={`/listening/${exercise.id}`}
          className={[
            'inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card',
            isCompleted
              ? 'border border-line bg-page text-ink hover:bg-subtle'
              : 'bg-accent text-accent-ink hover:bg-accent-hover',
          ].join(' ')}
        >
          <Headphones className="h-4 w-4" aria-hidden="true" />
          <span>{isCompleted ? 'Luyện lại tranh này' : 'Bắt đầu nghe tranh'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </li>
  )
}

export function ListeningListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = parseTabParam(searchParams.get('tab'))

  const progressList = useLiveQuery(
    () => db.listeningProgress.toArray(),
    [],
    [],
  )

  const {
    progressById,
    totalCompleted,
    dictationCompleted,
    pictureCompleted,
  } = useMemo(() => {
    const map = new Map<string, ListeningProgressRecord>()
    let total = 0
    let dictDone = 0
    let picDone = 0
    for (const record of progressList) {
      map.set(record.exerciseId, record)
      if (record.completed) {
        total += 1
        if (record.mode === 'dictation') dictDone += 1
        else if (record.mode === 'picture') picDone += 1
      }
    }
    return {
      progressById: map,
      totalCompleted: total,
      dictationCompleted: dictDone,
      pictureCompleted: picDone,
    }
  }, [progressList])

  const completionPercent =
    TOTAL_LISTENING_COUNT > 0
      ? Math.round((totalCompleted / TOTAL_LISTENING_COUNT) * 100)
      : 0

  const handleTabChange = (nextTab: ListeningTab) => {
    if (nextTab === 'all') {
      setSearchParams({}, { replace: true })
    } else {
      setSearchParams({ tab: nextTab }, { replace: true })
    }
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <header className="space-y-2">
        <p className="text-sm font-medium text-accent">
          Luyện nghe thực tế · A1 – A2
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Luyện nghe phản xạ
        </h1>
        <p className="max-w-2xl text-base text-ink-muted">
          Luyện tai chậm rãi qua hai dạng bài cốt lõi: nghe chép chính tả từng
          câu ngắn hằng ngày và nghe mô tả tranh chuẩn TOEIC Part 1. Hoàn thành
          mỗi bài sẽ tự động cộng vào chuỗi ngày học của bạn.
        </p>
      </header>

      {/* Compact Summary Strip */}
      <section
        aria-label="Tóm tắt tiến độ luyện nghe"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        <div className="rounded-2xl border border-line bg-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink-muted">
              Tiến độ luyện nghe
            </span>
            <span className="text-xs font-semibold text-accent tabular-nums">
              {completionPercent}%
            </span>
          </div>
          <p className="text-2xl font-bold text-ink tabular-nums">
            {totalCompleted}{' '}
            <span className="text-base font-normal text-ink-muted">
              / {TOTAL_LISTENING_COUNT} bài đã hoàn thành
            </span>
          </p>
          <div
            role="progressbar"
            aria-label="Tiến độ hoàn thành các bài luyện nghe"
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

        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-line bg-card p-5">
          <div className="rounded-xl bg-page p-3.5 space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted">
              <Keyboard className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Chép chính tả</span>
            </span>
            <p className="text-xl font-bold text-ink tabular-nums">
              {dictationCompleted}
              <span className="text-sm font-normal text-ink-muted">
                /{DICTATION_EXERCISES.length} bài
              </span>
            </p>
          </div>
          <div className="rounded-xl bg-page p-3.5 space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted">
              <ImageIcon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Mô tả tranh</span>
            </span>
            <p className="text-xl font-bold text-ink tabular-nums">
              {pictureCompleted}
              <span className="text-sm font-normal text-ink-muted">
                /{PICTURE_EXERCISES.length} bài
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* Mode Switcher Tabs */}
      <div
        role="tablist"
        aria-label="Chọn dạng bài luyện nghe"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-card p-1.5 sm:inline-flex"
      >
        {(
          [
            {
              id: 'all',
              label: 'Tất cả bài nghe',
              count: TOTAL_LISTENING_COUNT,
            },
            {
              id: 'dictation',
              label: 'Nghe chép chính tả',
              count: DICTATION_EXERCISES.length,
            },
            {
              id: 'picture',
              label: 'Nghe mô tả tranh',
              count: PICTURE_EXERCISES.length,
            },
          ] as const
        ).map((tab) => {
          const selected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => handleTabChange(tab.id)}
              className={[
                'inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                selected
                  ? 'bg-accent-soft text-accent'
                  : 'text-ink-muted hover:bg-subtle hover:text-ink',
              ].join(' ')}
            >
              <span>{tab.label}</span>
              <span
                className={[
                  'rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
                  selected
                    ? 'bg-card text-accent'
                    : 'bg-subtle text-ink-muted',
                ].join(' ')}
              >
                {tab.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Group 1: Dictation */}
      {activeTab === 'all' || activeTab === 'dictation' ? (
        <section aria-labelledby="dictation-group-heading" className="space-y-4">
          <div className="space-y-1">
            <h2
              id="dictation-group-heading"
              className="text-lg font-semibold text-ink"
            >
              Nghe chép chính tả ({DICTATION_EXERCISES.length} bài)
            </h2>
            <p className="text-sm text-ink-muted">
              Nghe từng câu ngắn ở tốc độ 0.75x hoặc 1.0x, chép lại và đối chiếu
              trực quan từng từ kèm phiên âm từ khóa.
            </p>
          </div>

          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {DICTATION_EXERCISES.map((exercise) => (
              <DictationCard
                key={exercise.id}
                exercise={exercise}
                progress={progressById.get(exercise.id)}
              />
            ))}
          </ul>
        </section>
      ) : null}

      {/* Group 2: Picture Description (TOEIC Part 1) */}
      {activeTab === 'all' || activeTab === 'picture' ? (
        <section aria-labelledby="picture-group-heading" className="space-y-4">
          <div className="space-y-1">
            <h2
              id="picture-group-heading"
              className="text-lg font-semibold text-ink"
            >
              Nghe mô tả tranh — Chuẩn TOEIC Part 1 ({PICTURE_EXERCISES.length}{' '}
              bài)
            </h2>
            <p className="text-sm text-ink-muted">
              Quan sát kỹ hành động và đồ vật trong tranh, nghe lần lượt 4 câu
              A–B–C–D khi ẩn chữ và chọn câu mô tả đúng nhất.
            </p>
          </div>

          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {PICTURE_EXERCISES.map((exercise) => (
              <PictureCard
                key={exercise.id}
                exercise={exercise}
                progress={progressById.get(exercise.id)}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
