import {
  ArrowRight,
  AudioLines,
  BookOpen,
  CheckCircle2,
  Headphones,
  Layers,
  Target,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { TOTAL_GRAMMAR_COUNT } from '../data/grammarLoader'
import { IPA_SOUNDS, TOTAL_IPA_COUNT } from '../data/ipaLoader'
import { TOTAL_VOCAB_COUNT, VOCAB_CARDS } from '../data/vocabLoader'
import { db } from '../db/database'
import { useLiveQuery } from '../hooks/useLiveQuery'
import type { SrsReviewState } from '../types/vocab'
import { getCardDisplayBucket } from '../utils/srs'

interface RoadmapItem {
  id: string
  phaseLabel: string
  title: string
  description: string
  status: 'active' | 'next' | 'planned'
  to?: string
  ctaLabel?: string
  icon: typeof AudioLines
}

const ROADMAP_ITEMS: readonly RoadmapItem[] = [
  {
    id: 'module-0',
    phaseLabel: 'Phase 1 · Bước 1',
    title: 'Module 0: Bảng 44 âm IPA chuẩn hóa phát âm',
    description:
      'Làm chủ 12 nguyên âm đơn, 8 nguyên âm đôi và 24 phụ âm (vô thanh / hữu thanh) kèm mẹo khẩu hình tiếng Việt và giọng đọc Anh-Mỹ.',
    status: 'active',
    to: '/ipa',
    ctaLabel: 'Mở bảng IPA',
    icon: AudioLines,
  },
  {
    id: 'module-1',
    phaseLabel: 'Nền tảng · Ngữ pháp',
    title: 'Ngữ pháp nền tảng (S-V-O & Thì cơ bản)',
    description:
      'Tô màu cấu trúc câu đơn S-V-O, trục thời gian trực quan, bài tập điền từ – ghép câu và sổ tay lỗi sai tự động.',
    status: 'active',
    to: '/grammar',
    ctaLabel: 'Mở bài ngữ pháp',
    icon: BookOpen,
  },
  {
    id: 'module-2',
    phaseLabel: 'Nền tảng · Từ vựng',
    title: 'Từ vựng cốt lõi & Ôn tập thông minh',
    description:
      'Học từ vựng theo chủ đề thực tế kèm phát âm Anh-Mỹ và lịch nhắc ôn tự động đúng lúc bạn sắp quên.',
    status: 'active',
    to: '/vocabulary',
    ctaLabel: 'Mở từ vựng',
    icon: Layers,
  },
  {
    id: 'phase-2',
    phaseLabel: 'Phase 2',
    title: 'Đọc hiểu tra từ & Nghe chép chính tả (Dictation)',
    description:
      'Hoàn thiện 12 thì cốt lõi, bấm tra từ trong bài đọc lưu thẳng vào SRS và luyện nghe chép chính tả.',
    status: 'planned',
    icon: Headphones,
  },
  {
    id: 'phase-3',
    phaseLabel: 'Phase 3 · Đích đến',
    title: 'Phòng luyện TOEIC 4 kỹ năng (450 L&R · 185 S&W)',
    description:
      'Luyện đề bấm giờ Nghe – Đọc, ghi âm Speaking tự nghe lại và luyện Writing theo tiêu chí thực tế.',
    status: 'planned',
    icon: Target,
  },
]

export function DashboardPage() {
  const ipaProgressList = useLiveQuery(() => db.ipaProgress.toArray(), [], [])
  const grammarProgressList = useLiveQuery(
    () => db.grammarProgress.toArray(),
    [],
    [],
  )
  const unresolvedGrammarMistakes = useLiveQuery(
    () =>
      db.mistakes
        .where('source')
        .equals('grammar')
        .filter((item) => !item.resolved)
        .count(),
    [],
    0,
  )
  const vocabSnapshot = useLiveQuery(
    async () => ({
      items: await db.srsStates.toArray(),
      nowMs: Date.now(),
    }),
    [],
    { items: [] as SrsReviewState[], nowMs: 0 },
  )

  const { masteredCount, nextSoundToLearn, ipaPercent } = useMemo(() => {
    const masteredIds = new Set<string>()
    for (const record of ipaProgressList) {
      if (record.mastered) {
        masteredIds.add(record.soundId)
      }
    }
    const nextSound =
      IPA_SOUNDS.find((sound) => !masteredIds.has(sound.id)) ?? IPA_SOUNDS[0]
    const count = masteredIds.size
    const percent = Math.round((count / TOTAL_IPA_COUNT) * 100)

    return {
      masteredCount: count,
      nextSoundToLearn: nextSound,
      ipaPercent: percent,
    }
  }, [ipaProgressList])

  const completedGrammarCount = useMemo(
    () => grammarProgressList.filter((record) => record.completed).length,
    [grammarProgressList],
  )

  const { rememberedVocabCount, dueVocabCount, vocabPercent } = useMemo(() => {
    const stateMap = new Map<string, SrsReviewState>()
    for (const record of vocabSnapshot.items) {
      stateMap.set(record.cardId, record)
    }
    let remembered = 0
    let due = 0
    for (const card of VOCAB_CARDS) {
      const bucket = getCardDisplayBucket(
        stateMap.get(card.id),
        vocabSnapshot.nowMs,
      )
      if (bucket === 'remembered') remembered += 1
      else if (bucket === 'due') due += 1
    }
    const percent =
      TOTAL_VOCAB_COUNT > 0
        ? Math.round((remembered / TOTAL_VOCAB_COUNT) * 100)
        : 0
    return {
      rememberedVocabCount: remembered,
      dueVocabCount: due,
      vocabPercent: percent,
    }
  }, [vocabSnapshot])

  const allIpaMastered = masteredCount >= TOTAL_IPA_COUNT
  const allGrammarCompleted = completedGrammarCount >= TOTAL_GRAMMAR_COUNT
  const allVocabRemembered =
    rememberedVocabCount >= TOTAL_VOCAB_COUNT && dueVocabCount === 0

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="space-y-2">
        <p className="text-sm font-medium text-accent">
          Giai đoạn 1 · Xây gốc vững chắc
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Lộ trình tiếng Anh từ Mất gốc → TOEIC 4 Kỹ năng
        </h1>
        <p className="max-w-2xl text-base text-ink-muted">
          Học chậm mà chắc, mỗi buổi tập trung vào một mục tiêu nhỏ. Toàn bộ tiến độ
          được lưu trực tiếp trên thiết bị của bạn và có thể sao lưu bất cứ lúc nào.
        </p>
      </header>

      {/* Primary Action Card */}
      <section
        aria-labelledby="next-step-heading"
        className="rounded-2xl border border-line bg-card p-6 sm:p-7"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
              <AudioLines className="h-3.5 w-3.5" aria-hidden="true" />
              Mục tiêu hiện tại · Module 0
            </span>
            <h2
              id="next-step-heading"
              className="text-xl font-semibold text-ink"
            >
              {allIpaMastered
                ? 'Bạn đã nắm vững toàn bộ 44 âm IPA!'
                : masteredCount === 0
                  ? 'Bắt đầu với âm đầu tiên trong bảng 44 âm IPA'
                  : `Tiếp tục luyện âm /${nextSoundToLearn.symbol}/`}
            </h2>
            <p className="max-w-xl text-base text-ink-muted">
              {allIpaMastered
                ? 'Bạn có thể mở lại bất kỳ âm nào trong bảng IPA để ôn luyện phản xạ phát âm chuẩn Anh-Mỹ.'
                : `${nextSoundToLearn.vietnameseHint}. Học trong Focus Mode không xao nhãng chỉ mất khoảng 2 phút mỗi âm.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to={`/ipa/${nextSoundToLearn.id}`}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              <span>
                {allIpaMastered
                  ? 'Ôn lại trong Focus Mode'
                  : masteredCount === 0
                    ? 'Học âm đầu tiên'
                    : `Luyện /${nextSoundToLearn.symbol}/ ngay`}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/ipa"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-line bg-page px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              Xem bảng 44 âm
            </Link>
          </div>
        </div>
      </section>

      {/* Progress Stats */}
      <section aria-label="Thống kê tiến độ" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink-muted">
              Bảng 44 âm IPA
            </span>
            <span className="text-xs font-semibold text-accent tabular-nums">
              {ipaPercent}%
            </span>
          </div>
          <p className="text-2xl font-bold text-ink tabular-nums">
            {masteredCount}{' '}
            <span className="text-base font-normal text-ink-muted">
              / {TOTAL_IPA_COUNT} âm
            </span>
          </p>
          <div
            role="progressbar"
            aria-label="Tiến độ nắm vững 44 âm IPA"
            aria-valuenow={ipaPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 w-full overflow-hidden rounded-full bg-subtle"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-200"
              style={{ width: `${ipaPercent}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink-muted">
              Từ vựng cốt lõi
            </span>
            <span className="text-xs font-semibold text-accent tabular-nums">
              {vocabPercent}%
            </span>
          </div>
          <p className="text-2xl font-bold text-ink tabular-nums">
            {rememberedVocabCount}{' '}
            <span className="text-base font-normal text-ink-muted">
              / {TOTAL_VOCAB_COUNT} từ
            </span>
          </p>
          <div
            role="progressbar"
            aria-label="Tiến độ ghi nhớ từ vựng cốt lõi"
            aria-valuenow={vocabPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 w-full overflow-hidden rounded-full bg-subtle"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-200"
              style={{ width: `${vocabPercent}%` }}
            />
          </div>
          {dueVocabCount > 0 ? (
            <Link
              to="/vocabulary/study?mode=review"
              className="inline-flex text-xs font-semibold text-wrong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
            >
              {dueVocabCount} từ cần ôn hôm nay →
            </Link>
          ) : null}
        </div>

        <div className="rounded-2xl border border-line bg-card p-5 space-y-2">
          <span className="text-sm font-medium text-ink-muted">
            Mục tiêu Nghe – Đọc
          </span>
          <p className="text-2xl font-bold text-ink tabular-nums">
            450{' '}
            <span className="text-base font-normal text-ink-muted">
              TOEIC L&amp;R
            </span>
          </p>
          <p className="text-sm text-ink-muted">
            Nền tảng phát âm + ngữ pháp + từ vựng cốt lõi
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-card p-5 space-y-2">
          <span className="text-sm font-medium text-ink-muted">
            Mục tiêu Nói – Viết
          </span>
          <p className="text-2xl font-bold text-ink tabular-nums">
            185{' '}
            <span className="text-base font-normal text-ink-muted">
              TOEIC S&amp;W
            </span>
          </p>
          <p className="text-sm text-ink-muted">
            Giao tiếp rõ ràng &amp; viết email công việc cơ bản
          </p>
        </div>
      </section>

      {/* Roadmap */}
      <section aria-labelledby="roadmap-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="roadmap-heading" className="text-xl font-semibold text-ink">
            Lộ trình học theo từng Phase
          </h2>
          <span className="text-sm text-ink-muted">
            Hoàn thiện lần lượt từ gốc đến 4 kỹ năng
          </span>
        </div>

        <ol className="space-y-3">
          {ROADMAP_ITEMS.map((item) => {
            const Icon = item.icon
            const isModule0 = item.id === 'module-0'
            const isModule1 = item.id === 'module-1'
            const isModule2 = item.id === 'module-2'
            const isDone = isModule0
              ? allIpaMastered
              : isModule1
                ? allGrammarCompleted
                : isModule2
                  ? allVocabRemembered
                  : false
            const activeProgressText = isModule0
              ? `${masteredCount}/${TOTAL_IPA_COUNT}`
              : isModule1
                ? `${completedGrammarCount}/${TOTAL_GRAMMAR_COUNT}`
                : `${rememberedVocabCount}/${TOTAL_VOCAB_COUNT}`

            return (
              <li
                key={item.id}
                className="rounded-2xl border border-line bg-card p-5 transition-colors duration-150"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-4 min-w-0">
                    <span
                      className={[
                        'mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                        isDone
                          ? 'bg-correct-bg text-correct'
                          : item.status === 'active'
                            ? 'bg-accent-soft text-accent'
                            : 'bg-subtle text-ink-muted',
                      ].join(' ')}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      )}
                    </span>

                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          {item.phaseLabel}
                        </span>
                        {item.status === 'active' ? (
                          <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent tabular-nums">
                            {isDone
                              ? 'Đã hoàn thành'
                              : `Sẵn sàng · ${activeProgressText}`}
                          </span>
                        ) : item.status === 'next' ? (
                          <span className="rounded-full bg-subtle px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                            Sắp mở ở chặng tiếp theo
                          </span>
                        ) : (
                          <span className="rounded-full bg-subtle px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                            Kế hoạch
                          </span>
                        )}
                        {isModule1 && unresolvedGrammarMistakes > 0 ? (
                          <Link
                            to="/grammar?tab=mistakes"
                            className="rounded-full bg-wrong-bg px-2.5 py-0.5 text-xs font-semibold text-wrong tabular-nums transition-opacity duration-150 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                          >
                            {unresolvedGrammarMistakes} câu cần ôn
                          </Link>
                        ) : null}
                        {isModule2 && dueVocabCount > 0 ? (
                          <Link
                            to="/vocabulary/study?mode=review"
                            className="rounded-full bg-wrong-bg px-2.5 py-0.5 text-xs font-semibold text-wrong tabular-nums transition-opacity duration-150 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                          >
                            {dueVocabCount} từ cần ôn
                          </Link>
                        ) : null}
                      </div>

                      <h3 className="text-base font-semibold text-ink">
                        {item.title}
                      </h3>
                      <p className="text-[15px] leading-relaxed text-ink-muted">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  {item.to ? (
                    <Link
                      to={item.to}
                      className={[
                        'inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                        item.status === 'active'
                          ? 'bg-accent text-accent-ink hover:bg-accent-hover'
                          : 'border border-line bg-page text-ink-muted hover:bg-subtle hover:text-ink',
                      ].join(' ')}
                    >
                      <span>{item.ctaLabel}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
