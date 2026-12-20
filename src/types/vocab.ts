export type SrsRating = 'again' | 'hard' | 'good' | 'easy'

export type SrsCardStatus = 'new' | 'learning' | 'review' | 'mastered'

export interface VocabCard {
  id: string
  topicId: string
  word: string
  ipa: string
  partOfSpeech: string
  meaningVi: string
  exampleEn: string
  exampleVi: string
  level: 'A1' | 'A2' | 'B1' | 'B2'
}

export interface SrsReviewState {
  cardId: string
  repetitions: number
  intervalDays: number
  easeFactor: number
  dueDate: string
  lastReviewedAt?: string
  status: SrsCardStatus
}
