import * as React from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ChevronDown, Download, FileText, MoreHorizontal, Plus, Table2, Trash2, X } from 'lucide-react'
import { PageFrame, useProjectId } from '@/layouts/AppShell'
import { useDeleteExperiment, useExperiment, useExperiments, useTransition, useUpdateExperiment } from '@/hooks/queries'
import { api, errorMessage } from '@/lib/api'
import { STATUS, TRANSITIONS, TRANSITION_LABEL } from '@/lib/status'
import type { Experiment, NodeStatus, ParamValue, ResultTable, TextAttachment } from '@/lib/types'
import { BUILTIN_METRICS, cn, downloadBlob, fmtDateTime, metricLabel, parseParam, uid } from '@/lib/utils'
import { ErrorState, StatusBadge } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, Input, Textarea } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { LoadingState } from '@/components/ui/spinner'
import { Dropdown, DropdownContent, DropdownItem, DropdownLabel, DropdownSeparator, DropdownTrigger } from '@/components/ui/dropdown'
import { Dialog, DialogBody, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { BranchDialog } from '@/components/BranchDialog'
import { toast } from '@/components/toast'

interface Draft {
  title: string
  algorithm: string
  version: string
  seed: string
  assignee: string
  notes: string
  progress: number
  interim: boolean
  params: { key: string; name: string; value: string }[]
  metrics: { key: string; name: string; value: string }[]
  tables: ResultTable[]
  attachments: TextAttachment[]
}

function toDraft(e: Experiment): Draft {
  const metricNames = [...BUILTIN_METRICS, ...Object.keys(e.metrics ?? {}).filter((k) => !BUILTIN_METRICS.includes(k as never))]
  return {
    title: e.title,
    algorithm: e.algorithm ?? '',
    version: e.version ?? '',
    seed: e.seed != null ? String(e.seed) : '',
    assignee: e.assignee ?? '',
    notes: e.notes ?? '',
    progress: e.progress ?? 0,
    interim: !!e.interim,
    params: Object.entries(e.parameters ?? {}).map(([name, v]) => ({ key: uid(), name, value: String(v) })),
    metrics: metricNames.map((name) => ({ key: name, name, value: e.metrics?.[name] !== undefined ? String(e.metrics[name]) : '' })),
    tables: structuredClone(e.tables ?? []),
    attachments: structuredClone(e.attachments ?? []),
  }
}

function draftToPatch(d: Draft) {
  const parameters: Record<string, ParamValue> = {}
  d.params.forEach((p) => p.name.trim() && (parameters[p.name.trim()] = parseParam(p.value)))
  const metrics: Record<string, number> = {}
  d.metrics.forEach((m) => {
    const v = m.value.trim()
    if (m.name.trim() && v !== '' && !Number.isNaN(Number(v))) metrics[m.name.trim()] = Number(v)
  })
  return {
    title: d.title.trim(), algorithm: d.algorithm || null, version: d.version || null,
    seed: d.seed === '' ? null : Number(d.seed), assignee: d.assignee || null, notes: d.notes,
    progress: d.progress, interim: d.interim, parameters, metrics, tables: d.tables, attachments: d.attachments,
  }
}

const LIFECYCLE: NodeStatus[] = ['PLANNED', 'IN_PROGRESS', 'COMPLETED']

function Lifecycle({ status }: { status: NodeStatus }) {
  const reached = (s: NodeStatus) => LIFECYCLE.indexOf(s) <= LIFECYCLE.indexOf(status)
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-[13px]">
      {LIFECYCLE.map((s, i) => {
        const meta = STATUS[s]
        const Icon = meta.icon
        const current = s === status
        return (
          <React.Fragment key={s}>
            {i > 0 && <ArrowRight className="size-3.5 text-muted-foreground" />}
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium',
                current ? 'border-transparent text-white' : reached(s) && status !== 'PAUSED' && status !== 'ABANDONED' ? meta.badge : 'border-dashed text-muted-foreground',
              )}
              style={current ? { background: meta.color } : undefined}
            >
              <Icon className="size-3.5" /> {meta.label}{current && ' (current)'}
            </span>
          </React.Fragment>
        )
      })}
      <span className="mx-1 hidden h-4 w-px bg-border sm:block" />
      {(['PAUSED', 'ABANDONED'] as NodeStatus[]).map((s) => {
        const meta = STATUS[s]
        const Icon = meta.icon
        const current = s === status
        return (
          <span key={s} className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium', current ? 'border-transparent text-white' : meta.badge)} style={current ? { background: meta.color } : undefined}>
            <Icon className="size-3.5" /> {meta.label}{current && ' (current)'}
          </span>
        )
      })}
      <span className="w-full text-muted-foreground sm:ml-1 sm:w-auto">Completing with no results makes it Abandoned</span>
    </div>
  )
}

