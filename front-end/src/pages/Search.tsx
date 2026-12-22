import * as React from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, SlidersHorizontal, SearchX } from 'lucide-react'
import { PageFrame, useProjectId } from '@/layouts/AppShell'
import { useExperiments, useProject, useSearch } from '@/hooks/queries'
import type { SearchParams } from '@/lib/api'
import { errorMessage } from '@/lib/api'
import { STATUS, STATUS_ORDER } from '@/lib/status'
import type { NodeStatus } from '@/lib/types'
import { BUILTIN_METRICS, cn, fmtDate, fmtMetric, metricLabel } from '@/lib/utils'
import { EmptyState, ErrorState, StatusBadge } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { LoadingState } from '@/components/ui/spinner'
import { Dialog, DialogBody, DialogContent, DialogFooter } from '@/components/ui/dialog'

function Highlight({ text, q }: { text: string; q: string }) {
  if (!q.trim()) return <>{text}</>
  const re = new RegExp(`(${q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig')
  return <>{text.split(re).map((part, i) => (i % 2 ? <mark key={i} className="rounded bg-orange-100 px-0.5 text-orange-700">{part}</mark> : part))}</>
}

const EMPTY_FILTERS: SearchParams = { status: [], assignee: '', from: '', to: '', metric: 'accuracy', mop: '>=', mvalue: '', param: '', pop: '<=', pvalue: '' }

function Filters({ value, onChange, owners, paramKeys }: { value: SearchParams; onChange: (v: SearchParams) => void; owners: string[]; paramKeys: string[] }) {
  const set = (patch: Partial<SearchParams>) => onChange({ ...value, ...patch })
  return (
    <div className="space-y-4">
      <Field label="Status" htmlFor="fstatus">
        <NativeSelect id="fstatus" value={value.status?.[0] ?? ''} onChange={(e) => set({ status: e.target.value ? [e.target.value as NodeStatus] : [] })}>
          <option value="">All statuses</option>
          {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
        </NativeSelect>
      </Field>
      <Field label="Owner" htmlFor="fowner">
        <NativeSelect id="fowner" value={value.assignee} onChange={(e) => set({ assignee: e.target.value })}>
          <option value="">All</option>
          {owners.map((o) => <option key={o}>{o}</option>)}
        </NativeSelect>
      </Field>
      <div>
        <p className="mb-1.5 text-[13px] font-medium text-muted-foreground">Date</p>
        <div className="grid grid-cols-2 gap-2">
          <Input type="date" aria-label="From date" value={value.from} onChange={(e) => set({ from: e.target.value })} />
          <Input type="date" aria-label="To date" value={value.to} onChange={(e) => set({ to: e.target.value })} />
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-medium text-muted-foreground">Metric</p>
        <div className="grid grid-cols-[1fr_64px_80px] gap-2">
          <NativeSelect aria-label="Metric" value={value.metric} onChange={(e) => set({ metric: e.target.value })}>
            {BUILTIN_METRICS.map((m) => <option key={m} value={m}>{metricLabel(m)}</option>)}
          </NativeSelect>
          <NativeSelect aria-label="Metric operator" value={value.mop} onChange={(e) => set({ mop: e.target.value })} className="px-2 pr-6">
            {['>=', '<=', '>', '<', '='].map((o) => <option key={o} value={o}>{o.replace('>=', '≥').replace('<=', '≤')}</option>)}
          </NativeSelect>
          <Input aria-label="Metric value" inputMode="decimal" placeholder="0.80" value={value.mvalue} onChange={(e) => set({ mvalue: e.target.value })} />
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-medium text-muted-foreground">Parameter</p>
        <div className="grid grid-cols-[1fr_64px_80px] gap-2">
          <NativeSelect aria-label="Parameter" value={value.param} onChange={(e) => set({ param: e.target.value })}>
            <option value="">Any</option>
            {paramKeys.map((k) => <option key={k}>{k}</option>)}
          </NativeSelect>
          <NativeSelect aria-label="Parameter operator" value={value.pop} onChange={(e) => set({ pop: e.target.value })} className="px-2 pr-6">
            {['<=', '>=', '<', '>', '='].map((o) => <option key={o} value={o}>{o.replace('>=', '≥').replace('<=', '≤')}</option>)}
          </NativeSelect>
          <Input aria-label="Parameter value" placeholder="0.01" value={value.pvalue} onChange={(e) => set({ pvalue: e.target.value })} />
        </div>
      </div>
    </div>
  )
}

export default function SearchPage() {
  const pid = useProjectId()
  const { data: project } = useProject(pid)
  const { data: exps } = useExperiments(pid)
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [text, setText] = React.useState(q)
  const [draft, setDraft] = React.useState<SearchParams>(EMPTY_FILTERS)
  const [applied, setApplied] = React.useState<SearchParams>(EMPTY_FILTERS)
  const [sort, setSort] = React.useState('newest')
  const [sheet, setSheet] = React.useState(false)
  React.useEffect(() => setText(q), [q])

  const activeFilters = React.useMemo(() => {
    const f: SearchParams = { ...applied }
    if (!f.mvalue) { delete f.metric; delete f.mop; delete f.mvalue }
    if (!f.param || f.pvalue === '') { delete f.param; delete f.pop; delete f.pvalue }
    return f
  }, [applied])
  const filterCount = [applied.status?.length, applied.assignee, applied.from || applied.to, applied.mvalue, applied.param && applied.pvalue].filter(Boolean).length
  const hasQuery = !!q.trim() || filterCount > 0
  const { data: results, isFetching, error } = useSearch(pid, { q, ...activeFilters, sort }, hasQuery)

  const owners = [...new Set((exps ?? []).map((e) => e.assignee).filter(Boolean) as string[])]
  const paramKeys = [...new Set((exps ?? []).flatMap((e) => Object.keys(e.parameters)))]
  const apply = () => { setApplied(draft); setSheet(false) }
  const reset = () => { setDraft(EMPTY_FILTERS); setApplied(EMPTY_FILTERS) }

  return (
    <PageFrame crumbs={['Search']}>
      <Link to={`/p/${pid}/experiments`} className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"><ArrowLeft className="size-4" /> Back to graph</Link>
      <Card className="mt-3">
        <CardContent>
          <h1 className="text-xl font-semibold tracking-tight">Search experiments</h1>
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); setParams(text ? { q: text } : {}) }}>
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Keyword, e.g. augmentation" aria-label="Search keyword" className="h-11 text-[15px]" autoFocus />
            <Button type="submit" size="lg">Search</Button>
          </form>
          <p className="mt-2 text-[13px] text-muted-foreground">Searches notes, titles and text attachments of every experiment in project {project?.name ?? ''}</p>
        </CardContent>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-[280px_1fr]">
        <Card className="hidden self-start lg:block">
          <CardContent>
            <div className="mb-3 flex items-center justify-between">
              <p className="font-semibold">Filter {filterCount > 0 && <span className="ml-1 inline-grid size-5 place-items-center rounded-full bg-primary text-[11px] text-white">{filterCount}</span>}</p>
              <button onClick={reset} className="text-sm text-primary underline underline-offset-2">Reset</button>
            </div>
            <Filters value={draft} onChange={setDraft} owners={owners} paramKeys={paramKeys} />
            <Button className="mt-5 w-full" onClick={apply}>Apply filters</Button>
          </CardContent>
        </Card>

        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm">
              {hasQuery ? <><b>{results?.length ?? 0} results</b>{q && <span className="text-muted-foreground"> for “{q}”</span>}</> : <span className="text-muted-foreground">Type a keyword or apply filters</span>}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" className="lg:hidden" onClick={() => setSheet(true)}>
                <SlidersHorizontal /> Filters{filterCount > 0 && ` (${filterCount})`}
              </Button>
              <label className="flex items-center gap-2 text-sm">
                <span className="hidden text-muted-foreground sm:inline">Sort:</span>
                <NativeSelect aria-label="Sort results" value={sort} onChange={(e) => setSort(e.target.value)} className="h-8 w-32">
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                  <option value="metric">Best metric</option>
                </NativeSelect>
              </label>
            </div>
          </div>
          {error ? <ErrorState error={errorMessage(error)} /> : !hasQuery ? (
            <EmptyState title="Find any run" body="Search by keyword in notes, or filter by status, owner, date, metric threshold and parameter range." />
          ) : isFetching && !results ? (
            <LoadingState label="Searching…" className="h-64" />
          ) : results?.length === 0 ? (
            <EmptyState icon={SearchX} title="No experiments match" body="Try another keyword or loosen the filters." />
          ) : (
            <ul className={cn('space-y-2 transition-opacity', isFetching && 'opacity-60')}>
              {results?.map(({ experiment: e, snippet }) => (
                <li key={e.id}>
                  <Link to={`/p/${pid}/experiments/${e.id}`} className="card block p-4 shadow-card transition-colors hover:border-primary/40">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 font-semibold"><Highlight text={e.title} q={q} /> <span className="font-normal text-muted-foreground">{e.code}</span></p>
                      <StatusBadge status={e.status} className="shrink-0" />
                    </div>
                    {(snippet || e.notes) && <p className="mt-1.5 line-clamp-2 text-sm text-foreground/85"><Highlight text={snippet || e.notes || ''} q={q} /></p>}
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
                      {e.metrics?.accuracy !== undefined ? (
                        <span>{e.interim && e.status !== 'COMPLETED' ? 'Interim accuracy' : 'Accuracy'} <b className="text-foreground">{fmtMetric(e.metrics.accuracy)}</b></span>
                      ) : <span>No results yet</span>}
                      {e.metrics?.f1 !== undefined && <span>F1 <b className="text-foreground">{fmtMetric(e.metrics.f1)}</b></span>}
                      <span>{e.status === 'PLANNED' ? `Assigned to ${e.assignee ?? '–'}` : e.assignee}</span>
                      <span>{e.status === 'PLANNED' ? `Created ${fmtDate(e.createdAt)}` : fmtDate(e.executedAt ?? e.createdAt)}</span>
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Dialog open={sheet} onOpenChange={setSheet}>
        <DialogContent side="bottom" title="Filter">
          <DialogBody><Filters value={draft} onChange={setDraft} owners={owners} paramKeys={paramKeys} /></DialogBody>
          <DialogFooter className="flex-row">
            <Button variant="secondary" className="flex-1" onClick={reset}>Reset</Button>
            <Button className="flex-1" onClick={apply}>Apply filters</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageFrame>
  )
}
