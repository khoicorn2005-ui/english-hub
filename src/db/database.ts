import Dexie, { type EntityTable } from 'dexie'
import type { GrammarProgressRecord } from '../types/grammar'
import type { IpaProgressRecord } from '../types/ipa'
import type { MistakeEntry, MistakeSource } from '../types/mistake'
import type {
  BackupPayload,
  ImportSummary,
  SpeechRate,
  ThemeMode,
  UserSettings,
} from '../types/settings'
import type { SrsReviewState } from '../types/vocab'

export const THEME_STORAGE_KEY = 'english-hub:theme:v1'

export function createDefaultSettings(): UserSettings {
  return {
    id: 'default',
    theme: 'warm-paper',
    speechRate: 1.0,
    preferredVoiceName: '',
    dailyGoalMinutes: 20,
    targetToeicLR: 450,
    targetToeicSW: 185,
    updatedAt: new Date().toISOString(),
  }
}

class EnglishHubDatabase extends Dexie {
  userSettings!: EntityTable<UserSettings, 'id'>
  ipaProgress!: EntityTable<IpaProgressRecord, 'soundId'>
  grammarProgress!: EntityTable<GrammarProgressRecord, 'lessonId'>
  srsStates!: EntityTable<SrsReviewState, 'cardId'>
  mistakes!: EntityTable<MistakeEntry, 'id'>

  constructor() {
    super('EnglishHubDB')
    this.version(1).stores({
      userSettings: 'id',
      ipaProgress: 'soundId, mastered, lastPracticedAt',
      grammarProgress: 'lessonId, completed, lastStudiedAt',
      srsStates: 'cardId, dueDate, status',
      mistakes: '++id, source, itemId, resolved, createdAt',
    })
  }
}

export const db = new EnglishHubDatabase()

export async function getOrInitSettings(): Promise<UserSettings> {
  const existing = await db.userSettings.get('default')
  if (existing) {
    return existing
  }
  const fallback = createDefaultSettings()
  try {
    const storedTheme = localStorage.getItem(THEME_STORAGE_KEY)
    if (storedTheme === 'soft-dark' || storedTheme === 'warm-paper') {
      fallback.theme = storedTheme
    }
  } catch {
    // Ignore localStorage restrictions
  }
  await db.userSettings.put(fallback)
  return fallback
}

export async function updateUserSettings(
  patch: Partial<Omit<UserSettings, 'id'>>,
): Promise<UserSettings> {
  const current = await getOrInitSettings()
  const next: UserSettings = {
    ...current,
    ...patch,
    id: 'default',
    updatedAt: new Date().toISOString(),
  }
  await db.userSettings.put(next)
  return next
}

export async function recordIpaPractice(soundId: string): Promise<IpaProgressRecord> {
  const now = new Date().toISOString()
  const existing = await db.ipaProgress.get(soundId)
  const next: IpaProgressRecord = existing
    ? {
        ...existing,
        practiceCount: existing.practiceCount + 1,
        lastPracticedAt: now,
      }
    : {
        soundId,
        mastered: false,
        practiceCount: 1,
        lastPracticedAt: now,
      }
  await db.ipaProgress.put(next)
  return next
}

export async function toggleIpaMastered(soundId: string): Promise<IpaProgressRecord> {
  const now = new Date().toISOString()
  const existing = await db.ipaProgress.get(soundId)
  const nextMastered = existing ? !existing.mastered : true
  const next: IpaProgressRecord = {
    soundId,
    mastered: nextMastered,
    practiceCount: existing ? existing.practiceCount : 1,
    lastPracticedAt: now,
    masteredAt: nextMastered ? now : undefined,
  }
  await db.ipaProgress.put(next)
  return next
}

