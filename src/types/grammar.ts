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
  segments: SvoSegment[]
}

export type GrammarExerciseType = 'fill-blank' | 'word-order' | 'multiple-choice'

export interface GrammarExercise {
  id: string
  type: GrammarExerciseType
  promptVi: string
  questionEn: string
  options?: string[]
  correctAnswer: string
  explanationVi: string
}

export interface GrammarLesson {
  id: string
  order: number
  titleVi: string
  titleEn: string
  summaryVi: string
  timelineLabel?: string
  formula: string
  explanationVi: string[]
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
