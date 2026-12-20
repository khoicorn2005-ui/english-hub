import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Headphones,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FocusLayout } from '../FocusLayout'
import {
  LISTENING_EXERCISES,
  TOTAL_LISTENING_COUNT,
} from '../../data/listeningLoader'
import {
  getOrInitSettings,
  recordListeningResult,
  updateUserSettings,
} from '../../db/database'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import type { PictureExercise } from '../../types/listening'
import type { SpeechRate } from '../../types/settings'
import {
  canPlayListeningAudio,
  playListeningAudio,
  playListeningSequence,
  stopAllListeningAudio,
} from '../../utils/listeningAudio'
import {
  getSavedSfxPreference,
  playRoundCompleteChime,
} from '../../utils/soundEffects'
import { AudioEqualizer } from './AudioEqualizer'
import { ListeningSceneArt } from './ListeningSceneArt'

interface PictureSessionViewProps {
  exercise: PictureExercise
}

export function PictureSessionView({ exercise }: PictureSessionViewProps) {
  const settings = useLiveQuery(() => getOrInitSettings(), [], null)

  const [rateOverride, setRateOverride] = useState<SpeechRate | null>(null)
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [isChecked, setIsChecked] = useState(false)
  const [isPlayingAll, setIsPlayingAll] = useState(false)
  const [activeAudioIndex, setActiveAudioIndex] = useState<number | null>(null)
  const [liveStatus, setLiveStatus] = useState('')

  const stopAudioRef = useRef<(() => void) | null>(null)

  const speechRate: SpeechRate = rateOverride ?? settings?.speechRate ?? 1.0
  const preferredVoiceName = settings?.preferredVoiceName ?? ''
  const audioAvailable = canPlayListeningAudio(
    exercise.audioUrl ?? exercise.options[0]?.audioUrl,
  )

  const nextExercise = useMemo(() => {
    const idx = LISTENING_EXERCISES.findIndex((item) => item.id === exercise.id)
    if (idx === -1 || idx + 1 >= LISTENING_EXERCISES.length) return null
    return LISTENING_EXERCISES[idx + 1]
  }, [exercise.id])

  const stopAudio = useCallback(() => {
    stopAudioRef.current?.()
    stopAudioRef.current = null
    stopAllListeningAudio()
    setIsPlayingAll(false)
    setActiveAudioIndex(null)
  }, [])

  useEffect(() => {
    return () => {
      stopAudio()
    }
  }, [stopAudio])

  const handleTogglePlayAll = () => {
    if (!audioAvailable) return
    if (isPlayingAll) {
      stopAudio()
      return
    }

    stopAudio()
    const items = exercise.options.map((opt) => ({
      text: `${opt.label}. ${opt.en}`,
      audioUrl: opt.audioUrl,
    }))

    stopAudioRef.current = playListeningSequence({
      items,
      rate: speechRate,
      preferredVoiceName,
      pauseMs: 780,
      onStart: () => setIsPlayingAll(true),
      onItemChange: (index) => setActiveAudioIndex(index),
      onEnd: () => {
        setIsPlayingAll(false)
        setActiveAudioIndex(null)
        stopAudioRef.current = null
      },
      onError: () => {
        setIsPlayingAll(false)
        setActiveAudioIndex(null)
        stopAudioRef.current = null
      },
    })
  }

  const handlePlaySingleOption = (index: number) => {
    if (!audioAvailable) return
    const opt = exercise.options[index]
    if (!opt) return

    if (!isPlayingAll && activeAudioIndex === index) {
      stopAudio()
      return
    }

    stopAudio()
    stopAudioRef.current = playListeningAudio({
      text: `${opt.label}. ${opt.en}`,
      audioUrl: opt.audioUrl,
      rate: speechRate,
      preferredVoiceName,
      onStart: () => setActiveAudioIndex(index),
      onEnd: () => {
        setActiveAudioIndex(null)
        stopAudioRef.current = null
      },
      onError: () => {
        setActiveAudioIndex(null)
        stopAudioRef.current = null
      },
    })
  }

  const handleRateChange = (nextRate: SpeechRate) => {
    setRateOverride(nextRate)
    void updateUserSettings({ speechRate: nextRate })
  }

  const handleCheckAnswer = () => {
    if (selectedIndex === null || isChecked) return
    stopAudio()
    const correct = selectedIndex === exercise.correctIndex
    setIsChecked(true)
    void recordListeningResult(exercise.id, 'picture', correct ? 100 : 0)
    if (correct && getSavedSfxPreference()) {
      playRoundCompleteChime()
    }
    const correctLabel = exercise.options[exercise.correctIndex].label
    setLiveStatus(
      correct
        ? `Chính xác! Đáp án đúng là ${correctLabel}.`
        : `Chưa đúng. Đáp án đúng là ${correctLabel}. Xem chi tiết cả 4 câu bên dưới.`,
    )
  }

  const handleRetry = () => {
    stopAudio()
    setSelectedIndex(null)
    setIsChecked(false)
    setLiveStatus('')
  }

  const isCorrect = isChecked && selectedIndex === exercise.correctIndex
  const progressPercent = isChecked ? 100 : selectedIndex !== null ? 50 : 15

  return (
    <FocusLayout
      exitTo="/listening"
      exitLabel="Luyện nghe"
      progressPercent={progressPercent}
      progressLabel="Tiến độ bài nghe mô tả tranh"
      statusText={`Bài ${exercise.order}/${TOTAL_LISTENING_COUNT} · ${exercise.level}`}
    >
      <article className="space-y-6">
        {/* Header */}
        <header className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
              Nghe mô tả tranh · TOEIC Part 1
            </span>
            <span className="rounded-full bg-subtle px-2.5 py-1 text-xs font-semibold text-ink-muted">
              Trình độ {exercise.level}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {exercise.title}
          </h1>
          <p className="text-sm text-ink-muted">{exercise.summaryVi}</p>
        </header>

        <div role="status" aria-live="polite" className="sr-only">
          {liveStatus}
        </div>

        {/* Scene Illustration Card */}
        <section
          aria-label="Tranh minh họa cần mô tả"
          className="overflow-hidden rounded-2xl border border-line bg-card p-3 sm:p-4"
        >
          <ListeningSceneArt
            sceneId={exercise.sceneId}
            imageUrl={exercise.imageUrl}
            alt={exercise.imageAlt}
          />
        </section>

        {/* Audio Playback Bar */}
        <section
          aria-label="Điều khiển phát âm thanh A B C D"
          className="rounded-2xl border border-line bg-card p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!audioAvailable}
                onClick={handleTogglePlayAll}
                className={[
                  'inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card',
                  isPlayingAll
                    ? 'bg-wrong-bg text-wrong hover:opacity-90'
                    : 'bg-accent text-accent-ink hover:bg-accent-hover',
                ].join(' ')}
              >
                {isPlayingAll ? (
                  <>
                    <Square
                      className="h-3.5 w-3.5 fill-current"
                      aria-hidden="true"
                    />
                    <span>Dừng phát</span>
                  </>
                ) : (
                  <>
                    <Play
                      className="h-4 w-4 fill-current"
                      aria-hidden="true"
                    />
                    <span>Nghe lần lượt A – B – C – D</span>
                  </>
                )}
              </button>

              <AudioEqualizer isPlaying={activeAudioIndex !== null} compact />
            </div>

            {/* Speed selector */}
            <div
              role="group"
              aria-label="Chọn tốc độ đọc"
              className="inline-flex self-start items-center gap-0.5 rounded-xl border border-line bg-page p-1 sm:self-auto"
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

          <p className="flex items-center gap-2 text-xs text-ink-muted">
            <Headphones className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
            <span>
              {isChecked
                ? 'Toàn bộ lời đọc và giải thích đã được mở — bạn có thể bấm loa ở từng câu để nghe đối chiếu.'
                : 'Chữ của 4 câu đang được ẩn để rèn nghe thật. Hãy nghe lần lượt hoặc bấm loa từng câu A, B, C, D rồi chọn đáp án khớp với tranh.'}
            </span>
          </p>
        </section>

        {/* Options Selection (Hidden text before check, full transcript after check) */}
        <section aria-labelledby="picture-options-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="picture-options-heading"
              className="text-base font-semibold text-ink"
            >
              {isChecked
                ? 'Lời đọc & Giải thích chi tiết 4 đáp án'
                : 'Chọn đáp án mô tả đúng bức tranh'}
            </h2>
            {!isChecked ? (
              <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mở chữ sau khi kiểm tra</span>
              </span>
            ) : null}
          </div>

          {/* Result Banner after checking */}
          {isChecked ? (
            <div
              className={[
                'flex items-start gap-3 rounded-2xl px-4 py-3.5 text-sm font-medium',
                isCorrect
                  ? 'bg-correct-bg text-correct'
                  : 'bg-wrong-bg text-wrong',
              ].join(' ')}
            >
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="font-semibold">
                  {isCorrect
                    ? `Chính xác! Đáp án ${exercise.options[exercise.correctIndex].label} mô tả đúng bức tranh.`
                    : `Chưa đúng — Đáp án đúng là ${exercise.options[exercise.correctIndex].label}.`}
                </p>
                <p className="text-xs opacity-90">
                  Tiến độ luyện nghe và chuỗi ngày học hôm nay đã được ghi nhận.
                </p>
              </div>
            </div>
          ) : null}

          <div
            role="radiogroup"
            aria-label="Các lựa chọn mô tả tranh A, B, C, D"
            className="space-y-2.5"
          >
            {exercise.options.map((option, idx) => {
              const isSelected = selectedIndex === idx
              const isActiveAudio = activeAudioIndex === idx
              const isCorrectOpt = idx === exercise.correctIndex
              const isUserWrong = isChecked && isSelected && !isCorrectOpt

              let cardTone =
                'border-line bg-card hover:border-accent/45 hover:bg-subtle/40'
              if (isChecked) {
                if (isCorrectOpt) {
                  cardTone = 'border-correct/50 bg-correct-bg/70'
                } else if (isUserWrong) {
                  cardTone = 'border-wrong/50 bg-wrong-bg/70'
                } else {
                  cardTone = 'border-line bg-card/85'
                }
              } else if (isActiveAudio) {
                cardTone = 'border-accent bg-accent-soft/65'
              } else if (isSelected) {
                cardTone = 'border-accent bg-accent-soft/45'
              }

              return (
                <div
                  key={option.label}
                  className={[
                    'rounded-2xl border p-4 transition-colors duration-150',
                    cardTone,
                  ].join(' ')}
                >
                  <div className="flex items-start justify-between gap-3">
                    {/* Selectable Radio Button Area */}
                    <button
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={isChecked}
                      onClick={() => setSelectedIndex(idx)}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-xl"
                    >
                      <span
                        className={[
                          'mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold transition-colors duration-150',
                          isChecked && isCorrectOpt
                            ? 'bg-correct text-white'
                            : isUserWrong
                              ? 'bg-wrong text-white'
                              : isActiveAudio || isSelected
                                ? 'bg-accent text-accent-ink'
                                : 'border border-line bg-page text-ink-muted',
                        ].join(' ')}
                      >
                        {option.label}
                      </span>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        {!isChecked ? (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="text-[15px] font-semibold text-ink">
                              Đáp án {option.label}
                            </span>
                            {isActiveAudio ? (
                              <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                                Đang đọc…
                              </span>
                            ) : isSelected ? (
                              <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                                Đang chọn
                              </span>
                            ) : (
                              <span className="text-xs text-ink-muted">
                                Bấm để chọn phương án này
                              </span>
                            )}
                          </div>
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={[
                                  'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                                  isCorrectOpt
                                    ? 'bg-card text-correct'
                                    : 'bg-wrong-bg text-wrong',
                                ].join(' ')}
                              >
                                {option.reasonLabel}
                              </span>
                              {isSelected ? (
                                <span className="rounded-full bg-card px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
                                  Bạn đã chọn
                                </span>
                              ) : null}
                            </div>

                            <p
                              lang="en"
                              translate="no"
                              className="text-base font-semibold leading-snug text-ink"
                            >
                              {option.en}
                            </p>
                            <p className="text-sm text-ink-muted">
                              {option.vi}
                            </p>
                            <p className="text-xs leading-relaxed text-ink-muted pt-0.5">
                              {option.reasonVi}
                            </p>
                          </>
                        )}
                      </div>
                    </button>

                    {/* Individual Option Replay Button */}
                    <button
                      type="button"
                      disabled={!audioAvailable}
                      onClick={() => handlePlaySingleOption(idx)}
                      aria-label={
                        isActiveAudio
                          ? `Dừng nghe câu ${option.label}`
                          : `Nghe lẻ câu ${option.label}`
                      }
                      className={[
                        'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                        isActiveAudio
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-line bg-page text-ink-muted hover:bg-subtle hover:text-ink',
                      ].join(' ')}
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isActiveAudio ? 'Đang phát' : `Nghe ${option.label}`}</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* Bottom CTA Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
          {!isChecked ? (
            <>
              <p className="text-xs text-ink-muted">
                Mẹo: nghe hết cả 4 câu trước khi chốt để tránh bẫy nghe nhầm từ.
              </p>
              <button
                type="button"
                disabled={selectedIndex === null}
                onClick={handleCheckAnswer}
                className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-6 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page"
              >
                Kiểm tra đáp án
              </button>
            </>
          ) : (
            <div className="flex w-full flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-card px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Nghe &amp; làm lại</span>
              </button>

              <div className="flex flex-wrap items-center gap-2.5">
                {nextExercise ? (
                  <Link
                    to={`/listening/${nextExercise.id}`}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span>Bài tiếp theo</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                ) : null}

                <Link
                  to="/listening"
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-card px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Về danh sách</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      </article>
    </FocusLayout>
  )
}
