import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { Experiment } from '@/lib/types'
import { StatusBadge, StatusDot } from '@/components/common'
import { Button } from '@/components/ui/button'
import { BUILTIN_METRICS, cn, fmtDate, fmtMetric, fmtParam, metricLabel } from '@/lib/utils'

/** Side panel summarising one experiment (used beside the tree, or in a bottom sheet on mobile). */
export function Inspector({ exp, all, mode, onClose, onSelect, onBranch, onCompare, embedded }: {
  exp: Experiment
  all: Experiment[]
  mode: 'tree' | 'graph'
  onClose: () => void
  onSelect: (id: string) => void
  onBranch: () => void
  onCompare: () => void
  embedded?: boolean
}) {
  const idx = all.findIndex((e) => e.id === exp.id)
  const prev = all[idx - 1]
  const next = all[idx + 1]
  const metrics = Object.entries(exp.metrics ?? {})
  const builtin = BUILTIN_METRICS.filter((m) => exp.metrics?.[m] !== undefined)
  const shown = builtin.length ? builtin.map((m) => [m, exp.metrics[m]] as const) : metrics.slice(0, 4)
  const params = Object.entries(exp.parameters ?? {})
  const parent = all.find((e) => e.id === exp.parentIds[0])

  const connected = [
    ...exp.parentIds.map((id) => ({ e: all.find((x) => x.id === id), rel: 'Parent' })),
    ...exp.childIds.map((id) => ({ e: all.find((x) => x.id === id), rel: 'Child' })),
  ].filter((c): c is { e: Experiment; rel: string } => !!c.e)

  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex items-start justify-between gap-3 border-b px-4 py-3.5', embedded && 'hidden')}>
        <div className="min-w-0">
          <StatusBadge status={exp.status} />
          <p className="mt-1.5 truncate text-lg font-semibold leading-tight">{exp.title}</p>
          <p className="text-[13px] text-muted-foreground">{exp.code}{parent ? `, parent ${parent.code}` : ', root'}</p>
        </div>
        <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted" aria-label="Close details"><X className="size-5" /></button>
      </div>
      {embedded && (
        <div className="px-4 pt-1">
          <StatusBadge status={exp.status} />
          <p className="mt-1 text-[13px] text-muted-foreground">{exp.code}{parent ? `, parent ${parent.code}` : ', root'}</p>
        </div>
      )}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {shown.length > 0 ? (
          <div className="grid grid-cols-2 gap-2">
            {shown.map(([k, v]) => (
              <div key={k} className="rounded-md bg-primary-soft px-3 py-2">
                <p className="text-xs text-primary/80">{metricLabel(k)}</p>
                <p className="text-lg font-semibold leading-tight text-primary tabular">{fmtMetric(v)}{exp.interim && exp.status !== 'COMPLETED' ? '*' : ''}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-md bg-muted px-3 py-2.5 text-[13px] text-muted-foreground">No results recorded yet.</p>
        )}

        {mode === 'graph' && connected.length > 0 ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Connected to this node</p>
            <ul className="space-y-1.5">
              {connected.map(({ e, rel }) => (
                <li key={e.id}>
                  <button onClick={() => onSelect(e.id)} className="flex w-full items-center gap-3 rounded-md border px-3 py-2 text-left hover:bg-muted">
                    <StatusDot status={e.status} className="size-2.5" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{e.title} ({e.code})</span>
                      <span className="text-xs text-muted-foreground">{rel}</span>
                    </span>
                    <span className="text-sm font-semibold text-primary tabular">{fmtMetric(e.metrics?.accuracy)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <dl className="divide-y text-sm">
            {params.slice(0, 6).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 py-2">
                <dt className="truncate text-muted-foreground">{k}</dt>
                <dd className="truncate font-medium tabular">{fmtParam(v)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-3 py-2"><dt className="text-muted-foreground">Owner</dt><dd className="font-medium">{exp.assignee ?? '–'}</dd></div>
            <div className="flex justify-between gap-3 py-2"><dt className="text-muted-foreground">Date</dt><dd className="font-medium">{fmtDate(exp.executedAt ?? exp.createdAt)}</dd></div>
          </dl>
        )}
        {exp.notes && <p className="line-clamp-4 rounded-md bg-muted px-3 py-2.5 text-[13px] text-foreground/80">{exp.notes}</p>}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="sm" disabled={!prev} onClick={() => prev && onSelect(prev.id)}><ChevronLeft /> Previous</Button>
          <Button variant="secondary" size="sm" disabled={!next} onClick={() => next && onSelect(next.id)}>Next <ChevronRight /></Button>
        </div>
      </div>
      <div className="safe-bottom space-y-2 border-t p-4">
        <Button asChild className="w-full"><Link to={`/p/${exp.projectId}/experiments/${exp.id}`}>Open full details</Link></Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={onBranch}>Branch</Button>
          <Button variant="outline" onClick={onCompare}>Compare</Button>
        </div>
      </div>
    </div>
  )
}
