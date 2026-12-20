import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Lightbulb,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import { Link } from 'react-router-dom'
import { FocusLayout } from '../FocusLayout'
import {
  LISTENING_EXERCISES,
  TOTAL_LISTENING_COUNT,
} from '../../data/listeningLoader'
import { SAVED_READING_TOPIC_ID } from '../../data/readingLoader'
import { hasCoreVocabWord } from '../../data/vocabLoader'
import {
  db,
  getOrInitSettings,
  recordListeningResult,
  saveVocabFromReading,
  updateUserSettings,
} from '../../db/database'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import type {
  DictationExercise,
  ListeningIpaKeyword,
} from '../../types/listening'
import type { SpeechRate } from '../../types/settings'
import {
  compareDictationSentence,
  countSentenceWords,
  extractDisplayWords,
  findNextHintWordIndex,
  type DictationCheckResult,
} from '../../utils/dictationCompare'
import {
  canPlayListeningAudio,
  playListeningAudio,
  stopAllListeningAudio,
} from '../../utils/listeningAudio'
import {
  getSavedSfxPreference,
  playRoundCompleteChime,
} from '../../utils/soundEffects'
import { AudioEqualizer } from './AudioEqualizer'

interface DictationSessionViewProps {
  exercise: DictationExercise
}

export function DictationSessionView({ exercise }: DictationSessionViewProps) {
  const settings = useLiveQuery(() => getOrInitSettings(), [], null)
  const savedVocabRecords = useLiveQuery(() => db.savedVocab.toArray(), [], [])

  const [rateOverride, setRateOverride] = useState<SpeechRate | null>(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [typedText, setTypedText] = useState('')
  const [revealedWordIndices, setRevealedWordIndices] = useState<number[]>([])
  const [currentResult, setCurrentResult] =
    useState<DictationCheckResult | null>(null)
  const [sentenceScores, setSentenceScores] = useState<Record<string, number>>(
    {},
  )
  const [isCompleted, setIsCompleted] = useState(false)

  // Audio states
  const [isPlayingSentence, setIsPlayingSentence] = useState(false)
  const [speakingKeyword, setSpeakingKeyword] = useState<string | null>(null)
  const [savingKeyword, setSavingKeyword] = useState<string | null>(null)
  const [liveStatus, setLiveStatus] = useState('')

  const stopAudioRef = useRef<(() => void) | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const recordedCompletionRef = useRef(false)

  const speechRate: SpeechRate = rateOverride ?? settings?.speechRate ?? 1.0
  const preferredVoiceName = settings?.preferredVoiceName ?? ''

  const currentSentence = exercise.sentences[currentIndex]
  const totalSentences = exercise.sentences.length
  const audioAvailable = canPlayListeningAudio(
    currentSentence?.audioUrl ?? exercise.audioUrl,
  )

  const expectedWords = useMemo(
    () => (currentSentence ? extractDisplayWords(currentSentence.en) : []),
    [currentSentence],
  )
  const expectedWordCount = useMemo(
    () => (currentSentence ? countSentenceWords(currentSentence.en) : 0),
    [currentSentence],
  )
  const revealedSet = useMemo(
    () => new Set(revealedWordIndices),
    [revealedWordIndices],
  )

  const { savedWordLowerSet, savedInExerciseCount } = useMemo(() => {
    const set = new Set<string>()
    let fromThisExercise = 0
    for (const item of savedVocabRecords) {
      set.add(item.wordLower)
      if (item.sourcePassageId === exercise.id) {
        fromThisExercise += 1
      }
    }
    return {
      savedWordLowerSet: set,
      savedInExerciseCount: fromThisExercise,
    }
  }, [savedVocabRecords, exercise.id])

  const nextExercise = useMemo(() => {
    const idx = LISTENING_EXERCISES.findIndex((item) => item.id === exercise.id)
    if (idx === -1 || idx + 1 >= LISTENING_EXERCISES.length) return null
    return LISTENING_EXERCISES[idx + 1]
  }, [exercise.id])

  const stopAudio = useCallback(() => {
    stopAudioRef.current?.()
    stopAudioRef.current = null
    stopAllListeningAudio()
    setIsPlayingSentence(false)
    setSpeakingKeyword(null)
  }, [])

  useEffect(() => {
    return () => {
      stopAudio()
    }
  }, [stopAudio])

  const handlePlaySentence = useCallback(() => {
    if (!currentSentence || !audioAvailable) return
    stopAudio()
    stopAudioRef.current = playListeningAudio({
      text: currentSentence.en,
      audioUrl: currentSentence.audioUrl,
      rate: speechRate,
      preferredVoiceName,
      onStart: () => setIsPlayingSentence(true),
      onEnd: () => {
        setIsPlayingSentence(false)
        stopAudioRef.current = null
      },
      onError: () => {
        setIsPlayingSentence(false)
        stopAudioRef.current = null
      },
    })
  }, [
    currentSentence,
    audioAvailable,
    stopAudio,
    speechRate,
    preferredVoiceName,
  ])

  const handleTogglePlay = useCallback(() => {
    if (isPlayingSentence) {
      stopAudio()
      return
    }
    handlePlaySentence()
  }, [isPlayingSentence, stopAudio, handlePlaySentence])

  // Keep latest toggle callback in ref for Ctrl + Space shortcut
  const togglePlayRef = useRef(handleTogglePlay)
  useEffect(() => {
    togglePlayRef.current = handleTogglePlay
  }, [handleTogglePlay])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.code === 'Space') {
        event.preventDefault()
        togglePlayRef.current()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const handleRateChange = (nextRate: SpeechRate) => {
    setRateOverride(nextRate)
    void updateUserSettings({ speechRate: nextRate })
  }

  const handleRevealHint = () => {
    if (!currentSentence || currentResult) return
    const nextIdx = findNextHintWordIndex(
      currentSentence.en,
      typedText,
      revealedSet,
    )
    if (nextIdx === null) return
    setRevealedWordIndices((prev) => [...prev, nextIdx])
    const revealedWord = expectedWords[nextIdx]
    setLiveStatus(`Gợi ý từ thứ ${nextIdx + 1}: “${revealedWord}”.`)
  }

  const handleCheckSentence = () => {
    if (!currentSentence || !typedText.trim()) return
    stopAudio()
    const result = compareDictationSentence(currentSentence.en, typedText)
    setCurrentResult(result)
    setSentenceScores((prev) => ({
      ...prev,
      [currentSentence.id]: Math.max(
        prev[currentSentence.id] ?? 0,
        result.accuracy,
      ),
    }))
    setLiveStatus(
      result.isExact
        ? 'Chính xác hoàn toàn!'
        : `Bạn gõ đúng ${result.correctCount}/${result.totalExpected} từ (${result.accuracy}%).`,
    )
  }

  const handleTextareaKeyDown = (
    event: ReactKeyboardEvent<HTMLTextAreaElement>,
  ) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey) {
      event.preventDefault()
      if (!currentResult && typedText.trim()) {
        handleCheckSentence()
      }
    }
  }

  const handleRetrySentence = () => {
    stopAudio()
    setCurrentResult(null)
    setTypedText('')
    setRevealedWordIndices([])
    setLiveStatus('')
    window.setTimeout(() => {
      textareaRef.current?.focus()
    }, 30)
  }

  const handleNextSentence = () => {
    stopAudio()
    if (currentIndex + 1 < totalSentences) {
      setCurrentIndex((prev) => prev + 1)
      setTypedText('')
      setRevealedWordIndices([])
      setCurrentResult(null)
      setLiveStatus('')
      return
    }

    // Completed all sentences in this dictation exercise
    const scoresList = exercise.sentences.map((s) => sentenceScores[s.id] ?? 0)
    const averageScore =
      scoresList.length > 0
        ? Math.round(
            scoresList.reduce((acc, value) => acc + value, 0) /
              scoresList.length,
          )
        : 0

    setIsCompleted(true)
    if (!recordedCompletionRef.current) {
      recordedCompletionRef.current = true
      void recordListeningResult(exercise.id, 'dictation', averageScore)
      if (getSavedSfxPreference()) {
        playRoundCompleteChime()
      }
    }
    setLiveStatus(
      `Hoàn thành bài nghe chép chính tả với độ chính xác trung bình ${averageScore}%.`,
    )
  }

  const handleRestartExercise = () => {
    stopAudio()
    setCurrentIndex(0)
    setTypedText('')
    setRevealedWordIndices([])
    setCurrentResult(null)
    setSentenceScores({})
    setIsCompleted(false)
    setLiveStatus('')
    recordedCompletionRef.current = false
  }

  const handleSpeakKeyword = (word: string) => {
    if (!canPlayListeningAudio()) return
    stopAudio()
    stopAudioRef.current = playListeningAudio({
      text: word,
      rate: speechRate,
      preferredVoiceName,
      onStart: () => setSpeakingKeyword(word),
      onEnd: () => {
        setSpeakingKeyword(null)
        stopAudioRef.current = null
      },
      onError: () => {
        setSpeakingKeyword(null)
        stopAudioRef.current = null
      },
    })
  }

  const handleSaveKeyword = async (keyword: ListeningIpaKeyword) => {
    if (!currentSentence) return
    const wordLower = keyword.word.trim().toLowerCase()
    if (
      savingKeyword === wordLower ||
      hasCoreVocabWord(wordLower) ||
      savedWordLowerSet.has(wordLower)
    ) {
      return
    }

    setSavingKeyword(wordLower)
    try {
      await saveVocabFromReading({
        word: keyword.word,
        ipa: keyword.ipa,
        partOfSpeech: keyword.partOfSpeech,
        meaningVi: keyword.meaningVi,
        exampleEn: currentSentence.en,
        exampleVi: currentSentence.vi,
        level: exercise.level,
        sourcePassageId: exercise.id,
        sourcePassageTitle: exercise.title,
      })
      setLiveStatus(`Đã lưu từ “${keyword.word}” vào kho Từ vựng để ôn tập.`)
    } finally {
      setSavingKeyword(null)
    }
  }

  const completedSentencesCount = isCompleted
    ? totalSentences
    : Object.keys(sentenceScores).length
  const progressPercent =
    totalSentences > 0
      ? Math.round((completedSentencesCount / totalSentences) * 100)
      : 0

  const averageAccuracy = useMemo(() => {
    const scores = exercise.sentences.map((s) => sentenceScores[s.id] ?? 0)
    if (scores.length === 0) return 0
    return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
  }, [exercise.sentences, sentenceScores])

  return (
    <FocusLayout
      exitTo="/listening"
      exitLabel="Luyện nghe"
      progressPercent={progressPercent}
      progressLabel="Tiến độ bài nghe chép chính tả"
      statusText={`Bài ${exercise.order}/${TOTAL_LISTENING_COUNT} · ${exercise.level}`}
    >
      <article className="space-y-6">
        {/* Header */}
        <header className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
              Nghe chép chính tả
            </span>
            <span className="rounded-full bg-subtle px-2.5 py-1 text-xs font-semibold text-ink-muted">
              Trình độ {exercise.level}
            </span>
            {!isCompleted ? (
              <span className="text-xs font-medium text-ink-muted tabular-nums">
                Câu {currentIndex + 1}/{totalSentences}
              </span>
            ) : null}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {exercise.title}
          </h1>
          <p translate="no" className="text-sm font-medium text-ink-muted">
            {exercise.titleEn}
          </p>
        </header>

        {/* Live status for screen readers */}
        <div role="status" aria-live="polite" className="sr-only">
          {liveStatus}
        </div>

        {isCompleted ? (
          <section
            aria-labelledby="dictation-done-heading"
            className="rounded-2xl border border-line bg-card p-6 sm:p-7 text-center space-y-5"
          >
            <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-correct-bg text-correct">
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </span>

            <div className="space-y-1.5">
              <h2
                id="dictation-done-heading"
                className="text-xl font-bold text-ink sm:text-2xl"
              >
                Hoàn thành bài nghe chép chính tả!
              </h2>
              <p className="text-sm text-ink-muted">
                Tiến độ và chuỗi ngày học hôm nay của bạn đã được tự động ghi
                nhận.
              </p>
            </div>

            <dl className="mx-auto grid max-w-md grid-cols-2 gap-3 text-left">
              <div className="rounded-xl border border-line bg-page p-3.5">
                <dt className="text-xs font-medium text-ink-muted">
                  Độ chính xác trung bình
                </dt>
                <dd className="mt-1 text-2xl font-bold text-accent tabular-nums">
                  {averageAccuracy}%
                </dd>
              </div>
              <div className="rounded-xl border border-line bg-page p-3.5">
                <dt className="text-xs font-medium text-ink-muted">
                  Từ đã lưu từ bài này
                </dt>
                <dd className="mt-1 text-2xl font-bold text-ink tabular-nums">
                  {savedInExerciseCount}{' '}
                  <span className="text-xs font-normal text-ink-muted">từ</span>
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-center gap-3 border-t border-line pt-4">
              {savedInExerciseCount > 0 ? (
                <Link
                  to={`/vocabulary/study?topic=${SAVED_READING_TOPIC_ID}`}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-accent/40 bg-accent-soft px-4 text-sm font-semibold text-accent transition-colors duration-150 hover:bg-accent hover:text-accent-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <Bookmark className="h-4 w-4" aria-hidden="true" />
                  <span>Ôn {savedInExerciseCount} từ vừa lưu</span>
                </Link>
              ) : null}

              <button
                type="button"
                onClick={handleRestartExercise}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-page px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Luyện lại bài này</span>
              </button>

              {nextExercise ? (
                <Link
                  to={`/listening/${nextExercise.id}`}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span>Bài tiếp: {nextExercise.title}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : null}

              <Link
                to="/listening"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-page px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Về danh sách</span>
              </Link>
            </div>
          </section>
        ) : currentSentence ? (
          <>
            {/* Sentence Stepper Indicator */}
            <div
              aria-label="Tiến độ các câu trong bài"
              className="flex items-center gap-2"
            >
              {exercise.sentences.map((sentence, idx) => {
                const isDone = sentenceScores[sentence.id] !== undefined
                const isCurrent = idx === currentIndex
                return (
                  <div
                    key={sentence.id}
                    className={[
                      'h-2 flex-1 rounded-full transition-colors duration-150',
                      isCurrent
                        ? 'bg-accent'
                        : isDone
                          ? 'bg-correct'
                          : 'bg-subtle',
                    ].join(' ')}
                  />
                )
              })}
            </div>

            {/* Audio Player Box */}
            <section
              aria-label="Trình phát âm thanh câu nghe"
              className="rounded-2xl border border-line bg-card p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4 min-w-0">
                  <button
                    type="button"
                    disabled={!audioAvailable}
                    onClick={handleTogglePlay}
                    aria-label={
                      isPlayingSentence
                        ? 'Dừng phát câu nghe'
                        : 'Nghe câu hiện tại'
                    }
                    className={[
                      'inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card',
                      isPlayingSentence
                        ? 'bg-wrong-bg text-wrong hover:opacity-90'
                        : 'bg-accent text-accent-ink hover:bg-accent-hover',
                    ].join(' ')}
                  >
                    {isPlayingSentence ? (
                      <Square
                        className="h-5 w-5 fill-current"
                        aria-hidden="true"
                      />
                    ) : (
                      <Play
                        className="h-6 w-6 fill-current translate-x-0.5"
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <p className="text-base font-semibold text-ink">
                        {isPlayingSentence
                          ? 'Đang phát câu nghe…'
                          : `Câu ${currentIndex + 1} / ${totalSentences}`}
                      </p>
                      <AudioEqualizer isPlaying={isPlayingSentence} />
                    </div>
                    <p className="text-xs text-ink-muted">
                      Bấm nút phát hoặc nhấn{' '}
                      <kbd
                        translate="no"
                        className="whitespace-nowrap rounded border border-line bg-page px-1.5 py-0.5 font-mono text-[11px] text-ink"
                      >
                        Ctrl + Space
                      </kbd>{' '}
                      để nghe lại bất kỳ lúc nào.
                    </p>
                  </div>
                </div>

                {/* Speed & Quick Replay Controls */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={!audioAvailable}
                    onClick={handlePlaySentence}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-page px-3.5 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>Nghe lại</span>
                  </button>

                  <div
                    role="group"
                    aria-label="Chọn tốc độ đọc"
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
                            'rounded-lg px-2.5 py-1.5 text-xs font-semibold tabular-nums transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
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
                </div>
              </div>

              {!audioAvailable ? (
                <p className="rounded-xl bg-wrong-bg px-3.5 py-2.5 text-xs font-medium text-wrong">
                  Trình duyệt hiện tại chưa hỗ trợ phát giọng đọc tiếng Anh. Hãy
                  mở bằng Chrome hoặc Edge để luyện nghe đầy đủ nhé.
                </p>
              ) : null}
            </section>

            {/* Typing Input Card */}
            <section
              aria-label="Khu vực gõ chép chính tả"
              className="rounded-2xl border border-line bg-card p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="dictation-input"
                    className="text-sm font-semibold text-ink"
                  >
                    Gõ lại câu bạn vừa nghe
                  </label>
                  <span className="rounded-full bg-subtle px-2.5 py-0.5 text-xs font-semibold text-ink-muted tabular-nums">
                    {expectedWordCount} từ
                  </span>
                </div>

                {!currentResult ? (
                  <button
                    type="button"
                    disabled={revealedWordIndices.length >= expectedWords.length}
                    onClick={handleRevealHint}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-page px-3 text-xs font-semibold text-ink transition-colors duration-150 hover:border-accent/40 hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <Lightbulb
                      className="h-3.5 w-3.5 text-accent"
                      aria-hidden="true"
                    />
                    <span>Gợi ý 1 từ</span>
                  </button>
                ) : null}
              </div>

              {/* Progressive Word Hint Slots (only visible once learner requests a hint) */}
              {revealedWordIndices.length > 0 && !currentResult ? (
                <div
                  aria-label="Gợi ý vị trí từ trong câu"
                  className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-page px-3.5 py-2.5"
                >
                  {expectedWords.map((word, idx) => {
                    const isRevealed = revealedSet.has(idx)
                    return (
                      <span
                        key={`${currentSentence.id}-hint-${idx}`}
                        translate="no"
                        className={[
                          'rounded-lg px-2 py-0.5 text-sm font-medium',
                          isRevealed
                            ? 'bg-accent-soft text-accent font-semibold'
                            : 'bg-subtle text-ink-muted/70',
                        ].join(' ')}
                      >
                        {isRevealed ? word : '___'}
                      </span>
                    )
                  })}
                </div>
              ) : null}

              <textarea
                ref={textareaRef}
                id="dictation-input"
                name="dictationAnswer"
                rows={3}
                value={typedText}
                onChange={(event) => setTypedText(event.target.value)}
                onKeyDown={handleTextareaKeyDown}
                disabled={currentResult !== null}
                autoComplete="off"
                spellCheck={false}
                placeholder="Gõ câu tiếng Anh bạn nghe được ở đây…"
                className="w-full resize-none rounded-xl border border-line bg-page px-4 py-3.5 text-[17px] leading-relaxed text-ink placeholder:text-ink-muted/70 transition-colors duration-150 focus:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-75 sm:text-[18px]"
              />

              {!currentResult ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-ink-muted">
                    Không cần lo chữ hoa hay dấu chấm phẩy — hệ thống sẽ tự
                    chuẩn hóa khi kiểm tra.
                  </p>
                  <button
                    type="button"
                    disabled={!typedText.trim()}
                    onClick={handleCheckSentence}
                    className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                  >
                    Kiểm tra câu
                  </button>
                </div>
              ) : null}
            </section>

            {/* Word-by-Word Comparison & Keywords Card */}
            {currentResult ? (
              <section
                aria-labelledby="dictation-result-heading"
                className="rounded-2xl border border-line bg-card p-5 sm:p-6 space-y-5"
              >
                {/* Result Banner */}
                <div
                  className={[
                    'flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm font-semibold',
                    currentResult.isExact
                      ? 'bg-correct-bg text-correct'
                      : 'bg-wrong-bg text-wrong',
                  ].join(' ')}
                >
                  <h2 id="dictation-result-heading">
                    {currentResult.isExact
                      ? 'Chính xác tuyệt đối!'
                      : `Khá tốt! Bạn nghe đúng ${currentResult.correctCount}/${currentResult.totalExpected} từ — xem chi tiết từng từ bên dưới nhé.`}
                  </h2>
                  <span className="rounded-full bg-card/85 px-2.5 py-0.5 text-xs font-bold tabular-nums">
                    {currentResult.accuracy}%
                  </span>
                </div>

                {/* Visual Word-by-Word Comparison */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    So sánh từng từ
                  </p>
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-page p-4">
                    {currentResult.tokens.map((token) => {
                      if (token.status === 'correct') {
                        return (
                          <span
                            key={token.id}
                            lang="en"
                            translate="no"
                            className="inline-flex items-center rounded-lg bg-correct-bg px-2.5 py-1 text-base font-semibold text-correct"
                          >
                            {token.expected}
                          </span>
                        )
                      }

                      if (token.status === 'wrong') {
                        return (
                          <span
                            key={token.id}
                            lang="en"
                            translate="no"
                            className="inline-flex flex-wrap items-center gap-1.5 rounded-lg bg-wrong-bg px-2.5 py-1 text-base font-medium text-wrong"
                          >
                            <span className="line-through opacity-75">
                              {token.typed}
                            </span>
                            <span aria-hidden="true" className="text-xs opacity-70">
                              →
                            </span>
                            <span className="font-bold">{token.expected}</span>
                          </span>
                        )
                      }

                      if (token.status === 'missing') {
                        return (
                          <span
                            key={token.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-wrong/40 bg-wrong-bg px-2.5 py-1 text-base text-wrong"
                          >
                            <span className="text-[11px] font-medium opacity-80">
                              thiếu
                            </span>
                            <span lang="en" translate="no" className="font-bold">
                              {token.expected}
                            </span>
                          </span>
                        )
                      }

                      return (
                        <span
                          key={token.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-wrong-bg/75 px-2.5 py-1 text-sm text-wrong"
                        >
                          <span
                            lang="en"
                            translate="no"
                            className="line-through"
                          >
                            {token.typed}
                          </span>
                          <span className="text-[11px] opacity-80">(thừa)</span>
                        </span>
                      )
                    })}
                  </div>
                </div>

                {/* Clean Target Sentence + Vietnamese Translation */}
                <div className="rounded-xl bg-page px-4 py-3.5 space-y-1">
                  <p
                    lang="en"
                    translate="no"
                    className="text-[17px] font-semibold leading-relaxed text-ink"
                  >
                    {currentSentence.en}
                  </p>
                  <p className="text-[15px] leading-relaxed text-ink-muted">
                    {currentSentence.vi}
                  </p>
                </div>

                {/* Notable Keywords with IPA & Save to Vocabulary */}
                {currentSentence.ipaKeywords.length > 0 ? (
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      Từ khóa đáng chú ý trong câu (bấm để nghe hoặc lưu ôn tập)
                    </p>
                    <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {currentSentence.ipaKeywords.map((keyword) => {
                        const wordLower = keyword.word.trim().toLowerCase()
                        const inCore = hasCoreVocabWord(wordLower)
                        const isSaved = savedWordLowerSet.has(wordLower)
                        const isSaving = savingKeyword === wordLower
                        const isSpeaking = speakingKeyword === keyword.word

                        return (
                          <li
                            key={`${currentSentence.id}-${keyword.word}`}
                            className="flex flex-col justify-between gap-2.5 rounded-xl border border-line bg-page p-3.5"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                                  <span
                                    lang="en"
                                    translate="no"
                                    className="text-base font-bold text-ink"
                                  >
                                    {keyword.word}
                                  </span>
                                  <span
                                    translate="no"
                                    className="font-ipa text-xs font-medium text-accent"
                                  >
                                    {keyword.ipa}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  disabled={!canPlayListeningAudio()}
                                  onClick={() =>
                                    handleSpeakKeyword(keyword.word)
                                  }
                                  aria-label={`Nghe phát âm từ ${keyword.word}`}
                                  className={[
                                    'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                                    isSpeaking
                                      ? 'border-accent bg-accent-soft text-accent'
                                      : 'border-line bg-card text-ink-muted hover:text-ink',
                                  ].join(' ')}
                                >
                                  <Volume2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>
                              <p className="text-sm text-ink-muted">
                                {keyword.meaningVi}
                              </p>
                            </div>

                            {inCore ? (
                              <span className="inline-flex h-8 items-center gap-1.5 self-start rounded-lg bg-subtle px-2.5 text-xs font-medium text-ink-muted">
                                <BookmarkCheck
                                  className="h-3.5 w-3.5 text-accent"
                                  aria-hidden="true"
                                />
                                <span>Đã có trong Từ vựng cốt lõi</span>
                              </span>
                            ) : isSaved ? (
                              <span className="inline-flex h-8 items-center gap-1.5 self-start rounded-lg bg-correct-bg px-2.5 text-xs font-semibold text-correct">
                                <BookmarkCheck
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>Đã lưu vào Từ vựng</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => void handleSaveKeyword(keyword)}
                                className="inline-flex h-8 items-center gap-1.5 self-start rounded-lg border border-accent/40 bg-accent-soft px-2.5 text-xs font-semibold text-accent transition-colors duration-150 hover:bg-accent hover:text-accent-ink disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                              >
                                <Bookmark
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>
                                  {isSaving ? 'Đang lưu…' : 'Lưu vào Từ vựng'}
                                </span>
                              </button>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ) : null}

                {/* Footer Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                  <button
                    type="button"
                    onClick={handleRetrySentence}
                    className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-page px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Gõ lại câu này</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleNextSentence}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                  >
                    <span>
                      {currentIndex + 1 < totalSentences
                        ? 'Câu tiếp theo'
                        : 'Hoàn thành bài nghe'}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </section>
            ) : null}
          </>
        ) : null}
      </article>
    </FocusLayout>
  )
}
