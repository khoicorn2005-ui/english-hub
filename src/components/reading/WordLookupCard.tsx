import {
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Volume2,
  X,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { getPartOfSpeechLabelVi } from '../../data/vocabLoader'
import type { ReadingGlossaryEntry } from '../../types/reading'
import type { SpeechRate } from '../../types/settings'
import type { VocabCard } from '../../types/vocab'

export interface LookupAnchorRect {
  top: number
  bottom: number
  left: number
  right: number
  width: number
  height: number
}

export interface SelectedWordLookup {
  surfaceText: string
  glossaryEntry?: ReadingGlossaryEntry
  coreCard?: VocabCard
  anchorRect: LookupAnchorRect
  viewportWidth: number
  viewportHeight: number
}

interface WordLookupCardProps {
  lookup: SelectedWordLookup
  speechAvailable: boolean
  speechRate: SpeechRate
  speakingKey: string | null
  isInCoreVocab: boolean
  isSavedByUser: boolean
  isSaving: boolean
  onClose: () => void
  onRateChange: (rate: SpeechRate) => void
  onSpeak: (text: string, key: string) => void
  onSaveWord: () => void
}

const DESKTOP_BREAKPOINT = 640
const POPOVER_WIDTH = 356
const VIEWPORT_MARGIN = 16
const ESTIMATED_POPOVER_HEIGHT = 340

function computeDesktopPopoverStyle(lookup: SelectedWordLookup): {
  left: number
  width: number
  maxHeight: number
  top?: number
  bottom?: number
} {
  const { anchorRect, viewportWidth, viewportHeight } = lookup
  const width = Math.min(POPOVER_WIDTH, viewportWidth - VIEWPORT_MARGIN * 2)
  const centeredLeft = anchorRect.left + anchorRect.width / 2 - width / 2
  const clampedLeft = Math.min(
    Math.max(VIEWPORT_MARGIN, centeredLeft),
    viewportWidth - width - VIEWPORT_MARGIN,
  )

  const spaceBelow = viewportHeight - anchorRect.bottom - VIEWPORT_MARGIN
  const spaceAbove = anchorRect.top - VIEWPORT_MARGIN
  const minVisibleHeight = 180

  if (spaceBelow >= ESTIMATED_POPOVER_HEIGHT || spaceBelow >= spaceAbove) {
    const top = Math.max(
      VIEWPORT_MARGIN,
      Math.min(
        anchorRect.bottom + 10,
        viewportHeight - minVisibleHeight - VIEWPORT_MARGIN,
      ),
    )
    const maxHeight = Math.max(
      minVisibleHeight,
      viewportHeight - top - VIEWPORT_MARGIN,
    )
    return { left: clampedLeft, width, maxHeight, top }
  }

  const bottom = Math.max(
    VIEWPORT_MARGIN,
    Math.min(
      viewportHeight - anchorRect.top + 10,
      viewportHeight - minVisibleHeight - VIEWPORT_MARGIN,
    ),
  )
  const maxHeight = Math.max(
    minVisibleHeight,
    viewportHeight - bottom - VIEWPORT_MARGIN,
  )
  return { left: clampedLeft, width, maxHeight, bottom }
}

export function WordLookupCard({
  lookup,
  speechAvailable,
  speechRate,
  speakingKey,
  isInCoreVocab,
  isSavedByUser,
  isSaving,
  onClose,
  onRateChange,
  onSpeak,
  onSaveWord,
}: WordLookupCardProps) {
  const panelRef = useRef<HTMLDivElement | null>(null)
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)

  const isDesktop = lookup.viewportWidth >= DESKTOP_BREAKPOINT

  // Close on Escape, outside click, or window resize (to prevent stale popover position)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (panelRef.current && !panelRef.current.contains(target)) {
        // If user clicked another reading word button, let that button's onClick update lookup smoothly
        const element = target instanceof HTMLElement ? target : null
        if (element?.closest('[data-reading-word="true"]')) {
          return
        }
        onClose()
      }
    }

    const handleResize = () => {
      onClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('resize', handleResize)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('resize', handleResize)
    }
  }, [onClose])

  // Resolve display info: glossary entry first, then core vocab card, else basic word
  const definition = lookup.glossaryEntry
    ? {
        word: lookup.glossaryEntry.word,
        ipa: lookup.glossaryEntry.ipa,
        partOfSpeech: lookup.glossaryEntry.partOfSpeech,
        meaningVi: lookup.glossaryEntry.meaningVi,
        exampleEn: lookup.glossaryEntry.exampleEn,
        exampleVi: lookup.glossaryEntry.exampleVi,
      }
    : lookup.coreCard
      ? {
          word: lookup.coreCard.word,
          ipa: lookup.coreCard.ipa,
          partOfSpeech: lookup.coreCard.partOfSpeech,
          meaningVi: lookup.coreCard.meaningVi,
          exampleEn: lookup.coreCard.exampleEn,
          exampleVi: lookup.coreCard.exampleVi,
        }
      : null

  const displayWord = definition?.word ?? lookup.surfaceText
  const showSurfaceNote =
    definition !== null &&
    definition.word.toLowerCase() !== lookup.surfaceText.toLowerCase()

  const desktopStyle = isDesktop ? computeDesktopPopoverStyle(lookup) : undefined

  const content = (
    <>
      {/* Mobile backdrop for bottom sheet */}
      {!isDesktop ? (
        <div
          className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[1px]"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}

      <div
        ref={panelRef}
        role="dialog"
        aria-modal={!isDesktop}
        aria-label={`Tra từ: ${displayWord}`}
        style={
          isDesktop && desktopStyle
            ? {
                left: `${desktopStyle.left}px`,
                top:
                  desktopStyle.top !== undefined
                    ? `${desktopStyle.top}px`
                    : undefined,
                bottom:
                  desktopStyle.bottom !== undefined
                    ? `${desktopStyle.bottom}px`
                    : undefined,
                width: `${desktopStyle.width}px`,
                maxHeight: `${desktopStyle.maxHeight}px`,
              }
            : undefined
        }
        className={[
          'z-50 border border-line bg-card text-ink shadow-xl ring-1 ring-line/60 overscroll-contain overflow-y-auto',
          isDesktop
            ? 'fixed rounded-2xl p-5'
            : 'fixed inset-x-0 bottom-0 max-h-[82svh] rounded-t-2xl border-b-0 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]',
        ].join(' ')}
      >
        {/* Subtle handle bar on mobile */}
        {!isDesktop ? (
          <div
            className="mx-auto mb-3 h-1 w-10 rounded-full bg-line"
            aria-hidden="true"
          />
        ) : null}

        <div className="space-y-4">
          {/* Header: word + IPA + close */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  translate="no"
                  className="text-xl font-bold tracking-tight text-ink break-words"
                >
                  {displayWord}
                </h3>
                {definition ? (
                  <span
                    title={getPartOfSpeechLabelVi(definition.partOfSpeech)}
                    className="rounded-md bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent"
                  >
                    {definition.partOfSpeech} ·{' '}
                    {getPartOfSpeechLabelVi(definition.partOfSpeech)}
                  </span>
                ) : null}
              </div>

              {definition?.ipa ? (
                <p
                  translate="no"
                  className="font-ipa text-[15px] font-medium text-accent"
                >
                  {definition.ipa}
                </p>
              ) : null}

              {showSurfaceNote ? (
                <p className="text-xs text-ink-muted">
                  Dạng xuất hiện trong bài:{' '}
                  <span translate="no" className="font-semibold text-ink">
                    “{lookup.surfaceText}”
                  </span>
                </p>
              ) : null}
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Đóng thẻ tra từ"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink-muted transition-colors duration-150 hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Audio controls (word + 0.75x / 1.0x speed) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={!speechAvailable}
              onClick={() => onSpeak(displayWord, 'lookup-word')}
              aria-label={`Nghe phát âm ${displayWord}`}
              className={[
                'inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                speakingKey === 'lookup-word'
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line bg-page text-ink hover:border-accent/40 hover:bg-subtle',
              ].join(' ')}
            >
              <Volume2 className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>
                {speakingKey === 'lookup-word' ? 'Đang đọc…' : 'Nghe phát âm'}
              </span>
            </button>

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
                    onClick={() => onRateChange(rate)}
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
          </div>

          {definition ? (
            <>
              {/* Vietnamese meaning */}
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Nghĩa tiếng Việt
                </p>
                <p className="text-base font-semibold leading-snug text-ink">
                  {definition.meaningVi}
                </p>
              </div>

              {/* Example sentence */}
              <div className="rounded-xl border border-line bg-page p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink-muted">
                    Ví dụ ngắn
                  </span>
                  <button
                    type="button"
                    disabled={!speechAvailable}
                    onClick={() =>
                      onSpeak(definition.exampleEn, 'lookup-example')
                    }
                    aria-label="Nghe câu ví dụ"
                    className={[
                      'inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-xs font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                      speakingKey === 'lookup-example'
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-line bg-card text-ink-muted hover:text-ink',
                    ].join(' ')}
                  >
                    <Volume2 className="h-3 w-3 text-accent" aria-hidden="true" />
                    <span>{speakingKey === 'lookup-example' ? 'Đang đọc…' : 'Nghe câu'}</span>
                  </button>
                </div>
                <p
                  translate="no"
                  className="text-sm font-medium leading-relaxed text-ink"
                >
                  {definition.exampleEn}
                </p>
                <p className="text-xs leading-relaxed text-ink-muted">
                  {definition.exampleVi}
                </p>
              </div>

              {/* Vocabulary status / Save CTA */}
              <div className="pt-0.5">
                {isInCoreVocab ? (
                  <div className="flex items-center gap-2 rounded-xl border border-line bg-page px-3.5 py-2.5 text-sm font-medium text-ink-muted">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                    <span>Đã có trong kho Từ vựng</span>
                  </div>
                ) : isSavedByUser ? (
                  <div className="flex items-center gap-2 rounded-xl bg-correct-bg px-3.5 py-2.5 text-sm font-semibold text-correct">
                    <BookmarkCheck
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Đã lưu trong Từ vựng ✓</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={onSaveWord}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                  >
                    <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isSaving ? 'Đang lưu…' : 'Lưu vào Từ vựng'}
                    </span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <p className="rounded-xl border border-line bg-page px-3.5 py-3 text-sm leading-relaxed text-ink-muted">
              Đây là từ chức năng quen thuộc hoặc tên riêng trong bài đọc. Bạn có
              thể bấm <strong className="font-semibold text-ink">Nghe phát âm</strong>{' '}
              để luyện đọc chuẩn theo ngữ cảnh.
            </p>
          )}
        </div>
      </div>
    </>
  )

  if (typeof document === 'undefined') {
    return content
  }

  return createPortal(content, document.body)
}
