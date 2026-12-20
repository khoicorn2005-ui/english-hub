import {
  ArrowRight,
  BookMarked,
  CheckCircle2,
  Clock,
  Layers,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  getPartOfSpeechLabelVi,
  TOTAL_VOCAB_COUNT,
  VOCAB_CARDS,
  VOCAB_TOPICS,
} from '../data/vocabLoader'
import {
  db,
  getOrInitSettings,
  updateUserSettings,
} from '../db/database'
import { useLiveQuery } from '../hooks/useLiveQuery'
import type { SpeechRate } from '../types/settings'
import type { SrsReviewState, VocabFilterStatus } from '../types/vocab'
import { isSpeechSupported, speakEnglish, stopSpeaking } from '../utils/speech'
import {
  formatNextReviewLabel,
  getCardDisplayBucket,
  type VocabDisplayBucket,
} from '../utils/srs'

const UPCOMING_VOCAB_TOPICS = [
  'Di chuyển, Đặt phòng & Sân bay (A1 – A2)',
  'Email, Lịch hẹn & Cuộc họp công sở (A2)',
  'Mua sắm, Thanh toán & Chăm sóc khách hàng (A2)',
  'Dự án, Báo cáo & Thỏa thuận công việc (A2 – B1)',
] as const

const VALID_FILTERS = new Set<VocabFilterStatus>([
  'all',
  'unlearned',
  'due',
  'remembered',
])

const POS_BADGE_CLASS: Record<string, string> = {
  n: 'bg-accent-soft text-accent',
  v: 'bg-correct-bg text-correct',
  adj: 'bg-wrong-bg text-wrong',
  adv: 'bg-subtle text-ink',
}

function parseFilterParam(raw: string | null): VocabFilterStatus {
  if (raw && VALID_FILTERS.has(raw as VocabFilterStatus)) {
    return raw as VocabFilterStatus
  }
  return 'all'
}

