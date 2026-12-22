import * as React from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Plus, X } from 'lucide-react'
import { PageFrame, useProjectId } from '@/layouts/AppShell'
import { useExperiments, useGrid } from '@/hooks/queries'
import { errorMessage } from '@/lib/api'
import { STATUS } from '@/lib/status'
import type { Experiment } from '@/lib/types'
import { bestExperiment, cn, fmtMetric, fmtParam, lowerIsBetter, metricLabel, parseParam, uid } from '@/lib/utils'
import { EmptyState } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, NativeSelect } from '@/components/ui/input'
import { LoadingState } from '@/components/ui/spinner'
import { useAssignees } from '@/components/BranchDialog'
import { toast } from '@/components/toast'

interface Axis { key: string; name: string; values: string[] }

function ValueChips({ axis, onChange, onRemove }: { axis: Axis; onChange: (a: Axis) => void; onRemove: () => void }) {
  const [draft, setDraft] = React.useState('')
  const add = () => {
    const v = draft.trim()
    if (v && !axis.values.includes(v)) onChange({ ...axis, values: [...axis.values, v] })
    setDraft('')
  }
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <input value={axis.name} onChange={(e) => onChange({ ...axis, name: e.target.value })} aria-label="Grid parameter name" placeholder="parameter"
          className="min-w-0 flex-1 rounded bg-transparent text-sm font-semibold focus:bg-muted focus:outline-none" />
        <span className="text-[13px] text-muted-foreground">{axis.values.length} value{axis.values.length === 1 ? '' : 's'}</span>
        <button onClick={onRemove} className="rounded p-0.5 text-muted-foreground hover:text-red-600" aria-label={`Remove ${axis.name}`}><X className="size-4" /></button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {axis.values.map((v) => (
          <span key={v} className="group inline-flex h-9 items-center gap-1 rounded-md border border-primary/30 bg-primary-soft pl-3 pr-1.5 text-sm font-semibold text-primary tabular">
            {v}
            <button onClick={() => onChange({ ...axis, values: axis.values.filter((x) => x !== v) })} className="rounded p-0.5 opacity-60 hover:bg-primary/10 hover:opacity-100" aria-label={`Remove value ${v}`}>
              <X className="size-3" />
            </button>
          </span>
        ))}
        <form onSubmit={(e) => { e.preventDefault(); add() }} className="flex">
          <input value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={add} placeholder="+ value" aria-label={`Add value to ${axis.name}`}
            className="h-9 w-24 rounded-md border border-dashed border-primary/40 bg-card px-2 text-center text-sm placeholder:text-primary/60 focus:border-primary focus:outline-none" />
        </form>
      </div>
    </div>
  )
}

