import type { GrammarTimelineType } from '../../types/grammar'

interface TenseTimelineProps {
  type: GrammarTimelineType
  captionVi?: string
}

interface TimelineMeta {
  badgeVi: string
  ariaLabel: string
}

const TIMELINE_META: Record<GrammarTimelineType, TimelineMeta> = {
  'present-simple': {
    badgeVi: 'Lặp lại đều đặn · Sự thật luôn đúng',
    ariaLabel:
      'Trục thời gian Thì Hiện tại đơn: các dấu chấm lặp lại đều từ Quá khứ qua Hiện tại đến Tương lai',
  },
  'present-continuous': {
    badgeVi: 'Đang diễn ra quanh thời điểm nói',
    ariaLabel:
      'Trục thời gian Thì Hiện tại tiếp diễn: dải sóng hành động đang tiếp diễn xung quanh mốc Hiện tại',
  },
  'past-simple': {
    badgeVi: 'Đã xảy ra & chấm dứt hẳn trong quá khứ',
    ariaLabel:
      'Trục thời gian Thì Quá khứ đơn: một mốc hành động đã hoàn tất tách rời ở phía Quá khứ',
  },
  'present-perfect': {
    badgeVi: 'Bắt đầu trong quá khứ → kéo tới hiện tại',
    ariaLabel:
      'Trục thời gian Thì Hiện tại hoàn thành: mũi tên nối từ một điểm trong Quá khứ kéo thẳng tới mốc Hiện tại',
  },
  'future-simple': {
    badgeVi: 'Quyết định lúc nói · Lời hứa · Dự đoán',
    ariaLabel:
      'Trục thời gian Thì Tương lai đơn: mũi tên nét đứt phóng từ mốc Hiện tại sang một điểm ở Tương lai',
  },
  'be-going-to': {
    badgeVi: 'Đã dự định từ trước · Có dấu hiệu rõ ràng',
    ariaLabel:
      'Trục thời gian Thì Tương lai gần: đường liền nét từ kế hoạch trước Hiện tại đi qua Hiện tại tới mốc Tương lai gần',
  },
}

const PRESENT_SIMPLE_REPEATS = [84, 146, 208, 352, 414, 476] as const