export function VocabularyPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeFilter = parseFilterParam(searchParams.get('filter'))

  const srsSnapshot = useLiveQuery(
    async () => ({
      items: await db.srsStates.toArray(),
      nowMs: Date.now(),
    }),
    [],
    { items: [] as SrsReviewState[], nowMs: 0 },
  )
  const settings = useLiveQuery(() => getOrInitSettings(), [], null)

  const [rateOverride, setRateOverride] = useState<SpeechRate | null>(null)
  const [speakingCardId, setSpeakingCardId] = useState<string | null>(null)

  const speechAvailable = isSpeechSupported()
  const speechRate: SpeechRate = rateOverride ?? settings?.speechRate ?? 1.0

  useEffect(() => {
    return () => {
      stopSpeaking()
    }
  }, [])

  const {
    stateByCardId,
    bucketByCardId,
    dueCount,
    rememberedCount,
    unlearnedCount,
    filteredCards,
  } = useMemo(() => {
    const stateMap = new Map<string, SrsReviewState>()
    for (const record of srsSnapshot.items) {
      stateMap.set(record.cardId, record)
    }

    const bucketMap = new Map<string, VocabDisplayBucket>()
    let due = 0
    let remembered = 0
    let unlearned = 0
    const matched: typeof VOCAB_CARDS[number][] = []

    for (const card of VOCAB_CARDS) {
      const state = stateMap.get(card.id)
      const bucket = getCardDisplayBucket(state, srsSnapshot.nowMs)
      bucketMap.set(card.id, bucket)

      if (bucket === 'due') {
        due += 1
      } else if (bucket === 'remembered') {
        remembered += 1
      } else {
        unlearned += 1
      }

      if (activeFilter === 'all' || activeFilter === bucket) {
        matched.push(card)
      }
    }

    return {
      stateByCardId: stateMap,
      bucketByCardId: bucketMap,
      dueCount: due,
      rememberedCount: remembered,
      unlearnedCount: unlearned,
      filteredCards: matched,
    }
  }, [srsSnapshot, activeFilter])

  const rememberedPercent =
    TOTAL_VOCAB_COUNT > 0
      ? Math.round((rememberedCount / TOTAL_VOCAB_COUNT) * 100)
      : 0

  const newBatchSize = Math.min(unlearnedCount, 10)

  const handleFilterChange = (nextFilter: VocabFilterStatus) => {
    if (nextFilter === 'all') {
      setSearchParams({}, { replace: true })
    } else {
      setSearchParams({ filter: nextFilter }, { replace: true })
    }
  }

  const handleRateChange = (nextRate: SpeechRate) => {
    setRateOverride(nextRate)
    void updateUserSettings({ speechRate: nextRate })
  }

  const handleSpeakWord = (cardId: string, word: string) => {
    if (!speechAvailable) return
    stopSpeaking()
    setSpeakingCardId(null)

    speakEnglish(word, {
      rate: speechRate,
      preferredVoiceName: settings?.preferredVoiceName,
      onStart: () => setSpeakingCardId(cardId),
      onEnd: () => setSpeakingCardId(null),
      onError: () => setSpeakingCardId(null),
    })
  }

  const filterTabs: readonly {
    id: VocabFilterStatus
    label: string
    count: number
  }[] = [
    { id: 'all', label: 'Tất cả', count: TOTAL_VOCAB_COUNT },
    { id: 'unlearned', label: 'Chưa học', count: unlearnedCount },
    { id: 'due', label: 'Cần ôn', count: dueCount },
    { id: 'remembered', label: 'Đã nhớ', count: rememberedCount },
  ]

  const primaryAction =
    dueCount > 0
      ? {
          to: '/vocabulary/study?mode=review',
          label: `Ôn tập hôm nay (${dueCount} từ)`,
          hint: 'Ôn lại các từ đến lịch nhắc để giữ trí nhớ lâu dài.',
        }
      : unlearnedCount > 0
        ? {
            to: '/vocabulary/study?mode=new',
            label:
              newBatchSize < unlearnedCount
                ? `Học ${newBatchSize} từ mới`
                : `Học từ mới (${unlearnedCount} từ)`,
            hint: 'Mỗi phiên ngắn gọn chỉ vài phút, có phát âm chuẩn Anh-Mỹ và ví dụ thực tế.',
          }
        : {
            to: '/vocabulary/study?mode=all',
            label: `Ôn luyện lại ${TOTAL_VOCAB_COUNT} từ`,
            hint: 'Hôm nay không còn từ nào đến lịch nhắc. Bạn có thể nghỉ ngơi hoặc ôn nhẹ lại.',
          }

  return (
    <div className="space-y-7">
      {/* Header */}
      <header className="space-y-2">
        <p className="text-sm font-medium text-accent">
          Từ vựng cốt lõi · Ôn tập thông minh
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Từ vựng theo chủ đề thực tế
        </h1>
        <p className="max-w-2xl text-base text-ink-muted">
          Học chậm từng từ thông dụng kèm phiên âm, giọng đọc Anh-Mỹ và câu ví dụ
          dễ áp dụng. Hệ thống tự động hẹn ngày nhắc ôn đúng lúc bạn sắp quên.
        </p>
      </header>

      {/* Summary + Primary CTA */}
      <section
        aria-label="Tổng quan ôn tập từ vựng"
        className="rounded-2xl border border-line bg-card p-6 space-y-6"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-page p-4 space-y-1">
            <span className="text-xs font-medium text-ink-muted">
              Cần ôn hôm nay
            </span>
            <p
              className={[
                'text-2xl font-bold tabular-nums',
                dueCount > 0 ? 'text-wrong' : 'text-ink',
              ].join(' ')}
            >
              {dueCount}{' '}
              <span className="text-sm font-normal text-ink-muted">từ</span>
            </p>
          </div>

          <div className="rounded-xl border border-line bg-page p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-muted">
                Đã thuộc / Đã nhớ
              </span>
              <span className="text-xs font-semibold text-accent tabular-nums">
                {rememberedPercent}%
              </span>
            </div>
            <p className="text-2xl font-bold text-ink tabular-nums">
              {rememberedCount}{' '}
              <span className="text-sm font-normal text-ink-muted">
                / {TOTAL_VOCAB_COUNT} từ
              </span>
            </p>
            <div
              role="progressbar"
              aria-label="Tỷ lệ từ vựng đã nhớ"
              aria-valuenow={rememberedPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1.5 w-full overflow-hidden rounded-full bg-subtle"
            >
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-200"
                style={{ width: `${rememberedPercent}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-line bg-page p-4 space-y-1">
            <span className="text-xs font-medium text-ink-muted">Chưa học</span>
            <p className="text-2xl font-bold text-ink tabular-nums">
              {unlearnedCount}{' '}
              <span className="text-sm font-normal text-ink-muted">từ</span>
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <p className="text-base font-semibold text-ink">
              {dueCount > 0
                ? 'Đến giờ ôn tập nhẹ nhàng rồi!'
                : unlearnedCount > 0
                  ? 'Sẵn sàng học thêm từ mới'
                  : 'Bạn đã hoàn thành toàn bộ lịch ôn hôm nay!'}
            </p>
            <p className="text-sm text-ink-muted">{primaryAction.hint}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to={primaryAction.to}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              <span>{primaryAction.label}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            {dueCount > 0 && unlearnedCount > 0 ? (
              <Link
                to="/vocabulary/study?mode=new"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-page px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <span>Học từ mới ({newBatchSize})</span>
              </Link>
            ) : null}

            {dueCount === 0 && unlearnedCount > 0 && rememberedCount > 0 ? (
              <Link
                to="/vocabulary/study?mode=all"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-page px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <RotateCcw className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                <span>Ôn lại tự do</span>
              </Link>
            ) : null}
          </div>
        </div>
      </section>

      {/* Topics Section */}
      <section aria-labelledby="topics-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="topics-heading" className="text-lg font-semibold text-ink">
            Chủ đề từ vựng
          </h2>
          <span className="text-sm text-ink-muted tabular-nums">
            {VOCAB_TOPICS.length} chủ đề sẵn sàng · {TOTAL_VOCAB_COUNT} từ cốt lõi
          </span>
        </div>

        <ul className="space-y-3">
          {VOCAB_TOPICS.map((topic) => {
            let topicRemembered = 0
            let topicDue = 0
            for (const card of topic.cards) {
              const bucket = bucketByCardId.get(card.id)
              if (bucket === 'remembered') topicRemembered += 1
              else if (bucket === 'due') topicDue += 1
            }

            return (
              <li
                key={topic.id}
                className="rounded-2xl border border-line bg-card p-5 sm:p-6"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-4 min-w-0">
                    <span className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      <BookMarked className="h-5 w-5" aria-hidden="true" />
                    </span>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                          Chủ đề {topic.order} · {topic.levelRange}
                        </span>
                        <span className="rounded-full bg-subtle px-2.5 py-0.5 text-xs font-medium text-ink-muted tabular-nums">
                          {topicRemembered}/{topic.cards.length} đã nhớ
                        </span>
                        {topicDue > 0 ? (
                          <span className="rounded-full bg-wrong-bg px-2.5 py-0.5 text-xs font-semibold text-wrong tabular-nums">
                            {topicDue} từ cần ôn
                          </span>
                        ) : null}
                      </div>

                      <h3 className="text-lg font-semibold text-ink">
                        {topic.titleVi}
                      </h3>
                      <p
                        translate="no"
                        className="text-sm font-medium text-ink-muted"
                      >
                        {topic.titleEn}
                      </p>
                      <p className="max-w-2xl text-[15px] leading-relaxed text-ink-muted">
                        {topic.descriptionVi}
                      </p>
                    </div>
                  </div>

                  <Link
                    to={
                      topicDue > 0
                        ? `/vocabulary/study?mode=review&topic=${topic.id}`
                        : unlearnedCount > 0
                          ? `/vocabulary/study?mode=new&topic=${topic.id}`
                          : `/vocabulary/study?mode=all&topic=${topic.id}`
                    }
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-line bg-page px-4 text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent/40 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <Layers className="h-4 w-4 text-accent" aria-hidden="true" />
                    <span>Mở thẻ học</span>
                  </Link>
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      {/* Word List + Filter + Speed Control */}
      <section aria-labelledby="word-list-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="word-list-heading" className="text-lg font-semibold text-ink">
              Danh sách từ vựng ({filteredCards.length})
            </h2>
            <p className="text-sm text-ink-muted">
              Bấm nút loa để nghe nhanh từng từ hoặc bấm vào thẻ để luyện tập trung.
            </p>
          </div>

          {/* Speech Speed Control */}
          <div
            role="group"
            aria-label="Chọn tốc độ phát âm"
            className="inline-flex self-start items-center gap-1 rounded-xl border border-line bg-card p-1"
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

        {/* Filter Bar */}
        <div
          role="group"
          aria-label="Lọc từ vựng theo trạng thái"
          className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-card p-1.5 sm:inline-flex"
        >
          {filterTabs.map((tab) => {
            const selected = activeFilter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={selected}
                onClick={() => handleFilterChange(tab.id)}
                className={[
                  'inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  selected
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-muted hover:bg-subtle hover:text-ink',
                ].join(' ')}
              >
                <span>{tab.label}</span>
                <span
                  className={[
                    'rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
                    tab.id === 'due' && tab.count > 0
                      ? 'bg-wrong-bg text-wrong'
                      : selected
                        ? 'bg-card text-accent'
                        : 'bg-subtle text-ink-muted',
                  ].join(' ')}
                >
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>

        {!speechAvailable ? (
          <p className="rounded-xl bg-wrong-bg px-4 py-3 text-sm text-wrong">
            Trình duyệt hiện tại chưa hỗ trợ phát âm tự động. Bạn vẫn có thể xem
            phiên âm IPA và học thẻ từ vựng bình thường, hoặc mở bằng Chrome / Edge
            để nghe giọng đọc Anh-Mỹ.
          </p>
        ) : null}

        {/* Word Cards List */}
        {filteredCards.length === 0 ? (
          <div className="rounded-2xl border border-line bg-card p-8 text-center space-y-3">
            <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <h3 className="text-lg font-semibold text-ink">
              {activeFilter === 'due'
                ? 'Không có từ nào cần ôn ngay lúc này!'
                : activeFilter === 'unlearned'
                  ? 'Bạn đã mở học hết 20 từ trong chủ đề này!'
                  : 'Chưa có từ nào trong mục này'}
            </h3>
            <p className="mx-auto max-w-md text-[15px] text-ink-muted">
              {activeFilter === 'due'
                ? 'Khi đến lịch nhắc ôn tiếp theo, các từ sẽ tự động hiện ra ở đây.'
                : activeFilter === 'unlearned'
                  ? 'Hãy tiếp tục ôn tập đều đặn để giữ vững trí nhớ nhé.'
                  : 'Hãy bắt đầu học vài từ mới để theo dõi tiến độ của bạn.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => handleFilterChange('all')}
                className="inline-flex h-10 items-center rounded-xl border border-line bg-page px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Xem tất cả 20 từ
              </button>
              {unlearnedCount > 0 ? (
                <Link
                  to="/vocabulary/study?mode=new"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span>Học từ mới</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : null}
            </div>
          </div>
        ) : (
          <ul className="space-y-3">
            {filteredCards.map((card) => {
              const state = stateByCardId.get(card.id)
              const bucket = bucketByCardId.get(card.id) ?? 'unlearned'
              const isPlaying = speakingCardId === card.id
              const nextReviewText = formatNextReviewLabel(
                state,
                srsSnapshot.nowMs,
              )
              const posClass =
                POS_BADGE_CLASS[card.partOfSpeech] ?? 'bg-subtle text-ink-muted'

              return (
                <li
                  key={card.id}
                  className="rounded-2xl border border-line bg-card p-5 transition-colors duration-150 hover:border-accent/35"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-2">
                      {/* Word + POS + IPA + Status */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          translate="no"
                          className="text-xl font-bold tracking-tight text-ink"
                        >
                          {card.word}
                        </span>
                        <span
                          title={getPartOfSpeechLabelVi(card.partOfSpeech)}
                          className={[
                            'rounded-md px-2 py-0.5 text-xs font-semibold',
                            posClass,
                          ].join(' ')}
                        >
                          {card.partOfSpeech}
                        </span>
                        <span
                          translate="no"
                          className="font-ipa text-[15px] font-medium text-accent"
                        >
                          {card.ipa}
                        </span>
                        <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-medium text-ink-muted">
                          {card.level}
                        </span>

                        {bucket === 'due' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-wrong-bg px-2.5 py-0.5 text-xs font-semibold text-wrong">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            <span>Cần ôn hôm nay</span>
                          </span>
                        ) : bucket === 'remembered' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-correct-bg px-2.5 py-0.5 text-xs font-semibold text-correct">
                            <CheckCircle2
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            <span>Đã nhớ · {nextReviewText}</span>
                          </span>
                        ) : (
                          <span className="rounded-full bg-page px-2.5 py-0.5 text-xs font-medium text-ink-muted border border-line">
                            Chưa học
                          </span>
                        )}
                      </div>

                      {/* Vietnamese meaning */}
                      <p className="text-base font-medium text-ink">
                        {card.meaningVi}
                      </p>

                      {/* Example preview */}
                      <div className="rounded-xl bg-page px-3.5 py-2.5 space-y-0.5">
                        <p
                          translate="no"
                          className="text-[15px] leading-relaxed text-ink"
                        >
                          {card.exampleEn}
                        </p>
                        <p className="text-sm leading-relaxed text-ink-muted">
                          {card.exampleVi}
                        </p>
                      </div>

                      {card.memoryTipVi ? (
                        <p className="flex items-start gap-2 text-sm leading-relaxed text-ink-muted">
                          <Lightbulb
                            className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                            aria-hidden="true"
                          />
                          <span>{card.memoryTipVi}</span>
                        </p>
                      ) : null}
                    </div>

                    {/* Actions */}
                    <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-stretch">
                      <button
                        type="button"
                        disabled={!speechAvailable}
                        onClick={() => handleSpeakWord(card.id, card.word)}
                        aria-label={`Nghe phát âm từ ${card.word}`}
                        className={[
                          'inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                          isPlaying
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-line bg-page text-ink hover:border-accent/40 hover:bg-subtle',
                        ].join(' ')}
                      >
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                        <span>{isPlaying ? 'Đang đọc…' : 'Nghe'}</span>
                      </button>

                      <Link
                        to={`/vocabulary/study?card=${card.id}`}
                        className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-card px-3.5 text-sm font-medium text-ink-muted transition-colors duration-150 hover:border-accent/40 hover:bg-subtle hover:text-ink sm:flex-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <span>Học thẻ</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Calm Upcoming Topics Preview */}
      <section className="rounded-2xl border border-dashed border-line bg-page p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Các chủ đề từ vựng sắp mở rộng tiếp theo</span>
        </div>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {UPCOMING_VOCAB_TOPICS.map((topic) => (
            <li
              key={topic}
              className="rounded-xl border border-line bg-card/60 px-3.5 py-2.5 text-sm text-ink-muted"
            >
              {topic}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
