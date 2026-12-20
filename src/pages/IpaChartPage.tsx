import { ArrowRight, CheckCircle2, Filter, Volume2 } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { IPA_GROUPS, IPA_SOUNDS, TOTAL_IPA_COUNT } from '../data/ipaLoader'
import { db } from '../db/database'
import { useLiveQuery } from '../hooks/useLiveQuery'
import type { ConsonantVoicing, IpaCategory, IpaSound } from '../types/ipa'

type GroupFilter = 'all' | IpaCategory
type VoicingFilter = 'all' | ConsonantVoicing

const GROUP_TABS: ReadonlyArray<{ value: GroupFilter; label: string; count: number }> = [
  { value: 'all', label: 'Tất cả', count: 44 },
  { value: 'monophthong', label: 'Nguyên âm đơn', count: 12 },
  { value: 'diphthong', label: 'Nguyên âm đôi', count: 8 },
  { value: 'consonant', label: 'Phụ âm', count: 24 },
]

function parseGroupParam(raw: string | null): GroupFilter {
  if (raw === 'monophthong' || raw === 'diphthong' || raw === 'consonant') {
    return raw
  }
  return 'all'
}

function parseVoicingParam(raw: string | null): VoicingFilter {
  if (raw === 'voiceless' || raw === 'voiced') {
    return raw
  }
  return 'all'
}

interface IpaSoundTileProps {
  sound: IpaSound
  mastered: boolean
}

function IpaSoundTile({ sound, mastered }: IpaSoundTileProps) {
  const firstExample = sound.examples[0]
  const isConsonant = sound.category === 'consonant'
  const isVoiced = sound.voicing === 'voiced'

  return (
    <Link
      to={`/ipa/${sound.id}`}
      className={[
        'group relative flex flex-col justify-between gap-3 rounded-2xl border bg-card p-4 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page',
        mastered
          ? 'border-correct/35 hover:border-correct/60'
          : 'border-line hover:border-accent/50 hover:bg-subtle/40',
      ].join(' ')}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          translate="no"
          className="font-ipa text-2xl font-semibold leading-none text-ink group-hover:text-accent sm:text-3xl"
        >
          /{sound.symbol}/
        </span>

        {mastered ? (
          <span
            className="inline-flex items-center gap-1 rounded-full bg-correct-bg px-2 py-0.5 text-[11px] font-semibold text-correct"
            title="Đã nắm vững âm này"
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Vững</span>
          </span>
        ) : null}
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2 min-w-0">
          <span translate="no" className="truncate text-sm font-medium text-ink">
            {firstExample.word}
          </span>
          <span className="truncate text-xs text-ink-muted">
            {firstExample.meaningVi}
          </span>
        </div>

        {isConsonant ? (
          <div className="flex items-center gap-1.5">
            <span
              className={[
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium',
                isVoiced
                  ? 'bg-accent-soft text-accent'
                  : 'border border-dashed border-line bg-page text-ink-muted',
              ].join(' ')}
            >
              {isVoiced ? 'Hữu thanh · Rung' : 'Vô thanh · Gió'}
            </span>
          </div>
        ) : (
          <p className="line-clamp-1 text-xs text-ink-muted">
            {sound.vietnameseHint}
          </p>
        )}
      </div>
    </Link>
  )
}

