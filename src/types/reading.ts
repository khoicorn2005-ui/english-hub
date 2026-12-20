export type ReadingCategory = 'email' | 'notice' | 'dialogue' | 'lifestyle'

export type ReadingLevel = 'A1' | 'A2'

export interface ReadingMetaLine {
  label: string
  value: string
}

export interface ReadingParagraph {
  id: string
  speaker?: string
  en: string
  vi: string
}

export interface ReadingGlossaryEntry {
  word: string
  ipa: string
  partOfSpeech: string
  meaningVi: string
  exampleEn: string
  exampleVi: string
  forms?: string[]
}

export interface ReadingQuestion {
  id: string
  questionEn: string
  options: [string, string, string, string]
  correctIndex: number
  explanationVi: string
  evidenceParagraphId: string
  evidenceQuote: string
}

export interface ReadingPassage {
  id: string
  order: number
  title: string
  titleEn: string
  category: ReadingCategory
  level: ReadingLevel
  estimatedMinutes: number
  summaryVi: string
  metaLines?: ReadingMetaLine[]
  paragraphs: ReadingParagraph[]
  glossary: ReadingGlossaryEntry[]
  questions: ReadingQuestion[]
}

export interface ReadingProgressRecord {
  passageId: string
  completed: boolean
  bestCorrectCount: number
  totalQuestions: number
  bestScore: number
  attempts: number
  lastReadAt: string
  completedAt?: string
}

export interface SavedVocabRecord {
  id: string
  word: string
  wordLower: string
  ipa: string
  partOfSpeech: string
  meaningVi: string
  exampleEn: string
  exampleVi: string
  level: 'A1' | 'A2' | 'B1' | 'B2'
  sourcePassageId: string
  sourcePassageTitle: string
  savedAt: string
}
