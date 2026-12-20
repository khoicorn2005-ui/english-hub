import {
  ArrowRight,
  BookMarked,
  BookOpenText,
  CheckCircle2,
  Clock,
  Layers,
  Lightbulb,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  SAVED_READING_TOPIC_ID,
  savedVocabToCard,
} from '../data/readingLoader'
import {
  getPartOfSpeechLabelVi,
  TOTAL_VOCAB_COUNT,
  VOCAB_CARDS,
  VOCAB_TOPICS,
} from '../data/vocabLoader'
import {
  db,
  deleteSavedVocab,
  getOrInitSettings,
  updateUserSettings,
} from '../db/database'
import { useLiveQuery } from '../hooks/useLiveQuery'
import type { SpeechRate } from '../types/settings'
import type { SrsReviewState, VocabCard, VocabFilterStatus } from '../types/vocab'
import { isSpeechSupported, speakEnglish, stopSpeaking } from '../utils/speech'
import {
  formatNextReviewLabel,
  getCardDisplayBucket,
  type VocabDisplayBucket,
} from '../utils/srs'

const UPCOMING_VOCAB_TOPICS = [
  'Dự án, Hợp tác & Thỏa thuận công việc (A2 – B1)',
  'Tuyển dụng, Phỏng vấn & Nghề nghiệp (A2 – B1)',
  'Tài chính, Ngân sách & Hóa đơn doanh nghiệp (B1)',
  'Sức khỏe, Ăn uống & Dịch vụ thường nhật (A2 – B1)',
] as const

const VALID_TOPIC_IDS = new Set([
  ...VOCAB_TOPICS.map((topic) => topic.id),
  SAVED_READING_TOPIC_ID,
])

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

function parseTopicParam(raw: string | null): string {
  if (raw && VALID_TOPIC_IDS.has(raw)) {
    return raw
  }
  return 'all'
}