function TableEditor({ table, onChange, onRemove }: { table: ResultTable; onChange: (t: ResultTable) => void; onRemove: () => void }) {
  const setCell = (r: number, c: number, v: string) => onChange({ ...table, rows: table.rows.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)) })
  const setCol = (c: number, v: string) => onChange({ ...table, columns: table.columns.map((x, j) => (j === c ? v : x)) })
  const cellCls = 'w-full min-w-[72px] rounded border border-transparent bg-transparent px-2 py-1.5 text-sm hover:border-input focus:border-primary focus:bg-card focus:outline-none'
  return (
    <div className="rounded-lg border">
      <div className="flex items-center justify-between gap-2 border-b bg-muted/40 px-3 py-2">
        <input value={table.title} onChange={(e) => onChange({ ...table, title: e.target.value })} aria-label="Table title" className="min-w-0 flex-1 bg-transparent text-sm font-semibold focus:outline-none" />
        <div className="flex shrink-0 gap-1">
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange({ ...table, columns: [...table.columns, `col ${table.columns.length + 1}`], rows: table.rows.map((r) => [...r, '']) })}>+ Col</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange({ ...table, rows: [...table.rows, table.columns.map(() => '')] })}>+ Row</Button>
          <Button type="button" size="icon-sm" variant="ghost" onClick={onRemove} aria-label="Remove table"><Trash2 className="text-red-500" /></Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b">
              {table.columns.map((c, j) => (
                <th key={j} className="px-1 py-1 text-left font-medium text-muted-foreground">
                  <input value={c} onChange={(e) => setCol(j, e.target.value)} aria-label={`Column ${j + 1} name`} className={cn(cellCls, 'font-medium text-muted-foreground')} />
                </th>
              ))}
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, i) => (
              <tr key={i} className="border-b last:border-0">
                {row.map((cell, j) => (
                  <td key={j} className="px-1 py-0.5">
                    <input value={cell} onChange={(e) => setCell(i, j, e.target.value)} aria-label={`Row ${i + 1} ${table.columns[j]}`} className={cn(cellCls, 'tabular')} />
                  </td>
                ))}
                <td className="px-1">
                  <button type="button" onClick={() => onChange({ ...table, rows: table.rows.filter((_, k) => k !== i) })} className="rounded p-1 text-muted-foreground hover:text-red-600" aria-label={`Remove row ${i + 1}`}>
                    <X className="size-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function ExperimentDetail() {
  const pid = useProjectId()
  const { expId } = useParams()
  const nav = useNavigate()
  const { data: exp, isLoading, error, refetch } = useExperiment(expId)
  const { data: all } = useExperiments(pid)
  const update = useUpdateExperiment(pid)
  const transition = useTransition(pid)
  const del = useDeleteExperiment(pid)
  const [draft, setDraft] = React.useState<Draft | null>(null)
  const [base, setBase] = React.useState<string>('')
  const [branchOpen, setBranchOpen] = React.useState(false)
  const [confirmDelete, setConfirmDelete] = React.useState(false)

  React.useEffect(() => {
    if (exp) {
      const d = toDraft(exp)
      setDraft(d)
      setBase(JSON.stringify(draftToPatch(d)))
    }
  }, [exp])

  const dirty = !!draft && JSON.stringify(draftToPatch(draft)) !== base
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d))

  React.useEffect(() => {
    const fn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault() }
    window.addEventListener('beforeunload', fn)
    return () => window.removeEventListener('beforeunload', fn)
  }, [dirty])

  if (error) return <PageFrame crumbs={['Experiments']}><ErrorState error={errorMessage(error)} onRetry={() => refetch()} /></PageFrame>
  if (isLoading || !exp || !draft) return <PageFrame crumbs={['Experiments']}><LoadingState label="Loading experiment…" className="h-[480px]" /></PageFrame>

  const parent = all?.find((e) => e.id === exp.parentIds[0])
  const children = (all ?? []).filter((e) => exp.childIds.includes(e.id))
  const sources = exp.parameterSources ?? {}

  const save = (after?: () => void) => {
    update.mutate(
      { id: exp.id, patch: draftToPatch(draft) },
      {
        onSuccess: () => { toast.success('Saved', `${exp.code} updated and written to ${exp.code}.md`); after?.() },
        onError: (err) => toast.error('Could not save', errorMessage(err)),
      },
    )
  }

  const doTransition = (to: NodeStatus) => {
    const run = () =>
      transition.mutate(
        { id: exp.id, to },
        {
          onSuccess: (r) => {
            if (r.notice === 'NO_RESULTS_ABANDONED') toast.info('Marked as Abandoned', 'No results were recorded, so this run cannot be Completed.')
            else toast.success(`Status: ${STATUS[r.experiment.status].label}`)
          },
          onError: (err) => toast.error('Status not changed', errorMessage(err)),
        },
      )
    if (dirty) save(run)
    else run()
  }

  const downloadBranch = async (format: 'json' | 'csv' | 'md') => {
    try {
      const { blob, name } = await api.exportFile(pid, format, exp.id)
      downloadBlob(blob, name)
    } catch (err) { toast.error('Download failed', errorMessage(err)) }
  }
  const BRANCH_FORMATS = [
    { format: 'json', label: 'JSON' },
    { format: 'csv', label: 'CSV' },
    { format: 'md', label: 'Markdown' },
  ] as const

  const nexts = TRANSITIONS[exp.status]
  const sm = STATUS[exp.status]

  return (
    <PageFrame crumbs={[<Link key="e" to={`/p/${pid}/experiments`} className="hover:underline">Experiments</Link>, `${exp.code} ${exp.title}`]}>
      <Link to={`/p/${pid}/experiments?view=tree&node=${exp.id}`} className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
        <ArrowLeft className="size-4" /> Back to tree <span className="text-muted-foreground">/ {exp.code}</span>
      </Link>

      {/* Header */}
      <Card className="mt-3">
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-start 2xl:justify-between">
            <div className="min-w-0">
              <input
                value={draft.title} onChange={(e) => set('title', e.target.value)} aria-label="Experiment title"
                className="w-full rounded-md bg-transparent text-xl font-semibold tracking-tight hover:bg-muted/60 focus:bg-muted/60 focus:outline-none sm:text-2xl"
              />
              <p className="mt-0.5 text-sm text-muted-foreground">
                {exp.code}
                {parent ? <>, branched from <Link to={`/p/${pid}/experiments/${parent.id}`} className="text-primary underline underline-offset-2">{parent.code} {parent.title}</Link></> : ', root experiment'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Dropdown>
                <DropdownTrigger asChild>
                  <Button variant="secondary" className={cn('min-w-[150px] justify-between', sm.badge)} disabled={transition.isPending}>
                    {sm.label} <ChevronDown />
                  </Button>
                </DropdownTrigger>
                <DropdownContent align="start">
                  <DropdownLabel>Move to</DropdownLabel>
                  {nexts.length === 0 && <DropdownItem disabled>Completed runs are final</DropdownItem>}
                  {nexts.map((s) => {
                    const Icon = STATUS[s].icon
                    return (
                      <DropdownItem key={s} onSelect={() => doTransition(s)}>
                        <Icon style={{ color: STATUS[s].color }} className="!text-current" /> {TRANSITION_LABEL[s] ?? STATUS[s].label}
                        {s === 'IN_PROGRESS' && exp.status !== 'PLANNED' && ' (resume)'}
                      </DropdownItem>
                    )
                  })}
                </DropdownContent>
              </Dropdown>
              <Dropdown>
                <DropdownTrigger asChild>
                  <Button variant="secondary" className="hidden sm:inline-flex"><Download /> Download branch <ChevronDown /></Button>
                </DropdownTrigger>
                <DropdownContent>
                  {BRANCH_FORMATS.map((f) => (
                    <DropdownItem key={f.format} onSelect={() => downloadBranch(f.format)}><Download /> {f.label}</DropdownItem>
                  ))}
                </DropdownContent>
              </Dropdown>
              <Button variant="outline" onClick={() => nav(`/p/${pid}/grid/${exp.id}`)}>Grid search</Button>
              <Button onClick={() => setBranchOpen(true)}>Branch experiment</Button>
              <Dropdown>
                <DropdownTrigger asChild><Button variant="ghost" size="icon" aria-label="More actions"><MoreHorizontal /></Button></DropdownTrigger>
                <DropdownContent>
                  {BRANCH_FORMATS.map((f) => (
                    <DropdownItem key={f.format} className="sm:hidden" onSelect={() => downloadBranch(f.format)}><Download /> Download branch as {f.label}</DropdownItem>
                  ))}
                  <div className="sm:hidden"><DropdownSeparator /></div>
                  <DropdownItem className="text-red-600" onSelect={() => setConfirmDelete(true)}><Trash2 className="!text-red-500" /> Delete experiment</DropdownItem>
                </DropdownContent>
              </Dropdown>
            </div>
          </div>
          <Lifecycle status={exp.status} />
          {exp.status === 'IN_PROGRESS' && (
            <div className="flex flex-col gap-2 rounded-md bg-orange-50 px-3 py-2.5 sm:flex-row sm:items-center">
              <label htmlFor="progress" className="text-sm font-medium text-orange-800">Run progress</label>
              <input id="progress" type="range" min={0} max={100} step={1} value={draft.progress} onChange={(e) => set('progress', Number(e.target.value))} className="flex-1 accent-orange-600" />
              <span className="w-12 text-right text-sm font-semibold text-orange-800 tabular">{draft.progress}%</span>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Metadata</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <Field label="Random seed" htmlFor="seed"><Input id="seed" inputMode="numeric" value={draft.seed} onChange={(e) => set('seed', e.target.value.replace(/[^\d-]/g, ''))} /></Field>
              <Field label="Software version" htmlFor="ver"><Input id="ver" value={draft.version} onChange={(e) => set('version', e.target.value)} /></Field>
              <Field label="Algorithm" htmlFor="algo"><Input id="algo" value={draft.algorithm} onChange={(e) => set('algorithm', e.target.value)} /></Field>
              <Field label="Owner" htmlFor="owner"><Input id="owner" value={draft.assignee} onChange={(e) => set('assignee', e.target.value)} /></Field>
              <Field label="Created"><Input readOnly value={fmtDateTime(exp.createdAt)} className="bg-muted/40" /></Field>
              <Field label={exp.completedAt ? 'Completed (locked)' : 'Executed'}><Input readOnly value={fmtDateTime(exp.completedAt ?? exp.executedAt)} className="bg-muted/40" /></Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Parameters</CardTitle>
              <Button variant="outline" size="sm" onClick={() => set('params', [...draft.params, { key: uid(), name: '', value: '' }])}><Plus /> Add</Button>
            </CardHeader>
            <CardContent>
              {exp.status === 'COMPLETED' && (
                <p className="mb-3 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                  This run is completed. To try new values, <button onClick={() => setBranchOpen(true)} className="font-medium text-primary underline">branch it</button> so the result stays tied to the settings that produced it.
                </p>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-[13px] text-muted-foreground">
                      <th className="py-2 pr-2 font-medium">Name</th>
                      <th className="py-2 pr-2 font-medium">Value</th>
                      <th className="py-2 font-medium">Source</th>
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {draft.params.map((p) => {
                      const src = sources[p.name]
                      return (
                        <tr key={p.key} className="border-b last:border-0">
                          <td className="py-1 pr-2">
                            <input value={p.name} onChange={(e) => set('params', draft.params.map((x) => (x.key === p.key ? { ...x, name: e.target.value } : x)))} aria-label="Parameter name" placeholder="name"
                              className="w-full min-w-[96px] rounded border border-transparent px-2 py-1.5 hover:border-input focus:border-primary focus:outline-none" />
                          </td>
                          <td className="py-1 pr-2">
                            <input value={p.value} onChange={(e) => set('params', draft.params.map((x) => (x.key === p.key ? { ...x, value: e.target.value } : x)))} aria-label={`Value of ${p.name}`} placeholder="value"
                              className="w-full min-w-[72px] rounded border border-transparent px-2 py-1.5 font-semibold tabular hover:border-input focus:border-primary focus:outline-none" />
                          </td>
                          <td className="whitespace-nowrap py-1 text-[13px]">
                            {src === 'changed' ? <span className="rounded bg-fuchsia-50 px-1.5 py-0.5 text-changed">Changed</span>
                              : src === 'new' ? <span className="rounded bg-primary-soft px-1.5 py-0.5 text-primary">New</span>
                              : src === 'inherited' && parent ? <span className="text-muted-foreground">Inherited from {parent.code}</span>
                              : <span className="text-muted-foreground">{parent ? 'New' : 'Root'}</span>}
                          </td>
                          <td>
                            <button onClick={() => set('params', draft.params.filter((x) => x.key !== p.key))} className="rounded p-1 text-muted-foreground hover:text-red-600" aria-label={`Remove ${p.name}`}><X className="size-4" /></button>
                          </td>
                        </tr>
                      )
                    })}
                    {draft.params.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-muted-foreground">No parameters yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {children.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Branches from this run</CardTitle></CardHeader>
              <CardContent className="space-y-1.5">
                {children.map((c) => (
                  <Link key={c.id} to={`/p/${pid}/experiments/${c.id}`} className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 hover:bg-muted">
                    <span className="truncate text-sm font-medium">{c.title} <span className="font-normal text-muted-foreground">{c.code}</span></span>
                    <StatusBadge status={c.status} />
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Results: metrics</CardTitle>
              <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
                <Checkbox checked={draft.interim} onCheckedChange={(v) => set('interim', !!v)} /> Interim values
              </label>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {draft.metrics.map((m) => {
                  const builtin = BUILTIN_METRICS.includes(m.name as never)
                  return (
                    <div key={m.key} className="rounded-md bg-primary-soft px-3 py-2 focus-within:ring-2 focus-within:ring-primary/30">
                      {builtin ? (
                        <label htmlFor={`m-${m.key}`} className="block text-xs text-primary/80">{metricLabel(m.name)}</label>
                      ) : (
                        <input value={m.name} onChange={(e) => set('metrics', draft.metrics.map((x) => (x.key === m.key ? { ...x, name: e.target.value } : x)))} aria-label="Metric name" placeholder="metric name"
                          className="w-full bg-transparent text-xs text-primary/80 placeholder:text-primary/40 focus:outline-none" />
                      )}
                      <input
                        id={`m-${m.key}`} inputMode="decimal" value={m.value} placeholder="–"
                        onChange={(e) => set('metrics', draft.metrics.map((x) => (x.key === m.key ? { ...x, value: e.target.value.replace(/[^\d.eE-]/g, '') } : x)))}
                        className="w-full bg-transparent text-xl font-semibold text-primary tabular placeholder:text-primary/30 focus:outline-none"
                      />
                    </div>
                  )
                })}
                <button onClick={() => set('metrics', [...draft.metrics, { key: uid(), name: '', value: '' }])} className="grid min-h-[60px] place-items-center rounded-md border border-dashed border-primary/30 text-sm font-medium text-primary hover:bg-primary-soft">
                  + Metric
                </button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Free tables</CardTitle>
              <Button variant="secondary" size="sm" onClick={() => set('tables', [...draft.tables, { id: uid(), title: 'Results per class', columns: ['Class', 'Precision', 'Recall'], rows: [['', '', '']] }])}>
                <Table2 /> Table
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {draft.tables.length === 0 && <p className="text-sm text-muted-foreground">Add a table for custom results (per class, per dataset, timings…).</p>}
              {draft.tables.map((t) => (
                <TableEditor key={t.id} table={t} onChange={(nt) => set('tables', draft.tables.map((x) => (x.id === t.id ? nt : x)))} onRemove={() => set('tables', draft.tables.filter((x) => x.id !== t.id))} />
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Textarea value={draft.notes} onChange={(e) => set('notes', e.target.value)} rows={4} aria-label="Notes" placeholder="What did you observe? What should the next branch try?" />
              {draft.attachments.map((a) => (
                <div key={a.id} className="rounded-lg border">
                  <div className="flex items-center gap-2 border-b bg-muted/40 px-3 py-1.5">
                    <FileText className="size-4 text-muted-foreground" />
                    <input value={a.title} onChange={(e) => set('attachments', draft.attachments.map((x) => (x.id === a.id ? { ...x, title: e.target.value } : x)))} aria-label="Attachment title" className="min-w-0 flex-1 bg-transparent text-sm font-medium focus:outline-none" />
                    <button onClick={() => set('attachments', draft.attachments.filter((x) => x.id !== a.id))} className="rounded p-1 text-muted-foreground hover:text-red-600" aria-label="Remove attachment"><Trash2 className="size-4" /></button>
                  </div>
                  <textarea value={a.content} onChange={(e) => set('attachments', draft.attachments.map((x) => (x.id === a.id ? { ...x, content: e.target.value } : x)))} rows={4} aria-label={`${a.title} content`}
                    className="block w-full resize-y rounded-b-lg bg-card px-3 py-2 font-mono text-[13px] focus:outline-none" placeholder="Paste logs, configs or any text result" />
                </div>
              ))}
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="secondary" onClick={() => set('attachments', [...draft.attachments, { id: uid(), title: 'Text attachment', content: '' }])}><Plus /> Text attachment</Button>
                <Button onClick={() => save()} disabled={!dirty || update.isPending}>{update.isPending ? 'Saving…' : 'Save'}</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Sticky unsaved bar */}
      {dirty && (
        <div className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-xl border bg-card px-4 py-2.5 shadow-lg animate-slide-up md:bottom-5">
          <p className="text-sm"><span className="font-medium">Unsaved changes</span><span className="hidden text-muted-foreground sm:inline"> to {exp.code}</span></p>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setDraft(toDraft(exp))}>Discard</Button>
            <Button size="sm" onClick={() => save()} disabled={update.isPending}>Save</Button>
          </div>
        </div>
      )}

      <BranchDialog open={branchOpen} onOpenChange={setBranchOpen} parent={exp} projectId={pid} onCreated={(e) => nav(`/p/${pid}/experiments/${e.id}`)} />

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent title={`Delete ${exp.code}?`} description="This removes the experiment and its files. It cannot be restored." className="sm:max-w-md">
          <DialogBody>
            <p className="text-sm text-muted-foreground">
              {children.length > 0 ? `Its ${children.length} child experiment${children.length > 1 ? 's' : ''} will stay, but lose this parent link.` : 'It has no child experiments.'}
            </p>
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button className="bg-red-600 hover:bg-red-700" disabled={del.isPending}
              onClick={() => del.mutate(exp.id, {
                onSuccess: () => { toast.success(`${exp.code} deleted`); nav(`/p/${pid}/experiments`) },
                onError: (err) => toast.error('Delete failed', errorMessage(err)),
              })}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageFrame>
  )
}

