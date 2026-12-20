import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Lightbulb,
  RotateCcw,
  Volume2,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { FocusLayout } from '../components/FocusLayout'
import {
  SAVED_READING_TOPIC_ID,
  savedVocabToCard,
} from '../data/readingLoader'
import {
  getPartOfSpeechLabelVi,
  getVocabCardById,
  getVocabTopicById,
  VOCAB_CARDS,
} from '../data/vocabLoader'
import {
  db,
  getOrInitSettings,
  saveVocabReviewState,
  updateUserSettings,
} from '../db/database'
import { useLiveQuery } from '../hooks/useLiveQuery'
import type { SpeechRate } from '../types/settings'
import type { SrsRating, SrsReviewState, VocabCard } from '../types/vocab'
import { isSpeechSupported, speakEnglish, stopSpeaking } from '../utils/speech'
import {
  calculateNextSrsState,
  formatIntervalVi,
  getCardDisplayBucket,
  getRatingIntervalPreview,
} from '../utils/srs'

type StudyMode = 'review' | 'new' | 'all' | 'single'

interface QueueEntry {
  card: VocabCard
  requeued: boolean
}

interface SessionSummary {
  totalReviewed: number
  counts: Record<SrsRating, number>
}

interface RatingOptionConfig {
  rating: SrsRating
  shortcut: '1' | '2' | '3' | '4'
  label: string
  buttonClass: string
}

const NEW_SESSION_BATCH_LIMIT = 10

const RATING_OPTIONS: readonly RatingOptionConfig[] = [
  {
    rating: 'again',
    shortcut: '1',
    label: 'Quên',
    buttonClass:
      'border-wrong/35 bg-wrong-bg/70 text-wrong hover:border-wrong/60 hover:bg-wrong-bg',
  },
  {
    rating: 'hard',
    shortcut: '2',
    label: 'Khó',
    buttonClass:
      'border-line bg-page text-ink hover:border-accent/40 hover:bg-subtle',
  },
  {
    rating: 'good',
    shortcut: '3',
    label: 'Tốt',
    buttonClass:
      'border-accent/45 bg-accent-soft text-accent hover:border-accent hover:bg-accent hover:text-accent-ink',
  },
  {
    rating: 'easy',
    shortcut: '4',
    label: 'Dễ',
    buttonClass:
      'border-correct/40 bg-correct-bg/75 text-correct hover:border-correct/70 hover:bg-correct-bg',
  },
]

