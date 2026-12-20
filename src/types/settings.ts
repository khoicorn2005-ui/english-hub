import type { GrammarProgressRecord } from './grammar'
import type { IpaProgressRecord } from './ipa'
import type { MistakeEntry } from './mistake'
import type { SrsReviewState } from './vocab'

export type ThemeMode = 'warm-paper' | 'soft-dark'

export type SpeechRate = 0.75 | 1.0

export interface UserSettings {
  id: 'default'
  theme: ThemeMode
  speechRate: SpeechRate
  preferredVoiceName: string
  dailyGoalMinutes: number
  targetToeicLR: number
  targetToeicSW: number
  updatedAt: string
}

export interface BackupDataTables {
  settings: UserSettings | null
  ipaProgress: IpaProgressRecord[]
  grammarProgress: GrammarProgressRecord[]
  srsStates: SrsReviewState[]
  mistakes: MistakeEntry[]
}

export interface BackupPayload {
  schemaVersion: 1
  appName: 'english-hub'
  exportedAt: string
  data: BackupDataTables
}

export interface ImportSummary {
  ipaProgress: number
  grammarProgress: number
  srsStates: number
  mistakes: number
  restoredSettings: boolean
}