export function VocabularyPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeView = searchParams.get('view') === 'match' ? 'match' : 'cards'
  const activeFilter = parseFilterParam(searchParams.get('filter'))
  const activeTopicId = parseTopicParam(searchParams.get('topic'))
  const [selectedMatchSource, setSelectedMatchSource] =
    useState<string>('all-core')

  const srsSnapshot = useLiveQuery(
    async () => ({
      items: await db.srsStates.toArray(),
      nowMs: Date.now(),
    }),
    [],
    { items: [] as SrsReviewState[], nowMs: 0 },
  )
  const savedVocabRecords = useLiveQuery(
    () => db.savedVocab.orderBy('savedAt').reverse().toArray(),
    [],
    [],
  )
  const settings = useLiveQuery(() => getOrInitSettings(), [], null)

  const [rateOverride, setRateOverride] = useState<SpeechRate | null>(null)
  const [speakingCardId, setSpeakingCardId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const speechAvailable = isSpeechSupported()
  const speechRate: SpeechRate = rateOverride ?? settings?.speechRate ?? 1.0

  useEffect(() => {
    return () => {
      stopSpeaking()
    }
  }, [])

  const savedCards = useMemo<VocabCard[]>(
    () => savedVocabRecords.map(savedVocabToCard),
    [savedVocabRecords],
  )

  const allCards = useMemo<VocabCard[]>(
    () => [...VOCAB_CARDS, ...savedCards],
    [savedCards],
  )

  const totalVocabCount = allCards.length
  const isSavedTopicSelected = activeTopicId === SAVED_READING_TOPIC_ID

  const {
    stateByCardId,
    bucketByCardId,
    dueCount,
    rememberedCount,
    unlearnedCount,
    savedDueCount,
    savedRememberedCount,
    savedUnlearnedCount,
    scopedTotalCount,
    scopedDueCount,
    scopedRememberedCount,
    scopedUnlearnedCount,
    filteredCards,
    activeTopic,
  } = useMemo(() => {
    const stateMap = new Map<string, SrsReviewState>()
    for (const record of srsSnapshot.items) {
      stateMap.set(record.cardId, record)
    }

    const bucketMap = new Map<string, VocabDisplayBucket>()
    let due = 0
    let remembered = 0
    let unlearned = 0
    let savedDue = 0
    let savedRemembered = 0
    let savedUnlearned = 0

    for (const card of allCards) {
      const state = stateMap.get(card.id)
      const bucket = getCardDisplayBucket(state, srsSnapshot.nowMs)
      bucketMap.set(card.id, bucket)

      const isSaved = card.topicId === SAVED_READING_TOPIC_ID
      if (bucket === 'due') {
        due += 1
        if (isSaved) savedDue += 1
      } else if (bucket === 'remembered') {
        remembered += 1
        if (isSaved) savedRemembered += 1
      } else {
        unlearned += 1
        if (isSaved) savedUnlearned += 1
      }
    }

    const selectedTopic =
      activeTopicId === 'all' || activeTopicId === SAVED_READING_TOPIC_ID
        ? undefined
        : VOCAB_TOPICS.find((topic) => topic.id === activeTopicId)

    const scopedPool: readonly VocabCard[] =
      activeTopicId === SAVED_READING_TOPIC_ID
        ? savedCards
        : selectedTopic
          ? selectedTopic.cards
          : allCards

    let scopedDue = 0
    let scopedRemembered = 0
    let scopedUnlearned = 0
    const matched: VocabCard[] = []

    for (const card of scopedPool) {
      const bucket = bucketMap.get(card.id) ?? 'unlearned'
      if (bucket === 'due') {
        scopedDue += 1
      } else if (bucket === 'remembered') {
        scopedRemembered += 1
      } else {
        scopedUnlearned += 1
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
      savedDueCount: savedDue,
      savedRememberedCount: savedRemembered,
      savedUnlearnedCount: savedUnlearned,
      scopedTotalCount: scopedPool.length,
      scopedDueCount: scopedDue,
      scopedRememberedCount: scopedRemembered,
      scopedUnlearnedCount: scopedUnlearned,
      filteredCards: matched,
      activeTopic: selectedTopic,
    }
  }, [srsSnapshot, allCards, savedCards, activeFilter, activeTopicId])

  const rememberedPercent =
    totalVocabCount > 0
      ? Math.round((rememberedCount / totalVocabCount) * 100)
      : 0

  const newBatchSize = Math.min(unlearnedCount, 10)

  const updateQueryParams = (
    nextFilter: VocabFilterStatus,
    nextTopicId: string,
  ) => {
    const nextParams: Record<string, string> = {}
    if (nextFilter !== 'all') {
      nextParams.filter = nextFilter
    }
    if (nextTopicId !== 'all') {
      nextParams.topic = nextTopicId
    }
    setSearchParams(nextParams, { replace: true })
  }

  const handleViewChange = (nextView: 'cards' | 'match') => {
    if (nextView === 'match') {
      setSearchParams({ view: 'match' }, { replace: true })
    } else {
      updateQueryParams(activeFilter, activeTopicId)
    }
  }

  const handleFilterChange = (nextFilter: VocabFilterStatus) => {
    updateQueryParams(nextFilter, activeTopicId)
  }

  const handleTopicChange = (nextTopicId: string) => {
    updateQueryParams(activeFilter, nextTopicId)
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

  const handleConfirmDeleteSaved = async (cardId: string) => {
    if (deletingId) return
    setDeletingId(cardId)
    try {
      await deleteSavedVocab(cardId)
      setConfirmDeleteId(null)
    } finally {
      setDeletingId(null)
    }
  }

  const filterTabs: readonly {
    id: VocabFilterStatus
    label: string
    count: number
  }[] = [
    { id: 'all', label: 'Tất cả', count: scopedTotalCount },
    { id: 'unlearned', label: 'Chưa học', count: scopedUnlearnedCount },
    { id: 'due', label: 'Cần ôn', count: scopedDueCount },
    { id: 'remembered', label: 'Đã nhớ', count: scopedRememberedCount },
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
            label: `Ôn luyện lại ${totalVocabCount} từ`,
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

      {/* Mode Switcher: Học thẻ từ | Nối cặp từ (3 phút) */}
      <div
        role="tablist"
        aria-label="Chọn chế độ luyện từ vựng"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-card p-1.5 sm:inline-flex"
      >
        <button
          type="button"
          role="tab"
          id="vocab-tab-cards"
          aria-selected={activeView === 'cards'}
          aria-controls="vocab-panel-cards"
          onClick={() => handleViewChange('cards')}
          className={[
            'inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
            activeView === 'cards'
              ? 'bg-accent-soft text-accent'
              : 'text-ink-muted hover:bg-subtle hover:text-ink',
          ].join(' ')}
        >
          <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Học thẻ từ</span>
        </button>

        <button
          type="button"
          role="tab"
          id="vocab-tab-match"
          aria-selected={activeView === 'match'}
          aria-controls="vocab-panel-match"
          onClick={() => handleViewChange('match')}
          className={[
            'inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
            activeView === 'match'
              ? 'bg-accent-soft text-accent'
              : 'text-ink-muted hover:bg-subtle hover:text-ink',
          ].join(' ')}
        >
          <Shuffle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Nối cặp từ (3 phút)</span>
        </button>
      </div>

      {activeView === 'match' ? (
        <section
          id="vocab-panel-match"
          role="tabpanel"
          aria-labelledby="vocab-tab-match"
          className="rounded-2xl border border-line bg-card p-6 sm:p-7 space-y-6"
        >
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-ink">
              Nối cặp từ nhanh trong Chế độ tập trung
            </h2>
            <p className="max-w-2xl text-[15px] leading-relaxed text-ink-muted">
              Mỗi ván chọn ngẫu nhiên 6 cặp từ tiếng Anh – tiếng Việt để bạn
              luyện phản xạ nhận mặt chữ và nghe phát âm nhẹ nhàng trong vài
              phút.
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-semibold text-ink">
              Chọn nguồn từ muốn chơi:
            </p>

            <div
              role="radiogroup"
              aria-label="Chọn nguồn từ cho trò chơi nối cặp"
              className="grid grid-cols-1 gap-3 sm:grid-cols-2"
            >
              {/* All 100 core words */}
              <button
                type="button"
                role="radio"
                aria-checked={selectedMatchSource === 'all-core'}
                onClick={() => setSelectedMatchSource('all-core')}
                className={[
                  'flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  selectedMatchSource === 'all-core'
                    ? 'border-accent bg-accent-soft/55'
                    : 'border-line bg-page hover:border-accent/40 hover:bg-subtle/50',
                ].join(' ')}
              >
                <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-semibold text-ink">
                    Tất cả 100 từ cốt lõi
                  </p>
                  <p className="text-xs text-ink-muted tabular-nums">
                    {TOTAL_VOCAB_COUNT} từ · Xáo trộn toàn bộ 5 chủ đề
                  </p>
                </div>
              </button>

              {/* Saved from Reading */}
              {(() => {
                const isSelected =
                  selectedMatchSource === SAVED_READING_TOPIC_ID
                const hasEnoughSaved = savedCards.length >= 6
                return (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() =>
                      setSelectedMatchSource(SAVED_READING_TOPIC_ID)
                    }
                    className={[
                      'flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                      isSelected
                        ? 'border-accent bg-accent-soft/55'
                        : 'border-line bg-page hover:border-accent/40 hover:bg-subtle/50',
                    ].join(' ')}
                  >
                    <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      <BookOpenText className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold text-ink">
                          Từ đã lưu khi đọc &amp; nghe
                        </p>
                        <span
                          className={[
                            'rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
                            hasEnoughSaved
                              ? 'bg-correct-bg text-correct'
                              : 'bg-subtle text-ink-muted',
                          ].join(' ')}
                        >
                          {savedCards.length} từ
                        </span>
                      </div>
                      <p className="text-xs text-ink-muted">
                        {hasEnoughSaved
                          ? 'Đủ từ để tạo ván ghép cặp cá nhân'
                          : `Cần ít nhất 6 từ (còn thiếu ${6 - savedCards.length} từ)`}
                      </p>
                    </div>
                  </button>
                )
              })()}

              {/* 5 Core Topics */}
              {VOCAB_TOPICS.map((topic) => {
                const isSelected = selectedMatchSource === topic.id
                return (
                  <button
                    key={topic.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setSelectedMatchSource(topic.id)}
                    className={[
                      'flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                      isSelected
                        ? 'border-accent bg-accent-soft/55'
                        : 'border-line bg-page hover:border-accent/40 hover:bg-subtle/50',
                    ].join(' ')}
                  >
                    <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-subtle text-xs font-bold text-ink-muted tabular-nums">
                      {topic.order}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-semibold text-ink">
                        {topic.titleVi}
                      </p>
                      <p className="text-xs text-ink-muted tabular-nums">
                        {topic.cards.length} từ · {topic.levelRange}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {selectedMatchSource === SAVED_READING_TOPIC_ID &&
          savedCards.length < 6 ? (
            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-page px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-ink-muted">
                Nhóm <strong className="text-ink">Từ đã lưu khi đọc &amp; nghe</strong>{' '}
                hiện mới có{' '}
                <strong className="text-ink tabular-nums">
                  {savedCards.length}/6 từ
                </strong>
                . Hãy đọc hoặc nghe thêm và lưu vài từ mới để mở chơi riêng nhóm
                này, hoặc chọn một chủ đề phía trên nhé.
              </p>
              <Link
                to="/reading"
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-line bg-card px-3.5 text-xs font-semibold text-accent transition-colors duration-150 hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span>Mở Đọc hiểu</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <p className="text-xs text-ink-muted">
              6 cặp ngẫu nhiên · Tự đọc phát âm khi bấm · Ghi nhận vào Nhịp học
              hằng ngày
            </p>

            {selectedMatchSource === SAVED_READING_TOPIC_ID &&
            savedCards.length < 6 ? (
              <button
                type="button"
                disabled
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink opacity-45 cursor-not-allowed"
              >
                <Shuffle className="h-4 w-4" aria-hidden="true" />
                <span>Chưa đủ 6 từ để bắt đầu</span>
              </button>
            ) : (
              <Link
                to={`/vocabulary/match?source=${selectedMatchSource}`}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <Shuffle className="h-4 w-4" aria-hidden="true" />
                <span>Bắt đầu ván nối cặp</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </section>
      ) : (
        <div
          id="vocab-panel-cards"
          role="tabpanel"
          aria-labelledby="vocab-tab-cards"
          className="space-y-7"
        >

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
                / {totalVocabCount} từ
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
            {VOCAB_TOPICS.length} chủ đề cốt lõi ({TOTAL_VOCAB_COUNT} từ)
            {savedCards.length > 0
              ? ` · ${savedCards.length} từ đã lưu khi đọc & nghe`
              : ''}
          </span>
        </div>

        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {VOCAB_TOPICS.map((topic) => {
            let topicRemembered = 0
            let topicDue = 0
            let topicUnlearned = 0
            for (const card of topic.cards) {
              const bucket = bucketByCardId.get(card.id)
              if (bucket === 'remembered') topicRemembered += 1
              else if (bucket === 'due') topicDue += 1
              else topicUnlearned += 1
            }

            const isSelectedTopic = activeTopicId === topic.id
            const topicPercent =
              topic.cards.length > 0
                ? Math.round((topicRemembered / topic.cards.length) * 100)
                : 0
            const studyTo =
              topicDue > 0
                ? `/vocabulary/study?mode=review&topic=${topic.id}`
                : topicUnlearned > 0
                  ? `/vocabulary/study?mode=new&topic=${topic.id}`
                  : `/vocabulary/study?mode=all&topic=${topic.id}`
            const studyLabel =
              topicDue > 0
                ? `Ôn ${topicDue} từ`
                : topicUnlearned > 0
                  ? 'Học chủ đề'
                  : 'Ôn lại'

            return (
              <li
                key={topic.id}
                className={[
                  'flex flex-col justify-between gap-4 rounded-2xl border bg-card p-5 transition-colors duration-150',
                  isSelectedTopic
                    ? 'border-accent bg-accent-soft/20'
                    : 'border-line hover:border-accent/35',
                ].join(' ')}
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      <BookMarked className="h-5 w-5" aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                          Chủ đề {topic.order} · {topic.levelRange}
                        </span>
                        <span className="rounded-full bg-subtle px-2.5 py-0.5 text-xs font-medium text-ink-muted tabular-nums">
                          {topicRemembered}/{topic.cards.length} đã nhớ
                        </span>
                        {topicDue > 0 ? (
                          <span className="rounded-full bg-wrong-bg px-2.5 py-0.5 text-xs font-semibold text-wrong tabular-nums">
                            {topicDue} cần ôn
                          </span>
                        ) : null}
                      </div>

                      <h3 className="text-base font-semibold text-ink leading-snug">
                        {topic.titleVi}
                      </h3>
                      <p
                        translate="no"
                        className="text-xs font-medium text-ink-muted"
                      >
                        {topic.titleEn}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-ink-muted">
                    {topic.descriptionVi}
                  </p>

                  <div
                    role="progressbar"
                    aria-label={`Tiến độ ${topic.titleVi}`}
                    aria-valuenow={topicPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-1.5 w-full overflow-hidden rounded-full bg-subtle"
                  >
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-200"
                      style={{ width: `${topicPercent}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    to={studyTo}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-3.5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <Layers className="h-4 w-4" aria-hidden="true" />
                    <span>{studyLabel}</span>
                  </Link>

                  <button
                    type="button"
                    aria-pressed={isSelectedTopic}
                    onClick={() =>
                      handleTopicChange(isSelectedTopic ? 'all' : topic.id)
                    }
                    className={[
                      'inline-flex h-9 items-center justify-center rounded-xl border px-3.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                      isSelectedTopic
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-line bg-page text-ink hover:border-accent/40 hover:bg-subtle',
                    ].join(' ')}
                  >
                    {isSelectedTopic ? 'Đang lọc' : `Xem ${topic.cards.length} từ`}
                  </button>
                </div>
              </li>
            )
          })}

          {/* Saved from Reading Topic Card */}
          {(() => {
            const savedPercent =
              savedCards.length > 0
                ? Math.round((savedRememberedCount / savedCards.length) * 100)
                : 0
            const savedStudyTo =
              savedDueCount > 0
                ? `/vocabulary/study?mode=review&topic=${SAVED_READING_TOPIC_ID}`
                : savedUnlearnedCount > 0
                  ? `/vocabulary/study?mode=new&topic=${SAVED_READING_TOPIC_ID}`
                  : `/vocabulary/study?mode=all&topic=${SAVED_READING_TOPIC_ID}`
            const savedStudyLabel =
              savedDueCount > 0
                ? `Ôn ${savedDueCount} từ`
                : savedUnlearnedCount > 0
                  ? 'Học từ đã lưu'
                  : 'Ôn lại'

            return (
              <li
                className={[
                  'flex flex-col justify-between gap-4 rounded-2xl border bg-card p-5 transition-colors duration-150',
                  isSavedTopicSelected
                    ? 'border-accent bg-accent-soft/20'
                    : 'border-line hover:border-accent/35',
                ].join(' ')}
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      <BookOpenText className="h-5 w-5" aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                          Đọc &amp; Nghe
                        </span>
                        <span className="rounded-full bg-subtle px-2.5 py-0.5 text-xs font-medium text-ink-muted tabular-nums">
                          {savedRememberedCount}/{savedCards.length} đã nhớ
                        </span>
                        {savedDueCount > 0 ? (
                          <span className="rounded-full bg-wrong-bg px-2.5 py-0.5 text-xs font-semibold text-wrong tabular-nums">
                            {savedDueCount} cần ôn
                          </span>
                        ) : null}
                      </div>

                      <h3 className="text-base font-semibold text-ink leading-snug">
                        Từ đã lưu khi đọc &amp; nghe
                      </h3>
                      <p
                        translate="no"
                        className="text-xs font-medium text-ink-muted"
                      >
                        Saved From Reading &amp; Listening
                      </p>
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-ink-muted">
                    {savedCards.length > 0
                      ? 'Các từ mới bạn đã chọn lưu khi đọc hiểu và luyện nghe. Tự động áp dụng lịch nhắc ôn giống hệt kho từ cốt lõi.'
                      : 'Chưa có từ nào được lưu. Khi học ở mục Đọc hiểu hoặc Luyện nghe, hãy bấm lưu từ mới để ôn dần tại đây.'}
                  </p>

                  <div
                    role="progressbar"
                    aria-label="Tiến độ từ đã lưu khi đọc và nghe"
                    aria-valuenow={savedPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-1.5 w-full overflow-hidden rounded-full bg-subtle"
                  >
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-200"
                      style={{ width: `${savedPercent}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {savedCards.length > 0 ? (
                    <>
                      <Link
                        to={savedStudyTo}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-3.5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <Layers className="h-4 w-4" aria-hidden="true" />
                        <span>{savedStudyLabel}</span>
                      </Link>

                      <button
                        type="button"
                        aria-pressed={isSavedTopicSelected}
                        onClick={() =>
                          handleTopicChange(
                            isSavedTopicSelected ? 'all' : SAVED_READING_TOPIC_ID,
                          )
                        }
                        className={[
                          'inline-flex h-9 items-center justify-center rounded-xl border px-3.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                          isSavedTopicSelected
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-line bg-page text-ink hover:border-accent/40 hover:bg-subtle',
                        ].join(' ')}
                      >
                        {isSavedTopicSelected
                          ? 'Đang lọc'
                          : `Xem ${savedCards.length} từ`}
                      </button>
                    </>
                  ) : (
                    <Link
                      to="/reading"
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-page px-3.5 text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent/40 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <BookOpenText
                        className="h-4 w-4 text-accent"
                        aria-hidden="true"
                      />
                      <span>Mở mục Đọc hiểu</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </li>
            )
          })()}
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

        {/* Topic Filter Pills */}
        <div
          role="group"
          aria-label="Lọc từ vựng theo chủ đề"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={activeTopicId === 'all'}
            onClick={() => handleTopicChange('all')}
            className={[
              'inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              activeTopicId === 'all'
                ? 'border-accent bg-accent-soft text-accent font-semibold'
                : 'border-line bg-card text-ink-muted hover:bg-subtle hover:text-ink',
            ].join(' ')}
          >
            <span>Tất cả chủ đề</span>
            <span className="text-xs tabular-nums opacity-80">
              ({totalVocabCount})
            </span>
          </button>

          {VOCAB_TOPICS.map((topic) => {
            const selected = activeTopicId === topic.id
            return (
              <button
                key={topic.id}
                type="button"
                aria-pressed={selected}
                onClick={() => handleTopicChange(topic.id)}
                className={[
                  'inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  selected
                    ? 'border-accent bg-accent-soft text-accent font-semibold'
                    : 'border-line bg-card text-ink-muted hover:bg-subtle hover:text-ink',
                ].join(' ')}
              >
                <span className="tabular-nums">{topic.order}.</span>
                <span>{topic.titleVi}</span>
              </button>
            )
          })}

          <button
            type="button"
            aria-pressed={isSavedTopicSelected}
            onClick={() => handleTopicChange(SAVED_READING_TOPIC_ID)}
            className={[
              'inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              isSavedTopicSelected
                ? 'border-accent bg-accent-soft text-accent font-semibold'
                : 'border-line bg-card text-ink-muted hover:bg-subtle hover:text-ink',
            ].join(' ')}
          >
            <BookOpenText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Từ đã lưu khi đọc &amp; nghe</span>
            <span className="text-xs tabular-nums opacity-80">
              ({savedCards.length})
            </span>
          </button>
        </div>

        {/* Status Filter Bar */}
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
              {isSavedTopicSelected && savedCards.length === 0
                ? 'Bạn chưa lưu từ nào từ bài Đọc hiểu hoặc Luyện nghe'
                : activeFilter === 'due'
                  ? 'Không có từ nào cần ôn ngay lúc này!'
                  : activeFilter === 'unlearned'
                    ? `Bạn đã mở học hết ${scopedTotalCount} từ${activeTopic || isSavedTopicSelected ? ' trong mục này' : ''}!`
                    : 'Chưa có từ nào trong mục này'}
            </h3>
            <p className="mx-auto max-w-md text-[15px] text-ink-muted">
              {isSavedTopicSelected && savedCards.length === 0
                ? 'Hãy mở một bài đọc ngắn hoặc bài nghe chép chính tả để lưu các từ mới vào kho ôn tập nhé.'
                : activeFilter === 'due'
                  ? 'Khi đến lịch nhắc ôn tiếp theo, các từ sẽ tự động hiện ra ở đây.'
                  : activeFilter === 'unlearned'
                    ? 'Hãy tiếp tục ôn tập đều đặn để giữ vững trí nhớ nhé.'
                    : 'Hãy bắt đầu học vài từ mới để theo dõi tiến độ của bạn.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              {isSavedTopicSelected && savedCards.length === 0 ? (
                <Link
                  to="/reading"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span>Đi tới Đọc hiểu</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleFilterChange('all')}
                    className="inline-flex h-10 items-center rounded-xl border border-line bg-page px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    Xem tất cả {scopedTotalCount} từ
                  </button>
                  {scopedUnlearnedCount > 0 ? (
                    <Link
                      to={
                        isSavedTopicSelected
                          ? `/vocabulary/study?mode=new&topic=${SAVED_READING_TOPIC_ID}`
                          : activeTopic
                            ? `/vocabulary/study?mode=new&topic=${activeTopic.id}`
                            : '/vocabulary/study?mode=new'
                      }
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <span>Học từ mới</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  ) : null}
                </>
              )}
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
              const isSavedReadingCard = card.topicId === SAVED_READING_TOPIC_ID
              const isConfirmingDelete = confirmDeleteId === card.id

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
                        {isSavedReadingCard ? (
                          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">
                            Từ đã lưu
                          </span>
                        ) : null}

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

                      {isSavedReadingCard ? (
                        isConfirmingDelete ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === card.id}
                              onClick={() =>
                                void handleConfirmDeleteSaved(card.id)
                              }
                              className="inline-flex h-9 items-center justify-center rounded-xl bg-wrong-bg px-3 text-xs font-semibold text-wrong transition-colors duration-150 hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                            >
                              {deletingId === card.id
                                ? 'Đang xóa…'
                                : 'Xác nhận xóa'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="inline-flex h-9 items-center justify-center rounded-xl border border-line bg-page px-2.5 text-xs font-medium text-ink-muted hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(card.id)}
                            aria-label={`Xóa từ đã lưu ${card.word}`}
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-line bg-page px-3 text-xs font-medium text-wrong transition-colors duration-150 hover:border-wrong/40 hover:bg-wrong-bg/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Xóa từ</span>
                          </button>
                        )
                      ) : null}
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
      )}
    </div>
  )
}
