import { useEffect, useState } from 'react'
import { getEnglishVoices, isSpeechSupported } from '../utils/speech'

export function useSpeechVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() =>
    getEnglishVoices(),
  )

  useEffect(() => {
    if (!isSpeechSupported()) return

    const refresh = () => {
      setVoices(getEnglishVoices())
    }

    refresh()
    window.speechSynthesis.addEventListener('voiceschanged', refresh)
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', refresh)
    }
  }, [])

  return voices
}
