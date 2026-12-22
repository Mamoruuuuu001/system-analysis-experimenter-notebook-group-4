import * as React from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** Accent colours offered in Settings → Appearance. h s l are the light-mode primary. */
export const ACCENTS = [
  { id: 'graphite', label: 'Graphite', h: 220, s: 9, l: 36 },
  { id: 'violet', label: 'Violet', h: 248, s: 62, l: 58 },
  { id: 'blue', label: 'Blue', h: 210, s: 89, l: 36 },
  { id: 'pink', label: 'Pink', h: 336, s: 64, l: 52 },
  { id: 'purple', label: 'Purple', h: 280, s: 56, l: 50 },
  { id: 'periwinkle', label: 'Periwinkle', h: 230, s: 78, l: 62 },
  { id: 'orange', label: 'Orange', h: 24, s: 78, l: 45 },
  { id: 'teal', label: 'Teal', h: 180, s: 48, l: 35 },
  { id: 'taupe', label: 'Taupe', h: 25, s: 14, l: 48 },
  { id: 'green', label: 'Green', h: 150, s: 45, l: 38 },
] as const
export type AccentId = (typeof ACCENTS)[number]['id']
export type ColorMode = 'light' | 'dark' | 'auto'

interface Appearance {
  accent: AccentId
  mode: ColorMode
  highContrast: boolean
  set: (p: Partial<Pick<Appearance, 'accent' | 'mode' | 'highContrast'>>) => void
}

export const useAppearance = create<Appearance>()(
  persist((set) => ({ accent: 'blue', mode: 'light', highContrast: false, set: (p) => set(p) }), { name: 'en-appearance' }),
)

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

export function hslToHex(h: number, s: number, l: number) {
  s /= 100; l /= 100
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return '#' + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('')
}

/** The accent's primary colour for the current mode, as h s l numbers. */
export function accentHsl(accent: AccentId, dark: boolean, hc: boolean) {
  const a = ACCENTS.find((x) => x.id === accent) ?? ACCENTS[2]
  let l = dark ? clamp(a.l + 14, 46, 60) : a.l
  if (hc) l = dark ? l + 8 : l - 8
  return { h: a.h, s: a.s, l }
}

export function themeVars(accent: AccentId, dark: boolean, hc: boolean): Record<string, string> {
  const { h, s, l } = accentHsl(accent, dark, hc)
  return {
    '--primary': `${h} ${s}% ${l}%`,
    '--ring': `${h} ${s}% ${l}%`,
    '--primary-soft': dark ? `${h} ${Math.min(s, 40)}% 17%` : `${h} ${Math.min(s, 70)}% 95%`,
  }
}

export const isDark = (mode: ColorMode) =>
  mode === 'dark' || (mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)

export function applyTheme() {
  const { accent, mode, highContrast } = useAppearance.getState()
  const dark = isDark(mode)
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  root.classList.toggle('hc', highContrast)
  const vars = themeVars(accent, dark, highContrast)
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v)
  const { h, s, l } = accentHsl(accent, dark, highContrast)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#121418' : hslToHex(h, s, l))
  // read by the inline script in index.html so the first paint already has the right theme
  try { localStorage.setItem('en-theme', JSON.stringify({ dark, hc: highContrast, vars })) } catch { /* private mode */ }
}

/** Current primary colour as hex (for SVG attributes that cannot use CSS variables). */
export function usePrimaryHex() {
  const { accent, mode, highContrast } = useAppearance()
  const [dark, setDark] = React.useState(() => isDark(mode))
  React.useEffect(() => {
    setDark(isDark(mode))
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = () => setDark(isDark(mode))
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [mode])
  const { h, s, l } = accentHsl(accent, dark, highContrast)
  return hslToHex(h, s, l)
}

// keep the document in sync with the store and with the OS setting in Auto mode
if (typeof window !== 'undefined') {
  applyTheme()
  useAppearance.subscribe(applyTheme)
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (useAppearance.getState().mode === 'auto') applyTheme()
  })
}
