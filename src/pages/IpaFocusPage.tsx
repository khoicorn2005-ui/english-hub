import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  GitCompareArrows,
  Square,
  Volume2,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FocusLayout } from '../components/FocusLayout'
import {
  getAdjacentIpaSounds,
  getIpaSoundById,
  TOTAL_IPA_COUNT,
} from '../data/ipaLoader'
import {
  db,
  getOrInitSettings,
  recordIpaPractice,
  toggleIpaMastered,
  updateUserSettings,
} from '../db/database'
import { useLiveQuery } from '../hooks/useLiveQuery'
import type { IpaCategory, IpaSound } from '../types/ipa'
import type { SpeechRate } from '../types/settings'
import {
  isSpeechSupported,
  speakEnglish,
  speakSequence,
  stopSpeaking,
} from '../utils/speech'

const CATEGORY_LABEL: Record<IpaCategory, string> = {
  monophthong: 'Nguyên âm đơn',
  diphthong: 'Nguyên âm đôi',
  consonant: 'Phụ âm',
}

interface IpaFocusContentProps {
  sound: IpaSound
  prev: IpaSound | null
  next: IpaSound | null
  index: number
  masteredCount: number
}

function IpaFocusContent({
  sound,
  prev,
  next,
  index,
  masteredCount,
}: IpaFocusContentProps) {
  const navigate = useNavigate()
  const pairedSound = sound.pairId ? getIpaSoundById(sound.pairId) : undefined

  const settings = useLiveQuery(() => getOrInitSettings(), [], null)
  const soundProgress = useLiveQuery(
    () => db.ipaProgress.get(sound.id),
    [sound.id],
    undefined,
  )

  const [rateOverride, setRateOverride] = useState<SpeechRate | null>(null)
  const [speakingKey, setSpeakingKey] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string>('')
  const cancelSequenceRef = useRef<(() => void) | null>(null)

  const speechAvailable = isSpeechSupported()
  const speechRate: SpeechRate = rateOverride ?? settings?.speechRate ?? 1.0

  const stopAudioEngine = useCallback(() => {
    if (cancelSequenceRef.current) {
      cancelSequenceRef.current()
      cancelSequenceRef.current = null
    }
    stopSpeaking()
  }, [])

  useEffect(() => {
    return () => {
      stopAudioEngine()
    }
  }, [stopAudioEngine])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }

      if (event.key === 'Escape') {
        navigate('/ipa')
      } else if (event.key === 'ArrowLeft' && prev) {
        navigate(`/ipa/${prev.id}`)
      } else if (event.key === 'ArrowRight' && next) {
        navigate(`/ipa/${next.id}`)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigate, prev, next])

  const handleRateChange = (nextRate: SpeechRate) => {
    setRateOverride(nextRate)
    void updateUserSettings({ speechRate: nextRate })
  }

  const handleSpeakWord = (word: string) => {
    stopAudioEngine()
    setSpeakingKey(null)

    const started = speakEnglish(word, {
      rate: speechRate,
      preferredVoiceName: settings?.preferredVoiceName,
      onStart: () => setSpeakingKey(`word:${word}`),
      onEnd: () => setSpeakingKey(null),
      onError: () => setSpeakingKey(null),
    })

    if (started) {
      void recordIpaPractice(sound.id)
    }
  }

  const handlePlayAllExamples = () => {
    if (speakingKey === 'sequence') {
      stopAudioEngine()
      setSpeakingKey(null)
      return
    }

    stopAudioEngine()
    const words = sound.examples.map((ex) => ex.word)
    cancelSequenceRef.current = speakSequence(words, {
      rate: speechRate,
      preferredVoiceName: settings?.preferredVoiceName,
      onStart: () => setSpeakingKey('sequence'),
      onEnd: () => {
        cancelSequenceRef.current = null
        setSpeakingKey(null)
      },
      onError: () => {
        cancelSequenceRef.current = null
        setSpeakingKey(null)
      },
    })
    void recordIpaPractice(sound.id)
  }

  const handleToggleMastered = async () => {
    const updated = await toggleIpaMastered(sound.id)
    setStatusMessage(
      updated.mastered
        ? `Đã lưu: bạn đã nắm vững âm /${sound.symbol}/.`
        : `Đã bỏ đánh dấu nắm vững cho âm /${sound.symbol}/.`,
    )
  }

  const overallPercent = (masteredCount / TOTAL_IPA_COUNT) * 100
  const isMastered = Boolean(soundProgress?.mastered)
  const practiceCount = soundProgress?.practiceCount ?? 0

  return (
    <FocusLayout
      exitTo="/ipa"
      exitLabel="Bảng IPA"
      progressPercent={overallPercent}
      progressLabel="Tiến độ nắm vững 44 âm IPA"
      statusText={`Âm ${index + 1}/${TOTAL_IPA_COUNT} · Đã vững ${masteredCount}/${TOTAL_IPA_COUNT}`}
    >
      <article className="space-y-6">
        {/* Main IPA Identity & Audio Controls */}
        <section className="rounded-2xl border border-line bg-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-subtle px-3 py-1 text-xs font-semibold text-ink-muted">
                {CATEGORY_LABEL[sound.category]}
              </span>
              {sound.voicing ? (
                <span
                  className={[
                    'rounded-full px-3 py-1 text-xs font-semibold',
                    sound.voicing === 'voiced'
                      ? 'bg-accent-soft text-accent'
                      : 'border border-dashed border-line bg-page text-ink-muted',
                  ].join(' ')}
                >
                  {sound.voicing === 'voiced'
                    ? 'Hữu thanh (Rung cổ họng)'
                    : 'Vô thanh (Không rung cổ họng)'}
                </span>
              ) : null}
            </div>

            {pairedSound ? (
              <Link
                to={`/ipa/${pairedSound.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-page px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors duration-150 hover:border-accent/40 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <GitCompareArrows
                  className="h-3.5 w-3.5 text-accent"
                  aria-hidden="true"
                />
                <span>
                  So sánh với{' '}
                  <span translate="no" className="font-ipa font-semibold text-ink">
                    /{pairedSound.symbol}/
                  </span>
                </span>
              </Link>
            ) : null}
          </div>

          <div className="space-y-3 py-2 text-center">
            <h1
              translate="no"
              className="font-ipa text-5xl font-bold tracking-tight text-ink sm:text-6xl"
            >
              /{sound.symbol}/
            </h1>
            <p className="text-lg font-medium leading-relaxed text-ink">
              {sound.vietnameseHint}
            </p>
          </div>

          {/* Speech Controls */}
          <div className="flex flex-col items-center justify-between gap-4 rounded-xl bg-page p-4 sm:flex-row">
            <button
              type="button"
              onClick={handlePlayAllExamples}
              disabled={!speechAvailable}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page"
            >
              {speakingKey === 'sequence' ? (
                <>
                  <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Dừng đọc mẫu</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  <span>Nghe đọc 3 từ mẫu (Anh-Mỹ)</span>
                </>
              )}
            </button>

            <div
              role="group"
              aria-label="Chọn tốc độ đọc"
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
              Trình duyệt hiện tại chưa hỗ trợ Web Speech API. Bạn vẫn có thể học
              khẩu hình và phiên âm bên dưới, hoặc mở bằng Chrome / Edge để nghe âm thanh.
            </p>
          ) : null}
        </section>

        {/* Mouth & Tongue Placement Guide */}
        <section
          aria-labelledby="mouth-tip-heading"
          className="rounded-2xl border border-line bg-card p-6 space-y-4"
        >
          <h2 id="mouth-tip-heading" className="text-lg font-semibold text-ink">
            Cách đặt khẩu hình &amp; lưỡi
          </h2>
          <p className="text-[17px] leading-[1.75] text-ink">
            {sound.mouthTip}
          </p>

          <div className="flex items-start gap-3 rounded-xl border border-line bg-page p-4">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-wrong"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-ink">
                Lỗi người Việt thường gặp
              </p>
              <p className="text-[15px] leading-relaxed text-ink-muted">
                {sound.commonMistake}
              </p>
            </div>
          </div>
        </section>

        {/* 3 Example Words */}
        <section
          aria-labelledby="examples-heading"
          className="rounded-2xl border border-line bg-card p-6 space-y-4"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="examples-heading" className="text-lg font-semibold text-ink">
              3 từ ví dụ thực tế
            </h2>
            {practiceCount > 0 ? (
              <span className="text-xs text-ink-muted tabular-nums">
                Đã nghe luyện {practiceCount} lần
              </span>
            ) : null}
          </div>

          <ul className="divide-y divide-line">
            {sound.examples.map((example) => {
              const isPlaying = speakingKey === `word:${example.word}`
              return (
                <li
                  key={example.word}
                  className="flex items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <span
                        translate="no"
                        className="text-lg font-semibold text-ink"
                      >
                        {example.word}
                      </span>
                      <span
                        translate="no"
                        className="font-ipa text-[15px] font-medium text-accent"
                      >
                        {example.ipa}
                      </span>
                    </div>
                    <p className="text-[15px] text-ink-muted">
                      {example.meaningVi}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!speechAvailable}
                    onClick={() => handleSpeakWord(example.word)}
                    aria-label={`Nghe phát âm từ ${example.word}`}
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
                </li>
              )
            })}
          </ul>
        </section>

        {/* Mastery Toggle & Prev/Next Navigation */}
        <section className="space-y-4 pt-1">
          <button
            type="button"
            onClick={() => void handleToggleMastered()}
            aria-pressed={isMastered}
            className={[
              'flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl px-6 text-base font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page',
              isMastered
                ? 'border border-correct/40 bg-correct-bg text-correct hover:opacity-90'
                : 'bg-accent text-accent-ink hover:bg-accent-hover',
            ].join(' ')}
          >
            {isMastered ? (
              <>
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                <span>Đã nắm vững âm này</span>
              </>
            ) : (
              <>
                <Circle className="h-5 w-5" aria-hidden="true" />
                <span>Đánh dấu “Đã nắm vững âm này”</span>
              </>
            )}
          </button>

          <p
            role="status"
            aria-live="polite"
            className="min-h-5 text-center text-sm text-correct"
          >
            {statusMessage}
          </p>

          <nav
            aria-label="Chuyển đổi giữa các âm IPA"
            className="grid grid-cols-2 gap-3"
          >
            {prev ? (
              <Link
                to={`/ipa/${prev.id}`}
                className="flex items-center gap-2 rounded-2xl border border-line bg-card px-4 py-3 text-sm font-medium text-ink transition-colors duration-150 hover:border-accent/40 hover:bg-subtle/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ArrowLeft
                  className="h-4 w-4 shrink-0 text-ink-muted"
                  aria-hidden="true"
                />
                <span className="truncate">
                  Âm trước:{' '}
                  <span translate="no" className="font-ipa font-semibold text-accent">
                    /{prev.symbol}/
                  </span>
                </span>
              </Link>
            ) : (
              <div aria-hidden="true" />
            )}

            {next ? (
              <Link
                to={`/ipa/${next.id}`}
                className="flex items-center justify-end gap-2 rounded-2xl border border-line bg-card px-4 py-3 text-sm font-medium text-ink transition-colors duration-150 hover:border-accent/40 hover:bg-subtle/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className="truncate">
                  Âm tiếp:{' '}
                  <span translate="no" className="font-ipa font-semibold text-accent">
                    /{next.symbol}/
                  </span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-ink-muted"
                  aria-hidden="true"
                />
              </Link>
            ) : (
              <Link
                to="/ipa"
                className="flex items-center justify-end gap-2 rounded-2xl border border-line bg-card px-4 py-3 text-sm font-medium text-accent transition-colors duration-150 hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span>Hoàn tất · Về bảng IPA</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            )}
          </nav>

          <p className="text-center text-xs text-ink-muted">
            Phím tắt:{' '}
            <kbd className="rounded border border-line bg-card px-1.5 py-0.5 font-ipa">
              ←
            </kbd>{' '}
            <kbd className="rounded border border-line bg-card px-1.5 py-0.5 font-ipa">
              →
            </kbd>{' '}
            chuyển âm ·{' '}
            <kbd className="rounded border border-line bg-card px-1.5 py-0.5 font-ipa">
              Esc
            </kbd>{' '}
            quay lại bảng IPA
          </p>
        </section>
      </article>
    </FocusLayout>
  )
}

export function IpaFocusPage() {
  const { soundId } = useParams<{ soundId: string }>()
  const sound = getIpaSoundById(soundId)
  const masteredCount = useLiveQuery(
    () => db.ipaProgress.filter((item) => item.mastered).count(),
    [],
    0,
  )

  if (!sound) {
    const overallPercent = (masteredCount / TOTAL_IPA_COUNT) * 100
    return (
      <FocusLayout
        exitTo="/ipa"
        exitLabel="Bảng 44 âm IPA"
        progressPercent={overallPercent}
        progressLabel="Tiến độ bảng 44 âm IPA"
      >
        <div className="space-y-4 rounded-2xl border border-line bg-card p-8 text-center">
          <h1 className="text-xl font-bold text-ink">
            Không tìm thấy âm IPA này
          </h1>
          <p className="text-base text-ink-muted">
            Đường dẫn âm không tồn tại. Hãy quay lại bảng 44 âm IPA để chọn âm muốn học.
          </p>
          <Link
            to="/ipa"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Quay lại bảng 44 âm IPA</span>
          </Link>
        </div>
      </FocusLayout>
    )
  }

  const { prev, next, index } = getAdjacentIpaSounds(sound.id)

  return (
    <IpaFocusContent
      key={sound.id}
      sound={sound}
      prev={prev}
      next={next}
      index={index}
      masteredCount={masteredCount}
    />
  )
}
