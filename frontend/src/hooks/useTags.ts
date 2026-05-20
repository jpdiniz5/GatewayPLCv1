import { useState, useEffect, useCallback } from 'react'
import { getTags } from '../api/tags'
import type { Tag } from '../api/tags'
import { useDataStore } from '../store/dataStore'

interface UseTagsOptions {
  deviceId?: string
  autoRefresh?: boolean
  refreshInterval?: number
}

export function useTags(options: UseTagsOptions = {}) {
  const { deviceId, autoRefresh = false, refreshInterval = 5000 } = options

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { tags, setTags } = useDataStore()

  const fetch = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await getTags(deviceId)
      setTags(data)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch tags'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [deviceId, setTags])

  useEffect(() => {
    fetch()
  }, [fetch])

  useEffect(() => {
    if (!autoRefresh) return
    const timer = setInterval(fetch, refreshInterval)
    return () => clearInterval(timer)
  }, [autoRefresh, refreshInterval, fetch])

  const filteredTags: Tag[] = deviceId
    ? tags.filter((t) => t.device_id === deviceId)
    : tags

  return { tags: filteredTags, loading, error, refetch: fetch }
}
