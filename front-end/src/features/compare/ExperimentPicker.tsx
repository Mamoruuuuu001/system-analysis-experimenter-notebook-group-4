import * as React from 'react'
import { Check, Plus, Search, Trophy, X } from 'lucide-react'
import { STATUS } from '@/lib/status'
import type { Experiment } from '@/lib/types'
import { cn, fmtMetric, lowerIsBetter, metricLabel, SERIES } from '@/lib/utils'

const MAX = 4
const METRIC = 'accuracy'

const hasResults = (e: Experiment) => Object.keys(e.metrics ?? {}).length > 0
const haystack = (e: Experiment) =>
  [e.code, e.title, e.assignee, e.algorithm, ...Object.entries(e.parameters).map(([k, v]) => `${k}=${v}`)].join(' ').toLowerCase()

/** Selected runs as removable chips, plus a searchable "Add experiment" list. */
export function ExperimentPicker({ exps, ids, onToggle, onSet }: {
  exps: Experiment[]
  ids: string[]
  onToggle: (id: string) => void
  onSet: (ids: string[]) => void
}) {
  const [open, setOpen] = React.useState(false)
  const [q, setQ] = React.useState('')
  const [onlyResults, setOnlyResults] = React.useState(true)
  const boxRef = React.useRef<HTMLDivElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const byId = new Map(exps.map((e) => [e.id, e]))
  const picked = ids.map((id) => byId.get(id)).filter((e): e is Experiment => !!e)
  const full = picked.length >= MAX

  // close on outside click / Escape
  React.useEffect(() => {
    if (!open) return
    const down = (ev: MouseEvent) => { if (!boxRef.current?.contains(ev.target as Node)) setOpen(false) }
    const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    setTimeout(() => inputRef.current?.focus(), 0)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [open])

  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const list = exps.filter((e) => (!onlyResults || hasResults(e) || ids.includes(e.id)) && terms.every((t) => haystack(e).includes(t)))

  const ranked = exps
    .filter((e) => e.metrics?.[METRIC] !== undefined)
    .sort((a, b) => (lowerIsBetter(METRIC) ? a.metrics[METRIC] - b.metrics[METRIC] : b.metrics[METRIC] - a.metrics[METRIC]))
  const pickTop = () => { onSet(ranked.slice(0, MAX).map((e) => e.id)); setOpen(false) }

  const panel = open && (
    <div className="absolute right-0 top-full z-30 mt-2 w-[28rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border bg-card shadow-xl">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2 text-xs">
        <label className="flex cursor-pointer items-center gap-1.5 text-muted-foreground">
          <input type="checkbox" checked={onlyResults} onChange={(ev) => setOnlyResults(ev.target.checked)} style={{ accentColor: 'hsl(var(--primary))' }} />
          Only runs with results
        </label>
        {ranked.length >= 2 && (
          <button onClick={pickTop} className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-primary hover:bg-primary-soft">
            <Trophy className="size-3.5" /> Top {Math.min(MAX, ranked.length)} by {metricLabel(METRIC).toLowerCase()}
          </button>
        )}
      </div>
      <ul className="max-h-80 overflow-y-auto py-1" role="listbox" aria-label="Experiments" aria-multiselectable>
        {list.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">No experiments match.</li>}
        {list.map((e) => {
          const on = ids.includes(e.id)
          const blocked = !on && (full || !hasResults(e))
          const st = STATUS[e.status]
          return (
            <li key={e.id}>
              <button
                role="option"
                aria-selected={on}
                disabled={blocked}
                onClick={() => onToggle(e.id)}
                className={cn('flex w-full items-center gap-3 px-3 py-2 text-left text-[13px] hover:bg-muted disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent', on && 'bg-primary-soft/60')}
                title={e.title}
              >
                <span className={cn('grid size-4 shrink-0 place-items-center rounded border', on && 'border-primary bg-primary text-primary-foreground')}>
                  {on && <Check className="size-3" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="font-medium">{e.code}</span>
                    <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: st.color }}><st.icon className="size-3" strokeWidth={2.5} />{st.label}</span>
                  </span>
                  <span className="block truncate text-muted-foreground">{e.title}</span>
                </span>
                <span className="shrink-0 text-right text-xs tabular text-muted-foreground">
                  {e.metrics?.[METRIC] !== undefined ? <><b className="text-foreground">{fmtMetric(e.metrics[METRIC])}</b><br />{metricLabel(METRIC).toLowerCase()}</> : 'no results'}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="border-t px-3 py-2 text-[11px] text-muted-foreground">{picked.length} of {MAX} selected · {list.length} shown{full ? ' · remove one to add another' : ''}</div>
    </div>
  )

  return (
    <div className="space-y-3">
      {/* header: title on the left, search always at the top right */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold">Experiments <span className="font-normal text-muted-foreground">({picked.length} of {MAX} selected)</span></p>
          <p className="text-xs text-muted-foreground">Pick 2 to 4 runs. Planned and abandoned runs have no results to compare.</p>
        </div>
        <div ref={boxRef} className="relative w-full sm:w-80">
          <label className="flex h-9 items-center gap-2 rounded-lg border bg-card px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              value={q}
              onChange={(ev) => { setQ(ev.target.value); setOpen(true) }}
              onFocus={() => setOpen(true)}
              placeholder="Search and add experiments"
              aria-expanded={open}
              aria-label="Search experiments to compare"
              className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            {q && <button onClick={() => setQ('')} aria-label="Clear search" className="text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>}
          </label>
          {panel}
        </div>
      </div>

      {/* picked runs */}
      <div className="flex flex-wrap items-center gap-2">
        {picked.length === 0 && (
          <button onClick={() => inputRef.current?.focus()} className="inline-flex items-center gap-1.5 rounded-lg border border-dashed px-3 py-1.5 text-[13px] text-muted-foreground hover:bg-muted">
            <Plus className="size-4" /> No runs picked yet. Search to add up to {MAX}.
          </button>
        )}
        {picked.map((e, i) => (
          <span key={e.id} className="inline-flex max-w-full items-center gap-2 rounded-lg border bg-card py-1.5 pl-2.5 pr-1 text-[13px] shadow-sm" title={`${e.title} (${e.code})`}>
            <span className="size-2.5 shrink-0 rounded-sm" style={{ background: SERIES[i] }} />
            <span className="font-medium text-muted-foreground">{e.code}</span>
            <span className="max-w-[14rem] truncate">{e.title}</span>
            {e.metrics?.[METRIC] !== undefined && <span className="rounded bg-muted px-1.5 text-xs tabular">{fmtMetric(e.metrics[METRIC])}</span>}
            <button onClick={() => onToggle(e.id)} className="grid size-6 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`Remove ${e.code} from comparison`}>
              <X className="size-3.5" />
            </button>
          </span>
        ))}
        {picked.length > 0 && (
          <button onClick={() => onSet([])} className="text-[13px] text-muted-foreground hover:text-foreground hover:underline">Clear</button>
        )}
      </div>
    </div>
  )
}
