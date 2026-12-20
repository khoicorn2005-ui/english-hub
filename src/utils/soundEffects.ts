const SFX_STORAGE_KEY = 'english-hub:sfx:v1'

let sharedAudioContext: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!Ctor) return null
  if (!sharedAudioContext) {
    sharedAudioContext = new Ctor()
  }
  if (sharedAudioContext.state === 'suspended') {
    void sharedAudioContext.resume().catch(() => {
      // Ignore autoplay policy rejections
    })
  }
  return sharedAudioContext
}

export function getSavedSfxPreference(): boolean {
  try {
    const raw = localStorage.getItem(SFX_STORAGE_KEY)
    if (raw === 'off') return false
  } catch {
    // Ignore storage access errors
  }
  return true
}

export function saveSfxPreference(enabled: boolean): void {
  try {
    localStorage.setItem(SFX_STORAGE_KEY, enabled ? 'on' : 'off')
  } catch {
    // Ignore storage access errors
  }
}

function playTone(
  ctx: AudioContext,
  frequency: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number,
): void {
  const now = ctx.currentTime + startOffsetSec
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(frequency, now)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + durationSec + 0.02)
}

/**
 * Plays a soft, calm bell chime ("ting") using Web Audio API when a pair matches.
 */
export function playMatchChime(): void {
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    playTone(ctx, 659.25, 0, 0.24, 0.075)
    playTone(ctx, 987.77, 0.055, 0.28, 0.065)
  } catch {
    // Fail silently if audio hardware is unavailable
  }
}

/**
 * Plays a soft 3-note rising chime when completing a 6-pair round.
 */
export function playRoundCompleteChime(): void {
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    playTone(ctx, 523.25, 0, 0.26, 0.07)
    playTone(ctx, 659.25, 0.09, 0.28, 0.07)
    playTone(ctx, 783.99, 0.18, 0.36, 0.08)
  } catch {
    // Fail silently
  }
}
