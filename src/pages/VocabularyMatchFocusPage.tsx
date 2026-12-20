import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  RotateCcw,
  Shuffle,
  Target,
  Volume2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FocusLayout } from '../components/FocusLayout'
import {
  SAVED_READING_TOPIC_ID,
  savedVocabToCard,
} from '../data/readingLoader'
import {
  getVocabTopicById,
  VOCAB_CARDS,
} from '../data/vocabLoader'
import {
  db,
  getOrInitSettings,
  recordDailyActivity,
  updateUserSettings,
} from '../db/database'
import { useLiveQuery } from '../hooks/useLiveQuery'
import type { SpeechRate } from '../types/settings'
import type { VocabCard } from '../types/vocab'
import {
  getSavedSfxPreference,
  playMatchChime,
  playRoundCompleteChime,
  saveSfxPreference,
} from '../utils/soundEffects'
import { isSpeechSupported, speakEnglish, stopSpeaking } from '../utils/speech'

const PAIRS_PER_ROUND = 6
const WRONG_FLASH_MS = 420
const CORRECT_FLASH_MS = 380

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

function formatDurationMMSS(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

interface RoundDeck {
  roundCards: VocabCard[]
  leftCards: VocabCard[]
  rightCards: VocabCard[]
}

function buildRoundDeck(
  pool: readonly VocabCard[],
  previousIds: ReadonlySet<string>,
): RoundDeck {
  if (pool.length < PAIRS_PER_ROUND) {
    return { roundCards: [], leftCards: [], rightCards: [] }
  }

  // Prefer words not seen in the immediately preceding round when pool allows
  const fresh = pool.filter((card) => !previousIds.has(card.id))
  const seen = pool.filter((card) => previousIds.has(card.id))
  const picked = [
    ...shuffleArray(fresh),
    ...shuffleArray(seen),
  ].slice(0, PAIRS_PER_ROUND)

  const leftCards = shuffleArray(picked)
  let rightCards = shuffleArray(picked)

  // Avoid an accidentally identical row order if possible
  if (
    rightCards.length > 1 &&
    rightCards.every((card, idx) => card.id === leftCards[idx].id)
  ) {
    rightCards = [...rightCards.slice(1), rightCards[0]]
  }

  return {
    roundCards: picked,
    leftCards,
    rightCards,
  }
}

interface MatchRoundProps {
  sourceLabel: string
  pool: readonly VocabCard[]
  roundSeed: number
  previousRoundIds: ReadonlySet<string>
  onStartNewRound: (usedIds: string[]) => void
}

function MatchPairsSession({
  sourceLabel,
  pool,
  roundSeed,
  previousRoundIds,
  onStartNewRound,
}: MatchRoundProps) {
  const settings = useLiveQuery(() => getOrInitSettings(), [], null)
  const [deck] = useState<RoundDeck>(() =>
    buildRoundDeck(pool, previousRoundIds),
  )

  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null)
  const [selectedRightId, setSelectedRightId] = useState<string | null>(null)
  const [matchedIds, setMatchedIds] = useState<Set<string>>(() => new Set())
  const [flashingCorrectId, setFlashingCorrectId] = useState<string | null>(
    null,
  )
  const [wrongPair, setWrongPair] = useState<{
    leftId: string
    rightId: string
  } | null>(null)
  const [wrongAttempts, setWrongAttempts] = useState(0)
  const [elapsedSec, setElapsedSec] = useState(0)
  const [isRoundDone, setIsRoundDone] = useState(false)
  const [liveAnnouncement, setLiveAnnouncement] = useState('')

  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() =>
    getSavedSfxPreference(),
  )
  const [rateOverride, setRateOverride] = useState<SpeechRate | null>(null)
  const [speakingCardId, setSpeakingCardId] = useState<string | null>(null)

  const wrongTimerRef = useRef<number | null>(null)
  const correctTimerRef = useRef<number | null>(null)
  const finishTimerRef = useRef<number | null>(null)
  const recordedActivityRef = useRef(false)

  const speechAvailable = isSpeechSupported()
  const speechRate: SpeechRate = rateOverride ?? settings?.speechRate ?? 1.0
  const preferredVoiceName = settings?.preferredVoiceName ?? ''

  // Elapsed timer while playing
  useEffect(() => {
    if (isRoundDone || deck.roundCards.length === 0) return
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [isRoundDone, deck.roundCards.length])

  // Cleanup timers and TTS on unmount
  useEffect(() => {
    return () => {
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current)
      }
      if (correctTimerRef.current !== null) {
        window.clearTimeout(correctTimerRef.current)
      }
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current)
      }
      stopSpeaking()
    }
  }, [])

  const speakWord = useCallback(
    (card: VocabCard) => {
      if (!speechAvailable) return
      stopSpeaking()
      speakEnglish(card.word, {
        rate: speechRate,
        preferredVoiceName,
        onStart: () => setSpeakingCardId(card.id),
        onEnd: () => setSpeakingCardId(null),
        onError: () => setSpeakingCardId(null),
      })
    },
    [speechAvailable, speechRate, preferredVoiceName],
  )

  const handleToggleSfx = () => {
    setSfxEnabled((prev) => {
      const next = !prev
      saveSfxPreference(next)
      return next
    })
  }

  const handleRateChange = (nextRate: SpeechRate) => {
    setRateOverride(nextRate)
    void updateUserSettings({ speechRate: nextRate })
  }

  const evaluatePair = useCallback(
    (leftId: string, rightId: string) => {
      if (leftId === rightId) {
        const matchedCard = deck.roundCards.find((c) => c.id === leftId)
        if (sfxEnabled) {
          playMatchChime()
        }

        const nextMatched = new Set(matchedIds)
        nextMatched.add(leftId)
        setMatchedIds(nextMatched)
        setSelectedLeftId(null)
        setSelectedRightId(null)
        setFlashingCorrectId(leftId)
        setLiveAnnouncement(
          matchedCard
            ? `Chính xác! ${matchedCard.word} nghĩa là ${matchedCard.meaningVi}.`
            : 'Chính xác!',
        )

        if (correctTimerRef.current !== null) {
          window.clearTimeout(correctTimerRef.current)
        }
        correctTimerRef.current = window.setTimeout(() => {
          setFlashingCorrectId(null)
        }, CORRECT_FLASH_MS)

        if (nextMatched.size === deck.roundCards.length) {
          if (!recordedActivityRef.current) {
            recordedActivityRef.current = true
            void recordDailyActivity(1)
          }
          finishTimerRef.current = window.setTimeout(() => {
            if (sfxEnabled) {
              playRoundCompleteChime()
            }
            setIsRoundDone(true)
          }, CORRECT_FLASH_MS + 80)
        }
      } else {
        setWrongAttempts((prev) => prev + 1)
        setWrongPair({ leftId, rightId })
        setSelectedLeftId(null)
        setSelectedRightId(null)
        setLiveAnnouncement('Chưa khớp cặp này, hãy thử chọn lại nhé.')

        if (wrongTimerRef.current !== null) {
          window.clearTimeout(wrongTimerRef.current)
        }
        wrongTimerRef.current = window.setTimeout(() => {
          setWrongPair(null)
        }, WRONG_FLASH_MS)
      }
    },
    [deck.roundCards, matchedIds, sfxEnabled],
  )

  const handleSelectLeft = (card: VocabCard) => {
    if (matchedIds.has(card.id) || wrongPair !== null || isRoundDone) return

    if (selectedLeftId === card.id) {
      setSelectedLeftId(null)
      return
    }

    speakWord(card)

    if (selectedRightId !== null) {
      evaluatePair(card.id, selectedRightId)
    } else {
      setSelectedLeftId(card.id)
    }
  }

  const handleSelectRight = (card: VocabCard) => {
    if (matchedIds.has(card.id) || wrongPair !== null || isRoundDone) return

    if (selectedRightId === card.id) {
      setSelectedRightId(null)
      return
    }

    if (selectedLeftId !== null) {
      evaluatePair(selectedLeftId, card.id)
    } else {
      setSelectedRightId(card.id)
    }
  }

  const totalPairs = deck.roundCards.length
  const matchedCount = matchedIds.size
  const progressPercent =
    totalPairs > 0 ? Math.round((matchedCount / totalPairs) * 100) : 100
  const accuracyPercent =
    totalPairs > 0
      ? Math.round((totalPairs / (totalPairs + wrongAttempts)) * 100)
      : 100

  // Completion Summary Screen
  if (isRoundDone) {
    return (
      <FocusLayout
        exitTo="/vocabulary?view=match"
        exitLabel="Từ vựng"
        progressPercent={100}
        progressLabel="Hoàn thành ván nối cặp từ"
        statusText={`Hoàn thành ${totalPairs}/${totalPairs} cặp`}
      >
        <article className="space-y-6">
          <section className="rounded-2xl border border-line bg-card p-6 sm:p-8 text-center space-y-5">
            <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-correct-bg text-correct">
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </span>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                {sourceLabel}
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-ink">
                Hoàn thành ván nối cặp!
              </h1>
              <p className="text-sm text-ink-muted">
                Đã ghi nhận thêm 1 hoạt động vào Nhịp học hằng ngày của bạn.
              </p>
            </div>

            <dl className="mx-auto grid max-w-md grid-cols-2 gap-3 text-left">
              <div className="rounded-xl border border-line bg-page p-3.5">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                  <Clock className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>Thời gian hoàn thành</span>
                </dt>
                <dd className="mt-1 text-2xl font-bold text-ink tabular-nums">
                  {formatDurationMMSS(elapsedSec)}
                </dd>
              </div>

              <div className="rounded-xl border border-line bg-page p-3.5">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                  <Target className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>Độ chính xác</span>
                </dt>
                <dd className="mt-1 text-2xl font-bold text-ink tabular-nums">
                  {accuracyPercent}%
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  onStartNewRound(deck.roundCards.map((card) => card.id))
                }
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Chơi ván mới</span>
              </button>

              <Link
                to="/vocabulary?view=match"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-page px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Shuffle className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Đổi nguồn từ</span>
              </Link>

              <Link
                to="/vocabulary"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-page px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Về trang Từ vựng</span>
              </Link>
            </div>
          </section>

          {/* 6-word quick glance review list with IPA */}
          <section
            aria-labelledby="round-review-heading"
            className="rounded-2xl border border-line bg-card p-5 sm:p-6 space-y-4"
          >
            <div className="space-y-0.5">
              <h2
                id="round-review-heading"
                className="text-base font-bold text-ink"
              >
                Liếc nhớ lại 6 từ vừa chơi
              </h2>
              <p className="text-xs text-ink-muted">
                Bấm biểu tượng loa để nghe lại phát âm chuẩn Anh-Mỹ.
              </p>
            </div>

            <ul className="divide-y divide-line">
              {deck.roundCards.map((card) => {
                const isSpeaking = speakingCardId === card.id
                return (
                  <li
                    key={card.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span
                          translate="no"
                          className="text-base font-bold text-ink"
                        >
                          {card.word}
                        </span>
                        <span
                          translate="no"
                          className="font-ipa text-sm font-medium text-accent"
                        >
                          {card.ipa}
                        </span>
                      </div>
                      <p className="text-sm text-ink-muted">{card.meaningVi}</p>
                    </div>

                    <button
                      type="button"
                      disabled={!speechAvailable}
                      onClick={() => speakWord(card)}
                      aria-label={`Nghe phát âm từ ${card.word}`}
                      className={[
                        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                        isSpeaking
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-line bg-page text-ink-muted hover:border-accent/40 hover:bg-subtle hover:text-ink',
                      ].join(' ')}
                    >
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        </article>
      </FocusLayout>
    )
  }

  return (
    <FocusLayout
      exitTo="/vocabulary?view=match"
      exitLabel="Từ vựng"
      progressPercent={progressPercent}
      progressLabel="Tiến độ nối cặp từ"
      statusText={`Đã nối ${matchedCount}/${totalPairs} · ${formatDurationMMSS(elapsedSec)}`}
    >
      <article className="space-y-5">
        {/* Compact Game Controls Bar */}
        <section
          aria-label="Điều khiển ván nối cặp"
          className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-line bg-card p-3 sm:p-3.5"
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
              {sourceLabel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-page border border-line px-2.5 py-1 text-xs font-semibold text-ink tabular-nums">
              <Clock className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>{formatDurationMMSS(elapsedSec)}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Speech speed control */}
            <div
              role="group"
              aria-label="Tốc độ đọc từ"
              className="inline-flex items-center gap-0.5 rounded-xl border border-line bg-page p-1"
            >
              {([0.75, 1.0] as const).map((rate) => {
                const active = speechRate === rate
                return (
                  <button
                    key={rate}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleRateChange(rate)}
                    className={[
                      'rounded-lg px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                      active
                        ? 'bg-accent-soft text-accent'
                        : 'text-ink-muted hover:text-ink',
                    ].join(' ')}
                  >
                    {rate === 0.75 ? '0.75x' : '1.0x'}
                  </button>
                )
              })}
            </div>

            {/* Web Audio Chime toggle */}
            <button
              type="button"
              aria-pressed={sfxEnabled}
              onClick={handleToggleSfx}
              aria-label={
                sfxEnabled
                  ? 'Tắt âm thanh hiệu ứng khi nối đúng'
                  : 'Bật âm thanh hiệu ứng khi nối đúng'
              }
              className={[
                'inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                sfxEnabled
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line bg-page text-ink-muted hover:bg-subtle hover:text-ink',
              ].join(' ')}
            >
              {sfxEnabled ? (
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{sfxEnabled ? 'Âm báo: Bật' : 'Âm báo: Tắt'}</span>
            </button>
          </div>
        </section>

        {/* Helper heading */}
        <header className="space-y-1 text-center">
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
            Nối cặp từ tiếng Anh – tiếng Việt
          </h1>
          <p className="text-sm text-ink-muted">
            Chọn 1 từ bên trái và nghĩa tương ứng bên phải (ván {roundSeed + 1}).
          </p>
        </header>

        {/* Two-Column Match Board */}
        <section
          aria-label="Bảng ghép cặp từ vựng"
          className="grid grid-cols-2 gap-2.5 sm:gap-4"
        >
          {/* Left Column: English words */}
          <div className="space-y-2.5 sm:space-y-3">
            <p className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Tiếng Anh
            </p>
            <ul className="space-y-2.5 sm:space-y-3">
              {deck.leftCards.map((card) => {
                const isMatched = matchedIds.has(card.id)
                const isFlashingCorrect = flashingCorrectId === card.id
                const isWrong = wrongPair?.leftId === card.id
                const isSelected = selectedLeftId === card.id

                let containerStyle =
                  'border-line bg-card text-ink hover:border-accent/45 hover:bg-subtle/40'
                if (isFlashingCorrect) {
                  containerStyle =
                    'border-correct/60 bg-correct-bg text-correct'
                } else if (isMatched) {
                  containerStyle =
                    'border-line/60 bg-page/60 text-ink-muted opacity-40'
                } else if (isWrong) {
                  containerStyle = 'border-wrong/65 bg-wrong-bg text-wrong'
                } else if (isSelected) {
                  containerStyle =
                    'border-accent bg-accent-soft text-accent ring-2 ring-accent/30'
                }

                return (
                  <li key={card.id}>
                    <div
                      className={[
                        'flex min-h-[68px] items-stretch rounded-2xl border transition-[background-color,border-color,opacity,color] duration-200 sm:min-h-[74px]',
                        containerStyle,
                      ].join(' ')}
                    >
                      <button
                        type="button"
                        disabled={isMatched}
                        aria-pressed={isSelected}
                        onClick={() => handleSelectLeft(card)}
                        className="flex min-w-0 flex-1 items-center gap-2 rounded-l-2xl px-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent disabled:cursor-default sm:px-4"
                      >
                        {isMatched && !isFlashingCorrect ? (
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-correct"
                            aria-hidden="true"
                          />
                        ) : null}
                        <span
                          lang="en"
                          translate="no"
                          className={[
                            'min-w-0 break-words text-[15px] font-bold leading-snug sm:text-base',
                            isMatched && !isFlashingCorrect
                              ? 'line-through'
                              : '',
                          ].join(' ')}
                        >
                          {card.word}
                        </span>
                      </button>

                      {/* Mini replay speaker button (valid sibling button) */}
                      {!isMatched ? (
                        <button
                          type="button"
                          disabled={!speechAvailable}
                          onClick={() => speakWord(card)}
                          aria-label={`Nghe phát âm từ ${card.word}`}
                          className="inline-flex w-10 shrink-0 items-center justify-center rounded-r-2xl border-l border-line/60 text-ink-muted transition-colors duration-150 hover:bg-subtle/70 hover:text-accent disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                        >
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          {/* Right Column: Shuffled Vietnamese meanings */}
          <div className="space-y-2.5 sm:space-y-3">
            <p className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Nghĩa tiếng Việt
            </p>
            <ul className="space-y-2.5 sm:space-y-3">
              {deck.rightCards.map((card) => {
                const isMatched = matchedIds.has(card.id)
                const isFlashingCorrect = flashingCorrectId === card.id
                const isWrong = wrongPair?.rightId === card.id
                const isSelected = selectedRightId === card.id

                let buttonStyle =
                  'border-line bg-card text-ink hover:border-accent/45 hover:bg-subtle/40'
                if (isFlashingCorrect) {
                  buttonStyle =
                    'border-correct/60 bg-correct-bg text-correct'
                } else if (isMatched) {
                  buttonStyle =
                    'border-line/60 bg-page/60 text-ink-muted opacity-40'
                } else if (isWrong) {
                  buttonStyle = 'border-wrong/65 bg-wrong-bg text-wrong'
                } else if (isSelected) {
                  buttonStyle =
                    'border-accent bg-accent-soft text-accent ring-2 ring-accent/30'
                }

                return (
                  <li key={card.id}>
                    <button
                      type="button"
                      disabled={isMatched}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectRight(card)}
                      className={[
                        'flex min-h-[68px] w-full items-center gap-2 rounded-2xl border px-3 py-3 text-left transition-[background-color,border-color,opacity,color] duration-200 disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-[74px] sm:px-4',
                        buttonStyle,
                      ].join(' ')}
                    >
                      {isMatched && !isFlashingCorrect ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-correct"
                          aria-hidden="true"
                        />
                      ) : null}
                      <span
                        className={[
                          'min-w-0 break-words text-[14px] font-medium leading-snug sm:text-[15px]',
                          isMatched && !isFlashingCorrect ? 'line-through' : '',
                        ].join(' ')}
                      >
                        {card.meaningVi}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </section>

        {/* Live Feedback Announcement */}
        <p
          role="status"
          aria-live="polite"
          className="min-h-5 text-center text-sm font-medium text-accent"
        >
          {liveAnnouncement}
        </p>
      </article>
    </FocusLayout>
  )
}

export function VocabularyMatchFocusPage() {
  const [searchParams] = useSearchParams()
  const sourceParam = searchParams.get('source') ?? 'all-core'

  const [roundSeed, setRoundSeed] = useState(0)
  const [previousRoundIds, setPreviousRoundIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  )

  const savedRecords = useLiveQuery(
    () => db.savedVocab.orderBy('savedAt').reverse().toArray(),
    [],
    null,
  )

  const { pool, sourceLabel } = useMemo(() => {
    if (sourceParam === SAVED_READING_TOPIC_ID) {
      const savedCards = (savedRecords ?? []).map(savedVocabToCard)
      return {
        pool: savedCards,
        sourceLabel: 'Từ đã lưu khi đọc',
      }
    }

    if (sourceParam === 'all-core') {
      return {
        pool: VOCAB_CARDS,
        sourceLabel: '100 từ cốt lõi',
      }
    }

    const topic = getVocabTopicById(sourceParam)
    if (topic) {
      return {
        pool: topic.cards,
        sourceLabel: `Chủ đề ${topic.order}: ${topic.titleVi}`,
      }
    }

    return {
      pool: VOCAB_CARDS,
      sourceLabel: '100 từ cốt lõi',
    }
  }, [sourceParam, savedRecords])

  if (sourceParam === SAVED_READING_TOPIC_ID && savedRecords === null) {
    return (
      <FocusLayout
        exitTo="/vocabulary?view=match"
        exitLabel="Từ vựng"
        progressPercent={0}
        progressLabel="Đang chuẩn bị ván nối cặp"
      >
        <div className="flex min-h-48 items-center justify-center rounded-2xl border border-line bg-card p-8 text-sm text-ink-muted">
          Đang chuẩn bị ván nối cặp…
        </div>
      </FocusLayout>
    )
  }

  if (pool.length < PAIRS_PER_ROUND) {
    return (
      <FocusLayout
        exitTo="/vocabulary?view=match"
        exitLabel="Từ vựng"
        progressPercent={0}
        progressLabel="Chưa đủ từ để bắt đầu ván nối cặp"
        statusText={sourceLabel}
      >
        <section className="rounded-2xl border border-line bg-card p-7 sm:p-8 text-center space-y-4">
          <h1 className="text-xl font-bold text-ink">
            Nhóm “{sourceLabel}” hiện mới có {pool.length}/{PAIRS_PER_ROUND} từ
          </h1>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-ink-muted">
            Mỗi ván Nối cặp từ cần ít nhất {PAIRS_PER_ROUND} từ để tạo bảng 6
            cặp. Bạn có thể đọc thêm bài ở mục Đọc hiểu để lưu thêm từ mới, hoặc
            chọn nguồn từ cốt lõi để chơi ngay nhé.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/vocabulary/match?source=all-core"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span>Chơi với 100 từ cốt lõi</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/reading"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-page px-5 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span>Mở Đọc hiểu để lưu thêm từ</span>
            </Link>
          </div>
        </section>
      </FocusLayout>
    )
  }

  const handleStartNewRound = (usedIds: string[]) => {
    setPreviousRoundIds(new Set(usedIds))
    setRoundSeed((prev) => prev + 1)
  }

  return (
    <MatchPairsSession
      key={`${sourceParam}-${roundSeed}`}
      sourceLabel={sourceLabel}
      pool={pool}
      roundSeed={roundSeed}
      previousRoundIds={previousRoundIds}
      onStartNewRound={handleStartNewRound}
    />
  )
}