export function IpaChartPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeGroup = parseGroupParam(searchParams.get('group'))
  const activeVoicing = parseVoicingParam(searchParams.get('voicing'))
  const onlyUnmastered = searchParams.get('status') === 'unmastered'

  const progressRecords = useLiveQuery(() => db.ipaProgress.toArray(), [], [])

  const { masteredIds, masteredCount, nextUnmasteredSound } = useMemo(() => {
    const ids = new Set<string>()
    for (const item of progressRecords) {
      if (item.mastered) ids.add(item.soundId)
    }
    const nextSound =
      IPA_SOUNDS.find((sound) => !ids.has(sound.id)) ?? IPA_SOUNDS[0]
    return {
      masteredIds: ids,
      masteredCount: ids.size,
      nextUnmasteredSound: nextSound,
    }
  }, [progressRecords])

  const progressPercent = Math.round((masteredCount / TOTAL_IPA_COUNT) * 100)

  const updateParams = (updates: {
    group?: GroupFilter
    voicing?: VoicingFilter
    unmastered?: boolean
  }) => {
    const next = new URLSearchParams(searchParams)
    const nextGroup = updates.group ?? activeGroup
    const nextVoicing = updates.voicing ?? activeVoicing
    const nextUnmastered = updates.unmastered ?? onlyUnmastered

    if (nextGroup === 'all') next.delete('group')
    else next.set('group', nextGroup)

    if (nextVoicing === 'all' || (nextGroup !== 'all' && nextGroup !== 'consonant')) {
      next.delete('voicing')
    } else {
      next.set('voicing', nextVoicing)
    }

    if (nextUnmastered) next.set('status', 'unmastered')
    else next.delete('status')

    setSearchParams(next, { replace: true })
  }

  const visibleGroups = IPA_GROUPS.filter(
    (group) => activeGroup === 'all' || group.category === activeGroup,
  ).map((group) => {
    const filteredSounds = group.sounds.filter((sound) => {
      if (onlyUnmastered && masteredIds.has(sound.id)) return false
      if (
        group.category === 'consonant' &&
        activeVoicing !== 'all' &&
        sound.voicing !== activeVoicing
      ) {
        return false
      }
      return true
    })
    return {
      ...group,
      filteredSounds,
    }
  })

  const totalVisibleSounds = visibleGroups.reduce(
    (sum, group) => sum + group.filteredSounds.length,
    0,
  )

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-sm font-medium text-accent">
              Module 0 · Chuẩn hóa phát âm
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Bảng 44 âm IPA tương tác
            </h1>
          </div>

          <Link
            to={`/ipa/${nextUnmasteredSound.id}`}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            <span>
              {masteredCount >= TOTAL_IPA_COUNT
                ? 'Ôn lại trong Focus Mode'
                : `Luyện tiếp /${nextUnmasteredSound.symbol}/`}
            </span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <p className="max-w-2xl text-base text-ink-muted">
          Bấm vào từng âm để mở chế độ tập trung (Focus Mode): xem mẹo đặt lưỡi
          – môi bằng tiếng Việt, nghe 3 từ mẫu giọng Anh-Mỹ và đánh dấu đã nắm vững.
        </p>
      </header>

      {/* Progress bar card */}
      <section
        aria-label="Tiến độ bảng 44 âm IPA"
        className="rounded-2xl border border-line bg-card p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-medium text-ink">
            Đã nắm vững{' '}
            <strong className="font-semibold text-accent tabular-nums">
              {masteredCount}/{TOTAL_IPA_COUNT}
            </strong>{' '}
            âm IPA
          </span>
          <span className="text-ink-muted tabular-nums">{progressPercent}%</span>
        </div>
        <div
          role="progressbar"
          aria-label="Tỷ lệ âm IPA đã nắm vững"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 w-full overflow-hidden rounded-full bg-subtle"
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </section>

      {/* Filter Controls */}
      <section aria-label="Bộ lọc nhóm âm" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Chọn nhóm âm IPA"
            className="flex flex-wrap items-center gap-2"
          >
            {GROUP_TABS.map((tab) => {
              const isSelected = activeGroup === tab.value
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => updateParams({ group: tab.value })}
                  className={[
                    'inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page',
                    isSelected
                      ? 'bg-accent text-accent-ink'
                      : 'border border-line bg-card text-ink-muted hover:bg-subtle hover:text-ink',
                  ].join(' ')}
                >
                  <span>{tab.label}</span>
                  <span
                    className={[
                      'text-xs tabular-nums',
                      isSelected ? 'opacity-90' : 'text-ink-muted',
                    ].join(' ')}
                  >
                    ({tab.count})
                  </span>
                </button>
              )
            })}
          </div>

          <button
            type="button"
            aria-pressed={onlyUnmastered}
            onClick={() => updateParams({ unmastered: !onlyUnmastered })}
            className={[
              'inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              onlyUnmastered
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-line bg-card text-ink-muted hover:bg-subtle hover:text-ink',
            ].join(' ')}
          >
            <Filter className="h-4 w-4" aria-hidden="true" />
            <span>Chỉ xem âm chưa vững</span>
          </button>
        </div>

        {/* Consonant Voicing Sub-filter */}
        {activeGroup === 'all' || activeGroup === 'consonant' ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink-muted">Lọc phụ âm:</span>
            {(
              [
                { value: 'all', label: 'Tất cả (24)' },
                { value: 'voiceless', label: 'Vô thanh · Gió (9)' },
                { value: 'voiced', label: 'Hữu thanh · Rung (15)' },
              ] as const
            ).map((option) => {
              const selected = activeVoicing === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => updateParams({ voicing: option.value })}
                  className={[
                    'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    selected
                      ? 'bg-accent-soft text-accent'
                      : 'bg-subtle text-ink-muted hover:text-ink',
                  ].join(' ')}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        ) : null}
      </section>

      {/* Empty State when filtered */}
      {totalVisibleSounds === 0 ? (
        <div className="rounded-2xl border border-line bg-card p-8 text-center space-y-3">
          <p className="text-base font-semibold text-ink">
            Không còn âm nào chưa nắm vững trong bộ lọc hiện tại.
          </p>
          <p className="text-sm text-ink-muted">
            Bạn đã hoàn thành tốt nhóm này — hãy tắt bộ lọc để xem lại toàn bộ 44 âm.
          </p>
          <button
            type="button"
            onClick={() =>
              updateParams({ group: 'all', voicing: 'all', unmastered: false })
            }
            className="inline-flex h-10 items-center rounded-xl border border-line bg-page px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Hiện tất cả 44 âm
          </button>
        </div>
      ) : (
        <div className="space-y-10">
          {visibleGroups.map((group) => {
            if (group.filteredSounds.length === 0) return null
            const groupMastered = group.sounds.filter((s) =>
              masteredIds.has(s.id),
            ).length

            return (
              <section
                key={group.category}
                aria-labelledby={`group-${group.category}`}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
                  <div className="space-y-0.5">
                    <h2
                      id={`group-${group.category}`}
                      className="text-lg font-semibold text-ink"
                    >
                      {group.titleVi}{' '}
                      <span className="text-sm font-normal text-ink-muted tabular-nums">
                        ({group.filteredSounds.length} âm)
                      </span>
                    </h2>
                    <p className="text-sm text-ink-muted">{group.subtitleVi}</p>
                  </div>
                  <span className="text-xs font-medium text-ink-muted tabular-nums">
                    Đã vững {groupMastered}/{group.sounds.length}
                  </span>
                </div>

                {group.category === 'consonant' ? (
                  <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="rounded-md border border-dashed border-line bg-page px-2 py-0.5 font-medium text-ink-muted">
                        Vô thanh · Gió
                      </span>
                      <span>Đặt tay lên cổ họng không rung</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="rounded-md bg-accent-soft px-2 py-0.5 font-medium text-accent">
                        Hữu thanh · Rung
                      </span>
                      <span>Đặt tay lên cổ họng thấy rung</span>
                    </span>
                  </div>
                ) : null}

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {group.filteredSounds.map((sound) => (
                    <IpaSoundTile
                      key={sound.id}
                      sound={sound}
                      mastered={masteredIds.has(sound.id)}
                    />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