/** Heatmap of existing children laid out by two grid parameters. */
function Heatmap({ parent, children, rowKey, colKey, metric }: { parent: Experiment; children: Experiment[]; rowKey: string; colKey: string; metric: string }) {
  const rows = [...new Set(children.map((c) => String(c.parameters[rowKey])))].filter((x) => x !== 'undefined')
  const cols = [...new Set(children.map((c) => String(c.parameters[colKey])))].filter((x) => x !== 'undefined')
  const num = (a: string, b: string) => Number(a) - Number(b) || a.localeCompare(b)
  rows.sort((a, b) => -num(a, b)); cols.sort(num)
  const cell = (r: string, c: string) => children.find((e) => String(e.parameters[rowKey]) === r && String(e.parameters[colKey]) === c)
  const vals = children.map((c) => c.metrics?.[metric]).filter((v): v is number => v !== undefined)
  const min = Math.min(...vals), max = Math.max(...vals)
  const best = bestExperiment(children, metric)
  const t = (v: number) => (max > min ? (lowerIsBetter(metric) ? (max - v) / (max - min) : (v - min) / (max - min)) : 1)
  if (!rows.length || !cols.length) return <p className="py-10 text-center text-sm text-muted-foreground">No child runs of {parent.code} vary both {rowKey} and {colKey} yet.</p>
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[420px] gap-2" style={{ gridTemplateColumns: `minmax(72px,auto) repeat(${cols.length}, minmax(92px,1fr))` }}>
        <div className="self-end pb-1 text-[13px] font-medium text-muted-foreground">{rowKey} \ {colKey}</div>
        {cols.map((c) => <div key={c} className="pb-1 text-center text-sm font-medium text-muted-foreground tabular">{c}</div>)}
        {rows.map((r) => (
          <React.Fragment key={r}>
            <div className="self-center text-sm font-semibold tabular">{r}</div>
            {cols.map((c) => {
              const e = cell(r, c)
              const v = e?.metrics?.[metric]
              const final = e?.status === 'COMPLETED' && v !== undefined
              const k = v !== undefined ? t(v) : 0
              const Icon = e ? STATUS[e.status].icon : null
              return e ? (
                <Link
                  key={c} to={`/p/${parent.projectId}/experiments/${e.id}`}
                  className={cn('grid min-h-[72px] place-content-center rounded-md border-2 p-2 text-center transition-transform hover:scale-[1.02]', !final && 'border-dashed', e.id === best?.id && 'border-primary ring-2 ring-primary/30')}
                  style={final ? { background: `hsl(210 ${55 + k * 34}% ${88 - k * 58}%)`, borderColor: e.id === best?.id ? undefined : 'transparent', color: k > 0.55 ? '#fff' : '#0b4a8b' } : { borderColor: '#d1d5db' }}
                >
                  <span className="text-lg font-semibold tabular">{v !== undefined ? fmtMetric(v) : '–'}</span>
                  <span className="mt-0.5 inline-flex items-center justify-center gap-1 text-[11px] opacity-85">
                    {final ? (e.id === best?.id ? `best ${metricLabel(metric).toLowerCase()}` : metricLabel(metric).toLowerCase()) : <>{Icon && <Icon className="size-3" />}{STATUS[e.status].label}{v !== undefined && ', interim'}</>}
                  </span>
                </Link>
              ) : (
                <div key={c} className="grid min-h-[72px] place-content-center rounded-md border-2 border-dashed border-muted text-xs text-muted-foreground">not in grid</div>
              )
            })}
          </React.Fragment>
        ))}
      </div>
      {vals.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-[13px] text-muted-foreground">
          <span>{metricLabel(metric)} {fmtMetric(lowerIsBetter(metric) ? max : min)}</span>
          <span className="h-2.5 w-40 rounded-full" style={{ background: 'linear-gradient(90deg, hsl(210 55% 88%), hsl(210 89% 30%))' }} />
          <span>{fmtMetric(lowerIsBetter(metric) ? min : max)}</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-3.5 rounded border-2 border-dashed border-gray-300" /> Not final</span>
        </div>
      )}
      {best && (
        <div className="mt-4 flex flex-col gap-1 rounded-lg border-2 border-primary/70 bg-primary-soft px-4 py-3 text-sm text-primary sm:flex-row sm:items-center sm:justify-between">
          <p><b>Best so far:</b> {rowKey} {fmtParam(best.parameters[rowKey])}, {colKey} {fmtParam(best.parameters[colKey])}, {metricLabel(metric).toLowerCase()} {fmtMetric(best.metrics[metric])} ({children.filter((c) => c.status === 'COMPLETED').length} of {children.length} done)</p>
          <Link to={`/p/${parent.projectId}/experiments/${best.id}`} className="font-medium underline underline-offset-2">Open node</Link>
        </div>
      )}
    </div>
  )
}

/** With no run chosen: the run with the most children (an existing grid), else the best run. */
function defaultGridParent(exps: Experiment[]): Experiment | undefined {
  const withGrid = exps.filter((e) => e.childIds.length >= 4).sort((a, b) => b.childIds.length - a.childIds.length)
  return withGrid[0] ?? bestExperiment(exps) ?? exps[0]
}

