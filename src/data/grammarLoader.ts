import rawGrammarLessons from './grammar.json'
import type { GrammarExercise, GrammarLesson } from '../types/grammar'

export const GRAMMAR_LESSONS: readonly GrammarLesson[] = (
  rawGrammarLessons as GrammarLesson[]
).toSorted((a, b) => a.order - b.order)

export const TOTAL_GRAMMAR_COUNT = GRAMMAR_LESSONS.length

const lessonById = new Map<string, GrammarLesson>()
const lessonIndexById = new Map<string, number>()
const exerciseLookup = new Map<
  string,
  { lesson: GrammarLesson; exercise: GrammarExercise }
>()

GRAMMAR_LESSONS.forEach((lesson, index) => {
  lessonById.set(lesson.id, lesson)
  lessonIndexById.set(lesson.id, index)
  for (const exercise of lesson.exercises) {
    exerciseLookup.set(exercise.id, { lesson, exercise })
  }
})

export function getGrammarLessonById(
  id: string | undefined,
): GrammarLesson | undefined {
  if (!id) return undefined
  return lessonById.get(id)
}

export function getAdjacentGrammarLessons(id: string): {
  prev: GrammarLesson | null
  next: GrammarLesson | null
  index: number
} {
  const index = lessonIndexById.get(id) ?? -1
  if (index === -1) {
    return { prev: null, next: null, index: -1 }
  }
  return {
    prev: index > 0 ? GRAMMAR_LESSONS[index - 1] : null,
    next: index < GRAMMAR_LESSONS.length - 1 ? GRAMMAR_LESSONS[index + 1] : null,
    index,
  }
}

export function getGrammarExerciseById(
  exerciseId: string,
): { lesson: GrammarLesson; exercise: GrammarExercise } | undefined {
  return exerciseLookup.get(exerciseId)
}