function renderTimelineOverlay(type: GrammarTimelineType) {
  switch (type) {
    case 'present-simple':
      return (
        <>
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
        </>
      )

    case 'present-continuous':
      return (
        <>
          {/* Soft ongoing window straddling NOW */}
          <rect
            x="208"
            y="41"
            width="144"
            height="30"
            rx="15"
            fill="var(--accent-soft)"
            stroke="var(--accent-primary)"
            strokeWidth="2"
            strokeDasharray="5 4"
          />

          {/* Continuous wave representing action in progress */}
          <path
            d="M 222 56 Q 236 45 251 56 T 280 56 T 309 56 T 338 56"
            fill="none"
            stroke="var(--accent-primary)"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Active NOW dot */}
          <circle
            cx="280"
            cy="56"
            r="8.5"
            fill="var(--bg-card)"
            stroke="var(--accent-primary)"
            strokeWidth="3"
          />
          <circle cx="280" cy="56" r="4" fill="var(--accent-primary)" />
        </>
      )

    case 'past-simple':
      return (
        <>
          {/* Neutral NOW reference marker */}
          <circle
            cx="280"
            cy="56"
            r="5"
            fill="var(--bg-card)"
            stroke="var(--border-subtle)"
            strokeWidth="2.5"
          />

          {/* Completed past point, clearly separated from NOW */}
          <text
            x="152"
            y="34"
            textAnchor="middle"
            fill="var(--accent-primary)"
            fontSize="11"
            fontWeight="700"
          >
            ĐÃ XONG
          </text>
          <circle cx="152" cy="56" r="16" fill="var(--accent-soft)" />
          <circle
            cx="152"
            cy="56"
            r="10"
            fill="var(--bg-card)"
            stroke="var(--accent-primary)"
            strokeWidth="3"
          />
          <circle cx="152" cy="56" r="4.5" fill="var(--accent-primary)" />
        </>
      )

    case 'present-perfect':
      return (
        <>
          {/* Soft bridge band from Past start up to NOW */}
          <rect
            x="136"
            y="47"
            width="144"
            height="18"
            rx="9"
            fill="var(--accent-soft)"
          />

          {/* Solid connecting line with arrowhead reaching NOW */}
          <line
            x1="144"
            y1="56"
            x2="265"
            y2="56"
            stroke="var(--accent-primary)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M 258 49 L 268 56 L 258 63"
            fill="none"
            stroke="var(--accent-primary)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Past starting point */}
          <text
            x="136"
            y="36"
            textAnchor="middle"
            fill="var(--accent-primary)"
            fontSize="11"
            fontWeight="700"
          >
            BẮT ĐẦU
          </text>
          <circle
            cx="136"
            cy="56"
            r="8"
            fill="var(--bg-card)"
            stroke="var(--accent-primary)"
            strokeWidth="3"
          />

          {/* NOW result / continuation anchor */}
          <circle
            cx="280"
            cy="56"
            r="11"
            fill="var(--accent-soft)"
            stroke="var(--accent-primary)"
            strokeWidth="3"
          />
          <circle cx="280" cy="56" r="4.5" fill="var(--accent-primary)" />
        </>
      )

    case 'future-simple':
      return (
        <>
          {/* Spontaneous decision origin at NOW */}
          <circle
            cx="280"
            cy="56"
            r="7"
            fill="var(--bg-card)"
            stroke="var(--accent-primary)"
            strokeWidth="2.5"
          />
          <circle cx="280" cy="56" r="3" fill="var(--accent-primary)" />

          {/* Dashed arc projecting from NOW into the Future */}
          <path
            d="M 288 51 Q 350 26 408 48"
            fill="none"
            stroke="var(--accent-primary)"
            strokeWidth="2.5"
            strokeDasharray="5 4"
            strokeLinecap="round"
          />
          <path
            d="M 401 41 L 410 49 L 399 52"
            fill="none"
            stroke="var(--accent-primary)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Future target point */}
          <text
            x="420"
            y="34"
            textAnchor="middle"
            fill="var(--accent-primary)"
            fontSize="11"
            fontWeight="700"
          >
            WILL + V
          </text>
          <circle
            cx="420"
            cy="56"
            r="11"
            fill="var(--accent-soft)"
            stroke="var(--accent-primary)"
            strokeWidth="3"
          />
          <circle cx="420" cy="56" r="4.5" fill="var(--accent-primary)" />
        </>
      )

    case 'be-going-to':
      return (
        <>
          {/* Solid pre-planned track from before NOW through NOW into near future */}
          <rect
            x="196"
            y="47"
            width="196"
            height="18"
            rx="9"
            fill="var(--accent-soft)"
          />
          <line
            x1="204"
            y1="56"
            x2="378"
            y2="56"
            stroke="var(--accent-primary)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M 371 49 L 381 56 L 371 63"
            fill="none"
            stroke="var(--accent-primary)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Plan formed before NOW */}
          <text
            x="196"
            y="36"
            textAnchor="middle"
            fill="var(--accent-primary)"
            fontSize="11"
            fontWeight="700"
          >
            DỰ ĐỊNH
          </text>
          <circle
            cx="196"
            cy="56"
            r="7"
            fill="var(--bg-card)"
            stroke="var(--accent-primary)"
            strokeWidth="2.5"
          />

          {/* Passing through NOW */}
          <circle
            cx="280"
            cy="56"
            r="6"
            fill="var(--bg-card)"
            stroke="var(--accent-primary)"
            strokeWidth="2.5"
          />

          {/* Near-future action dot */}
          <text
            x="396"
            y="36"
            textAnchor="middle"
            fill="var(--accent-primary)"
            fontSize="11"
            fontWeight="700"
          >
            SẮP DIỄN RA
          </text>
          <circle
            cx="396"
            cy="56"
            r="11"
            fill="var(--accent-soft)"
            stroke="var(--accent-primary)"
            strokeWidth="3"
          />
          <circle cx="396" cy="56" r="4.5" fill="var(--accent-primary)" />
        </>
      )
  }
}

export function TenseTimeline({ type, captionVi }: TenseTimelineProps) {
  const meta = TIMELINE_META[type]
  if (!meta) {
    return null
  }

  return (
    <figure className="rounded-2xl border border-line bg-page p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-accent">
          Trục thời gian trực quan
        </span>
        <span className="text-xs font-medium text-ink-muted">
          {meta.badgeVi}
        </span>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox="0 0 560 120"
          role="img"
          aria-label={meta.ariaLabel}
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

          {/* Tense-specific visual overlay */}
          {renderTimelineOverlay(type)}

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
