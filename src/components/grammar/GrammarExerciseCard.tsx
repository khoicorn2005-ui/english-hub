import { CheckCircle2, Info, RotateCcw } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import type { GrammarExercise, GrammarExerciseType } from '../../types/grammar'

const EXERCISE_TYPE_LABEL: Record<GrammarExerciseType, string> = {
  'multiple-choice': 'Trắc nghiệm',
  'fill-blank': 'Điền vào chỗ trống',
  'word-order': 'Ghép từ thành câu',
}

function normalizeAnswer(raw: string): string {
  return raw
    .trim()
    .replaceAll('’', "'")
    .replaceAll('‘', "'")
    .replace(/\s+/g, ' ')
    .replace(/[.?!]+$/, '')
    .toLowerCase()
}

export interface ExerciseCheckResult {
  isCorrect: boolean
  userAnswer: string
}

interface GrammarExerciseCardProps {
  exercise: GrammarExercise
  lessonTitleVi?: string
  onChecked: (result: ExerciseCheckResult) => void
  onNext: () => void
  nextButtonLabel: string
  extraStatusNote?: string
}

export function GrammarExerciseCard({
  exercise,
  lessonTitleVi,
  onChecked,
  onNext,
  nextButtonLabel,
  extraStatusNote,
}: GrammarExerciseCardProps) {
  const inputId = useId()
  const [selectedOption, setSelectedOption] = useState<string>('')
  const [typedAnswer, setTypedAnswer] = useState<string>('')
  const [selectedWordIndexes, setSelectedWordIndexes] = useState<number[]>([])
  const [checkedResult, setCheckedResult] =
    useState<ExerciseCheckResult | null>(null)

  const wordBank = exercise.options ?? []
  const assembledSentence = selectedWordIndexes
    .map((idx) => wordBank[idx])
    .join(' ')

  const currentUserAnswer =
    exercise.type === 'multiple-choice'
      ? selectedOption
      : exercise.type === 'fill-blank'
        ? typedAnswer.trim()
        : assembledSentence

  const canCheck =
    checkedResult === null &&
    (exercise.type === 'word-order'
      ? selectedWordIndexes.length === wordBank.length && wordBank.length > 0
      : currentUserAnswer.length > 0)

  const evaluateAnswer = () => {
    if (!canCheck) return

    const validTargets = [
      exercise.correctAnswer,
      ...(exercise.acceptedAnswers ?? []),
    ].map(normalizeAnswer)

    const normalizedUser = normalizeAnswer(currentUserAnswer)
    const isCorrect = validTargets.includes(normalizedUser)
    const result: ExerciseCheckResult = {
      isCorrect,
      userAnswer: currentUserAnswer,
    }

    setCheckedResult(result)
    onChecked(result)
  }

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (checkedResult !== null) {
      onNext()
      return
    }
    evaluateAnswer()
  }

  const handleAddWord = (index: number) => {
    if (checkedResult !== null) return
    if (selectedWordIndexes.includes(index)) return
    setSelectedWordIndexes((prev) => [...prev, index])
  }

  const handleRemoveWordAt = (position: number) => {
    if (checkedResult !== null) return
    setSelectedWordIndexes((prev) => prev.filter((_, idx) => idx !== position))
  }

  const handleResetWords = () => {
    if (checkedResult !== null) return
    setSelectedWordIndexes([])
  }

  const blankParts =
    exercise.type === 'fill-blank' ? exercise.questionEn.split('___') : null

  return (
    <form
      onSubmit={handleFormSubmit}
      className="rounded-2xl border border-line bg-card p-5 sm:p-7 space-y-6"
    >
      {/* Question Header */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
            {EXERCISE_TYPE_LABEL[exercise.type]}
          </span>
          {lessonTitleVi ? (
            <span className="rounded-full bg-subtle px-3 py-1 text-xs font-medium text-ink-muted truncate max-w-full">
              {lessonTitleVi}
            </span>
          ) : null}
        </div>

        <h2 className="text-lg font-semibold leading-relaxed text-ink">
          {exercise.promptVi}
        </h2>

        {/* Question Context Box */}
        {exercise.type === 'fill-blank' && blankParts && blankParts.length === 2 ? (
          <div className="rounded-xl border border-line bg-page px-4 py-4 text-[18px] leading-relaxed font-medium text-ink">
            <span translate="no">{blankParts[0]}</span>
            <span
              translate="no"
              className={[
                'mx-1 inline-block min-w-20 border-b-2 px-2 text-center font-semibold',
                checkedResult
                  ? checkedResult.isCorrect
                    ? 'border-correct text-correct'
                    : 'border-wrong text-wrong'
                  : 'border-accent text-accent',
              ].join(' ')}
            >
              {typedAnswer.trim() ? typedAnswer.trim() : '…'}
            </span>
            <span translate="no">{blankParts[1]}</span>
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-page px-4 py-3.5 text-[17px] font-medium leading-relaxed text-ink">
            <span translate={exercise.type === 'word-order' ? undefined : 'no'}>
              {exercise.questionEn}
            </span>
          </div>
        )}
      </div>

      {/* Interaction Area by Type */}
      {exercise.type === 'multiple-choice' && exercise.options ? (
        <div
          role="group"
          aria-label="Các lựa chọn trả lời"
          className="space-y-2.5"
        >
          {exercise.options.map((option, index) => {
            const letter = String.fromCharCode(65 + index)
            const isSelected = selectedOption === option
            const isRightOption =
              normalizeAnswer(option) === normalizeAnswer(exercise.correctAnswer)

            let optionClasses =
              'border-line bg-page text-ink hover:border-accent/50 hover:bg-subtle/60'

            if (checkedResult !== null) {
              if (isRightOption) {
                optionClasses =
                  'border-correct/50 bg-correct-bg text-correct font-semibold'
              } else if (isSelected && !checkedResult.isCorrect) {
                optionClasses = 'border-wrong/50 bg-wrong-bg text-wrong'
              } else {
                optionClasses = 'border-line bg-page/60 text-ink-muted opacity-70'
              }
            } else if (isSelected) {
              optionClasses =
                'border-accent bg-accent-soft text-accent font-semibold'
            }

            return (
              <button
                key={option}
                type="button"
                disabled={checkedResult !== null}
                aria-pressed={isSelected}
                onClick={() => setSelectedOption(option)}
                className={[
                  'flex min-h-12 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-base transition-colors duration-150 disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card',
                  optionClasses,
                ].join(' ')}
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/25 text-xs font-bold tabular-nums"
                >
                  {letter}
                </span>
                <span className="min-w-0 flex-1 break-words">{option}</span>
                {checkedResult !== null && isRightOption ? (
                  <CheckCircle2
                    className="h-5 w-5 shrink-0"
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            )
          })}
        </div>
      ) : null}

      {exercise.type === 'fill-blank' ? (
        <div className="space-y-2">
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-ink"
          >
            Nhập từ cần điền vào chỗ trống
          </label>
          <input
            id={inputId}
            name={`answer-${exercise.id}`}
            type="text"
            value={typedAnswer}
            disabled={checkedResult !== null}
            autoComplete="off"
            spellCheck={false}
            placeholder="Nhập đáp án tiếng Anh…"
            onChange={(event) => setTypedAnswer(event.target.value)}
            className="h-12 w-full rounded-xl border border-line bg-page px-4 text-base text-ink placeholder:text-ink-muted/70 transition-colors duration-150 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-75"
          />
          {exercise.hintVi ? (
            <p className="text-sm text-ink-muted">{exercise.hintVi}</p>
          ) : null}
        </div>
      ) : null}

      {exercise.type === 'word-order' ? (
        <div className="space-y-4">
          {/* Sentence Tray */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-ink">
                Câu bạn đang ghép:
              </span>
              {selectedWordIndexes.length > 0 && checkedResult === null ? (
                <button
                  type="button"
                  onClick={handleResetWords}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors duration-150 hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Xếp lại</span>
                </button>
              ) : null}
            </div>

            <div
              aria-label="Khung ghép câu"
              className={[
                'flex min-h-16 flex-wrap items-center gap-2 rounded-xl border-2 border-dashed p-3 transition-colors duration-150',
                checkedResult
                  ? checkedResult.isCorrect
                    ? 'border-correct/50 bg-correct-bg/50'
                    : 'border-wrong/50 bg-wrong-bg/50'
                  : 'border-line bg-page',
              ].join(' ')}
            >
              {selectedWordIndexes.length === 0 ? (
                <span className="text-sm text-ink-muted">
                  Bấm lần lượt các mảnh từ bên dưới để xếp thành câu hoàn chỉnh…
                </span>
              ) : (
                selectedWordIndexes.map((wordIndex, position) => {
                  const token = wordBank[wordIndex]
                  return (
                    <button
                      key={`${wordIndex}-${position}`}
                      type="button"
                      disabled={checkedResult !== null}
                      onClick={() => handleRemoveWordAt(position)}
                      aria-label={`Bỏ mảnh từ ${token} khỏi câu`}
                      className="inline-flex min-h-10 items-center rounded-xl border border-accent/40 bg-accent-soft px-3.5 py-1.5 text-base font-semibold text-accent transition-colors duration-150 hover:opacity-85 disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <span translate="no">{token}</span>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          {/* Word Bank */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-ink-muted">
              Chọn từng mảnh từ theo đúng thứ tự:
            </span>
            <div
              role="group"
              aria-label="Danh sách mảnh từ"
              className="flex flex-wrap gap-2"
            >
              {wordBank.map((token, index) => {
                const isUsed = selectedWordIndexes.includes(index)
                return (
                  <button
                    key={`${token}-${index}`}
                    type="button"
                    disabled={isUsed || checkedResult !== null}
                    onClick={() => handleAddWord(index)}
                    aria-label={`Chọn mảnh từ ${token}`}
                    className={[
                      'inline-flex min-h-11 items-center rounded-xl border px-4 py-2 text-base font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                      isUsed
                        ? 'border-dashed border-line bg-subtle/50 text-ink-muted/40 cursor-default'
                        : 'border-line bg-card text-ink hover:border-accent/50 hover:bg-subtle',
                    ].join(' ')}
                  >
                    <span translate="no">{token}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* Gentle Feedback Box */}
      <div aria-live="polite">
        {checkedResult !== null ? (
          <div
            className={[
              'rounded-xl border p-4 space-y-2',
              checkedResult.isCorrect
                ? 'border-correct/30 bg-correct-bg text-correct'
                : 'border-wrong/30 bg-wrong-bg text-wrong',
            ].join(' ')}
          >
            <div className="flex items-center gap-2 font-semibold">
              {checkedResult.isCorrect ? (
                <>
                  <CheckCircle2
                    className="h-5 w-5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Chính xác! Rất tốt.</span>
                </>
              ) : (
                <>
                  <Info className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Chưa đúng — cùng xem lại nhé</span>
                </>
              )}
            </div>

            {!checkedResult.isCorrect ? (
              <p className="text-[15px] text-ink">
                Đáp án đúng:{' '}
                <strong translate="no" className="font-semibold">
                  {exercise.correctAnswer}
                </strong>
              </p>
            ) : null}

            <p className="text-[15px] leading-relaxed text-ink">
              {exercise.explanationVi}
            </p>

            {extraStatusNote ? (
              <p className="pt-1 text-xs font-medium opacity-90">
                {extraStatusNote}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
        {checkedResult === null ? (
          <button
            type="submit"
            disabled={!canCheck}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-accent px-6 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          >
            Kiểm tra đáp án
          </button>
        ) : (
          <button
            type="submit"
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-accent px-6 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          >
            {nextButtonLabel}
          </button>
        )}
      </div>
    </form>
  )
}
