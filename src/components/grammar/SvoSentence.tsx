import type { SentenceRole, SvoSegment } from '../../types/grammar'
import './grammar.css'

interface RoleMeta {
  shortCode: string
  labelVi: string
  className: string
}

const ROLE_META: Record<SentenceRole, RoleMeta> = {
  subject: {
    shortCode: 'S',
    labelVi: 'Chủ ngữ',
    className: 'svo-role-subject',
  },
  verb: {
    shortCode: 'V',
    labelVi: 'Động từ',
    className: 'svo-role-verb',
  },
  object: {
    shortCode: 'O',
    labelVi: 'Tân ngữ',
    className: 'svo-role-object',
  },
  auxiliary: {
    shortCode: 'Aux',
    labelVi: 'Trợ động từ',
    className: 'svo-role-auxiliary',
  },
  complement: {
    shortCode: 'C',
    labelVi: 'Bổ ngữ',
    className: 'svo-role-complement',
  },
  adverbial: {
    shortCode: 'Adv',
    labelVi: 'Trạng ngữ (Thời gian / Nơi chốn)',
    className: 'svo-role-adverbial',
  },
}

const DEFAULT_LEGEND_ROLES: readonly SentenceRole[] = [
  'subject',
  'verb',
  'object',
]

export function SvoLegend({
  roles = DEFAULT_LEGEND_ROLES,
}: {
  roles?: readonly SentenceRole[]
}) {
  return (
    <div
      aria-label="Chú giải màu thành phần câu"
      className="flex flex-wrap items-center gap-2"
    >
      {roles.map((role) => {
        const meta = ROLE_META[role]
        return (
          <span
            key={role}
            className={`svo-chip ${meta.className} inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs`}
          >
            <span translate="no" className="font-ipa font-bold">
              {meta.shortCode}
            </span>
            <span className="font-medium opacity-95">{meta.labelVi}</span>
          </span>
        )
      })}
    </div>
  )
}

export function SvoSentence({
  segments,
  showNotes = false,
}: {
  segments: readonly SvoSegment[]
  showNotes?: boolean
}) {
  const fullSentence = segments.map((segment) => segment.text).join(' ')

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-stretch gap-2.5">
        {segments.map((segment, index) => {
          const meta = ROLE_META[segment.role]
          return (
            <div
              key={`${segment.role}-${segment.text}-${index}`}
              className={`svo-segment-card ${meta.className} inline-flex max-w-full flex-col items-start gap-1.5 rounded-xl border px-3.5 py-2.5`}
            >
              {/* Row 1: Detached role badge */}
              <span
                translate="no"
                className="svo-chip inline-flex items-center rounded-md border px-2 py-0.5 font-ipa text-[11px] font-bold leading-none tracking-wide"
              >
                {meta.shortCode}
              </span>

              {/* Row 2: Pure English word / phrase */}
              <span
                translate="no"
                className="text-[17px] sm:text-[18px] font-semibold leading-snug text-ink break-words"
              >
                {segment.text}
              </span>

              {/* Row 3: Short Vietnamese role explanation */}
              {showNotes && segment.noteVi ? (
                <span className="text-xs leading-snug text-ink-muted">
                  {segment.noteVi}
                </span>
              ) : null}
            </div>
          )
        })}
      </div>

      {/* Intact natural English sentence */}
      {fullSentence ? (
        <p
          translate="no"
          className="text-base font-medium leading-relaxed text-ink"
        >
          {fullSentence}
        </p>
      ) : null}
    </div>
  )
}
