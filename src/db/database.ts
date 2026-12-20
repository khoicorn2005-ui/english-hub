import Dexie, { type EntityTable } from 'dexie'
import type { DailyActivityRecord } from '../types/activity'
import type { GrammarProgressRecord } from '../types/grammar'
import type { IpaProgressRecord } from '../types/ipa'
import type { ListeningMode, ListeningProgressRecord } from '../types/listening'
import type { MistakeEntry, MistakeSource } from '../types/mistake'
import type {
  ReadingProgressRecord,
  SavedVocabRecord,
} from '../types/reading'
import type {
  BackupPayload,
  ImportSummary,
  SpeechRate,
  ThemeMode,
  UserSettings,
} from '../types/settings'
import type { SrsReviewState } from '../types/vocab'
import { getLocalDateKey } from '../utils/activity'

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
  readingProgress!: EntityTable<ReadingProgressRecord, 'passageId'>
  savedVocab!: EntityTable<SavedVocabRecord, 'id'>
  dailyActivity!: EntityTable<DailyActivityRecord, 'date'>
  listeningProgress!: EntityTable<ListeningProgressRecord, 'exerciseId'>

  constructor() {
    super('EnglishHubDB')
    this.version(1).stores({
      userSettings: 'id',
      ipaProgress: 'soundId, mastered, lastPracticedAt',
      grammarProgress: 'lessonId, completed, lastStudiedAt',
      srsStates: 'cardId, dueDate, status',
      mistakes: '++id, source, itemId, resolved, createdAt',
    })
    this.version(2).stores({
      userSettings: 'id',
      ipaProgress: 'soundId, mastered, lastPracticedAt',
      grammarProgress: 'lessonId, completed, lastStudiedAt',
      srsStates: 'cardId, dueDate, status',
      mistakes: '++id, source, itemId, resolved, createdAt',
      readingProgress: 'passageId, completed, lastReadAt',
      savedVocab: 'id, wordLower, sourcePassageId, savedAt',
    })
    this.version(3).stores({
      userSettings: 'id',
      ipaProgress: 'soundId, mastered, lastPracticedAt',
      grammarProgress: 'lessonId, completed, lastStudiedAt',
      srsStates: 'cardId, dueDate, status',
      mistakes: '++id, source, itemId, resolved, createdAt',
      readingProgress: 'passageId, completed, lastReadAt',
      savedVocab: 'id, wordLower, sourcePassageId, savedAt',
      dailyActivity: 'date',
    })
    this.version(4).stores({
      userSettings: 'id',
      ipaProgress: 'soundId, mastered, lastPracticedAt',
      grammarProgress: 'lessonId, completed, lastStudiedAt',
      srsStates: 'cardId, dueDate, status',
      mistakes: '++id, source, itemId, resolved, createdAt',
      readingProgress: 'passageId, completed, lastReadAt',
      savedVocab: 'id, wordLower, sourcePassageId, savedAt',
      dailyActivity: 'date',
      listeningProgress: 'exerciseId, mode, completed, lastPracticedAt',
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

export async function recordDailyActivity(
  increment: number = 1,
  now: Date = new Date(),
): Promise<DailyActivityRecord> {
  const dateKey = getLocalDateKey(now)
  const updatedAt = now.toISOString()

  return db.transaction('rw', db.dailyActivity, async () => {
    const existing = await db.dailyActivity.get(dateKey)
    const next: DailyActivityRecord = {
      date: dateKey,
      count: (existing?.count ?? 0) + Math.max(1, increment),
      updatedAt,
    }
    await db.dailyActivity.put(next)
    return next
  })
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
  if (nextMastered) {
    await recordDailyActivity(1)
  }
  return next
}

export async function exportAllData(): Promise<BackupPayload> {
  const [
    settings,
    ipaProgress,
    grammarProgress,
    srsStates,
    mistakes,
    readingProgress,
    savedVocab,
    dailyActivity,
    listeningProgress,
  ] = await Promise.all([
    db.userSettings.get('default'),
    db.ipaProgress.toArray(),
    db.grammarProgress.toArray(),
    db.srsStates.toArray(),
    db.mistakes.toArray(),
    db.readingProgress.toArray(),
    db.savedVocab.toArray(),
    db.dailyActivity.toArray(),
    db.listeningProgress.toArray(),
  ])

  return {
    schemaVersion: 4,
    appName: 'english-hub',
    exportedAt: new Date().toISOString(),
    data: {
      settings: settings ?? null,
      ipaProgress,
      grammarProgress,
      srsStates,
      mistakes,
      readingProgress,
      savedVocab,
      dailyActivity,
      listeningProgress,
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
    throw new Error('Tệp sao lưu không đúng định dạng hợp lệ.')
  }
  if (
    input.appName !== 'english-hub' ||
    (input.schemaVersion !== 1 &&
      input.schemaVersion !== 2 &&
      input.schemaVersion !== 3 &&
      input.schemaVersion !== 4)
  ) {
    throw new Error(
      'Tệp sao lưu không thuộc English Hub hoặc phiên bản dữ liệu chưa được hỗ trợ.',
    )
  }
  if (!isObjectRecord(input.data)) {
    throw new Error('Thiếu dữ liệu học tập trong tệp sao lưu.')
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
  if (
    rawData.readingProgress !== undefined &&
    !Array.isArray(rawData.readingProgress)
  ) {
    throw new Error('Dữ liệu tiến độ đọc hiểu trong tệp sao lưu không hợp lệ.')
  }
  if (
    rawData.savedVocab !== undefined &&
    !Array.isArray(rawData.savedVocab)
  ) {
    throw new Error('Dữ liệu từ vựng đã lưu trong tệp sao lưu không hợp lệ.')
  }
  if (
    rawData.dailyActivity !== undefined &&
    !Array.isArray(rawData.dailyActivity)
  ) {
    throw new Error('Dữ liệu lịch sử ngày học trong tệp sao lưu không hợp lệ.')
  }
  if (
    rawData.listeningProgress !== undefined &&
    !Array.isArray(rawData.listeningProgress)
  ) {
    throw new Error('Dữ liệu tiến độ luyện nghe trong tệp sao lưu không hợp lệ.')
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

  const readingProgress: ReadingProgressRecord[] = Array.isArray(
    rawData.readingProgress,
  )
    ? rawData.readingProgress
        .filter(
          (item): item is Record<string, unknown> =>
            isObjectRecord(item) && typeof item.passageId === 'string',
        )
        .map((item) => ({
          passageId: item.passageId as string,
          completed: Boolean(item.completed),
          bestCorrectCount:
            typeof item.bestCorrectCount === 'number'
              ? item.bestCorrectCount
              : 0,
          totalQuestions:
            typeof item.totalQuestions === 'number' ? item.totalQuestions : 0,
          bestScore: typeof item.bestScore === 'number' ? item.bestScore : 0,
          attempts: typeof item.attempts === 'number' ? item.attempts : 0,
          lastReadAt:
            typeof item.lastReadAt === 'string'
              ? item.lastReadAt
              : new Date().toISOString(),
          completedAt:
            typeof item.completedAt === 'string' ? item.completedAt : undefined,
        }))
    : []

  const savedVocab: SavedVocabRecord[] = Array.isArray(rawData.savedVocab)
    ? rawData.savedVocab
        .filter(
          (item): item is Record<string, unknown> =>
            isObjectRecord(item) &&
            typeof item.id === 'string' &&
            typeof item.word === 'string',
        )
        .map((item) => {
          const word = (item.word as string).trim()
          const level =
            item.level === 'A1' ||
            item.level === 'A2' ||
            item.level === 'B1' ||
            item.level === 'B2'
              ? item.level
              : 'A2'
          return {
            id: item.id as string,
            word,
            wordLower:
              typeof item.wordLower === 'string' && item.wordLower.trim()
                ? item.wordLower.trim().toLowerCase()
                : word.toLowerCase(),
            ipa: typeof item.ipa === 'string' ? item.ipa : '',
            partOfSpeech:
              typeof item.partOfSpeech === 'string' ? item.partOfSpeech : 'n',
            meaningVi: typeof item.meaningVi === 'string' ? item.meaningVi : '',
            exampleEn: typeof item.exampleEn === 'string' ? item.exampleEn : '',
            exampleVi: typeof item.exampleVi === 'string' ? item.exampleVi : '',
            level,
            sourcePassageId:
              typeof item.sourcePassageId === 'string'
                ? item.sourcePassageId
                : '',
            sourcePassageTitle:
              typeof item.sourcePassageTitle === 'string'
                ? item.sourcePassageTitle
                : '',
            savedAt:
              typeof item.savedAt === 'string'
                ? item.savedAt
                : new Date().toISOString(),
          }
        })
    : []

  const dailyActivity: DailyActivityRecord[] = Array.isArray(
    rawData.dailyActivity,
  )
    ? rawData.dailyActivity
        .filter(
          (item): item is Record<string, unknown> =>
            isObjectRecord(item) &&
            typeof item.date === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(item.date),
        )
        .map((item) => ({
          date: item.date as string,
          count:
            typeof item.count === 'number' && item.count > 0
              ? Math.floor(item.count)
              : 1,
          updatedAt:
            typeof item.updatedAt === 'string'
              ? item.updatedAt
              : new Date().toISOString(),
        }))
    : []

  const listeningProgress: ListeningProgressRecord[] = Array.isArray(
    rawData.listeningProgress,
  )
    ? rawData.listeningProgress
        .filter(
          (item): item is Record<string, unknown> =>
            isObjectRecord(item) && typeof item.exerciseId === 'string',
        )
        .map((item) => ({
          exerciseId: item.exerciseId as string,
          mode: item.mode === 'picture' ? 'picture' : 'dictation',
          completed: Boolean(item.completed),
          bestScore:
            typeof item.bestScore === 'number'
              ? Math.max(0, Math.min(100, Math.round(item.bestScore)))
              : 0,
          attempts: typeof item.attempts === 'number' ? item.attempts : 0,
          lastPracticedAt:
            typeof item.lastPracticedAt === 'string'
              ? item.lastPracticedAt
              : new Date().toISOString(),
          completedAt:
            typeof item.completedAt === 'string' ? item.completedAt : undefined,
        }))
    : []

  return {
    schemaVersion:
      input.schemaVersion === 4
        ? 4
        : input.schemaVersion === 3
          ? 3
          : input.schemaVersion === 2
            ? 2
            : 1,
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
      readingProgress,
      savedVocab,
      dailyActivity,
      listeningProgress,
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
      db.readingProgress,
      db.savedVocab,
      db.dailyActivity,
      db.listeningProgress,
    ],
    async () => {
      await Promise.all([
        db.ipaProgress.clear(),
        db.grammarProgress.clear(),
        db.srsStates.clear(),
        db.mistakes.clear(),
        db.readingProgress.clear(),
        db.savedVocab.clear(),
        db.dailyActivity.clear(),
        db.listeningProgress.clear(),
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
      if (validated.data.readingProgress.length > 0) {
        await db.readingProgress.bulkPut(validated.data.readingProgress)
      }
      if (validated.data.savedVocab.length > 0) {
        await db.savedVocab.bulkPut(validated.data.savedVocab)
      }
      if (validated.data.dailyActivity.length > 0) {
        await db.dailyActivity.bulkPut(validated.data.dailyActivity)
      }
      if (validated.data.listeningProgress.length > 0) {
        await db.listeningProgress.bulkPut(validated.data.listeningProgress)
      }
    },
  )

  return {
    ipaProgress: validated.data.ipaProgress.length,
    grammarProgress: validated.data.grammarProgress.length,
    srsStates: validated.data.srsStates.length,
    mistakes: validated.data.mistakes.length,
    readingProgress: validated.data.readingProgress.length,
    savedVocab: validated.data.savedVocab.length,
    dailyActivity: validated.data.dailyActivity.length,
    listeningProgress: validated.data.listeningProgress.length,
    restoredSettings: validated.data.settings !== null,
  }
}

export async function resetAllProgress(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.ipaProgress,
      db.grammarProgress,
      db.srsStates,
      db.mistakes,
      db.readingProgress,
      db.savedVocab,
      db.dailyActivity,
      db.listeningProgress,
    ],
    async () => {
      await Promise.all([
        db.ipaProgress.clear(),
        db.grammarProgress.clear(),
        db.srsStates.clear(),
        db.mistakes.clear(),
        db.readingProgress.clear(),
        db.savedVocab.clear(),
        db.dailyActivity.clear(),
        db.listeningProgress.clear(),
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
  await recordDailyActivity(1)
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
  await recordDailyActivity(1)
  return nextState
}

export async function recordReadingResult(
  passageId: string,
  correctCount: number,
  totalCount: number,
): Promise<ReadingProgressRecord> {
  const now = new Date().toISOString()
  const existing = await db.readingProgress.get(passageId)
  const score =
    totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0
  const next: ReadingProgressRecord = {
    passageId,
    completed: true,
    bestCorrectCount: Math.max(existing?.bestCorrectCount ?? 0, correctCount),
    totalQuestions: totalCount,
    bestScore: Math.max(existing?.bestScore ?? 0, score),
    attempts: (existing?.attempts ?? 0) + 1,
    lastReadAt: now,
    completedAt: existing?.completedAt ?? now,
  }
  await db.readingProgress.put(next)
  await recordDailyActivity(1)
  return next
}

export function buildSavedVocabId(word: string): string {
  const slug = word
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `saved-${slug || 'word'}`
}

export interface SaveVocabFromReadingInput {
  word: string
  ipa: string
  partOfSpeech: string
  meaningVi: string
  exampleEn: string
  exampleVi: string
  level: 'A1' | 'A2' | 'B1' | 'B2'
  sourcePassageId: string
  sourcePassageTitle: string
}

export async function saveVocabFromReading(
  input: SaveVocabFromReadingInput,
): Promise<SavedVocabRecord> {
  const trimmedWord = input.word.trim()
  const wordLower = trimmedWord.toLowerCase()
  const now = new Date().toISOString()

  return db.transaction('rw', db.savedVocab, async () => {
    const existing = await db.savedVocab
      .where('wordLower')
      .equals(wordLower)
      .first()

    if (existing) {
      return existing
    }

    const record: SavedVocabRecord = {
      id: buildSavedVocabId(trimmedWord),
      word: trimmedWord,
      wordLower,
      ipa: input.ipa,
      partOfSpeech: input.partOfSpeech,
      meaningVi: input.meaningVi,
      exampleEn: input.exampleEn,
      exampleVi: input.exampleVi,
      level: input.level,
      sourcePassageId: input.sourcePassageId,
      sourcePassageTitle: input.sourcePassageTitle,
      savedAt: now,
    }
    await db.savedVocab.put(record)
    return record
  })
}

export async function deleteSavedVocab(id: string): Promise<void> {
  await db.transaction('rw', [db.savedVocab, db.srsStates], async () => {
    await Promise.all([db.savedVocab.delete(id), db.srsStates.delete(id)])
  })
}

export async function recordListeningResult(
  exerciseId: string,
  mode: ListeningMode,
  score: number,
): Promise<ListeningProgressRecord> {
  const now = new Date().toISOString()
  const clampedScore = Math.max(0, Math.min(100, Math.round(score)))
  const existing = await db.listeningProgress.get(exerciseId)
  const next: ListeningProgressRecord = {
    exerciseId,
    mode,
    completed: true,
    bestScore: Math.max(existing?.bestScore ?? 0, clampedScore),
    attempts: (existing?.attempts ?? 0) + 1,
    lastPracticedAt: now,
    completedAt: existing?.completedAt ?? now,
  }
  await db.listeningProgress.put(next)
  await recordDailyActivity(1)
  return next
}
