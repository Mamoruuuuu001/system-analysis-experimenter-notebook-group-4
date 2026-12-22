import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { Experiment, ParamValue } from './types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const shortFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export const fmtDate = (d?: string | null) => (d ? dateFmt.format(new Date(d)) : '–')
export const fmtShort = (d?: string | null) => (d ? shortFmt.format(new Date(d)) : '–')
export const fmtDateTime = (d?: string | null) => (d ? dateTimeFmt.format(new Date(d)) : '–')

export function fmtMetric(v?: number | null, digits = 2) {
  if (v === undefined || v === null || Number.isNaN(v)) return '–'
  return v.toFixed(digits)
}

export function fmtParam(v?: ParamValue) {
  if (v === undefined || v === null || v === '') return '–'
  return String(v)
}

/** Parse a user-entered parameter value: numbers and booleans become typed, the rest stays text. */
export function parseParam(raw: string): ParamValue {
  const t = raw.trim()
  if (t === 'true') return true
  if (t === 'false') return false
  if (t !== '' && !Number.isNaN(Number(t))) return Number(t)
  return t
}

export function daysLeft(due?: string | null) {
  if (!due) return null
  const ms = new Date(due).setHours(23, 59, 59) - Date.now()
  return Math.ceil(ms / 86_400_000)
}

export function dueLabel(due?: string | null) {
  const d = daysLeft(due)
  if (d === null) return null
  if (d < 0) return { text: `Overdue by ${-d} day${d === -1 ? '' : 's'}`, tone: 'danger' as const }
  if (d <= 3) return { text: `${d} day${d === 1 ? '' : 's'} left`, tone: 'warn' as const }
  return { text: `${d} days left`, tone: 'info' as const }
}

export const PRIMARY_METRIC = 'accuracy'
export const BUILTIN_METRICS = ['accuracy', 'f1', 'auc', 'loss'] as const
export const METRIC_LABEL: Record<string, string> = { accuracy: 'Accuracy', f1: 'F1 score', auc: 'AUC', loss: 'Loss' }
export const metricLabel = (k: string) => METRIC_LABEL[k] ?? k
export const lowerIsBetter = (k: string) => /loss|error|rmse|mae|mse/i.test(k)

export function bestExperiment(list: Experiment[], metric = PRIMARY_METRIC) {
  let best: Experiment | null = null
  for (const e of list) {
    if (e.status !== 'COMPLETED') continue
    const v = e.metrics?.[metric]
    if (v === undefined) continue
    if (!best || (lowerIsBetter(metric) ? v < best.metrics[metric] : v > best.metrics[metric])) best = e
  }
  return best
}

export function initials(name?: string | null) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase()
}

export function uid() {
  return Math.random().toString(36).slice(2, 10)
}

export const PROJECT_COLORS = ['#0b5cad', '#d9730d', '#7c3aed', '#16a34a', '#475569', '#db2777', '#0891b2']
export function projectColor(p: { color?: string | null; name: string }) {
  if (p.color) return p.color
  let h = 0
  for (const c of p.name) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PROJECT_COLORS[h % PROJECT_COLORS.length]
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const SERIES = ['#0b5cad', '#f2762e', '#14a37f', '#7c3aed']

/** Learning rate under its common names. */
export const lrOf = (p: Record<string, unknown>) => (p.learning_rate ?? p.lr ?? p.learningRate) as string | number | undefined
