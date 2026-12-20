export type SrsRating = 'again' | 'hard' | 'good' | 'easy'

export type SrsCardStatus = 'new' | 'learning' | 'review' | 'mastered'

export type VocabPartOfSpeech = 'n' | 'v' | 'adj' | 'adv'

export type VocabFilterStatus = 'all' | 'unlearned' | 'due' | 'remembered'

export interface VocabCard {
  id: string
  topicId: string
  word: string
  ipa: string
  partOfSpeech: VocabPartOfSpeech | string
  meaningVi: string
  exampleEn: string
  exampleVi: string
  memoryTipVi?: string
  level: 'A1' | 'A2' | 'B1' | 'B2'
}

export interface VocabTopic {
  id: string
  order: number
  titleVi: string
  titleEn: string
  descriptionVi: string
  levelRange: string
  cards: VocabCard[]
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
