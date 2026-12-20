export type ListeningMode = 'dictation' | 'picture'

export type ListeningLevel = 'A1' | 'A2'

export type ListeningSceneId =
  | 'laptop-desk'
  | 'meeting-docs'
  | 'cafe-reception'
  | 'office-storage'

export type OptionLetter = 'A' | 'B' | 'C' | 'D'

export interface ListeningIpaKeyword {
  word: string
  ipa: string
  partOfSpeech: string
  meaningVi: string
}

export interface DictationSentence {
  id: string
  en: string
  vi: string
  audioUrl?: string
  ipaKeywords: ListeningIpaKeyword[]
}

export interface DictationExercise {
  id: string
  order: number
  mode: 'dictation'
  title: string
  titleEn: string
  level: ListeningLevel
  estimatedMinutes: number
  summaryVi: string
  audioUrl?: string
  sentences: DictationSentence[]
}

export interface PictureOption {
  label: OptionLetter
  en: string
  vi: string
  reasonLabel: string
  reasonVi: string
  audioUrl?: string
}

export interface PictureExercise {
  id: string
  order: number
  mode: 'picture'
  sceneId: ListeningSceneId
  title: string
  titleEn: string
  level: ListeningLevel
  estimatedMinutes: number
  summaryVi: string
  imageUrl?: string
  imageAlt: string
  audioUrl?: string
  options: [PictureOption, PictureOption, PictureOption, PictureOption]
  correctIndex: 0 | 1 | 2 | 3
}

export type ListeningExercise = DictationExercise | PictureExercise

export interface ListeningProgressRecord {
  exerciseId: string
  mode: ListeningMode
  completed: boolean
  bestScore: number
  attempts: number
  lastPracticedAt: string
  completedAt?: string
}
