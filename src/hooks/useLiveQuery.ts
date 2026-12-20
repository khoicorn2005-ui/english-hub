import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'

export function useLiveQuery<T>(
  querier: () => Promise<T> | T,
  deps: readonly unknown[],
  defaultValue: T,
): T {
  const [value, setValue] = useState<T>(defaultValue)

  useEffect(() => {
    const subscription = liveQuery(() => querier()).subscribe({
      next: (result) => {
        setValue(result)
      },
      error: (err) => {
        console.error('Dexie liveQuery error:', err)
      },
    })

    return () => {
      subscription.unsubscribe()
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return value
}
