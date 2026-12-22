import * as React from 'react'
import { Link } from 'react-router-dom'
import { Circle, FolderPlus, Pencil, Play, Plus, Search, Trophy } from 'lucide-react'
import { useProjects } from '@/hooks/queries'
import { errorMessage } from '@/lib/api'
import type { ProjectSummary } from '@/lib/types'
import { cn, daysLeft, dueLabel, fmtDate, fmtMetric } from '@/lib/utils'
import { EmptyState, ErrorState, ProjectCover, StatusBar } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input, NativeSelect } from '@/components/ui/input'
import { LoadingState } from '@/components/ui/spinner'
import { ProjectDialog } from '@/components/ProjectDialog'
import { Tooltip } from '@/components/ui/tooltip'

function ProjectCard({ p, onEdit }: { p: ProjectSummary; onEdit: () => void }) {
  const c = p.counts
  const done = c.total > 0 && c.COMPLETED === c.total
  const due = dueLabel(p.dueDate)
  const pct = c.total ? Math.round((c.COMPLETED / c.total) * 100) : 0
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border bg-card shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
      <div className="relative aspect-[16/10] overflow-hidden bg-muted">
        <ProjectCover project={p} className="transition duration-500 group-hover:scale-[1.04]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/45 to-transparent" />
        <div className="absolute bottom-2.5 left-3 flex flex-wrap gap-1.5 text-[11px] font-semibold">
          {done ? <span className="rounded-full bg-green-600/90 px-2 py-0.5 text-white backdrop-blur">Completed</span>
            : due && <span className={cn('rounded-full px-2 py-0.5 text-white backdrop-blur', due.tone === 'danger' ? 'bg-red-600/90' : due.tone === 'warn' ? 'bg-orange-500/90' : 'bg-black/45')}>{due.text}</span>}
        </div>
        <Tooltip content="Edit project">
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit project ${p.name}`}
            className="absolute right-2.5 top-2.5 z-10 grid size-9 place-items-center rounded-full bg-white/90 text-[#1f2937] shadow-sm backdrop-blur transition hover:bg-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Pencil className="size-4" />
          </button>
        </Tooltip>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="truncate font-semibold">
          {/* The link covers the whole card; the edit button sits above it. */}
          <Link to={`/p/${p.id}/overview`} className="outline-none after:absolute after:inset-0 after:content-['']">{p.name}</Link>
        </h3>
        <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{p.description || 'No description'}</p>
        <div className="mt-auto pt-3">
          <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
            <span>{c.COMPLETED}/{c.total} done{p.dueDate ? ` · due ${fmtDate(p.dueDate)}` : ''}</span>
            <span className="font-semibold text-foreground tabular">{pct}%</span>
          </div>
          <StatusBar counts={c} height="h-1.5" />
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Trophy className="size-3" /> Best <b className="font-semibold text-primary tabular">{fmtMetric(p.best?.value)}</b></span>
            <span className="inline-flex items-center gap-1"><Play className="size-3" /> <b className="font-semibold text-orange-600 tabular">{c.IN_PROGRESS}</b> running</span>
            <span className="inline-flex items-center gap-1"><Circle className="size-3" /> <b className="font-semibold text-foreground tabular">{c.PLANNED}</b> planned</span>
          </div>
        </div>
      </div>
    </article>
  )
}

export default function Projects() {
  const { data, isLoading, error, refetch } = useProjects()
  const [q, setQ] = React.useState('')
  const [filter, setFilter] = React.useState('all')
  const [sort, setSort] = React.useState('deadline')
  const [edit, setEdit] = React.useState<ProjectSummary | undefined>()
  const [open, setOpen] = React.useState(false)

  const list = React.useMemo(() => {
    let l = (data ?? []).filter((p) => p.name.toLowerCase().includes(q.toLowerCase()) || (p.description ?? '').toLowerCase().includes(q.toLowerCase()))
    const finished = (p: ProjectSummary) => p.counts.total > 0 && p.counts.COMPLETED === p.counts.total
    if (filter === 'active') l = l.filter((p) => !finished(p))
    if (filter === 'done') l = l.filter(finished)
    if (filter === 'overdue') l = l.filter((p) => !finished(p) && (daysLeft(p.dueDate) ?? 1) < 0)
    if (sort === 'deadline') l = [...l].sort((a, b) => (a.dueDate ? +new Date(a.dueDate) : Infinity) - (b.dueDate ? +new Date(b.dueDate) : Infinity))
    if (sort === 'name') l = [...l].sort((a, b) => a.name.localeCompare(b.name))
    if (sort === 'progress') l = [...l].sort((a, b) => b.counts.COMPLETED / (b.counts.total || 1) - a.counts.COMPLETED / (a.counts.total || 1))
    return l
  }, [data, q, filter, sort])

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold tracking-tight">My Experiments</h1><p className="mt-0.5 text-sm text-muted-foreground">Open a project to see its experiment tree.</p></div>
        <Button onClick={() => { setEdit(undefined); setOpen(true) }}><Plus /> New project</Button>
      </div>
      <section className="card mt-5 p-3 shadow-card sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <p className="font-semibold">Projects <span className="font-normal text-muted-foreground">({isLoading ? 'loading…' : `${list.length} shown`})</span></p>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <NativeSelect aria-label="Filter projects" value={filter} onChange={(e) => setFilter(e.target.value)} className="sm:w-40">
              <option value="all">All projects</option><option value="active">Active</option><option value="overdue">Overdue</option><option value="done">Completed</option>
            </NativeSelect>
            <NativeSelect aria-label="Sort projects" value={sort} onChange={(e) => setSort(e.target.value)} className="sm:w-52">
              <option value="deadline">Sort: nearest deadline</option><option value="name">Sort: name</option><option value="progress">Sort: progress</option>
            </NativeSelect>
            <div className="relative col-span-2 sm:order-first sm:w-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects" aria-label="Search projects" className="pl-9" />
            </div>
          </div>
        </div>
        {error ? <div className="mt-4"><ErrorState error={errorMessage(error)} onRetry={() => refetch()} /></div> : isLoading ? (
          <LoadingState label="Loading projects…" className="mt-4 h-80" />
        ) : data?.length === 0 ? (
          <EmptyState className="mt-4" icon={FolderPlus} title="No projects yet" body="A project holds one experiment tree, stored as one folder of JSON and Markdown files." action={<Button onClick={() => setOpen(true)}><Plus /> Create your first project</Button>} />
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {list.map((p) => <ProjectCard key={p.id} p={p} onEdit={() => { setEdit(p); setOpen(true) }} />)}
            <button onClick={() => { setEdit(undefined); setOpen(true) }} className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed bg-muted/40 font-medium text-primary transition hover:border-primary/40 hover:bg-primary-soft">
              <span className="grid size-11 place-items-center rounded-full bg-primary-soft"><Plus className="size-5" /></span> Create new project
            </button>
          </div>
        )}
      </section>
      <ProjectDialog open={open} onOpenChange={setOpen} project={edit} />
    </>
  )
}
