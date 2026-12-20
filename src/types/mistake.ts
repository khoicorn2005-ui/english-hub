export type MistakeSource =
  | 'ipa'
  | 'grammar'
  | 'vocab'
  | 'reading'
  | 'listening'
  | 'toeic'

export interface MistakeEntry {
  id?: number
  source: MistakeSource
  itemId: string
  prompt: string
  userAnswer: string
  correctAnswer: string
  noteVi: string
  createdAt: string
  resolved: boolean
  reviewCount: number
}
