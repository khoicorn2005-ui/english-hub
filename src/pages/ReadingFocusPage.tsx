import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  HelpCircle,
  NotebookPen,
  Quote,
  RotateCcw,
  Square,
  Underline,
  Volume2,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react'
import { Link, useParams } from 'react-router-dom'
import { FocusLayout } from '../components/FocusLayout'
import { PassageDocumentFrame } from '../components/reading/PassageDocumentFrame'
import {
  WordLookupCard,
  type SelectedWordLookup,
} from '../components/reading/WordLookupCard'
import {
  countPassageWords,
  getReadingCategoryLabel,
  getReadingPassageById,
  READING_PASSAGES,
  SAVED_READING_TOPIC_ID,
  TOTAL_READING_COUNT,
} from '../data/readingLoader'
import { hasCoreVocabWord } from '../data/vocabLoader'
import {
  db,
  getOrInitSettings,
  recordReadingResult,
  saveMistakeIfNew,
  saveVocabFromReading,
  updateUserSettings,
} from '../db/database'
import { useLiveQuery } from '../hooks/useLiveQuery'
import type {
  ReadingParagraph,
  ReadingPassage,
  ReadingQuestion,
} from '../types/reading'
import type { SpeechRate } from '../types/settings'
import {
  getPassageGlossaryIndex,
  type ReadingToken,
} from '../utils/readingTokens'
import {
  isSpeechSupported,
  speakEnglish,
  speakSequence,
  stopSpeaking,
} from '../utils/speech'

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const

interface QuestionResultState {
  selectedIndex: number
  isCorrect: boolean
}

