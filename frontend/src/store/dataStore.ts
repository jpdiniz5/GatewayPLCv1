import { create } from 'zustand'
import type { Tag } from '../api/tags'
import type { Device } from '../api/devices'
import type { Alarm } from '../api/alarms'

interface TagUpdate {
  id: string
  value: Tag['value']
  quality: Tag['quality']
  timestamp: string
}

interface DataState {
  tags: Tag[]
  devices: Device[]
  alarms: Alarm[]
  wsConnected: boolean
  lastUpdate: Date | null

  updateTag: (tagId: string, value: Tag['value'], quality?: Tag['quality'], timestamp?: string) => void
  batchUpdateTags: (updates: TagUpdate[]) => void
  setTags: (tags: Tag[]) => void
  setDevices: (devices: Device[]) => void
  setAlarms: (alarms: Alarm[]) => void
  setWsConnected: (connected: boolean) => void
  addAlarm: (alarm: Alarm) => void
}

export const useDataStore = create<DataState>((set) => ({
  tags: [],
  devices: [],
  alarms: [],
  wsConnected: false,
  lastUpdate: null,

  updateTag: (tagId, value, quality = 'GOOD', timestamp) => {
    set((state) => ({
      tags: state.tags.map((tag) =>
        tag.id === tagId
          ? { ...tag, value, quality, timestamp: timestamp || new Date().toISOString() }
          : tag
      ),
      lastUpdate: new Date(),
    }))
  },

  batchUpdateTags: (updates) => {
    set((state) => {
      const map = new Map(state.tags.map((t) => [t.id, t]))
      let changed = false
      for (const u of updates) {
        const tag = map.get(u.id)
        if (tag) {
          map.set(u.id, { ...tag, value: u.value, quality: u.quality, timestamp: u.timestamp })
          changed = true
        }
      }
      if (!changed) return state
      return { tags: Array.from(map.values()), lastUpdate: new Date() }
    })
  },

  setTags: (tags) => set({ tags }),

  setDevices: (devices) => set({ devices }),

  setAlarms: (alarms) => set({ alarms }),

  setWsConnected: (connected) => set({ wsConnected: connected }),

  addAlarm: (alarm) =>
    set((state) => ({
      alarms: [alarm, ...state.alarms].slice(0, 500),
    })),
}))
