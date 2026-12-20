const EQUALIZER_BARS = [
  { height: 42, delayMs: 0, durationMs: 920 },
  { height: 74, delayMs: 120, durationMs: 1080 },
  { height: 55, delayMs: 240, durationMs: 860 },
  { height: 92, delayMs: 80, durationMs: 1120 },
  { height: 64, delayMs: 310, durationMs: 950 },
  { height: 100, delayMs: 170, durationMs: 1020 },
  { height: 48, delayMs: 290, durationMs: 880 },
  { height: 84, delayMs: 60, durationMs: 1100 },
  { height: 62, delayMs: 210, durationMs: 940 },
  { height: 90, delayMs: 140, durationMs: 1040 },
  { height: 52, delayMs: 260, durationMs: 900 },
  { height: 70, delayMs: 90, durationMs: 980 },
] as const

interface AudioEqualizerProps {
  isPlaying: boolean
  compact?: boolean
}

export function AudioEqualizer({
  isPlaying,
  compact = false,
}: AudioEqualizerProps) {
  return (
    <div
      aria-hidden="true"
      className={[
        'inline-flex items-end gap-1',
        compact ? 'h-5' : 'h-8',
      ].join(' ')}
    >
      {EQUALIZER_BARS.map((bar, index) => (
        <span
          key={index}
          className={[
            'listening-eq-bar w-1 rounded-full',
            isPlaying
              ? 'listening-eq-bar-active bg-accent opacity-95'
              : 'bg-accent/35 opacity-70',
          ].join(' ')}
          style={{
            height: `${bar.height}%`,
            transform: isPlaying ? undefined : 'scaleY(0.35)',
            animationDelay: isPlaying ? `${bar.delayMs}ms` : undefined,
            animationDuration: isPlaying ? `${bar.durationMs}ms` : undefined,
          }}
        />
      ))}
    </div>
  )
}
