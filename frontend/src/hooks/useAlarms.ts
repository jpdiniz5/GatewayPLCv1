import { useState, useEffect, useCallback } from 'react'
import { getAlarms, acknowledgeAlarm } from '../api/alarms'
import type { AlarmsFilter } from '../api/alarms'
import { useDataStore } from '../store/dataStore'

export function useAlarms(filter?: AlarmsFilter, autoRefresh = false) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { alarms, setAlarms } = useDataStore()

  const fetch = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await getAlarms(filter)
      setAlarms(data)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch alarms'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [filter, setAlarms])

  useEffect(() => {
    fetch()
  }, [fetch])

  useEffect(() => {
    if (!autoRefresh) return
    const timer = setInterval(fetch, 5000)
    return () => clearInterval(timer)
  }, [autoRefresh, fetch])

  const acknowledge = useCallback(
    async (id: number) => {
      try {
        await acknowledgeAlarm(id)
        await fetch()
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to acknowledge alarm'
        setError(msg)
      }
    },
    [fetch]
  )

  const activeCount = alarms.filter((a) => a.state === 'ACTIVE').length
  const criticalCount = alarms.filter(
    (a) => a.state === 'ACTIVE' && (a.severity === 'CRITICAL' || a.severity === 'EMERGENCY')
  ).length

  return {
    alarms,
    activeCount,
    criticalCount,
    acknowledge,
    loading,
    error,
    refetch: fetch,
  }
}
