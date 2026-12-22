import * as React from 'react'
import { BarChart3 } from 'lucide-react'
import { PageFrame, useProjectId } from '@/layouts/AppShell'
import { useExperiments } from '@/hooks/queries'
import { useUi } from '@/store/ui'
import { STATUS } from '@/lib/status'
import type { Experiment } from '@/lib/types'
import { cn, downloadBlob, fmtMetric, fmtParam, lowerIsBetter, metricLabel, SERIES } from '@/lib/utils'
import { EmptyState, PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { LoadingState } from '@/components/ui/spinner'
import { ExperimentPicker } from '@/features/compare/ExperimentPicker'

const CompareCharts = React.lazy(() => import('@/features/CompareCharts'))

export default function Compare() {
  const pid = useProjectId()
  const { data, isLoading } = useExperiments(pid)
  const exps = React.useMemo(() => data ?? [], [data])
  const { compare, toggleCompare, setCompare } = useUi()
  const ids = compare[pid] ?? []
  const picked = ids.map((id) => exps.find((e) => e.id === id)).filter((e): e is Experiment => !!e)
  const [onlyDiff, setOnlyDiff] = React.useState(false)
  const byId = new Map(exps.map((e) => [e.id, e]))

  const paramKeys = [...new Set(picked.flatMap((e) => Object.keys(e.parameters)))]
  const metricKeys = [...new Set(picked.flatMap((e) => Object.keys(e.metrics ?? {})))].sort((a, b) => {
    const order = ['accuracy', 'f1', 'auc', 'loss']
    return (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99)
  })

  type Row = { label: string; values: string[]; differs: boolean; bestIdx?: number[]; section?: string }
  const mk = (label: string, values: string[], bestIdx?: number[]): Row => ({ label, values, differs: new Set(values).size > 1, bestIdx })
  const rows: Row[] = [
    mk('Status', picked.map((e) => STATUS[e.status].label)),
    mk('Parent', picked.map((e) => byId.get(e.parentIds[0])?.code ?? '–')),
    ...paramKeys.map((k) => mk(k, picked.map((e) => fmtParam(e.parameters[k])))),
    mk('Seed', picked.map((e) => fmtParam(e.seed ?? undefined))),
    mk('Version', picked.map((e) => e.version ?? '–')),
    mk('Owner', picked.map((e) => e.assignee ?? '–')),
  ]
  const results: Row[] = metricKeys.map((k) => {
    const vals = picked.map((e) => e.metrics?.[k])
    const nums = vals.filter((v): v is number => v !== undefined)
    const target = nums.length ? (lowerIsBetter(k) ? Math.min(...nums) : Math.max(...nums)) : undefined
    return mk(
      metricLabel(k) + (lowerIsBetter(k) ? ' (lower is better)' : ''),
      picked.map((e) => (e.metrics?.[k] === undefined ? '–' : fmtMetric(e.metrics[k]) + (e.interim && e.status !== 'COMPLETED' ? '*' : ''))),
      nums.length > 1 ? vals.map((v, i) => (v === target ? i : -1)).filter((i) => i >= 0) : [],
    )
  })

  const exportCsv = () => {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`
    const lines = [['Field', ...picked.map((e) => `${e.title} (${e.code})`)], ...[...rows, ...results].map((r) => [r.label, ...r.values])]
    downloadBlob(new Blob([lines.map((l) => l.map(esc).join(',')).join('\n')], { type: 'text/csv' }), 'comparison.csv')
  }

  const visibleRows = onlyDiff ? rows.filter((r) => r.differs) : rows

  return (
    <PageFrame crumbs={['Compare']}>
      <PageHeader
        title="Compare experiments"
        description="Pick 2 to 4 experiments to see how their settings and results differ."
        actions={<Button variant="secondary" onClick={exportCsv} disabled={picked.length < 2}>Export comparison</Button>}
      />

      <Card className="mt-4">
        <CardContent>
          {isLoading ? <LoadingState size={24} label="Loading experiments…" className="h-16 flex-row" /> : (
            <ExperimentPicker exps={exps} ids={ids} onToggle={(id) => toggleCompare(pid, id)} onSet={(next) => setCompare(pid, next)} />
          )}
        </CardContent>
      </Card>

      {picked.length < 2 ? (
        <EmptyState className="mt-4" icon={BarChart3} title="Select at least two experiments" body="Search and add runs above, or pick rows in the table view, to compare their settings and metrics side by side." />
      ) : (
        <>
          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Settings and results</CardTitle>
              <label className="flex items-center gap-2 text-[13px]"><Checkbox checked={onlyDiff} onCheckedChange={(v) => setOnlyDiff(!!v)} /> Only show settings that differ</label>
            </CardHeader>
            <CardContent className="pt-3">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="sticky left-0 bg-card py-2 pr-3 text-[13px] font-medium text-muted-foreground">Parameter</th>
                      {picked.map((e, i) => (
                        <th key={e.id} className="py-2 pr-3 font-semibold">
                          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: SERIES[i] }} />{e.title}</span>
                          <span className="text-xs font-normal text-muted-foreground">{e.code}</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((r) => (
                      <tr key={r.label} className={cn('border-b', r.differs && 'bg-amber-50/70')}>
                        <td className="sticky left-0 whitespace-nowrap bg-inherit py-2 pr-3 text-muted-foreground">
                          {r.label} {r.differs && <span className="ml-1 text-[11px] font-medium text-amber-700">differs</span>}
                        </td>
                        {r.values.map((v, i) => <td key={i} className="py-2 pr-3 font-semibold tabular">{v}</td>)}
                      </tr>
                    ))}
                    <tr><td colSpan={picked.length + 1} className="pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Results</td></tr>
                    {results.map((r) => (
                      <tr key={r.label} className="border-b last:border-0">
                        <td className="sticky left-0 whitespace-nowrap bg-card py-2 pr-3 text-muted-foreground">{r.label}</td>
                        {r.values.map((v, i) => (
                          <td key={i} className={cn('py-2 pr-3 tabular', r.bestIdx?.includes(i) && 'font-bold text-primary')}>{v}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Bold blue marks the best value in each row. * Interim value.</p>
            </CardContent>
          </Card>
          <Card className="mt-4">
            <CardContent>
              <React.Suspense fallback={<LoadingState size={28} className="h-64" />}><CompareCharts exps={picked} /></React.Suspense>
            </CardContent>
          </Card>
        </>
      )}
    </PageFrame>
  )
}
