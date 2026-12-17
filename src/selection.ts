import { create } from 'zustand'
import { contrasts } from './data'
import { empty, type Selection } from './model'

interface Controls {
  selection: Selection
  setMouse: (mouse: string) => void
  setSession: (session: string) => void
  setContrast: (key: string) => void
  toggleContrast: (key: string) => void
  reset: () => void
}

export const useSelection = create<Controls>((set, get) => ({
  selection: empty,
  setMouse: (mouse) => set(({ selection }) => ({ selection: { ...selection, mouse, session: '' } })),
  setSession: (session) => set(({ selection }) => ({ selection: { ...selection, session } })),
  setContrast: (key) =>
    set(({ selection }) => ({ selection: { ...selection, contrast: contrasts.get(key) ?? null } })),
  toggleContrast: (key) => {
    const { selection, setContrast } = get()
    setContrast(selection.contrast?.key === key ? '' : key)
  },
  reset: () => set({ selection: empty }),
}))