export async function exportAllData(): Promise<BackupPayload> {
  const [settings, ipaProgress, grammarProgress, srsStates, mistakes] =
    await Promise.all([
      db.userSettings.get('default'),
      db.ipaProgress.toArray(),
      db.grammarProgress.toArray(),
      db.srsStates.toArray(),
      db.mistakes.toArray(),
    ])

  return {
    schemaVersion: 1,
    appName: 'english-hub',
    exportedAt: new Date().toISOString(),
    data: {
      settings: settings ?? null,
      ipaProgress,
      grammarProgress,
      srsStates,
      mistakes,
    },
  }
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isValidTheme(value: unknown): value is ThemeMode {
  return value === 'warm-paper' || value === 'soft-dark'
}

function isValidSpeechRate(value: unknown): value is SpeechRate {
  return value === 0.75 || value === 1.0
}

export function validateBackupPayload(input: unknown): BackupPayload {
  if (!isObjectRecord(input)) {
    throw new Error('Tệp JSON không đúng cấu trúc đối tượng sao lưu.')
  }
  if (input.appName !== 'english-hub' || input.schemaVersion !== 1) {
    throw new Error(
      'Tệp sao lưu không thuộc English Hub hoặc sai phiên bản dữ liệu.',
    )
  }
  if (!isObjectRecord(input.data)) {
    throw new Error('Thiếu mục "data" trong tệp sao lưu.')
  }

  const rawData = input.data
  if (
    !Array.isArray(rawData.ipaProgress) ||
    !Array.isArray(rawData.grammarProgress) ||
    !Array.isArray(rawData.srsStates) ||
    !Array.isArray(rawData.mistakes)
  ) {
    throw new Error('Dữ liệu các bảng học tập trong tệp sao lưu không hợp lệ.')
  }

  let normalizedSettings: UserSettings | null = null
  if (rawData.settings !== null && rawData.settings !== undefined) {
    if (!isObjectRecord(rawData.settings)) {
      throw new Error('Dữ liệu cài đặt người dùng trong tệp sao lưu bị lỗi.')
    }
    const defaults = createDefaultSettings()
    normalizedSettings = {
      id: 'default',
      theme: isValidTheme(rawData.settings.theme)
        ? rawData.settings.theme
        : defaults.theme,
      speechRate: isValidSpeechRate(rawData.settings.speechRate)
        ? rawData.settings.speechRate
        : defaults.speechRate,
      preferredVoiceName:
        typeof rawData.settings.preferredVoiceName === 'string'
          ? rawData.settings.preferredVoiceName
          : '',
      dailyGoalMinutes:
        typeof rawData.settings.dailyGoalMinutes === 'number' &&
        rawData.settings.dailyGoalMinutes >= 5 &&
        rawData.settings.dailyGoalMinutes <= 240
          ? rawData.settings.dailyGoalMinutes
          : defaults.dailyGoalMinutes,
      targetToeicLR:
        typeof rawData.settings.targetToeicLR === 'number'
          ? rawData.settings.targetToeicLR
          : defaults.targetToeicLR,
      targetToeicSW:
        typeof rawData.settings.targetToeicSW === 'number'
          ? rawData.settings.targetToeicSW
          : defaults.targetToeicSW,
      updatedAt:
        typeof rawData.settings.updatedAt === 'string'
          ? rawData.settings.updatedAt
          : new Date().toISOString(),
    }
  }

  const ipaProgress: IpaProgressRecord[] = rawData.ipaProgress
    .filter(
      (item): item is Record<string, unknown> =>
        isObjectRecord(item) && typeof item.soundId === 'string',
    )
    .map((item) => ({
      soundId: item.soundId as string,
      mastered: Boolean(item.mastered),
      practiceCount:
        typeof item.practiceCount === 'number' ? item.practiceCount : 0,
      lastPracticedAt:
        typeof item.lastPracticedAt === 'string'
          ? item.lastPracticedAt
          : new Date().toISOString(),
      masteredAt:
        typeof item.masteredAt === 'string' ? item.masteredAt : undefined,
    }))

  const grammarProgress: GrammarProgressRecord[] = rawData.grammarProgress
    .filter(
      (item): item is Record<string, unknown> =>
        isObjectRecord(item) && typeof item.lessonId === 'string',
    )
    .map((item) => ({
      lessonId: item.lessonId as string,
      completed: Boolean(item.completed),
      score: typeof item.score === 'number' ? item.score : 0,
      attempts: typeof item.attempts === 'number' ? item.attempts : 0,
      lastStudiedAt:
        typeof item.lastStudiedAt === 'string'
          ? item.lastStudiedAt
          : new Date().toISOString(),
    }))

  const srsStates: SrsReviewState[] = rawData.srsStates
    .filter(
      (item): item is Record<string, unknown> =>
        isObjectRecord(item) && typeof item.cardId === 'string',
    )
    .map((item) => ({
      cardId: item.cardId as string,
      repetitions: typeof item.repetitions === 'number' ? item.repetitions : 0,
      intervalDays:
        typeof item.intervalDays === 'number' ? item.intervalDays : 0,
      easeFactor: typeof item.easeFactor === 'number' ? item.easeFactor : 2.5,
      dueDate:
        typeof item.dueDate === 'string'
          ? item.dueDate
          : new Date().toISOString(),
      lastReviewedAt:
        typeof item.lastReviewedAt === 'string'
          ? item.lastReviewedAt
          : undefined,
      status:
        item.status === 'learning' ||
        item.status === 'review' ||
        item.status === 'mastered'
          ? item.status
          : 'new',
    }))

  const mistakes: MistakeEntry[] = rawData.mistakes
    .filter(
      (item): item is Record<string, unknown> =>
        isObjectRecord(item) &&
        typeof item.itemId === 'string' &&
        typeof item.prompt === 'string',
    )
    .map((item) => ({
      source:
        item.source === 'ipa' ||
        item.source === 'grammar' ||
        item.source === 'vocab' ||
        item.source === 'reading' ||
        item.source === 'listening' ||
        item.source === 'toeic'
          ? item.source
          : 'grammar',
      itemId: item.itemId as string,
      prompt: item.prompt as string,
      userAnswer: typeof item.userAnswer === 'string' ? item.userAnswer : '',
      correctAnswer:
        typeof item.correctAnswer === 'string' ? item.correctAnswer : '',
      noteVi: typeof item.noteVi === 'string' ? item.noteVi : '',
      createdAt:
        typeof item.createdAt === 'string'
          ? item.createdAt
          : new Date().toISOString(),
      resolved: Boolean(item.resolved),
      reviewCount: typeof item.reviewCount === 'number' ? item.reviewCount : 0,
    }))

  return {
    schemaVersion: 1,
    appName: 'english-hub',
    exportedAt:
      typeof input.exportedAt === 'string'
        ? input.exportedAt
        : new Date().toISOString(),
    data: {
      settings: normalizedSettings,
      ipaProgress,
      grammarProgress,
      srsStates,
      mistakes,
    },
  }
}

export async function importAllData(rawInput: unknown): Promise<ImportSummary> {
  const validated = validateBackupPayload(rawInput)

  await db.transaction(
    'rw',
    [
      db.userSettings,
      db.ipaProgress,
      db.grammarProgress,
      db.srsStates,
      db.mistakes,
    ],
    async () => {
      await Promise.all([
        db.ipaProgress.clear(),
        db.grammarProgress.clear(),
        db.srsStates.clear(),
        db.mistakes.clear(),
      ])

      if (validated.data.settings) {
        await db.userSettings.put(validated.data.settings)
      }
      if (validated.data.ipaProgress.length > 0) {
        await db.ipaProgress.bulkPut(validated.data.ipaProgress)
      }
      if (validated.data.grammarProgress.length > 0) {
        await db.grammarProgress.bulkPut(validated.data.grammarProgress)
      }
      if (validated.data.srsStates.length > 0) {
        await db.srsStates.bulkPut(validated.data.srsStates)
      }
      if (validated.data.mistakes.length > 0) {
        await db.mistakes.bulkAdd(validated.data.mistakes)
      }
    },
  )

  return {
    ipaProgress: validated.data.ipaProgress.length,
    grammarProgress: validated.data.grammarProgress.length,
    srsStates: validated.data.srsStates.length,
    mistakes: validated.data.mistakes.length,
    restoredSettings: validated.data.settings !== null,
  }
}

export async function resetAllProgress(): Promise<void> {
  await db.transaction(
    'rw',
    [db.ipaProgress, db.grammarProgress, db.srsStates, db.mistakes],
    async () => {
      await Promise.all([
        db.ipaProgress.clear(),
        db.grammarProgress.clear(),
        db.srsStates.clear(),
        db.mistakes.clear(),
      ])
    },
  )
}

export async function recordGrammarLessonResult(
  lessonId: string,
  correctCount: number,
  totalCount: number,
): Promise<GrammarProgressRecord> {
  const now = new Date().toISOString()
  const existing = await db.grammarProgress.get(lessonId)
  const score =
    totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0
  const next: GrammarProgressRecord = {
    lessonId,
    completed: Boolean(existing?.completed) || score >= 60,
    score: existing ? Math.max(existing.score, score) : score,
    attempts: (existing?.attempts ?? 0) + 1,
    lastStudiedAt: now,
  }
  await db.grammarProgress.put(next)
  return next
}

export interface SaveMistakeInput {
  source: MistakeSource
  itemId: string
  prompt: string
  userAnswer: string
  correctAnswer: string
  noteVi: string
}

export async function saveMistakeIfNew(
  input: SaveMistakeInput,
): Promise<MistakeEntry> {
  const now = new Date().toISOString()

  return db.transaction('rw', db.mistakes, async () => {
    const existing = await db.mistakes
      .where('itemId')
      .equals(input.itemId)
      .filter((entry) => entry.source === input.source)
      .first()

    if (existing && existing.id !== undefined) {
      const updated: MistakeEntry = {
        ...existing,
        prompt: input.prompt,
        userAnswer: input.userAnswer,
        correctAnswer: input.correctAnswer,
        noteVi: input.noteVi,
        createdAt: now,
        resolved: false,
      }
      await db.mistakes.put(updated)
      return updated
    }

    const created: MistakeEntry = {
      source: input.source,
      itemId: input.itemId,
      prompt: input.prompt,
      userAnswer: input.userAnswer,
      correctAnswer: input.correctAnswer,
      noteVi: input.noteVi,
      createdAt: now,
      resolved: false,
      reviewCount: 0,
    }
    const id = await db.mistakes.add(created)
    return { ...created, id }
  })
}

export async function resolveMistake(id: number): Promise<void> {
  const existing = await db.mistakes.get(id)
  if (!existing) return
  await db.mistakes.put({
    ...existing,
    resolved: true,
    reviewCount: existing.reviewCount + 1,
  })
}

export async function recordMistakeRetryWrong(
  id: number,
  userAnswer: string,
): Promise<void> {
  const existing = await db.mistakes.get(id)
  if (!existing) return
  await db.mistakes.put({
    ...existing,
    userAnswer,
    resolved: false,
    reviewCount: existing.reviewCount + 1,
  })
}

export async function saveVocabReviewState(
  nextState: SrsReviewState,
): Promise<SrsReviewState> {
  await db.srsStates.put(nextState)
  return nextState
}
