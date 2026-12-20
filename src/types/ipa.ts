export type IpaCategory = 'monophthong' | 'diphthong' | 'consonant'

export type ConsonantVoicing = 'voiceless' | 'voiced'

export interface IpaExample {
  word: string
  ipa: string
  meaningVi: string
}

export interface IpaSound {
  id: string
  symbol: string
  category: IpaCategory
  voicing?: ConsonantVoicing
  pairId?: string
  vietnameseHint: string
  mouthTip: string
  commonMistake: string
  examples: IpaExample[]
}

export interface IpaProgressRecord {
  soundId: string
  mastered: boolean
  practiceCount: number
  lastPracticedAt: string
  masteredAt?: string
}
