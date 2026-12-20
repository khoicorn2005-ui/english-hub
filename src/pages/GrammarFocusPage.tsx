import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Lightbulb,
  NotebookPen,
  PenLine,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { FocusLayout } from '../components/FocusLayout'
import {
  GrammarExerciseCard,
  type ExerciseCheckResult,
} from '../components/grammar/GrammarExerciseCard'
import { SvoLegend, SvoSentence } from '../components/grammar/SvoSentence'
import { TenseTimeline } from '../components/grammar/TenseTimeline'
import {
  getAdjacentGrammarLessons,
  getGrammarLessonById,
} from '../data/grammarLoader'
import {
  getOrInitSettings,
  recordGrammarLessonResult,
  saveMistakeIfNew,
  updateUserSettings,
} from '../db/database'
import { useLiveQuery } from '../hooks/useLiveQuery'
import type { GrammarLesson, SentenceRole } from '../types/grammar'
import type { SpeechRate } from '../types/settings'
import {
  isSpeechSupported,
  speakEnglish,
  speakSequence,
  stopSpeaking,
} from '../utils/speech'

type StudyStage = 'theory' | 'examples' | 'practice'

const STAGE_ITEMS: ReadonlyArray<{
  id: StudyStage
  stepNumber: number
  label: string
  icon: typeof BookOpen
}> = [
  { id: 'theory', stepNumber: 1, label: 'Lý thuyết', icon: BookOpen },
  { id: 'examples', stepNumber: 2, label: 'Ví dụ & Nghe', icon: Volume2 },
  { id: 'practice', stepNumber: 3, label: 'Bài tập', icon: PenLine },
]

interface GrammarFocusContentProps {
  lesson: GrammarLesson
  nextLesson: GrammarLesson | null
}

