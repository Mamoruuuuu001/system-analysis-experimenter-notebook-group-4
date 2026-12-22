import * as React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { PageFrame, useProjectId } from '@/layouts/AppShell'
import { useExperiments, useProject } from '@/hooks/queries'
import { STATUS, STATUS_ORDER } from '@/lib/status'
import { bestExperiment, fmtMetric, fmtParam, lrOf } from '@/lib/utils'
import { ErrorState, Stat, StatusBar } from '@/components/common'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { LoadingState } from '@/components/ui/spinner'
import { errorMessage } from '@/lib/api'

const MetricOverTime = React.lazy(() => import('@/features/OverviewCharts').then((m) => ({ default: m.MetricOverTime })))
const MetricComparison = React.lazy(() => import('@/features/OverviewCharts').then((m) => ({ default: m.MetricComparison })))

function Bar({ value, color = 'hsl(var(--primary))' }: { value: number; color?: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-primary-soft">
      <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.min(100, value)}%`, background: color }} />
    </div>
  )
}

export default function Overview() {
  const pid = useProjectId()
  const { data: project } = useProject(pid)
  const { data: exps, isLoading, error, refetch } = useExperiments(pid)

  if (error) return <PageFrame crumbs={['Overview']}><ErrorState error={errorMessage(error)} onRetry={() => refetch()} /></PageFrame>
  if (isLoading || !exps || !project) {
    return (
      <PageFrame crumbs={['Overview']}>
        <LoadingState label="Loading overview…" className="h-[420px]" />
      </PageFrame>
    )
  }

  const c = project.counts
  const best = bestExperiment(exps)
  const running = exps.filter((e) => e.status === 'IN_PROGRESS' || e.status === 'PAUSED')
  const weekAgo = Date.now() - 7 * 86_400_000
  const doneThisWeek = exps.filter((e) => e.status === 'COMPLETED' && e.completedAt && +new Date(e.completedAt) > weekAgo).length
  const byOwner = new Map<string, { total: number; done: number }>()
  exps.forEach((e) => {
    const k = e.assignee || 'Unassigned'
    const o = byOwner.get(k) ?? { total: 0, done: 0 }
    o.total++
    if (e.status === 'COMPLETED') o.done++
    byOwner.set(k, o)
  })
  const firstRunning = exps.find((e) => e.status === 'IN_PROGRESS')
  const pct = c.total ? Math.round((c.COMPLETED / c.total) * 100) : 0

  return (
    <PageFrame crumbs={['Overview']}>
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Overview</h1>
      <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Total experiments" value={c.total} sub={`${c.total - c.PLANNED} run, ${c.PLANNED} planned`} />
        <Stat label="Completed" value={<>{c.COMPLETED} <span className="text-base font-medium">({pct}%)</span></>} sub={`${doneThisWeek} completed this week`} tone="text-green-600" />
        <Stat label="Running" value={c.IN_PROGRESS} sub={firstRunning ? `${firstRunning.code}, ${firstRunning.progress ?? 0}% done` : 'Nothing running'} tone="text-orange-600" />
        <Stat label="Best accuracy" value={fmtMetric(best?.metrics.accuracy)} sub={best ? `${best.code}, ${best.title}` : 'No completed runs'} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader><CardTitle>Project progress</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <div>
              <StatusBar counts={c} height="h-3.5" className="gap-1 rounded-md" />
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
                {STATUS_ORDER.map((s) => (
                  <span key={s} className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full" style={{ background: STATUS[s].color }} />
                    {STATUS[s].label} <span className="text-muted-foreground tabular">{c[s]}</span>
                  </span>
                ))}
              </div>
            </div>
            <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {[...byOwner.entries()].map(([name, o]) => (
                <div key={name}>
                  <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium">{name}</span><span className="text-muted-foreground">{o.done} of {o.total} done</span></div>
                  <Bar value={(o.done / o.total) * 100} />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Running</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {running.length === 0 && <p className="text-sm text-muted-foreground">No runs in progress or paused.</p>}
            {running.map((e) => {
              const paused = e.status === 'PAUSED'
              const color = STATUS[e.status].color
              return (
                <Link key={e.id} to={`/p/${pid}/experiments/${e.id}`}
                  className={paused ? 'block rounded-lg border border-violet-200 bg-violet-50 p-3.5 hover:border-violet-300' : 'block rounded-lg border border-orange-200 bg-orange-50 p-3.5 hover:border-orange-300'}>
                  <div className="flex items-center justify-between gap-2 text-sm font-semibold" style={{ color }}>
                    <span className="truncate">{e.code}, {e.title}</span>
                    <span className="shrink-0">{paused ? 'Paused ' : ''}{e.progress ?? 0}%</span>
                  </div>
                  <div className="mt-2"><Bar value={e.progress ?? 0} color={color} /></div>
                  <div className="mt-2 flex justify-between gap-2 text-[13px]" style={{ color }}>
                    <span>{paused ? 'Can be resumed' : `LR ${fmtParam(lrOf(e.parameters))}, batch ${fmtParam(e.parameters.batch_size)}`}</span>
                    {e.metrics?.accuracy !== undefined && <span>Interim acc {fmtMetric(e.metrics.accuracy)}</span>}
                  </div>
                </Link>
              )
            })}
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-col items-start gap-1">
            <CardTitle>Accuracy over time</CardTitle>
            <p className="text-[13px] text-muted-foreground"><span className="text-primary">●</span> Each completed experiment &nbsp;<span className="text-[#14a37f]">- - -</span> Best so far</p>
          </CardHeader>
          <CardContent>
            <React.Suspense fallback={<LoadingState size={28} className="h-[260px]" />}><MetricOverTime exps={exps} metric="accuracy" /></React.Suspense>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Metric comparison (0 to 1 scale)</CardTitle></CardHeader>
          <CardContent>
            <React.Suspense fallback={<LoadingState size={28} className="h-[260px]" />}><MetricComparison exps={exps} /></React.Suspense>
          </CardContent>
        </Card>
      </div>

      <Link to={`/p/${pid}/experiments?view=table`} className="card mt-4 flex items-center justify-between gap-4 p-4 shadow-card hover:bg-muted/40 sm:p-5">
        <div>
          <p className="font-semibold">All {c.total} experiments</p>
          <p className="text-sm text-muted-foreground">Sort, filter and select runs to compare in the table view</p>
        </div>
        <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary">Open table <ArrowRight className="size-4" /></span>
      </Link>
    </PageFrame>
  )
}
