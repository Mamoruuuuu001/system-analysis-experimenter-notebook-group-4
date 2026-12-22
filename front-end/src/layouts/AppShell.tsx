import * as React from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  BarChart3, GitBranch, GitFork, Grid2x2, Home, LayoutGrid, Menu, Network, Plus, Search,
  Settings, Table2, Workflow,
} from 'lucide-react'
import { useExperiments, useProject } from '@/hooks/queries'
import { useUi } from '@/store/ui'
import { bestExperiment, cn, dueLabel, fmtShort } from '@/lib/utils'
import { Logo, ProjectAvatar, StatusBar } from '@/components/common'
import { Dialog, DialogContent } from '@/components/ui/dialog'

export function useProjectId() {
  return useParams().projectId!
}

const railItems = (pid: string, home: string) => [
  { to: home, label: 'Home', icon: Home, end: true },
  { to: `/p/${pid}/overview`, label: 'Overview', icon: LayoutGrid },
  { to: `/p/${pid}/experiments`, label: 'Experiments', icon: GitBranch, match: ['/experiments', '/grid'] },
  { to: `/p/${pid}/compare`, label: 'Compare', icon: BarChart3 },
  { to: `/p/${pid}/search`, label: 'Search', icon: Search },
]

function useIsActive() {
  const loc = useLocation()
  return (to: string, match?: string[]) =>
    loc.pathname === to || loc.pathname.startsWith(to + '/') || !!match?.some((m) => loc.pathname.includes(m))
}

function TopSearch({ pid }: { pid: string }) {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const ref = React.useRef<HTMLInputElement>(null)
  const [q, setQ] = React.useState(params.get('q') ?? '')
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        ref.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <form
      role="search"
      onSubmit={(e) => { e.preventDefault(); nav(`/p/${pid}/search?q=${encodeURIComponent(q)}`) }}
      className="relative hidden w-full max-w-xl md:block"
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={ref}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search experiments"
        aria-label="Search experiments"
        className="h-9 w-full rounded-lg border border-transparent bg-muted pl-9 pr-14 text-sm placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary/20"
      />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">⌘K</kbd>
    </form>
  )
}

