export type SentenceRole =
  | 'subject'
  | 'verb'
  | 'object'
  | 'complement'
  | 'adverbial'
  | 'auxiliary'

export interface SvoSegment {
  text: string
  role: SentenceRole
  noteVi?: string
}

export interface GrammarExample {
  sentence: string
  meaningVi: string
  labelVi?: string
  segments: SvoSegment[]
}

export type GrammarExerciseType = 'fill-blank' | 'word-order' | 'multiple-choice'

export interface GrammarExercise {
  id: string
  type: GrammarExerciseType
  promptVi: string
  questionEn: string
  hintVi?: string
  options?: string[]
  correctAnswer: string
  acceptedAnswers?: string[]
  explanationVi: string
}

export interface GrammarFormulaRow {
  labelVi: string
  formula: string
  noteVi?: string
}

export interface GrammarTip {
  titleVi: string
  contentVi: string
}

export type GrammarTimelineType =
  | 'present-simple'
  | 'present-continuous'
  | 'past-simple'
  | 'present-perfect'
  | 'future-simple'
  | 'be-going-to'

export interface GrammarLesson {
  id: string
  order: number
  titleVi: string
  titleEn: string
  summaryVi: string
  estimatedMinutes?: number
  timelineType?: GrammarTimelineType
  timelineLabel?: string
  formula: string
  formulaRows?: GrammarFormulaRow[]
  signalWords?: string[]
  explanationVi: string[]
  tipsVi?: GrammarTip[]
  examples: GrammarExample[]
  exercises: GrammarExercise[]
}

export interface GrammarProgressRecord {
  lessonId: string
  completed: boolean
  score: number
  attempts: number
  lastStudiedAt: string
}
