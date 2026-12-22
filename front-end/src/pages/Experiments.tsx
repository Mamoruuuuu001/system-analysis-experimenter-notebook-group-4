import * as React from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Download, GitBranch, Info, Plus, Upload } from 'lucide-react'
import { PageFrame, useProjectId } from '@/layouts/AppShell'
import { useExperiments } from '@/hooks/queries'
import { useUi } from '@/store/ui'
import { api, errorMessage } from '@/lib/api'
import { STATUS, STATUS_ORDER } from '@/lib/status'
import type { Experiment, NodeStatus } from '@/lib/types'
import { BUILTIN_METRICS, bestExperiment, cn, downloadBlob, metricLabel } from '@/lib/utils'
import { EmptyState, ErrorState, PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/input'
import { Segmented } from '@/components/ui/tabs'
import { LoadingState } from '@/components/ui/spinner'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from '@/components/ui/dropdown'
import { BranchDialog } from '@/components/BranchDialog'
import { toast } from '@/components/toast'
import { Inspector } from '@/features/Inspector'
import { ExperimentTable } from '@/features/ExperimentTable'
import { StatusLegend } from '@/features/graph/StatusLegend'

const ExperimentGraph = React.lazy(() => import('@/features/graph/ExperimentGraph'))
const ForceGraph = React.lazy(() => import('@/features/graph/ForceGraph'))

type View = 'tree' | 'graph' | 'table'

function useMedia(query: string) {
  const [match, setMatch] = React.useState(() => window.matchMedia(query).matches)
  React.useEffect(() => {
    const mq = window.matchMedia(query)
    const fn = () => setMatch(mq.matches)
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
  }, [query])
  return match
}

export default function ExperimentsPage() {
  const pid = useProjectId()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const view = (params.get('view') as View) || 'tree'
  const selectedId = params.get('node')
  const { data, isLoading, error, refetch } = useExperiments(pid)
  const exps = React.useMemo(() => data ?? [], [data])
  const [metric, setMetric] = React.useState('accuracy')
  const [status, setStatus] = React.useState<'ALL' | NodeStatus>('ALL')
  const [sort, setSort] = React.useState<'code' | 'metric' | 'date' | 'status'>('code')
  const { compare, toggleCompare, setCompare } = useUi()
  const selectedCompare = compare[pid] ?? []
  const [branchFrom, setBranchFrom] = React.useState<Experiment | null | undefined>(undefined)
  const fileRef = React.useRef<HTMLInputElement>(null)
  const isXl = useMedia('(min-width: 1280px)')
  const isNarrow = useMedia('(max-width: 639px)')

  const setParam = (k: string, v: string | null) =>
    setParams((p) => { const n = new URLSearchParams(p); if (v === null) n.delete(k); else n.set(k, v); return n }, { replace: true })

  // Deep links: ?branch=<id> opens branch dialog, ?new=1 opens new-experiment dialog
  React.useEffect(() => {
    const b = params.get('branch')
    const n = params.get('new')
    if (b && exps.length) { setBranchFrom(exps.find((e) => e.id === b) ?? null); setParam('branch', null) }
    else if (n) { setBranchFrom(null); setParam('new', null) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, exps])

  const metricKeys = React.useMemo(() => {
    const s = new Set<string>(BUILTIN_METRICS)
    exps.forEach((e) => Object.keys(e.metrics ?? {}).forEach((k) => s.add(k)))
    return [...s]
  }, [exps])
  const best = bestExperiment(exps, metric)
  const visible = React.useMemo(() => (status === 'ALL' ? null : new Set(exps.filter((e) => e.status === status).map((e) => e.id))), [exps, status])
  const tableRows = React.useMemo(() => {
    const rows = status === 'ALL' ? [...exps] : exps.filter((e) => e.status === status)
    if (sort === 'metric') rows.sort((a, b) => (b.metrics?.[metric] ?? -Infinity) - (a.metrics?.[metric] ?? -Infinity))
    if (sort === 'date') rows.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    if (sort === 'status') rows.sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status))
    return rows
  }, [exps, status, sort, metric])
  const selected = exps.find((e) => e.id === selectedId) ?? null
  // Graph view on narrow screens: a click focuses the branch; details open on request,
  // so the sheet does not cover the graph.
  const [graphDetails, setGraphDetails] = React.useState(false)
  React.useEffect(() => { setGraphDetails(false) }, [selectedId])

  const exportAll = async (format: 'csv' | 'json' | 'md') => {
    try {
      const { blob, name } = await api.exportFile(pid, format)
      downloadBlob(blob, name)
    } catch (err) { toast.error('Export failed', errorMessage(err)) }
  }
  const onImport = async (files: FileList | null) => {
    if (!files?.length) return
    try {
      const r = await api.importFiles(pid, [...files])
      toast.success(`Imported ${r.imported} experiment${r.imported === 1 ? '' : 's'}`)
      refetch()
    } catch (err) { toast.error('Import failed', errorMessage(err)) }
    if (fileRef.current) fileRef.current.value = ''
  }

  const inspector = selected && view !== 'table' && (
    <Inspector
      exp={selected}
      all={exps}
      mode={view === 'graph' ? 'graph' : 'tree'}
      onClose={() => setParam('node', null)}
      onSelect={(id) => setParam('node', id)}
      onBranch={() => setBranchFrom(selected)}
      onCompare={() => {
        const ids = [selected.id, ...(selected.parentIds[0] ? [selected.parentIds[0]] : [])]
        setCompare(pid, ids)
        nav(`/p/${pid}/compare`)
      }}
      embedded={!isXl}
    />
  )

  return (
    <PageFrame crumbs={['Experiments']}>
      <PageHeader
        title="Experiments"
        description={isLoading ? 'Loading experiments…' : exps.length ? `${exps.length} experiments, branched from ${exps.filter((e) => !e.parentIds.length).length === 1 ? 'one baseline' : `${exps.filter((e) => !e.parentIds.length).length} roots`}` : 'No experiments yet'}
        actions={
          <>
            <Dropdown>
              <DropdownTrigger asChild>
                <Button variant="secondary" size="icon" aria-label="Import or export"><Download /></Button>
              </DropdownTrigger>
              <DropdownContent>
                <DropdownItem onSelect={() => exportAll('csv')}><Download /> Export tree as CSV</DropdownItem>
                <DropdownItem onSelect={() => exportAll('json')}><Download /> Export tree as JSON</DropdownItem>
                <DropdownItem onSelect={() => exportAll('md')}><Download /> Export Markdown files</DropdownItem>
                <DropdownItem onSelect={() => fileRef.current?.click()}><Upload /> Import .md files</DropdownItem>
              </DropdownContent>
            </Dropdown>
            <input ref={fileRef} type="file" accept=".md,text/markdown" multiple hidden onChange={(e) => onImport(e.target.files)} />
            <Button variant="outline" onClick={() => nav(`/p/${pid}/grid${best ? `/${best.id}` : ''}`)}>Grid search</Button>
            <Button onClick={() => setBranchFrom(null)}><Plus /> New experiment</Button>
          </>
        }
      />

      <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Segmented<View>
          value={view}
          onChange={(v) => setParam('view', v)}
          options={[{ value: 'tree', label: 'Tree' }, { value: 'graph', label: 'Graph' }, { value: 'table', label: 'Table' }]}
          className="w-full sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none sm:[&>button]:px-5"
        />
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <label className="flex items-center gap-2 text-sm font-medium">
            <span className="hidden sm:inline">{view === 'graph' ? 'Size by' : view === 'table' ? 'Sort by' : 'Metric'}</span>
            {view === 'table' ? (
              <NativeSelect aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="sm:w-44">
                <option value="code">ID</option>
                <option value="metric">{metricLabel(metric)}</option>
                <option value="date">Newest</option>
                <option value="status">Status</option>
              </NativeSelect>
            ) : (
              <NativeSelect aria-label="Metric" value={metric} onChange={(e) => setMetric(e.target.value)} className="sm:w-44">
                {metricKeys.map((k) => <option key={k} value={k}>{metricLabel(k)}</option>)}
              </NativeSelect>
            )}
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <span className="hidden sm:inline">Status</span>
            <NativeSelect aria-label="Status filter" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="sm:w-44">
              <option value="ALL">All statuses ({exps.length})</option>
              {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS[s].label} ({exps.filter((e) => e.status === s).length})</option>)}
            </NativeSelect>
          </label>
        </div>
      </div>

      {view === 'graph' && (
        <div className="mt-4 flex gap-3 rounded-lg border border-primary/15 bg-primary-soft px-4 py-3 text-[13px] leading-relaxed text-primary">
          <Info className="mt-0.5 size-4 shrink-0" />
          <p><b>What this view is for:</b> seeing how runs branch. Lines go from parent to child; the number on a dot is how many branches it has. Click a dot to zoom to its branch: the path back to the first run and the runs branched from it, with full titles and dates. Click empty space or press Esc to see all again. Bigger dots have more links and a higher {metricLabel(metric)}. Similar-parameter links can be turned on with the sliders icon.</p>
        </div>
      )}

      {error ? (
        <div className="mt-4"><ErrorState error={errorMessage(error)} onRetry={() => refetch()} /></div>
      ) : isLoading ? (
        <LoadingState label="Loading experiments…" className="mt-4 h-[480px] rounded-lg border bg-card" />
      ) : exps.length === 0 ? (
        <EmptyState
          className="mt-4" icon={GitBranch} title="No experiments yet"
          body="Start with a baseline. Every later run branches from it, so its history stays attached."
          action={<Button onClick={() => setBranchFrom(null)}><Plus /> Create baseline</Button>}
        />
      ) : view === 'table' ? (
        <div className="card mt-4 p-3 shadow-card sm:p-4">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground"><b className="text-foreground">{tableRows.length}</b> shown. Tick up to 4 rows to compare them.</p>
            <div className="flex gap-2">
              <Button disabled={selectedCompare.length < 2} onClick={() => nav(`/p/${pid}/compare`)} className="flex-1 sm:flex-none">
                Compare selected ({selectedCompare.length})
              </Button>
              <Button variant="secondary" onClick={() => exportAll('csv')}>Export CSV</Button>
            </div>
          </div>
          <ExperimentTable rows={tableRows} all={exps} selected={selectedCompare} onToggle={(id) => toggleCompare(pid, id)} bestId={best?.id} />
        </div>
      ) : (
        <div className="mt-4 flex gap-4">
          <div className="card min-w-0 flex-1 p-3 shadow-card sm:p-4">
            <React.Suspense fallback={<LoadingState className="h-[420px]" />}>
              {view === 'graph' ? (
                <ForceGraph
                  experiments={exps}
                  metric={metric}
                  selectedId={selectedId}
                  bestId={best?.id}
                  visibleIds={visible}
                  onSelect={(id) => setParam('node', id)}
                  className="h-[min(72dvh,620px)] min-h-[380px]"
                />
              ) : (
                <ExperimentGraph
                  experiments={exps}
                  direction={isNarrow ? 'LR' : 'TB'}
                  metric={metric}
                  selectedId={selectedId}
                  bestId={best?.id}
                  visibleIds={visible}
                  onSelect={(id) => setParam('node', id)}
                  className="h-[min(70dvh,560px)] min-h-[380px]"
                />
              )}
            </React.Suspense>
            {view === 'graph' && !isXl && selected && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm shadow-card">
                <span className="min-w-0 flex-1 truncate"><b>{selected.code}</b> · {selected.title}</span>
                <Button size="sm" variant="secondary" onClick={() => setGraphDetails(true)}>Details</Button>
                <Button size="sm" variant="ghost" onClick={() => setParam('node', null)}>Close</Button>
              </div>
            )}
            {view === 'tree' && <div className="mt-3"><StatusLegend /></div>}
          </div>
          {isXl && selected && (
            <aside className="card w-[320px] shrink-0 self-start overflow-hidden shadow-card animate-slide-up">{inspector}</aside>
          )}
        </div>
      )}

      {/* Inspector as bottom sheet below xl */}
      <Dialog
        open={!isXl && !!selected && view !== 'table' && (view !== 'graph' || graphDetails)}
        onOpenChange={(o) => { if (o) return; if (view === 'graph') setGraphDetails(false); else setParam('node', null) }}
      >
        {selected && (
          <DialogContent side="bottom" title={selected.title} className={cn('md:left-auto md:right-4 md:bottom-4 md:w-[380px] md:rounded-2xl')}>
            {inspector}
          </DialogContent>
        )}
      </Dialog>

      <BranchDialog
        open={branchFrom !== undefined}
        onOpenChange={(o) => !o && setBranchFrom(undefined)}
        parent={branchFrom ?? null}
        projectId={pid}
        onCreated={(e) => setParam('node', e.id)}
      />
    </PageFrame>
  )
}
