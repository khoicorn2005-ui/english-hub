import rawPassages from './reading.json'
import type {
  ReadingCategory,
  ReadingPassage,
  SavedVocabRecord,
} from '../types/reading'
import type { VocabCard } from '../types/vocab'

export const READING_PASSAGES: readonly ReadingPassage[] = (
  rawPassages as ReadingPassage[]
).toSorted((a, b) => a.order - b.order)

export const TOTAL_READING_COUNT = READING_PASSAGES.length

export const SAVED_READING_TOPIC_ID = 'saved-reading'

const passageById = new Map<string, ReadingPassage>()
for (const passage of READING_PASSAGES) {
  passageById.set(passage.id, passage)
}

export function getReadingPassageById(
  id: string | undefined,
): ReadingPassage | undefined {
  if (!id) return undefined
  return passageById.get(id)
}

export const READING_CATEGORY_LABELS: Record<ReadingCategory, string> = {
  email: 'Email',
  notice: 'Thông báo',
  dialogue: 'Hội thoại',
  lifestyle: 'Đời sống',
}

export const READING_CATEGORIES: readonly ReadingCategory[] = [
  'email',
  'notice',
  'dialogue',
  'lifestyle',
]

export function getReadingCategoryLabel(category: ReadingCategory): string {
  return READING_CATEGORY_LABELS[category] ?? category
}

export function countPassageWords(passage: ReadingPassage): number {
  let count = 0
  for (const paragraph of passage.paragraphs) {
    const tokens = paragraph.en.trim().split(/\s+/).filter(Boolean)
    count += tokens.length
  }
  return count
}

export function savedVocabToCard(record: SavedVocabRecord): VocabCard {
  const isFromListening = record.sourcePassageId.startsWith('listen-')
  return {
    id: record.id,
    topicId: SAVED_READING_TOPIC_ID,
    word: record.word,
    ipa: record.ipa,
    partOfSpeech: record.partOfSpeech,
    meaningVi: record.meaningVi,
    exampleEn: record.exampleEn,
    exampleVi: record.exampleVi,
    memoryTipVi: record.sourcePassageTitle
      ? isFromListening
        ? `Đã lưu từ bài nghe: ${record.sourcePassageTitle}`
        : `Đã lưu từ bài đọc: ${record.sourcePassageTitle}`
      : 'Từ vựng cá nhân đã lưu khi luyện đọc và nghe.',
    level: record.level,
  }
}
