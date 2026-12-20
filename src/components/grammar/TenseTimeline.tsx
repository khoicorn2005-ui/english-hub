import type { GrammarTimelineType } from '../../types/grammar'

interface TenseTimelineProps {
  type: GrammarTimelineType
  captionVi?: string
}

const PRESENT_SIMPLE_REPEATS = [84, 146, 208, 352, 414, 476] as const

export function TenseTimeline({ type, captionVi }: TenseTimelineProps) {
  if (type !== 'present-simple') {
    return null
  }

  return (
    <figure className="rounded-2xl border border-line bg-page p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-accent">
          Trục thời gian trực quan
        </span>
        <span className="text-xs font-medium text-ink-muted">
          Lặp lại đều đặn · Sự thật luôn đúng
        </span>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox="0 0 560 120"
          role="img"
          aria-label="Trục thời gian Thì Hiện tại đơn: các dấu chấm lặp lại đều từ Quá khứ qua Hiện tại đến Tương lai"
          className="h-auto w-full"
        >
          {/* Main horizontal timeline */}
          <line
            x1="36"
            y1="56"
            x2="520"
            y2="56"
            stroke="var(--border-subtle)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Arrow head pointing to Future */}
          <path
            d="M512 49 L524 56 L512 63"
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Highlighted active span showing habitual repetition */}
          <line
            x1="84"
            y1="56"
            x2="476"
            y2="56"
            stroke="var(--accent-primary)"
            strokeWidth="3"
            strokeDasharray="6 6"
            opacity="0.65"
          />

          {/* Present vertical reference */}
          <line
            x1="280"
            y1="26"
            x2="280"
            y2="86"
            stroke="var(--accent-primary)"
            strokeWidth="2"
            strokeDasharray="4 4"
            opacity="0.7"
          />

          {/* Repeating habit dots (Past & Future) */}
          {PRESENT_SIMPLE_REPEATS.map((cx) => (
            <circle
              key={cx}
              cx={cx}
              cy="56"
              r="7"
              fill="var(--bg-card)"
              stroke="var(--accent-primary)"
              strokeWidth="2.5"
            />
          ))}

          {/* Present anchor dot */}
          <circle
            cx="280"
            cy="56"
            r="11"
            fill="var(--accent-soft)"
            stroke="var(--accent-primary)"
            strokeWidth="3"
          />
          <circle cx="280" cy="56" r="4.5" fill="var(--accent-primary)" />

          {/* Top badge for NOW */}
          <text
            x="280"
            y="18"
            textAnchor="middle"
            fill="var(--accent-primary)"
            fontSize="12"
            fontWeight="700"
          >
            HIỆN TẠI (NOW)
          </text>

          {/* Axis labels */}
          <text
            x="56"
            y="102"
            textAnchor="start"
            fill="var(--text-secondary)"
            fontSize="13"
            fontWeight="600"
          >
            Quá khứ
          </text>
          <text
            x="280"
            y="102"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="13"
            fontWeight="700"
          >
            Hiện tại
          </text>
          <text
            x="504"
            y="102"
            textAnchor="end"
            fill="var(--text-secondary)"
            fontSize="13"
            fontWeight="600"
          >
            Tương lai
          </text>
        </svg>
      </div>

      {captionVi ? (
        <figcaption className="text-sm leading-relaxed text-ink-muted">
          {captionVi}
        </figcaption>
      ) : null}
    </figure>
  )
}
