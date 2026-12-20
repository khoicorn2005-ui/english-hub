export interface WordComparisonToken {
  id: string
  status: 'correct' | 'wrong' | 'missing' | 'extra'
  expected?: string
  typed?: string
}

export interface DictationCheckResult {
  tokens: WordComparisonToken[]
  correctCount: number
  totalExpected: number
  accuracy: number
  isExact: boolean
}

const EDGE_PUNCTUATION_RE = /^[^a-z0-9]+|[^a-z0-9]+$/gi

export function normalizeDictationWord(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(EDGE_PUNCTUATION_RE, '')
}

export function extractDisplayWords(sentence: string): string[] {
  return sentence
    .trim()
    .split(/\s+/)
    .map((word) => word.trim())
    .filter((word) => normalizeDictationWord(word).length > 0)
}

export function countSentenceWords(sentence: string): number {
  return extractDisplayWords(sentence).length
}

/**
 * Compares the learner's typed dictation sentence against the target sentence
 * word-by-word using LCS alignment so one missed word doesn't cascade errors
 * across the rest of the sentence.
 */
export function compareDictationSentence(
  targetSentence: string,
  userInput: string,
): DictationCheckResult {
  const expectedRaw = extractDisplayWords(targetSentence)
  const typedRaw = extractDisplayWords(userInput)

  const expectedNorm = expectedRaw.map(normalizeDictationWord)
  const typedNorm = typedRaw.map(normalizeDictationWord)

  const m = expectedNorm.length
  const n = typedNorm.length

  // Build LCS DP table
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array<number>(n + 1).fill(0),
  )

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (expectedNorm[i] === typedNorm[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1])
      }
    }
  }

  type RawOp =
    | { type: 'match'; expIdx: number; typIdx: number }
    | { type: 'miss'; expIdx: number }
    | { type: 'extra'; typIdx: number }

  const ops: RawOp[] = []
  let i = 0
  let j = 0

  while (i < m && j < n) {
    if (expectedNorm[i] === typedNorm[j]) {
      ops.push({ type: 'match', expIdx: i, typIdx: j })
      i += 1
      j += 1
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: 'miss', expIdx: i })
      i += 1
    } else {
      ops.push({ type: 'extra', typIdx: j })
      j += 1
    }
  }
  while (i < m) {
    ops.push({ type: 'miss', expIdx: i })
    i += 1
  }
  while (j < n) {
    ops.push({ type: 'extra', typIdx: j })
    j += 1
  }

  // Pair adjacent miss + extra runs into clean "wrong" substitutions
  const tokens: WordComparisonToken[] = []
  let correctCount = 0
  let extraCount = 0
  let opIdx = 0

  while (opIdx < ops.length) {
    const current = ops[opIdx]
    if (current.type === 'match') {
      correctCount += 1
      tokens.push({
        id: `tok-${tokens.length}`,
        status: 'correct',
        expected: expectedRaw[current.expIdx],
        typed: typedRaw[current.typIdx],
      })
      opIdx += 1
      continue
    }

    // Collect contiguous mismatch run (misses & extras)
    const misses: number[] = []
    const extras: number[] = []
    while (opIdx < ops.length && ops[opIdx].type !== 'match') {
      const op = ops[opIdx]
      if (op.type === 'miss') misses.push(op.expIdx)
      else if (op.type === 'extra') extras.push(op.typIdx)
      opIdx += 1
    }

    const pairCount = Math.min(misses.length, extras.length)
    for (let k = 0; k < pairCount; k += 1) {
      tokens.push({
        id: `tok-${tokens.length}`,
        status: 'wrong',
        expected: expectedRaw[misses[k]],
        typed: typedRaw[extras[k]],
      })
    }
    for (let k = pairCount; k < misses.length; k += 1) {
      tokens.push({
        id: `tok-${tokens.length}`,
        status: 'missing',
        expected: expectedRaw[misses[k]],
      })
    }
    for (let k = pairCount; k < extras.length; k += 1) {
      extraCount += 1
      tokens.push({
        id: `tok-${tokens.length}`,
        status: 'extra',
        typed: typedRaw[extras[k]],
      })
    }
  }

  const accuracy = m > 0 ? Math.round((correctCount / m) * 100) : 0
  const isExact = correctCount === m && extraCount === 0

  return {
    tokens,
    correctCount,
    totalExpected: m,
    accuracy,
    isExact,
  }
}

/**
 * Returns the index of the next target word that hasn't been revealed yet
 * and hasn't already been accurately typed in position by the learner.
 */
export function findNextHintWordIndex(
  targetSentence: string,
  userInput: string,
  alreadyRevealedIndices: ReadonlySet<number>,
): number | null {
  const expected = extractDisplayWords(targetSentence)
  const typed = extractDisplayWords(userInput).map(normalizeDictationWord)

  for (let idx = 0; idx < expected.length; idx += 1) {
    if (alreadyRevealedIndices.has(idx)) continue
    const expectedNorm = normalizeDictationWord(expected[idx])
    if (typed[idx] !== expectedNorm) {
      return idx
    }
  }

  // Fallback: reveal any remaining unrevealed word
  for (let idx = 0; idx < expected.length; idx += 1) {
    if (!alreadyRevealedIndices.has(idx)) return idx
  }

  return null
}
