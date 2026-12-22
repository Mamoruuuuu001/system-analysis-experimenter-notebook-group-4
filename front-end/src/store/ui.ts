import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface UiState {
  /** Selected experiment ids for the compare page, per project */
  compare: Record<string, string[]>
  toggleCompare: (projectId: string, id: string) => void
  setCompare: (projectId: string, ids: string[]) => void
  lastProjectId: string | null
  setLastProject: (id: string) => void
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      compare: {},
      toggleCompare: (projectId, id) =>
        set((s) => {
          const cur = s.compare[projectId] ?? []
          const next = cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= 4 ? cur : [...cur, id]
          return { compare: { ...s.compare, [projectId]: next } }
        }),
      setCompare: (projectId, ids) => set((s) => ({ compare: { ...s.compare, [projectId]: ids.slice(0, 4) } })),
      lastProjectId: null,
      setLastProject: (id) => set({ lastProjectId: id }),
    }),
    { name: 'en-ui' },
  ),
)