function GrammarFocusContent({ lesson, nextLesson }: GrammarFocusContentProps) {
  const settings = useLiveQuery(() => getOrInitSettings(), [], null)

  const [stage, setStage] = useState<StudyStage>('theory')
  const [rateOverride, setRateOverride] = useState<SpeechRate | null>(null)
  const [speakingKey, setSpeakingKey] = useState<string | null>(null)
  const cancelSequenceRef = useRef<(() => void) | null>(null)

  // Practice stage state
  const [exerciseIndex, setExerciseIndex] = useState(0)
  const [sessionAttemptId, setSessionAttemptId] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [wrongCount, setWrongCount] = useState(0)
  const [lastSavedMistakeNote, setLastSavedMistakeNote] = useState<string>('')
  const [practiceFinished, setPracticeFinished] = useState(false)

  const speechAvailable = isSpeechSupported()
  const speechRate: SpeechRate = rateOverride ?? settings?.speechRate ?? 1.0

  const stopAudioEngine = useCallback(() => {
    if (cancelSequenceRef.current) {
      cancelSequenceRef.current()
      cancelSequenceRef.current = null
    }
    stopSpeaking()
    setSpeakingKey(null)
  }, [])

  useEffect(() => {
    return () => {
      if (cancelSequenceRef.current) {
        cancelSequenceRef.current()
        cancelSequenceRef.current = null
      }
      stopSpeaking()
    }
  }, [])

  const usedRoles = useMemo<SentenceRole[]>(() => {
    const order: SentenceRole[] = [
      'subject',
      'auxiliary',
      'verb',
      'object',
      'complement',
      'adverbial',
    ]
    const present = new Set<SentenceRole>()
    for (const example of lesson.examples) {
      for (const seg of example.segments) {
        present.add(seg.role)
      }
    }
    return order.filter((role) => present.has(role))
  }, [lesson.examples])

  const handleStageChange = (nextStage: StudyStage) => {
    stopAudioEngine()
    setStage(nextStage)
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    })
  }

  const handleRateChange = (nextRate: SpeechRate) => {
    setRateOverride(nextRate)
    void updateUserSettings({ speechRate: nextRate })
  }

  const handleSpeakSentence = (sentence: string, key: string) => {
    if (speakingKey === key) {
      stopAudioEngine()
      return
    }
    stopAudioEngine()
    speakEnglish(sentence, {
      rate: speechRate,
      preferredVoiceName: settings?.preferredVoiceName,
      onStart: () => setSpeakingKey(key),
      onEnd: () => setSpeakingKey(null),
      onError: () => setSpeakingKey(null),
    })
  }

  const handlePlayAllExamples = () => {
    if (speakingKey === 'all-examples') {
      stopAudioEngine()
      return
    }
    stopAudioEngine()
    const sentences = lesson.examples.map((ex) => ex.sentence)
    cancelSequenceRef.current = speakSequence(sentences, {
      rate: speechRate,
      preferredVoiceName: settings?.preferredVoiceName,
      onStart: () => setSpeakingKey('all-examples'),
      onEnd: () => {
        cancelSequenceRef.current = null
        setSpeakingKey(null)
      },
      onError: () => {
        cancelSequenceRef.current = null
        setSpeakingKey(null)
      },
    })
  }

  const totalExercises = lesson.exercises.length
  const currentExercise = lesson.exercises[exerciseIndex]

  const handleExerciseChecked = (result: ExerciseCheckResult) => {
    if (result.isCorrect) {
      setCorrectCount((prev) => prev + 1)
      setLastSavedMistakeNote('')
      return
    }

    setWrongCount((prev) => prev + 1)
    setLastSavedMistakeNote(
      'Đã tự động lưu vào Sổ tay lỗi sai để bạn ôn lại sau.',
    )

    if (currentExercise) {
      void saveMistakeIfNew({
        source: 'grammar',
        itemId: currentExercise.id,
        prompt: currentExercise.promptVi,
        userAnswer: result.userAnswer,
        correctAnswer: currentExercise.correctAnswer,
        noteVi: currentExercise.explanationVi,
      })
    }
  }

  const handleNextExercise = () => {
    setLastSavedMistakeNote('')
    if (exerciseIndex + 1 < totalExercises) {
      setExerciseIndex((prev) => prev + 1)
      return
    }

    setPracticeFinished(true)
    void recordGrammarLessonResult(lesson.id, correctCount, totalExercises)
  }

  const handleRetryPractice = () => {
    setExerciseIndex(0)
    setCorrectCount(0)
    setWrongCount(0)
    setLastSavedMistakeNote('')
    setPracticeFinished(false)
    setSessionAttemptId((prev) => prev + 1)
  }

  // Smooth progress calculation across 3 stages
  let progressPercent = 25
  let statusText = `Bài ${lesson.order} · Chặng 1/3`
  if (stage === 'examples') {
    progressPercent = 50
    statusText = `Bài ${lesson.order} · Chặng 2/3`
  } else if (stage === 'practice') {
    if (practiceFinished) {
      progressPercent = 100
      statusText = `Bài ${lesson.order} · Hoàn tất bài tập`
    } else {
      const answeredCount = correctCount + wrongCount
      progressPercent =
        50 + Math.round((answeredCount / Math.max(1, totalExercises)) * 50)
      statusText = `Bài ${lesson.order} · Câu ${exerciseIndex + 1}/${totalExercises}`
    }
  }

  const finalScorePercent =
    totalExercises > 0 ? Math.round((correctCount / totalExercises) * 100) : 0
  const passedLesson = finalScorePercent >= 60

  return (
    <FocusLayout
      exitTo="/grammar"
      exitLabel="Ngữ pháp"
      progressPercent={progressPercent}
      progressLabel={`Tiến độ học ${lesson.titleVi}`}
      statusText={statusText}
    >
      <article className="space-y-6">
        {/* 3-Stage Stepper */}
        <nav
          aria-label="3 chặng của bài học"
          className="grid grid-cols-3 gap-2 rounded-2xl border border-line bg-card p-1.5"
        >
          {STAGE_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = stage === item.id
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'step' : undefined}
                onClick={() => handleStageChange(item.id)}
                className={[
                  'flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold transition-colors duration-150 sm:gap-2 sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  isActive
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-muted hover:bg-subtle hover:text-ink',
                ].join(' ')}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {item.stepNumber}. {item.label}
                </span>
              </button>
            )
          })}
        </nav>

        {/* STAGE 1: VISUAL THEORY */}
        {stage === 'theory' ? (
          <div className="space-y-6">
            {/* Lesson Intro & Core Formula */}
            <section className="rounded-2xl border border-line bg-card p-5 sm:p-7 space-y-5">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                  Bài {lesson.order} · Lý thuyết trực quan
                </p>
                <h1 className="text-2xl font-bold tracking-tight text-ink">
                  {lesson.titleVi}
                </h1>
                <p translate="no" className="text-sm font-medium text-ink-muted">
                  {lesson.titleEn}
                </p>
              </div>

              <div className="rounded-xl border border-accent/25 bg-accent-soft px-4 py-3.5 space-y-1">
                <span className="block text-xs font-semibold uppercase tracking-wide text-accent">
                  Công thức cốt lõi
                </span>
                <p
                  translate="no"
                  className="font-ipa text-base font-semibold leading-relaxed text-ink break-words"
                >
                  {lesson.formula}
                </p>
              </div>

              {lesson.timelineType ? (
                <TenseTimeline
                  type={lesson.timelineType}
                  captionVi={lesson.timelineLabel}
                />
              ) : null}

              <div className="space-y-3">
                {lesson.explanationVi.map((paragraph, index) => (
                  <p
                    key={index}
                    className="text-[17px] leading-[1.75] text-ink"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            </section>

            {/* Structured Formula Rows (Parts of Speech OR 3 Forms) */}
            {lesson.formulaRows && lesson.formulaRows.length > 0 ? (
              <section
                aria-labelledby="formula-breakdown-heading"
                className="rounded-2xl border border-line bg-card p-5 sm:p-7 space-y-4"
              >
                <h2
                  id="formula-breakdown-heading"
                  className="text-lg font-semibold text-ink"
                >
                  Chi tiết dễ nhớ
                </h2>
                <div className="space-y-3">
                  {lesson.formulaRows.map((row) => (
                    <div
                      key={row.labelVi}
                      className="rounded-xl border border-line bg-page p-4 space-y-1.5"
                    >
                      <p className="text-sm font-semibold text-accent">
                        {row.labelVi}
                      </p>
                      <p className="font-ipa text-[15px] font-semibold text-ink break-words">
                        {row.formula}
                      </p>
                      {row.noteVi ? (
                        <p className="text-[15px] leading-relaxed text-ink-muted">
                          {row.noteVi}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {/* Signal Words (for Tense lessons) */}
            {lesson.signalWords && lesson.signalWords.length > 0 ? (
              <section
                aria-labelledby="signal-words-heading"
                className="rounded-2xl border border-line bg-card p-5 sm:p-6 space-y-3"
              >
                <h2
                  id="signal-words-heading"
                  className="text-lg font-semibold text-ink"
                >
                  Dấu hiệu nhận biết thường gặp
                </h2>
                <p className="text-sm text-ink-muted">
                  Thấy những cụm từ chỉ tần suất / thói quen này trong câu, hãy
                  nghĩ ngay tới Thì Hiện tại đơn:
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {lesson.signalWords.map((word) => (
                    <span
                      key={word}
                      translate="no"
                      className="rounded-xl border border-line bg-page px-3 py-1.5 font-ipa text-sm font-medium text-ink"
                    >
                      {word}
                    </span>
                  ))}
                </div>
              </section>
            ) : null}

            {/* Visual S-V-O Color Preview */}
            {lesson.examples.length > 0 ? (
              <section
                aria-labelledby="svo-preview-heading"
                className="rounded-2xl border border-line bg-card p-5 sm:p-6 space-y-4"
              >
                <div className="space-y-2">
                  <h2
                    id="svo-preview-heading"
                    className="text-lg font-semibold text-ink"
                  >
                    Nhìn nhanh cấu trúc S – V – O
                  </h2>
                  <SvoLegend roles={usedRoles} />
                </div>

                <div className="space-y-3">
                  {lesson.examples.slice(0, 2).map((example) => (
                    <div
                      key={example.sentence}
                      className="rounded-xl border border-line bg-page p-4 space-y-2.5"
                    >
                      <SvoSentence segments={example.segments} showNotes />
                      <p className="text-[15px] text-ink-muted">
                        → {example.meaningVi}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {/* Practical Beginner Tips */}
            {lesson.tipsVi && lesson.tipsVi.length > 0 ? (
              <section
                aria-labelledby="tips-heading"
                className="rounded-2xl border border-line bg-card p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <Lightbulb
                    className="h-5 w-5 text-accent"
                    aria-hidden="true"
                  />
                  <h2 id="tips-heading" className="text-lg font-semibold text-ink">
                    Mẹo nhỏ tránh lỗi sai phổ biến
                  </h2>
                </div>
                <ul className="space-y-3">
                  {lesson.tipsVi.map((tip) => (
                    <li
                      key={tip.titleVi}
                      className="rounded-xl border border-line bg-page p-4 space-y-1"
                    >
                      <p className="text-base font-semibold text-ink">
                        {tip.titleVi}
                      </p>
                      <p className="text-[15px] leading-relaxed text-ink-muted">
                        {tip.contentVi}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {/* Stage 1 -> Stage 2 CTA */}
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => handleStageChange('examples')}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-6 text-base font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page"
              >
                <span>Sang Chặng 2: Ví dụ &amp; Nghe đọc</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}

        {/* STAGE 2: EXAMPLES WITH AUDIO */}
        {stage === 'examples' ? (
          <div className="space-y-6">
            <section className="rounded-2xl border border-line bg-card p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                  Chặng 2/3 · Nghe và đọc nhẩm theo
                </p>
                <h1 className="text-xl font-bold text-ink sm:text-2xl">
                  Ví dụ thực tế có âm thanh
                </h1>
                <p className="text-[15px] text-ink-muted">
                  Bấm “Nghe” ở từng câu để quen nhịp đọc tiếng Anh. Bạn có thể
                  chọn tốc độ 0.75x nếu muốn nghe chậm từng từ.
                </p>
              </div>

              {/* Audio Bar */}
              <div className="flex flex-col items-center justify-between gap-3 rounded-xl bg-page p-4 sm:flex-row">
                <button
                  type="button"
                  disabled={!speechAvailable}
                  onClick={handlePlayAllExamples}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {speakingKey === 'all-examples' ? (
                    <>
                      <Square
                        className="h-4 w-4 fill-current"
                        aria-hidden="true"
                      />
                      <span>Dừng đọc tất cả</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                      <span>
                        Nghe lần lượt {lesson.examples.length} câu ví dụ
                      </span>
                    </>
                  )}
                </button>

                <div
                  role="group"
                  aria-label="Chọn tốc độ đọc câu ví dụ"
                  className="inline-flex items-center gap-1 rounded-xl border border-line bg-card p-1"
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

              {!speechAvailable ? (
                <p className="rounded-xl bg-wrong-bg px-4 py-3 text-sm text-wrong">
                  Trình duyệt hiện tại chưa hỗ trợ phát âm tự động. Bạn vẫn có
                  thể đọc các câu ví dụ tô màu bên dưới, hoặc mở bằng Chrome /
                  Edge để nghe giọng đọc.
                </p>
              ) : null}

              <SvoLegend roles={usedRoles} />
            </section>

            <ul className="space-y-4">
              {lesson.examples.map((example, idx) => {
                const key = `ex:${idx}`
                const isPlaying = speakingKey === key
                return (
                  <li
                    key={example.sentence}
                    className="rounded-2xl border border-line bg-card p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink-muted">
                        {example.labelVi ?? `Ví dụ ${idx + 1}`}
                      </span>
                      <button
                        type="button"
                        disabled={!speechAvailable}
                        onClick={() => handleSpeakSentence(example.sentence, key)}
                        aria-label={`Nghe đọc câu ${example.sentence}`}
                        className={[
                          'inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                          isPlaying
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-line bg-page text-ink hover:border-accent/40 hover:bg-subtle',
                        ].join(' ')}
                      >
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                        <span>{isPlaying ? 'Đang đọc…' : 'Nghe'}</span>
                      </button>
                    </div>

                    <SvoSentence segments={example.segments} showNotes />

                    <p className="border-t border-line pt-2.5 text-[15px] text-ink-muted">
                      {example.meaningVi}
                    </p>
                  </li>
                )
              })}
            </ul>

            <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => handleStageChange('theory')}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-card px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Xem lại lý thuyết</span>
              </button>

              <button
                type="button"
                onClick={() => handleStageChange('practice')}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-6 text-base font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page"
              >
                <span>Sang Chặng 3: Làm bài tập ({totalExercises} câu)</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}

        {/* STAGE 3: INTERACTIVE PRACTICE */}
        {stage === 'practice' ? (
          <div className="space-y-5">
            {!practiceFinished && currentExercise ? (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
                  <div className="min-w-0">
                    <h1 className="text-lg font-bold text-ink">
                      Bài tập · Bài {lesson.order}
                    </h1>
                    <p className="text-sm font-medium text-ink-muted tabular-nums">
                      Câu {exerciseIndex + 1} / {totalExercises}
                    </p>
                  </div>
                  <p className="text-sm text-ink-muted tabular-nums">
                    Đúng: <strong className="text-correct">{correctCount}</strong>
                    {wrongCount > 0 ? (
                      <>
                        {' '}
                        · Cần ôn:{' '}
                        <strong className="text-wrong">{wrongCount}</strong>
                      </>
                    ) : null}
                  </p>
                </div>

                <GrammarExerciseCard
                  key={`${sessionAttemptId}-${currentExercise.id}`}
                  exercise={currentExercise}
                  onChecked={handleExerciseChecked}
                  onNext={handleNextExercise}
                  nextButtonLabel={
                    exerciseIndex + 1 < totalExercises
                      ? 'Câu tiếp theo'
                      : 'Xem kết quả bài học'
                  }
                  extraStatusNote={lastSavedMistakeNote}
                />
              </>
            ) : (
              /* Lesson Completion Summary */
              <section className="rounded-2xl border border-line bg-card p-6 sm:p-8 text-center space-y-5">
                <span
                  className={[
                    'mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl',
                    passedLesson
                      ? 'bg-correct-bg text-correct'
                      : 'bg-wrong-bg text-wrong',
                  ].join(' ')}
                >
                  <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                </span>

                <div className="space-y-2">
                  <h1 className="text-2xl font-bold text-ink">
                    {passedLesson
                      ? 'Tuyệt vời! Bạn đã hoàn thành bài học'
                      : 'Bạn đã hoàn tất lượt luyện tập'}
                  </h1>
                  <p className="text-base text-ink-muted">
                    Kết quả:{' '}
                    <strong className="text-ink tabular-nums">
                      {correctCount}/{totalExercises} câu đúng ({finalScorePercent}%)
                    </strong>
                  </p>
                  <p className="mx-auto max-w-md text-[15px] leading-relaxed text-ink-muted">
                    {wrongCount > 0
                      ? `${wrongCount} câu làm chưa đúng đã được lưu tự động vào Sổ tay lỗi sai. Bạn có thể ôn lại ngay để nắm chắc hơn nhé.`
                      : 'Bạn trả lời đúng toàn bộ câu hỏi của bài này! Tiến độ đã được lưu tự động.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  {wrongCount > 0 ? (
                    <Link
                      to="/grammar/mistakes/review"
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <NotebookPen className="h-4 w-4" aria-hidden="true" />
                      <span>Ôn lại {wrongCount} câu sai ngay</span>
                    </Link>
                  ) : nextLesson ? (
                    <Link
                      to={`/grammar/${nextLesson.id}`}
                      className="inline-flex h-11 max-w-full items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <span className="truncate">
                        Sang Bài {nextLesson.order}
                      </span>
                      <ArrowRight
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                    </Link>
                  ) : null}

                  <button
                    type="button"
                    onClick={handleRetryPractice}
                    className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-page px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Làm lại bài tập</span>
                  </button>

                  <Link
                    to="/grammar"
                    className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-page px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span>Về danh sách bài học</span>
                  </Link>
                </div>

                {wrongCount > 0 && nextLesson ? (
                  <div className="border-t border-line pt-4">
                    <Link
                      to={`/grammar/${nextLesson.id}`}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
                    >
                      <span>Hoặc chuyển sang Bài {nextLesson.order}: {nextLesson.titleVi}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                ) : null}
              </section>
            )}
          </div>
        ) : null}
      </article>
    </FocusLayout>
  )
}

export function GrammarFocusPage() {
  const { lessonId } = useParams<{ lessonId: string }>()
  const lesson = getGrammarLessonById(lessonId)

  if (!lesson) {
    return (
      <FocusLayout
        exitTo="/grammar"
        exitLabel="Ngữ pháp"
        progressPercent={0}
        progressLabel="Bài học ngữ pháp"
      >
        <div className="space-y-4 rounded-2xl border border-line bg-card p-8 text-center">
          <h1 className="text-xl font-bold text-ink">
            Không tìm thấy bài học này
          </h1>
          <p className="text-base text-ink-muted">
            Đường dẫn bài học chưa đúng hoặc bài học chưa được mở. Hãy quay lại
            danh sách Ngữ pháp để chọn bài sẵn sàng.
          </p>
          <Link
            to="/grammar"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Quay lại Ngữ pháp</span>
          </Link>
        </div>
      </FocusLayout>
    )
  }

  const { next } = getAdjacentGrammarLessons(lesson.id)

  return (
    <GrammarFocusContent
      key={lesson.id}
      lesson={lesson}
      nextLesson={next}
    />
  )
}
