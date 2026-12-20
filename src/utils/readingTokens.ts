import { getCoreVocabCardByWord } from '../data/vocabLoader'
import type { ReadingGlossaryEntry, ReadingPassage } from '../types/reading'
import type { VocabCard } from '../types/vocab'

export interface GlossaryLookupIndex {
  phraseMatcher: RegExp | null
  termMap: Map<string, ReadingGlossaryEntry>
}

export interface ReadingToken {
  text: string
  interactive: boolean
  glossaryEntry?: ReadingGlossaryEntry
  coreCard?: VocabCard
  spokenText?: string
}

export interface EvidenceSegment {
  text: string
  highlighted: boolean
}

const SINGLE_WORD_REGEX = /[A-Za-z]+(?:['’][A-Za-z]+)*/g

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Builds a fast lookup index for a passage's glossary (multi-word phrases + inflected forms).
 */
export function buildGlossaryIndex(
  glossary: readonly ReadingGlossaryEntry[],
): GlossaryLookupIndex {
  const termMap = new Map<string, ReadingGlossaryEntry>()
  const phraseTerms: string[] = []

  for (const entry of glossary) {
    const allTerms = [entry.word, ...(entry.forms ?? [])]
    for (const rawTerm of allTerms) {
      const normalized = rawTerm.trim().toLowerCase()
      if (!normalized) continue
      if (!termMap.has(normalized)) {
        termMap.set(normalized, entry)
      }
      if (normalized.includes(' ')) {
        phraseTerms.push(normalized)
      }
    }
  }

  let phraseMatcher: RegExp | null = null
  if (phraseTerms.length > 0) {
    // Match longer phrases first so sub-phrases don't shadow longer expressions
    const sortedPhrases = [...new Set(phraseTerms)].toSorted(
      (a, b) => b.length - a.length,
    )
    const pattern = sortedPhrases.map(escapeRegExp).join('|')
    phraseMatcher = new RegExp(`\\b(?:${pattern})\\b`, 'gi')
  }

  return { phraseMatcher, termMap }
}

const passageIndexCache = new WeakMap<ReadingPassage, GlossaryLookupIndex>()

export function getPassageGlossaryIndex(
  passage: ReadingPassage,
): GlossaryLookupIndex {
  const cached = passageIndexCache.get(passage)
  if (cached) return cached
  const built = buildGlossaryIndex(passage.glossary)
  passageIndexCache.set(passage, built)
  return built
}

function tokenizeWordsOnly(
  text: string,
  termMap: Map<string, ReadingGlossaryEntry>,
): ReadingToken[] {
  const tokens: ReadingToken[] = []
  let lastIndex = 0
  SINGLE_WORD_REGEX.lastIndex = 0

  let match = SINGLE_WORD_REGEX.exec(text)
  while (match !== null) {
    const start = match.index
    const matchedText = match[0]
    if (start > lastIndex) {
      tokens.push({
        text: text.slice(lastIndex, start),
        interactive: false,
      })
    }

    const lower = matchedText.toLowerCase()
    const glossaryEntry = termMap.get(lower)
    const coreCard = glossaryEntry
      ? getCoreVocabCardByWord(glossaryEntry.word)
      : getCoreVocabCardByWord(lower)

    tokens.push({
      text: matchedText,
      interactive: true,
      glossaryEntry,
      coreCard,
      spokenText: matchedText,
    })

    lastIndex = start + matchedText.length
    match = SINGLE_WORD_REGEX.exec(text)
  }

  if (lastIndex < text.length) {
    tokens.push({
      text: text.slice(lastIndex),
      interactive: false,
    })
  }

  return tokens
}

/**
 * Splits a text segment into interactive tokens, recognizing multi-word glossary phrases first
 * and single words (including glossary entries, core vocab, and basic words for TTS).
 */
export function tokenizeReadingSegment(
  text: string,
  index: GlossaryLookupIndex,
): ReadingToken[] {
  if (!text) return []
  if (!index.phraseMatcher) {
    return tokenizeWordsOnly(text, index.termMap)
  }

  const tokens: ReadingToken[] = []
  let lastIndex = 0
  index.phraseMatcher.lastIndex = 0

  let match = index.phraseMatcher.exec(text)
  while (match !== null) {
    const start = match.index
    const matchedPhrase = match[0]
    if (start > lastIndex) {
      tokens.push(
        ...tokenizeWordsOnly(text.slice(lastIndex, start), index.termMap),
      )
    }

    const glossaryEntry = index.termMap.get(matchedPhrase.toLowerCase())
    const coreCard = glossaryEntry
      ? getCoreVocabCardByWord(glossaryEntry.word)
      : undefined

    tokens.push({
      text: matchedPhrase,
      interactive: true,
      glossaryEntry,
      coreCard,
      spokenText: matchedPhrase,
    })

    lastIndex = start + matchedPhrase.length
    match = index.phraseMatcher.exec(text)
  }

  if (lastIndex < text.length) {
    tokens.push(...tokenizeWordsOnly(text.slice(lastIndex), index.termMap))
  }

  return tokens
}

/**
 * Splits paragraph text into plain and highlighted segments based on active evidence quotes.
 */
export function splitParagraphByEvidence(
  text: string,
  quotes: readonly string[],
): EvidenceSegment[] {
  if (quotes.length === 0) {
    return [{ text, highlighted: false }]
  }

  const ranges: Array<{ start: number; end: number }> = []
  for (const quote of quotes) {
    if (!quote) continue
    const idx = text.indexOf(quote)
    if (idx !== -1) {
      ranges.push({ start: idx, end: idx + quote.length })
    }
  }

  if (ranges.length === 0) {
    return [{ text, highlighted: false }]
  }

  ranges.sort((a, b) => a.start - b.start)
  const merged: Array<{ start: number; end: number }> = [ranges[0]]
  for (let i = 1; i < ranges.length; i += 1) {
    const prev = merged[merged.length - 1]
    const curr = ranges[i]
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end)
    } else {
      merged.push(curr)
    }
  }

  const segments: EvidenceSegment[] = []
  let cursor = 0
  for (const range of merged) {
    if (range.start > cursor) {
      segments.push({
        text: text.slice(cursor, range.start),
        highlighted: false,
      })
    }
    segments.push({
      text: text.slice(range.start, range.end),
      highlighted: true,
    })
    cursor = range.end
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), highlighted: false })
  }

  return segments
}