export default function GridSearch() {
  const pid = useProjectId()
  const { expId } = useParams()
  const nav = useNavigate()
  const { data: exps, isLoading } = useExperiments(pid)
  const grid = useGrid(pid)
  const assignees = useAssignees(pid)
  const parent = exps?.find((e) => e.id === expId) ?? (exps ? defaultGridParent(exps) : undefined)
  const [axes, setAxes] = React.useState<Axis[]>([])
  const [assignee, setAssignee] = React.useState('')
  const [seedMode, setSeedMode] = React.useState('1')
  const [metric, setMetric] = React.useState('accuracy')

  React.useEffect(() => {
    if (!parent) return
    const num = Object.entries(parent.parameters).filter(([, v]) => typeof v === 'number').slice(0, 2)
    setAxes(num.map(([k, v]) => {
      const n = Number(v)
      const vals = k.includes('rate') || n < 1 ? [n * 10, n, n / 10] : [n / 2, n, n * 2]
      return { key: uid(), name: k, values: vals.map((x) => String(+x.toPrecision(3))) }
    }))
    setAssignee(parent.assignee ?? '')
  }, [parent?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading) return <PageFrame crumbs={['Experiments', 'Grid search']}><LoadingState label="Loading grid search…" className="h-96" /></PageFrame>
  if (!parent || !exps) return <PageFrame crumbs={['Experiments', 'Grid search']}><EmptyState title="No experiment to search from" body="Create a baseline experiment first." /></PageFrame>

  const seeds = seedMode === '1' ? [parent.seed ?? 42] : seedMode === '3' ? [parent.seed ?? 42, 7, 123] : [parent.seed ?? 42, 7, 123, 2024, 31337]
  const validAxes = axes.filter((a) => a.name.trim() && a.values.length)
  const combos = validAxes.reduce((n, a) => n * a.values.length, validAxes.length ? 1 : 0)
  const total = combos * seeds.length
  const inherited = Object.entries(parent.parameters).filter(([k]) => !validAxes.some((a) => a.name === k))
  const children = exps.filter((e) => e.parentIds.includes(parent.id))
  const metricKeys = [...new Set(children.flatMap((c) => Object.keys(c.metrics ?? {})))]
  const [rowKey, colKey] = [validAxes[0]?.name ?? 'learning_rate', validAxes[1]?.name ?? 'batch_size']

  const create = () => {
    const body = {
      grid: Object.fromEntries(validAxes.map((a) => [a.name, a.values.map((v) => parseParam(v) as string | number)])),
      seeds, assignee: assignee || undefined,
    }
    grid.mutate({ id: parent.id, body }, {
      onSuccess: (r) => toast.success(`Created ${r.length} planned runs`, `All branched from ${parent.code}.`),
      onError: (err) => toast.error('Grid not created', errorMessage(err)),
    })
  }

  return (
    <PageFrame crumbs={['Experiments', 'Grid search']}>
      <Link to={`/p/${pid}/experiments?view=tree&node=${parent.id}`} className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"><ArrowLeft className="size-4" /> Back to graph</Link>
      <Card className="mt-3">
        <CardContent className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight">Grid search from {parent.code}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">Try every combination of parameter values at once. Each combination becomes one child node.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <NativeSelect aria-label="Parent experiment" value={parent.id} onChange={(e) => nav(`/p/${pid}/grid/${e.target.value}`)} className="sm:w-56">
              {exps.map((e) => <option key={e.id} value={e.id}>{e.code} {e.title}</option>)}
            </NativeSelect>
            <span className="whitespace-nowrap rounded-md border bg-muted px-3 py-1.5 text-center text-[13px] font-medium">New nodes start as Planned</span>
          </div>
        </CardContent>
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <Card className="self-start">
          <CardHeader><CardTitle>1. Set up the parameter grid</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            {axes.map((a) => (
              <ValueChips key={a.key} axis={a} onChange={(na) => setAxes(axes.map((x) => (x.key === a.key ? na : x)))} onRemove={() => setAxes(axes.filter((x) => x.key !== a.key))} />
            ))}
            <Button variant="outline" size="sm" className="border-dashed" onClick={() => setAxes([...axes, { key: uid(), name: '', values: [] }])}><Plus /> Add parameter to grid</Button>
            <p className="rounded-md bg-muted px-3 py-2.5 text-[13px] leading-relaxed">
              <b>Inherited from parent:</b> {inherited.map(([k, v]) => `${k} ${fmtParam(v)}`).join(', ') || 'nothing else'}
              {parent.seed != null && `, random seed ${parent.seed}`}{parent.version && `, version ${parent.version}`}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Assigned to" htmlFor="gassignee">
                <NativeSelect id="gassignee" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
                  <option value="">Unassigned</option>
                  {assignees.map((a) => <option key={a}>{a}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Repeat per seed" htmlFor="gseed">
                <NativeSelect id="gseed" value={seedMode} onChange={(e) => setSeedMode(e.target.value)}>
                  <option value="1">1 seed ({parent.seed ?? 42})</option>
                  <option value="3">3 seeds</option>
                  <option value="5">5 seeds</option>
                </NativeSelect>
              </Field>
            </div>
            <div className="flex flex-col gap-3 rounded-lg border-2 border-primary/70 bg-primary-soft p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-primary">
                <p className="text-lg font-semibold tabular">{validAxes.map((a) => a.values.length).join(' × ') || '0'}{seeds.length > 1 && ` × ${seeds.length} seeds`} = {total} runs</p>
                <p className="text-sm">{total} new child node{total === 1 ? '' : 's'}, one run each</p>
              </div>
              <Button size="lg" onClick={create} disabled={total === 0 || total > 100 || grid.isPending}>{grid.isPending ? 'Creating…' : `Create ${total} runs`}</Button>
            </div>
            {total > 100 && <p className="text-xs text-red-600">That is a lot of runs. Keep a single grid under 100 combinations.</p>}
          </CardContent>
        </Card>

        <Card className="self-start">
          <CardHeader>
            <CardTitle>2. Monitor grid results</CardTitle>
            <label className="flex items-center gap-2 text-sm font-medium">
              <span className="hidden sm:inline">Color by</span>
              <NativeSelect aria-label="Color by" value={metric} onChange={(e) => setMetric(e.target.value)} className="w-36">
                {(metricKeys.length ? metricKeys : ['accuracy']).map((k) => <option key={k} value={k}>{metricLabel(k)}</option>)}
              </NativeSelect>
            </label>
          </CardHeader>
          <CardContent>
            <Heatmap parent={parent} children={children} rowKey={rowKey} colKey={colKey} metric={metric} />
            <p className="mt-3 text-xs text-muted-foreground">The darker the blue, the better the result. A thick border marks the best result. Tap a cell to open that run.</p>
          </CardContent>
        </Card>
      </div>
    </PageFrame>
  )
}

