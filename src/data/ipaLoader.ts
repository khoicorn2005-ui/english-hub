import rawIpaSounds from './ipa.json'
import type { IpaCategory, IpaSound } from '../types/ipa'

export const IPA_SOUNDS: readonly IpaSound[] = rawIpaSounds as IpaSound[]

export const TOTAL_IPA_COUNT = IPA_SOUNDS.length

const ipaById = new Map<string, IpaSound>()
const ipaIndexById = new Map<string, number>()

IPA_SOUNDS.forEach((sound, index) => {
  ipaById.set(sound.id, sound)
  ipaIndexById.set(sound.id, index)
})

export function getIpaSoundById(id: string | undefined): IpaSound | undefined {
  if (!id) return undefined
  return ipaById.get(id)
}

export function getIpaSoundIndex(id: string): number {
  return ipaIndexById.get(id) ?? -1
}

export function getAdjacentIpaSounds(id: string): {
  prev: IpaSound | null
  next: IpaSound | null
  index: number
} {
  const index = getIpaSoundIndex(id)
  if (index === -1) {
    return { prev: null, next: null, index: -1 }
  }
  return {
    prev: index > 0 ? IPA_SOUNDS[index - 1] : null,
    next: index < IPA_SOUNDS.length - 1 ? IPA_SOUNDS[index + 1] : null,
    index,
  }
}

export const IPA_GROUPS: ReadonlyArray<{
  category: IpaCategory
  titleVi: string
  subtitleVi: string
  sounds: IpaSound[]
}> = [
  {
    category: 'monophthong',
    titleVi: 'Nguyên âm đơn',
    subtitleVi: '12 âm giữ nguyên khẩu hình từ đầu đến cuối khi phát âm.',
    sounds: IPA_SOUNDS.filter((s) => s.category === 'monophthong'),
  },
  {
    category: 'diphthong',
    titleVi: 'Nguyên âm đôi',
    subtitleVi: '8 âm trượt mượt từ khẩu hình nguyên âm thứ nhất sang nguyên âm thứ hai.',
    sounds: IPA_SOUNDS.filter((s) => s.category === 'diphthong'),
  },
  {
    category: 'consonant',
    titleVi: 'Phụ âm',
    subtitleVi:
      '24 âm chia rõ Vô thanh (không rung cổ họng) và Hữu thanh (rung cổ họng).',
    sounds: IPA_SOUNDS.filter((s) => s.category === 'consonant'),
  },
]
