import type { DailyActivityRecord } from '../types/activity'

export type HeatLevel = 0 | 1 | 2 | 3 | 4

export interface HeatmapCell {
  date: string
  count: number
  level: HeatLevel
  isToday: boolean
  isFuture: boolean
}

export interface HeatmapWeekColumn {
  weekKey: string
  monthLabel?: string
  cells: HeatmapCell[]
}

export interface StreakSummary {
  currentStreak: number
  studiedToday: boolean
  todayCount: number
  activeDaysInWindow: number
  totalActivitiesInWindow: number
}

const SHORT_MONTH_LABELS = [
  'Th1',
  'Th2',
  'Th3',
  'Th4',
  'Th5',
  'Th6',
  'Th7',
  'Th8',
  'Th9',
  'Th10',
  'Th11',
  'Th12',
] as const

const FULL_DATE_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseLocalDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  return new Date(year, month, day, 12, 0, 0, 0)
}

export function formatActivityDateVi(dateKey: string): string {
  const parsed = parseLocalDateKey(dateKey)
  if (!parsed) return dateKey
  return FULL_DATE_FORMATTER.format(parsed)
}

export function getHeatLevel(count: number): HeatLevel {
  if (count <= 0) return 0
  if (count <= 2) return 1
  if (count <= 5) return 2
  if (count <= 10) return 3
  return 4
}

export function buildActivityMap(
  records: readonly DailyActivityRecord[],
): Map<string, number> {
  const map = new Map<string, number>()
  for (const record of records) {
    if (record.count > 0) {
      map.set(record.date, record.count)
    }
  }
  return map
}

function addLocalDays(base: Date, offsetDays: number): Date {
  return new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + offsetDays,
    12,
    0,
    0,
    0,
  )
}

/**
 * Builds a 12-week Monday-to-Sunday activity heatmap grid ending on the current week.
 */
export function build12WeekHeatmap(
  activityMap: Map<string, number>,
  now: Date = new Date(),
): HeatmapWeekColumn[] {
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    12,
    0,
    0,
    0,
  )
  const todayKey = getLocalDateKey(today)

  // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const mondayOffset = (today.getDay() + 6) % 7
  const currentWeekMonday = addLocalDays(today, -mondayOffset)
  const firstWeekMonday = addLocalDays(currentWeekMonday, -11 * 7)

  const weeks: HeatmapWeekColumn[] = []
  let lastLabeledMonth = -1

  for (let weekIdx = 0; weekIdx < 12; weekIdx += 1) {
    const weekStart = addLocalDays(firstWeekMonday, weekIdx * 7)
    const cells: HeatmapCell[] = []
    let monthLabel: string | undefined

    for (let dayIdx = 0; dayIdx < 7; dayIdx += 1) {
      const cellDate = addLocalDays(weekStart, dayIdx)
      const dateKey = getLocalDateKey(cellDate)
      const isFuture = cellDate.getTime() > today.getTime()
      const count = isFuture ? 0 : (activityMap.get(dateKey) ?? 0)

      if (
        monthLabel === undefined &&
        (cellDate.getDate() === 1 || (weekIdx === 0 && dayIdx === 0))
      ) {
        const m = cellDate.getMonth()
        if (m !== lastLabeledMonth) {
          monthLabel = SHORT_MONTH_LABELS[m]
          lastLabeledMonth = m
        }
      }

      cells.push({
        date: dateKey,
        count,
        level: getHeatLevel(count),
        isToday: dateKey === todayKey,
        isFuture,
      })
    }

    weeks.push({
      weekKey: getLocalDateKey(weekStart),
      monthLabel,
      cells,
    })
  }

  return weeks
}

export function calculateStreakSummary(
  activityMap: Map<string, number>,
  weeks: readonly HeatmapWeekColumn[],
  now: Date = new Date(),
): StreakSummary {
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    12,
    0,
    0,
    0,
  )
  const todayKey = getLocalDateKey(today)
  const todayCount = activityMap.get(todayKey) ?? 0
  const studiedToday = todayCount > 0

  let currentStreak = 0
  let cursor = studiedToday ? today : addLocalDays(today, -1)

  while (true) {
    const key = getLocalDateKey(cursor)
    const count = activityMap.get(key) ?? 0
    if (count > 0) {
      currentStreak += 1
      cursor = addLocalDays(cursor, -1)
    } else {
      break
    }
  }

  let activeDaysInWindow = 0
  let totalActivitiesInWindow = 0
  for (const week of weeks) {
    for (const cell of week.cells) {
      if (!cell.isFuture && cell.count > 0) {
        activeDaysInWindow += 1
        totalActivitiesInWindow += cell.count
      }
    }
  }

  return {
    currentStreak,
    studiedToday,
    todayCount,
    activeDaysInWindow,
    totalActivitiesInWindow,
  }
}
