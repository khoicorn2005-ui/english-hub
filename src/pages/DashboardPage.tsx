import {
  ArrowRight,
  AudioLines,
  BookOpen,
  BookOpenText,
  CheckCircle2,
  ChevronRight,
  Headphones,
  Layers,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ActivityHeatmapCard } from '../components/dashboard/ActivityHeatmapCard'
import { GRAMMAR_LESSONS, TOTAL_GRAMMAR_COUNT } from '../data/grammarLoader'
import { IPA_SOUNDS, TOTAL_IPA_COUNT } from '../data/ipaLoader'
import {
  LISTENING_EXERCISES,
  TOTAL_LISTENING_COUNT,
} from '../data/listeningLoader'
import { READING_PASSAGES, TOTAL_READING_COUNT } from '../data/readingLoader'
import { TOTAL_VOCAB_COUNT, VOCAB_CARDS } from '../data/vocabLoader'
import { db } from '../db/database'
import { useLiveQuery } from '../hooks/useLiveQuery'
import type { SrsReviewState } from '../types/vocab'
import { getCardDisplayBucket } from '../utils/srs'

interface StageOneItem {
  id: 'ipa' | 'grammar' | 'vocab'
  title: string
  description: string
  to: string
  icon: typeof AudioLines
}

interface UpcomingStage {
  id: string
  title: string
  description: string
  icon: typeof Headphones
}

interface TodayRecommendation {
  title: string
  description: string
  primaryTo: string
  primaryLabel: string
  secondaryTo: string
  secondaryLabel: string
  icon: typeof AudioLines
  tone: 'accent' | 'attention' | 'correct'
}

const STAGE_ONE_ITEMS: readonly StageOneItem[] = [
  {
    id: 'ipa',
    title: '44 âm IPA',
    description:
      'Chuẩn hóa phát âm Anh–Mỹ với mẹo khẩu hình tiếng Việt dễ áp dụng.',
    to: '/ipa',
    icon: AudioLines,
  },
  {
    id: 'grammar',
    title: 'Ngữ pháp nền tảng',
    description:
      'Nắm chắc cấu trúc câu S–V–O, thì cơ bản và ôn lại các câu từng nhầm.',
    to: '/grammar',
    icon: BookOpen,
  },
  {
    id: 'vocab',
    title: 'Từ vựng cốt lõi',
    description:
      'Học từ theo chủ đề quen thuộc kèm lịch nhắc ôn tự động đúng thời điểm.',
    to: '/vocabulary',
    icon: Layers,
  },
]

const UPCOMING_STAGES: readonly UpcomingStage[] = [
  {
    id: 'stage-3',
    title: 'Chặng 3: Thực chiến TOEIC 4 kỹ năng',
    description:
      'Luyện đề bấm giờ Nghe–Đọc và thực hành Nói–Viết theo chuẩn đầu ra.',
    icon: Target,
  },
]

