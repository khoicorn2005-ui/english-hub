import type { SpeechRate } from '../types/settings'
import { isSpeechSupported, speakEnglish, stopSpeaking } from './speech'

export interface PlayListeningAudioOptions {
  text: string
  audioUrl?: string
  rate: SpeechRate
  preferredVoiceName?: string
  onStart?: () => void
  onEnd?: () => void
  onError?: () => void
}

export interface ListeningSequenceItem {
  text: string
  audioUrl?: string
}

export interface PlayListeningSequenceOptions {
  items: readonly ListeningSequenceItem[]
  rate: SpeechRate
  preferredVoiceName?: string
  pauseMs?: number
  onStart?: () => void
  onItemChange?: (index: number) => void
  onEnd?: () => void
  onError?: () => void
}

let activeAudioElement: HTMLAudioElement | null = null

export function stopAllListeningAudio(): void {
  if (activeAudioElement) {
    activeAudioElement.pause()
    activeAudioElement.currentTime = 0
    activeAudioElement.onplay = null
    activeAudioElement.onended = null
    activeAudioElement.onerror = null
    activeAudioElement = null
  }
  stopSpeaking()
}

export function canPlayListeningAudio(audioUrl?: string): boolean {
  if (audioUrl && audioUrl.trim().length > 0) return true
  return isSpeechSupported()
}

/**
 * Plays an audio clip, preferring `audioUrl` (MP3/OGG) when provided and falling
 * back smoothly to the browser's en-US speech synthesis voice.
 */
export function playListeningAudio(
  options: PlayListeningAudioOptions,
): () => void {
  stopAllListeningAudio()

  let cancelled = false
  const cleanUrl = options.audioUrl?.trim()

  const speakFallback = () => {
    if (cancelled) return
    if (!isSpeechSupported()) {
      options.onError?.()
      return
    }
    speakEnglish(options.text, {
      rate: options.rate,
      preferredVoiceName: options.preferredVoiceName,
      onStart: () => {
        if (!cancelled) options.onStart?.()
      },
      onEnd: () => {
        if (!cancelled) options.onEnd?.()
      },
      onError: () => {
        if (!cancelled) options.onError?.()
      },
    })
  }

  if (cleanUrl && typeof Audio !== 'undefined') {
    const audio = new Audio(cleanUrl)
    audio.playbackRate = options.rate
    activeAudioElement = audio

    audio.onplay = () => {
      if (!cancelled) options.onStart?.()
    }
    audio.onended = () => {
      if (activeAudioElement === audio) {
        activeAudioElement = null
      }
      if (!cancelled) options.onEnd?.()
    }
    audio.onerror = () => {
      if (activeAudioElement === audio) {
        activeAudioElement = null
      }
      speakFallback()
    }

    const playPromise = audio.play()
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (activeAudioElement === audio) {
          activeAudioElement = null
        }
        speakFallback()
      })
    }
  } else {
    speakFallback()
  }

  return () => {
    cancelled = true
    stopAllListeningAudio()
  }
}

/**
 * Plays a sequence of listening items (e.g., TOEIC Part 1 options A -> B -> C -> D)
 * with a natural short pause between each option, highlighting the active index.
 */
export function playListeningSequence(
  options: PlayListeningSequenceOptions,
): () => void {
  stopAllListeningAudio()

  if (options.items.length === 0) {
    options.onError?.()
    return () => {}
  }

  let cancelled = false
  let timeoutId: number | null = null
  let stopCurrentItem: (() => void) | null = null
  const pauseMs = options.pauseMs ?? 780

  options.onStart?.()

  const playAt = (index: number) => {
    if (cancelled) return
    if (index >= options.items.length) {
      options.onEnd?.()
      return
    }

    const item = options.items[index]
    options.onItemChange?.(index)

    stopCurrentItem = playListeningAudio({
      text: item.text,
      audioUrl: item.audioUrl,
      rate: options.rate,
      preferredVoiceName: options.preferredVoiceName,
      onEnd: () => {
        if (cancelled) return
        if (index + 1 >= options.items.length) {
          options.onEnd?.()
          return
        }
        timeoutId = window.setTimeout(() => {
          playAt(index + 1)
        }, pauseMs)
      },
      onError: () => {
        if (!cancelled) options.onError?.()
      },
    })
  }

  playAt(0)

  return () => {
    cancelled = true
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId)
      timeoutId = null
    }
    stopCurrentItem?.()
    stopCurrentItem = null
    stopAllListeningAudio()
  }
}