function ProjectSidebar({ pid, onNavigate }: { pid: string; onNavigate?: () => void }) {
  const { data: project } = useProject(pid)
  const { data: experiments } = useExperiments(pid)
  const isActive = useIsActive()
  const [params] = useSearchParams()
  const loc = useLocation()
  const view = params.get('view') ?? 'tree'
  const onExperiments = loc.pathname === `/p/${pid}/experiments`
  const best = experiments ? bestExperiment(experiments) : null
  const branchFrom = best ?? experiments?.[0]
  const due = dueLabel(project?.dueDate)

  const links = [
    { to: `/p/${pid}/experiments?view=tree`, label: 'Experiment tree', icon: Workflow, active: onExperiments && view === 'tree' },
    { to: `/p/${pid}/experiments?view=graph`, label: 'Connection graph', icon: Network, active: onExperiments && view === 'graph' },
    { to: `/p/${pid}/experiments?view=table`, label: 'Table', icon: Table2, active: onExperiments && view === 'table' },
    { to: `/p/${pid}/grid`, label: 'Grid search', icon: Grid2x2, active: isActive(`/p/${pid}/grid`) },
    {
      to: branchFrom ? `/p/${pid}/experiments?view=tree&branch=${branchFrom.id}` : `/p/${pid}/experiments`,
      label: 'Branch experiment', icon: GitFork, active: false,
    },
  ]
  const done = project?.counts.COMPLETED ?? 0
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-3 pb-3 pt-1">
        {project ? <ProjectAvatar project={project} /> : <span className="size-7 rounded-md bg-muted" />}
        <div className="min-w-0">
          <p className="truncate font-semibold leading-tight">{project?.name ?? '…'}</p>
          {project?.dueDate && (
            <p className={cn('truncate text-xs text-muted-foreground', due?.tone === 'danger' && 'text-red-600')}>
              Due {fmtShort(project.dueDate)}, {due?.text.toLowerCase()}
            </p>
          )}
        </div>
      </div>
      <nav className="space-y-0.5 px-2" aria-label="Project">
        {links.map((l) => (
          <Link
            key={l.label}
            to={l.to}
            onClick={onNavigate}
            className={cn(
              'flex items-center gap-3 rounded-md px-2.5 py-2 text-sm text-foreground/80 transition-colors hover:bg-muted hover:text-foreground',
              l.active && 'bg-primary-soft font-medium text-primary hover:bg-primary-soft hover:text-primary',
            )}
          >
            <l.icon className="size-4 shrink-0" />
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="flex-1" />
      {project && (
        <div className="mt-2 border-t px-4 py-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Project progress</span>
            <span className="font-semibold tabular">{done} of {project.counts.total}</span>
          </div>
          <StatusBar counts={project.counts} height="h-1.5" />
        </div>
      )}
    </div>
  )
}

export function AppShell() {
  const pid = useProjectId()
  const isActive = useIsActive()
  const nav = useNavigate()
  const loc = useLocation()
  const setLast = useUi((s) => s.setLastProject)
  const { isError } = useProject(pid)
  const [drawer, setDrawer] = React.useState(false)
  React.useEffect(() => setLast(pid), [pid, setLast])
  React.useEffect(() => setDrawer(false), [loc.pathname, loc.search])
  const home = '/projects'
  React.useEffect(() => { if (isError) nav(home, { replace: true }) }, [isError, nav, home])
  const items = railItems(pid, home)

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Top bar */}
      <header className="sticky top-0 z-40 flex h-14 sm:h-[4.5rem] items-center gap-2 border-b bg-card/95 px-2 backdrop-blur sm:gap-4 sm:px-4 lg:border-b-0 lg:bg-background/95">
        <button className="grid size-9 place-items-center rounded-md hover:bg-muted lg:hidden" onClick={() => setDrawer(true)} aria-label="Open project menu">
          <Menu className="size-5" />
        </button>
        <Logo to={home} compact />
        <div className="flex flex-1 justify-center"><TopSearch pid={pid} /></div>
        <Link to={`/p/${pid}/search`} className="grid size-9 place-items-center rounded-md hover:bg-muted md:hidden" aria-label="Search">
          <Search className="size-5" />
        </Link>
        <Link to={`/p/${pid}/experiments?view=tree&new=1`} className="grid size-9 place-items-center rounded-md hover:bg-muted" aria-label="New experiment" title="New experiment">
          <Plus className="size-5" />
        </Link>
      </header>

      <div className="flex flex-1 gap-2 lg:px-2 lg:pb-2">
        {/* Icon rail (md+) */}
        <aside className="sticky top-14 sm:top-[4.5rem] hidden h-[calc(100dvh-4rem)] sm:h-[calc(100dvh-5rem)] w-[76px] shrink-0 flex-col rounded-xl bg-primary py-3 text-white/85 md:flex md:rounded-none md:rounded-r-xl lg:rounded-xl">
          <nav className="flex flex-1 flex-col items-center gap-1" aria-label="Main">
            {items.map((it) => {
              const active = it.end ? loc.pathname === it.to : isActive(it.to, it.match)
              return (
                <NavLink key={it.label} to={it.to} className="group flex w-full flex-col items-center gap-1 px-1 py-2 text-[11px]">
                  <span className={cn('grid size-9 place-items-center rounded-lg transition-colors group-hover:bg-white/15', active && 'bg-white text-primary group-hover:bg-white')}>
                    <it.icon className="size-[18px]" />
                  </span>
                  <span className={cn(active && 'font-semibold text-white')}>{it.label}</span>
                </NavLink>
              )
            })}
          </nav>
          <NavLink to="/settings" className="group flex flex-col items-center gap-1 py-2 text-[11px]">
            <span className="grid size-9 place-items-center rounded-lg group-hover:bg-white/15"><Settings className="size-[18px]" /></span>
            Settings
          </NavLink>
        </aside>

        {/* Project sidebar (lg+) */}
        <aside className="card sticky top-[4.5rem] hidden h-[calc(100dvh-5rem)] w-[248px] shrink-0 py-3 lg:block">
          <ProjectSidebar pid={pid} />
        </aside>

        {/* Main */}
        <main className="min-w-0 flex-1 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-2 lg:card lg:pb-0">
          <Outlet />
        </main>
      </div>

      {/* Mobile drawer */}
      <Dialog open={drawer} onOpenChange={setDrawer}>
        <DialogContent side="left" title="Project menu" className="py-4">
          <div className="mb-3 px-3"><Logo to={home} /></div>
          <ProjectSidebar pid={pid} onNavigate={() => setDrawer(false)} />
        </DialogContent>
      </Dialog>

      {/* Bottom nav (mobile) */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur md:hidden" aria-label="Main">
        <div className="grid grid-cols-5">
          {items.map((it) => {
            const active = it.end ? loc.pathname === it.to : isActive(it.to, it.match)
            return (
              <NavLink key={it.label} to={it.to} className={cn('flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground', active && 'text-primary')}>
                <it.icon className="size-5" />
                {it.label}
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

/** Crumb bar + padded page body used by all project pages. */
export function PageFrame({ crumbs, children, className }: { crumbs: React.ReactNode[]; children: React.ReactNode; className?: string }) {
  return (
    <div className="flex min-h-full flex-col">
      <div className="hidden items-center gap-2 border-b px-6 py-3 text-sm lg:flex">
        {crumbs.map((c, i) => (
          <React.Fragment key={i}>
            {i > 0 && <span className="text-muted-foreground/60">/</span>}
            <span className={cn(i === crumbs.length - 1 ? 'font-medium' : 'text-muted-foreground')}>{c}</span>
          </React.Fragment>
        ))}
      </div>
      <div className={cn('flex-1 px-3 py-4 sm:px-5 sm:py-5 lg:px-6', className)}>{children}</div>
    </div>
  )
}