export function DashboardPage() {
  const userSettings = useLiveQuery(
    () => db.userSettings.get('default'),
    [],
    undefined,
  )
  const ipaProgressList = useLiveQuery(() => db.ipaProgress.toArray(), [], [])
  const grammarProgressList = useLiveQuery(
    () => db.grammarProgress.toArray(),
    [],
    [],
  )
  const readingProgressList = useLiveQuery(
    () => db.readingProgress.toArray(),
    [],
    [],
  )
  const listeningProgressList = useLiveQuery(
    () => db.listeningProgress.toArray(),
    [],
    [],
  )
  const dailyActivityList = useLiveQuery(
    () => db.dailyActivity.toArray(),
    [],
    [],
  )
  const unresolvedMistakesCount = useLiveQuery(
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

  const { masteredIpaCount, nextSoundToLearn } = useMemo(() => {
    const masteredIds = new Set<string>()
    for (const record of ipaProgressList) {
      if (record.mastered) {
        masteredIds.add(record.soundId)
      }
    }
    const nextSound =
      IPA_SOUNDS.find((sound) => !masteredIds.has(sound.id)) ?? IPA_SOUNDS[0]

    return {
      masteredIpaCount: masteredIds.size,
      nextSoundToLearn: nextSound,
    }
  }, [ipaProgressList])

  const { completedGrammarCount, nextGrammarLesson } = useMemo(() => {
    const completedIds = new Set<string>()
    for (const record of grammarProgressList) {
      if (record.completed) {
        completedIds.add(record.lessonId)
      }
    }
    const nextLesson =
      GRAMMAR_LESSONS.find((lesson) => !completedIds.has(lesson.id)) ?? null

    return {
      completedGrammarCount: completedIds.size,
      nextGrammarLesson: nextLesson,
    }
  }, [grammarProgressList])

  const { completedReadingCount, nextReadingPassage } = useMemo(() => {
    const completedIds = new Set<string>()
    for (const record of readingProgressList) {
      if (record.completed) {
        completedIds.add(record.passageId)
      }
    }
    const nextPassage =
      READING_PASSAGES.find((passage) => !completedIds.has(passage.id)) ?? null
    return {
      completedReadingCount: completedIds.size,
      nextReadingPassage: nextPassage,
    }
  }, [readingProgressList])

  const { completedListeningCount, nextListeningExercise } = useMemo(() => {
    const completedIds = new Set<string>()
    for (const record of listeningProgressList) {
      if (record.completed) {
        completedIds.add(record.exerciseId)
      }
    }
    const nextExercise =
      LISTENING_EXERCISES.find((exercise) => !completedIds.has(exercise.id)) ??
      null
    return {
      completedListeningCount: completedIds.size,
      nextListeningExercise: nextExercise,
    }
  }, [listeningProgressList])

  const { rememberedVocabCount, dueVocabCount } = useMemo(() => {
    const stateMap = new Map<string, SrsReviewState>()
    for (const record of vocabSnapshot.items) {
      stateMap.set(record.cardId, record)
    }
    let remembered = 0
    let due = 0
    const allCardIds = [
      ...VOCAB_CARDS.map((card) => card.id),
      ...vocabSnapshot.savedIds,
    ]
    for (const cardId of allCardIds) {
      const bucket = getCardDisplayBucket(
        stateMap.get(cardId),
        vocabSnapshot.nowMs,
      )
      if (bucket === 'remembered') remembered += 1
      else if (bucket === 'due') due += 1
    }
    return {
      rememberedVocabCount: remembered,
      dueVocabCount: due,
    }
  }, [vocabSnapshot])

  const allIpaMastered = masteredIpaCount >= TOTAL_IPA_COUNT
  const allGrammarCompleted = completedGrammarCount >= TOTAL_GRAMMAR_COUNT
  const allVocabRemembered =
    rememberedVocabCount >= TOTAL_VOCAB_COUNT && dueVocabCount === 0
  const allReadingCompleted = completedReadingCount >= TOTAL_READING_COUNT
  const allListeningCompleted =
    completedListeningCount >= TOTAL_LISTENING_COUNT

  const targetToeicLR = userSettings?.targetToeicLR ?? 450
  const targetToeicSW = userSettings?.targetToeicSW ?? 185

  const todayRecommendation = useMemo<TodayRecommendation>(() => {
    if (dueVocabCount > 0) {
      return {
        title: `Ôn tập ${dueVocabCount} từ vựng đến hạn hôm nay`,
        description:
          'Nhắc lại nhanh trong Chế độ tập trung đúng lúc bạn sắp quên để giữ trí nhớ lâu dài.',
        primaryTo: '/vocabulary/study?mode=review',
        primaryLabel: 'Ôn từ vựng ngay',
        secondaryTo: '/vocabulary',
        secondaryLabel: 'Xem kho từ vựng',
        icon: Layers,
        tone: 'attention',
      }
    }

    if (unresolvedMistakesCount > 0) {
      return {
        title: `Sửa ${unresolvedMistakesCount} câu trong Sổ tay lỗi sai`,
        description:
          'Làm lại các câu ngữ pháp từng nhầm trong Chế độ tập trung để gỡ hẳn lỗ hổng cũ.',
        primaryTo: '/grammar/mistakes/review',
        primaryLabel: 'Sửa lỗi sai ngay',
        secondaryTo: '/grammar?tab=mistakes',
        secondaryLabel: 'Mở sổ tay lỗi sai',
        icon: RotateCcw,
        tone: 'attention',
      }
    }

    if (!allIpaMastered) {
      return {
        title:
          masteredIpaCount === 0
            ? 'Bắt đầu với âm đầu tiên trong bảng 44 âm IPA'
            : `Tiếp tục luyện âm /${nextSoundToLearn.symbol}/`,
        description: `${nextSoundToLearn.vietnameseHint}. Học trong Chế độ tập trung chỉ mất khoảng 2 phút.`,
        primaryTo: `/ipa/${nextSoundToLearn.id}`,
        primaryLabel:
          masteredIpaCount === 0
            ? 'Học âm đầu tiên'
            : `Luyện /${nextSoundToLearn.symbol}/ ngay`,
        secondaryTo: '/ipa',
        secondaryLabel: 'Xem bảng 44 âm',
        icon: AudioLines,
        tone: 'accent',
      }
    }

    if (!allGrammarCompleted && nextGrammarLesson) {
      return {
        title: `Học tiếp: ${nextGrammarLesson.titleVi}`,
        description: nextGrammarLesson.summaryVi,
        primaryTo: `/grammar/${nextGrammarLesson.id}`,
        primaryLabel: 'Vào bài học ngay',
        secondaryTo: '/grammar',
        secondaryLabel: 'Xem danh sách bài',
        icon: BookOpen,
        tone: 'accent',
      }
    }

    if (rememberedVocabCount < TOTAL_VOCAB_COUNT) {
      return {
        title: 'Học thêm từ vựng cốt lõi mới',
        description:
          'Nền tảng phát âm và ngữ pháp đã sẵn sàng. Mở thêm vài từ mới trong Chế độ tập trung nhé.',
        primaryTo: '/vocabulary/study?mode=new',
        primaryLabel: 'Học từ mới ngay',
        secondaryTo: '/vocabulary',
        secondaryLabel: 'Xem kho từ vựng',
        icon: Layers,
        tone: 'accent',
      }
    }

    if (!allReadingCompleted && nextReadingPassage) {
      return {
        title: `Đọc hiểu: ${nextReadingPassage.title}`,
        description:
          'Thực hành đọc đoạn văn bản ngắn, bấm tra nghĩa trực tiếp trên bài và lưu từ mới để ôn.',
        primaryTo: `/reading/${nextReadingPassage.id}`,
        primaryLabel: 'Mở bài đọc ngay',
        secondaryTo: '/reading',
        secondaryLabel: 'Xem tất cả bài đọc',
        icon: BookOpenText,
        tone: 'accent',
      }
    }

    if (!allListeningCompleted && nextListeningExercise) {
      return {
        title: `Luyện nghe: ${nextListeningExercise.title}`,
        description:
          'Luyện nghe chép chính tả từng câu ngắn và nghe mô tả tranh quen thuộc để tăng phản xạ tai.',
        primaryTo: `/listening/${nextListeningExercise.id}`,
        primaryLabel: 'Bắt đầu luyện nghe',
        secondaryTo: '/listening',
        secondaryLabel: 'Xem danh sách bài nghe',
        icon: Headphones,
        tone: 'accent',
      }
    }

    return {
      title: 'Bạn đã hoàn thành tốt các mục đang mở!',
      description:
        'Giữ nhịp học mỗi ngày bằng cách ôn lại nhanh bảng âm IPA, kho từ vựng hoặc luyện nghe và đọc lại các tình huống thực tế.',
      primaryTo: '/listening',
      primaryLabel: 'Mở mục Luyện nghe',
      secondaryTo: '/reading',
      secondaryLabel: 'Mở mục Đọc hiểu',
      icon: CheckCircle2,
      tone: 'correct',
    }
  }, [
    dueVocabCount,
    unresolvedMistakesCount,
    allIpaMastered,
    masteredIpaCount,
    nextSoundToLearn,
    allGrammarCompleted,
    nextGrammarLesson,
    rememberedVocabCount,
    allReadingCompleted,
    nextReadingPassage,
    allListeningCompleted,
    nextListeningExercise,
  ])

  const HeroIcon = todayRecommendation.icon

  const stageOneDoneMap: Record<StageOneItem['id'], boolean> = {
    ipa: allIpaMastered,
    grammar: allGrammarCompleted,
    vocab: allVocabRemembered,
  }

  return (
    <div className="space-y-7">
      {/* Compact Header */}
      <header className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-accent">
            Chặng 1: Xây gốc vững chắc
          </p>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1 text-xs font-medium text-ink-muted tabular-nums">
            <Target className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
            <span>
              Mục tiêu: TOEIC {targetToeicLR} Nghe–Đọc · {targetToeicSW} Nói–Viết
            </span>
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Tổng quan học tập
        </h1>
      </header>

      {/* Dynamic Hero Card: Hôm nay học gì? */}
      <section
        aria-labelledby="today-heading"
        className="rounded-2xl border border-line bg-card p-6 sm:p-7"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2 min-w-0">
            <span
              className={[
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold',
                todayRecommendation.tone === 'attention'
                  ? 'bg-wrong-bg text-wrong'
                  : todayRecommendation.tone === 'correct'
                    ? 'bg-correct-bg text-correct'
                    : 'bg-accent-soft text-accent',
              ].join(' ')}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Hôm nay học gì?</span>
            </span>
            <h2
              id="today-heading"
              className="flex items-center gap-2 text-xl font-semibold text-ink"
            >
              <HeroIcon
                className={[
                  'h-5 w-5 shrink-0',
                  todayRecommendation.tone === 'attention'
                    ? 'text-wrong'
                    : todayRecommendation.tone === 'correct'
                      ? 'text-correct'
                      : 'text-accent',
                ].join(' ')}
                aria-hidden="true"
              />
              <span>{todayRecommendation.title}</span>
            </h2>
            <p className="max-w-xl text-[15px] leading-relaxed text-ink-muted">
              {todayRecommendation.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to={todayRecommendation.primaryTo}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              <span>{todayRecommendation.primaryLabel}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
            <Link
              to={todayRecommendation.secondaryTo}
              className="inline-flex h-11 items-center justify-center rounded-xl border border-line bg-page px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              {todayRecommendation.secondaryLabel}
            </Link>
          </div>
        </div>
      </section>

      {/* Real-time Stats Row (4 compact equal tiles) */}
      <section
        aria-label="Số liệu học tập hiện tại"
        className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      >
        <Link
          to="/ipa"
          className="group rounded-2xl border border-line bg-card p-4 transition-colors duration-150 hover:border-accent/40 hover:bg-subtle/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className="text-xs font-medium text-ink-muted">
            Tiến độ IPA
          </span>
          <p className="mt-1.5 text-2xl font-bold text-ink tabular-nums">
            {masteredIpaCount}
            <span className="text-sm font-normal text-ink-muted">
              /{TOTAL_IPA_COUNT}
            </span>
          </p>
          <p className="mt-1 text-xs text-ink-muted">âm đã nắm vững</p>
        </Link>

        <Link
          to="/grammar"
          className="group rounded-2xl border border-line bg-card p-4 transition-colors duration-150 hover:border-accent/40 hover:bg-subtle/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className="text-xs font-medium text-ink-muted">
            Bài Ngữ pháp
          </span>
          <p className="mt-1.5 text-2xl font-bold text-ink tabular-nums">
            {completedGrammarCount}
            <span className="text-sm font-normal text-ink-muted">
              /{TOTAL_GRAMMAR_COUNT}
            </span>
          </p>
          <p className="mt-1 text-xs text-ink-muted">bài đã hoàn thành</p>
        </Link>

        <Link
          to="/vocabulary"
          className="group rounded-2xl border border-line bg-card p-4 transition-colors duration-150 hover:border-accent/40 hover:bg-subtle/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className="text-xs font-medium text-ink-muted">Từ vựng</span>
          <p className="mt-1.5 text-2xl font-bold text-ink tabular-nums">
            {rememberedVocabCount}
            <span className="ml-1 text-sm font-normal text-ink-muted">
              đã nhớ
            </span>
          </p>
          <p
            className={[
              'mt-1 text-xs tabular-nums',
              dueVocabCount > 0 ? 'font-semibold text-wrong' : 'text-ink-muted',
            ].join(' ')}
          >
            {dueVocabCount} cần ôn
          </p>
        </Link>

        <Link
          to="/grammar?tab=mistakes"
          className="group rounded-2xl border border-line bg-card p-4 transition-colors duration-150 hover:border-accent/40 hover:bg-subtle/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className="text-xs font-medium text-ink-muted">
            Sổ tay lỗi sai
          </span>
          <p
            className={[
              'mt-1.5 text-2xl font-bold tabular-nums',
              unresolvedMistakesCount > 0 ? 'text-wrong' : 'text-ink',
            ].join(' ')}
          >
            {unresolvedMistakesCount}
          </p>
          <p className="mt-1 text-xs text-ink-muted">câu cần sửa</p>
        </Link>
      </section>

      {/* Daily Activity Heatmap & Streak */}
      <ActivityHeatmapCard records={dailyActivityList} />

      {/* Compact Learning Roadmap */}
      <section aria-labelledby="roadmap-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="roadmap-heading" className="text-lg font-semibold text-ink">
            Lộ trình học tập
          </h2>
          <span className="text-xs font-medium text-accent">
            Đang ở Chặng 1: Xây gốc vững chắc
          </span>
        </div>

        {/* Stage 1: Active Foundation */}
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
          {STAGE_ONE_ITEMS.map((item) => {
            const Icon = item.icon
            const isDone = stageOneDoneMap[item.id]
            return (
              <li key={item.id}>
                <Link
                  to={item.to}
                  className="group flex items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-subtle/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={[
                        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                        isDone
                          ? 'bg-correct-bg text-correct'
                          : 'bg-accent-soft text-accent',
                      ].join(' ')}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-[15px] font-semibold text-ink">
                          {item.title}
                        </h3>
                        {isDone ? (
                          <span className="rounded-full bg-correct-bg px-2 py-0.5 text-[11px] font-semibold text-correct">
                            Hoàn thành
                          </span>
                        ) : null}
                      </div>
                      <p className="line-clamp-2 text-sm text-ink-muted sm:line-clamp-1">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            )
          })}
          {/* Unlocked Interactive Reading item */}
          <li>
            <Link
              to="/reading"
              className="group flex items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-subtle/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className={[
                    'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                    allReadingCompleted
                      ? 'bg-correct-bg text-correct'
                      : 'bg-accent-soft text-accent',
                  ].join(' ')}
                >
                  {allReadingCompleted ? (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <BookOpenText className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15px] font-semibold text-ink">
                      Đọc hiểu tương tác
                    </h3>
                    {allReadingCompleted ? (
                      <span className="rounded-full bg-correct-bg px-2 py-0.5 text-[11px] font-semibold text-correct">
                        Hoàn thành
                      </span>
                    ) : (
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent tabular-nums">
                        {completedReadingCount}/{TOTAL_READING_COUNT} bài
                      </span>
                    )}
                  </div>
                  <p className="line-clamp-2 text-sm text-ink-muted sm:line-clamp-1">
                    Đọc email, thông báo, hội thoại ngắn, bấm tra nghĩa tức thì
                    và lưu thẳng từ mới để ôn.
                  </p>
                </div>
              </div>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink"
                aria-hidden="true"
              />
            </Link>
          </li>
          {/* Unlocked Listening Practice item */}
          <li>
            <Link
              to="/listening"
              className="group flex items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-subtle/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className={[
                    'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                    allListeningCompleted
                      ? 'bg-correct-bg text-correct'
                      : 'bg-accent-soft text-accent',
                  ].join(' ')}
                >
                  {allListeningCompleted ? (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Headphones className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15px] font-semibold text-ink">
                      Luyện nghe tương tác
                    </h3>
                    {allListeningCompleted ? (
                      <span className="rounded-full bg-correct-bg px-2 py-0.5 text-[11px] font-semibold text-correct">
                        Hoàn thành
                      </span>
                    ) : (
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent tabular-nums">
                        {completedListeningCount}/{TOTAL_LISTENING_COUNT} bài
                      </span>
                    )}
                  </div>
                  <p className="line-clamp-2 text-sm text-ink-muted sm:line-clamp-1">
                    Nghe chép chính tả từng câu ngắn và nghe mô tả tranh chuẩn
                    TOEIC Part 1 để nâng phản xạ nghe.
                  </p>
                </div>
              </div>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink"
                aria-hidden="true"
              />
            </Link>
          </li>
        </ul>

        {/* Upcoming modules preview */}
        <div className="grid grid-cols-1 gap-3">
          {UPCOMING_STAGES.map((stage) => {
            const Icon = stage.icon
            return (
              <div
                key={stage.id}
                className="flex items-start gap-3 rounded-2xl border border-dashed border-line bg-card/60 px-4 py-3.5"
              >
                <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-subtle text-ink-muted">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-ink">
                      {stage.title}
                    </h3>
                    <span className="rounded-full bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                      Sắp mở
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    {stage.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
