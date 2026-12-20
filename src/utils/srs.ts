import type {
  SrsCardStatus,
  SrsRating,
  SrsReviewState,
} from '../types/vocab'

const DEFAULT_EASE_FACTOR = 2.5
const MIN_EASE_FACTOR = 1.3

function clampEaseFactor(ef: number): number {
  return Math.max(MIN_EASE_FACTOR, Math.round(ef * 100) / 100)
}

function addLocalDaysIso(now: Date, days: number): string {
  if (days <= 0) {
    return now.toISOString()
  }
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + days,
    0,
    0,
    0,
    0,
  )
  return target.toISOString()
}

function resolveStatus(repetitions: number, intervalDays: number): SrsCardStatus {
  if (intervalDays >= 21) return 'mastered'
  if (repetitions >= 2 || intervalDays >= 3) return 'review'
  return 'learning'
}

export function createInitialSrsState(
  cardId: string,
  now: Date = new Date(),
): SrsReviewState {
  return {
    cardId,
    repetitions: 0,
    intervalDays: 0,
    easeFactor: DEFAULT_EASE_FACTOR,
    dueDate: now.toISOString(),
    status: 'new',
  }
}

/**
 * Computes the next SM-2 review state for a flashcard.
 * Runs silently behind the scenes to schedule natural spaced repetition intervals.
 */
export function calculateNextSrsState(
  cardId: string,
  current: SrsReviewState | undefined,
  rating: SrsRating,
  now: Date = new Date(),
): SrsReviewState {
  const prevRepetitions = current?.repetitions ?? 0
  const prevInterval = current?.intervalDays ?? 0
  const prevEase = current?.easeFactor ?? DEFAULT_EASE_FACTOR
  const nowIso = now.toISOString()

  if (rating === 'again') {
    return {
      cardId,
      repetitions: 0,
      intervalDays: 0,
      easeFactor: clampEaseFactor(prevEase - 0.2),
      dueDate: nowIso,
      lastReviewedAt: nowIso,
      status: 'learning',
    }
  }

  let nextRepetitions = prevRepetitions + 1
  let nextIntervalDays = 1
  let nextEase = prevEase

  if (prevRepetitions === 0) {
    if (rating === 'hard') {
      nextIntervalDays = 1
      nextEase = clampEaseFactor(prevEase - 0.15)
    } else if (rating === 'good') {
      nextIntervalDays = 3
      nextEase = clampEaseFactor(prevEase)
    } else {
      nextIntervalDays = 6
      nextEase = clampEaseFactor(prevEase + 0.15)
    }
  } else if (prevRepetitions === 1) {
    const baseInterval = Math.max(1, prevInterval)
    const hardDays = Math.max(2, Math.round(baseInterval * 1.2))
    const goodDays = Math.max(hardDays + 1, 6, Math.round(baseInterval * prevEase))
    const easyDays = Math.max(
      goodDays + 2,
      Math.round(baseInterval * prevEase * 1.3),
    )

    if (rating === 'hard') {
      nextIntervalDays = hardDays
      nextEase = clampEaseFactor(prevEase - 0.15)
    } else if (rating === 'good') {
      nextIntervalDays = goodDays
      nextEase = clampEaseFactor(prevEase)
    } else {
      nextIntervalDays = easyDays
      nextEase = clampEaseFactor(prevEase + 0.15)
    }
  } else {
    const baseInterval = Math.max(1, prevInterval)
    const hardDays = Math.max(baseInterval + 1, Math.round(baseInterval * 1.2))
    const goodDays = Math.max(
      hardDays + 1,
      Math.round(baseInterval * prevEase),
    )
    const easyDays = Math.max(
      goodDays + 2,
      Math.round(baseInterval * prevEase * 1.3),
    )

    if (rating === 'hard') {
      nextIntervalDays = hardDays
      nextEase = clampEaseFactor(prevEase - 0.15)
    } else if (rating === 'good') {
      nextIntervalDays = goodDays
      nextEase = clampEaseFactor(prevEase)
    } else {
      nextIntervalDays = easyDays
      nextEase = clampEaseFactor(prevEase + 0.15)
    }
  }

  // Cap interval gently at 180 days so core vocabulary stays fresh
  nextIntervalDays = Math.min(180, nextIntervalDays)
  nextRepetitions = Math.max(1, nextRepetitions)

  return {
    cardId,
    repetitions: nextRepetitions,
    intervalDays: nextIntervalDays,
    easeFactor: nextEase,
    dueDate: addLocalDaysIso(now, nextIntervalDays),
    lastReviewedAt: nowIso,
    status: resolveStatus(nextRepetitions, nextIntervalDays),
  }
}

export function formatIntervalVi(intervalDays: number): string {
  if (intervalDays <= 0) {
    return 'Ôn lại ngay'
  }
  if (intervalDays < 30) {
    return `${intervalDays} ngày`
  }
  const months = Math.round(intervalDays / 30)
  return `${months} tháng`
}

const REFERENCE_PREVIEW_DATE = new Date(2026, 0, 1, 12, 0, 0, 0)

export function getRatingIntervalPreview(
  cardId: string,
  current: SrsReviewState | undefined,
  rating: SrsRating,
): string {
  const next = calculateNextSrsState(
    cardId,
    current,
    rating,
    REFERENCE_PREVIEW_DATE,
  )
  return formatIntervalVi(next.intervalDays)
}

export type VocabDisplayBucket = 'unlearned' | 'due' | 'remembered'

export function getCardDisplayBucket(
  state: SrsReviewState | undefined,
  nowMs: number,
): VocabDisplayBucket {
  if (!state || state.status === 'new') {
    return 'unlearned'
  }
  const dueMs = new Date(state.dueDate).getTime()
  if (Number.isNaN(dueMs) || dueMs <= nowMs) {
    return 'due'
  }
  return 'remembered'
}

export function isCardDue(
  state: SrsReviewState | undefined,
  nowMs: number,
): boolean {
  return getCardDisplayBucket(state, nowMs) === 'due'
}

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
})

export function formatNextReviewLabel(
  state: SrsReviewState | undefined,
  nowMs: number,
): string {
  if (!state || state.status === 'new') {
    return 'Chưa học'
  }
  const dueDate = new Date(state.dueDate)
  if (Number.isNaN(dueDate.getTime()) || dueDate.getTime() <= nowMs) {
    return 'Cần ôn hôm nay'
  }

  const now = new Date(nowMs)
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime()
  const startOfDueDay = new Date(
    dueDate.getFullYear(),
    dueDate.getMonth(),
    dueDate.getDate(),
  ).getTime()
  const diffDays = Math.round((startOfDueDay - startOfToday) / 86_400_000)

  if (diffDays <= 0) return 'Cần ôn hôm nay'
  if (diffDays === 1) return 'Ôn lại ngày mai'
  if (diffDays <= 7) return `Ôn sau ${diffDays} ngày`
  return `Ôn ngày ${SHORT_DATE_FORMATTER.format(dueDate)}`
}
