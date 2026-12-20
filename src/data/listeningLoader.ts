import rawExercises from './listening.json'
import type {
  DictationExercise,
  ListeningExercise,
  ListeningMode,
  PictureExercise,
} from '../types/listening'

export const LISTENING_EXERCISES: readonly ListeningExercise[] = (
  rawExercises as ListeningExercise[]
).toSorted((a, b) => a.order - b.order)

export const DICTATION_EXERCISES: readonly DictationExercise[] =
  LISTENING_EXERCISES.filter(
    (item): item is DictationExercise => item.mode === 'dictation',
  )

export const PICTURE_EXERCISES: readonly PictureExercise[] =
  LISTENING_EXERCISES.filter(
    (item): item is PictureExercise => item.mode === 'picture',
  )

export const TOTAL_LISTENING_COUNT = LISTENING_EXERCISES.length

const exerciseById = new Map<string, ListeningExercise>()
for (const exercise of LISTENING_EXERCISES) {
  exerciseById.set(exercise.id, exercise)
}

export function getListeningExerciseById(
  id: string | undefined,
): ListeningExercise | undefined {
  if (!id) return undefined
  return exerciseById.get(id)
}

export function getListeningModeLabel(mode: ListeningMode): string {
  return mode === 'dictation' ? 'Nghe chép chính tả' : 'Nghe mô tả tranh'
}
