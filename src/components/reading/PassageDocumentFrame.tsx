import {
  BookOpen,
  Clock,
  Languages,
  Mail,
  MapPin,
  Megaphone,
  MessageSquare,
  Paperclip,
  Square,
  Tag,
  Volume2,
} from 'lucide-react'
import type { MouseEvent, MutableRefObject } from 'react'
import type {
  ReadingLayoutType,
  ReadingParagraph,
  ReadingPassage,
} from '../../types/reading'
import {
  splitParagraphByEvidence,
  tokenizeReadingSegment,
  type GlossaryLookupIndex,
  type ReadingToken,
} from '../../utils/readingTokens'

interface PassageDocumentFrameProps {
  passage: ReadingPassage
  glossaryIndex: GlossaryLookupIndex
  evidenceByParagraphId: Map<string, string[]>
  showTranslation: boolean
  showGlossaryHints: boolean
  selectedTokenId: string | null
  activeAudioParagraphIndex: number | null
  playingSingleParagraphId: string | null
  focusedEvidenceParagraphId: string | null
  speechAvailable: boolean
  paragraphRefs: MutableRefObject<Record<string, HTMLDivElement | null>>
  onWordClick: (
    token: ReadingToken,
    tokenId: string,
    event: MouseEvent<HTMLButtonElement>,
  ) => void
  onSpeakParagraph: (paragraph: ReadingParagraph) => void
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function resolveLayoutType(passage: ReadingPassage): ReadingLayoutType {
  if (passage.layoutType) return passage.layoutType
  if (passage.category === 'email') return 'email'
  if (passage.category === 'notice') return 'notice'
  if (passage.category === 'dialogue') return 'chat'
  return 'article'
}

function MiniSpeakButton({
  isPlaying,
  disabled,
  label,
  onClick,
}: {
  isPlaying: boolean
  disabled: boolean
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={isPlaying ? `Dừng nghe ${label}` : `Nghe lại ${label}`}
      aria-pressed={isPlaying}
      title={isPlaying ? 'Dừng nghe đoạn này' : 'Nghe lại đoạn này'}
      className={[
        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
        isPlaying
          ? 'border-accent bg-accent-soft text-accent'
          : 'border-transparent bg-transparent text-ink-muted hover:border-line hover:bg-subtle hover:text-ink',
      ].join(' ')}
    >
      {isPlaying ? (
        <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
      ) : (
        <Volume2 className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  )
}

function InteractiveParagraphText({
  paragraph,
  quotes,
  glossaryIndex,
  showGlossaryHints,
  selectedTokenId,
  onWordClick,
}: {
  paragraph: ReadingParagraph
  quotes: readonly string[]
  glossaryIndex: GlossaryLookupIndex
  showGlossaryHints: boolean
  selectedTokenId: string | null
  onWordClick: (
    token: ReadingToken,
    tokenId: string,
    event: MouseEvent<HTMLButtonElement>,
  ) => void
}) {
  const segments = splitParagraphByEvidence(paragraph.en, quotes)

  return (
    <p
      lang="en"
      translate="no"
      className="text-[17px] leading-[1.75] text-ink sm:text-[18px]"
    >
      {segments.map((segment, segIdx) => {
        const tokens = tokenizeReadingSegment(segment.text, glossaryIndex)
        const renderedTokens = tokens.map((token, tokIdx) => {
          if (!token.interactive) {
            return <span key={`${segIdx}-${tokIdx}`}>{token.text}</span>
          }

          const tokenId = `${paragraph.id}-${segIdx}-${tokIdx}`
          const isSelected = selectedTokenId === tokenId
          const hasDefinition = Boolean(token.glossaryEntry || token.coreCard)

          return (
            <button
              key={tokenId}
              type="button"
              data-reading-word="true"
              aria-expanded={isSelected}
              onClick={(event) => onWordClick(token, tokenId, event)}
              className={[
                'inline cursor-pointer rounded px-0.5 py-0 text-left text-inherit transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                isSelected
                  ? 'bg-accent-soft text-accent font-medium'
                  : hasDefinition && showGlossaryHints
                    ? 'underline decoration-dotted decoration-accent/65 decoration-[1.5px] underline-offset-[5px] hover:bg-accent-soft/60'
                    : 'hover:bg-subtle',
              ].join(' ')}
            >
              {token.text}
            </button>
          )
        })

        if (segment.highlighted) {
          return (
            <mark
              key={`seg-${segIdx}`}
              className="rounded-md bg-accent-soft/80 px-1 py-0.5 text-ink"
            >
              {renderedTokens}
            </mark>
          )
        }
        return <span key={`seg-${segIdx}`}>{renderedTokens}</span>
      })}
    </p>
  )
}

function ArticleDeskIllustration() {
  return (
    <svg
      width="116"
      height="82"
      viewBox="0 0 116 82"
      fill="none"
      aria-hidden="true"
      className="shrink-0 select-none"
    >
      {/* Calm morning sun arc */}
      <circle
        cx="90"
        cy="22"
        r="11"
        className="fill-accent-soft stroke-accent/60"
        strokeWidth="1.5"
      />
      <path
        d="M90 5V8M104 22H107M73 22H76M100 12L102 10M80 12L78 10"
        className="stroke-accent/55"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Open study notebook */}
      <rect
        x="12"
        y="30"
        width="54"
        height="38"
        rx="6"
        className="fill-card stroke-line"
        strokeWidth="1.5"
      />
      <path
        d="M39 30V68"
        className="stroke-line"
        strokeWidth="1.5"
      />
      <path
        d="M19 41H33M19 48H31M19 55H29M45 41H59M45 48H57M45 55H54"
        className="stroke-ink-muted/45"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Focus timer dial */}
      <circle
        cx="84"
        cy="54"
        r="14"
        className="fill-card stroke-accent"
        strokeWidth="1.5"
      />
      <path
        d="M84 46V54L89 57"
        className="stroke-accent"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M80 37H88"
        className="stroke-accent/70"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Desk baseline */}
      <path
        d="M6 72H110"
        className="stroke-line"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

function getNoticeHighlightIcon(index: number) {
  if (index === 0) return Clock
  if (index === 1) return Tag
  return MapPin
}

function PassageFooterHint() {
  return (
    <div className="flex items-center gap-2 border-t border-line bg-page/55 px-5 py-3 text-xs text-ink-muted sm:px-6">
      <Languages className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
      <span>
        Bấm vào bất kỳ từ tiếng Anh nào để tra nghĩa &amp; lưu từ, hoặc bấm loa
        nhỏ ở từng đoạn để nghe lặp lại.
      </span>
    </div>
  )
}

export function PassageDocumentFrame({
  passage,
  glossaryIndex,
  evidenceByParagraphId,
  showTranslation,
  showGlossaryHints,
  selectedTokenId,
  activeAudioParagraphIndex,
  playingSingleParagraphId,
  focusedEvidenceParagraphId,
  speechAvailable,
  paragraphRefs,
  onWordClick,
  onSpeakParagraph,
}: PassageDocumentFrameProps) {
  const layoutType = resolveLayoutType(passage)

  const renderStandardParagraphs = () => (
    <div className="space-y-3.5">
      {passage.paragraphs.map((paragraph, pIndex) => {
        const isFullAudioActive = activeAudioParagraphIndex === pIndex
        const isSinglePlaying = playingSingleParagraphId === paragraph.id
        const isActiveReading = isFullAudioActive || isSinglePlaying
        const isEvidenceFocused = focusedEvidenceParagraphId === paragraph.id
        const quotes = evidenceByParagraphId.get(paragraph.id) ?? []

        return (
          <div
            key={paragraph.id}
            ref={(el) => {
              paragraphRefs.current[paragraph.id] = el
            }}
            className={[
              'group rounded-xl border px-3.5 py-2.5 -mx-3.5 transition-colors duration-150',
              isActiveReading
                ? 'border-accent/50 bg-accent-soft/40'
                : isEvidenceFocused
                  ? 'border-accent/35 bg-accent-soft/25'
                  : 'border-transparent hover:bg-page/60',
            ].join(' ')}
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <InteractiveParagraphText
                  paragraph={paragraph}
                  quotes={quotes}
                  glossaryIndex={glossaryIndex}
                  showGlossaryHints={showGlossaryHints}
                  selectedTokenId={selectedTokenId}
                  onWordClick={onWordClick}
                />
              </div>

              <MiniSpeakButton
                isPlaying={isSinglePlaying}
                disabled={!speechAvailable}
                label={`đoạn ${pIndex + 1}`}
                onClick={() => onSpeakParagraph(paragraph)}
              />
            </div>

            {showTranslation ? (
              <p className="mt-2 border-l-2 border-accent/35 pl-3 text-[15px] leading-relaxed text-ink-muted">
                {paragraph.vi}
              </p>
            ) : null}
          </div>
        )
      })}
    </div>
  )

  // 1. EMAIL FRAME
  if (layoutType === 'email') {
    const emailMeta = passage.meta?.email
    const senderName = emailMeta?.senderName ?? 'Đồng nghiệp'
    const senderInitials = getInitials(senderName)

    return (
      <section
        aria-label="Nội dung email"
        className="overflow-hidden rounded-2xl border border-line bg-card shadow-xs"
      >
        {/* Minimal mailbox bar */}
        <div className="flex items-center justify-between gap-2 border-b border-line bg-subtle/60 px-5 py-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
            <Mail className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Hộp thư đến</span>
          </div>
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2 w-2 rounded-full bg-line" />
            <span className="h-2 w-2 rounded-full bg-line" />
            <span className="h-2 w-2 rounded-full bg-line" />
          </div>
        </div>

        {/* Email Header */}
        <div className="space-y-3.5 border-b border-line bg-page/45 px-5 py-5 sm:px-7">
          <h2
            lang="en"
            translate="no"
            className="text-lg font-bold tracking-tight text-ink sm:text-xl"
          >
            {emailMeta?.subject ?? passage.titleEn}
          </h2>

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span
                aria-hidden="true"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-bold text-accent"
              >
                {senderInitials}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span translate="no" className="text-sm font-semibold text-ink">
                    {senderName}
                  </span>
                  {emailMeta?.senderEmail ? (
                    <span
                      translate="no"
                      className="text-xs text-ink-muted break-all"
                    >
                      &lt;{emailMeta.senderEmail}&gt;
                    </span>
                  ) : null}
                </div>
                {emailMeta?.recipient ? (
                  <p className="text-xs text-ink-muted">
                    Đến:{' '}
                    <span translate="no" className="font-medium text-ink">
                      {emailMeta.recipient}
                    </span>
                  </p>
                ) : null}
              </div>
            </div>

            {emailMeta?.sentTime ? (
              <span className="shrink-0 rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-medium text-ink-muted tabular-nums">
                {emailMeta.sentTime}
              </span>
            ) : null}
          </div>
        </div>

        {/* Email Body */}
        <div className="px-6 py-6 sm:px-8 space-y-5">
          {renderStandardParagraphs()}

          {/* Optional Attachment Chip */}
          {emailMeta?.attachmentLabel ? (
            <div className="pt-2">
              <div className="inline-flex max-w-full items-center gap-2 rounded-xl border border-line bg-page px-3.5 py-2 text-xs font-medium text-ink-muted">
                <Paperclip
                  className="h-3.5 w-3.5 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <span translate="no" className="truncate text-ink">
                  {emailMeta.attachmentLabel}
                </span>
                <span className="shrink-0 text-ink-muted">· Tệp đính kèm</span>
              </div>
            </div>
          ) : null}
        </div>

        <PassageFooterHint />
      </section>
    )
  }

  // 2. NOTICE BOARD FRAME
  if (layoutType === 'notice') {
    const noticeMeta = passage.meta?.notice

    return (
      <section
        aria-label="Nội dung thông báo"
        className="overflow-hidden rounded-2xl border border-line bg-card shadow-xs"
      >
        {/* Calm accent top stripe */}
        <div className="h-1.5 w-full bg-accent/85" aria-hidden="true" />

        {/* Notice Board Header */}
        <div className="space-y-4 border-b border-line bg-page/55 px-5 py-5 sm:px-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Megaphone className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p
                  translate="no"
                  className="text-base font-bold leading-snug text-ink sm:text-lg"
                >
                  {noticeMeta?.issuer ?? passage.titleEn}
                </p>
                <p translate="no" className="text-xs text-ink-muted">
                  {passage.titleEn}
                </p>
              </div>
            </div>

            {noticeMeta?.badgeText ? (
              <span className="shrink-0 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
                {noticeMeta.badgeText}
              </span>
            ) : null}
          </div>

          {noticeMeta?.highlights && noticeMeta.highlights.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {noticeMeta.highlights.map((item, idx) => {
                const Icon = getNoticeHighlightIcon(idx)
                return (
                  <li
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-medium text-ink"
                  >
                    <Icon
                      className="h-3.5 w-3.5 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                )
              })}
            </ul>
          ) : null}
        </div>

        {/* Notice Body */}
        <div className="px-6 py-6 sm:px-8">{renderStandardParagraphs()}</div>

        <PassageFooterHint />
      </section>
    )
  }

  // 3. CHAT / DIALOGUE BUBBLES FRAME
  if (layoutType === 'chat') {
    const chatMeta = passage.meta?.chat

    return (
      <section
        aria-label="Nội dung hội thoại"
        className="overflow-hidden rounded-2xl border border-line bg-card shadow-xs"
      >
        {/* Support Chat Header */}
        <div className="flex items-center justify-between gap-3 border-b border-line bg-page/65 px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p
                translate="no"
                className="truncate text-sm font-bold text-ink sm:text-[15px]"
              >
                {chatMeta?.channelName ?? passage.titleEn}
              </p>
              {chatMeta?.statusText ? (
                <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                  <span
                    className="inline-block h-2 w-2 rounded-full bg-correct"
                    aria-hidden="true"
                  />
                  <span>{chatMeta.statusText}</span>
                </p>
              ) : null}
            </div>
          </div>
        </div>

        {/* Chat Thread */}
        <div className="space-y-4 bg-page/40 px-4 py-5 sm:px-6 sm:py-6">
          {passage.paragraphs.map((paragraph, pIndex) => {
            const isRight = paragraph.side === 'right'
            const speakerName = paragraph.speaker ?? (isRight ? 'Bạn' : 'Hỗ trợ')
            const initials = getInitials(speakerName)
            const isFullAudioActive = activeAudioParagraphIndex === pIndex
            const isSinglePlaying = playingSingleParagraphId === paragraph.id
            const isActiveReading = isFullAudioActive || isSinglePlaying
            const isEvidenceFocused =
              focusedEvidenceParagraphId === paragraph.id
            const quotes = evidenceByParagraphId.get(paragraph.id) ?? []

            return (
              <div
                key={paragraph.id}
                ref={(el) => {
                  paragraphRefs.current[paragraph.id] = el
                }}
                className={[
                  'flex items-end gap-2.5',
                  isRight ? 'flex-row-reverse' : 'flex-row',
                ].join(' ')}
              >
                {/* Monogram Avatar */}
                <span
                  aria-hidden="true"
                  className={[
                    'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                    isRight
                      ? 'bg-accent text-accent-ink'
                      : 'border border-line bg-card text-ink-muted',
                  ].join(' ')}
                >
                  {initials}
                </span>

                {/* Message Bubble */}
                <div
                  className={[
                    'min-w-0 max-w-[88%] rounded-2xl border px-4 py-3 transition-colors duration-150 sm:max-w-[82%]',
                    isRight
                      ? 'rounded-br-sm border-accent/25 bg-accent-soft/65'
                      : 'rounded-bl-sm border-line bg-card',
                    isActiveReading
                      ? 'ring-2 ring-accent/55 border-accent/70'
                      : isEvidenceFocused
                        ? 'ring-2 ring-accent/35 border-accent/50'
                        : '',
                  ].join(' ')}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-ink-muted">
                      {speakerName}
                    </span>
                    <MiniSpeakButton
                      isPlaying={isSinglePlaying}
                      disabled={!speechAvailable}
                      label={`lượt thoại của ${speakerName}`}
                      onClick={() => onSpeakParagraph(paragraph)}
                    />
                  </div>

                  <InteractiveParagraphText
                    paragraph={paragraph}
                    quotes={quotes}
                    glossaryIndex={glossaryIndex}
                    showGlossaryHints={showGlossaryHints}
                    selectedTokenId={selectedTokenId}
                    onWordClick={onWordClick}
                  />

                  {showTranslation ? (
                    <p className="mt-2.5 border-t border-line/70 pt-2 text-[14px] leading-relaxed text-ink-muted">
                      {paragraph.vi}
                    </p>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>

        <PassageFooterHint />
      </section>
    )
  }

  // 4. EDITORIAL / ARTICLE NOTE FRAME
  const articleMeta = passage.meta?.article

  return (
    <section
      aria-label="Nội dung bài viết ngắn"
      className="overflow-hidden rounded-2xl border border-line bg-card shadow-xs"
    >
      {/* Magazine / Note Editorial Header with theme-aware SVG line art */}
      <div className="flex flex-col gap-4 border-b border-line bg-page/55 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="min-w-0 space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{articleMeta?.readingTag ?? 'Bài viết ngắn'}</span>
          </span>
          <p className="text-sm leading-relaxed text-ink-muted">
            {articleMeta?.subtitle ?? passage.summaryVi}
          </p>
        </div>

        <div className="self-end sm:self-center">
          <ArticleDeskIllustration />
        </div>
      </div>

      {/* Article Body */}
      <div className="px-6 py-6 sm:px-8">{renderStandardParagraphs()}</div>

      <PassageFooterHint />
    </section>
  )
}
