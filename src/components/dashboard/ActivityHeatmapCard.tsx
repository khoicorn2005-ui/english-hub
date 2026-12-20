import { Flame } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { DailyActivityRecord } from '../../types/activity'
import {
  build12WeekHeatmap,
  buildActivityMap,
  calculateStreakSummary,
  formatActivityDateVi,
  type HeatmapCell,
  type HeatLevel,
} from '../../utils/activity'

const HEAT_LEVEL_CLASS: Record<HeatLevel, string> = {
  0: 'bg-heat-0',
  1: 'bg-heat-1',
  2: 'bg-heat-2',
  3: 'bg-heat-3',
  4: 'bg-heat-4',
}

const WEEKDAY_LABELS = ['T2', '', 'T4', '', 'T6', '', 'CN'] as const

const LEGEND_LEVELS: readonly HeatLevel[] = [0, 1, 2, 3, 4]

interface ActivityHeatmapCardProps {
  records: readonly DailyActivityRecord[]
}

export function ActivityHeatmapCard({ records }: ActivityHeatmapCardProps) {
  const { weeks, summary, todayCell } = useMemo(() => {
    const map = buildActivityMap(records)
    const builtWeeks = build12WeekHeatmap(map)
    const streakSummary = calculateStreakSummary(map, builtWeeks)

    let foundToday: HeatmapCell | null = null
    for (const week of builtWeeks) {
      for (const cell of week.cells) {
        if (cell.isToday) {
          foundToday = cell
          break
        }
      }
      if (foundToday) break
    }

    return {
      weeks: builtWeeks,
      summary: streakSummary,
      todayCell: foundToday,
    }
  }, [records])

  const [inspectedDate, setInspectedDate] = useState<string | null>(null)

  const inspectedCell = useMemo(() => {
    if (!inspectedDate) return todayCell
    for (const week of weeks) {
      for (const cell of week.cells) {
        if (cell.date === inspectedDate) return cell
      }
    }
    return todayCell
  }, [inspectedDate, weeks, todayCell])

  const encouragementText = summary.studiedToday
    ? `Hôm nay bạn đã ghi nhận ${summary.todayCount} hoạt động — giữ nhịp rất tốt!`
    : summary.currentStreak > 0
      ? `Chuỗi ${summary.currentStreak} ngày đang chờ bạn nối tiếp hôm nay chỉ với 1 hoạt động nhỏ.`
      : 'Hôm nay chưa có hoạt động nào. Mở 1 thẻ từ, 1 âm IPA hoặc 1 bài nghe/đọc để bắt đầu nhé!'

  return (
    <section
      aria-labelledby="activity-heatmap-heading"
      className="rounded-2xl border border-line bg-card p-5 sm:p-6 space-y-5"
    >
      {/* Top Row: Streak + Gentle Encouragement */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <span
            className={[
              'mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
              summary.currentStreak > 0 && summary.studiedToday
                ? 'bg-accent-soft text-accent'
                : 'bg-subtle text-ink-muted',
            ].join(' ')}
          >
            <Flame className="h-5 w-5" aria-hidden="true" />
          </span>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="activity-heatmap-heading"
                className="text-base font-semibold text-ink"
              >
                Nhịp học hằng ngày
              </h2>
              <span
                className={[
                  'rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums',
                  summary.currentStreak > 0
                    ? 'bg-accent-soft text-accent'
                    : 'bg-subtle text-ink-muted',
                ].join(' ')}
              >
                {summary.currentStreak} ngày liên tiếp
              </span>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              {encouragementText}
            </p>
          </div>
        </div>

        {/* Selected / Hovered Day Readout */}
        {inspectedCell ? (
          <div
            role="status"
            aria-live="polite"
            className="shrink-0 self-start rounded-xl border border-line bg-page px-3 py-2 text-xs text-ink-muted tabular-nums"
          >
            <span className="font-semibold text-ink">
              {inspectedCell.isToday
                ? `Hôm nay (${formatActivityDateVi(inspectedCell.date)})`
                : formatActivityDateVi(inspectedCell.date)}
            </span>
            <span className="mx-1.5 opacity-50">·</span>
            <span
              className={
                inspectedCell.count > 0
                  ? 'font-semibold text-accent'
                  : 'text-ink-muted'
              }
            >
              {inspectedCell.count > 0
                ? `${inspectedCell.count} hoạt động`
                : 'Chưa có hoạt động'}
            </span>
          </div>
        ) : null}
      </div>

      {/* Horizontally Scrollable 12-Week Grid */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex min-w-full flex-col gap-1.5">
          {/* Month labels row */}
          <div className="flex items-center gap-1.5 pl-7">
            {weeks.map((week) => (
              <div
                key={`month-${week.weekKey}`}
                className="w-[18px] shrink-0 text-[11px] font-medium text-ink-muted sm:w-5"
              >
                {week.monthLabel ? (
                  <span className="whitespace-nowrap">{week.monthLabel}</span>
                ) : null}
              </div>
            ))}
          </div>

          {/* Weekday labels + 12 week columns */}
          <div className="flex items-start gap-1.5">
            <div
              aria-hidden="true"
              className="flex w-5 shrink-0 flex-col gap-1.5 pt-0.5 text-[11px] font-medium text-ink-muted"
            >
              {WEEKDAY_LABELS.map((label, idx) => (
                <span
                  key={`wd-${idx}`}
                  className="flex h-[18px] items-center leading-none sm:h-5"
                >
                  {label}
                </span>
              ))}
            </div>

            <div
              role="group"
              aria-label="Biểu đồ hoạt động 12 tuần gần nhất"
              className="flex items-start gap-1.5"
            >
              {weeks.map((week) => (
                <div
                  key={week.weekKey}
                  className="flex shrink-0 flex-col gap-1.5"
                >
                  {week.cells.map((cell) => {
                    if (cell.isFuture) {
                      return (
                        <span
                          key={cell.date}
                          aria-hidden="true"
                          className="h-[18px] w-[18px] rounded-[4px] border border-dashed border-line/50 opacity-35 sm:h-5 sm:w-5"
                        />
                      )
                    }

                    const isInspected = inspectedCell?.date === cell.date
                    const dayLabel = `${formatActivityDateVi(cell.date)}: ${
                      cell.count > 0
                        ? `${cell.count} hoạt động học`
                        : 'chưa có hoạt động'
                    }`

                    return (
                      <button
                        key={cell.date}
                        type="button"
                        aria-label={dayLabel}
                        aria-pressed={isInspected}
                        title={dayLabel}
                        onMouseEnter={() => setInspectedDate(cell.date)}
                        onFocus={() => setInspectedDate(cell.date)}
                        onClick={() => setInspectedDate(cell.date)}
                        className={[
                          'h-[18px] w-[18px] rounded-[4px] transition-opacity duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-card sm:h-5 sm:w-5',
                          HEAT_LEVEL_CLASS[cell.level],
                          isInspected
                            ? 'ring-2 ring-accent ring-offset-1 ring-offset-card'
                            : cell.isToday
                              ? 'ring-1 ring-accent/70 ring-offset-1 ring-offset-card'
                              : 'hover:opacity-85',
                        ].join(' ')}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Footer: 12-week summary + Color Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5 text-xs text-ink-muted">
        <span className="tabular-nums">
          12 tuần gần nhất: {summary.activeDaysInWindow} ngày có học ·{' '}
          {summary.totalActivitiesInWindow} hoạt động
        </span>

        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span>Ít</span>
          {LEGEND_LEVELS.map((level) => (
            <span
              key={level}
              className={[
                'inline-block h-3.5 w-3.5 rounded-[3px]',
                HEAT_LEVEL_CLASS[level],
              ].join(' ')}
            />
          ))}
          <span>Nhiều</span>
        </div>
      </div>
    </section>
  )
}
