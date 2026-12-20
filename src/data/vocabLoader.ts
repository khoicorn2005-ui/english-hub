import rawVocabTopics from './vocabulary.json'
import type { VocabCard, VocabTopic } from '../types/vocab'

export const VOCAB_TOPICS: readonly VocabTopic[] = (
  rawVocabTopics as VocabTopic[]
).toSorted((a, b) => a.order - b.order)

export const VOCAB_CARDS: readonly VocabCard[] = VOCAB_TOPICS.flatMap(
  (topic) => topic.cards,
)

export const TOTAL_VOCAB_COUNT = VOCAB_CARDS.length

const topicById = new Map<string, VocabTopic>()
const cardById = new Map<string, VocabCard>()
const coreCardByWordLower = new Map<string, VocabCard>()

for (const topic of VOCAB_TOPICS) {
  topicById.set(topic.id, topic)
  for (const card of topic.cards) {
    cardById.set(card.id, card)
    coreCardByWordLower.set(card.word.trim().toLowerCase(), card)
  }
}

export function getVocabTopicById(id: string | undefined): VocabTopic | undefined {
  if (!id) return undefined
  return topicById.get(id)
}

export function getVocabCardById(id: string | undefined): VocabCard | undefined {
  if (!id) return undefined
  return cardById.get(id)
}

export function getCoreVocabCardByWord(
  word: string | undefined,
): VocabCard | undefined {
  if (!word) return undefined
  return coreCardByWordLower.get(word.trim().toLowerCase())
}

export function hasCoreVocabWord(word: string | undefined): boolean {
  return getCoreVocabCardByWord(word) !== undefined
}

const POS_VI_LABELS: Record<string, string> = {
  n: 'Danh từ',
  v: 'Động từ',
  adj: 'Tính từ',
  adv: 'Trạng từ',
}

export function getPartOfSpeechLabelVi(pos: string): string {
  return POS_VI_LABELS[pos.toLowerCase()] ?? pos
}