function ReadingPassageSession({ passage }: { passage: ReadingPassage }) {
  const settings = useLiveQuery(() => getOrInitSettings(), [], null)
  const savedVocabRecords = useLiveQuery(() => db.savedVocab.toArray(), [], [])

  const [rateOverride, setRateOverride] = useState<SpeechRate | null>(null)
  const [showTranslation, setShowTranslation] = useState(false)
  const [showGlossaryHints, setShowGlossaryHints] = useState(true)

  // Audio states
  const [isPlayingPassage, setIsPlayingPassage] = useState(false)
  const [activeAudioParagraphIndex, setActiveAudioParagraphIndex] = useState<
    number | null
  >(null)
  const [playingSingleParagraphId, setPlayingSingleParagraphId] = useState<
    string | null
  >(null)
  const [lookupSpeakingKey, setLookupSpeakingKey] = useState<string | null>(
    null,
  )
  const cancelSequenceRef = useRef<(() => void) | null>(null)

  // Word lookup state
  const [selectedLookup, setSelectedLookup] =
    useState<SelectedWordLookup | null>(null)
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null)
  const [isSavingWord, setIsSavingWord] = useState(false)
  const [liveStatus, setLiveStatus] = useState('')

  // Quiz state
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<string, number>
  >({})
  const [checkedResults, setCheckedResults] = useState<
    Record<string, QuestionResultState>
  >({})
  const [focusedEvidenceParagraphId, setFocusedEvidenceParagraphId] = useState<
    string | null
  >(null)
  const [savedMistakesDone, setSavedMistakesDone] = useState(false)
  const [isSavingMistakes, setIsSavingMistakes] = useState(false)

  const paragraphRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const lastRecordedRoundKeyRef = useRef<string | null>(null)

  const speechAvailable = isSpeechSupported()
  const speechRate: SpeechRate = rateOverride ?? settings?.speechRate ?? 1.0
  const preferredVoiceName = settings?.preferredVoiceName ?? ''

  const { savedWordLowerSet, savedInPassageCount } = useMemo(() => {
    const set = new Set<string>()
    let inPassage = 0
    for (const item of savedVocabRecords) {
      set.add(item.wordLower)
      if (item.sourcePassageId === passage.id) {
        inPassage += 1
      }
    }
    return { savedWordLowerSet: set, savedInPassageCount: inPassage }
  }, [savedVocabRecords, passage.id])

  const glossaryIndex = useMemo(
    () => getPassageGlossaryIndex(passage),
    [passage],
  )

  const wordCount = useMemo(() => countPassageWords(passage), [passage])

  const nextPassage = useMemo(() => {
    const idx = READING_PASSAGES.findIndex((p) => p.id === passage.id)
    if (idx === -1 || idx + 1 >= READING_PASSAGES.length) return null
    return READING_PASSAGES[idx + 1]
  }, [passage.id])

  // Active evidence quotes grouped by paragraph ID (only for checked questions)
  const evidenceByParagraphId = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const q of passage.questions) {
      if (!checkedResults[q.id]) continue
      const existing = map.get(q.evidenceParagraphId) ?? []
      existing.push(q.evidenceQuote)
      map.set(q.evidenceParagraphId, existing)
    }
    return map
  }, [passage.questions, checkedResults])

  // Stop all audio on unmount
  useEffect(() => {
    return () => {
      cancelSequenceRef.current?.()
      stopSpeaking()
    }
  }, [])

  const stopAllAudio = useCallback(() => {
    cancelSequenceRef.current?.()
    cancelSequenceRef.current = null
    stopSpeaking()
    setIsPlayingPassage(false)
    setActiveAudioParagraphIndex(null)
    setPlayingSingleParagraphId(null)
    setLookupSpeakingKey(null)
  }, [])

  const handleTogglePlayPassage = () => {
    if (!speechAvailable) return
    if (isPlayingPassage) {
      stopAllAudio()
      return
    }

    stopAllAudio()
    const texts = passage.paragraphs.map((p) => p.en)
    cancelSequenceRef.current = speakSequence(texts, {
      rate: speechRate,
      preferredVoiceName,
      onStart: () => setIsPlayingPassage(true),
      onIndexChange: (index) => setActiveAudioParagraphIndex(index),
      onEnd: () => {
        setIsPlayingPassage(false)
        setActiveAudioParagraphIndex(null)
        cancelSequenceRef.current = null
      },
      onError: () => {
        setIsPlayingPassage(false)
        setActiveAudioParagraphIndex(null)
        cancelSequenceRef.current = null
      },
    })
  }

  const handleSpeakParagraph = useCallback(
    (paragraph: ReadingParagraph) => {
      if (!speechAvailable) return
      if (playingSingleParagraphId === paragraph.id) {
        stopAllAudio()
        return
      }
      stopAllAudio()
      speakEnglish(paragraph.en, {
        rate: speechRate,
        preferredVoiceName,
        onStart: () => setPlayingSingleParagraphId(paragraph.id),
        onEnd: () => setPlayingSingleParagraphId(null),
        onError: () => setPlayingSingleParagraphId(null),
      })
    },
    [
      speechAvailable,
      playingSingleParagraphId,
      speechRate,
      preferredVoiceName,
      stopAllAudio,
    ],
  )

  const handleRateChange = useCallback((nextRate: SpeechRate) => {
    setRateOverride(nextRate)
    void updateUserSettings({ speechRate: nextRate })
  }, [])

  const handleLookupSpeak = useCallback(
    (text: string, key: string) => {
      if (!speechAvailable) return
      stopAllAudio()
      speakEnglish(text, {
        rate: speechRate,
        preferredVoiceName,
        onStart: () => setLookupSpeakingKey(key),
        onEnd: () => setLookupSpeakingKey(null),
        onError: () => setLookupSpeakingKey(null),
      })
    },
    [speechAvailable, speechRate, preferredVoiceName, stopAllAudio],
  )

  const handleWordClick = useCallback(
    (
      token: ReadingToken,
      tokenId: string,
      event: MouseEvent<HTMLButtonElement>,
    ) => {
      stopAllAudio()
      const rect = event.currentTarget.getBoundingClientRect()
      setSelectedTokenId(tokenId)
      setSelectedLookup({
        surfaceText: token.text,
        glossaryEntry: token.glossaryEntry,
        coreCard: token.coreCard,
        anchorRect: {
          top: rect.top,
          bottom: rect.bottom,
          left: rect.left,
          right: rect.right,
          width: rect.width,
          height: rect.height,
        },
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      })

      // For basic words not in glossary/core vocab, also speak right away gently
      if (!token.glossaryEntry && !token.coreCard && speechAvailable) {
        speakEnglish(token.spokenText ?? token.text, {
          rate: speechRate,
          preferredVoiceName,
          onStart: () => setLookupSpeakingKey('lookup-word'),
          onEnd: () => setLookupSpeakingKey(null),
          onError: () => setLookupSpeakingKey(null),
        })
      }
    },
    [stopAllAudio, speechAvailable, speechRate, preferredVoiceName],
  )

  const handleCloseLookup = useCallback(() => {
    setSelectedLookup(null)
    setSelectedTokenId(null)
    setLookupSpeakingKey(null)
  }, [])

  const activeLookupWordLower = useMemo(() => {
    if (!selectedLookup) return ''
    const baseWord =
      selectedLookup.glossaryEntry?.word ??
      selectedLookup.coreCard?.word ??
      selectedLookup.surfaceText
    return baseWord.trim().toLowerCase()
  }, [selectedLookup])

  const isLookupInCoreVocab = activeLookupWordLower
    ? hasCoreVocabWord(activeLookupWordLower)
    : false

  const isLookupSavedByUser = activeLookupWordLower
    ? savedWordLowerSet.has(activeLookupWordLower)
    : false

  const handleSaveLookupWord = async () => {
    if (!selectedLookup || !selectedLookup.glossaryEntry || isSavingWord) return
    if (isLookupInCoreVocab || isLookupSavedByUser) return

    setIsSavingWord(true)
    try {
      const entry = selectedLookup.glossaryEntry
      await saveVocabFromReading({
        word: entry.word,
        ipa: entry.ipa,
        partOfSpeech: entry.partOfSpeech,
        meaningVi: entry.meaningVi,
        exampleEn: entry.exampleEn,
        exampleVi: entry.exampleVi,
        level: passage.level,
        sourcePassageId: passage.id,
        sourcePassageTitle: passage.title,
      })
      setLiveStatus(`Đã lưu từ “${entry.word}” vào mục Từ đã lưu khi đọc.`)
    } finally {
      setIsSavingWord(false)
    }
  }

  // Comprehension quiz handlers
  const handleSelectOption = (questionId: string, optionIndex: number) => {
    if (checkedResults[questionId]) return
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: optionIndex }))
  }

  const handleCheckQuestion = (question: ReadingQuestion) => {
    const chosen = selectedAnswers[question.id]
    if (chosen === undefined || checkedResults[question.id]) return
    const isCorrect = chosen === question.correctIndex
    const nextChecked: Record<string, QuestionResultState> = {
      ...checkedResults,
      [question.id]: { selectedIndex: chosen, isCorrect },
    }
    setCheckedResults(nextChecked)

    // Check if all questions are now answered
    const allChecked = passage.questions.every((q) => Boolean(nextChecked[q.id]))
    if (allChecked) {
      const correctCount = passage.questions.filter(
        (q) => nextChecked[q.id]?.isCorrect,
      ).length
      const roundKey = passage.questions
        .map((q) => `${q.id}:${nextChecked[q.id]?.selectedIndex}`)
        .join('|')
      if (lastRecordedRoundKeyRef.current !== roundKey) {
        lastRecordedRoundKeyRef.current = roundKey
        void recordReadingResult(
          passage.id,
          correctCount,
          passage.questions.length,
        )
        setLiveStatus(
          `Hoàn thành bài đọc! Bạn trả lời đúng ${correctCount}/${passage.questions.length} câu.`,
        )
      }
    }
  }

  const handleJumpToEvidence = (paragraphId: string) => {
    setFocusedEvidenceParagraphId(paragraphId)
    const node = paragraphRefs.current[paragraphId]
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }

  const handleRetryWrongQuestions = () => {
    const wrongIds = new Set(
      passage.questions
        .filter((q) => checkedResults[q.id] && !checkedResults[q.id].isCorrect)
        .map((q) => q.id),
    )
    if (wrongIds.size === 0) return

    setSelectedAnswers((prev) => {
      const next = { ...prev }
      for (const id of wrongIds) {
        delete next[id]
      }
      return next
    })
    setCheckedResults((prev) => {
      const next = { ...prev }
      for (const id of wrongIds) {
        delete next[id]
      }
      return next
    })
    setSavedMistakesDone(false)
    setLiveStatus(`Đã mở lại ${wrongIds.size} câu chưa đúng để bạn thử lại.`)
  }

  const handleSaveWrongToMistakes = async () => {
    const wrongQuestions = passage.questions.filter(
      (q) => checkedResults[q.id] && !checkedResults[q.id].isCorrect,
    )
    if (wrongQuestions.length === 0 || isSavingMistakes || savedMistakesDone) {
      return
    }

    setIsSavingMistakes(true)
    try {
      await Promise.all(
        wrongQuestions.map((q) => {
          const result = checkedResults[q.id]
          const userChoiceText =
            result !== undefined ? q.options[result.selectedIndex] ?? '' : ''
          return saveMistakeIfNew({
            source: 'reading',
            itemId: `${passage.id}:${q.id}`,
            prompt: `[${passage.title}] ${q.questionEn}`,
            userAnswer: userChoiceText,
            correctAnswer: q.options[q.correctIndex],
            noteVi: `${q.explanationVi} (Dẫn chứng: “${q.evidenceQuote}”)`,
          })
        }),
      )
      setSavedMistakesDone(true)
      setLiveStatus(
        `Đã lưu ${wrongQuestions.length} câu chưa đúng vào Sổ tay lỗi sai.`,
      )
    } finally {
      setIsSavingMistakes(false)
    }
  }

  const checkedCount = Object.keys(checkedResults).length
  const totalQuestions = passage.questions.length
  const allQuestionsChecked =
    totalQuestions > 0 && checkedCount === totalQuestions
  const correctCount = passage.questions.filter(
    (q) => checkedResults[q.id]?.isCorrect,
  ).length
  const wrongCount = checkedCount - correctCount
  const progressPercent =
    totalQuestions > 0 ? Math.round((checkedCount / totalQuestions) * 100) : 100

  return (
    <FocusLayout
      exitTo="/reading"
      exitLabel="Đọc hiểu"
      progressPercent={progressPercent}
      progressLabel="Tiến độ trả lời câu hỏi đọc hiểu"
      statusText={`Bài ${passage.order}/${TOTAL_READING_COUNT} · ${passage.level}`}
    >
      <article className="space-y-6">
        {/* Passage Header */}
        <header className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
              {getReadingCategoryLabel(passage.category)}
            </span>
            <span className="rounded-full bg-subtle px-2.5 py-1 text-xs font-semibold text-ink-muted">
              Trình độ {passage.level}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-ink-muted tabular-nums">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Khoảng {passage.estimatedMinutes} phút · ~{wordCount} từ</span>
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {passage.title}
          </h1>
          <p translate="no" className="text-sm font-medium text-ink-muted">
            {passage.titleEn}
          </p>
        </header>

        {/* Compact Reading Toolbar */}
        <section
          aria-label="Thanh công cụ đọc hiểu"
          className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-line bg-card p-3 sm:p-3.5"
        >
          {/* Audio controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!speechAvailable}
              onClick={handleTogglePlayPassage}
              className={[
                'inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                isPlayingPassage
                  ? 'bg-wrong-bg text-wrong hover:opacity-90'
                  : 'bg-accent text-accent-ink hover:bg-accent-hover',
              ].join(' ')}
            >
              {isPlayingPassage ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Dừng nghe</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  <span>Nghe toàn bài</span>
                </>
              )}
            </button>

            <div
              role="group"
              aria-label="Chọn tốc độ đọc toàn bài"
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

          {/* Reading display toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={showTranslation}
              onClick={() => setShowTranslation((prev) => !prev)}
              className={[
                'inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                showTranslation
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line bg-page text-ink-muted hover:bg-subtle hover:text-ink',
              ].join(' ')}
            >
              {showTranslation ? (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Bản dịch</span>
            </button>

            <button
              type="button"
              aria-pressed={showGlossaryHints}
              onClick={() => setShowGlossaryHints((prev) => !prev)}
              className={[
                'inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                showGlossaryHints
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line bg-page text-ink-muted hover:bg-subtle hover:text-ink',
              ].join(' ')}
            >
              <Underline className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Gợi ý từ</span>
            </button>
          </div>
        </section>

        {/* Main Reading Surface (Real-World Document Frame) */}
        <PassageDocumentFrame
          passage={passage}
          glossaryIndex={glossaryIndex}
          evidenceByParagraphId={evidenceByParagraphId}
          showTranslation={showTranslation}
          showGlossaryHints={showGlossaryHints}
          selectedTokenId={selectedTokenId}
          activeAudioParagraphIndex={activeAudioParagraphIndex}
          playingSingleParagraphId={playingSingleParagraphId}
          focusedEvidenceParagraphId={focusedEvidenceParagraphId}
          speechAvailable={speechAvailable}
          paragraphRefs={paragraphRefs}
          onWordClick={handleWordClick}
          onSpeakParagraph={handleSpeakParagraph}
        />

        {/* Live Status for screen readers & subtle toast */}
        <div role="status" aria-live="polite" className="min-h-5 text-center">
          {liveStatus ? (
            <p className="text-sm font-medium text-accent">{liveStatus}</p>
          ) : null}
        </div>

        {/* Comprehension Questions Section */}
        <section
          aria-labelledby="questions-heading"
          className="space-y-4 pt-1"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-center gap-2">
              <HelpCircle
                className="h-5 w-5 text-accent shrink-0"
                aria-hidden="true"
              />
              <h2
                id="questions-heading"
                className="text-lg font-bold text-ink"
              >
                Kiểm tra hiểu bài
              </h2>
            </div>
            <span className="text-sm font-medium text-ink-muted tabular-nums">
              Đã kiểm tra {checkedCount}/{totalQuestions} câu
            </span>
          </div>

          <ol className="space-y-4">
            {passage.questions.map((question, qIndex) => {
              const selectedIdx = selectedAnswers[question.id]
              const result = checkedResults[question.id]
              const isChecked = Boolean(result)

              return (
                <li
                  key={question.id}
                  className="rounded-2xl border border-line bg-card p-5 sm:p-6 space-y-4"
                >
                  <div className="space-y-1">
                    <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted tabular-nums">
                      Câu {qIndex + 1} / {totalQuestions}
                    </span>
                    <h3
                      lang="en"
                      translate="no"
                      className="text-base font-semibold leading-snug text-ink sm:text-[17px]"
                    >
                      {question.questionEn}
                    </h3>
                  </div>

                  {/* Options */}
                  <div
                    role="radiogroup"
                    aria-label={`Lựa chọn cho câu ${qIndex + 1}`}
                    className="space-y-2.5"
                  >
                    {question.options.map((option, optIdx) => {
                      const isSelected = selectedIdx === optIdx
                      const isCorrectOption = optIdx === question.correctIndex
                      const isUserWrongChoice =
                        isChecked && isSelected && !isCorrectOption

                      let optionStyle =
                        'border-line bg-page text-ink hover:border-accent/45 hover:bg-subtle/60'
                      if (isChecked) {
                        if (isCorrectOption) {
                          optionStyle =
                            'border-correct/50 bg-correct-bg text-correct font-medium'
                        } else if (isUserWrongChoice) {
                          optionStyle =
                            'border-wrong/50 bg-wrong-bg text-wrong font-medium'
                        } else {
                          optionStyle =
                            'border-line bg-page/60 text-ink-muted opacity-75'
                        }
                      } else if (isSelected) {
                        optionStyle =
                          'border-accent bg-accent-soft text-ink font-medium'
                      }

                      return (
                        <button
                          key={`${question.id}-opt-${optIdx}`}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          disabled={isChecked}
                          onClick={() =>
                            handleSelectOption(question.id, optIdx)
                          }
                          className={[
                            'flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-[15px] leading-snug transition-colors duration-150 disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                            optionStyle,
                          ].join(' ')}
                        >
                          <span
                            className={[
                              'mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold',
                              isChecked && isCorrectOption
                                ? 'bg-card text-correct'
                                : isUserWrongChoice
                                  ? 'bg-card text-wrong'
                                  : isSelected
                                    ? 'bg-accent text-accent-ink'
                                    : 'bg-card text-ink-muted border border-line',
                            ].join(' ')}
                          >
                            {OPTION_LETTERS[optIdx]}
                          </span>
                          <span lang="en" translate="no" className="min-w-0 flex-1">
                            {option}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  {/* Check button OR Feedback box */}
                  {!isChecked ? (
                    <div className="pt-1">
                      <button
                        type="button"
                        disabled={selectedIdx === undefined}
                        onClick={() => handleCheckQuestion(question)}
                        className="inline-flex h-10 items-center justify-center rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                      >
                        Kiểm tra đáp án
                      </button>
                    </div>
                  ) : (
                    <div
                      className={[
                        'rounded-xl px-4 py-3.5 space-y-2.5 text-sm',
                        result.isCorrect
                          ? 'bg-correct-bg text-correct'
                          : 'bg-wrong-bg text-wrong',
                      ].join(' ')}
                    >
                      <p className="font-semibold">
                        {result.isCorrect
                          ? 'Chính xác!'
                          : `Chưa đúng — Đáp án đúng là ${OPTION_LETTERS[question.correctIndex]}.`}
                      </p>
                      <p className="leading-relaxed text-ink">
                        {question.explanationVi}
                      </p>

                      {/* Evidence quote */}
                      <div className="flex flex-col gap-2 rounded-lg bg-card/85 px-3 py-2.5 text-ink sm:flex-row sm:items-center sm:justify-between">
                        <p className="flex items-start gap-2 text-xs leading-relaxed">
                          <Quote
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                            aria-hidden="true"
                          />
                          <span lang="en" translate="no" className="italic">
                            “{question.evidenceQuote}”
                          </span>
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            handleJumpToEvidence(question.evidenceParagraphId)
                          }
                          className="shrink-0 self-start rounded-lg border border-line bg-page px-2.5 py-1 text-xs font-semibold text-accent transition-colors duration-150 hover:bg-accent-soft sm:self-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          Xem dẫn chứng
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        </section>

        {/* Completion Card */}
        {allQuestionsChecked ? (
          <section
            aria-labelledby="reading-complete-heading"
            className="rounded-2xl border border-line bg-card p-6 sm:p-7 text-center space-y-5"
          >
            <span
              className={[
                'mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl',
                wrongCount === 0
                  ? 'bg-correct-bg text-correct'
                  : 'bg-accent-soft text-accent',
              ].join(' ')}
            >
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </span>

            <div className="space-y-1.5">
              <h2
                id="reading-complete-heading"
                className="text-xl font-bold text-ink sm:text-2xl"
              >
                {wrongCount === 0
                  ? 'Tuyệt vời! Bạn hiểu trọn vẹn bài đọc này'
                  : 'Đã hoàn thành bài đọc!'}
              </h2>
              <p className="text-sm text-ink-muted">
                Tiến độ bài đọc đã được tự động lưu lại trên thiết bị của bạn.
              </p>
            </div>

            {/* Summary metrics: correct answers & newly saved words from this passage */}
            <dl className="mx-auto grid max-w-md grid-cols-2 gap-3 text-left">
              <div className="rounded-xl border border-line bg-page p-3.5">
                <dt className="text-xs font-medium text-ink-muted">
                  Câu trả lời đúng
                </dt>
                <dd className="mt-1 text-xl font-bold text-ink tabular-nums">
                  {correctCount}/{totalQuestions}{' '}
                  <span className="text-xs font-semibold text-accent">
                    ({Math.round((correctCount / totalQuestions) * 100)}%)
                  </span>
                </dd>
              </div>
              <div className="rounded-xl border border-line bg-page p-3.5">
                <dt className="text-xs font-medium text-ink-muted">
                  Từ mới đã lưu từ bài này
                </dt>
                <dd className="mt-1 text-xl font-bold text-ink tabular-nums">
                  {savedInPassageCount}{' '}
                  <span className="text-xs font-normal text-ink-muted">từ</span>
                </dd>
              </div>
            </dl>

            {wrongCount > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleRetryWrongQuestions}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Làm lại {wrongCount} câu sai</span>
                </button>

                <button
                  type="button"
                  disabled={isSavingMistakes || savedMistakesDone}
                  onClick={() => void handleSaveWrongToMistakes()}
                  className={[
                    'inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors duration-150 disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    savedMistakesDone
                      ? 'border-correct/40 bg-correct-bg text-correct'
                      : 'border-line bg-page text-ink hover:bg-subtle',
                  ].join(' ')}
                >
                  {savedMistakesDone ? (
                    <>
                      <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                      <span>Đã lưu vào Sổ tay lỗi sai ✓</span>
                    </>
                  ) : (
                    <>
                      <NotebookPen className="h-4 w-4 text-accent" aria-hidden="true" />
                      <span>
                        {isSavingMistakes
                          ? 'Đang lưu…'
                          : 'Lưu vào Sổ tay lỗi sai'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-center gap-3 border-t border-line pt-4">
              {savedInPassageCount > 0 ? (
                <Link
                  to={`/vocabulary/study?topic=${SAVED_READING_TOPIC_ID}`}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-accent/40 bg-accent-soft px-4 text-sm font-semibold text-accent transition-colors duration-150 hover:bg-accent hover:text-accent-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <Bookmark className="h-4 w-4" aria-hidden="true" />
                  <span>Ôn {savedInPassageCount} từ vừa lưu</span>
                </Link>
              ) : null}

              {nextPassage ? (
                <Link
                  to={`/reading/${nextPassage.id}`}
                  className={[
                    'inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    wrongCount === 0
                      ? 'bg-accent text-accent-ink hover:bg-accent-hover'
                      : 'border border-line bg-page text-ink hover:bg-subtle',
                  ].join(' ')}
                >
                  <span>Bài tiếp: {nextPassage.title}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : null}

              <Link
                to="/reading"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-page px-5 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Về danh sách bài đọc</span>
              </Link>
            </div>
          </section>
        ) : null}
      </article>

      {/* Word Lookup Popover / Bottom Sheet */}
      {selectedLookup ? (
        <WordLookupCard
          lookup={selectedLookup}
          speechAvailable={speechAvailable}
          speechRate={speechRate}
          speakingKey={lookupSpeakingKey}
          isInCoreVocab={isLookupInCoreVocab}
          isSavedByUser={isLookupSavedByUser}
          isSaving={isSavingWord}
          onClose={handleCloseLookup}
          onRateChange={handleRateChange}
          onSpeak={handleLookupSpeak}
          onSaveWord={() => void handleSaveLookupWord()}
        />
      ) : null}
    </FocusLayout>
  )
}

export function ReadingFocusPage() {
  const { passageId } = useParams<{ passageId: string }>()
  const passage = getReadingPassageById(passageId)

  if (!passage) {
    return (
      <FocusLayout
        exitTo="/reading"
        exitLabel="Đọc hiểu"
        progressPercent={0}
        progressLabel="Không tìm thấy bài đọc"
      >
        <section className="rounded-2xl border border-line bg-card p-8 text-center space-y-4">
          <h1 className="text-xl font-bold text-ink">
            Không tìm thấy bài đọc này
          </h1>
          <p className="text-base text-ink-muted">
            Bài đọc có thể đã đổi đường dẫn. Hãy quay về danh sách bài đọc để
            chọn bài phù hợp nhé.
          </p>
          <div className="pt-2">
            <Link
              to="/reading"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Về danh sách bài đọc</span>
            </Link>
          </div>
        </section>
      </FocusLayout>
    )
  }

  return <ReadingPassageSession key={passage.id} passage={passage} />
}
