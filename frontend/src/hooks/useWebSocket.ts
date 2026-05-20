import { useEffect, useRef, useCallback } from 'react'
import { useDataStore } from '../store/dataStore'
import { useAuthStore } from '../store/authStore'
import type { Tag } from '../api/tags'
import type { Alarm } from '../api/alarms'

interface WSTagPayload {
  id: string
  value: Tag['value']
  quality: Tag['quality']
  timestamp: string
  [key: string]: unknown
}

interface WSMessage {
  type: 'tag_update' | 'snapshot' | 'alarm' | 'device_status' | 'pong'
  data?: WSTagPayload[] | Record<string, unknown>
}

const RECONNECT_DELAY = 3000
const MAX_RECONNECT_ATTEMPTS = 10

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectAttemptsRef = useRef(0)
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mountedRef = useRef(true)

  const { batchUpdateTags, setTags, setWsConnected, addAlarm, setDevices } = useDataStore()
  const { token, isAuthenticated } = useAuthStore()

  const connect = useCallback(() => {
    if (!isAuthenticated || !mountedRef.current) return
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = window.location.host
    const wsUrl = `${protocol}//${host}/ws?token=${token || ''}`

    try {
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        if (!mountedRef.current) return
        reconnectAttemptsRef.current = 0
        setWsConnected(true)
      }

      ws.onmessage = (event) => {
        if (!mountedRef.current) return
        try {
          const msg: WSMessage = JSON.parse(event.data)

          switch (msg.type) {
            case 'snapshot':
              if (Array.isArray(msg.data)) {
                setTags(msg.data as unknown as Tag[])
              }
              break

            case 'tag_update':
              if (Array.isArray(msg.data) && msg.data.length > 0) {
                batchUpdateTags(
                  (msg.data as WSTagPayload[]).map((t) => ({
                    id: t.id,
                    value: t.value,
                    quality: t.quality,
                    timestamp: t.timestamp,
                  }))
                )
              }
              break

            case 'alarm':
              if (msg.data && !Array.isArray(msg.data)) {
                addAlarm(msg.data as unknown as Alarm)
              }
              break

            case 'device_status': {
              const payload = msg.data as Record<string, unknown> | undefined
              if (payload && !Array.isArray(payload)) {
                const store = useDataStore.getState()
                const updated = store.devices.map((d) =>
                  d.id === payload['device_id']
                    ? { ...d, status: payload['status'] as string }
                    : d
                )
                setDevices(updated as typeof store.devices)
              }
              break
            }

            case 'pong':
              break
          }
        } catch (err) {
          console.error('[WS] Failed to parse message:', err)
        }
      }

      ws.onclose = (event) => {
        if (!mountedRef.current) return
        setWsConnected(false)

        if (reconnectAttemptsRef.current < MAX_RECONNECT_ATTEMPTS) {
          const delay = RECONNECT_DELAY * Math.min(reconnectAttemptsRef.current + 1, 5)
          reconnectAttemptsRef.current++
          reconnectTimerRef.current = setTimeout(() => {
            if (mountedRef.current) connect()
          }, delay)
        }
      }

      ws.onerror = () => {
        ws.close()
      }
    } catch (err) {
      console.error('[WS] Failed to create WebSocket:', err)
    }
  }, [isAuthenticated, token, batchUpdateTags, setTags, setWsConnected, addAlarm, setDevices])

  const disconnect = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current)
    }
    if (wsRef.current) {
      wsRef.current.onclose = null
      wsRef.current.close()
      wsRef.current = null
    }
    setWsConnected(false)
  }, [setWsConnected])

  useEffect(() => {
    mountedRef.current = true
    connect()

    return () => {
      mountedRef.current = false
      disconnect()
    }
  }, [connect, disconnect])

  return { wsConnected: useDataStore((s) => s.wsConnected) }
}