const MODE_LABELS: Record<StudyMode, string> = {
  review: 'Ôn tập hôm nay',
  new: 'Học từ mới',
  all: 'Ôn luyện tự do',
  single: 'Luyện tập thẻ từ',
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function renderHighlightedExample(sentence: string, word: string): ReactNode {
  const trimmed = word.trim()
  if (!trimmed) return sentence

  const matcher = new RegExp(`\\b(${escapeRegExp(trimmed)})\\b`, 'gi')
  const parts = sentence.split(matcher)
  if (parts.length <= 1) return sentence

  const targetLower = trimmed.toLowerCase()
  return parts.map((part, idx) =>
    part.toLowerCase() === targetLower ? (
      <mark
        key={`${idx}-${part}`}
        className="rounded-md bg-accent-soft px-1.5 py-0.5 font-semibold text-accent"
      >
        {part}
      </mark>
    ) : (
      part
    ),
  )
}

function buildInitialQueue(
  modeParam: string | null,
  cardIdParam: string | null,
  topicIdParam: string | null,
  srsStates: SrsReviewState[],
  savedCards: readonly VocabCard[],
  nowMs: number,
): { mode: StudyMode; queue: QueueEntry[]; stateMap: Map<string, SrsReviewState> } {
  const stateMap = new Map<string, SrsReviewState>()
  for (const record of srsStates) {
    stateMap.set(record.cardId, record)
  }

  if (cardIdParam) {
    const singleCard =
      getVocabCardById(cardIdParam) ??
      savedCards.find((card) => card.id === cardIdParam)
    return {
      mode: 'single',
      queue: singleCard ? [{ card: singleCard, requeued: false }] : [],
      stateMap,
    }
  }

  const isSavedTopic = topicIdParam === SAVED_READING_TOPIC_ID
  const topic =
    topicIdParam && !isSavedTopic ? getVocabTopicById(topicIdParam) : undefined
  const pool: readonly VocabCard[] = isSavedTopic
    ? savedCards
    : topic
      ? topic.cards
      : [...VOCAB_CARDS, ...savedCards]

  const dueCards: VocabCard[] = []
  const unlearnedCards: VocabCard[] = []

  for (const card of pool) {
    const bucket = getCardDisplayBucket(stateMap.get(card.id), nowMs)
    if (bucket === 'due') {
      dueCards.push(card)
    } else if (bucket === 'unlearned') {
      unlearnedCards.push(card)
    }
  }

  dueCards.sort((a, b) => {
    const aTime = new Date(stateMap.get(a.id)?.dueDate ?? 0).getTime()
    const bTime = new Date(stateMap.get(b.id)?.dueDate ?? 0).getTime()
    return aTime - bTime
  })

  let resolvedMode: StudyMode
  if (modeParam === 'review' || modeParam === 'new' || modeParam === 'all') {
    resolvedMode = modeParam
  } else if (dueCards.length > 0) {
    resolvedMode = 'review'
  } else if (unlearnedCards.length > 0) {
    resolvedMode = 'new'
  } else {
    resolvedMode = 'all'
  }

  let selectedCards: readonly VocabCard[]
  if (resolvedMode === 'review') {
    selectedCards = dueCards
  } else if (resolvedMode === 'new') {
    selectedCards = unlearnedCards.slice(0, NEW_SESSION_BATCH_LIMIT)
  } else {
    selectedCards = pool
  }

  return {
    mode: resolvedMode,
    queue: selectedCards.map((card) => ({ card, requeued: false })),
    stateMap,
  }
}

interface VocabularyFocusSessionProps {
  modeParam: string | null
  cardIdParam: string | null
  topicIdParam: string | null
  initialSrsStates: SrsReviewState[]
  savedCards: readonly VocabCard[]
  initialNowMs: number
  remainingUnlearnedAfterSession: number
  remainingDueAfterSession: number
  onRestartMode: (nextMode: 'review' | 'new' | 'all') => void
}

function VocabularyFocusSession({
  modeParam,
  cardIdParam,
  topicIdParam,
  initialSrsStates,
  savedCards,
  initialNowMs,
  remainingUnlearnedAfterSession,
  remainingDueAfterSession,
  onRestartMode,
}: VocabularyFocusSessionProps) {
  const navigate = useNavigate()
  const settings = useLiveQuery(() => getOrInitSettings(), [], null)

  const isSavedTopic = topicIdParam === SAVED_READING_TOPIC_ID
  const activeTopic =
    topicIdParam && !isSavedTopic ? getVocabTopicById(topicIdParam) : undefined
  const activePoolCount = isSavedTopic
    ? savedCards.length
    : activeTopic
      ? activeTopic.cards.length
      : VOCAB_CARDS.length + savedCards.length
  const exitPath = isSavedTopic
    ? `/vocabulary?topic=${SAVED_READING_TOPIC_ID}`
    : '/vocabulary'

  const [initialSession] = useState(() =>
    buildInitialQueue(
      modeParam,
      cardIdParam,
      topicIdParam,
      initialSrsStates,
      savedCards,
      initialNowMs,
    ),
  )
  const initialMode = initialSession.mode
  const initialTotal = initialSession.queue.length

  const [queue, setQueue] = useState<QueueEntry[]>(() => initialSession.queue)
  const [stateMap, setStateMap] = useState<Map<string, SrsReviewState>>(
    () => initialSession.stateMap,
  )
  const [completedCount, setCompletedCount] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [rateOverride, setRateOverride] = useState<SpeechRate | null>(null)
  const [speakingTarget, setSpeakingTarget] = useState<
    'word' | 'example' | null
  >(null)
  const [liveStatus, setLiveStatus] = useState('')
  const [summary, setSummary] = useState<SessionSummary>({
    totalReviewed: 0,
    counts: { again: 0, hard: 0, good: 0, easy: 0 },
  })

  const currentEntry = queue[0] ?? null
  const isComplete = initialTotal > 0 && currentEntry === null
  const speechAvailable = isSpeechSupported()
  const speechRate: SpeechRate = rateOverride ?? settings?.speechRate ?? 1.0

  const isSavingRef = useRef(false)

  useEffect(() => {
    return () => {
      stopSpeaking()
    }
  }, [])

  const handleRateChange = (
    nextRate: SpeechRate,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    if (event.detail > 0) {
      event.currentTarget.blur()
    }
    setRateOverride(nextRate)
    void updateUserSettings({ speechRate: nextRate })
  }

  const handleSpeak = useCallback(
    (
      text: string,
      target: 'word' | 'example',
      event?: MouseEvent<HTMLButtonElement>,
    ) => {
      if (event && event.detail > 0) {
        event.currentTarget.blur()
      }
      if (!speechAvailable) return
      stopSpeaking()
      setSpeakingTarget(null)

      speakEnglish(text, {
        rate: speechRate,
        preferredVoiceName: settings?.preferredVoiceName,
        onStart: () => setSpeakingTarget(target),
        onEnd: () => setSpeakingTarget(null),
        onError: () => setSpeakingTarget(null),
      })
    },
    [speechAvailable, speechRate, settings?.preferredVoiceName],
  )

  const handleFlip = useCallback(() => {
    setIsFlipped(true)
  }, [])

  const handleRateCard = useCallback(
    async (rating: SrsRating) => {
      if (!currentEntry || !isFlipped || isSavingRef.current) return
      isSavingRef.current = true
      setIsSaving(true)
      stopSpeaking()
      setSpeakingTarget(null)

      const card = currentEntry.card
      const existing = stateMap.get(card.id)
      const nextState = calculateNextSrsState(card.id, existing, rating)

      try {
        await saveVocabReviewState(nextState)

        setStateMap((prev) => {
          const next = new Map(prev)
          next.set(card.id, nextState)
          return next
        })

        setSummary((prev) => ({
          totalReviewed: prev.totalReviewed + 1,
          counts: {
            ...prev.counts,
            [rating]: prev.counts[rating] + 1,
          },
        }))

        if (rating === 'again') {
          setQueue((prev) => {
            const rest = prev.slice(1)
            const insertIndex = Math.min(2, rest.length)
            const nextQueue = [...rest]
            nextQueue.splice(insertIndex, 0, { card, requeued: true })
            return nextQueue
          })
          setLiveStatus(
            `Sẽ hiện lại từ “${card.word}” trong phiên này để bạn ghi nhớ kỹ hơn.`,
          )
        } else {
          setQueue((prev) => prev.slice(1))
          setCompletedCount((prev) => prev + 1)
          setLiveStatus(
            `Đã lưu “${card.word}” · Hẹn ôn sau ${formatIntervalVi(nextState.intervalDays)}.`,
          )
        }

        setIsFlipped(false)
      } finally {
        isSavingRef.current = false
        setIsSaving(false)
      }
    },
    [currentEntry, isFlipped, stateMap],
  )

  // Keyboard shortcuts: Space to flip, 1-4 to rate, Esc to exit
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return

      const target = event.target as HTMLElement | null
      const tagName = target?.tagName
      if (
        target &&
        (tagName === 'INPUT' ||
          tagName === 'TEXTAREA' ||
          tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }

      if (event.key === 'Escape') {
        navigate(exitPath)
        return
      }

      if (isComplete || !currentEntry) return

      if (event.code === 'Space') {
        if (tagName === 'BUTTON' || tagName === 'A') return
        event.preventDefault()
        if (!isFlipped) {
          handleFlip()
        }
        return
      }

      if (isFlipped && !isSaving) {
        if (event.key === '1') {
          event.preventDefault()
          void handleRateCard('again')
        } else if (event.key === '2') {
          event.preventDefault()
          void handleRateCard('hard')
        } else if (event.key === '3') {
          event.preventDefault()
          void handleRateCard('good')
        } else if (event.key === '4') {
          event.preventDefault()
          void handleRateCard('easy')
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    navigate,
    exitPath,
    isComplete,
    currentEntry,
    isFlipped,
    isSaving,
    handleFlip,
    handleRateCard,
  ])

  const intervalPreviews = useMemo(() => {
    if (!currentEntry) {
      return {
        again: 'Ôn lại ngay',
        hard: '1 ngày',
        good: '3 ngày',
        easy: '6 ngày',
      }
    }
    const existing = stateMap.get(currentEntry.card.id)
    return {
      again: getRatingIntervalPreview(currentEntry.card.id, existing, 'again'),
      hard: getRatingIntervalPreview(currentEntry.card.id, existing, 'hard'),
      good: getRatingIntervalPreview(currentEntry.card.id, existing, 'good'),
      easy: getRatingIntervalPreview(currentEntry.card.id, existing, 'easy'),
    }
  }, [currentEntry, stateMap])

  const progressPercent =
    initialTotal > 0 ? Math.round((completedCount / initialTotal) * 100) : 100

  // Empty queue state (e.g. navigated directly to ?mode=review when 0 due)
  if (initialTotal === 0) {
    return (
      <FocusLayout
        exitTo={exitPath}
        exitLabel="Từ vựng"
        progressPercent={100}
        progressLabel="Tiến độ phiên học từ vựng"
        statusText={MODE_LABELS[initialMode]}
      >
        <section className="rounded-2xl border border-line bg-card p-8 text-center space-y-4">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-correct-bg text-correct">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="text-xl font-bold text-ink">
            {initialMode === 'review'
              ? 'Hôm nay bạn không còn từ nào cần ôn!'
              : initialMode === 'new'
                ? 'Bạn đã mở học hết các từ mới rồi!'
                : 'Không tìm thấy thẻ từ vựng này'}
          </h1>
          <p className="mx-auto max-w-md text-base text-ink-muted">
            {initialMode === 'review'
              ? 'Toàn bộ lịch nhắc hôm nay đã hoàn tất. Bạn có thể học thêm từ mới hoặc quay lại danh sách từ vựng.'
              : 'Hãy chọn ôn luyện lại toàn bộ thẻ hoặc quay về trang Từ vựng.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {remainingUnlearnedAfterSession > 0 ? (
              <button
                type="button"
                onClick={() => onRestartMode('new')}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span>Học từ mới ngay</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onRestartMode('all')}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isSavedTopic
                    ? `Ôn luyện toàn bộ ${activePoolCount} từ đã lưu`
                    : activeTopic
                      ? `Ôn luyện toàn bộ ${activePoolCount} từ của chủ đề`
                      : `Ôn luyện toàn bộ ${activePoolCount} từ`}
                </span>
              </button>
            )}
            <Link
              to={exitPath}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-page px-5 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Quay lại Từ vựng</span>
            </Link>
          </div>
        </section>
      </FocusLayout>
    )
  }

  // Session completion screen
  if (isComplete) {
    return (
      <FocusLayout
        exitTo={exitPath}
        exitLabel="Từ vựng"
        progressPercent={100}
        progressLabel="Hoàn thành phiên học từ vựng"
        statusText={`Hoàn thành ${initialTotal}/${initialTotal} thẻ`}
      >
        <section className="rounded-2xl border border-line bg-card p-7 sm:p-8 text-center space-y-6">
          <div className="space-y-3">
            <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-correct-bg text-correct">
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              Hoàn thành phiên học!
            </h1>
            <p className="mx-auto max-w-md text-base text-ink-muted">
              Bạn vừa luyện xong{' '}
              <strong className="font-semibold text-ink tabular-nums">
                {initialTotal}
              </strong>{' '}
              thẻ từ vựng. Lịch nhắc ôn tiếp theo đã được tự động lưu trên máy của
              bạn.
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-page p-3.5">
              <dt className="text-xs font-medium text-wrong">Quên</dt>
              <dd className="mt-1 text-xl font-bold text-ink tabular-nums">
                {summary.counts.again}
              </dd>
            </div>
            <div className="rounded-xl bg-page p-3.5">
              <dt className="text-xs font-medium text-ink-muted">Khó</dt>
              <dd className="mt-1 text-xl font-bold text-ink tabular-nums">
                {summary.counts.hard}
              </dd>
            </div>
            <div className="rounded-xl bg-page p-3.5">
              <dt className="text-xs font-medium text-accent">Tốt</dt>
              <dd className="mt-1 text-xl font-bold text-ink tabular-nums">
                {summary.counts.good}
              </dd>
            </div>
            <div className="rounded-xl bg-page p-3.5">
              <dt className="text-xs font-medium text-correct">Dễ</dt>
              <dd className="mt-1 text-xl font-bold text-ink tabular-nums">
                {summary.counts.easy}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap justify-center gap-3 pt-1">
            {remainingDueAfterSession > 0 ? (
              <button
                type="button"
                onClick={() => onRestartMode('review')}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span>Ôn tiếp {remainingDueAfterSession} từ đến hẹn</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : remainingUnlearnedAfterSession > 0 ? (
              <button
                type="button"
                onClick={() => onRestartMode('new')}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span>
                  Học tiếp {Math.min(remainingUnlearnedAfterSession, NEW_SESSION_BATCH_LIMIT)}{' '}
                  từ mới
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}

            <Link
              to={exitPath}
              className={[
                'inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                remainingDueAfterSession === 0 &&
                remainingUnlearnedAfterSession === 0
                  ? 'bg-accent text-accent-ink hover:bg-accent-hover'
                  : 'border border-line bg-page text-ink hover:bg-subtle',
              ].join(' ')}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Quay lại trang Từ vựng</span>
            </Link>
          </div>
        </section>
      </FocusLayout>
    )
  }

  const card = currentEntry.card

  return (
    <FocusLayout
      exitTo={exitPath}
      exitLabel="Từ vựng"
      progressPercent={progressPercent}
      progressLabel="Tiến độ phiên học từ vựng"
      statusText={`Đã xong ${completedCount}/${initialTotal} · Còn ${queue.length} thẻ`}
    >
      <article className="space-y-5">
        {/* Session Context & Speech Speed Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
              {MODE_LABELS[initialMode]}
            </span>
            {isSavedTopic ? (
              <span className="rounded-full bg-subtle px-3 py-1 text-xs font-medium text-ink-muted">
                Từ đã lưu khi đọc
              </span>
            ) : activeTopic ? (
              <span className="rounded-full bg-subtle px-3 py-1 text-xs font-medium text-ink-muted">
                Chủ đề {activeTopic.order}: {activeTopic.titleVi}
              </span>
            ) : null}
            {currentEntry.requeued ? (
              <span className="rounded-full bg-wrong-bg px-3 py-1 text-xs font-semibold text-wrong">
                Ôn lại trong phiên
              </span>
            ) : null}
          </div>

          <div
            role="group"
            aria-label="Chọn tốc độ phát âm"
            className="inline-flex items-center gap-1 rounded-xl border border-line bg-card p-1"
          >
            {([0.75, 1.0] as const).map((rate) => {
              const active = speechRate === rate
              return (
                <button
                  key={rate}
                  type="button"
                  aria-pressed={active}
                  onClick={(event) => handleRateChange(rate, event)}
                  className={[
                    'rounded-lg px-3 py-1.5 text-xs font-semibold tabular-nums transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    active
                      ? 'bg-accent-soft text-accent'
                      : 'text-ink-muted hover:text-ink',
                  ].join(' ')}
                >
                  {rate === 0.75 ? '0.75x Chậm' : '1.0x Chuẩn'}
                </button>
              )
            })}
          </div>
        </div>

        {/* Flashcard Container */}
        <section
          aria-label="Thẻ học từ vựng"
          className="rounded-2xl border border-line bg-card p-6 sm:p-8 space-y-6"
        >
          {/* FRONT OF CARD */}
          <div className="space-y-5 text-center">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="rounded-full bg-subtle px-3 py-1 text-xs font-semibold text-ink-muted">
                {card.partOfSpeech} · {getPartOfSpeechLabelVi(card.partOfSpeech)}
              </span>
              <span className="rounded-full bg-page border border-line px-2.5 py-1 text-xs font-medium text-ink-muted">
                Trình độ {card.level}
              </span>
            </div>

            <div className="space-y-2 py-1">
              <h1
                translate="no"
                className="text-4xl font-bold tracking-tight text-ink sm:text-5xl break-words"
              >
                {card.word}
              </h1>
              <p
                translate="no"
                className="font-ipa text-xl font-medium text-accent sm:text-2xl"
              >
                {card.ipa}
              </p>
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                disabled={!speechAvailable}
                onClick={(event) => handleSpeak(card.word, 'word', event)}
                aria-label={`Nghe phát âm từ ${card.word}`}
                className={[
                  'inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card',
                  speakingTarget === 'word'
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line bg-page text-ink hover:border-accent/40 hover:bg-subtle',
                ].join(' ')}
              >
                <Volume2 className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>
                  {speakingTarget === 'word' ? 'Đang đọc…' : 'Nghe phát âm'}
                </span>
              </button>
            </div>
          </div>

          {/* FLIP TRIGGER OR BACK OF CARD */}
          {!isFlipped ? (
            <div className="border-t border-line pt-6 text-center space-y-3">
              <p className="text-sm text-ink-muted">
                Hãy thử nhớ nghĩa tiếng Việt của từ này trước khi lật thẻ.
              </p>
              <button
                type="button"
                onClick={handleFlip}
                className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-accent px-6 text-base font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover sm:w-auto sm:min-w-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>Lật xem nghĩa</span>
                <kbd className="hidden rounded-md bg-black/15 px-2 py-0.5 font-ipa text-xs font-medium sm:inline-block">
                  Space
                </kbd>
              </button>
            </div>
          ) : (
            <div className="space-y-5 border-t border-line pt-6">
              {/* Vietnamese Meaning */}
              <div className="text-center space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Nghĩa tiếng Việt
                </p>
                <p className="text-2xl font-bold text-ink">{card.meaningVi}</p>
              </div>

              {/* Example Sentence + Audio */}
              <div className="rounded-xl border border-line bg-page p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    Câu ví dụ thực tế
                  </span>
                  <button
                    type="button"
                    disabled={!speechAvailable}
                    onClick={(event) =>
                      handleSpeak(card.exampleEn, 'example', event)
                    }
                    aria-label="Nghe đọc cả câu ví dụ tiếng Anh"
                    className={[
                      'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                      speakingTarget === 'example'
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-line bg-card text-ink hover:border-accent/40 hover:bg-subtle',
                    ].join(' ')}
                  >
                    <Volume2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>
                      {speakingTarget === 'example'
                        ? 'Đang đọc câu…'
                        : 'Nghe cả câu'}
                    </span>
                  </button>
                </div>

                <p
                  translate="no"
                  className="text-[17px] leading-[1.7] text-ink"
                >
                  {renderHighlightedExample(card.exampleEn, card.word)}
                </p>
                <p className="text-[15px] leading-relaxed text-ink-muted">
                  {card.exampleVi}
                </p>
              </div>

              {/* Quick Memory Tip */}
              {card.memoryTipVi ? (
                <div className="flex items-start gap-3 rounded-xl border border-line bg-page px-4 py-3.5">
                  <Lightbulb
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-semibold text-ink">
                      Mẹo nhớ nhanh
                    </p>
                    <p className="text-sm leading-relaxed text-ink-muted">
                      {card.memoryTipVi}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </section>

        {/* 4 Memory Rating Buttons (shown after flipping) */}
        {isFlipped ? (
          <section
            aria-label="Đánh giá mức độ ghi nhớ"
            className="space-y-3"
          >
            <p className="text-center text-sm font-medium text-ink-muted">
              Bạn nhớ từ này ở mức nào? Chọn để hệ thống tự hẹn ngày ôn lại:
            </p>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {RATING_OPTIONS.map((option) => (
                <button
                  key={option.rating}
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleRateCard(option.rating)}
                  className={[
                    'flex flex-col items-center justify-center gap-1 rounded-2xl border px-3 py-3.5 text-center transition-colors duration-150 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page',
                    option.buttonClass,
                  ].join(' ')}
                >
                  <div className="flex items-center gap-1.5">
                    <kbd className="rounded border border-current/25 px-1.5 py-0.5 font-ipa text-[11px] font-semibold opacity-80">
                      {option.shortcut}
                    </kbd>
                    <span className="text-base font-bold">{option.label}</span>
                  </div>
                  <span className="text-xs font-medium opacity-85 tabular-nums">
                    {intervalPreviews[option.rating]}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {/* Polite status + Keyboard shortcut legend */}
        <div className="space-y-2 pt-1 text-center">
          <p
            role="status"
            aria-live="polite"
            className="min-h-5 text-sm text-accent"
          >
            {liveStatus}
          </p>

          <p className="text-xs text-ink-muted">
            Phím tắt:{' '}
            <kbd className="rounded border border-line bg-card px-1.5 py-0.5 font-ipa">
              Space
            </kbd>{' '}
            lật thẻ ·{' '}
            <kbd className="rounded border border-line bg-card px-1.5 py-0.5 font-ipa">
              1
            </kbd>{' '}
            Quên ·{' '}
            <kbd className="rounded border border-line bg-card px-1.5 py-0.5 font-ipa">
              2
            </kbd>{' '}
            Khó ·{' '}
            <kbd className="rounded border border-line bg-card px-1.5 py-0.5 font-ipa">
              3
            </kbd>{' '}
            Tốt ·{' '}
            <kbd className="rounded border border-line bg-card px-1.5 py-0.5 font-ipa">
              4
            </kbd>{' '}
            Dễ ·{' '}
            <kbd className="rounded border border-line bg-card px-1.5 py-0.5 font-ipa">
              Esc
            </kbd>{' '}
            thoát
          </p>
        </div>
      </article>
    </FocusLayout>
  )
}

export function VocabularyFocusPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const modeParam = searchParams.get('mode')
  const cardIdParam = searchParams.get('card')
  const topicIdParam = searchParams.get('topic')

  const [sessionNonce, setSessionNonce] = useState(0)
  const srsSnapshot = useLiveQuery<{
    items: SrsReviewState[]
    savedCards: VocabCard[]
    nowMs: number
  } | null>(
    async () => {
      const [items, savedRecords] = await Promise.all([
        db.srsStates.toArray(),
        db.savedVocab.orderBy('savedAt').reverse().toArray(),
      ])
      return {
        items,
        savedCards: savedRecords.map(savedVocabToCard),
        nowMs: Date.now(),
      }
    },
    [],
    null,
  )

  const sessionKey = `${modeParam ?? ''}|${cardIdParam ?? ''}|${topicIdParam ?? ''}|${sessionNonce}`

  const { remainingDueCount, remainingUnlearnedCount } = useMemo(() => {
    if (!srsSnapshot) {
      return { remainingDueCount: 0, remainingUnlearnedCount: 0 }
    }
    const map = new Map<string, SrsReviewState>()
    for (const item of srsSnapshot.items) {
      map.set(item.cardId, item)
    }
    const isSavedTopic = topicIdParam === SAVED_READING_TOPIC_ID
    const activeTopic =
      topicIdParam && !isSavedTopic ? getVocabTopicById(topicIdParam) : undefined
    const pool: readonly VocabCard[] = isSavedTopic
      ? srsSnapshot.savedCards
      : activeTopic
        ? activeTopic.cards
        : [...VOCAB_CARDS, ...srsSnapshot.savedCards]
    let due = 0
    let unlearned = 0
    for (const card of pool) {
      const bucket = getCardDisplayBucket(map.get(card.id), srsSnapshot.nowMs)
      if (bucket === 'due') due += 1
      else if (bucket === 'unlearned') unlearned += 1
    }
    return { remainingDueCount: due, remainingUnlearnedCount: unlearned }
  }, [srsSnapshot, topicIdParam])

  if (srsSnapshot === null) {
    return (
      <FocusLayout
        exitTo="/vocabulary"
        exitLabel="Từ vựng"
        progressPercent={0}
        progressLabel="Đang chuẩn bị thẻ từ vựng"
      >
        <div className="flex min-h-48 items-center justify-center rounded-2xl border border-line bg-card p-8 text-sm text-ink-muted">
          Đang chuẩn bị thẻ từ vựng…
        </div>
      </FocusLayout>
    )
  }

  const handleRestartMode = (nextMode: 'review' | 'new' | 'all') => {
    const nextParams: Record<string, string> = { mode: nextMode }
    if (topicIdParam) {
      nextParams.topic = topicIdParam
    }
    setSearchParams(nextParams, { replace: true })
    setSessionNonce((n) => n + 1)
  }

  return (
    <VocabularyFocusSession
      key={sessionKey}
      modeParam={modeParam}
      cardIdParam={cardIdParam}
      topicIdParam={topicIdParam}
      initialSrsStates={srsSnapshot.items}
      savedCards={srsSnapshot.savedCards}
      initialNowMs={srsSnapshot.nowMs}
      remainingUnlearnedAfterSession={remainingUnlearnedCount}
      remainingDueAfterSession={remainingDueCount}
      onRestartMode={handleRestartMode}
    />
  )
}
