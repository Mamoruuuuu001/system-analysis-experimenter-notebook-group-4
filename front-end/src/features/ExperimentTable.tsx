import { Link } from 'react-router-dom'
import type { Experiment } from '@/lib/types'
import { StatusBadge } from '@/components/common'
import { Checkbox } from '@/components/ui/checkbox'
import { cn, fmtDate, fmtMetric, fmtParam, lrOf } from '@/lib/utils'

const KNOWN = ['learning_rate', 'lr', 'batch_size']

function otherParams(e: Experiment, parent?: Experiment) {
  return Object.entries(e.parameters)
    .filter(([k]) => !KNOWN.includes(k) && !['epochs', 'optimizer'].includes(k))
    .filter(([k, v]) => !parent || parent.parameters[k] !== v)
    .map(([k, v]) => (k === 'augment' ? String(v) : `${k} ${v}`))
    .join(', ')
}

/** Responsive table: cards on phones, full table from md up. */
export function ExperimentTable({ rows, all, selected, onToggle, bestId }: {
  rows: Experiment[]; all: Experiment[]; selected: string[]; onToggle: (id: string) => void; bestId?: string | null
}) {
  const byId = new Map(all.map((e) => [e.id, e]))
  const m = (e: Experiment, k: string) => {
    const v = e.metrics?.[k]
    if (v === undefined) return '–'
    return fmtMetric(v) + (e.interim && e.status !== 'COMPLETED' ? '*' : '')
  }
  const full = selected.length >= 4
  return (
    <>
      {/* Phone: cards */}
      <ul className="space-y-2 md:hidden">
        {rows.map((e) => {
          const checked = selected.includes(e.id)
          return (
            <li key={e.id} className={cn('rounded-lg border bg-card p-3', checked && 'border-primary/50 bg-primary-soft/40')}>
              <div className="flex items-start gap-3">
                <Checkbox checked={checked} disabled={!checked && full} onCheckedChange={() => onToggle(e.id)} aria-label={`Select ${e.code} for compare`} className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <Link to={`/p/${e.projectId}/experiments/${e.id}`} className="truncate font-semibold text-primary">{e.title}</Link>
                    <span className="shrink-0 text-xs text-muted-foreground">{e.code}</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <StatusBadge status={e.status} />
                    <span>LR {fmtParam(lrOf(e.parameters))}</span>
                    <span>Batch {fmtParam(e.parameters.batch_size)}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-1 text-center">
                    {(['accuracy', 'f1', 'auc', 'loss'] as const).map((k) => (
                      <div key={k} className="rounded bg-muted px-1 py-1">
                        <p className="text-[10px] uppercase text-muted-foreground">{k === 'accuracy' ? 'Acc' : k}</p>
                        <p className={cn('text-[13px] font-semibold tabular', k === 'accuracy' && e.id === bestId && 'text-primary')}>{m(e, k)}</p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{e.assignee ?? '–'} · {fmtDate(e.executedAt ?? e.createdAt)}</p>
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      {/* md+: table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="border-b text-left text-[13px] text-muted-foreground">
              <th className="w-10 py-2.5 pl-3" />
              <th className="py-2.5 font-medium">ID</th>
              <th className="py-2.5 font-medium">Experiment</th>
              <th className="py-2.5 font-medium">Status</th>
              <th className="py-2.5 font-medium">Parent</th>
              <th className="py-2.5 font-medium">LR</th>
              <th className="py-2.5 font-medium">Batch</th>
              <th className="py-2.5 font-medium">Other</th>
              <th className="py-2.5 pr-3 text-right font-medium">Accuracy</th>
              <th className="py-2.5 pr-3 text-right font-medium">F1</th>
              <th className="py-2.5 pr-3 text-right font-medium">AUC</th>
              <th className="py-2.5 pr-3 text-right font-medium">Loss</th>
              <th className="py-2.5 font-medium">Owner</th>
              <th className="py-2.5 pr-3 font-medium">Date</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => {
              const parent = byId.get(e.parentIds[0])
              const checked = selected.includes(e.id)
              return (
                <tr key={e.id} className={cn('border-b last:border-0 hover:bg-muted/50', checked && 'bg-muted/70')}>
                  <td className="py-2.5 pl-3">
                    <Checkbox checked={checked} disabled={!checked && full} onCheckedChange={() => onToggle(e.id)} aria-label={`Select ${e.code} for compare`} />
                  </td>
                  <td className="py-2.5 text-muted-foreground">{e.code}</td>
                  <td className="py-2.5"><Link to={`/p/${e.projectId}/experiments/${e.id}`} className="font-medium text-primary hover:underline">{e.title}</Link></td>
                  <td className="py-2.5"><StatusBadge status={e.status} /></td>
                  <td className="py-2.5 text-muted-foreground">{parent?.code ?? '–'}</td>
                  <td className="py-2.5 tabular">{fmtParam(lrOf(e.parameters))}</td>
                  <td className="py-2.5 tabular">{fmtParam(e.parameters.batch_size)}</td>
                  <td className="max-w-[140px] truncate py-2.5 text-muted-foreground" title={otherParams(e, parent)}>{otherParams(e, parent) || '–'}</td>
                  <td className={cn('py-2.5 pr-3 text-right font-semibold tabular', e.id === bestId && 'text-primary')}>{m(e, 'accuracy')}</td>
                  <td className="py-2.5 pr-3 text-right tabular">{m(e, 'f1')}</td>
                  <td className="py-2.5 pr-3 text-right tabular">{m(e, 'auc')}</td>
                  <td className="py-2.5 pr-3 text-right tabular">{m(e, 'loss')}</td>
                  <td className="whitespace-nowrap py-2.5">{e.assignee ?? '–'}</td>
                  <td className="whitespace-nowrap py-2.5 pr-3 text-muted-foreground">{fmtDate(e.executedAt ?? e.createdAt)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">* Interim value from a run that has not finished.</p>
    </>
  )
}
