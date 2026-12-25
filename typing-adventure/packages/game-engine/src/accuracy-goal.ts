import { getLessonGroups } from './curriculum'

export const MIN_ACCURACY_DEFAULT = 0
export const ACCURACY_MISS_LIMIT = 3

export function meetsAccuracyGoal(accuracy: number, minAccuracy: number): boolean {
  return minAccuracy <= 0 || accuracy >= minAccuracy
}

export function resolveMinAccuracy(values: readonly number[]): number {
  return Math.max(MIN_ACCURACY_DEFAULT, ...values)
}

export function nextMissStreak(streak: number, passed: boolean): number {
  return passed ? 0 : streak + 1
}

export function shouldSuggestEasier(streak: number): boolean {
  return streak >= ACCURACY_MISS_LIMIT
}

export function easierLessonIndex(index: number): number | null {
  const order = getLessonGroups().flatMap((group) => group.lessons.map((entry) => entry.index))
  const position = order.indexOf(index)
  return position > 0 ? order[position - 1] : null
}
