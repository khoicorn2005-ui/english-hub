import type { SpeechRate } from '../types/settings'

const PREFERRED_EN_US_PATTERNS = [
  /google us english/i,
  /microsoft aria/i,
  /microsoft jenny/i,
  /microsoft guy/i,
  /samantha/i,
  /microsoft zira/i,
  /microsoft david/i,
]

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function getEnglishVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return []
  const voices = window.speechSynthesis.getVoices()
  const english = voices.filter((voice) =>
    voice.lang.toLowerCase().startsWith('en'),
  )
  return english.toSorted((a, b) => {
    const aIsUs = a.lang.toLowerCase() === 'en-us' ? 0 : 1
    const bIsUs = b.lang.toLowerCase() === 'en-us' ? 0 : 1
    if (aIsUs !== bIsUs) return aIsUs - bIsUs
    return a.name.localeCompare(b.name)
  })
}

export function selectPreferredUsVoice(
  preferredVoiceName?: string,
): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null
  const voices = window.speechSynthesis.getVoices()
  if (voices.length === 0) return null

  if (preferredVoiceName) {
    const exact = voices.find((v) => v.name === preferredVoiceName)
    if (exact) return exact
  }

  const enUsVoices = voices.filter((v) => v.lang.toLowerCase() === 'en-us')

  for (const pattern of PREFERRED_EN_US_PATTERNS) {
    const matched = enUsVoices.find((v) => pattern.test(v.name))
    if (matched) return matched
  }

  if (enUsVoices.length > 0) {
    return enUsVoices[0]
  }

  const anyEnglish = voices.find((v) => v.lang.toLowerCase().startsWith('en'))
  return anyEnglish ?? null
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return
  window.speechSynthesis.cancel()
}

export interface SpeakOptions {
  rate: SpeechRate
  preferredVoiceName?: string
  onStart?: () => void
  onEnd?: () => void
  onError?: () => void
  onIndexChange?: (index: number) => void
}

export function speakEnglish(text: string, options: SpeakOptions): boolean {
  if (!isSpeechSupported() || !text.trim()) {
    options.onError?.()
    return false
  }

  const synth = window.speechSynthesis
  synth.cancel()

  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'en-US'
  utterance.rate = options.rate
  utterance.pitch = 1.0

  const voice = selectPreferredUsVoice(options.preferredVoiceName)
  if (voice) {
    utterance.voice = voice
    utterance.lang = voice.lang || 'en-US'
  }

  utterance.onstart = () => options.onStart?.()
  utterance.onend = () => options.onEnd?.()
  utterance.onerror = () => options.onError?.()

  synth.speak(utterance)
  return true
}

export function speakSequence(
  words: string[],
  options: SpeakOptions,
): () => void {
  if (!isSpeechSupported() || words.length === 0) {
    options.onError?.()
    return () => {}
  }

  let cancelled = false
  let timeoutId: number | null = null

  const synth = window.speechSynthesis
  synth.cancel()
  options.onStart?.()

  const playAt = (index: number) => {
    if (cancelled) return
    if (index >= words.length) {
      options.onEnd?.()
      return
    }

    options.onIndexChange?.(index)
    const utterance = new SpeechSynthesisUtterance(words[index])
    utterance.lang = 'en-US'
    utterance.rate = options.rate
    utterance.pitch = 1.0

    const voice = selectPreferredUsVoice(options.preferredVoiceName)
    if (voice) {
      utterance.voice = voice
      utterance.lang = voice.lang || 'en-US'
    }

    utterance.onend = () => {
      if (cancelled) return
      timeoutId = window.setTimeout(() => playAt(index + 1), 360)
    }
    utterance.onerror = () => {
      if (!cancelled) options.onError?.()
    }

    synth.speak(utterance)
  }

  playAt(0)

  return () => {
    cancelled = true
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId)
    }
    synth.cancel()
  }
}
